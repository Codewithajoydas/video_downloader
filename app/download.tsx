"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldDescription, FieldSet } from "@/components/ui/field";
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

type MediaType = "video" | "audio";

interface VideoInfo {
    title: string;
    thumbnail: string;
    download_url?: string;
}

const VIDEO_FORMATS = [
    { value: "mp4", label: "MP4 (Best compatibility)" },
    { value: "webm", label: "WebM" },
    { value: "mkv", label: "MKV" },
];

const VIDEO_QUALITIES = [
    { value: "best", label: "Best Available" },
    { value: "1080", label: "1080p (Full HD)" },
    { value: "720", label: "720p (HD)" },
    { value: "480", label: "480p" },
    { value: "360", label: "360p" },
];

const AUDIO_FORMATS = [
    { value: "mp3", label: "MP3" },
    { value: "m4a", label: "M4A (Fastest, no re-encode)" },
    { value: "wav", label: "WAV (Uncompressed)" },
    { value: "opus", label: "Opus" },
];

const AUDIO_QUALITIES = [
    { value: "0", label: "Best (320 kbps VBR)" },
    { value: "2", label: "High (~192 kbps)" },
    { value: "5", label: "Medium (~128 kbps)" },
    { value: "9", label: "Small (~64 kbps)" },
];

const API_BASE = "https://video-downloader-y8z9.onrender.com";

export default function DownloadPage() {
    const [url, setUrl] = useState("");
    const [mediaType, setMediaType] = useState<MediaType>("video");
    const [format, setFormat] = useState("mp4");
    const [quality, setQuality] = useState("1080");

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);

    function handleMediaTypeChange(nextType: MediaType) {
        setMediaType(nextType);
        if (nextType === "video") {
            setFormat("mp4");
            setQuality("1080");
        } else {
            setFormat("mp3");
            setQuality("0");
        }
    }

    async function handleSearch(e: React.FormEvent) {
        e.preventDefault();
        const trimmed = url.trim();
        if (!trimmed) return;

        setLoading(true);
        setError(null);
        setVideoInfo(null);

        try {
            const res = await fetch(
                `${API_BASE}/api/info?url=${encodeURIComponent(trimmed)}`,
            );
            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "Failed to fetch video info");
            }

            setVideoInfo(data);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not connect to server",
            );
        } finally {
            setLoading(false);
        }
    }

    const downloadHref = `${API_BASE}/api/download?${new URLSearchParams({
        url: url.trim(),
        type: mediaType,
        format,
        quality,
    }).toString()}`;

    const activeFormats = mediaType === "video" ? VIDEO_FORMATS : AUDIO_FORMATS;
    const activeQualities =
        mediaType === "video" ? VIDEO_QUALITIES : AUDIO_QUALITIES;

    return (
        <div className="flex-1 flex flex-col items-center justify-center p-6">
            <div className="w-full max-w-2xl space-y-6">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold tracking-tight">
                        Download YT Videos
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Paste a YouTube URL, choose your format, and download
                        directly.
                    </p>
                </div>

                <Card className="download-container w-full">
                    <CardContent className="pt-6">
                        <form onSubmit={handleSearch}>
                            <FieldSet className="space-y-5">
                                {/* URL Input */}
                                <Field>
                                    <Label htmlFor="url">Enter the URL</Label>
                                    <div className="flex gap-2 items-center">
                                        <InputGroup className="flex-1">
                                            <InputGroupInput
                                                id="url"
                                                type="url"
                                                value={url}
                                                onChange={(e) =>
                                                    setUrl(e.target.value)
                                                }
                                                placeholder="https://www.youtube.com/watch?v=xyz"
                                                required
                                            />
                                        </InputGroup>
                                        <Button
                                            type="submit"
                                            disabled={loading}
                                        >
                                            {loading
                                                ? "Searching..."
                                                : "Search Video"}
                                        </Button>
                                    </div>
                                    <FieldDescription>
                                        Enter a valid YouTube video or Shorts
                                        URL
                                    </FieldDescription>
                                </Field>

                                {/* Media Type Toggle (Video / Audio) */}
                                <Field>
                                    <Label>Media Type</Label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <Button
                                            type="button"
                                            variant={
                                                mediaType === "video"
                                                    ? "default"
                                                    : "outline"
                                            }
                                            onClick={() =>
                                                handleMediaTypeChange("video")
                                            }
                                        >
                                            Video
                                        </Button>
                                        <Button
                                            type="button"
                                            variant={
                                                mediaType === "audio"
                                                    ? "default"
                                                    : "outline"
                                            }
                                            onClick={() =>
                                                handleMediaTypeChange("audio")
                                            }
                                        >
                                            Audio Only
                                        </Button>
                                    </div>
                                </Field>

                                {/* Format & Quality Selectors */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <Field>
                                        <Label htmlFor="format-select">
                                            {mediaType === "video"
                                                ? "Video Format"
                                                : "Audio Format"}
                                        </Label>
                                        <Select
                                            value={format}
                                            onValueChange={(e)=>setFormat(e as string)}
                                        >
                                            <SelectTrigger
                                                id="format-select"
                                                className="w-full"
                                            >
                                                <SelectValue placeholder="Select format" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {activeFormats.map((item) => (
                                                    <SelectItem
                                                        key={item.value}
                                                        value={item.value}
                                                    >
                                                        {item.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </Field>

                                    <Field>
                                        <Label htmlFor="quality-select">
                                            {mediaType === "video"
                                                ? "Resolution"
                                                : "Audio Quality"}
                                        </Label>
                                        <Select
                                            value={quality}
                                            onValueChange={(e) => setQuality(e as string)}
                                        >
                                            <SelectTrigger
                                                id="quality-select"
                                                className="w-full"
                                            >
                                                <SelectValue placeholder="Select quality" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {activeQualities.map((item) => (
                                                    <SelectItem
                                                        key={item.value}
                                                        value={item.value}
                                                    >
                                                        {item.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </Field>
                                </div>

                                {/* Error State */}
                                {error && (
                                    <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                                        {error}
                                    </p>
                                )}

                                {/* Video Preview & Download Action */}
                                {videoInfo && (
                                    <div className="pt-4 border-t space-y-4">
                                        <div className="flex flex-col sm:flex-row gap-4 items-start">
                                            {videoInfo.thumbnail && (
                                                <img
                                                    src={videoInfo.thumbnail}
                                                    alt={videoInfo.title}
                                                    className="w-full sm:w-44 aspect-video object-cover rounded-md border"
                                                />
                                            )}
                                            <div className="flex-1 space-y-3">
                                                <h2 className="font-semibold leading-snug">
                                                    {videoInfo.title}
                                                </h2>
                                                <p className="text-xs text-muted-foreground">
                                                    Ready as{" "}
                                                    <span className="font-medium uppercase text-foreground">
                                                        {format}
                                                    </span>{" "}
                                                    (
                                                    {mediaType === "video"
                                                        ? `${quality === "best" ? "Best" : `${quality}p`}`
                                                        : "Audio"}
                                                    )
                                                </p>
                                                <Button className="w-full sm:w-auto">
                                                    <a href={downloadHref}>
                                                        Download{" "}
                                                        {format.toUpperCase()}
                                                    </a>
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </FieldSet>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
