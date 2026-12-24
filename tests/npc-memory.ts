// NPC 獨立記憶與技能 tests（2026-12-24）
// 跑法：bun tests/npc-memory.ts
import {
  adjudicate, ensureNpcMinds, mindOf, newGame, normalizeState,
  publicState, rememberNpc, runSystemCommand, spawnNpc, visibleNpcs,
  type State,
} from "../server/src/engine";
import {
  commitJournal, createMind, dialogueMindBonus, hearRumor, humanBeat,
  inferMemory, knowsAbout, learnSkill, openCommitments, publicMindView,
  recallFor, summarizeChapter, useSkill,
} from "../server/src/npc";

let failures = 0; let total = 0;
function check(name: string, ok: boolean, evidence: string) {
  total++;
  console.log(`| ${name} | ${ok ? "✅" : "❌ FAIL"} | ${evidence} |`);
  if (!ok) failures++;
}
const fresh = (seed = 4242): State => {
  const s = newGame(seed);
  s.pending = null;
  ensureNpcMinds(s);
  return s;
};

// ── 1. 每個開局 NPC 都有完整獨立 mind ──────────────────────────
{
  const s = fresh();
  const minds = ensureNpcMinds(s);
  const complete = s.npcs.every((n) => {
    const m = minds[n.id];
    return m && m.values.length >= 3 && m.drive && m.fear && m.busyWith
      && m.journal.length >= 2 && m.skills.length >= 2
      && m.relations["player"] && m.unfinished.length >= 1
      && m.speechHabits.length >= 1 && m.biases.length >= 1;
  });
  check("完整人物卡", complete,
    `${s.npcs.length} 個 NPC 全部有 values/drive/fear/busy/journal/skills/關係帳/心事`);
  const lu = mindOf(s, s.npcs.find((n) => n.id === "lu") as never);
  const su = mindOf(s, s.npcs.find((n) => n.id === "su") as never);
  check("技能按身份分化",
    lu.skills.some((x) => x.name === "青嵐劍法")
    && su.skills.some((x) => x.name === "議價")
    && lu.skills.every((x) => x.source.length > 0),
    `陸青崖:${lu.skills.map((x) => `${x.name}Lv${x.level}`).join("/")} 蘇三娘:${su.skills.map((x) => `${x.name}Lv${x.level}`).join("/")}`);
  check("秘密只喺自己 mind",
    lu.secrets.length === 1 && !JSON.stringify(publicMindView(lu)).includes(lu.secrets[0]?.detail ?? "x"),
    "publicMindView 唔含秘密原文");
}

// ── 2. 記憶嚴格隔離：A 知道嘅 B 唔知 ───────────────────────────
{
  const s = fresh();
  const lu = s.npcs.find((n) => n.id === "lu") as never;
  const su = s.npcs.find((n) => n.id === "su") as never;
  rememberNpc(s, "lu", "grudge", "你曾當眾羞辱陸青崖的劍法", 55);
  const luMind = mindOf(s, lu); const suMind = mindOf(s, su);
  check("兩NPC記憶隔離",
    knowsAbout(luMind, "羞辱") && !knowsAbout(suMind, "羞辱")
    && recallFor(suMind, ["羞辱"]).length === 0
    && openCommitments(suMind, "grudge").length === 0,
    `陸青崖 journal ${luMind.journal.length} 條含羞辱；蘇三娘 0 條、記仇 0`);
  // 交談只入當事人 journal
  s.locationId = "town";
  const suBefore = suMind.journal.length;
  adjudicate(s, "與陸青崖交談");
  check("交談唔洩露俾第三者",
    mindOf(s, su).journal.length === suBefore,
    `蘇三娘 journal 前後 ${suBefore}→${mindOf(s, su).journal.length}（陸青崖喺青石鎮交談，蘇三娘喺坊市）`);
}

