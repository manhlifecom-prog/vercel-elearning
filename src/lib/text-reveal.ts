type RevealOptions = {
  requestFrame: (callback: (time: number) => void) => number;
  cancelFrame: (id: number) => void;
  now: () => number;
  shouldAnimate: () => boolean;
};

const segmenter =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("vi", { granularity: "grapheme" })
    : null;

/** Smooth out SSE bursts without delaying network reads or splitting accents. */
export function createTextReveal(
  onDelta: (delta: string) => void,
  options: RevealOptions,
) {
  let queued = "";
  let frame: number | null = null;
  let lastTime = 0;
  let deadline = 0;
  let credit = 0;
  let cancelled = false;
  let resolveFinish: (() => void) | null = null;

  function settle() {
    if (!queued && resolveFinish) {
      resolveFinish();
      resolveFinish = null;
    }
  }

  function flush() {
    if (frame !== null) options.cancelFrame(frame);
    frame = null;
    if (queued) {
      const delta = queued;
      queued = "";
      onDelta(delta);
    }
    credit = 0;
    settle();
  }

  function tick(time: number) {
    frame = null;
    if (cancelled) return;
    if (!options.shouldAnimate()) {
      flush();
      return;
    }
    const parts = segmenter
      ? Array.from(segmenter.segment(queued), (item) => item.segment)
      : Array.from(queued);
    const elapsed = Math.max(0, Math.min(64, time - lastTime));
    lastTime = time;
    // Catch up within about a second even if the server sends a large burst.
    const perSecond = Math.max(
      180,
      (parts.length * 1000) / Math.max(16, deadline - time),
    );
    credit += (elapsed * perSecond) / 1000;
    const count = Math.min(parts.length, Math.max(1, Math.floor(credit)));
    credit = Math.max(0, credit - count);
    const delta = parts.slice(0, count).join("");
    queued = queued.slice(delta.length);
    if (delta) onDelta(delta);
    if (queued) frame = options.requestFrame(tick);
    else {
      credit = 0;
      settle();
    }
  }

  return {
    append(delta: string) {
      if (cancelled || !delta) return;
      if (!queued) {
        lastTime = options.now();
        deadline = lastTime + 1000;
      }
      queued += delta;
      if (!options.shouldAnimate()) {
        flush();
        return;
      }
      if (frame === null) frame = options.requestFrame(tick);
    },
    finish() {
      if (cancelled || !queued) return Promise.resolve();
      return new Promise<void>((resolve) => {
        resolveFinish = resolve;
        if (!options.shouldAnimate()) flush();
      });
    },
    flush,
    cancel() {
      cancelled = true;
      if (frame !== null) options.cancelFrame(frame);
      frame = null;
      queued = "";
      settle();
    },
  };
}
