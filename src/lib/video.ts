import type { Lesson, ProviderInfo } from "./types";

export function getVideoProviderInfo(src: string): ProviderInfo {
  const url = String(src || "").trim();

  let match = url.match(/(?:iframe\.videodelivery\.net\/|customer-[^/]+\.cloudflarestream\.com\/|cloudflarestream\.com\/)([a-zA-Z0-9_-]+)/);
  if (match) {
    return {
      type: "iframe",
      provider: "cloudflare-stream",
      embed: `https://iframe.videodelivery.net/${match[1]}`,
      thumb: "",
      canEmbed: true,
    };
  }

  match = url.match(/loom\.com\/(?:share|embed)\/([a-zA-Z0-9]+)/);
  if (match) {
    return {
      type: "iframe",
      provider: "loom",
      embed: `https://www.loom.com/embed/${match[1]}?hide_owner=true&hide_share=true&hide_title=true&hideEmbedTopBar=true`,
      thumb: `https://cdn.loom.com/sessions/thumbnails/${match[1]}-with-play.gif`,
      canEmbed: true,
    };
  }

  match =
    url.match(/wistia\.com\/medias\/([a-zA-Z0-9]+)/) ||
    url.match(/fast\.wistia\.net\/embed\/iframe\/([a-zA-Z0-9]+)/);
  if (match) {
    return {
      type: "iframe",
      provider: "wistia",
      embed: `https://fast.wistia.net/embed/iframe/${match[1]}?videoFoam=true`,
      thumb: "",
      canEmbed: true,
    };
  }

  match = url.match(
    /(?:youtube\.com\/watch\?v=|youtube\.com\/live\/|youtu\.be\/|youtube\.com\/embed\/|youtube-nocookie\.com\/embed\/)([a-zA-Z0-9_-]+)/,
  );
  if (match) {
    return {
      type: "iframe",
      provider: "youtube",
      embed: `https://www.youtube-nocookie.com/embed/${match[1]}?rel=0&modestbranding=1`,
      thumb: `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg`,
      canEmbed: true,
    };
  }

  match = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([a-zA-Z0-9_-]+)/);
  if (match) {
    return {
      type: "iframe",
      provider: "google-drive",
      embed: `https://drive.google.com/file/d/${match[1]}/preview`,
      thumb: "",
      canEmbed: true,
    };
  }

  if (/\.(mp4|webm|ogg)(\?|#|$)/i.test(url) || /filesafe\.space\/.+\/media\/.+/i.test(url)) {
    return {
      type: "video",
      provider: "file",
      embed: url,
      thumb: "",
      canEmbed: true,
    };
  }

  return {
    type: "link",
    provider: url ? "external" : "empty",
    embed: url,
    thumb: "",
    canEmbed: false,
  };
}

export function decorateLesson<T extends Omit<Lesson, "provider">>(lesson: T): T & { provider: ProviderInfo } {
  const provider = getVideoProviderInfo(lesson.src);
  return {
    ...lesson,
    provider,
    thumb: lesson.thumb || provider.thumb || "",
  };
}

export function providerLabel(provider: ProviderInfo | undefined) {
  if (!provider) return "Video";
  if (provider.provider === "cloudflare-stream") return "Cloudflare";
  if (provider.provider === "youtube") return "YouTube";
  if (provider.provider === "loom") return "Loom";
  if (provider.provider === "wistia") return "Wistia";
  if (provider.provider === "google-drive") return "Google Drive";
  if (provider.provider === "file") return "MP4/GHL";
  if (provider.provider === "external") return "Link";
  return "Video";
}
