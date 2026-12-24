// 全 project DRE differential（2026-12-24）：改前 golden + 主人投訴
// 七項逐項重放 + 逐 core 不變量。golden 值係 DRE 開工前喺舊 code
// 實測捉低（kernel 統一/guard 拆出/UI 拆模組之前），改後必須逐字一致。
// 跑法：bun tests/dre-differential.ts
import { readFileSync } from "node:fs";
import { hash01, hash32, parseQty, rngFrom } from "../server/src/kernel";
import { GUARD_RULE_IDS, validateNarrationBlocks } from "../server/src/guard";
import {
  adjudicate, newGame, newGameFromPackage, visibleNpcs,
} from "../server/src/engine";
import { defaultPackage } from "../server/src/catalog";
import { cardFor, composePersonaLine, decidePersona, faceFor } from "../server/src/persona";

let failures = 0; let total = 0;
function check(name: string, ok: boolean, evidence: string) {
  total++;
  console.log(`| ${name} | ${ok ? "✅" : "❌ FAIL"} | ${evidence} |`);
  if (!ok) failures++;
}

// ── Kernel golden（改前舊 code 實測值）──────────────────────────────
{
  const r = rngFrom(12345);
  const seq = [r(), r(), r(), r(), r()].map((x) => x.toFixed(10)).join(",");
  check("kernel·rngFrom序列不變",
    seq === "0.9797282678,0.3067522645,0.4842054215,0.8179344125,0.5094283693", seq);
  check("kernel·hash不變",
    hash32(7, "aura", 3, 4) === 892398070 && hash32(99, "x") === 1436996888
    && hash01(7, "dev", 1).toFixed(10) === "0.6530409458",
    `${hash32(7, "aura", 3, 4)}/${hash32(99, "x")}/${hash01(7, "dev", 1).toFixed(10)}`);
  const q = ["買五個", "買十三個", "買20個", "買兩個", "買一百個"].map(parseQty).join(",");
  check("kernel·parseQty不變", q === "5,13,20,2,1", q);
  // engine state RNG 序列（存檔 canon）：同 seed 同行動序列，終局一致
  const s = newGame(4242);
  const outs: string[] = [];
  for (const t of ["打坐修煉", "探索周圍", "打坐修煉", "去坊市", "探索周圍"]) {
    const a = adjudicate(s, t);
    outs.push(`${s.day}/${s.qi}/${s.stones}/${s.hp}/${a.facts.length}`);
  }
  check("kernel·engine回合序列不變",
    outs.join(" | ") === "2/5/30/132/2 | 2/5/30/132/1 | 2/8/30/132/2 | 2/8/30/132/3 | 2/8/30/132/5",
    outs.join(" | "));
}

// ── 投訴 1+2：代收靈石幻覺 / exact 真氣身家 ─────────────────────────
{
  const v = validateNarrationBlocks(
    ["不見了 13 靈石，散落找不回"],
    [{ type: "scene", text: "你身上少了十三塊靈石，是他們替你收著的，問過才知。", referencedFactIndexes: [0] }],
  );
  check("投訴1·代收靈石原句被擋", v.length === 3, v.join("；"));
  const v2 = validateNarrationBlocks(
    ["你打坐調息，真氣恢復大半"],
    [{ type: "dialogue", text: "你真氣只剩十三點，靈石四十五塊，我都看得出。", referencedFactIndexes: [0] }],
  );
  check("投訴2·exact真氣身家被擋", v2.length > 0, v2.join("；"));
  check("guard·規則管線齊全", GUARD_RULE_IDS.length === 10, GUARD_RULE_IDS.join(","));
}

// ── 投訴 3：石頭消失 ────────────────────────────────────────────────
{
  const s = newGameFromPackage(defaultPackage("village"), 42);
  s.pending = null;
  adjudicate(s, "去青石鎮");
  const shitou = s.npcs.find((n) => n.id === "shitou");
  check("投訴3·石頭跟隨唔消失",
    shitou?.locationId === s.locationId && visibleNpcs(s).some((n) => n.id === "shitou"),
    `玩家@${s.locationId} 石頭@${shitou?.locationId}`);
}