// ── 3. 寫入紀律：未裁決意圖 / LLM 講法唔入 journal ─────────────
{
  const s = fresh();
  const lu = s.npcs.find((n) => n.id === "lu") as never;
  const m = mindOf(s, lu);
  const before = m.journal.length;
  const r1 = commitJournal(m, {
    adjudicated: false, sourceKind: "intent", day: s.day, turn: s.turn,
    layer: "witnessed", kind: "dialogue", detail: "玩家打算說服陸青崖背叛",
    source: "玩家意圖", reliability: 90, weight: 50, about: ["player"],
  });
  const r2 = commitJournal(m, {
    adjudicated: true, sourceKind: "llm", day: s.day, turn: s.turn,
    layer: "witnessed", kind: "dialogue", detail: "陸青崖答應送你神器",
    source: "LLM敘事", reliability: 90, weight: 50, about: ["player"],
  });
  const r3 = commitJournal(m, {
    adjudicated: true, sourceKind: "heard", day: s.day, turn: s.turn,
    layer: "witnessed", kind: "rumor", detail: "聽聞冒充親歷",
    source: "傳聞", reliability: 90, weight: 50, about: ["player"],
  });
  check("未裁決意圖唔入journal", !r1 && !r2 && !r3 && m.journal.length === before,
    `intent=${r1} llm=${r2} heard冒充witnessed=${r3}，journal ${before}→${m.journal.length}`);
}

// ── 4. 傳聞失真入聽聞層，唔入真相 ─────────────────────────────
{
  const s = fresh();
  const su = s.npcs.find((n) => n.id === "su") as never;
  const m = mindOf(s, su);
  hearRumor(m, "長風喺鎮上殺咗3個村民", 3, 99, s.day, s.turn, "跑街少年");
  const entry = m.journal[m.journal.length - 1];
  check("傳聞失真",
    entry?.layer === "heard" && (entry?.reliability ?? 100) <= 30
    && entry?.detail !== "長風喺鎮上殺咗3個村民",
    `原文「殺咗3個」→「${entry?.detail}」可靠度 ${entry?.reliability}`);
  inferMemory(m, "長風大概係某勢力派嚟嘅探子", "行蹤可疑", s.day, s.turn);
  const inf = m.journal[m.journal.length - 1];
  check("推測層分開", inf?.layer === "inferred" && (inf?.reliability ?? 100) <= 40,
    `推測可靠度 ${inf?.reliability}，唔當事實`);
}

// ── 5. 新 NPC 生成：玩家決策招募，完整記憶 + 防雙胞胎 + 持久 ──
{
  const s = fresh(777);
  s.locationId = "market"; s.stones = 200;
  const before = s.npcs.length;
  const r = adjudicate(s, "招募一個護衛");
  const spawned = s.npcs[s.npcs.length - 1] as never as { id: string; name: string; role: string };
  const m = mindOf(s, spawned as never);
  check("招募生成全新NPC",
    s.npcs.length === before + 1 && spawned.role === "江湖護衛"
    && m.journal.length >= 3 && m.skills.length >= 2
    && m.relations["player"] !== undefined
    && Object.keys(m.relations).length >= 3
    && m.origin.kind === "recruited" && m.unfinished.length >= 1,
    `${spawned.name} journal=${m.journal.length} skills=${m.skills.map((x) => x.name).join("/")} 關係網=${Object.keys(m.relations).length}人 facts=${r.facts.length}`);
  // 防雙胞胎：同名再 spawn 回傳本人
  const again = spawnNpc(s, {
    name: spawned.name, role: "江湖護衛", locationId: "market", realm: "練氣三層",
    affinity: 10, agenda: "x", known: "x", originKind: "recruited", originCause: "x",
  });
  check("registry防雙胞胎", !again.created && again.npc.id === spawned.id
    && s.npcs.filter((n) => n.name === spawned.name).length === 1,
    `同名再生成 created=${again.created}，世界只有 1 個${spawned.name}`);
  // 持久存在 + 離場有去向：玩家走開，NPC 仍喺世界、去向可查
  adjudicate(s, "去青石鎮");
  const still = visibleNpcs(s).find((n) => n.id === spawned.id);
  const pub = publicState(s).npcs.find((n) => n.id === spawned.id);
  check("新NPC持久+去向",
    !!still && still.locationId === "market" && pub?.locationName === "坊市"
    && (pub?.skills.length ?? 0) >= 2,
    `${spawned.name} 仍在${pub?.locationName}，本事 ${pub?.skills.map((x) => `${x.name}·${x.levelLabel}`).join("/")}`);
  // 同場者記得新面孔，不在場者唔知
  const suMind = mindOf(s, s.npcs.find((n) => n.id === "su") as never);
  const shenMind = mindOf(s, s.npcs.find((n) => n.id === "shen") as never);
  check("新面孔知情邊界",
    knowsAbout(suMind, spawned.name) && !knowsAbout(shenMind, spawned.name),
    `坊市蘇三娘記得${spawned.name}；棲雲院沈長老唔知`);
}

