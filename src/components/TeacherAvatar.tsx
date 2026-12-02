"use client";
import { useState } from "react";
import { DEFAULT_TUTOR_AGENT_ID } from "@/lib/default-tutor";
import { TVT_APPROVED_PORTRAIT } from "./BrandedMedia";
export default function TeacherAvatar({
  agent,
  src,
}: {
  agent: { id?: string; name?: string; avatar_url?: string | null };
  src?: string;
}) {
  const [failedSrc, setFailedSrc] = useState("");
  const image =
    src ||
    agent.avatar_url ||
    (agent.id === DEFAULT_TUTOR_AGENT_ID ? TVT_APPROVED_PORTRAIT : "");
  const name = (agent.name || "Giáo viên AI")
    .split(" · ")[0]
    .split(/\s+[—–-]\s+/u)[0]
    .replace(/\s*AI$/u, "");
  const initials = name
    .split(/\s+/u)
    .map((part) => part[0])
    .slice(-2)
    .join("");
  const tone =
    Array.from(agent.id || name).reduce(
      (total, ch) => total + ch.charCodeAt(0),
      0,
    ) % 3;
  return (
    <span className={`teacher-avatar teacher-avatar-${tone}`}>
      {image &&
      failedSrc !==
        image /* eslint-disable-next-line @next/next/no-img-element */ ? (
        <img
          src={image}
          alt={agent.name || "Giáo viên AI"}
          decoding="async"
          onError={() => setFailedSrc(image)}
        />
      ) : (
        <span aria-label={agent.name || "Giáo viên AI"}>{initials}</span>
      )}
    </span>
  );
}