// ── 投訴 4：戰鬥等 LLM（結算同步、零 LLM 依賴）──────────────────────
{
  const s = newGame(777);
  s.pending = null; s.realmIdx = 3; s.hp = 999;
  s.combat = { enemyName: "赤眼妖狼", enemyHp: 200, enemyMaxHp: 200, enemyAtk: 8, enemyRealm: "練氣三層", enemyRealmIdx: 3, lootName: "妖獸內丹" };
  const t0 = performance.now();
  let rounds = 0;
  while (s.combat && rounds < 12) { adjudicate(s, "攻擊"); rounds++; }
  const ms = performance.now() - t0;
  check("投訴4·戰鬥同步結算唔等LLM", rounds > 0 && ms < 1000,
    `${rounds} 回合結算共 ${ms.toFixed(1)}ms（敘事異步補寫，唔阻塞下一招）`);
}

// ── 投訴 5：陸青崖降智 ──────────────────────────────────────────────
{
  const lu = { id: "lu", name: "陸青崖", role: "青嵐宗使者", realm: "築基初期", agenda: "嚟青石鎮接引新弟子，暗中觀察邊個值得栽培", known: "" };
  const card = cardFor(lu);
  const face = faceFor(card, { affinity: 10, trust: 5, hostility: 0, realmGap: 8 });
  const lines = (["smalltalk", "confess", "probe"] as const).map((kind) => {
    const topic = kind === "probe" ? "faction" : "recent";
    const d = decidePersona(card, face, kind, topic, "reject");
    return composePersonaLine(card, face, d, { kind, topicId: topic, outcome: "reject", seed: "dre" });
  });
  check("投訴5·陸青崖唔降智唔翻臉",
    lines.every((l) => !/受死|冷笑|不必再說，我意已決/.test(l)) && face === "superior",
    lines.join(" / "));
}

// ── 投訴 6+7：UI 按鈕牆 / 鍵盤彈出（源碼結構證據 + audit 截圖）──────
{
  const controls = readFileSync(new URL("../client/src/controls.tsx", import.meta.url), "utf8");
  const mapView = readFileSync(new URL("../client/src/MapView.tsx", import.meta.url), "utf8");
  const app = readFileSync(new URL("../client/src/App.tsx", import.meta.url), "utf8");
  check("投訴6·交談預設只出3建議",
    controls.includes("recs.slice(0, 3)"), "controls.tsx shownRecs = recs.slice(0, 3)，進階兩步先展開");
  const autoFocusCount = (app.match(/autoFocus/g) ?? []).length
    + (controls.match(/autoFocus/g) ?? []).length;
  check("投訴7·鍵盤唔自動彈",
    autoFocusCount === 1 && app.includes("if (freeInputOpen) inputRef.current?.focus()"),
    `autoFocus 只剩改存檔名 1 處；自由輸入撳開先 focus（freeInputOpen gate）`);
  // 2D 地圖呈現層獨立 MapView.tsx（唔塞返入 App monolith），App 只做接線
  check("UI·控制台已拆模組",
    app.split("\n").length < 2400 && controls.split("\n").length > 400
      && mapView.split("\n").length > 600 && app.includes('from "./MapView"'),
    `App.tsx ${app.split("\n").length} 行（原 2682）/ controls.tsx ${controls.split("\n").length} 行 / MapView.tsx ${mapView.split("\n").length} 行`);
}

// ── 逐 core 不變量（數字喺各自 suite，呢度鎖入口存在同快速抽查）─────
{
  // 經濟守恆抽查：買賣帳本
  const s = newGame(31337);
  s.pending = null; s.stones = 500;
  adjudicate(s, "去坊市");
  const before = s.stones;
  adjudicate(s, "買五個靈草");
  check("經濟·買入扣帳", s.stones === before - 25, `靈石 ${before}→${s.stones}（5×5）`);
  // 世界 seed 確定性：同 seed 同開局
  const a = newGame(2024); const b = newGame(2024);
  check("世界·seed確定性",
    JSON.stringify(a.locations) === JSON.stringify(b.locations)
    && a.npcs.length === b.npcs.length,
    `地點 ${a.locations.length} 個、NPC ${a.npcs.length} 個，兩次生成一致`);
}

console.log(`\nDRE differential 總計 ${total} 項，失敗 ${failures} 項`);
if (failures > 0) process.exit(1);
