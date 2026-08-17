import { NextResponse } from "next/server";

export type AuthTimingStep = "auth" | "profile" | "grant" | "session";

export function createAuthTrace(requestId = crypto.randomUUID()) {
  const startedAt = performance.now();
  const marks: Partial<Record<AuthTimingStep, number>> = {};

  return {
    requestId,
    mark(step: AuthTimingStep) {
      marks[step] = Math.max(0, Math.round(performance.now() - startedAt));
    },
    apply(response: NextResponse, outcome: string) {
      const total = Math.max(0, Math.round(performance.now() - startedAt));
      const timing = Object.entries(marks)
        .map(([name, duration]) => `${name};dur=${duration}`)
        .concat(`total;dur=${total}`)
        .join(", ");
      response.headers.set("Server-Timing", timing);
      response.headers.set("X-Request-Id", requestId);
      response.headers.set("Cache-Control", "private, no-cache, no-store, must-revalidate");
      console.info(JSON.stringify({ event: "public_auth", requestId, outcome, totalMs: total, stepsMs: marks }));
      return response;
    },
  };
}
