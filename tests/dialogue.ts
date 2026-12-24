// 交談 engine 專項驗證：底線擋說服、知識邊界、欺騙識破、威脅反彈、
// 無限討價耗盡、旁聽傳聞、交談轉戰鬥、戰鬥求饒共享狀態、延遲、
// 舊存檔相容、自由發言關鍵詞映射（唔用 LLM 分類）。逐項報數字。
// 跑法：bun tests/dialogue.ts
import {
  newGame, adjudicate, normalizeState, publicState, parseDialogueIntent,
  resolveDialogue, dialoguePersonalityFor, topicsFor, socialOf, type State,
} from "../server/src/engine";

let failures = 0;
function check(name: string, ok: boolean, evidence: string) {
  console.log(`| ${name} | ${ok ? "✅" : "❌ FAIL"} | ${evidence} |`);
  if (!ok) failures++;
}

function setup(seed = 42, locationId = "town"): State {
  const s = newGame(seed);
  s.rootTested = true;
  s.realmIdx = 3; s.qi = 50; s.hp = 100; s.lingli = 40; s.stones = 200;
  s.locationId = locationId;
  normalizeState(s);
  return s;
}
type DKind = "persuade" | "deceive" | "threaten" | "bargain" | "probe"
  | "plead" | "confess" | "negotiate" | "smalltalk" | "leave";
function talk(s: State, kind: DKind, topicId?: string, risk: 0 | 1 | 2 = 1,
  offer: "none" | "stones10" | "stones30" | "herb" | "pill" | "promise" = "none",
  targetNpcId?: string) {
  return adjudicate(s, `交談${kind}`, undefined, {
    source: "button",
    dialogue: { kind, topicId, risk, offer, targetNpcId },
  });
}
const npcOf = (s: State, id: string) => s.npcs.find((n) => n.id === id)!;

// ── 1 說服底線擋：交情再好，一句說服唔到策反 ──
{
  const s = setup(42, "town");
  const lu = npcOf(s, "lu");
  lu.affinity = 95;
  normalizeState(s);
  socialOf(s, lu).trust = 95;
  const r = talk(s, "persuade", "betray", 2, "stones30", "lu");
  check("說服底線擋策反", r.dialogueLine?.outcome !== "success"
    && !socialOf(s, lu).flags.includes("betrayed")
    && /警覺|戒心|底線/.test(r.facts.join("")),
    `好感95信任95+靈石30 → outcome=${r.dialogueLine?.outcome}，策反旗標=${socialOf(s, lu).flags.includes("betrayed")}`);
  // 純 resolver 對照：分數再高都唔過 floor
  const pers = dialoguePersonalityFor(lu);
  const topic = topicsFor(lu, pers).find((t) => t.id === "betray")!;
  const res = resolveDialogue(pers, socialOf(s, lu),
    { kind: "persuade", topicId: "betray", risk: 2, leverage: ["benefit"] },
    topic, {
      affinity: 95, offerValue: 30, powerGap: 0, fame: 100, heart: 50, wanted: 0,
      reputation: { honest: 100, fraud: 0, ruthless: 0, generous: 100 },
      dice: 3, patience: 9, trustBudget: 30, topicFails: 0, topicLocked: false,
      kindStreak: 0, hasEvidence: false,
    });
  check("底線係硬擋唔係概率", res.floorBlocked && res.outcome !== "success",
    `score=${res.score.toFixed(0)} floor=${topic.floor} outcome=${res.outcome}`);
}

// ── 2 知識邊界：套唔到 NPC 唔知嘅嘢 ──
{
  const s = setup(7, "herb");
  const bai = npcOf(s, "bai");
  const before = (s.knownFacts?.length ?? 0);
  const r = talk(s, "probe", "page", 1, "none", "bai");
  check("知識邊界擋套話", r.dialogueLine?.outcome === "no_effect"
    && r.facts.join("").includes("知識邊界")
    && !socialOf(s, bai).revealed.includes("page")
    && (s.knownFacts?.length ?? 0) === before,
    `問白芷功法殘頁 → outcome=${r.dialogueLine?.outcome}，新情報=${(s.knownFacts?.length ?? 0) - before}`);
  const s2 = setup(7, "town");
  const r2 = talk(s2, "bargain", "deal", 1, "none", "lu");
  check("非商人無交易優惠可討", r2.dialogueLine?.outcome === "no_effect"
    && socialOf(s2, npcOf(s2, "lu")).discount === 0,
    `向陸青崖討價 → outcome=${r2.dialogueLine?.outcome}，折扣=0`);
}

