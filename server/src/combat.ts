// 戰鬥 engine 純數值層：自由輸入 → ActionType + EffectVector（規則詞典優先），
// 爽點/部位/反應槽/敵人性格全部係可驗證嘅 engine event，LLM 只可以喺規則
// miss 時出受限 vector（engine clamp），唔准出勝負、傷害、命中。
// engine.ts（真遊戲）同 systems.ts simulateDuel（Monte Carlo）共用呢度嘅
// 常數同公式，平衡測試先至代表到真玩法。

import { clamp } from "./kernel";

export type CombatActionType =
  | "strike" | "artifact" | "movement" | "terrain" | "mental" | "deceive"
  | "setup" | "defend" | "social" | "improvise" | "item" | "observe";

export type ReactionType =
  | "none" | "block" | "dodge" | "interrupt" | "counter" | "brace" | "pursue";

export type PartId =
  | "head" | "torso" | "arm_L" | "arm_R" | "leg_L" | "leg_R"
  | "dantian" | "meridian" | "artifact" | "mount";

export type EnemyPersonality = "arrogant" | "cautious" | "cunning" | "berserk";

export interface EffectVector {
  actionType: CombatActionType;
  power: number;          // 0.5–2.5，相對基準攻擊
  accuracyMod: number;    // -0.3–0.3，命中率加減
  poiseDamage: number;    // 0–30
  lingliCost: number;     // 0–50，引擎再按現有靈力 clamp
  range: "melee" | "ranged" | "aoe";
  element?: "fire" | "ice" | "lightning" | "water" | "earth" | "wind" | "poison";
  deception: boolean;
  terrainDep?: "array" | "cliff" | "water" | "fire" | "forest";
  risk: number;           // 0–1 自傷/反噬機率
  targetPart: PartId;
  partDamageMult: number; // 部位傷害倍率（刺高、砸低）
  humiliate?: boolean;
  trump?: boolean;
  flee?: boolean;
  surrender?: boolean;
  skillName?: string;
}

export interface ParsedCombatAction {
  vector: EffectVector;
  label: string;
  reaction?: ReactionType;
  matched: true;
}

export const PART_LABELS: Record<PartId, string> = {
  head: "頭", torso: "軀幹", arm_L: "左手", arm_R: "右手（持械）",
  leg_L: "左腳", leg_R: "右腳", dantian: "丹田", meridian: "主經脈",
  artifact: "法寶", mount: "坐騎",
};

export interface PartDef {
  hpFrac: number;        // 部位 HP 上限 = 總氣血上限 × 此比例
  armor: number;         // 部位護甲：部位傷害減免比例
  hitDifficulty: number; // 命中率扣減
  totalMult: number;     // 打呢個部位時計入總氣血嘅傷害倍率
}
export const PART_DEFS: Record<PartId, PartDef> = {
  head:     { hpFrac: 0.5,  armor: 0.15, hitDifficulty: 0.35, totalMult: 1.15 },
  torso:    { hpFrac: 1.0,  armor: 0.2,  hitDifficulty: 0,    totalMult: 1 },
  arm_L:    { hpFrac: 0.4,  armor: 0.08, hitDifficulty: 0.2,  totalMult: 0.65 },
  arm_R:    { hpFrac: 0.4,  armor: 0.08, hitDifficulty: 0.2,  totalMult: 0.65 },
  leg_L:    { hpFrac: 0.45, armor: 0.08, hitDifficulty: 0.15, totalMult: 0.7 },
  leg_R:    { hpFrac: 0.45, armor: 0.08, hitDifficulty: 0.15, totalMult: 0.7 },
  dantian:  { hpFrac: 0.35, armor: 0.25, hitDifficulty: 0.45, totalMult: 0.8 },
  meridian: { hpFrac: 0.3,  armor: 0.18, hitDifficulty: 0.5,  totalMult: 0.75 },
  artifact: { hpFrac: 0.6,  armor: 0.35, hitDifficulty: 0.3,  totalMult: 0.35 },
  mount:    { hpFrac: 0.7,  armor: 0.12, hitDifficulty: 0.1,  totalMult: 0.45 },
};

export type PartStage = "healthy" | "damaged" | "crippled" | "severed";
export function partStage(hp: number, max: number): PartStage {
  if (hp <= 0) return "severed";
  const f = max > 0 ? hp / max : 1;
  if (f < 0.2) return "crippled";
  if (f < 0.5) return "damaged";
  return "healthy";
}
export const PART_STAGE_LABELS: Record<PartStage, string> = {
  healthy: "完好", damaged: "受損", crippled: "重創", severed: "殘廢",
};

