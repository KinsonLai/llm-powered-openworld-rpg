// DeepSeek 官方 API client（敘事/私聊主力）。
// 官方文件：POST https://api.deepseek.com/chat/completions，Authorization: Bearer <key>，
// model deepseek-flash（DeepSeek-V4.1-Flash-1214）。關閉 thinking 求快，JSON 結構輸出。
// key 只喺 server 用，永不返 client；儲存前 AES-GCM 加密（平台無專用 secret 保險箱，
// master key 與密文同存 artifact DB，只防明文外洩，唔防 DB 持有者——UI 有老實說明）。

export const DEEPSEEK_URL = "https://api.deepseek.com/chat/completions";
export const DEEPSEEK_MODEL = "deepseek-flash";
export const DEEPSEEK_TIMEOUT_MS = 25_000;

export class DeepSeekError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function buildDeepSeekRequest(
  key: string, system: string, prompt: string, maxTokens: number, timeoutMs = DEEPSEEK_TIMEOUT_MS,
): { url: string; init: RequestInit } {
  return {
    url: DEEPSEEK_URL,
    init: {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
        thinking: { type: "disabled" },
        response_format: { type: "json_object" },
        temperature: 0.6,
        max_tokens: maxTokens,
        stream: false,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    },
  };
}

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

// 回傳模型輸出文字（預期係 JSON 字串）；失敗 throw DeepSeekError，caller 負責 fallback。
export async function callDeepSeek(
  fetchFn: FetchFn, key: string, system: string, prompt: string, maxTokens: number, timeoutMs?: number,
): Promise<string> {
  const { url, init } = buildDeepSeekRequest(key, system, prompt, maxTokens, timeoutMs);
  let res: Response;
  try {
    res = await fetchFn(url, init);
  } catch (e) {
    const name = e instanceof Error ? e.name : "";
    throw new DeepSeekError(0, name === "TimeoutError" || name === "AbortError" ? "DeepSeek 超時" : "DeepSeek 連線失敗");
  }
  if (!res.ok) {
    throw new DeepSeekError(res.status, `DeepSeek 回應 ${res.status}`);
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content?.trim() ?? "";
  if (!content) throw new DeepSeekError(res.status, "DeepSeek 回應為空");
  return content;
}

export function parseJsonContent(content: string): unknown {
  const cleaned = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  return JSON.parse(cleaned) as unknown;
}

// --- key 加密儲存（AES-GCM，WebCrypto） ---
function toB64(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}
function fromB64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function newMasterKeyB64(): string {
  return toB64(crypto.getRandomValues(new Uint8Array(32)));
}

function buf(u: Uint8Array): ArrayBuffer {
  return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;
}
async function aesKey(masterB64: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", buf(fromB64(masterB64)), "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptApiKey(masterB64: string, apiKey: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: buf(iv) },
    await aesKey(masterB64),
    new TextEncoder().encode(apiKey),
  );
  return JSON.stringify({ iv: toB64(iv), ct: toB64(new Uint8Array(ct)) });
}

export async function decryptApiKey(masterB64: string, stored: string): Promise<string> {
  const parsed = JSON.parse(stored) as { iv: string; ct: string };
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: buf(fromB64(parsed.iv)) },
    await aesKey(masterB64),
    buf(fromB64(parsed.ct)),
  );
  return new TextDecoder().decode(pt);
}
