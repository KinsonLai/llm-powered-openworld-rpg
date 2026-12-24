// 通用系統層：hardcoded 戰鬥、recipe primitive、canonical 物品、市場、
// seed 區域/秘境、失敗分級、狀態分歧量度。全部 deterministic，
// LLM 唔參與任何數值裁決。engine.ts 係唯一改 state 嘅入口，呢度只提供純函數。
import {
  PART_DEFS, chargeMult, comboMult, decideEnemy, defianceDamageMult,
  defianceTakenMult, enemyTargetPart, gaugeMaxFor, gaugeRegenFor,
  initialParts, partDiminishing, partEffects, partRealmFactor, partStage,
  poiseMaxFor, REACTION_COSTS,
  type EnemyPersonality, type PartId, type PartsMap,
} from "./combat";

import { clamp, hash01, hash32, rngFrom } from "./kernel";
export { clamp, hash01, hash32, rngFrom };


// ── 境界基準表（DeepSeek 規格表為唯一真值，26+ 外推） ───────────────
export interface RealmStats { hp: number; mp: number; atk: number; def: number; agi: number; spi: number }
// QA 修正：DeepSeek 原表每層 +34% 令越一小境界勝率恒為 0（Monte Carlo 實測），
// 壓平至每層約 +19–21%：同境界 6–10 回合、越階有機會但明顯劣勢、大境界仍係天塹。
export const REALM_STATS: RealmStats[] = Array.from({ length: 26 }, (_, i) => ({
  hp: Math.round(100 * Math.pow(1.21, i)),
  mp: i === 0 ? 0 : Math.round(55 * Math.pow(1.2, i - 1)),
  atk: Math.round(10 * Math.pow(1.19, i)),
  def: Math.round(5 * Math.pow(1.19, i)),
  agi: Math.round(10 + i * 1.6),
  spi: Math.round(5 * Math.pow(1.17, i)),
}));
export function realmStats(idx: number): RealmStats {
  const i = clamp(Math.floor(idx), 0, 40);
  const base = REALM_STATS[Math.min(i, REALM_STATS.length - 1)] as RealmStats;
  if (i < REALM_STATS.length) return { ...base };
  const k = Math.pow(1.21, i - (REALM_STATS.length - 1));
  return {
    hp: Math.round(base.hp * k), mp: Math.round(base.mp * k),
    atk: Math.round(base.atk * k), def: Math.round(base.def * k),
    agi: base.agi + (i - 25) * 6, spi: Math.round(base.spi * k),
  };
}
// 大境界：0 凡人 1 練氣 2 築基 3 金丹 4 元嬰 5 化神 6 煉虛 7 合體 8 大乘 9 渡劫
export function majorRealm(idx: number): number {
  if (idx <= 0) return 0;
  if (idx <= 9) return 1;
  if (idx <= 13) return 2;
  if (idx <= 17) return 3;
  if (idx <= 21) return 4;
  if (idx <= 25) return 5;
  return 5 + (idx - 25);
}
export const REALM_MULT: Record<number, number> = {
  [-10]: 0.01, [-9]: 0.02, [-8]: 0.04, [-7]: 0.07, [-6]: 0.12,
  [-5]: 0.2, [-4]: 0.33, [-3]: 0.5, [-2]: 0.7, [-1]: 0.85, [0]: 1,
  [1]: 1.2, [2]: 1.5, [3]: 2, [4]: 2.8, [5]: 4, [6]: 6, [7]: 9,
  [8]: 13, [9]: 19, [10]: 28,
};
export function realmMult(tierDiff: number): number {
  if (tierDiff < -10) return 0.01;
  if (tierDiff > 10) return 28 * Math.pow(1.5, tierDiff - 10);
  return REALM_MULT[tierDiff] ?? 1;
}