export interface PartState {
  hp: number; max: number;
  knowledge: number; // 0 未探明 1 疑似弱點 2 已確認 3 已摸透
  oldWound?: boolean;
  guardTurns?: number;
  hits?: number;
}
export type PartsMap = Partial<Record<PartId, PartState>>;

export function initialParts(
  maxHp: number,
  opts: { hasArtifact?: boolean; hasMount?: boolean; oldWoundPart?: PartId; knownParts?: PartId[] } = {},
): PartsMap {
  const ids: PartId[] = ["head", "torso", "arm_L", "arm_R", "leg_L", "leg_R", "dantian", "meridian"];
  if (opts.hasArtifact) ids.push("artifact");
  if (opts.hasMount) ids.push("mount");
  const out: PartsMap = {};
  for (const id of ids) {
    let max = Math.max(10, Math.round(maxHp * PART_DEFS[id].hpFrac));
    let hp = max;
    const oldWound = opts.oldWoundPart === id;
    if (oldWound) { max = Math.round(max * 0.7); hp = Math.round(max * 0.6); }
    out[id] = {
      hp, max, oldWound: oldWound || undefined,
      knowledge: id === "torso" ? 2 : (opts.knownParts?.includes(id) ? 2 : 0),
      guardTurns: 0, hits: 0,
    };
  }
  return out;
}

export interface PartEffects {
  initiativeMult: number; dodgeMod: number; pursueOk: boolean;
  weaponMult: number; castMult: number; chargeMult: number;
  accuracyMod: number; poiseMaxMult: number; trumpSealed: boolean;
  fallChance: number; loseActionChance: number; selfTickFrac: number;
}
// 部位階梯削弱：受損（<50%）→ 重創（<20%）→ 殘廢（0），唔一刀斷即贏。
export function partEffects(parts: PartsMap): PartEffects {
  const stage = (id: PartId) => {
    const p = parts[id];
    return p ? partStage(p.hp, p.max) : "healthy";
  };
  const legStages = [stage("leg_L"), stage("leg_R")];
  const worstLeg = legStages.includes("severed") ? "severed"
    : legStages.includes("crippled") ? "crippled"
    : legStages.includes("damaged") ? "damaged" : "healthy";
  const armR = stage("arm_R"); const armL = stage("arm_L");
  const head = stage("head"); const dantian = stage("dantian");
  const meridian = stage("meridian"); const torso = stage("torso");
  const artifact = stage("artifact"); const mount = stage("mount");
  const legInit = { healthy: 1, damaged: 0.9, crippled: 0.7, severed: 0.5 }[worstLeg];
  const mountInit = mount === "crippled" || mount === "severed" ? 0.6 : mount === "damaged" ? 0.85 : 1;
  return {
    initiativeMult: legInit * mountInit,
    dodgeMod: { healthy: 0, damaged: 0.03, crippled: 0.08, severed: 0.12 }[worstLeg],
    pursueOk: worstLeg !== "crippled" && worstLeg !== "severed",
    weaponMult: (armR === "severed" ? 0.45 : armR === "crippled" ? 0.6 : armR === "damaged" ? 0.85 : 1)
      * (armL === "crippled" || armL === "severed" ? 0.9 : 1)
      * (artifact === "crippled" || artifact === "severed" ? 0.8 : artifact === "damaged" ? 0.92 : 1),
    castMult: (dantian === "severed" ? 0.4 : dantian === "crippled" ? 0.6 : dantian === "damaged" ? 0.85 : 1)
      * (meridian === "crippled" || meridian === "severed" ? 0.55 : meridian === "damaged" ? 0.88 : 1),
    chargeMult: dantian === "crippled" || dantian === "severed" ? 0.5 : dantian === "damaged" ? 0.8 : 1,
    accuracyMod: head === "severed" ? -0.18 : head === "crippled" ? -0.12 : head === "damaged" ? -0.06 : 0,
    poiseMaxMult: torso === "crippled" || torso === "severed" ? 0.7 : 1,
    trumpSealed: dantian === "crippled" || dantian === "severed"
      || artifact === "crippled" || artifact === "severed",
    fallChance: worstLeg === "severed" ? 0.15 : 0,
    loseActionChance: head === "crippled" ? 0.2 : head === "severed" ? 0.35 : 0,
    selfTickFrac: meridian === "crippled" || meridian === "severed" ? 0.02 : 0,
  };
}

// 境界壓制部位傷害：低打高逐級打折（strike 本身已經壓制總傷害，
// 呢度再壓部位耐久，令越階砍腳係慢工唔係捷徑）。
export function partRealmFactor(attRealmIdx: number, defRealmIdx: number): number {
  const diff = attRealmIdx - defRealmIdx;
  if (diff >= 0) return 1 + Math.min(0.5, diff * 0.05);
  return Math.max(0.15, 1 + diff * 0.12);
}
// 同一部位連打遞減，迫輪換，防永遠砍同一隻腳。
export const partDiminishing = (streak: number) => Math.max(0.5, Math.pow(0.85, Math.max(0, streak)));

