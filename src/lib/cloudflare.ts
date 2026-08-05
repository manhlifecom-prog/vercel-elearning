import "server-only";

import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

type StreamApiResult = {
  uid?: string;
  thumbnail?: string;
  readyToStream?: boolean;
  status?: {
    state?: string;
    errorReasonText?: string;
  };
  playback?: {
    hls?: string;
    dash?: string;
  };
};

export function isCloudflareVideoConfigured() {
  return Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID &&
      process.env.CLOUDFLARE_API_TOKEN &&
      process.env.CLOUDFLARE_R2_BUCKET &&
      process.env.CLOUDFLARE_R2_ACCESS_KEY_ID &&
      process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
  );
}

function requireCloudflareEnv() {
  const env = {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID || "",
    apiToken: process.env.CLOUDFLARE_API_TOKEN || "",
    bucket: process.env.CLOUDFLARE_R2_BUCKET || "",
    accessKeyId: process.env.CLOUDFLARE_R2_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || "",
  };

  if (!env.accountId || !env.apiToken || !env.bucket || !env.accessKeyId || !env.secretAccessKey) {
    throw new Error("Cloudflare chưa được cấu hình đủ env.");
  }

  return env;
}

function getR2Client() {
  const env = requireCloudflareEnv();
  return new S3Client({
    region: "auto",
    endpoint: `https://${env.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: env.accessKeyId,
      secretAccessKey: env.secretAccessKey,
    },
  });
}

export function makeR2VideoKey(courseId: string, filename: string) {
  const safeCourse = String(courseId || "course").replace(/[^a-z0-9_-]+/gi, "-").slice(0, 80);
  const safeFile = String(filename || "video.mp4")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._-]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
  return `videos/${safeCourse}/${Date.now().toString(36)}-${safeFile || "video.mp4"}`;
}

export async function createR2PutUrl(input: { key: string; mimeType: string }) {
  const env = requireCloudflareEnv();
  const command = new PutObjectCommand({
    Bucket: env.bucket,
    Key: input.key,
    ContentType: input.mimeType || "video/mp4",
  });
  return getSignedUrl(getR2Client(), command, { expiresIn: 3600 });
}

export async function createR2GetUrl(key: string, expiresIn = 3600) {
  const env = requireCloudflareEnv();
  const command = new GetObjectCommand({
    Bucket: env.bucket,
    Key: key,
  });
  return getSignedUrl(getR2Client(), command, { expiresIn });
}

function normalizeStreamStatus(result: StreamApiResult) {
  if (result.readyToStream) return "ready";
  const state = String(result.status?.state || "").toLowerCase();
  if (state === "error" || state === "failed") return "error";
  if (state === "ready") return "ready";
  return "processing";
}

function streamIframeUrl(uid: string) {
  return uid ? `https://iframe.videodelivery.net/${uid}` : "";
}

export async function createCloudflareStreamCopy(input: { sourceUrl: string; title: string }) {
  const env = requireCloudflareEnv();
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.accountId}/stream/copy`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.apiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      url: input.sourceUrl,
      meta: {
        name: input.title,
      },
    }),
  });
  const json = (await response.json()) as { success?: boolean; result?: StreamApiResult; errors?: Array<{ message?: string }> };
  if (!response.ok || !json.success || !json.result?.uid) {
    throw new Error(json.errors?.[0]?.message || "Không tạo được Cloudflare Stream copy.");
  }
  const result = json.result;
  const uid = result.uid as string;
  return {
    uid,
    status: normalizeStreamStatus(result),
    thumbnailUrl: result.thumbnail || "",
    playbackUrl: streamIframeUrl(uid),
    errorMessage: result.status?.errorReasonText || "",
  };
}

export async function getCloudflareStreamDetails(uid: string) {
  const env = requireCloudflareEnv();
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.accountId}/stream/${uid}`, {
    headers: {
      Authorization: `Bearer ${env.apiToken}`,
    },
  });
  const json = (await response.json()) as { success?: boolean; result?: StreamApiResult; errors?: Array<{ message?: string }> };
  if (!response.ok || !json.success || !json.result) {
    throw new Error(json.errors?.[0]?.message || "Không đọc được trạng thái Cloudflare Stream.");
  }
  const result = json.result;
  return {
    uid: uid,
    status: normalizeStreamStatus(result),
    thumbnailUrl: result.thumbnail || "",
    playbackUrl: streamIframeUrl(uid),
    errorMessage: result.status?.errorReasonText || "",
  };
}