// ── 戰鬥 ───────────────────────────────────────────────────────────
export interface Combatant {
  name: string; realmIdx: number;
  hp: number; maxHp: number; mp: number; maxMp: number;
  atk: number; def: number; agi: number; spi: number; ins: number;
  mercy?: number; // 0-1，NPC 性格留手
  intel?: number;
}
export function combatantOf(name: string, realmIdx: number, over: Partial<Combatant> = {}): Combatant {
  const st = realmStats(realmIdx);
  return {
    name, realmIdx, hp: st.hp, maxHp: st.hp, mp: st.mp, maxMp: st.mp,
    atk: st.atk, def: st.def, agi: st.agi, spi: st.spi, ins: 10, mercy: 0.3, intel: 2,
    ...over,
  };
}
export interface Prep {
  artifactTier?: number; // 神器階級（大境界計），抵銷威壓 1
  formation?: boolean; terrain?: boolean; ambush?: boolean;
  enemyInjured?: boolean; burnLifespan?: boolean; ally?: boolean; info?: boolean; poison?: boolean;
}
export function pressureOffsets(prep: Prep): number {
  let o = 0;
  if ((prep.artifactTier ?? 0) > 0) o += 1;
  if (prep.formation || prep.terrain) o += 1;
  if (prep.ambush) o += 0.5;
  if (prep.enemyInjured) o += 0.5;
  if (prep.burnLifespan) o += 1;
  return o;
}
// 威壓：每差一大境界全屬性 ×0.85，抵銷最多至零，永不變加成。
export function pressureFactor(att: Combatant, def: Combatant, prep: Prep = {}): number {
  const diff = majorRealm(def.realmIdx) - majorRealm(att.realmIdx);
  if (diff <= 0) return 1;
  const effective = Math.max(0, diff - pressureOffsets(prep));
  return Math.pow(0.85, effective);
}
// 大境界壓制（第二期）：築基真氣液化、金丹成丹，係質變唔係量變。
// 普通準備（陣法/埋伏/情報/盟友）只能抵銷一部分；神器、燃壽、
// 敵人受傷呢啲真代價先抵銷得晒。咁練氣九有準備打築基先係
// 「有機會」而唔係必勝，煉氣神器全準備打金丹又保留約一成半。
export function majorOffsetScore(prep: Prep): number {
  let o = 0;
  if ((prep.artifactTier ?? 0) > 0) o += 0.95;
  if (prep.burnLifespan) o += 0.65;
  if (prep.enemyInjured) o += 0.4;
  if (prep.formation) o += 0.17;
  if (prep.terrain) o += 0.12;
  if (prep.ambush) o += 0.07;
  if (prep.info) o += 0.05;
  if (prep.ally) o += 0.04;
  return o;
}
export function majorSuppression(att: Combatant, def: Combatant, prep: Prep = {}): number {
  const diff = majorRealm(def.realmIdx) - majorRealm(att.realmIdx);
  if (diff <= 0) return 1;
  const effective = Math.max(0, diff - majorOffsetScore(prep));
  return Math.pow(0.36, effective);
}
export function hitChance(att: Combatant, def: Combatant, prep: Prep = {}): number {
  const pf = pressureFactor(att, def, prep);
  const attHit = (att.spi * 2 + att.agi) * pf;
  const defDodge = def.agi * 2 + def.spi * 0.5;
  let chance = 0.85 + (attHit - defDodge) / 1000;
  const tierDiff = att.realmIdx - def.realmIdx;
  // 越階命中硬上限，但準備（抵銷條件）可以逐級抬返上限——唔係寫死必失。
  let cap = 0.95;
  if (tierDiff <= -5) cap = 0.06;
  else if (tierDiff <= -3) cap = 0.38;
  else if (tierDiff <= -2) cap = 0.8;
  cap += pressureOffsets(prep) * 0.18;
  if (prep.info) cap += 0.08;
  if (prep.ambush) cap += 0.05;
  chance = clamp(chance, 0.01, Math.min(0.95, cap));
  return chance;
}
export function critChance(att: Combatant, def: Combatant): number {
  const tierMod = clamp((att.realmIdx - def.realmIdx) * 0.02, -0.1, 0.1);
  return clamp(0.05 + att.ins * 0.0005 + tierMod, 0, 0.3);
}
export function blockChance(def: Combatant, att: Combatant): number {
  if (def.mp <= 0) return 0;
  const base = 0.03 + (def.def / (att.atk + 1)) * 0.1;
  const tierMod = clamp((def.realmIdx - att.realmIdx) * 0.03, -0.2, 0.3);
  return clamp(base + tierMod, 0, 0.5);
}
export interface StrikeResult {
  hit: boolean; crit: boolean; blocked: boolean;
  raw: number; absorbed: number; mpUsed: number; finalDmg: number; hitP: number;
}
// 傷害食絕對數值（atk/def），唔食境界做倍率輸入；境界只經威壓同護體吸收率入場。
// QA 修正：傷害整體 ×2.5 令同境界 6–10 回合；護體吸收每 3 傷耗 1 真氣。
export const DAMAGE_SCALE = 4.1;
export function strike(
  att: Combatant, def: Combatant, rand: () => number,
  opts: {
    skillMult?: number; prep?: Prep; prepMult?: number; pierce?: number;
    defending?: boolean; hitMod?: number; ignoreBlock?: boolean;
  } = {},
): StrikeResult {
  const prep = opts.prep ?? {};
  // hitMod：部位命中難度/詐術/破綻等戰鬥 engine 修正，clamp 防爆表
  const hitP = clamp(hitChance(att, def, prep) + clamp(opts.hitMod ?? 0, -0.6, 0.3), 0.01, 0.97);
  if (rand() >= hitP) return { hit: false, crit: false, blocked: false, raw: 0, absorbed: 0, mpUsed: 0, finalDmg: 0, hitP };
  const pf = pressureFactor(att, def, prep);
  const atkEff = att.atk * pf;
  const defEff = def.def * (1 - clamp(opts.pierce ?? 0, 0, 0.5));
  const prepMult = clamp(opts.prepMult ?? 1, 1, 3);
  const variance = 0.8 + rand() * 0.45;
  let raw = (atkEff * atkEff) / (atkEff + defEff + 1) * DAMAGE_SCALE
    * (opts.skillMult ?? 1) * prepMult * variance
    * majorSuppression(att, def, prep);
  const crit = rand() < critChance(att, def);
  if (crit) raw *= 1.5;
  const blocked = !opts.ignoreBlock && rand() < blockChance(def, att);
  if (blocked) { raw *= 0.5; def.mp = Math.max(0, def.mp - 5); }
  if (opts.defending) raw *= 0.75;
  raw = Math.max(0, Math.floor(raw));
  // 護體真氣：吸收率隨大境界差，吸收量受真氣池限制（每吸 3 傷耗 1 氣）
  const majorDiff = majorRealm(def.realmIdx) - majorRealm(att.realmIdx);
  const absorbRate = clamp(0.18 + majorDiff * 0.07 - (opts.pierce ?? 0) * 0.35, 0, 0.88);
  const wantAbsorb = Math.floor(raw * absorbRate);
  const absorbed = Math.min(wantAbsorb, def.mp * 3);
  const mpUsed = absorbed > 0 ? Math.ceil(absorbed / 3) : 0;
  def.mp = Math.max(0, def.mp - mpUsed);
  let finalDmg = Math.max(0, raw - absorbed);
  // 差距唔大時最少打 1 血；天塹差距可以真係零傷（護體全吸）
  if (finalDmg === 0 && raw > 0 && att.realmIdx >= def.realmIdx - 2) finalDmg = 1;
  def.hp -= finalDmg;
  return { hit: true, crit, blocked, raw, absorbed, mpUsed, finalDmg, hitP };
}
// 毒傷按境界倍率縮放：低階毒毒唔死高階（QA 修正，唔用 %hpMax 繞過壓制）
export function poisonTickDamage(target: Combatant, sourceTier: number): number {
  const base = target.maxHp * 0.03;
  const scaled = base * realmMult(sourceTier - target.realmIdx);
  return Math.max(0, Math.floor(Math.min(scaled, target.maxHp * 0.15)));
}
// 神器：認主封頂 + 解鎖程度隨境界，煉氣期只開到一成幾至兩成幾
export function artifactUnlock(realmIdx: number): number {
  return clamp(0.14 + realmIdx * 0.045, 0.14, 1);
}
export function artifactBonus(power: number, realmIdx: number, attunement: number): { atk: number; def: number; unlock: number } {
  const unlock = artifactUnlock(realmIdx);
  const attune = clamp(attunement, 0, 100) / 100;
  const eff = power * unlock * (0.4 + 0.6 * attune);
  return { atk: Math.round(eff), def: Math.round(eff * 0.55), unlock };
}
export interface DuelOpts {
  prep?: Prep;
  artifactPower?: number; artifactAttunement?: number;
  enemyHpFrac?: number; enemyAtkMult?: number;
  pills?: number; maxRounds?: number;
  policy?: "aggressive" | "balanced" | "defensive";
  // 戰鬥 engine 策略：部位打法同敵人性格（Monte Carlo 驗證防永遠砍腳最優）
  strategy?: "balanced" | "torso" | "leg" | "head" | "rotate";
  enemyPersonality?: EnemyPersonality;
}
export interface DuelResult {
  winner: "attacker" | "defender" | "spared" | "draw";
  rounds: number; attHpLeft: number; defHpLeft: number; logHash: number;
  events?: Record<string, number>;
}

