export async function consumeAnswerStream(
  response: Response,
  onDelta: (delta: string) => void | Promise<void>,
  onDone: (citations: Array<{ title?: string }>, usage: {inputTokens:number;outputTokens:number;totalTokens:number} | null | undefined, model: string | undefined) => void,
) {
  if (!response.body) throw new Error("Phản hồi AI không có dữ liệu.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let completed = false;
  const consumeFrame = async (frame: string) => {
    const event = frame.match(/^event:\s*(.+)$/m)?.[1]?.trim();
    const raw = frame.split("\n").filter(line => line.startsWith("data:")).map(line => line.slice(5).trimStart()).join("\n");
    if (!raw) return;
    const payload = JSON.parse(raw);
    if (event === "error") throw new Error(payload.error || payload.message || "Kết nối AI bị gián đoạn. Vui lòng thử lại.");
    if (event === "delta") await onDelta(String(payload.delta || ""));
    if (event === "done") {
      completed = true;
      onDone(Array.isArray(payload.citations) ? payload.citations : [], payload.usage || null, typeof payload.model === "string" ? payload.model : undefined);
    }
  };
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      let boundary: RegExpExecArray | null;
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const frame = buffer.slice(0, boundary.index).replace(/\r\n/g, "\n");
        buffer = buffer.slice(boundary.index + boundary[0].length);
        await consumeFrame(frame);
      }
      if (done) break;
    }
    if (buffer.trim()) await consumeFrame(buffer.replace(/\r\n/g, "\n"));
    if (!completed) throw new Error("Câu trả lời bị ngắt giữa chừng. Vui lòng gửi lại câu hỏi.");
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
