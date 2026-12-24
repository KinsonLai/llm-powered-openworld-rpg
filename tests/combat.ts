// 戰鬥 engine 專項驗證：規則詞典覆蓋、結算延遲、爽點觸發、部位/弱點、
// 反應槽、敵人 AI 性格、Monte Carlo 平衡、舊存檔相容。逐項報數字。
// 跑法：bun tests/combat.ts
import {
  newGame, adjudicate, normalizeState, publicState, parseCombatAction,
  clampEffectVector, validateNarrationBlocks, type State,
} from "../server/src/engine";
import { combatantOf, monteCarlo, applyPartDamage } from "../server/src/systems";
import {
  initialParts, partEffects, partRealmFactor, enemyWeights, decideEnemy,
  REACTION_COSTS, type EffectVector,
} from "../server/src/combat";
import { combatVectorSchema } from "../server/src/actions";

let failures = 0;
function check(name: string, ok: boolean, evidence: string) {
  console.log(`| ${name} | ${ok ? "✅" : "❌ FAIL"} | ${evidence} |`);
  if (!ok) failures++;
}
function qualified(seed = 42): State {
  const s = newGame(seed);
  s.rootTested = true; s.realmIdx = 3; s.qi = 50; s.hp = 200; s.lingli = 80; s.stones = 500;
  normalizeState(s);
  return s;
}
function inCombat(seed = 42, enemyRealmIdx = 3, enemyHp = 220): State {
  const s = qualified(seed);
  s.combat = {
    enemyName: "試煉對手", enemyHp, enemyMaxHp: enemyHp, enemyAtk: 22,
    enemyRealm: "練氣三層", enemyRealmIdx, lootName: "靈石袋",
  };
  normalizeState(s);
  return s;
}

// ── 1 規則詞典自由輸入覆蓋 ──
{
  const cases: [string, string, string?][] = [
    ["砍佢左腳", "strike", "leg_L"], ["刺佢丹田", "strike", "dantian"],
    ["斬佢右手", "strike", "arm_R"], ["打佢個頭", "strike", "head"],
    ["用火燒佢頭髮", "mental", "head"], ["假裝投降偷襲", "deceive"],
    ["引佢入陣", "terrain"], ["蓄勢", "setup"], ["防禦回氣", "defend"],
    ["嘲諷激怒他", "mental"], ["催動法寶", "artifact"], ["服用丹藥", "item"],
    ["逃跑", "movement"], ["觀察弱點", "observe"], ["揭底牌全力一擊", "strike"],
    ["勸他投降", "social"], ["投降", "social"], ["放佢走", "social"],
    ["搜身", "social"], ["用毒藥", "item"], ["繞到佢身後", "movement"],
    ["綁住佢雙腳", "improvise", "leg_L"], ["攻擊", "strike", "torso"],
    ["破防追擊", "strike"], ["向北方去新區域", "movement"],
  ];
  let hit = 0;
  const misses: string[] = [];
  for (const [text, type, part] of cases) {
    const p = parseCombatAction(text);
    const ok = p?.vector.actionType === type && (!part || p?.vector.targetPart === part);
    if (ok) hit++; else misses.push(`${text}→${p?.vector.actionType}/${p?.vector.targetPart}`);
  }
  check("規則詞典覆蓋", hit === cases.length,
    `${hit}/${cases.length}（${(hit / cases.length * 100).toFixed(0)}%）${misses.length ? " miss:" + misses.join(",") : ""}`);
  const miss = parseCombatAction("用月光織成網困住他的影子");
  check("規則miss跌返通用即興", miss === null || miss.vector.actionType === "improvise",
    `怪句→${miss?.label ?? "詞典miss→Interpreter(800ms)/通用即興"}，唔卡死`);
  const over: EffectVector = {
    actionType: "strike", power: 99, accuracyMod: 9, poiseDamage: 999,
    lingliCost: 999, range: "aoe", deception: false, risk: -1,
    targetPart: "dantian", partDamageMult: 99,
  };
  const clamped = clampEffectVector(over, 40);
  check("Interpreter向量clamp", clamped.overreach && clamped.vector.power <= 2.5
    && clamped.vector.poiseDamage <= 30 && clamped.vector.lingliCost <= 40 && clamped.vector.risk >= 0,
    `power 99→${clamped.vector.power}，poise 999→${clamped.vector.poiseDamage}，過界標記=${clamped.overreach}`);
}

