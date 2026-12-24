// 全部 engine tests 一次過跑（本地 PC / CI）：bun run test
// 每個 suite 獨立 process，逐項證據輸出；任何一個失敗 exit 1。
const suites = [
  "engine-fuzz", "systems", "evolution", "combat", "dialogue",
  "persona-dre", "npc-memory", "world2d", "dre-differential", "upgrade", "deepseek",
];
let failed = 0;
for (const suite of suites) {
  const proc = Bun.spawnSync(["bun", `tests/${suite}.ts`], { stdout: "pipe", stderr: "pipe" });
  const out = new TextDecoder().decode(proc.stdout);
  const tail = out.trim().split("\n").slice(-2).join(" / ");
  const ok = proc.exitCode === 0;
  if (!ok) failed++;
  console.log(`${ok ? "✅" : "❌"} ${suite}: ${tail}`);
  if (!ok) console.log(new TextDecoder().decode(proc.stderr).slice(-2000));
}
console.log(`\n${suites.length} suites，失敗 ${failed}`);
if (failed > 0) process.exit(1);
