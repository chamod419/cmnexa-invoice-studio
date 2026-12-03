import "server-only";

export async function readBoundedJson(
  request: Request,
  maxBytes: number,
): Promise<unknown> {
  if (!request.body) return null;

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let byteCount = 0;
  let text = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      byteCount += value.byteLength;

      if (byteCount > maxBytes) {
        await reader.cancel();
        throw new RangeError("Request body is too large.");
      }

      text += decoder.decode(value, { stream: true });
    }

    return JSON.parse(text + decoder.decode()) as unknown;
  } finally {
    reader.releaseLock();
  }
}