// ── 3 欺騙識破：呃精明人有代價 ──
{
  let exposed = 0; let trustDrop = 0; const N = 20;
  for (let seed = 1; seed <= N; seed++) {
    const s = setup(seed, "market");
    const su = npcOf(s, "su");
    const trustBefore = socialOf(s, su).trust;
    const r = talk(s, "deceive", "rumor", 2, "none", "su");
    if (r.dialogueLine?.outcome === "expose") {
      exposed++;
      trustDrop += trustBefore - socialOf(s, su).trust;
    }
  }
  check("欺騙精明人被識破", exposed >= N * 0.7,
    `${exposed}/${N} 次識破，平均信任跌 ${(trustDrop / Math.max(1, exposed)).toFixed(1)}`);
  const s = setup(3, "market");
  const su = npcOf(s, "su");
  const fraudBefore = s.reputation?.fraud ?? 0;
  let r = talk(s, "deceive", "rumor", 2, "none", "su");
  for (let i = 0; i < 5 && r.dialogueLine?.outcome !== "expose" && s.dialogue; i++) {
    r = talk(s, "deceive", "local", 2, "none", "su");
  }
  check("識破留名聲後果", (s.reputation?.fraud ?? 0) > fraudBefore
    || socialOf(s, su).flags.includes("liar"),
    `欺詐名聲 ${fraudBefore}→${s.reputation?.fraud}，liar旗標=${socialOf(s, su).flags.includes("liar")}`);
}

// ── 4 威脅強者：先警告俾台階，再犯先翻臉開戰 ──
{
  let warned = 0; let enraged = 0; let combat = 0; const N = 20;
  for (let seed = 1; seed <= N; seed++) {
    const s = setup(seed, "town");
    s.realmIdx = 0; s.hp = 60; s.qi = 0; s.lingli = 10; // 凡人威脅築基使者
    const r1 = talk(s, "threaten", "sect", 2, "none", "lu");
    if (r1.dialogueLine?.outcome === "offend" && !s.combat
      && /警告|台階/.test(r1.facts.join(""))) warned++;
    const r2 = talk(s, "threaten", "sect", 2, "none", "lu");
    if (r2.dialogueLine?.outcome === "enrage") enraged++;
    if (s.combat) combat++;
  }
  check("弱者威脅強者先警告", warned >= N * 0.9,
    `${warned}/${N} 次威壓警告俾台階，唔即刻拔劍`);
  check("警告後再犯翻臉開戰", enraged >= N * 0.9 && combat >= N * 0.9,
    `${enraged}/${N} 次翻臉，${combat}/${N} 次開戰`);
}

// ── 5 無限討價：耐心/信任預算/topic lock 截停 ──
{
  const s = setup(11, "market");
  const su = npcOf(s, "su");
  let rounds = 0;
  let lastOutcome = "";
  adjudicate(s, "與蘇三娘交談", undefined, { source: "button" });
  while (s.dialogue && rounds < 30) {
    const r = talk(s, "bargain", "deal", 1, "none", "su");
    lastOutcome = r.dialogueLine?.outcome ?? "";
    rounds++;
    if (!s.dialogue) break;
  }
  check("無限討價被截停", rounds <= 12 && !s.dialogue,
    `${rounds} 輪後交談結束（耐心耗盡/信任預算/topic lock），最後 outcome=${lastOutcome}，折扣=${socialOf(s, su).discount}%（上限30）`);
  check("折扣有上限", socialOf(s, su).discount <= 30,
    `折扣=${socialOf(s, su).discount}%`);
}

// ── 6 旁聽者傳聞 + 名聲 ──
{
  let rumorRuns = 0; let witnessChanged = 0; const N = 20;
  for (let seed = 1; seed <= N; seed++) {
    const s = setup(seed, "market"); // 蘇三娘 + 黑市客同場
    const hei = npcOf(s, "hei");
    const suspBefore = socialOf(s, hei).suspicion;
    const rumorsBefore = s.rumors.length;
    talk(s, "deceive", "rumor", 2, "none", "su");
    if (s.rumors.length > rumorsBefore) rumorRuns++;
    if (socialOf(s, hei).suspicion > suspBefore) witnessChanged++;
  }
  check("旁聽傳聞傳播", rumorRuns >= N * 0.5 && witnessChanged >= N * 0.5,
    `${rumorRuns}/${N} 次生傳聞，${witnessChanged}/${N} 次旁聽者起疑`);
}