// 部位傷害結算（engine 同 duel 共用同一條公式）：總傷害倍率、部位耐久、
// 境界打折、護甲、連打遞減、護弱點。回傳實際扣總氣血同部位傷害。
export function applyPartDamage(
  parts: PartsMap, partId: PartId, finalDmg: number,
  attRealmIdx: number, defRealmIdx: number,
  opts: { partMult?: number; streak?: number; techniqueBonus?: boolean } = {},
): { totalDmg: number; partDmg: number; stageBefore: string; stageAfter: string } {
  const def = PART_DEFS[partId];
  const totalDmg = Math.max(0, Math.round(finalDmg * def.totalMult));
  const part = parts[partId];
  if (!part) return { totalDmg, partDmg: 0, stageBefore: "healthy", stageAfter: "healthy" };
  const stageBefore = partStage(part.hp, part.max);
  const guardFactor = (part.guardTurns ?? 0) > 0 ? 0.5 : 1;
  const partDmg = Math.max(0, Math.round(
    finalDmg * (opts.partMult ?? 1) * partRealmFactor(attRealmIdx, defRealmIdx)
    * (1 - def.armor) * partDiminishing(opts.streak ?? 0) * guardFactor
    * (opts.techniqueBonus ? 1.3 : 1),
  ));
  part.hp = Math.max(0, part.hp - partDmg);
  part.hits = (part.hits ?? 0) + 1;
  return { totalDmg, partDmg, stageBefore, stageAfter: partStage(part.hp, part.max) };
}