// ── 6. 聘請夥計生成 NPC + 技能影響經濟 ─────────────────────────
{
  const s = fresh(31337);
  s.locationId = "market"; s.stones = 2000; s.realmIdx = 3; s.rootTested = true;
  adjudicate(s, "開店長期經營確認");
  const sysId = (s.world?.systems[0]?.id) ?? "";
  const before = s.npcs.length;
  const r = runSystemCommand(s, sysId, "shop.hire", {});
  const staff = s.npcs[s.npcs.length - 1] as never as { name: string; role: string };
  check("聘請夥計係真NPC",
    s.npcs.length === before + 1 && staff.role === "店鋪夥計"
    && mindOf(s, staff as never).skills.some((x) => x.kind === "trade"),
    `${staff.name} 本事=${mindOf(s, staff as never).skills.map((x) => x.name).join("/")} facts含東家記憶=${r.facts.join("").includes("記得你")}`);
}

// ── 7. 記仇/承諾跨回合 + 影響裁決 ──────────────────────────────
{
  const s = fresh(2024);
  s.locationId = "town";
  const lu = s.npcs.find((n) => n.id === "lu") as never;
  rememberNpc(s, "lu", "grudge", "被你威脅勒索", 45);
  const bonus = dialogueMindBonus(mindOf(s, lu), "persuade", "help");
  check("記仇影響交談裁決", bonus.bonus <= -4,
    `說服修正 ${bonus.bonus}（${bonus.reasons.join("、")}）`);
  const r = adjudicate(s, "與陸青崖交談");
  const line = r.dialogueLine?.text ?? "";
  check("記仇跨回合招呼", line.includes("記著") && line.includes("威脅"),
    `招呼：「${line}」`);
  // 承諾逾期 → broken + 記仇
  const s2 = fresh(555);
  s2.locationId = "market";
  const su = s2.npcs.find((n) => n.id === "su") as never;
  const sm = mindOf(s2, su);
  sm.commitments.push({
    id: "t-promise", kind: "promise", detail: "你許下承諾，尚未兌現",
    counterpartyId: "player", counterpartyName: "長風",
    day: s2.day, dueDay: s2.day + 3, status: "open", weight: 35,
  });
  const social = s2.social?.["su"];
  if (social) { social.flags.push("promise_pending"); social.promiseDay = s2.day; }
  s2.day += 5;
  adjudicate(s2, "打坐修煉");
  check("承諾逾期失信入帳",
    sm.commitments.some((c) => c.kind === "promise" && c.status === "broken")
    && openCommitments(sm, "grudge").length >= 1,
    `promise=${sm.commitments.find((c) => c.kind === "promise")?.status} 記仇=${openCommitments(sm, "grudge").length}`);
}

// ── 8. 技能來源與成長 ──────────────────────────────────────────
{
  const s = fresh();
  const bai = s.npcs.find((n) => n.id === "bai") as never;
  const m = mindOf(s, bai);
  const noSource = learnSkill(m, "御劍飛行", "combat", "", s.day);
  const withSource = learnSkill(m, "針灸", "craft", "蘇大夫傳授", s.day);
  check("技能唔憑空識", !noSource && withSource
    && m.skills.find((x) => x.name === "針灸")?.source === "蘇大夫傳授",
    `無來源=${noSource} 有來源=${withSource}`);
  const med = m.skills.find((x) => x.name === "醫術") as { level: number; proficiency: number };
  const lvBefore = med.level;
  for (let i = 0; i < 20; i++) useSkill(m, "醫術", s.day);
  check("技能用進廢退成長", med.level > lvBefore,
    `醫術 Lv${lvBefore}→Lv${med.level}（用 20 次）`);
  const deceiveBonus = dialogueMindBonus(
    mindOf(s, s.npcs.find((n) => n.id === "hei") as never), "deceive", "rumor");
  check("識破技能剋欺騙", deceiveBonus.bonus < 0,
    `黑市客欺騙修正 ${deceiveBonus.bonus}（${deceiveBonus.reasons.join("、")}）`);
}

