import { NextRequest, NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

function isValidYouTubeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === "youtube.com" ||
      parsed.hostname.endsWith(".youtube.com") ||
      parsed.hostname === "youtu.be"
    );
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const videoUrl = request.nextUrl.searchParams.get("url")?.trim();

  if (!videoUrl || !isValidYouTubeUrl(videoUrl)) {
    return NextResponse.json({ error: "Invalid YouTube URL" }, { status: 400 });
  }

  const args = ["--dump-json", "--no-warnings", "--no-playlist", videoUrl];

  try {
    const { stdout } = await execFileAsync("yt-dlp", args, {
      maxBuffer: 1024 * 1024 * 10,
    });

    const info = JSON.parse(stdout);

    // Optional: extract available video heights sorted high-to-low
    const formats = Array.isArray(info.formats) ? info.formats : [];
    const availableResolutions = Array.from(
      new Set(
        formats
          .filter(
            (f: { vcodec?: string; height?: number }) =>
              f.vcodec && f.vcodec !== "none" && f.height,
          )
          .map((f: { height: number }) => f.height),
      ),
    ).sort((a, b) => Number(b) - Number(a));

    return NextResponse.json({
      id: info.id,
      title: info.title,
      thumbnail: info.thumbnail,
      duration: info.duration,
      uploader: info.uploader,
      availableResolutions,
    });
  } catch (err: unknown) {
    const execError = err as { stderr?: string; message?: string };

    return NextResponse.json(
      {
        error:
          execError.stderr?.trim() ||
          execError.message ||
          "Failed to fetch video metadata",
      },
      { status: 500 },
    );
  }
}