// ── 爽感數值 ────────────────────────────────────────────────────────
export const comboMult = (combo: number) => 1 + Math.min(0.4, Math.max(0, combo) * 0.08);
export const chargeMult = (charge: number) => 1 + clamp(charge, 0, 3) * 0.3;
// 越階逆勢：傷害加成封頂 +45%，受傷加成封頂 +50%（高風險高回報）
export const defianceDamageMult = (gap: number) => gap <= 0 ? 1 : 1 + Math.min(0.45, gap * 0.15);
export const defianceTakenMult = (gap: number) => gap <= 0 ? 1 : 1 + Math.min(0.5, gap * 0.25);
export const poiseMaxFor = (realmIdx: number) => 30 + realmIdx * 3;
export const gaugeMaxFor = (realmIdx: number, agi: number) =>
  Math.round(clamp(55 + realmIdx * 4 + agi * 0.6, 60, 140));
export const gaugeRegenFor = (realmIdx: number) => 18 + realmIdx;
export const REACTION_COSTS: Record<ReactionType, number> = {
  none: 0, block: 10, dodge: 20, interrupt: 30, counter: 15, brace: 25, pursue: 15,
};
export const REACTION_LABELS: Record<ReactionType, string> = {
  none: "保留", block: "格擋", dodge: "閃避", interrupt: "打斷",
  counter: "反擊", brace: "穩住", pursue: "追擊",
};

export type CombatEventCode =
  | "CROSS_REALM_HIT" | "HEAVEN_DEFIED" | "PRESSURE_NULLIFIED" | "TRUMP_REVEALED"
  | "ENEMY_TRUMP" | "COMBO_FINISHER" | "BROKEN" | "PLAYER_BROKEN" | "CROWD_ROAR"
  | "PART_DAMAGED" | "PART_CRIPPLED" | "PART_SEVERED" | "HUMILIATED" | "ENRAGED"
  | "DECEPTION_SUCCESS" | "DECEPTION_FAILED" | "TRAP_SET" | "INTERRUPTED"
  | "ENEMY_FLED" | "ENEMY_BEGGED" | "BACKUP_CALLED" | "FAME_GAINED" | "WEAKNESS_FOUND";

export const EVENT_PRIORITY: Record<CombatEventCode, number> = {
  BROKEN: 100, PART_SEVERED: 96, HEAVEN_DEFIED: 94, TRUMP_REVEALED: 90,
  ENEMY_TRUMP: 88, PART_CRIPPLED: 84, CROSS_REALM_HIT: 80, COMBO_FINISHER: 76,
  DECEPTION_SUCCESS: 72, INTERRUPTED: 70, PRESSURE_NULLIFIED: 66,
  HUMILIATED: 62, PART_DAMAGED: 58, ENRAGED: 54, TRAP_SET: 50,
  WEAKNESS_FOUND: 46, CROWD_ROAR: 42, ENEMY_BEGGED: 40, ENEMY_FLED: 38,
  BACKUP_CALLED: 36, FAME_GAINED: 34, PLAYER_BROKEN: 30, DECEPTION_FAILED: 28,
};

export function hypeGainFor(code: CombatEventCode): number {
  const table: Partial<Record<CombatEventCode, number>> = {
    CROSS_REALM_HIT: 12, HEAVEN_DEFIED: 20, TRUMP_REVEALED: 15, ENEMY_TRUMP: 10,
    COMBO_FINISHER: 15, BROKEN: 25, PART_CRIPPLED: 16, PART_SEVERED: 22,
    HUMILIATED: 12, DECEPTION_SUCCESS: 12, INTERRUPTED: 10, PART_DAMAGED: 6,
  };
  return table[code] ?? 0;
}

// 戰後揚名：越階 × 圍觀熱度 × 目擊者，封頂入守恆上限（聲望單回合 ≤15）。
export function fameForWin(opts: { upset: boolean; hype: number; spectators: number }): number {
  if (opts.spectators <= 0) return opts.upset ? 10 : 0;
  const hypeBonus = opts.hype >= 100 ? 5 : opts.hype >= 70 ? 4 : opts.hype >= 40 ? 2 : 0;
  if (opts.upset) return Math.min(15, 10 + hypeBonus);
  return opts.hype >= 70 ? 8 : opts.hype >= 40 ? 4 : 0;
}

