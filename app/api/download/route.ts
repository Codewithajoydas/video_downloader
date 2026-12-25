import { NextRequest, NextResponse } from "next/server";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const MIME_TYPES: Record<string, string> = {
  // Video
  mp4: "video/mp4",
  webm: "video/webm",
  mkv: "video/x-matroska",
  // Audio
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
  opus: "audio/opus",
};

const ALLOWED_VIDEO_FORMATS = new Set(["mp4", "webm", "mkv"]);
const ALLOWED_AUDIO_FORMATS = new Set(["mp3", "m4a", "wav", "opus"]);

function sanitizeFilename(rawTitle: string): string {
  // Remove characters forbidden in Windows/macOS/Linux filenames and control chars
  const cleaned = rawTitle
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // Keep length reasonable so headers and OS paths don't overflow
  return (cleaned || "download").slice(0, 150);
}

function buildContentDisposition(title: string, ext: string): string {
  const safeBase = sanitizeFilename(title);
  // ASCII-only fallback for older clients
  const asciiFallback =
    safeBase.replace(/[^\x20-\x7E]/g, "").replace(/"/g, "").trim() || "download";
  // Full UTF-8 encoded filename (supports Hindi, emojis, etc.)
  const utf8Filename = encodeURIComponent(`${safeBase}.${ext}`);

  return `attachment; filename="${asciiFallback}.${ext}"; filename*=UTF-8''${utf8Filename}`;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const videoUrl = searchParams.get("url");
  const type = searchParams.get("type") === "audio" ? "audio" : "video";
  const requestedFormat = (
    searchParams.get("format") || (type === "audio" ? "mp3" : "mp4")
  ).toLowerCase();
  const quality =
    searchParams.get("quality") || (type === "audio" ? "0" : "best");

  if (
    !videoUrl ||
    (!videoUrl.includes("youtube.com") && !videoUrl.includes("youtu.be"))
  ) {
    return NextResponse.json({ error: "Invalid YouTube URL" }, { status: 400 });
  }

  // Validate format against allowlist
  const format =
    type === "audio"
      ? ALLOWED_AUDIO_FORMATS.has(requestedFormat)
        ? requestedFormat
        : "mp3"
      : ALLOWED_VIDEO_FORMATS.has(requestedFormat)
        ? requestedFormat
        : "mp4";

  // 1. Fetch the video title (falls back to "download" if lookup fails)
  let rawTitle = "download";
  try {
    const { stdout } = await execFileAsync("yt-dlp", [
      "--print",
      "%(title)s",
      "--no-warnings",
      "--no-playlist",
      videoUrl,
    ]);
    const fetchedTitle = stdout.trim();
    if (fetchedTitle) {
      rawTitle = fetchedTitle;
    }
  } catch (err) {
    console.error("Failed to fetch video title:", err);
  }

  // 2. Build yt-dlp arguments for streaming
  const args: string[] = [
    "-o",
    "-",
    "--no-warnings",
    "--no-progress",
    "--no-playlist",
  ];

  if (type === "audio") {
    if (format === "m4a") {
      // Stream native M4A without re-encoding for faster startup
      args.push("-f", "bestaudio[ext=m4a]/bestaudio");
    } else {
      args.push(
        "-x",
        "--audio-format",
        format,
        "--audio-quality",
        ["0", "2", "5", "9"].includes(quality) ? quality : "0"
      );
    }
  } else {
    const heightFilter = ["1080", "720", "480", "360"].includes(quality)
      ? `[height<=${quality}]`
      : "";

    args.push(
      "-f",
      `bv*${heightFilter}[ext=${format}]+ba/b${heightFilter}[ext=${format}]/b${heightFilter}/best`,
      "--merge-output-format",
      format
    );
  }

  args.push(videoUrl);

  const ytdlp = spawn("yt-dlp", args);

  // Clean up the child process if the client cancels or disconnects
  request.signal.addEventListener("abort", () => {
    ytdlp.kill("SIGKILL");
  });

  ytdlp.stderr.on("data", (chunk) => {
    console.error("yt-dlp stderr:", chunk.toString());
  });

  // Convert Node's Readable stdout into a Web ReadableStream for Next.js
  const stream = new ReadableStream({
    start(controller) {
      ytdlp.stdout.on("data", (chunk) => {
        controller.enqueue(new Uint8Array(chunk));
      });

      ytdlp.stdout.on("end", () => {
        controller.close();
      });

      ytdlp.stdout.on("error", (err) => {
        controller.error(err);
      });

      ytdlp.on("error", (err) => {
        controller.error(err);
      });
    },
    cancel() {
      ytdlp.kill("SIGKILL");
    },
  });

  return new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": MIME_TYPES[format] || "application/octet-stream",
      "Content-Disposition": buildContentDisposition(rawTitle, format),
      "Cache-Control": "no-store",
    },
  });
}