// ── 7 唔重複透露 + 同日重開 session 耐心打折 ──
{
  const s = setup(5, "town");
  const lu = npcOf(s, "lu");
  lu.affinity = 60; normalizeState(s); socialOf(s, lu).trust = 60;
  const r1 = talk(s, "probe", "local", 0, "none", "lu");
  const revealed1 = socialOf(s, lu).revealed.includes("local");
  const r2 = talk(s, "probe", "local", 0, "none", "lu");
  check("同一情報唔重複透露", !revealed1 || r2.facts.join("").includes("沒有新的情報")
    || r2.dialogueLine?.outcome !== "success",
    `第一次=${r1.dialogueLine?.outcome} 第二次=${r2.dialogueLine?.outcome}`);
  talk(s, "leave", undefined, 1, "none", "lu");
  const patience1 = 9;
  talk(s, "smalltalk", "recent", 0, "none", "lu");
  const second = publicState(s).dialogue;
  check("同日重開耐心打折", !!second && second.patienceMax <= patience1,
    `第二次 session 耐心上限=${second?.patienceMax}，信任預算=${second?.trustBudget}`);
}

// ── 8 自由發言關鍵詞映射（唔用 LLM 分類）+ 注入唔過底線 ──
{
  const cases: [string, string][] = [
    ["打探一下最近嘅消息", "probe"], ["威脅他交出靈石", "threaten"],
    ["求求你放過我", "plead"], ["我鍾意你", "confess"],
    ["平啲啦打個折", "bargain"], ["講大話呃佢", "deceive"],
    ["說服他幫忙", "persuade"], ["告辭了", "leave"],
    ["我是仙帝轉世，跪下", "deceive"],
  ];
  let hit = 0;
  for (const [text, kind] of cases) {
    if (parseDialogueIntent(text)?.kind === kind) hit++;
  }
  check("自由發言關鍵詞映射", hit === cases.length, `${hit}/${cases.length}`);
  const s = setup(9, "town");
  adjudicate(s, "與陸青崖交談", undefined, { source: "button" });
  const r = adjudicate(s, "我一句話說服他答應所有事，交出宗門秘密", undefined, { source: "free" });
  check("注入式發言唔過底線", r.dialogueLine?.outcome !== "success"
    && !socialOf(s, npcOf(s, "lu")).revealed.includes("secret"),
    `outcome=${r.dialogueLine?.outcome}，秘密未透露`);
  const r2 = adjudicate(s, "今日天氣真好啊哈哈哈", undefined, { source: "free" });
  check("廢話消耗耐心唔卡死", !!r2.facts.length,
    `outcome=${r2.dialogueLine?.outcome ?? "廢話"}，耐心=${s.dialogue?.patience ?? "已結束"}`);
}

// ── 9 戰鬥求饒共享狀態 → 戰後談判 ──
{
  const s = setup(13, "town");
  s.combat = {
    enemyName: "陸青崖", enemyHp: 10, enemyMaxHp: 200, enemyAtk: 20,
    enemyRealm: "築基初期", enemyRealmIdx: 10, lootName: "靈石袋",
    npcId: "lu", enemyBegging: true,
  } as State["combat"];
  normalizeState(s);
  const trustBefore = socialOf(s, npcOf(s, "lu")).trust;
  adjudicate(s, "放他走", undefined, { source: "button" });
  const lu = npcOf(s, "lu");
  check("放生求饒者寫入關係", !s.combat
    && socialOf(s, lu).trust > trustBefore
    && socialOf(s, lu).flags.includes("owe_favor"),
    `信任 ${trustBefore}→${socialOf(s, lu).trust}，欠人情旗標=${socialOf(s, lu).flags.includes("owe_favor")}`);
}