// 多回合狀態機模擬（Monte Carlo 同 seeded 重播用同一條 code path）。
// 2026-12-24 戰鬥 engine 版：蓄勢/連招/破防 poise/逆勢/底牌/部位/反應槽/
// 敵人性格 AI 全部入模擬，bot 用 balanced 策略（蓄勢→重擊、破防追擊、
// 低血揭底牌、反應槽格擋/打斷），唔係企定互砍嘅舊模型。
export function simulateDuel(attIn: Combatant, defIn: Combatant, seed: number, opts: DuelOpts = {}): DuelResult {
  const rand = rngFrom(seed);
  const att = { ...attIn };
  const def = { ...defIn };
  const prep = opts.prep ?? {};
  if (opts.enemyHpFrac !== undefined) def.hp = Math.round(def.maxHp * opts.enemyHpFrac);
  else if (prep.enemyInjured) def.hp = Math.round(def.maxHp * 0.78);
  if (opts.enemyAtkMult !== undefined) def.atk = Math.round(def.atk * opts.enemyAtkMult);
  if (opts.artifactPower) {
    const b = artifactBonus(opts.artifactPower, att.realmIdx, opts.artifactAttunement ?? 50);
    att.atk += b.atk;
    att.def += b.def;
  }
  let prepBonus = 0;
  if (prep.ambush) prepBonus += 0.1;
  if (prep.formation) prepBonus += 0.16;
  if (prep.terrain) prepBonus += 0.1;
  if (prep.info) prepBonus += 0.06;
  if (prep.ally) prepBonus += 0.08;
  if (prep.burnLifespan) prepBonus += 0.2;
  const prepMult = clamp(1 + prepBonus, 1, 1.5);
  let enemyDmgMult = 1;
  if (prep.formation) enemyDmgMult *= 0.8;
  if (prep.terrain) enemyDmgMult *= 0.92;
  if (prep.ally) enemyDmgMult *= 0.92;
  enemyDmgMult = Math.max(enemyDmgMult, 0.68);
  let pills = opts.pills ?? 2;
  let defPills = (def.intel ?? 2) >= 2 ? 2 : 0;
  let shieldPool = prep.formation
    ? Math.min(Math.round(att.maxHp * 0.55), 240) + (prep.artifactTier ?? 0) * 110
    : 0;
  let allyHp = prep.ally ? Math.round(att.maxHp * 0.5) : 0;
  if (prep.burnLifespan) {
    att.maxHp = Math.round(att.maxHp * 2.7);
    att.hp = att.maxHp;
    att.def = Math.round(att.def * 2);
  }
  const personality = opts.enemyPersonality ?? "cunning";
  const strategy = opts.strategy ?? "balanced";
  const gap = def.realmIdx - att.realmIdx;
  // 戰鬥 engine 狀態
  const attParts = initialParts(att.maxHp, { hasArtifact: Boolean(opts.artifactPower) });
  const defParts = initialParts(def.maxHp, {
    hasArtifact: def.realmIdx >= 10,
    oldWoundPart: prep.enemyInjured ? "leg_L" : undefined,
  });
  let attPoise = poiseMaxFor(att.realmIdx);
  let defPoise = poiseMaxFor(def.realmIdx);
  let charge = 0;
  let combo = 0;
  let defiance = 0;
  let pressureNullified = 0;
  let attTrumpUsed = false;
  let defTrumpUsed = false;
  let defTelegraph = false;
  let defBroken = 0;
  let attBroken = 0;
  let attGauge = Math.round(gaugeMaxFor(att.realmIdx, att.agi) / 2);
  let defGauge = Math.round(gaugeMaxFor(def.realmIdx, def.agi) / 2);
  let morale = 100;
  let defCombo = 0;
  let defCharge = 0;
  let lastPart: PartId | null = null;
  let partStreak = 0;
  let skillCd = 0;
  let logHash = 0;
  const events: Record<string, number> = {};
  const bump = (code: string) => { events[code] = (events[code] ?? 0) + 1; };
  const maxRounds = opts.maxRounds ?? 50;
  const done = (winner: DuelResult["winner"], rounds: number): DuelResult => ({
    winner, rounds, attHpLeft: Math.max(0, att.hp), defHpLeft: Math.max(0, def.hp), logHash, events,
  });

  const pickTargetPart = (round: number): PartId => {
    switch (strategy) {
      case "torso": return "torso";
      case "leg": return "leg_L";
      case "head": return "head";
      case "rotate": return (["leg_L", "arm_R", "torso", "dantian"] as PartId[])[round % 4] ?? "torso";
      default: {
        // balanced：先砍腳削先手，破防/重創後打軀幹收尾
        const leg = defParts.leg_L;
        if (defBroken > 0) return "torso";
        if (leg && partStage(leg.hp, leg.max) === "healthy" && round <= 3) return "leg_L";
        return "torso";
      }
    }
  };

  for (let round = 1; round <= maxRounds; round++) {
    if (prep.poison && round <= 5) {
      const pd = poisonTickDamage(def, att.realmIdx + (opts.artifactPower ? 4 : 0));
      def.hp -= pd;
      logHash = hash32(logHash, round, "poison", pd);
      if (def.hp <= 0) return done("attacker", round);
    }
    if (prep.ally) {
      def.hp -= Math.round(att.atk * 0.07);
      if (def.hp <= 0) return done("attacker", round);
    }
    // 經脈重創自傷 tick
    const defEff0 = partEffects(defParts);
    if (defEff0.selfTickFrac > 0) def.hp -= Math.round(def.maxHp * defEff0.selfTickFrac);
    if (def.hp <= 0) return done("attacker", round);

    // 先手：速度 + 隨機，腿傷削弱，越階弱者敏捷補償
    const attEff = partEffects(attParts);
    const attInit = (att.agi + rand() * 20 + (gap > 0 ? 5 : 0)) * attEff.initiativeMult;
    const defInit = (def.agi + rand() * 20) * defEff0.initiativeMult;
    const attFirst = attInit >= defInit;

    const attackerTurn = (): boolean => {
      // 回傳 true = 戰鬥結束
      if (att.hp < att.maxHp * 0.35 && pills > 0) {
        pills--;
        const resist = Math.pow(0.72, (opts.pills ?? 2) - pills - 1);
        att.hp = Math.min(att.maxHp, att.hp + Math.round(att.maxHp * 0.16 * resist));
        combo = 0;
        logHash = hash32(logHash, round, "pill", att.hp);
        return false;
      }
      // balanced bot：未蓄勢先蓄勢（每場頭兩次），蓄滿重擊；低血揭底牌
      const wantSetup = strategy === "balanced" && charge === 0 && round === 1 && gap >= 1 && defBroken === 0
        && att.hp > att.maxHp * 0.45;
      if (wantSetup) {
        charge = Math.min(3, charge + 1);
        attPoise = Math.min(poiseMaxFor(att.realmIdx), attPoise + 6);
        logHash = hash32(logHash, round, "setup", charge);
        return false;
      }
      const useTrump = !attTrumpUsed && (att.hp < att.maxHp * 0.35 || defBroken > 0) && round > 1;
      const useSkill = !useTrump && skillCd === 0 && att.mp >= att.maxMp * 0.12 && round > 1;
      let mult = 1;
      if (useTrump) { attTrumpUsed = true; mult = 1.8; bump("TRUMP_REVEALED"); }
      else if (useSkill) { att.mp -= Math.round(att.maxMp * 0.12); skillCd = 3; mult = 1.5; }
      const spentCharge = charge;
      if (spentCharge > 0) { mult *= 1 + (chargeMult(spentCharge) - 1) * 0.6; charge = 0; }
      mult *= comboMult(combo) * defianceDamageMult(gap);
      if (defBroken > 0) mult *= 1.5;
      mult = Math.min(2.4, mult); // 爽點疊加封頂，防一擊定生死
      mult *= attEff.weaponMult;
      if (opts.artifactPower) {
        att.mp = Math.max(0, att.mp - Math.round(att.maxMp * 0.08));
        if (rand() < 0.25) att.hp -= Math.round(att.maxHp * 0.03);
      }
      const targetPart = pickTargetPart(round);
      const streak = lastPart === targetPart ? partStreak : 0;
      const defEff = partEffects(defParts);
      const hitMod = -PART_DEFS[targetPart].hitDifficulty + defEff.dodgeMod
        + attEff.accuracyMod + (pressureNullified > 0 ? 0.05 : 0);
      // 敵人反應槽：謹慎/陰險會閃避格擋，唔係企定俾你打
      let enemyDefending = false;
      if ((personality === "cautious" || personality === "cunning")
        && defGauge >= REACTION_COSTS.dodge && rand() < 0.22) {
        defGauge -= REACTION_COSTS.dodge;
        if (rand() < 0.5) { combo = 0; logHash = hash32(logHash, round, "defdodge"); return false; }
      } else if (defGauge >= REACTION_COSTS.block && rand() < 0.45) {
        defGauge -= REACTION_COSTS.block;
        enemyDefending = true;
      }
      if ((useTrump || spentCharge >= 1) && (personality === "cunning" || personality === "cautious")
        && defGauge >= REACTION_COSTS.interrupt && rand() < 0.35) {
        defGauge -= REACTION_COSTS.interrupt;
        mult *= 0.65;
        bump("ENEMY_INTERRUPTED");
      }
      const hpBefore = def.hp;
      const r = strike(att, def, rand, { defending: enemyDefending,
        skillMult: mult, prep, prepMult,
        pierce: (opts.artifactPower ? 0.38 : 0) + (prep.info ? 0.08 : 0),
        hitMod,
      });
      if (r.hit && r.finalDmg > 0) {
        // 部位總傷害倍率修正（strike 已扣 finalDmg，補回差額）
        const pd = applyPartDamage(defParts, targetPart, r.finalDmg, att.realmIdx, def.realmIdx, { streak });
        def.hp = hpBefore - pd.totalDmg;
        lastPart = targetPart; partStreak = streak + 1;
        combo++;
        if (combo >= 4) bump("COMBO_FINISHER");
        if (gap >= 1) {
          defiance++;
          bump("CROSS_REALM_HIT");
          if (defiance >= 3) { defiance = 0; pressureNullified = 2; bump("HEAVEN_DEFIED"); }
        }
        const poiseDmg = 8 + spentCharge * 8 + (useTrump ? 14 : useSkill ? 6 : 0) + (r.crit ? 6 : 0);
        defPoise -= poiseDmg;
        if (pd.stageAfter !== pd.stageBefore && pd.stageAfter !== "healthy") {
          bump(pd.stageAfter === "severed" ? "PART_SEVERED" : pd.stageAfter === "crippled" ? "PART_CRIPPLED" : "PART_DAMAGED");
          morale -= pd.stageAfter === "crippled" || pd.stageAfter === "severed" ? 18 : 8;
        }
        if (defPoise <= 0 && defBroken === 0 && def.hp > 0) {
          defBroken = 1;
          bump("BROKEN");
          morale -= 15;
        }
        // 反應槽追擊插入：連招中花槽追加一擊
        if (combo >= 3 && attGauge >= REACTION_COSTS.pursue && def.hp > 0 && rand() < 0.5) {
          attGauge -= REACTION_COSTS.pursue;
          const hpB2 = def.hp;
          const r2 = strike(att, def, rand, {
            skillMult: 0.45 * defianceDamageMult(gap), prep, prepMult,
            pierce: opts.artifactPower ? 0.38 : 0, hitMod: hitMod + 0.05,
          });
          if (r2.hit) {
            const pd2 = applyPartDamage(defParts, targetPart, r2.finalDmg, att.realmIdx, def.realmIdx, { streak: partStreak });
            def.hp = hpB2 - pd2.totalDmg;
            bump("PURSUIT");
          }
        }
      } else {
        combo = 0;
        lastPart = null; partStreak = 0;
      }
      logHash = hash32(logHash, round, "att", r.hit ? 1 : 0, r.finalDmg, def.hp);
      return def.hp <= 0 || att.hp <= 0;
    };

    const defenderTurn = (): boolean => {
      if (defBroken > 0) {
        defBroken = 0;
        defPoise = Math.round(poiseMaxFor(def.realmIdx) * 0.6);
        logHash = hash32(logHash, round, "defbroken");
        return false;
      }
      const defEff = partEffects(defParts);
      if (defEff.loseActionChance > 0 && rand() < defEff.loseActionChance) return false;
      if (defEff.fallChance > 0 && rand() < defEff.fallChance) return false;
      const worstPartFrac = Math.min(...Object.values(defParts).map((p) => (p ? p.hp / p.max : 1)));
      const decision = decideEnemy({
        personality, hpFrac: def.hp / def.maxHp, round,
        playerCombo: combo, playerCharge: charge, defiance,
        hype: 0, morale, trumpUsed: defTrumpUsed, trumpSealed: defEff.trumpSealed,
        backupUsed: true, pillAvailable: defPills > 0,
        canFlee: false, canBeg: false, worstPartFrac, telegraphing: defTelegraph,
      }, rand);
      defTelegraph = false;
      if (decision === "pill") {
        defPills--;
        def.hp = Math.min(def.maxHp, def.hp + Math.round(def.maxHp * 0.15));
        return false;
      }
      if (decision === "charge") { defTelegraph = true; defCharge = 2; bump("ENEMY_CHARGE"); return false; }
      if (decision === "guard") {
        const worst = (Object.entries(defParts) as [PartId, PartsMap[PartId]][])
          .filter(([, p]) => p).sort((a, b) => (a[1]?.hp ?? 0) / (a[1]?.max ?? 1) - (b[1]?.hp ?? 0) / (b[1]?.max ?? 1))[0];
        if (worst?.[1]) worst[1].guardTurns = 2;
        def.mp = Math.min(def.maxMp, def.mp + Math.round(def.maxMp * 0.1));
        // 守弱點唔等於企定捱打：守勢反擊，傷害打折但照出手
      }
      let skillMult = (round % 3 === 0 ? 1.45 : 1.12) * ({ arrogant: 1.25, cautious: 1.08, cunning: 1.15, berserk: 1.35 }[personality]);
      let hitMod = defEff.accuracyMod;
      if (decision === "trump") { defTrumpUsed = true; skillMult = 2.1; bump("ENEMY_TRUMP"); }
      else if (decision === "showoff") { skillMult = 1.6; hitMod -= 0.08; }
      else if (decision === "feint") { skillMult = 1.25; hitMod += 0.08; }
      else if (decision === "interrupt") { skillMult = 1.15; hitMod += 0.06; }
      else if (decision === "guard") { skillMult *= 0.8; }
      skillMult *= defEff.weaponMult * defEff.castMult * comboMult(defCombo);
      if (defCharge > 0) { skillMult *= 1 + (chargeMult(defCharge) - 1) * 0.6; defCharge = 0; }
      skillMult = Math.min(2.6, skillMult);
      if (personality === "berserk" && def.hp < def.maxHp * 0.2) skillMult *= 1.2;
      // 玩家反應槽：打斷蓄勢/底牌、格擋、閃避（bot 按窗口用槽）
      let defending = false;
      if ((decision === "trump" || skillMult >= 1.5) && attGauge >= REACTION_COSTS.interrupt && rand() < 0.4) {
        attGauge -= REACTION_COSTS.interrupt;
        skillMult *= 0.55;
        bump("INTERRUPTED");
      } else if (attGauge >= REACTION_COSTS.dodge && rand() < 0.18) {
        attGauge -= REACTION_COSTS.dodge;
        if (rand() < 0.55) { bump("DODGED"); return false; }
      } else if (attGauge >= REACTION_COSTS.block && (skillMult >= 1.4 || att.hp < att.maxHp * 0.55)) {
        attGauge -= REACTION_COSTS.block;
        defending = true;
      }
      const targetPart = enemyTargetPart(personality, rand);
      const before = att.hp;
      const dr = strike(def, att, rand, {
        skillMult, defending,
        hitMod: hitMod - PART_DEFS[targetPart].hitDifficulty + attEff.dodgeMod
          - (pressureNullified > 0 ? 0.05 : 0),
      });
      if (dr.hit && dr.finalDmg > 0) {
        defCombo++;
        const pd = applyPartDamage(attParts, targetPart, dr.finalDmg, def.realmIdx, att.realmIdx, {});
        att.hp = before - Math.round(pd.totalDmg * defianceTakenMult(gap));
        attPoise -= 8 + (decision === "trump" ? 12 : 0);
        if (attPoise <= 0 && attBroken === 0 && att.hp > 0) {
          attBroken = 1;
          charge = 0; combo = 0;
          bump("PLAYER_BROKEN");
        }
        if (decision === "interrupt") { combo = 0; charge = Math.max(0, charge - 1); }
        if (charge > 0 && rand() < 0.3) charge = Math.max(0, charge - 1);
      }
      if (!dr.hit) defCombo = 0;
      let incoming = Math.max(0, before - att.hp);
      if (incoming > 0 && enemyDmgMult < 1) {
        const reduced = Math.floor(incoming * enemyDmgMult);
        att.hp += incoming - reduced;
        incoming = reduced;
      }
      if (incoming > 0 && allyHp > 0 && rand() < 0.55) {
        const taken = Math.min(allyHp, Math.ceil(incoming * 0.5));
        allyHp -= taken;
        att.hp += taken;
        incoming -= taken;
      }
      if (incoming > 0 && shieldPool > 0) {
        const absorbedPool = Math.min(shieldPool, decision === "trump" ? Math.ceil(incoming / 2) : incoming);
        shieldPool -= absorbedPool;
        att.hp += absorbedPool;
      }
      logHash = hash32(logHash, round, "def", dr.hit ? 1 : 0, before - att.hp, att.hp);
      return att.hp <= 0;
    };

    const first = attFirst ? attackerTurn : defenderTurn;
    const second = attFirst ? defenderTurn : attackerTurn;
    if (first()) {
      if (def.hp <= 0) return done("attacker", round);
      if (att.hp <= 0) return done((def.mercy ?? 0) > 0 && rand() < (def.mercy ?? 0) ? "spared" : "defender", round);
    }
    if (second()) {
      if (def.hp <= 0) return done("attacker", round);
      if (att.hp <= 0) return done((def.mercy ?? 0) > 0 && rand() < (def.mercy ?? 0) ? "spared" : "defender", round);
    }
    if (skillCd > 0) skillCd--;
    if (pressureNullified > 0) pressureNullified--;
    if (attBroken > 0) { attBroken = 0; attPoise = Math.round(poiseMaxFor(att.realmIdx) * 0.6); }
    for (const p of Object.values(defParts)) if (p && (p.guardTurns ?? 0) > 0) p.guardTurns = (p.guardTurns ?? 0) - 1;
    attGauge = Math.min(gaugeMaxFor(att.realmIdx, att.agi), attGauge + gaugeRegenFor(att.realmIdx));
    defGauge = Math.min(gaugeMaxFor(def.realmIdx, def.agi), defGauge + gaugeRegenFor(def.realmIdx));
    att.mp = Math.min(att.maxMp, att.mp + Math.floor(att.maxMp * 0.03));
    def.mp = Math.min(def.maxMp, def.mp + Math.floor(def.maxMp * 0.03));
  }
  return done("draw", maxRounds);
}
export function monteCarlo(att: Combatant, def: Combatant, n: number, opts: DuelOpts = {}, seedBase = 1000) {
  let wins = 0, losses = 0, spared = 0, draws = 0, roundsSum = 0;
  for (let i = 0; i < n; i++) {
    const r = simulateDuel(att, def, seedBase + i * 7919, opts);
    if (r.winner === "attacker") wins++;
    else if (r.winner === "spared") spared++;
    else if (r.winner === "draw") draws++;
    else losses++;
    roundsSum += r.rounds;
  }
  return { n, wins, losses, spared, draws, winRate: wins / n, avgRounds: roundsSum / n };
}