// 模板爽句（Tier 0 保底，即時顯示，唔等 LLM；唔含 exact 數值）。
export function combatEventLine(
  code: CombatEventCode, playerName: string, enemyName: string, partLabel = "",
): string {
  const p = playerName; const e = enemyName;
  switch (code) {
    case "BROKEN": return `${e}架勢崩潰，單膝跪地，護體真氣散作漫天碎光——破防了！`;
    case "PART_SEVERED": return `${p}一擊落在${e}${partLabel}，筋骨斷裂之聲清晰可聞，${e}臉色驟變！`;
    case "PART_CRIPPLED": return `${e}${partLabel}重創，動作明顯遲滯下來，破綻畢露。`;
    case "PART_DAMAGED": return `${e}${partLabel}受創，招式之間多了一絲滯澀。`;
    case "HEAVEN_DEFIED": return `以弱撼強，逆勢三重疊加——${p}硬生生撕開了境界威壓，${e}第一次露出驚容！`;
    case "PRESSURE_NULLIFIED": return `威壓如潮水退去，${p}呼吸一暢，出手再無滯礙。`;
    case "TRUMP_REVEALED": return `${p}不再藏拙，底牌盡出，氣勢陡然拔高到令人窒息！`;
    case "ENEMY_TRUMP": return `${e}被逼到絕境，壓箱底的殺招終於亮了出來！`;
    case "CROSS_REALM_HIT": return `${p}以低境界之身硬撼${e}，竟真的傷到了對方——圍觀者倒抽一口涼氣！`;
    case "COMBO_FINISHER": return `連招如江河奔湧，${p}最後一擊重重落在${e}架勢最薄弱之處！`;
    case "DECEPTION_SUCCESS": return `虛招騙過了${e}的眼睛，真正的殺招已到眼前！`;
    case "DECEPTION_FAILED": return `${e}眼神一冷，早已看穿這點把戲。`;
    case "INTERRUPTED": return `${p}搶在殺招成形之前出手，硬生生打斷了${e}的蓄勢！`;
    case "HUMILIATED": return `這一手不為殺人，只為誅心——${e}當眾受辱，怒火沖昏了頭腦。`;
    case "ENRAGED": return `${e}怒不可遏，出手再無章法，只剩下拼命的狠勁。`;
    case "TRAP_SET": return `${p}步步後退，將${e}引向早已算好的位置——獵物入彀了。`;
    case "WEAKNESS_FOUND": return `${p}目光一凝，看穿了${e}一處不為人知的弱點。`;
    case "CROWD_ROAR": return `圍觀人群爆出一陣驚呼，這一戰的勝負已牽動所有人的心。`;
    case "ENEMY_BEGGED": return `${e}丟下兵器，跪地求饒——殺與放，只在${p}一念之間。`;
    case "ENEMY_FLED": return `${e}再無戰意，轉身遁走，背影狼狽。`;
    case "BACKUP_CALLED": return `${e}仰天長嘯，遠處傳來回應——援軍將至！`;
    case "FAME_GAINED": return `這一戰的傳聞，將會在坊間流傳很久。`;
    case "PLAYER_BROKEN": return `${p}架勢被打散，胸口氣血翻湧，一時難以回氣。`;
    default: return "";
  }
}

// ── 規則詞典：自由輸入 → EffectVector ──────────────────────────────
function detectPart(text: string): PartId | null {
  if (/丹田|氣海/.test(text)) return "dantian";
  if (/經脈|脈門|穴道|穴位/.test(text)) return "meridian";
  if (/左腳|左腿/.test(text)) return "leg_L";
  if (/右腳|右腿/.test(text)) return "leg_R";
  if (/左手|左臂/.test(text)) return "arm_L";
  if (/右手|右臂|持械手|握劍.*手|拿劍.*手/.test(text)) return "arm_R";
  if (/法寶|兵器|武器|飛劍|寶劍/.test(text) && /打|砍|斬|擊|碎|封|奪|毀/.test(text)) return "artifact";
  if (/坐騎|馬匹|騎獸|戰馬/.test(text)) return "mount";
  if (/頭|腦袋|眼睛|雙眼|喉嚨|咽喉|臉|面門|頭髮/.test(text)) return "head";
  if (/腳|腿|下盤|膝蓋|腳踝/.test(text)) return "leg_L";
  if (/手臂|手腕|胳膊/.test(text)) return "arm_R";
  if (/胸口|胸膛|軀幹|腹部|肚子|心口/.test(text)) return "torso";
  return null;
}