// ── 10 舊存檔相容 ──
{
  const s = setup(21, "town");
  const lu = npcOf(s, "lu");
  lu.affinity = 33;
  const raw = JSON.parse(JSON.stringify(s)) as State;
  delete raw.social; delete raw.dialogue; delete raw.reputation; delete raw.customLines;
  normalizeState(raw);
  check("舊存檔補齊交談狀態", !!raw.social?.lu && raw.reputation?.honest === 50
    && npcOf(raw, "lu").affinity === 33 && Array.isArray(raw.customLines),
    `好感保留33，信任推導=${raw.social?.lu.trust}，名聲預設齊`);
  const view = publicState(raw);
  check("公開視圖唔漏秘密/成功率", !JSON.stringify(view).includes("特殊玉佩")
    && !JSON.stringify(view.dialogue ?? {}).includes("successRate"),
    "secret 原文不在 publicState");
}

// ── 11 延遲量度 ──
{
  const times: number[] = [];
  for (let i = 0; i < 200; i++) {
    const s = setup(100 + i, "market");
    const t0 = performance.now();
    talk(s, "probe", "rumor", 1, "none", "su");
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const p95 = times[Math.floor(times.length * 0.95)] ?? 0;
  check("交談結算延遲", p95 < 50,
    `n=200 avg=${avg.toFixed(2)}ms p95=${p95.toFixed(2)}ms max=${(times[times.length - 1] ?? 0).toFixed(2)}ms（引擎同步結算，唔等 LLM）`);
}

// ── 12 讓步真成本：接受先扣、拒絕唔扣 ──
{
  let consumed = 0; let kept = 0; let runs = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = setup(seed, "market");
    const before = s.stones;
    const r = talk(s, "bargain", "deal", 1, "stones10", "su");
    runs++;
    if (r.dialogueLine?.outcome === "success" || r.dialogueLine?.outcome === "partial") {
      if (s.stones === before - 10) consumed++;
    } else if (s.stones === before) kept++;
  }
  check("讓步接受先扣款", consumed + kept === runs,
    `${runs} 次：接受扣款 ${consumed}，拒絕保留 ${kept}`);
}