// ── Recipe primitive + canonical 一致性 ────────────────────────────
export type PrimitiveType = "CHECK" | "CONSUME" | "PRODUCE" | "TRANSFORM" | "ROLL";
export interface Primitive { type: PrimitiveType; resource: string; qty: number }
const PRIMITIVE_ORDER: Record<PrimitiveType, number> = { CHECK: 0, CONSUME: 1, ROLL: 2, TRANSFORM: 3, PRODUCE: 4 };
export function canonicalRecipe(primitives: Primitive[]): string {
  const sorted = [...primitives].sort((a, b) =>
    PRIMITIVE_ORDER[a.type] - PRIMITIVE_ORDER[b.type]
    || a.resource.localeCompare(b.resource) || a.qty - b.qty);
  return sorted.map((p) => `${p.type}:${p.resource}x${p.qty}`).join("|");
}
export const recipeHash = (primitives: Primitive[]) => hash32(0x51ab, canonicalRecipe(primitives)).toString(16);
// 參數離散化：5% 內同 bucket，防組合爆炸
export function discretize(v: number): number {
  if (v <= 0) return 0;
  const step = Math.max(1, Math.pow(10, Math.floor(Math.log10(v))) * 0.1);
  return Math.round(v / step) * step;
}
export interface Effect { op: string; value: number }
export const EFFECT_WHITELIST = [
  "heal_hp", "restore_mp", "restore_qi", "buff_atk", "buff_def", "buff_agi",
  "damage", "poison", "cure_poison", "cosmetic", "light", "storage", "tool",
] as const;
export function canonicalItemKey(kind: string, tier: number, effects: Effect[]): string {
  const eff = effects
    .filter((e) => (EFFECT_WHITELIST as readonly string[]).includes(e.op))
    .map((e) => `${e.op}:${discretize(e.value)}`)
    .sort()
    .join(",");
  return `${kind}|t${tier}|${eff || "none"}`;
}
export interface RegistryEntry {
  key: string; names: string[]; kind: string; tier: number;
  effects: Effect[]; intrinsic: number; version: number;
  provenance: string; archived?: boolean; createdTurn: number;
}
// append-only registry：同 key 合併 alias，唔改舊 version；新參數出新 key
export function registerItem(
  registry: RegistryEntry[], proposal: { name: string; kind: string; tier: number; effects: Effect[]; intrinsic: number; provenance: string },
  turn: number,
): { entry: RegistryEntry; merged: boolean } {
  const key = canonicalItemKey(proposal.kind, proposal.tier, proposal.effects);
  const existing = registry.find((e) => e.key === key && !e.archived);
  if (existing) {
    if (!existing.names.includes(proposal.name)) existing.names.push(proposal.name);
    return { entry: existing, merged: true };
  }
  const entry: RegistryEntry = {
    key, names: [proposal.name], kind: proposal.kind, tier: proposal.tier,
    effects: proposal.effects, intrinsic: proposal.intrinsic,
    version: registry.filter((e) => e.kind === proposal.kind).length + 1,
    provenance: proposal.provenance, createdTurn: turn,
  };
  registry.push(entry);
  // 增長控制：超過上限封存無引用舊 entry，key 永遠保留唔刪
  if (registry.length > 600) {
    for (const e of registry.slice(0, registry.length - 600)) e.archived = true;
  }
  return { entry, merged: false };
}
export interface ItemInstance {
  id: string; name: string; kind: string; qty: number; desc: string; power: number;
  canonicalKey?: string; tier?: number; durability?: number; attunement?: number;
  tags?: string[]; source?: string; effects?: Effect[];
}
// 意義掛 instance tag，唔入 canonical key；複製出嚟嘅新 instance 冇 tag
export function copyInstance(item: ItemInstance, newId: string): ItemInstance {
  const { tags: _tags, ...rest } = item;
  return { ...rest, id: newId, qty: 1, source: "複製品（無原物意義）" };
}