function verbMods(text: string): { power: number; accuracyMod: number; poise: number; partMult: number } {
  if (/刺|戳|點穴|扎/.test(text)) return { power: 0.85, accuracyMod: 0.08, poise: 5, partMult: 1.2 };
  if (/砸|劈|重擊|猛擊|拍碎/.test(text)) return { power: 1.15, accuracyMod: -0.05, poise: 16, partMult: 0.7 };
  if (/掃|橫掃|旋風/.test(text)) return { power: 0.8, accuracyMod: 0.02, poise: 10, partMult: 0.8 };
  if (/踢|踹/.test(text)) return { power: 0.9, accuracyMod: 0, poise: 9, partMult: 0.9 };
  return { power: 1, accuracyMod: 0, poise: 8, partMult: 1 };
}

function detectReaction(text: string): ReactionType | undefined {
  if (/打斷(佢|他|對方)?.{0,4}(蓄勢|大招|施法|殺招)/.test(text)) return "interrupt";
  if (/穩住|硬食|硬撐|不退半步/.test(text) && /蓄勢|蓄力/.test(text)) return "brace";
  if (/追擊|乘勝|追加一擊/.test(text)) return "pursue";
  if (/反擊|後發制人/.test(text)) return "counter";
  if (/(佢|他|對方).{0,4}(攻|打)嚟就(閃|避)|準備閃避|留住閃避/.test(text)) return "dodge";
  if (/(佢|他|對方).{0,4}(攻|打)嚟就(擋|格)|準備格擋/.test(text)) return "block";
  return undefined;
}

const baseVector = (over: Partial<EffectVector>): EffectVector => ({
  actionType: "strike", power: 1, accuracyMod: 0, poiseDamage: 8, lingliCost: 0,
  range: "melee", deception: false, risk: 0, targetPart: "torso", partDamageMult: 1,
  ...over,
});