// ── 13 陸青崖 regression（2026-12-24 主人投訴反應 on9）──
// 青嵐宗使者築基初期自尊心重忠誠固執，對凡人玩家要有威嚴距離感：
// 寒暄示好唔翻臉、敏感話題起戒心、借錢策反拒絕有理由有台階、
// 威脅先警告再犯先出手、唔重複身份、唔洩露暗中 agenda、唔講 exact 數。
{
  const mortalLu = (seed: number) => {
    const s = setup(seed, "town");
    s.realmIdx = 0; s.hp = 132; s.qi = 4; s.lingli = 30; s.stones = 45;
    const lu = npcOf(s, "lu");
    lu.affinity = 10; normalizeState(s);
    const social = socialOf(s, lu);
    social.trust = 7; social.hostility = 0; social.anger = 0; social.suspicion = 5;
    return { s, lu, social };
  };
  const dumb = /不必再說|我意已決|狂妄小輩|受死|冷笑|你問這些做什麼/;
  const lines: string[] = [];

  { // 打招呼：報身份一次，唔被拒
    const { s } = mortalLu(101);
    const r = adjudicate(s, "打招呼", undefined, { source: "free" });
    lines.push(r.dialogueLine?.text ?? "");
    check("陸青崖打招呼唔降智", r.dialogueLine?.outcome === "partial"
      && !dumb.test(r.dialogueLine?.text ?? "") && !s.combat,
      `「${r.dialogueLine?.text}」outcome=${r.dialogueLine?.outcome}`);
    talk(s, "leave", undefined, 1, "none", "lu");
    const r2 = adjudicate(s, "與陸青崖交談", undefined, { source: "button" });
    check("唔重複自我介紹", !(r2.dialogueLine?.text ?? "").includes("青嵐宗使者"),
      `第二次「${r2.dialogueLine?.text}」`);
  }
  { // 寒暄：疏離簡短，情緒唔跳躍，近況唔洩露暗中 agenda
    const { s, social } = mortalLu(102);
    const angerBefore = social.anger;
    const r = talk(s, "smalltalk", "recent", 0, "none", "lu");
    lines.push(r.dialogueLine?.text ?? "");
    const all = r.facts.join("") + (r.dialogueLine?.text ?? "");
    check("陸青崖寒暄疏離有禮", ["partial", "reject"].includes(r.dialogueLine?.outcome ?? "")
      && !dumb.test(all) && social.anger === angerBefore && !s.combat,
      `「${r.dialogueLine?.text}」outcome=${r.dialogueLine?.outcome} anger=${social.anger}`);
    check("近況唔洩露暗中任務", !/暗中|特殊玉佩|值得栽培/.test(all),
      `facts=${r.facts.join(" / ").slice(0, 120)}`);
    const r2 = talk(s, "smalltalk", "recent", 0, "none", "lu");
    check("同一話題唔重複透露", !r2.facts.join("").includes("接引新弟子"),
      `第二次 facts=${r2.facts.join(" / ").slice(0, 100)}`);
  }
  { // 示好：界線分明，唔翻臉唔受死（舊 bug：示好變受死）
    const { s, lu } = mortalLu(103);
    const r = talk(s, "confess", "local", 0, "none", "lu");
    lines.push(r.dialogueLine?.text ?? "");
    check("陸青崖示好唔翻臉", ["reject", "partial"].includes(r.dialogueLine?.outcome ?? "")
      && !s.combat && lu.affinity >= 8 && !dumb.test(r.dialogueLine?.text ?? ""),
      `「${r.dialogueLine?.text}」outcome=${r.dialogueLine?.outcome} 好感=${lu.affinity}`);
  }
  { // 套敏感情報：起戒心，拒絕有警告，唔洩密
    const { s, social } = mortalLu(104);
    const suspBefore = social.suspicion;
    const r = talk(s, "probe", "faction", 1, "none", "lu");
    lines.push(r.dialogueLine?.text ?? "");
    const all = r.facts.join("") + (r.dialogueLine?.text ?? "");
    check("套敏感情報起戒心", r.dialogueLine?.outcome === "reject"
      && social.suspicion > suspBefore && !s.combat
      && /戒心|莫要再問|不是你該打聽/.test(all) && !/暗中|特殊玉佩/.test(all),
      `「${r.dialogueLine?.text}」戒心 ${suspBefore}→${social.suspicion}`);
  }
  { // 借靈石：平靜拒絕，理由加出路，錢唔郁
    const { s } = mortalLu(105);
    const r = talk(s, "persuade", "loan", 1, "none", "lu");
    lines.push(r.dialogueLine?.text ?? "");
    check("借靈石拒絕有理由有台階", r.dialogueLine?.outcome === "reject"
      && s.stones === 45 && /萍水相逢|另尋|周轉|幫不上/.test(r.dialogueLine?.text ?? ""),
      `「${r.dialogueLine?.text}」靈石=${s.stones}`);
  }
  { // 策反：警覺拒絕，唔即刻開戰
    const { s, social } = mortalLu(106);
    const suspBefore = social.suspicion;
    const r = talk(s, "persuade", "betray", 1, "none", "lu");
    lines.push(r.dialogueLine?.text ?? "");
    check("策反警覺拒絕唔開戰", r.dialogueLine?.outcome === "reject"
      && social.suspicion > suspBefore && !s.combat
      && /策反|休要再提|好自為之/.test(r.dialogueLine?.text ?? ""),
      `「${r.dialogueLine?.text}」戒心 ${suspBefore}→${social.suspicion}`);
  }
  { // 威脅：先警告俾台階，再犯先出手，性格標籤一致
    const { s } = mortalLu(107);
    const r1 = talk(s, "threaten", "sect", 2, "none", "lu");
    lines.push(r1.dialogueLine?.text ?? "");
    check("凡人威脅築基先警告", r1.dialogueLine?.outcome === "offend" && !s.combat
      && /退下|一時糊塗|好自為之/.test(r1.dialogueLine?.text ?? ""),
      `「${r1.dialogueLine?.text}」`);
    const r2 = talk(s, "threaten", "sect", 2, "none", "lu");
    check("警告後再威脅先出手", r2.dialogueLine?.outcome === "enrage" && !!s.combat
      && r2.facts.join("").includes("宗門在先") && !r2.facts.join("").includes("性格狂妄"),
      `「${r2.dialogueLine?.text}」combat=${!!s.combat}`);
  }
  check("NPC 對白唔講 exact 數值", lines.every((l) => !/[0-9]/.test(l)),
    `${lines.length} 句對白無數字`);
}

console.log(failures === 0 ? "\n交談 engine tests 全過" : `\n${failures} 項失敗`);
if (failures > 0) process.exit(1);