// ── 失敗分級 ───────────────────────────────────────────────────────
export type FailureTier = "success" | "L0" | "L1" | "L2" | "L3";
export function failureChance(skill: number, difficulty: number, tierGap = 0): number {
  return clamp(0.05 + tierGap * 0.15 + difficulty * 0.04 - skill * 0.012, 0.01, 0.95);
}
export function rollFailure(rand: () => number, skill: number, difficulty: number, tierGap = 0): FailureTier {
  const p = failureChance(skill, difficulty, tierGap);
  if (rand() >= p) return "success";
  const r = rand();
  if (r < 0.4) return "L0"; // 瑕疵
  if (r < 0.75) return "L1"; // 失敗
  if (r < 0.95) return "L2"; // 反噬
  return "L3"; // 災難，掉殘骸
}

// ── 市場：供需飽和、買家預算/每週上限 ──────────────────────────────
export interface MarketState {
  stock: number; soldWeek: number; spentWeek: number; week: number;
  demandCapacity: number; buyerCapWeek: number; buyerBudgetWeek: number;
}
export function newMarket(demandCapacity = 20, buyerCapWeek = 8, buyerBudgetWeek = 60): MarketState {
  return { stock: 0, soldWeek: 0, spentWeek: 0, week: 0, demandCapacity, buyerCapWeek, buyerBudgetWeek };
}
export function marketPriceIndex(m: MarketState): number {
  const saturation = m.stock / Math.max(1, m.demandCapacity);
  return clamp(1.05 - saturation * 1.6, 0.2, 1.05);
}
export function rollMarketWeek(m: MarketState, week: number): void {
  if (week <= m.week) return;
  const weeks = week - m.week;
  m.stock = Math.floor(m.stock * Math.pow(0.6, weeks));
  m.soldWeek = 0;
  m.spentWeek = 0;
  m.week = week;
}
export interface SellResult { sold: number; total: number; unitPrices: number[]; refused: number; reason: string }
export function marketSell(m: MarketState, intrinsic: number, qty: number, week: number): SellResult {
  rollMarketWeek(m, week);
  const unitPrices: number[] = [];
  let total = 0;
  let sold = 0;
  for (let i = 0; i < qty; i++) {
    if (m.soldWeek >= m.buyerCapWeek) break;
    const price = Math.max(1, Math.round(intrinsic * marketPriceIndex(m)));
    if (m.spentWeek + price > m.buyerBudgetWeek) break;
    unitPrices.push(price);
    total += price;
    sold++;
    m.stock++;
    m.soldWeek++;
    m.spentWeek += price;
  }
  const refused = qty - sold;
  const reason = refused === 0 ? ""
    : m.soldWeek >= m.buyerCapWeek
      ? `買家本週已收滿 ${m.buyerCapWeek} 件，餘下 ${refused} 件無人收——等下週、加工增值，或者去第二個城市賣`
      : `買家本週預算已用盡，餘下 ${refused} 件無人收`;
  return { sold, total, unitPrices, refused, reason };
}
// 定價引擎計，唔俾玩家定：材料 + 時間 + 技能溢價，封頂唔超過投入 1.2 倍（防負成本）
export function intrinsicValue(inputCost: number, hours: number, skill: number, rarityMult = 1): number {
  const v = (inputCost + hours * 0.25 + skill * 0.4) * rarityMult;
  return Math.round(Math.min(v, Math.max(inputCost * 1.2, inputCost + hours * 0.25 + 2)) * 10) / 10;
}
// 點石成金期望值：能量守恆 + 技能門檻 + 失敗成本，期望值為負
export function transmuteEconomics(realmIdx: number, alchemyProf: number) {
  const successP = clamp(0.02 + realmIdx * 0.012 + alchemyProf * 0.008, 0.01, 0.35);
  const inputCost = 14; // 石材 + 靈氣 + 陣法維護折算
  const outputValue = 18; // 金錠市場價（飽和後更低）
  const failCost = 6; // 反噬/材料損失折算
  const ev = successP * outputValue - inputCost - (1 - successP) * failCost;
  return { successP, inputCost, outputValue, failCost, expectedValue: Math.round(ev * 100) / 100 };
}