// 規則命中回傳 Parsed；miss 回傳 null（caller 先至考慮 LLM Interpreter，
// 800ms timeout，失敗跌返通用自創招，永遠唔卡回合）。
export function parseCombatAction(
  text: string,
  opts: { skillNames?: string[] } = {},
): ParsedCombatAction | null {
  const t = text.trim();
  if (!t) return null;
  const part = detectPart(t) ?? "torso";
  const vm = verbMods(t);
  const reaction = detectReaction(t);
  const mk = (vector: EffectVector, label: string): ParsedCombatAction =>
    ({ vector, label, reaction, matched: true });

  // 詐降偷襲必須排喺真投降之前
  if (/假裝投降|詐降|佯裝認輸|假意求饒|裝作投降/.test(t)) {
    return mk(baseVector({
      actionType: "deceive", power: 1.6, accuracyMod: 0.15, poiseDamage: 18,
      lingliCost: 8, deception: true, risk: 0.2, targetPart: part, partDamageMult: 1.1,
    }), "詐降偷襲");
  }
  if (/投降|認輸|求饒|饒命/.test(t) && !/偷襲|暗算|勸|招降/.test(t)) {
    return mk(baseVector({ actionType: "social", power: 0, surrender: true }), "投降求饒");
  }
  if (/放(佢|他|對方)走|饒(佢|他)一命|放生|不殺/.test(t)) {
    return mk(baseVector({ actionType: "social", power: 0 }), "放對方一條生路");
  }
  if (/搜身|搜刮|搶走.*靈石|奪.*靈石袋/.test(t)) {
    return mk(baseVector({ actionType: "social", power: 0.4, targetPart: "torso" }), "搜身奪財");
  }
  if (/勸降|招降|勸(佢|他)投降|談判|講和|停手.*談/.test(t)) {
    return mk(baseVector({ actionType: "social", power: 0 }), "勸降談判");
  }
  if (/逃跑|逃走|走佬|撤退|遁走|甩開|跑路|向[東南西北]方?去|去新區域|離開戰場/.test(t) && !/追擊|唔俾佢走|不讓他走/.test(t)) {
    return mk(baseVector({ actionType: "movement", power: 0, flee: true }), "逃跑");
  }
  if (/觀察弱點|睇破綻|看破綻|觀察(佢|他|對方)|試探|探查弱點|尋找弱點|找弱點/.test(t)) {
    return mk(baseVector({ actionType: "observe", power: 0, poiseDamage: 0, targetPart: part }), "觀察弱點");
  }
  // 丹藥/毒藥（身上有冇由引擎裁決，冇就降級）
  if (/毒藥|下毒|撒毒|淬毒|毒針|毒粉/.test(t)) {
    return mk(baseVector({
      actionType: "item", power: 0.5, accuracyMod: 0.1, poiseDamage: 4,
      element: "poison", targetPart: part,
    }), "用毒");
  }
  if (/(食|服|吞|嗑|用).{0,4}丹|丹藥|療傷/.test(t)) {
    return mk(baseVector({ actionType: "item", power: 0, poiseDamage: 0 }), "服用丹藥");
  }
  // 底牌
  if (/底牌|絕招|殺手鐧|壓箱底|全力一擊|拼命一擊|燃燒壽元|燃壽/.test(t)) {
    return mk(baseVector({
      actionType: "strike", power: 1.9, accuracyMod: -0.02, poiseDamage: 22,
      lingliCost: 25, risk: 0.15, targetPart: part, trump: true, partDamageMult: 1.1,
    }), "揭底牌全力一擊");
  }
  // 引敵入陣/借地形
  if (/引.{0,6}入陣|誘敵|引(佢|他).{0,6}(陣|崖|陷阱|河|水|火)|佈陣|布陣|設陷阱|陷阱/.test(t)) {
    return mk(baseVector({
      actionType: "terrain", power: 0.7, accuracyMod: 0.05, poiseDamage: 10,
      lingliCost: 12, terrainDep: /陣/.test(t) ? "array" : /崖/.test(t) ? "cliff" : /水|河/.test(t) ? "water" : "forest",
      targetPart: part,
    }), "引敵入彀");
  }
  if (/推.{0,4}落崖|推下崖|踢落水|借地形|利用地形|崖邊|推落河/.test(t)) {
    return mk(baseVector({
      actionType: "terrain", power: 1.3, accuracyMod: -0.05, poiseDamage: 18,
      terrainDep: /水|河/.test(t) ? "water" : "cliff", targetPart: part === "torso" ? "leg_L" : part,
    }), "借地形制敵");
  }
  // 蓄勢/防守
  if (/蓄勢|蓄力|凝神聚氣|聚氣|準備大招|運功蓄/.test(t)) {
    return mk(baseVector({ actionType: "setup", power: 0, poiseDamage: 0, lingliCost: 0 }), "蓄勢");
  }
  if (/防禦|格擋|護體|守住|防守|回氣/.test(t) && !/攻擊|斬|砍|刺/.test(t)) {
    return mk(baseVector({ actionType: "defend", power: 0, poiseDamage: 0 }), "防禦回氣");
  }
  // 心理戰/羞辱
  if (/燒.{0,4}頭髮|剃頭|掌摑|打臉|吐口水|羞辱|戲弄|扯.*褲|燒.*衣服|燒.*衣袍/.test(t)) {
    return mk(baseVector({
      actionType: "mental", power: 0.55, accuracyMod: 0.12, poiseDamage: 6,
      element: /燒/.test(t) ? "fire" : undefined, humiliate: true, targetPart: "head",
    }), "當眾羞辱");
  }
  if (/嘲諷|激將|挑釁|罵|威壓|恐嚇|嚇退|言語攻擊|攻心/.test(t)) {
    return mk(baseVector({ actionType: "mental", power: 0.3, accuracyMod: 0.1, poiseDamage: 5 }), "心理戰");
  }
  // 詐術
  if (/偷襲|暗算|佯攻|聲東擊西|示弱|裝弱|誘騙|騙(佢|他)|背後襲|繞後偷/.test(t)) {
    return mk(baseVector({
      actionType: "deceive", power: 1.45, accuracyMod: 0.12, poiseDamage: 14,
      lingliCost: 6, deception: true, risk: 0.15, targetPart: part, partDamageMult: vm.partMult,
    }), "詐術偷襲");
  }
  // 神通名（引擎查冷卻/靈力）
  const skill = (opts.skillNames ?? []).find((n) => n && t.includes(n));
  if (skill) {
    return mk(baseVector({
      actionType: "strike", power: 1, poiseDamage: 14, targetPart: part, skillName: skill,
    }), `施展【${skill}】`);
  }
  // 法寶
  if (/催動|祭出|法寶|神器|仙器/.test(t)) {
    return mk(baseVector({
      actionType: "artifact", power: 1.35, accuracyMod: 0.02, poiseDamage: 14,
      lingliCost: 15, risk: 0.1, targetPart: part,
    }), "催動法寶");
  }
  // 走位
  if (/走位|拉開距離|繞到背後|繞到.{0,2}身後|繞後|逼近|跳開|閃身|側身|游走/.test(t) && !/斬|砍|刺|攻擊/.test(t)) {
    return mk(baseVector({ actionType: "movement", power: 0.4, accuracyMod: 0.05, poiseDamage: 4, targetPart: part }), "走位周旋");
  }
  // 元素自創招
  const element = /燒|火|炎|焰/.test(t) ? "fire" as const
    : /冰|凍|寒/.test(t) ? "ice" as const
    : /雷|電|閃電/.test(t) ? "lightning" as const
    : /水浪|水箭|潑水|水柱/.test(t) ? "water" as const
    : /揚沙|沙塵|泥|土牆|石頭砸|擲石/.test(t) ? "earth" as const
    : /風刃|狂風|罡風/.test(t) ? "wind" as const : undefined;
  if (element) {
    return mk(baseVector({
      actionType: "improvise", power: element === "earth" ? 0.75 : 1.1,
      accuracyMod: element === "earth" ? 0.12 : 0.02,
      poiseDamage: element === "earth" ? 6 : 10, lingliCost: 10,
      element, targetPart: part, humiliate: element === "earth" || undefined,
    }), `自創招（${{ fire: "火", ice: "冰", lightning: "雷", water: "水", earth: "土", wind: "風" }[element]}）`);
  }
  if (/綁|纏住|絆倒|絆|網住|困住|抱住.*腳|扯住/.test(t)) {
    return mk(baseVector({
      actionType: "improvise", power: 0.65, accuracyMod: 0.05, poiseDamage: 12,
      targetPart: part === "torso" ? "leg_L" : part,
    }), "纏絆制敵");
  }
  // 通用攻擊動詞（含部位）
  if (/攻擊|出手|攻向|斬|砍|刺|劈|打|拳|掌|踢|踹|追擊|殺|擊|揮劍|出劍|猛攻|連擊/.test(t)) {
    const heavy = /重擊|全力|猛/.test(t);
    return mk(baseVector({
      actionType: "strike",
      power: vm.power * (heavy ? 1.25 : 1),
      accuracyMod: vm.accuracyMod, poiseDamage: vm.poise + (heavy ? 8 : 0),
      targetPart: part, partDamageMult: vm.partMult,
    }), part === "torso" ? "攻擊" : `攻擊${PART_LABELS[part]}`);
  }
  return null;
}

