/* eslint-disable @next/next/no-img-element */
"use client";

import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LessonSlide } from "@/lib/types";

function safeVisualUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && [
      "assets.cdn.filesafe.space",
      "imagedelivery.net",
      "iframe.videodelivery.net",
      "videodelivery.net",
    ].some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
      ? url.toString()
      : "";
  } catch {
    return "";
  }
}

export function SlideLessonPlayer({ lessonTitle, slides }: { lessonTitle: string; slides: LessonSlide[] }) {
  const deckRef = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState(0);
  const [fullscreenFallback, setFullscreenFallback] = useState(false);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const slide = slides[index];

  useEffect(() => {
    function onFullscreenChange() {
      setNativeFullscreen(document.fullscreenElement === deckRef.current);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowLeft") setIndex((current) => Math.max(0, current - 1));
      if (event.key === "ArrowRight") setIndex((current) => Math.min(slides.length - 1, current + 1));
      if (event.key === "Escape" && fullscreenFallback) setFullscreenFallback(false);
    }
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [fullscreenFallback, slides.length]);

  const progress = useMemo(() => slides.length ? Math.round(((index + 1) / slides.length) * 100) : 0, [index, slides.length]);

  async function toggleFullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
      return;
    }
    if (deckRef.current?.requestFullscreen) {
      await deckRef.current.requestFullscreen().catch(() => setFullscreenFallback(true));
      return;
    }
    setFullscreenFallback((current) => !current);
  }

  if (!slide) return null;
  const imageUrl = safeVisualUrl(slide.imageUrl || "");
  const videoUrl = safeVisualUrl(slide.video?.src || "");
  const fullscreen = nativeFullscreen || fullscreenFallback;

  return (
    <div className={`slide-lesson-shell ${fullscreenFallback ? "fullscreen-fallback" : ""}`} ref={deckRef}>
      <div className="slide-lesson-topbar">
        <div><span>Slide bài học</span><strong>{lessonTitle}</strong></div>
        <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Thoát toàn màn hình" : "Xem slide toàn màn hình"}>
          {fullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          <span>{fullscreen ? "Thu nhỏ" : "Toàn màn hình"}</span>
        </button>
      </div>
      <div className="slide-lesson-stage" aria-live="polite" aria-atomic="true">
        <article>
          <div className="slide-copy">
            {slide.eyebrow ? <span>{slide.eyebrow}</span> : null}
            <h2>{slide.title}</h2>
            {(slide.paragraphs || []).map((paragraph, paragraphIndex) => <p key={`${slide.id}-p-${paragraphIndex}`}>{paragraph}</p>)}
            {slide.bullets?.length ? <ul>{slide.bullets.map((bullet, bulletIndex) => <li key={`${slide.id}-b-${bulletIndex}`}>{bullet}</li>)}</ul> : null}
          </div>
          {videoUrl && slide.video ? (
            <div className="slide-media">
              {slide.video.provider === "cloudflare-stream" ? (
                <iframe src={videoUrl} title={`Video trong slide: ${slide.title}`} allow="fullscreen; picture-in-picture; encrypted-media" sandbox="allow-scripts allow-same-origin allow-presentation" allowFullScreen />
              ) : (
                <video src={videoUrl} poster={safeVisualUrl(slide.video.poster || "") || undefined} controls playsInline preload="metadata" aria-label={`Video trong slide: ${slide.title}`} />
              )}
            </div>
          ) : imageUrl ? (
            <div className="slide-media"><img src={imageUrl} alt={slide.imageAlt || ""} /></div>
          ) : (
            <div className="slide-media slide-media-text" aria-hidden="true"><Play size={44} /><span>Nội dung bài học</span></div>
          )}
        </article>
      </div>
      <div className="slide-lesson-controls">
        <button type="button" onClick={() => setIndex((current) => Math.max(0, current - 1))} disabled={index === 0}><ChevronLeft size={18} />Slide trước</button>
        <div><span>{index + 1}/{slides.length}</span><i><b style={{ width: `${progress}%` }} /></i></div>
        <button type="button" onClick={() => setIndex((current) => Math.min(slides.length - 1, current + 1))} disabled={index === slides.length - 1}>Slide tiếp<ChevronRight size={18} /></button>
      </div>
    </div>
  );
}