// ── Seed 區域生成（Minecraft 式座標 hash + 連續場） ─────────────────
export interface Region {
  key: string; x: number; y: number;
  biome: string; aura: number; development: number; population: number;
  factions: string[]; ageCenturies: number; name: string;
}
const BIOMES = ["mountain", "forest", "plain", "karst", "swamp", "desert"] as const;
const REGION_NAME_A = ["青", "雲", "寒", "落", "聽", "望", "歸", "藏", "臨", "逐"];
const REGION_NAME_B = ["嵐", "溪", "原", "嶺", "澤", "丘", "渡", "墟", "野", "灣"];
// 連續場：lattice hash 雙線性插值，相鄰 chunk 共享邊界、屬性平滑過渡
export function fieldAt(seed: number, x: number, y: number, salt: string): number {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const v00 = hash01(seed, salt, x0, y0), v10 = hash01(seed, salt, x0 + 1, y0);
  const v01 = hash01(seed, salt, x0, y0 + 1), v11 = hash01(seed, salt, x0 + 1, y0 + 1);
  const top = v00 + (v10 - v00) * smooth(fx);
  const bottom = v01 + (v11 - v01) * smooth(fx);
  return top + (bottom - top) * smooth(fy);
}
export function regionAt(seed: number, x: number, y: number): Region {
  const aura = Math.round((0.15 + fieldAt(seed, x / 3, y / 3, "aura") * 0.95) * 100) / 100;
  const development = Math.round(clamp(fieldAt(seed, x / 4 + 40, y / 4, "dev") * 1.15 - 0.08, 0, 0.95) * 100) / 100;
  const population = Math.round(Math.pow(10, development * 5.6) * (0.5 + hash01(seed, "pop", x, y)));
  const biome = development > 0.75 ? "urban"
    : (BIOMES[Math.floor(hash01(seed, "biome", x, y) * BIOMES.length)] as string);
  const factionCount = development > 0.6 ? 3 : development > 0.35 ? 2 : development > 0.15 ? 1 : 0;
  const factionPool = ["青嵐宗", "坊市商會", "散修盟", "血煞門", "城主府"];
  const factions = Array.from({ length: factionCount }, (_, i) =>
    factionPool[Math.floor(hash01(seed, "faction", x, y, i) * factionPool.length)] as string);
  const name = `${REGION_NAME_A[Math.floor(hash01(seed, "na", x, y) * 10)]}${REGION_NAME_B[Math.floor(hash01(seed, "nb", x, y) * 10)]}${development > 0.6 ? "城" : development > 0.3 ? "鎮" : "野"}`;
  return {
    key: `${x},${y}`, x, y, biome, aura, development, population,
    factions: [...new Set(factions)],
    ageCenturies: Math.round(development * 12),
    name,
  };
}
// 壓力場公式（修正 DeepSeek 算術：aura_need 用 0.1×tier，先至同佢俾嘅數字吻合）
export function secretExistenceProbability(region: Region, tier: number): number {
  const auraNeed = 0.1 * tier;
  if (region.aura < auraNeed * 0.6) return 0;
  const auraFactor = clamp((region.aura - auraNeed * 0.6) / (auraNeed * 0.4), 0, 1);
  const geo: Record<string, number> = {
    mountain: 1, karst: 0.9, forest: 0.7, plain: 0.4, desert: 0.5, swamp: 0.6, urban: 0.05,
  };
  const geoFactor = geo[region.biome] ?? 0.4;
  const devPressure = region.development * 0.7 + (Math.log10(region.population + 1) / 8) * 0.3;
  const tierPressure = devPressure * (0.3 + 0.1 * tier);
  const devFactor = clamp(1 - tierPressure, 0, 1);
  const factionFactor = region.factions.length === 0 ? 1 : Math.pow(0.3, region.factions.length * 0.5);
  const ageFactor = clamp(1 - 0.02 * region.ageCenturies, 0.2, 1);
  return clamp(auraFactor * geoFactor * devFactor * factionFactor * ageFactor, 0, 1);
}
export interface SecretSite {
  id: string; regionKey: string; tier: number; exists: boolean;
  access: "open" | "guarded" | "sealed" | "claimed" | "depleted";
  loot: { name: string; qty: number }[]; traces: string[];
  depletedBy?: string; storyHook: string; discovered: boolean; looted: boolean;
}
const LOOT_BY_TIER: Record<number, string[]> = {
  1: ["靈草", "回氣丹"], 2: ["靈草", "療傷丹", "玄鐵礦"], 3: ["聚氣丹", "玄鐵礦"],
  4: ["聚氣丹", "上古功法殘頁"], 5: ["上古功法殘頁", "聚氣丹"],
  6: ["神器殘片", "上古功法殘頁"], 7: ["神器", "上古功法殘頁"],
  8: ["神器", "聚氣丹"], 9: ["神器", "上古功法殘頁"],
};
// 秘境種子預定：存在與否由座標 hash + 壓力場決定，開啟只係激活，唔係創造。
// 清空歷史 lazy 補算：開發度高嘅地方，大概率早已被勢力清走，留痕跡可推斷。
export function secretSiteAt(seed: number, region: Region, tier: number, day: number): SecretSite {
  const p = secretExistenceProbability(region, tier);
  const roll = hash01(seed, "secret", region.x, region.y, tier);
  const exists = roll < p;
  const id = `secret-${region.x}-${region.y}-t${tier}`;
  if (!exists) {
    return { id, regionKey: region.key, tier, exists: false, access: "depleted", loot: [], traces: [], storyHook: "", discovered: false, looted: false };
  }
  // 歷史清空補算：開發壓力 × 時間
  const clearP = clamp(region.development * 0.85 + region.factions.length * 0.08, 0, 0.97);
  const cleared = hash01(seed, "cleared", region.x, region.y, tier) < clearP;
  const clearer = region.factions[0] ?? "不知名散修";
  const lootNames = LOOT_BY_TIER[clamp(tier, 1, 9)] ?? ["靈草"];
  const loot = lootNames.map((name, i) => ({
    name, qty: 1 + Math.floor(hash01(seed, "loot", region.x, region.y, tier, i) * 2),
  }));
  const traces = cleared ? [
    `石壁上留有劍痕，切口平整，似是${tier >= 5 ? "元嬰" : tier >= 3 ? "築基" : "煉氣"}修士所為`,
    `地上腳印向${["東北", "西北", "東南", "西南"][Math.floor(hash01(seed, "trace", region.x, region.y) * 4)]}延伸，約${10 + Math.floor(hash01(seed, "trace2", region.x, region.y) * 30)}人`,
    `丹爐已被搬走，爐灰冷卻約${1 + Math.floor(hash01(seed, "trace3", region.x, region.y) * 6)}個月`,
    `陣法殘留靈力指紋，屬於${clearer}`,
  ] : [
    "入口禁制完整，塵封已久，無人來過的跡象",
    `靈氣自石縫溢出，濃度約為外界${(1.5 + tier * 0.3).toFixed(1)}倍`,
  ];
  const access: SecretSite["access"] = cleared ? "depleted"
    : tier >= 5 && region.development > 0.5 ? "guarded"
    : region.factions.length >= 2 && hash01(seed, "claimed", region.x, region.y, tier) < 0.4 ? "claimed"
    : "open";
  void day;
  return {
    id, regionKey: region.key, tier, exists: true, access,
    loot: cleared ? [] : loot, traces,
    depletedBy: cleared ? clearer : undefined,
    storyHook: cleared
      ? `${clearer}曾在此取走寶物，追蹤痕跡或可找到他們的去向`
      : `寶物原主留下的禁制與${["傳承意志", "守護獸", "因果印記"][Math.floor(hash01(seed, "hook", region.x, region.y, tier) * 3)]}，取寶者將被覬覦`,
    discovered: false, looted: cleared,
  };
}