// LLM Interpreter 出嘅 vector 一律 clamp 入白名單範圍；超界即 overreach，
// 引擎事實會講明勉強施展。LLM 唔准出 damage/hit/win——schema 喺 actions 層 strict 擋。
export function clampEffectVector(
  raw: Partial<EffectVector>, availableLingli: number,
): { vector: EffectVector; overreach: boolean } {
  const actionTypes: CombatActionType[] = [
    "strike", "artifact", "movement", "terrain", "mental", "deceive",
    "setup", "defend", "social", "improvise", "item", "observe",
  ];
  const parts: PartId[] = ["head", "torso", "arm_L", "arm_R", "leg_L", "leg_R", "dantian", "meridian", "artifact", "mount"];
  const elements = ["fire", "ice", "lightning", "water", "earth", "wind", "poison"] as const;
  const terrains = ["array", "cliff", "water", "fire", "forest"] as const;
  let overreach = false;
  const num = (v: unknown, lo: number, hi: number, fallback: number) => {
    if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
    const c = clamp(v, lo, hi);
    if (c !== v) overreach = true;
    return c;
  };
  const vector: EffectVector = {
    actionType: actionTypes.includes(raw.actionType as CombatActionType)
      ? raw.actionType as CombatActionType : "improvise",
    power: num(raw.power, 0.5, 2.5, 0.9),
    accuracyMod: num(raw.accuracyMod, -0.3, 0.3, 0),
    poiseDamage: num(raw.poiseDamage, 0, 30, 6),
    lingliCost: num(raw.lingliCost, 0, Math.min(50, Math.max(0, availableLingli)), 0),
    range: raw.range === "ranged" || raw.range === "aoe" ? raw.range : "melee",
    element: elements.includes(raw.element as typeof elements[number]) ? raw.element : undefined,
    deception: raw.deception === true,
    terrainDep: terrains.includes(raw.terrainDep as typeof terrains[number]) ? raw.terrainDep : undefined,
    risk: num(raw.risk, 0, 1, 0.1),
    targetPart: parts.includes(raw.targetPart as PartId) ? raw.targetPart as PartId : "torso",
    partDamageMult: num(raw.partDamageMult, 0.3, 1.5, 1),
    humiliate: raw.humiliate === true || undefined,
    trump: raw.trump === true || undefined,
    flee: raw.flee === true || undefined,
    surrender: raw.surrender === true || undefined,
  };
  if (vector.actionType !== raw.actionType && raw.actionType !== undefined) overreach = true;
  return { vector, overreach };
}

export const genericImprovise = (): EffectVector => baseVector({
  actionType: "improvise", power: 0.9, accuracyMod: 0, poiseDamage: 6, risk: 0.1,
});

// ── 敵人 AI：性格驅動權重 ──────────────────────────────────────────
export const PERSONALITY_LABELS: Record<EnemyPersonality, string> = {
  arrogant: "狂妄", cautious: "謹慎", cunning: "陰險", berserk: "瘋狂",
};

export type EnemyDecisionKind =
  | "attack" | "trump" | "charge" | "guard" | "flee" | "beg" | "backup"
  | "pill" | "feint" | "interrupt" | "showoff";