// ── 9. 章節總結壓縮保留恩怨 ────────────────────────────────────
{
  const npc = {
    id: "test-npc", name: "試驗客", role: "散修", realm: "練氣三層",
    affinity: 20, agenda: "闖蕩江湖", known: "無名散修", secret: "欠債",
    locationId: "market",
  };
  const m = createMind(npc, { day: 1, turn: 0 });
  for (let i = 0; i < 45; i++) {
    commitJournal(m, {
      adjudicated: true, sourceKind: "engine", day: 1 + i, turn: i,
      layer: "witnessed", kind: "routine", detail: `日常第${i}件事`,
      source: "親身經歷", reliability: 90, weight: 10, about: ["player"],
    });
  }
  commitJournal(m, {
    adjudicated: true, sourceKind: "engine", day: 50, turn: 99,
    layer: "witnessed", kind: "grudge", detail: "殺父之仇，不共戴天",
    source: "親身經歷", reliability: 98, weight: 90, about: ["player"],
  });
  const summarized = summarizeChapter(m, 51) || m.summaries.length > 0;
  check("章節壓縮保留記仇",
    summarized && m.summaries.length >= 1
    && m.journal.some((e) => e.detail.includes("殺父之仇"))
    && m.journal.length < 45,
    `journal 剩 ${m.journal.length} 條，總結 ${m.summaries.length} 章，記仇逐字保留`);
}

// ── 10. human beat：想要/忙碌/反迎合 ───────────────────────────
{
  const s = fresh();
  const lu = s.npcs.find((n) => n.id === "lu") as never;
  const beat = humanBeat(mindOf(s, lu), { day: s.day, affinity: 10 });
  check("human beat完整",
    !!beat.wantNow && !!beat.busyWith && beat.busyIntensity > 0
    && !!beat.hiddenBeat && beat.antiSycophancy.includes("不自動讚美"),
    `想要「${beat.wantNow}」忙「${beat.busyWith}」強度${beat.busyIntensity}`);
}

// ── 11. 舊存檔補齊唔重置劇情 ───────────────────────────────────
{
  const s = newGame(999);
  s.pending = null;
  // 模擬舊存檔：冇 npcMinds，有全域 npcMemory，劇情進度已推進
  delete s.npcMinds;
  s.day = 12; s.turn = 40; s.stones = 123;
  const lu = s.npcs.find((n) => n.id === "lu") as { affinity: number };
  lu.affinity = 37;
  if (s.world) {
    s.world.npcMemory = [
      { npcId: "lu", kind: "grudge", detail: "舊存檔的仇怨", weight: 40, day: 5 },
      { npcId: "su", kind: "gratitude", detail: "舊存檔的恩情", weight: 30, day: 6 },
    ];
  }
  normalizeState(s);
  const luMind = mindOf(s, s.npcs.find((n) => n.id === "lu") as never);
  const suMind = mindOf(s, s.npcs.find((n) => n.id === "su") as never);
  check("舊存檔補齊+遷移",
    s.day === 12 && s.stones === 123 && lu.affinity === 37
    && knowsAbout(luMind, "舊存檔的仇怨") && !knowsAbout(suMind, "舊存檔的仇怨")
    && knowsAbout(suMind, "舊存檔的恩情")
    && openCommitments(luMind, "grudge").length >= 1,
    `劇情保留 day=${s.day} stones=${s.stones}；舊記憶逐人遷移，唔交叉`);
}

console.log(`\nNPC 記憶總計 ${total} 項，失敗 ${failures} 項`);
if (failures > 0) process.exit(1);