// ── 錨點事件（seed 決定初始條件，30% 錨點 + 70% 模擬） ─────────────
export interface AnchorEvent {
  id: string; day: number; title: string; kind: string;
  resolved: boolean; outcome?: string;
}
const ANCHOR_KINDS = [
  { kind: "sect_competition", title: "宗門小比" },
  { kind: "blood_movement", title: "血煞門異動" },
  { kind: "secret_rumor", title: "秘境傳聞" },
  { kind: "beast_tide", title: "獸潮前兆" },
  { kind: "market_fair", title: "坊市大集" },
  { kind: "elder_lecture", title: "長老講道" },
];
export function anchorsFor(seed: number): AnchorEvent[] {
  const out: AnchorEvent[] = [];
  for (let i = 0; i < 8; i++) {
    const kind = ANCHOR_KINDS[Math.floor(hash01(seed, "anchor", i) * ANCHOR_KINDS.length)] as (typeof ANCHOR_KINDS)[number];
    out.push({
      id: `anchor-${i}`, day: 14 + i * 21 + Math.floor(hash01(seed, "anchorday", i) * 12),
      title: kind.title, kind: kind.kind, resolved: false,
    });
  }
  return out.sort((a, b) => a.day - b.day);
}

// ── 狀態分歧量度 ───────────────────────────────────────────────────
export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}
export const divergence = (a: Set<string>, b: Set<string>) => 1 - jaccard(a, b);