export interface EnemyAiInput {
  personality: EnemyPersonality;
  hpFrac: number; round: number;
  playerCombo: number; playerCharge: number; defiance: number;
  hype: number; morale: number;
  trumpUsed: boolean; trumpSealed: boolean; backupUsed: boolean;
  pillAvailable: boolean; canFlee: boolean; canBeg: boolean;
  worstPartFrac: number; // 最傷部位剩餘比例
  telegraphing: boolean; // 上回合蓄勢，今回合放殺招
}

export function enemyWeights(inp: EnemyAiInput): Record<EnemyDecisionKind, number> {
  const w: Record<EnemyDecisionKind, number> = {
    attack: 50, trump: 0, charge: 6, guard: 6, flee: 0, beg: 0,
    backup: 0, pill: 0, feint: 4, interrupt: 4, showoff: 0,
  };
  switch (inp.personality) {
    case "arrogant":
      w.attack += 25; w.guard = 1; w.showoff = inp.hype >= 40 ? 22 : 8;
      w.charge = 10; w.feint = 1;
      if (inp.hpFrac < 0.5 && !inp.backupUsed) w.backup = 14; // 愛面子搖人
      break;
    case "cautious":
      w.guard = 16; w.charge = 12; w.attack = 40;
      if (inp.hpFrac < 0.35 && inp.canFlee) w.flee = 30;
      if (inp.hpFrac < 0.25 && inp.canBeg) w.beg = 12;
      break;
    case "cunning":
      w.feint = 24; w.interrupt = 16; w.guard = 10;
      if (inp.hpFrac < 0.4 && !inp.backupUsed) w.backup = 10;
      if (inp.hpFrac < 0.2 && inp.canBeg) w.beg = 16; // 可能假投降
      break;
    case "berserk":
      w.attack += 40; w.guard = 0; w.charge = 2; w.feint = 0;
      if (inp.hpFrac < 0.2) w.attack += 30; // 狂暴唔逃唔饒
      break;
  }
  if (inp.playerCombo >= 2) w.interrupt *= 2.5; // 打斷連招
  if (inp.playerCharge >= 2) w.interrupt *= 2; // 打斷蓄勢
  if (inp.defiance >= 2) w.attack += 12; // 威壓壓制逆勢者
  if (inp.worstPartFrac < 0.5) {
    // 保護弱點：謹慎守、陰險反制、狂妄無視、瘋狂更狂
    if (inp.personality === "cautious") w.guard += 30;
    else if (inp.personality === "cunning") w.interrupt += 14;
    else if (inp.personality === "berserk") w.attack += 15;
  }
  if (inp.morale <= 30) {
    if (inp.canFlee && inp.personality !== "berserk") w.flee += 18;
    if (inp.canBeg && inp.personality !== "berserk") w.beg += 10;
  }
  if (inp.hpFrac < 0.3 && inp.pillAvailable) w.pill = inp.personality === "cautious" ? 34 : 18;
  if (!inp.trumpUsed && !inp.trumpSealed) {
    if (inp.telegraphing) w.trump = 1000; // 蓄勢完成必放
    else if (inp.hpFrac < 0.45) w.trump = 40;
    else if (inp.defiance >= 3) w.trump = 30;
    else if (inp.personality === "arrogant" && inp.round === 1) w.charge = 26; // 開場蓄大招
    else if (inp.personality === "cautious" && inp.defiance >= 1) w.trump = 16;
  }
  if (inp.telegraphing && (inp.trumpUsed || inp.trumpSealed)) w.attack = 1000;
  return w;
}

export function decideEnemy(inp: EnemyAiInput, rand: () => number): EnemyDecisionKind {
  const w = enemyWeights(inp);
  const entries = Object.entries(w) as [EnemyDecisionKind, number][];
  const total = entries.reduce((a, [, v]) => a + Math.max(0, v), 0);
  let roll = rand() * total;
  for (const [kind, v] of entries) {
    roll -= Math.max(0, v);
    if (roll <= 0) return kind;
  }
  return "attack";
}

// 敵人打玩家邊個部位：性格決定
export function enemyTargetPart(personality: EnemyPersonality, rand: () => number): PartId {
  const r = rand();
  switch (personality) {
    case "cunning": return r < 0.35 ? "leg_L" : r < 0.6 ? "arm_R" : r < 0.75 ? "dantian" : "torso";
    case "berserk": return r < 0.3 ? "head" : "torso";
    case "arrogant": return r < 0.25 ? "head" : "torso";
    case "cautious": return r < 0.3 ? "arm_R" : r < 0.45 ? "leg_R" : "torso";
  }
}
