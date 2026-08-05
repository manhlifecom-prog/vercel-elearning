"use client";

import { useRef, useState } from "react";
import { ExternalLink, PlayCircle } from "lucide-react";

export const TVT_APPROVED_PORTRAIT = "https://assets.cdn.filesafe.space/Pviksab6nabv4MOTIApM/media/676832267e6211ee44b0be4a.jpeg";

export function SafeBrandImage({
  src,
  alt,
  className,
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const expiredThirdPartyThumbnail = /\/\/cdn\.loom\.com\/sessions\/thumbnails\//i.test(src || "");
  return (
    // This project-owned fallback prevents third-party thumbnail expiry from leaving a broken image.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      loading="lazy"
      decoding="async"
      src={!src || failed || expiredThirdPartyThumbnail ? TVT_APPROVED_PORTRAIT : src}
      alt={alt}
      onError={() => setFailed(true)}
    />
  );
}

export function BrandedVideo({
  src,
  poster,
  title,
  onTime,
  onEnded,
}: {
  src: string;
  poster?: string;
  title: string;
  onTime?: (seconds: number) => void;
  onEnded?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  async function startPlayback() {
    const video = videoRef.current;
    if (!video) return;
    setStarting(true);
    setError("");
    try {
      await video.play();
      setStarted(true);
    } catch {
      setError("Trình duyệt chưa mở được video. Có thể thử nút mở trực tiếp bên dưới.");
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="video-box direct-video-box">
      <video
        ref={videoRef}
        controls
        playsInline
        preload="metadata"
        poster={poster || TVT_APPROVED_PORTRAIT}
        src={src}
        onPlay={() => setStarted(true)}
        onTimeUpdate={(event) => onTime?.(event.currentTarget.currentTime)}
        onEnded={onEnded}
        onError={() => setError("Nguồn video chưa tải được trên trình duyệt này.")}
      />
      {!started ? (
        <button className="video-start-button" type="button" onClick={startPlayback} disabled={starting}>
          <PlayCircle aria-hidden="true" />
          <span>{starting ? "Đang mở video..." : "Phát bài học"}</span>
          <small>{title}</small>
        </button>
      ) : null}
      {error ? (
        <div className="video-error-notice" role="alert">
          <span>{error}</span>
          <a href={src} target="_blank" rel="noopener noreferrer">
            Mở video trực tiếp <ExternalLink size={14} />
          </a>
        </div>
      ) : null}
    </div>
  );
}
