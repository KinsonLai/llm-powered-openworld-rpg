// DeepSeek client mock 測試：請求格式、解析、錯誤、key 加密往返。
// bun tests/deepseek.ts
import {
  DEEPSEEK_MODEL, DEEPSEEK_URL, DeepSeekError, buildDeepSeekRequest,
  callDeepSeek, decryptApiKey, encryptApiKey, newMasterKeyB64, parseJsonContent,
} from "../server/src/deepseek";

let failures = 0;
function check(name: string, ok: boolean, evidence: string) {
  console.log(`${ok ? "✅" : "❌ FAIL"} ${name} — ${evidence}`);
  if (!ok) failures++;
}

// 請求格式
{
  const { url, init } = buildDeepSeekRequest("sk-test1234", "sys", "prompt json", 650);
  const body = JSON.parse(String(init.body)) as Record<string, unknown>;
  const headers = init.headers as Record<string, string>;
  check("endpoint", url === "https://api.deepseek.com/chat/completions" && url === DEEPSEEK_URL, url);
  check("method+auth", init.method === "POST" && headers.Authorization === "Bearer sk-test1234", `${init.method} ${headers.Authorization?.slice(0, 13)}…`);
  check("model", body.model === "deepseek-flash" && body.model === DEEPSEEK_MODEL, String(body.model));
  check("thinking disabled", JSON.stringify(body.thinking) === JSON.stringify({ type: "disabled" }), JSON.stringify(body.thinking));
  check("json output", JSON.stringify(body.response_format) === JSON.stringify({ type: "json_object" }), JSON.stringify(body.response_format));
  check("messages", Array.isArray(body.messages) && (body.messages as unknown[]).length === 2, "system+user");
}

// mock 成功回應解析
{
  const mockFetch = async () => new Response(JSON.stringify({
    choices: [{ message: { content: '{"blocks":[{"type":"scene","text":"山風拂面。"}]}' } }],
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  const content = await callDeepSeek(mockFetch, "sk-x", "s", "p json", 100);
  const parsed = parseJsonContent(content) as { blocks: { text: string }[] };
  check("mock 解析", parsed.blocks[0]?.text === "山風拂面。", content.slice(0, 40));
}

// mock 401 -> DeepSeekError status
{
  const mockFetch = async () => new Response("unauthorized", { status: 401 });
  try {
    await callDeepSeek(mockFetch, "sk-bad", "s", "p", 10);
    check("401 拋錯", false, "未拋錯");
  } catch (e) {
    check("401 拋錯", e instanceof DeepSeekError && e.status === 401, e instanceof Error ? e.message : String(e));
  }
}

// mock 網絡失敗 -> status 0
{
  const mockFetch = async () => { throw new Error("boom"); };
  try {
    await callDeepSeek(mockFetch, "sk-x", "s", "p", 10);
    check("網絡失敗拋錯", false, "未拋錯");
  } catch (e) {
    check("網絡失敗拋錯", e instanceof DeepSeekError && e.status === 0, e instanceof Error ? e.message : String(e));
  }
}

// key 加密往返 + 密文不含明文
{
  const master = newMasterKeyB64();
  const enc = await encryptApiKey(master, "sk-secretvalue9999");
  const dec = await decryptApiKey(master, enc);
  check("加密往返", dec === "sk-secretvalue9999", dec.slice(0, 3) + "…");
  check("密文無明文", !enc.includes("secretvalue"), enc.slice(0, 32) + "…");
}

console.log(failures === 0 ? "ALL PASS" : `${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