{
  // Interpreter prompt 範例 JSON 必須過到 strict schema（防 prompt/schema 漂移）
  const example = JSON.parse('{"actionType":"improvise","label":"招式名","power":1,"accuracyMod":0,"poiseDamage":8,"lingliCost":0,"range":"melee","deception":false,"risk":0.2,"targetPart":"torso","partDamageMult":1,"humiliate":false,"confidence":0.9}');
  const parsed = combatVectorSchema.safeParse(example);
  const bad = combatVectorSchema.safeParse({ ...example, damage: 9999, win: true });
  check("Interpreter範例過schema", parsed.success && !bad.success,
    `範例parse=${parsed.success}；夾帶damage/win被strict擋=${!bad.success}`);
}

// ── 2 結算延遲（引擎同步，唔等 LLM）──
{
  const times: number[] = [];
  for (let i = 0; i < 200; i++) {
    const s = inCombat(1000 + i);
    const t0 = performance.now();
    adjudicate(s, "砍佢左腳", undefined, { reaction: "block", source: "button" });
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const p50 = times[Math.floor(times.length * 0.5)] ?? 0;
  const p95 = times[Math.floor(times.length * 0.95)] ?? 0;
  check("戰鬥結算延遲", p95 < 50,
    `n=200 avg ${avg.toFixed(2)}ms p50 ${p50.toFixed(2)}ms p95 ${p95.toFixed(2)}ms max ${(times[times.length - 1] ?? 0).toFixed(2)}ms（敘事異步，唔入結算）`);
}

// ── 3 爽點觸發 ──
{
  // 連招 + 破防 + 底牌：同境界連打
  let comboSeen = 0, brokenSeen = 0, trumpSeen = 0, templateSeen = 0;
  for (let seed = 0; seed < 40; seed++) {
    const s = inCombat(seed, 3, 400);
    for (let r = 0; r < 8 && s.combat; r++) {
      s.hp = 200; s.lingli = 80;
      const res = adjudicate(s, r === 5 ? "揭底牌全力一擊" : "攻擊", undefined,
        { reaction: "pursue", source: "button" });
      if (res.templateLine) templateSeen++;
      if (res.combatEvents?.some((e) => e === "COMBO_FINISHER")) comboSeen++;
      if (res.combatEvents?.includes("BROKEN")) brokenSeen++;
      if (res.combatEvents?.includes("TRUMP_REVEALED")) trumpSeen++;
    }
  }
  check("爽點·連招/破防/底牌/模板句", comboSeen > 0 && brokenSeen > 0 && trumpSeen > 0 && templateSeen > 0,
    `40場×8回合：連招事件${comboSeen} 破防${brokenSeen} 底牌${trumpSeen} 模板爽句${templateSeen}`);
  // 越階逆勢
  let defianceSeen = 0, heavenSeen = 0;
  for (let seed = 0; seed < 60; seed++) {
    const s = inCombat(seed, 6, 900); // 練氣三打練氣六
    for (let r = 0; r < 10 && s.combat; r++) {
      s.hp = 200; s.lingli = 200;
      const res = adjudicate(s, "攻擊", undefined, { reaction: "block", source: "button" });
      if (res.combatEvents?.includes("CROSS_REALM_HIT")) defianceSeen++;
      if (res.combatEvents?.includes("HEAVEN_DEFIED")) heavenSeen++;
    }
  }
  check("爽點·越階逆勢", defianceSeen > 0,
    `越三小境界60場：逆勢stack事件${defianceSeen}，逆天威壓抵銷${heavenSeen}`);
  // 羞辱 + 欺詐 + 陷阱
  const s1 = inCombat(7); s1.locationId = "town"; normalizeState(s1);
  const hum = adjudicate(s1, "用火燒佢頭髮", undefined, { source: "free" });
  check("爽點·燒髮羞辱", hum.combatEvents?.includes("HUMILIATED") || hum.facts.some((f) => /羞辱|士氣|戲弄/.test(f)),
    `事件=${(hum.combatEvents ?? []).join(",")}；${hum.facts[1]?.slice(0, 44) ?? ""}`);
  let deceiveOk = 0, deceiveFail = 0;
  for (let seed = 0; seed < 30; seed++) {
    const s = inCombat(seed);
    const res = adjudicate(s, "假裝投降偷襲", undefined, { source: "free" });
    if (res.combatEvents?.includes("DECEPTION_SUCCESS")) deceiveOk++;
    if (res.combatEvents?.includes("DECEPTION_FAILED")) deceiveFail++;
  }
  check("爽點·假投降偷襲", deceiveOk > 0 && deceiveFail > 0, `30場成功${deceiveOk} 失敗${deceiveFail}（唔係必成）`);
}

// ── 4 部位系統 ──
{
  const parts = initialParts(200, {});
  const healthy = partEffects(parts);
  parts.leg_L!.hp = parts.leg_L!.max * 0.4;
  const damaged = partEffects(parts);
  parts.leg_L!.hp = parts.leg_L!.max * 0.1;
  const crippled = partEffects(parts);
  parts.leg_L!.hp = 0;
  const severed = partEffects(parts);
  check("砍腳逐級削弱", damaged.initiativeMult < healthy.initiativeMult
    && crippled.initiativeMult < damaged.initiativeMult && severed.initiativeMult < crippled.initiativeMult
    && !crippled.pursueOk && severed.fallChance > 0,
    `先手×${healthy.initiativeMult}→${damaged.initiativeMult}→${crippled.initiativeMult}→${severed.initiativeMult}；閃避修正 ${healthy.dodgeMod}→${severed.dodgeMod}；重創後可追擊=${crippled.pursueOk}`);
  const armParts = initialParts(200, {});
  armParts.arm_R!.hp = 0;
  const armFx = partEffects(armParts);
  const danParts = initialParts(200, {});
  danParts.dantian!.hp = 0;
  const danFx = partEffects(danParts);
  check("砍手/丹田效果", armFx.weaponMult < 1 && danFx.chargeMult < 1 && danFx.trumpSealed,
    `右手殘廢持械×${armFx.weaponMult}；丹田殘廢蓄勢×${danFx.chargeMult} 底牌封印=${danFx.trumpSealed}`);
  // 越階部位傷害打折
  const same = applyPartDamage(initialParts(300, {}), "leg_L", 100, 3, 3);
  const cross = applyPartDamage(initialParts(300, {}), "leg_L", 100, 3, 9);
  check("越階砍腳打折", cross.partDmg < same.partDmg * 0.5,
    `同境界部位傷害${same.partDmg} vs 越六小境界${cross.partDmg}（境界因子${partRealmFactor(3, 9).toFixed(2)}）`);
  const streak0 = applyPartDamage(initialParts(300, {}), "leg_L", 100, 3, 3, { streak: 0 });
  const streak3 = applyPartDamage(initialParts(300, {}), "leg_L", 100, 3, 3, { streak: 3 });
  const guardParts = initialParts(300, {});
  guardParts.leg_L!.guardTurns = 2;
  const guarded = applyPartDamage(guardParts, "leg_L", 100, 3, 3);
  check("同部位遞減+護住減半", streak3.partDmg < streak0.partDmg && guarded.partDmg <= streak0.partDmg * 0.6,
    `連砍同部位 ${streak0.partDmg}→${streak3.partDmg}；護住 ${guarded.partDmg}`);
  // 丹藥修復部位、殘廢不可逆
  const s = inCombat(11);
  s.inventory.push({ id: "pill1", name: "療傷丹", kind: "丹藥", qty: 2, desc: "", power: 0 });
  const pp = s.combat!.playerParts!;
  pp.leg_L!.hp = pp.leg_L!.max * 0.2;
  s.hp = 100;
  adjudicate(s, "服用丹藥", undefined, { source: "button" });
  const repaired = (s.combat?.playerParts?.leg_L?.hp ?? 0) > pp.leg_L!.max * 0.2;
  const s2 = inCombat(12);
  s2.inventory.push({ id: "pill2", name: "療傷丹", kind: "丹藥", qty: 2, desc: "", power: 0 });
  s2.combat!.playerParts!.leg_L!.hp = 0;
  s2.hp = 100;
  const r2 = adjudicate(s2, "服用丹藥", undefined, { source: "button" });
  check("丹藥修復/殘廢不可逆", repaired && (s2.combat?.playerParts?.leg_L?.hp ?? 1) === 0
    && r2.facts.some((f) => f.includes("接不回") || f.includes("殘廢")),
    `受損腿修復=${repaired}；殘廢腿服丹後耐久=${s2.combat?.playerParts?.leg_L?.hp}`);
}

// ── 5 弱點發現 ──
{
  const s = inCombat(21);
  const before = Object.values(s.combat!.parts!).filter((p) => p && p.knowledge === 0).length;
  adjudicate(s, "觀察弱點", undefined, { source: "button" });
  const after = s.combat ? Object.values(s.combat.parts!).filter((p) => p && p.knowledge === 0).length : 0;
  check("弱點發現·觀察", before >= 6 && after < before, `未知部位 ${before}→${after}（唔一開波知晒）`);
  const s2 = inCombat(22);
  s2.combat!.prep = { info: true };
  s2.combat!.parts = undefined;
  normalizeState(s2);
  const known = Object.entries(s2.combat!.parts!).filter(([, p]) => p && p.knowledge >= 2).map(([id]) => id);
  check("弱點發現·情報", known.length >= 2, `情報準備確認部位：${known.join(",")}`);
  const pub = publicState(inCombat(23));
  const pubParts = pub.combat?.parts ?? {};
  const leak = Object.values(pubParts).some((p) => p && p.knowledge === 0 && p.oldWound);
  check("弱點唔洩漏client", !leak && !("fakeBegging" in (pub.combat ?? {})),
    "未知部位舊傷遮罩、假求饒真相唔下發");
}

// ── 6 反應槽窗口 ──
{
  const s = inCombat(31);
  s.combat!.gauge = 50;
  adjudicate(s, "攻擊", undefined, { reaction: "dodge", source: "button" });
  const afterDodge = s.combat?.gauge ?? -1;
  check("反應槽扣費+回復", afterDodge < 50 + 30 && afterDodge >= 0,
    `閃避成本${REACTION_COSTS.dodge}，槽 50→${Math.round(afterDodge)}（含回合回復）`);
  const s2 = inCombat(32);
  s2.combat!.gauge = 5;
  s2.combat!.combo = 3;
  const r2 = adjudicate(s2, "攻擊", undefined, { reaction: "pursue", source: "button" });
  check("反應槽唔夠窗口錯失", r2.facts.some((f) => f.includes("反應槽不足")),
    r2.facts.find((f) => f.includes("反應槽"))?.slice(0, 40) ?? "");
  // 打斷蓄勢
  let interrupted = 0;
  for (let seed = 0; seed < 30; seed++) {
    const sx = inCombat(seed);
    sx.combat!.enemyTelegraph = "蓄勢";
    sx.combat!.enemyCharge = 1;
    sx.combat!.gauge = 90;
    const res = adjudicate(sx, "攻擊", undefined, { reaction: "interrupt", source: "button" });
    if (res.combatEvents?.includes("INTERRUPTED")) interrupted++;
  }
  check("反應窗口·打斷蓄勢", interrupted > 0, `敵蓄勢30場，打斷成功事件${interrupted}`);
}

// ── 7 敵人 AI 性格 ──
{
  const base = { personality: "arrogant" as const, hpFrac: 0.5, playerHpFrac: 0.5, gap: 0, playerCombo: 0, playerCharge: 0, defiance: 0, broken: false, trumpUsed: false, trumpSealed: false, backupUsed: false, round: 3, morale: 100, hype: 0, canFlee: true, canBeg: true, pillAvailable: false, telegraphing: false, worstPartFrac: 1 };
  const arrogant = enemyWeights(base);
  const cautious = enemyWeights({ ...base, personality: "cautious", hpFrac: 0.2 });
  const berserk = enemyWeights({ ...base, personality: "berserk", hpFrac: 0.1 });
  check("AI性格權重", arrogant.showoff > 0 && (cautious.flee + cautious.beg) > 0
    && berserk.flee === 0 && berserk.beg === 0,
    `狂妄賣弄${arrogant.showoff}；謹慎低血逃/饒${cautious.flee + cautious.beg}；瘋狂逃/饒${berserk.flee + berserk.beg}`);
  let begSeen = 0, backupSeen = 0, fleeSeen = 0;
  for (let seed = 0; seed < 80; seed++) {
    const s = inCombat(seed, 3, 60);
    s.combat!.enemyHp = 12;
    s.combat!.personality = (["cautious", "cunning", "arrogant"] as const)[seed % 3];
    s.combat!.morale = 20;
    s.hp = 200;
    for (let r = 0; r < 4 && s.combat; r++) {
      const res = adjudicate(s, "防禦回氣", undefined, { source: "button" });
      if (res.combatEvents?.includes("ENEMY_BEGGED")) begSeen++;
      if (res.combatEvents?.includes("BACKUP_CALLED")) backupSeen++;
      if (res.combatEvents?.includes("ENEMY_FLED")) fleeSeen++;
      if (s.pending?.id === "enemy-begging") break;
    }
  }
  let persuadeBeg = 0;
  for (let seed = 0; seed < 40; seed++) {
    const s = inCombat(seed, 3, 60);
    s.combat!.enemyHp = 10;
    s.combat!.morale = 15;
    s.hp = 200;
    const res = adjudicate(s, "勸他投降", undefined, { source: "button" });
    if (res.combatEvents?.includes("ENEMY_BEGGED") || s.pending?.id === "enemy-begging") persuadeBeg++;
  }
  check("AI·求饒/搖人/逃跑", backupSeen > 0 && fleeSeen > 0 && persuadeBeg > 0,
    `80場低血敵：搖人${backupSeen} 逃跑${fleeSeen}；勸降40場求饒${persuadeBeg}`);
  const cunningW = enemyWeights({ ...base, personality: "cunning", playerCombo: 4 });
  check("AI·陰險打斷連招", cunningW.interrupt > 20,
    `玩家連招4層時陰險打斷權重${cunningW.interrupt}`);
}

// ── 8 自創招變按鈕 + 舊存檔相容 ──
{
  const s = inCombat(41);
  adjudicate(s, "用火燒佢頭髮", undefined, { source: "free" });
  const recorded = (s.customMoves ?? []).includes("用火燒佢頭髮");
  const s2 = inCombat(42);
  adjudicate(s2, "攻擊", undefined, { source: "button" });
  check("自創招成功變按鈕", recorded && !(s2.customMoves ?? []).includes("攻擊"),
    `自由招記錄=${recorded}（${(s.customMoves ?? []).join(",")}）；按鈕招唔重複記錄`);
  const legacy = qualified(43);
  legacy.combat = {
    enemyName: "舊敵", enemyHp: 77, enemyMaxHp: 100, enemyAtk: 20,
    enemyRealm: "練氣三層", enemyRealmIdx: 3, lootName: "靈石袋", round: 5,
  };
  normalizeState(legacy);
  check("舊戰鬥存檔相容", legacy.combat?.enemyHp === 77 && legacy.combat?.round === 5
    && Boolean(legacy.combat?.parts) && (legacy.combat?.gaugeMax ?? 0) > 0,
    `氣血77/回合5保留，部位/反應槽補齊（槽上限${Math.round(legacy.combat?.gaugeMax ?? 0)}）`);
}

// ── 9 fact guard：模板句無 exact 數、敘事 exact 數被擋 ──
{
  const s = inCombat(51);
  const res = adjudicate(s, "攻擊", undefined, { source: "button" });
  const templateClean = !/\d/.test(res.templateLine ?? "");
  const violations = validateNarrationBlocks(
    [{ type: "scene", text: "他的真氣只剩 37 點，氣血 120。", referencedFactIndexes: [0] }],
    ["你攻擊敵人，造成 30 點傷害"], s);
  check("fact guard保留", templateClean && violations.length > 0,
    `模板爽句無數字=${templateClean}；exact真氣敘事違規${violations.length}項被擋`);
}

// ── 10 Monte Carlo 平衡 ──
{
  const mortal = monteCarlo(combatantOf("凡人", 0), combatantOf("築基", 10, { mercy: 0 }), 500);
  const golden = monteCarlo(combatantOf("練氣三", 3), combatantOf("金丹", 14, { mercy: 0 }), 1000, {
    artifactPower: 260, artifactAttunement: 80, pills: 4,
    prep: { artifactTier: 3, formation: true, ambush: true, enemyInjured: true, burnLifespan: true, ally: true, info: true, poison: true },
  });
  const same = monteCarlo(combatantOf("甲", 5), combatantOf("乙", 5, { mercy: 0 }), 1000);
  const leg = monteCarlo(combatantOf("甲", 5), combatantOf("乙", 5, { mercy: 0 }), 1000, { strategy: "leg" });
  const head = monteCarlo(combatantOf("甲", 5), combatantOf("乙", 5, { mercy: 0 }), 1000, { strategy: "head" });
  const torso = monteCarlo(combatantOf("甲", 5), combatantOf("乙", 5, { mercy: 0 }), 1000, { strategy: "torso" });
  check("Monte Carlo·凡人打築基零", mortal.winRate === 0,
    `勝率 ${(mortal.winRate * 100).toFixed(1)}%（n=500，平均 ${mortal.avgRounds.toFixed(1)} 回合）`);
  check("Monte Carlo·神器全準備打金丹約15%", golden.winRate >= 0.08 && golden.winRate <= 0.22,
    `勝率 ${(golden.winRate * 100).toFixed(1)}%（n=1000，平均 ${golden.avgRounds.toFixed(1)} 回合）`);
  check("Monte Carlo·同境界4-8回合", same.avgRounds >= 4 && same.avgRounds <= 8.5,
    `平均 ${same.avgRounds.toFixed(1)} 回合，先手勝率 ${(same.winRate * 100).toFixed(0)}%`);
  check("Monte Carlo·永遠砍腳/砍頭唔係最優",
    leg.winRate < torso.winRate && head.winRate < torso.winRate,
    `軀幹 ${(torso.winRate * 100).toFixed(1)}%/${torso.avgRounds.toFixed(1)}回合 vs 砍腳 ${(leg.winRate * 100).toFixed(1)}%/${leg.avgRounds.toFixed(1)} vs 砍頭 ${(head.winRate * 100).toFixed(1)}%/${head.avgRounds.toFixed(1)}`);
}

console.log(`\n總計失敗 ${failures} 項`);
if (failures > 0) process.exit(1);
