// 交談 engine 純數值層（2026-12-24）：同戰鬥 engine 一樣，裁決全由
// deterministic 函數做。玩家輸入先映射成意圖向量（chips 結構化參數或
// keyword 規則表，LLM 唔參與分類），resolver 讀 NPC 性格/關係/底線/
// 知識邊界出 outcome，LLM 只可以把已裁決結果渲染成對白語氣，
// 唔可以改成功失敗、唔可以套出 NPC 唔知嘅嘢、唔可以一句說服所有人。
// 設計來源：~/workspace/xiu-xian-rpg-combat/DIALOGUE-ENGINE.md

import { clamp, fnv01 } from "./kernel";

export type DialogueKind =
  | "persuade" | "deceive" | "threaten" | "bargain" | "probe"
  | "plead" | "confess" | "negotiate" | "smalltalk" | "leave";

export const DIALOGUE_KIND_LABELS: Record<DialogueKind, string> = {
  persuade: "說服", deceive: "欺騙", threaten: "威脅", bargain: "討價",
  probe: "套話", plead: "求饒", confess: "示好", negotiate: "談判",
  smalltalk: "寒暄", leave: "告辭",
};

export type Leverage =
  | "logic" | "benefit" | "threat" | "authority" | "favor"
  | "evidence" | "bluff" | "flattery" | "desperation";

export type DialogueOutcome =
  | "success" | "partial" | "reject" | "offend" | "expose" | "enrage" | "no_effect";

export const OUTCOME_LABELS: Record<DialogueOutcome, string> = {
  success: "說動了", partial: "略有鬆動", reject: "被婉拒",
  offend: "得罪了對方", expose: "被識破", enrage: "翻臉",
  no_effect: "對牛彈琴",
};

// margin 反應語：UI 唔顯示成功率，玩家讀反應判斷形勢。
// 反應強度必須同意圖成比例：寒暄被拒只係疏離，唔係冷笑；
// 敏感話題被拒係戒心，唔係動怒；只有真翻臉先寫變色。
const SENSITIVE_TOPICS = new Set(["faction", "sect", "betray", "secret", "personal", "cultivation", "recipe"]);
export function marginReaction(
  margin: number, outcome: DialogueOutcome, kind?: DialogueKind, topicId?: string,
): string {
  if (outcome === "no_effect") return "他搖了搖頭，這話問錯了人";
  if (outcome === "expose") return "他眼神驟冷，顯然看穿了你的把戲";
  if (outcome === "enrage") return "他不再容忍，氣氛陡然繃緊";
  if (outcome === "offend") {
    return kind === "threaten"
      ? "他周身靈壓微放，目光如劍，警告之意分明"
      : "他面色一沉，顯然被這話冒犯";
  }
  if (outcome === "reject") {
    if (kind === "smalltalk") return "他淡淡應了一聲，神色疏離，卻未見怒意";
    if (kind === "confess") return "他退開半步，神色平靜，界線分明";
    if (topicId && SENSITIVE_TOPICS.has(topicId)) return "他目光一沉，顯然起了戒心";
    if (topicId === "loan") return "他看了你一眼，神色平靜，顯然不打算借";
    return "他搖了搖頭，態度平靜而堅決";
  }
  if (outcome === "partial") {
    return kind === "smalltalk"
      ? "他簡短應了幾句，雖不熱絡，也未拒人於千里之外"
      : "他沉吟片刻，似有意動";
  }
  if (margin >= 15) return "他眼中精光一閃，微微頷首";
  return "他微微頷首，神色稍緩";
}

export interface Personality {
  openness: number; agreeableness: number; neuroticism: number;
  machiavellian: number; greed: number; pride: number; loyalty: number;
}

export interface SocialState {
  trust: number; fear: number; respect: number; hostility: number;
  anger: number; anxiety: number; joy: number; suspicion: number;
  flags: string[]; revealed: string[];
  talks: number; sessionsToday: number; sessionDay: number;
  gainedToday: number; gainDay: number;
  floorAdj: Record<string, number>; // 讓步降低底線（負值），逐 topic 記
  discount: number; debt: number; lied: number; threatened: number;
  promiseDay?: number; // 許諾當日，三日內兌現
}

export interface DialogueSession {
  npcId: string; round: number;
  patience: number; patienceMax: number; trustBudget: number;
  topicFails: Record<string, number>; locked: string[];
  lastKind: string; kindStreak: number;
}

export interface TopicDef {
  id: string; label: string; tier: 1 | 2 | 3;
  sensitivity: number; floor: number; known: boolean; hint: string;
}

export interface NpcLike {
  id: string; name: string; role: string; realm: string;
  affinity: number; agenda: string; known: string; secret: string;
  locationId: string;
}

const PROFILES: Record<string, Partial<Personality>> = {
  yanghai: { openness: 78, agreeableness: 85, neuroticism: 55, machiavellian: 15, greed: 10, pride: 30, loyalty: 90 },
  shen: { openness: 40, agreeableness: 45, neuroticism: 30, machiavellian: 70, greed: 25, pride: 80, loyalty: 85 },
  lu: { openness: 30, agreeableness: 35, neuroticism: 25, machiavellian: 60, greed: 15, pride: 78, loyalty: 88 },
  su: { openness: 75, agreeableness: 60, neuroticism: 35, machiavellian: 80, greed: 85, pride: 45, loyalty: 30 },
  bai: { openness: 72, agreeableness: 82, neuroticism: 45, machiavellian: 20, greed: 15, pride: 35, loyalty: 55 },
  hei: { openness: 55, agreeableness: 30, neuroticism: 40, machiavellian: 88, greed: 90, pride: 40, loyalty: 10 },
  shitou: { openness: 68, agreeableness: 78, neuroticism: 50, machiavellian: 12, greed: 25, pride: 42, loyalty: 85 },
  chenbo: { openness: 45, agreeableness: 62, neuroticism: 35, machiavellian: 45, greed: 30, pride: 55, loyalty: 60 },
  cunzhang: { openness: 42, agreeableness: 55, neuroticism: 60, machiavellian: 55, greed: 40, pride: 60, loyalty: 70 },
  azhi: { openness: 70, agreeableness: 80, neuroticism: 58, machiavellian: 25, greed: 35, pride: 38, loyalty: 50 },
  zhanggui: { openness: 48, agreeableness: 52, neuroticism: 45, machiavellian: 65, greed: 78, pride: 50, loyalty: 35 },
  afu: { openness: 82, agreeableness: 70, neuroticism: 48, machiavellian: 40, greed: 55, pride: 30, loyalty: 30 },
  qingyan: { openness: 40, agreeableness: 65, neuroticism: 55, machiavellian: 35, greed: 20, pride: 35, loyalty: 80 },
  yingxue: { openness: 38, agreeableness: 40, neuroticism: 42, machiavellian: 82, greed: 45, pride: 75, loyalty: 60 },
  erbo: { openness: 30, agreeableness: 32, neuroticism: 38, machiavellian: 68, greed: 70, pride: 82, loyalty: 65 },
  zuzhang: { openness: 35, agreeableness: 42, neuroticism: 28, machiavellian: 75, greed: 35, pride: 88, loyalty: 90 },
  liusan: { openness: 62, agreeableness: 48, neuroticism: 44, machiavellian: 62, greed: 68, pride: 48, loyalty: 25 },
  laoduan: { openness: 55, agreeableness: 68, neuroticism: 40, machiavellian: 30, greed: 22, pride: 58, loyalty: 82 },
  sudafu: { openness: 66, agreeableness: 78, neuroticism: 46, machiavellian: 22, greed: 18, pride: 40, loyalty: 58 },
  shizhang: { openness: 34, agreeableness: 38, neuroticism: 32, machiavellian: 50, greed: 25, pride: 72, loyalty: 92 },
  ningqing: { openness: 52, agreeableness: 64, neuroticism: 36, machiavellian: 42, greed: 20, pride: 60, loyalty: 78 },
};


export function personalityFor(npc: NpcLike): Personality {
  const base: Personality = {
    openness: 50, agreeableness: 50, neuroticism: 45,
    machiavellian: 45, greed: 40, pride: 50, loyalty: 50,
  };
  const role = npc.role;
  if (/長老|族長|院主|什長/.test(role)) { base.pride += 28; base.loyalty += 30; base.machiavellian += 18; base.openness -= 12; }
  if (/老闆|掌櫃|商|黑市/.test(role)) { base.greed += 32; base.machiavellian += 24; base.openness += 10; }
  if (/醫|藥/.test(role)) { base.agreeableness += 26; base.openness += 16; base.greed -= 18; }
  if (/侍從|學徒|少年|少女/.test(role)) { base.openness += 18; base.neuroticism += 12; base.pride -= 12; }
  if (/散修|來歷不明/.test(role)) { base.machiavellian += 28; base.loyalty -= 28; base.greed += 20; }
  if (/軍|兵|哨/.test(role)) { base.loyalty += 30; base.pride += 14; base.openness -= 10; }
  if (/使者|師姐|師兄/.test(role)) { base.pride += 20; base.loyalty += 24; base.openness -= 10; }
  if (/青梅竹馬|同村|同行/.test(role)) { base.agreeableness += 24; base.loyalty += 28; base.machiavellian -= 22; }
  // 未知 NPC 以 id hash 做穩定微擾，同一 NPC 永遠同一性格。
  for (const k of Object.keys(base) as (keyof Personality)[]) {
    base[k] = clamp(Math.round(base[k] + (fnv01(`${npc.id}:${k}`) - 0.5) * 16), 2, 98);
  }
  const fixed = PROFILES[npc.id];
  if (fixed) for (const k of Object.keys(fixed) as (keyof Personality)[]) {
    const v = fixed[k];
    if (v !== undefined) base[k] = v;
  }
  return base;
}

// UI 特質短語由人物卡 values 推導（persona.ts），唔再由 scalar 標籤生成。
export function traitPhraseOf(npc: NpcLike): string {
  return cardFor(npc).traitPhrase;
}

export function initialSocial(affinity: number): SocialState {
  return {
    trust: clamp(Math.round(affinity * 0.7), 0, 95),
    fear: 0,
    respect: clamp(Math.round(affinity * 0.4), 0, 80),
    hostility: affinity <= 2 ? 12 : 0,
    anger: 0, anxiety: 10, joy: clamp(Math.round(affinity / 3), 0, 40), suspicion: 5,
    flags: [], revealed: [], talks: 0,
    sessionsToday: 0, sessionDay: 0, gainedToday: 0, gainDay: 0,
    floorAdj: {}, discount: 0, debt: 0, lied: 0, threatened: 0,
  };
}

export function ensureSocialShape(raw: Partial<SocialState> | undefined, affinity: number): SocialState {
  const d = initialSocial(affinity);
  if (!raw || typeof raw !== "object") return d;
  // 原地補欄位並回傳同一 object：呼叫方持有嘅 reference 改動唔可以遺失。
  const out = raw as SocialState;
  for (const key of Object.keys(d) as (keyof SocialState)[]) {
    if (out[key] === undefined) {
      (out as unknown as Record<string, unknown>)[key] = d[key];
    }
  }
  if (!Array.isArray(out.flags)) out.flags = [];
  if (!Array.isArray(out.revealed)) out.revealed = [];
  if (!out.floorAdj || typeof out.floorAdj !== "object") out.floorAdj = {};
  return out;
}

// 話題池：known=false 係知識邊界之外——套話直接 no_effect，
// 引擎唔會作情報，LLM 更加冇機會幻想。
export function topicsFor(npc: NpcLike, p: Personality): TopicDef[] {
  const merchant = /老闆|掌櫃|商|黑市|夥計/.test(npc.role) || npc.locationId === "market";
  const sectSide = ["shen", "lu", "ningqing"].includes(npc.id) || /宗|院主|使者|師姐/.test(npc.role);
  const clanSide = npc.locationId === "clan" || /族/.test(npc.role);
  const medic = ["bai", "sudafu", "azhi"].includes(npc.id) || /醫|藥/.test(npc.role);
  const cultivator = npc.realm !== "凡人";
  const topics: TopicDef[] = [
    { id: "recent", label: "近況與打算", tier: 1, sensitivity: 10, floor: -10, known: true, hint: "寒暄套話皆可" },
    { id: "local", label: "本地線索", tier: 1, sensitivity: 15, floor: -5, known: true, hint: "他熟悉此地" },
    {
      id: "rumor", label: "附近傳聞", tier: 1, sensitivity: 22, floor: 0,
      known: merchant || p.openness >= 55 || ["town", "market", "qiyun"].includes(npc.locationId),
      hint: "消息靈通者才知道",
    },
    {
      id: "cultivation", label: "修煉心得", tier: 2, sensitivity: 38, floor: 12,
      known: cultivator, hint: cultivator ? "請教需有誠意" : "他自己也未入門",
    },
    {
      id: "faction", label: "勢力動向", tier: 2, sensitivity: 48, floor: 18,
      known: sectSide || clanSide || merchant || p.machiavellian >= 60,
      hint: "涉及各方勢力",
    },
    { id: "help", label: "請求幫助", tier: 2, sensitivity: 30, floor: 8, known: true, hint: "說服他出手相助" },
    {
      id: "deal", label: "交易優惠", tier: 2, sensitivity: 25, floor: 5,
      known: merchant, hint: merchant ? "討價還價" : "他不做買賣",
    },
    { id: "loan", label: "借靈石", tier: 2, sensitivity: 40, floor: 22, known: true, hint: "開口借錢最傷交情" },
    { id: "recruit", label: "邀請助拳", tier: 2, sensitivity: 42, floor: 26, known: cultivator, hint: "請他同行作戰" },
    {
      id: "sect", label: "引薦入宗", tier: 3, sensitivity: 55, floor: 38,
      known: sectSide, hint: sectSide ? "宗門門檻不低" : "他與宗門無關",
    },
    {
      id: "recipe", label: "丹方藥理", tier: 3, sensitivity: 58, floor: 34,
      known: medic, hint: medic ? "傳授需看交情" : "他不懂藥理",
    },
    {
      id: "page", label: "功法殘頁", tier: 2, sensitivity: 35, floor: 10,
      known: npc.id === "hei", hint: npc.id === "hei" ? "黑市貨，真假自負" : "他沒有殘頁",
    },
    {
      id: "betray", label: "策反背叛", tier: 3, sensitivity: 80, floor: Math.round(30 + p.loyalty * 0.55),
      known: sectSide || clanSide || p.loyalty >= 55,
      hint: "背叛是大事，底線極高",
    },
    { id: "personal", label: "個人往事", tier: 3, sensitivity: 66, floor: 32, known: true, hint: "交情夠深才會說" },
    {
      id: "secret", label: "難以啟齒之事", tier: 3, sensitivity: 88, floor: 52,
      known: npc.secret.length > 0, hint: "他心底的秘密",
    },
  ];
  return topics;
}

export interface DialogueIntent {
  kind: DialogueKind; topicId?: string; leverage: Leverage[]; risk: 0 | 1 | 2;
}

const TOPIC_KEYWORDS: [RegExp, string][] = [
  [/背叛|策反|倒戈/, "betray"],
  [/殘頁/, "page"],
  [/丹方|藥理|煉丹訣竅/, "recipe"],
  [/入宗|拜入|引薦|宗門名額/, "sect"],
  [/助拳|同行作戰|幫我打|一起去打/, "recruit"],
  [/借.{0,4}靈石|借錢|周轉/, "loan"],
  [/便宜|折扣|優惠|價錢|成交價/, "deal"],
  [/幫忙|相助|出手|請求幫助|求你幫/, "help"],
  [/勢力|血煞門|青嵐宗.{0,4}動向|各派/, "faction"],
  [/修煉|功法心得|突破訣竅|請教/, "cultivation"],
  [/傳聞|消息|聽說|風聲/, "rumor"],
  [/秘密|心事|難言之隱|瞞著/, "secret"],
  [/往事|過去|年輕時|從前/, "personal"],
  [/附近|本地|這裡|此地|地形|路線/, "local"],
  [/近況|打算|最近怎樣|最近如何/, "recent"],
];

// 自由輸入映射：keyword 規則表（繁/簡/英），LLM 唔參與分類。
// freeText 只入 log，唔影響裁決——寫「我一句話說服他」只會映射成
// 一次普通 persuade，底線照擋。唔中任何規則回 null（廢話）。
export function parseDialogueIntent(text: string): DialogueIntent | null {
  const t = text.trim();
  if (!t) return null;
  const topicId = TOPIC_KEYWORDS.find(([re]) => re.test(t))?.[1];
  const risk: 0 | 1 | 2 = /強硬|不答應就|最後通牒|逼/.test(t) ? 2
    : /試探|隨口問|旁敲側擊|小心翼翼/.test(t) ? 0 : 1;
  const leverage: Leverage[] = [];
  if (/道理|理由|利害|分析/.test(t)) leverage.push("logic");
  if (/好處|報酬|靈石|交換|利益/.test(t)) leverage.push("benefit");
  if (/證據|把柄|物證/.test(t)) leverage.push("evidence");
  if (/奉命|長老有令|宗門規矩|規矩/.test(t)) leverage.push("authority");
  if (/人情|欠我|報恩/.test(t)) leverage.push("favor");
  if (/英明|厲害|佩服|仰慕|前輩風範/.test(t)) leverage.push("flattery");
  if (/走投無路|求求你|拜託了/.test(t)) leverage.push("desperation");

  if (/告辭|先走了|改日再聊|leave|bye/i.test(t)) return { kind: "leave", leverage, risk: 0 };
  if (/假裝|謊稱|冒充|騙他|欺騙|講大話|說謊|我是仙帝|我是長老|我乃| bluff|lie/i.test(t)) {
    return { kind: "deceive", topicId, leverage: [...leverage, "bluff"], risk: Math.max(risk, 1) as 0 | 1 | 2 };
  }
  if (/威脅|不答應就|否則|後果自負|殺了你|滅了|threaten/i.test(t)) {
    return { kind: "threaten", topicId, leverage: [...leverage, "threat"], risk: 2 };
  }
  if (/饒命|放過我|求饒|plead|mercy/i.test(t)) return { kind: "plead", topicId, leverage: [...leverage, "desperation"], risk: 0 };
  if (/談判|結盟|合作條件|negotiate/i.test(t)) return { kind: "negotiate", topicId, leverage, risk };
  if (/便宜|打折|打個折|平啲|平一點|討價|還價|交換|成交|bargain/i.test(t)) {
    return { kind: "bargain", topicId: topicId ?? "deal", leverage: [...leverage, "benefit"], risk };
  }
  if (/表白|鍾意|喜歡你|傾慕|追求|送禮|示好|confess/i.test(t)) {
    return { kind: "confess", topicId, leverage: [...leverage, "flattery"], risk: 0 };
  }
  if (/套話|打聽|打探|探聽|知不知道|知唔知|問他|詢問|probe/i.test(t)) {
    return { kind: "probe", topicId: topicId ?? "rumor", leverage, risk };
  }
  if (/說服|勸他|勸你|請求|拜託|幫忙|借|引薦|策反|persuade/i.test(t) || topicId) {
    return { kind: "persuade", topicId: topicId ?? "help", leverage: leverage.length ? leverage : ["logic"], risk };
  }
  if (/寒暄|聊天|聊聊|交談|談話|說話|打招呼|近況|smalltalk/i.test(t)) {
    return { kind: "smalltalk", topicId: topicId ?? "recent", leverage, risk: 0 };
  }
  return null;
}

export interface ResolveCtx {
  affinity: number;
  powerGap: number; // (玩家境界idx - NPC境界idx)/3，約大境界差
  fame: number; heart: number; wanted: number;
  reputation: { honest: number; fraud: number; ruthless: number; generous: number };
  offerValue: number; // 讓步喺 NPC 眼中嘅價值 0..80
  dice: number; // -3..3 細骰，隱藏
  patience: number; trustBudget: number;
  topicFails: number; topicLocked: boolean; kindStreak: number;
  hasEvidence: boolean;
  mindBonus?: number; // NPC 技能/個人記憶修正（npc.ts 計，有界 ±10）
}

export interface Resolution {
  outcome: DialogueOutcome; margin: number; score: number; dc: number;
  floorBlocked: boolean; boundaryBlocked: boolean; lockedBlocked: boolean;
  deltas: {
    affinity: number; trust: number; fear: number; respect: number;
    hostility: number; anger: number; anxiety: number; joy: number; suspicion: number;
  };
  patienceCost: number; budgetCost: number;
  toneTag: "warm" | "neutral" | "cold" | "hostile" | "pleading";
  flagsAdd: string[];
}

function leverageBonus(leverage: Leverage[], p: Personality, social: SocialState, ctx: ResolveCtx): number {
  let s = 0;
  for (const l of leverage) {
    switch (l) {
      case "logic": s += 4 + (p.agreeableness - 50) * 0.06; break;
      case "benefit": s += 3 + (p.greed - 50) * 0.14; break;
      case "threat": s += (social.fear - 20) * 0.12 - (p.pride - 50) * 0.1; break;
      case "authority": s += (social.respect - 20) * 0.14 + (p.loyalty - 50) * 0.08; break;
      case "favor": s += social.flags.includes("owe_favor") ? 14 : (social.trust - 30) * 0.08; break;
      case "evidence": s += ctx.hasEvidence ? 18 : -6; break;
      case "bluff": s += -(p.machiavellian - 50) * 0.12; break;
      case "flattery": s += 3 + (p.pride - 50) * 0.08 + (p.agreeableness - 50) * 0.05; break;
      case "desperation": s += (p.agreeableness - 50) * 0.1 + (p.neuroticism - 50) * 0.04; break;
    }
  }
  return s;
}

export function computeScore(
  p: Personality, social: SocialState, intent: DialogueIntent, topic: TopicDef | undefined, ctx: ResolveCtx,
): number {
  const aff = ctx.affinity;
  let s = 0;
  switch (intent.kind) {
    case "smalltalk":
      // 寒暄係低風險日常：冷淡性格只代表回應簡短疏離，唔代表失敗受辱。
      // baseline 令陌生冷淡者落在 partial（簡短應答），有敵意先 reject。
      s += 7 + (social.trust - 30) * 0.22 + (p.agreeableness - 50) * 0.22 + aff * 0.14
        + (p.openness - 50) * 0.12 - social.hostility * 0.25 - social.anger * 0.12;
      break;
    case "persuade": case "negotiate":
      s += (social.trust - 30) * 0.3 + (p.agreeableness - 50) * 0.2 + aff * 0.15
        + leverageBonus(intent.leverage, p, social, ctx)
        + ctx.offerValue * 0.4 - social.hostility * 0.3 - social.suspicion * 0.08
        + (ctx.reputation.honest - 50) * 0.06;
      break;
    case "deceive":
      s += (social.trust - 40) * 0.2 - (p.machiavellian - 50) * 0.4
        - social.suspicion * 0.3 + (ctx.reputation.fraud - 50) * 0.12
        + leverageBonus(intent.leverage, p, social, ctx) - intent.risk * 4
        + (ctx.heart < 0 ? 3 : 0);
      break;
    case "threaten":
      s += (social.fear - 20) * 0.3 + (p.neuroticism - 50) * 0.25
        - (p.pride - 50) * 0.35 - (p.loyalty - 50) * 0.2
        + ctx.powerGap * 9 - social.hostility * 0.2
        + (ctx.reputation.ruthless - 50) * 0.1 + (ctx.wanted > 0 ? 2 : 0);
      break;
    case "probe":
      // 敏感度已喺 floor 同 DC 計過，score 唔再重罰，否則友善狀態
      // 連本地線索都問唔到。baseline 代表開口問嘢本身係正常行為。
      s += 4 + (social.trust - 30) * 0.25 + (p.openness - 50) * 0.2
        + (social.joy - social.anxiety) * 0.1 + aff * 0.08
        - (topic?.sensitivity ?? 30) * 0.22 - social.suspicion * 0.1;
      break;
    case "bargain":
      s += 4 + leverageBonus(intent.leverage, p, social, ctx)
        + (p.greed - 50) * 0.2 + (p.agreeableness - 50) * 0.12
        + (social.trust - 30) * 0.15 + aff * 0.12
        + ctx.offerValue * 0.45 - intent.risk * 3;
      break;
    case "plead":
      s += (p.agreeableness - 50) * 0.3 + aff * 0.18 + (social.trust - 30) * 0.15
        - social.anger * 0.3 - social.hostility * 0.25
        + leverageBonus(intent.leverage, p, social, ctx);
      break;
    case "confess":
      s += (aff - 30) * 0.28 + (social.trust - 30) * 0.22
        + (p.agreeableness - 50) * 0.22 + ctx.offerValue * 0.35
        + leverageBonus(intent.leverage, p, social, ctx) - social.hostility * 0.3;
      break;
    case "leave":
      s = 0;
      break;
  }
  // 重複同一招遞減：連續用同一 kind，每次扣分（防刷同一句）。
  s -= Math.max(0, ctx.kindStreak - 1) * 4;
  s += clamp(ctx.mindBonus ?? 0, -10, 10);
  s += clamp(ctx.dice, -3, 3);
  return clamp(s, -100, 100);
}

export function computeDC(intent: DialogueIntent, topic: TopicDef | undefined): number {
  let dc = 6;
  if (intent.kind === "negotiate") dc += 15;
  if (intent.kind === "smalltalk") dc = 0;
  if (intent.kind === "confess") dc = 2;
  if (intent.kind === "plead") dc = 4;
  if (intent.kind === "probe") dc = (topic?.tier ?? 1) * 2;
  if (intent.kind === "threaten") dc = 10;
  if (intent.kind === "deceive") dc = 8;
  return dc;
}

const zeroDeltas = (): Resolution["deltas"] => ({
  affinity: 0, trust: 0, fear: 0, respect: 0, hostility: 0,
  anger: 0, anxiety: 0, joy: 0, suspicion: 0,
});

function deltasFor(kind: DialogueKind, outcome: DialogueOutcome, risk: number): Resolution["deltas"] {
  const d = zeroDeltas();
  const hard = risk === 2 ? 1.5 : 1;
  switch (outcome) {
    case "success":
      if (kind === "persuade" || kind === "negotiate") { d.trust = 3; d.affinity = 2; d.respect = 2; d.joy = 4; }
      else if (kind === "deceive") { d.trust = 2; d.suspicion = 2; }
      else if (kind === "threaten") { d.fear = 15; d.respect = -5; d.affinity = -4; d.anxiety = 12; d.hostility = 6; }
      else if (kind === "bargain") { d.trust = 1; d.affinity = 1; d.joy = 3; }
      else if (kind === "probe") { d.trust = 1; d.joy = 2; }
      else if (kind === "plead") { d.hostility = -14; d.anger = -16; d.affinity = 2; d.fear = -4; }
      else if (kind === "confess") { d.affinity = 6; d.trust = 3; d.joy = 10; }
      else if (kind === "smalltalk") { d.affinity = 2; d.trust = 1; d.joy = 5; d.anger = -4; }
      break;
    case "partial":
      if (kind === "persuade" || kind === "negotiate") { d.trust = 1; d.affinity = 1; }
      else if (kind === "deceive") { d.trust = 1; d.suspicion = 5; }
      else if (kind === "threaten") { d.fear = 8; d.affinity = -3; d.anxiety = 8; d.hostility = 4; }
      else if (kind === "bargain") { d.affinity = 1; }
      else if (kind === "probe") { d.suspicion = 2; }
      else if (kind === "plead") { d.hostility = -7; d.anger = -8; }
      else if (kind === "confess") { d.affinity = 3; d.trust = 1; d.joy = 5; }
      else if (kind === "smalltalk") { d.affinity = 1; d.joy = 3; }
      break;
    case "reject":
      if (kind === "threaten") { d.affinity = -3; d.anger = 6; }
      else if (kind === "probe") { d.suspicion = 3; }
      else if (kind === "confess") { d.anxiety = 2; }
      // smalltalk reject 只係疏離，情緒唔跳躍
      break;
    case "offend":
      d.affinity = Math.round(-5 * hard); d.trust = -3; d.anger = 10; d.suspicion = 5;
      if (kind === "threaten") {
        // 威壓警告：記仇起戒心，但未去到翻臉開戰
        d.affinity = -4; d.trust = -2; d.anger = 8; d.hostility = 6; d.suspicion = 5;
      }
      break;
    case "expose":
      d.trust = -20; d.suspicion = 30; d.affinity = -10; d.anger = 14; d.hostility = 10;
      break;
    case "enrage":
      d.hostility = Math.round(22 * hard); d.affinity = -12; d.trust = -8;
      d.anger = 30; d.fear = kind === "threaten" ? -8 : 0;
      break;
    case "no_effect":
      d.suspicion = kind === "probe" ? 2 : 0;
      break;
  }
  return d;
}

export function resolveDialogue(
  p: Personality, social: SocialState, intent: DialogueIntent,
  topic: TopicDef | undefined, ctx: ResolveCtx,
): Resolution {
  const score = computeScore(p, social, intent, topic, ctx);
  const dc = computeDC(intent, topic);
  const margin = score - dc;
  const base: Resolution = {
    outcome: "reject", margin, score, dc,
    floorBlocked: false, boundaryBlocked: false, lockedBlocked: false,
    deltas: zeroDeltas(), patienceCost: 1, budgetCost: 0,
    toneTag: "neutral", flagsAdd: [],
  };
  if (intent.kind === "leave") {
    return { ...base, outcome: "success", patienceCost: 0, toneTag: "neutral" };
  }
  // 硬擋一：已翻臉，唔好再講道理（求饒/告辭除外）。
  if (social.hostility >= 80 && intent.kind !== "plead") {
    return {
      ...base, outcome: "enrage", deltas: deltasFor(intent.kind, "enrage", intent.risk),
      patienceCost: 2, toneTag: "hostile",
    };
  }
  // 硬擋二：知識邊界。NPC 唔知嘅嘢，點套都套唔到。
  if (topic && !topic.known && (intent.kind === "probe" || intent.kind === "persuade"
    || intent.kind === "bargain" || intent.kind === "negotiate" || intent.kind === "deceive")) {
    return {
      ...base, outcome: "no_effect", boundaryBlocked: true,
      deltas: deltasFor(intent.kind, "no_effect", intent.risk), toneTag: "neutral",
    };
  }
  // 硬擋三：topic lock——同一話題連續失敗，今次交談唔准再提。
  if (ctx.topicLocked && intent.kind !== "smalltalk") {
    return {
      ...base, outcome: "reject", lockedBlocked: true, patienceCost: 2,
      deltas: { ...zeroDeltas(), anger: 4 }, toneTag: "cold",
    };
  }
  // 硬擋四：信任預算耗盡，討價/談判/說服一律散場。
  if (ctx.trustBudget <= 0 && ["bargain", "negotiate", "persuade"].includes(intent.kind)) {
    return {
      ...base, outcome: "reject", patienceCost: 2,
      deltas: { ...zeroDeltas(), anger: 3 }, toneTag: "cold",
    };
  }
  // 硬擋五：底線。score 未過 floor，禮貌拒絕，唔計 margin band——
  // 就算信任拉滿，踩底線嘅要求都唔會成功。讓步（offer）可以降低
  // 有效底線，但要真金白銀/真承諾，唔係講句好聽。
  const floorKinds: DialogueKind[] = ["persuade", "negotiate", "bargain", "probe"];
  if (topic && floorKinds.includes(intent.kind)) {
    const concession = intent.kind === "bargain" || intent.kind === "negotiate"
      ? ctx.offerValue * 0.5 : ctx.offerValue * 0.25;
    const effectiveFloor = topic.floor + (social.floorAdj[topic.id] ?? 0) - concession;
    if (score < effectiveFloor) {
      // 底線拒絕要有戒心，唔係情緒爆炸：第一次踩敏感話題，
      // 正常人係警覺加警告；同場再逼（topicFails>=1）強硬先冒犯。
      const pushing = intent.risk === 2 && ctx.topicFails >= 1
        && (topic.id === "betray" || topic.id === "secret");
      const outcome: DialogueOutcome = pushing ? "offend" : "reject";
      const deltas = deltasFor(intent.kind, outcome, intent.risk);
      if (outcome === "reject") {
        deltas.suspicion += topic.tier >= 3 ? 7 : topic.tier === 2 ? 4 : 1;
        if (topic.id === "betray") deltas.anger += 4;
      }
      return {
        ...base, outcome, floorBlocked: true,
        deltas,
        patienceCost: 1,
        budgetCost: intent.kind === "bargain" ? 4 : 2,
        toneTag: pushing ? "cold" : "neutral",
      };
    }
  }

  let outcome: DialogueOutcome =
    margin >= 15 ? "success"
    : margin >= 5 ? "partial"
    : margin >= -5 ? "reject"
    : margin >= -15 ? "offend"
    : "enrage";
  if (intent.kind === "smalltalk") {
    // 寒暄永遠唔翻臉：最差只係疏離簡短，唔會冷笑趕人
    outcome = margin >= 5 ? "success" : margin >= -10 ? "partial" : "reject";
  }
  if (intent.kind === "probe") {
    // 套話 partial = 講少少：友善狀態問本地線索唔應該全拒
    outcome = margin >= 12 ? "success" : margin >= -2 ? "partial" : "reject";
  }
  if (intent.kind === "confess") {
    outcome = margin >= 10 ? "success" : margin >= -3 ? "partial" : "reject";
  }
  if (intent.kind === "confess" && outcome === "reject" && ctx.kindStreak >= 3) {
    // 示好被拒係界線，唔係受辱翻臉；連續糾纏三次先算冒犯
    outcome = "offend";
  }
  if (intent.kind === "plead" && outcome === "enrage") outcome = "offend";
  if (intent.kind === "deceive" && (outcome === "offend" || outcome === "enrage"
    || (outcome === "reject" && margin < -2))) {
    outcome = "expose";
  }
  // 溫和試探（risk 0）上限 partial，唔會被識破/翻臉——低風險低回報。
  if (intent.risk === 0 && (intent.kind === "probe" || intent.kind === "deceive")) {
    if (outcome === "success") outcome = "partial";
    if (outcome === "expose" || outcome === "enrage" || outcome === "offend") outcome = "reject";
  }
  // 弱者威脅強者：有威嚴嘅強者先以威壓警告、俾台階，
  // 唔會俾凡人一句說話即刻激到拔劍殺人；警告過再犯先翻臉出手。
  let threatWarned = false;
  if (intent.kind === "threaten" && ctx.powerGap <= -1
    && (outcome === "reject" || outcome === "offend" || outcome === "enrage")) {
    if (!social.flags.includes("threat_warned") && social.hostility < 50) {
      outcome = "offend";
      threatWarned = true;
    } else {
      outcome = "enrage";
    }
  }

  const patienceCost = intent.kind === "smalltalk"
    ? (ctx.kindStreak >= 2 ? 1 : 0)
    : outcome === "enrage" || outcome === "expose" ? 2 : 1;
  const budgetCost = intent.kind === "bargain" ? (outcome === "success" ? 6 : 4)
    : intent.kind === "negotiate" ? 5
    : intent.kind === "persuade" ? 2 : 0;
  const toneTag: Resolution["toneTag"] =
    outcome === "enrage" || outcome === "expose" ? "hostile"
    : outcome === "offend" ? "cold"
    : outcome === "success" || outcome === "partial" ? "warm"
    : intent.kind === "plead" ? "pleading" : "neutral";
  const flagsAdd: string[] = [];
  if (threatWarned) flagsAdd.push("threat_warned");
  if (outcome === "expose") flagsAdd.push("liar");
  if (outcome === "enrage") flagsAdd.push("insulted");
  if (intent.kind === "deceive" && (outcome === "success" || outcome === "partial")) flagsAdd.push("believed_lie");
  return {
    ...base, outcome, deltas: deltasFor(intent.kind, outcome, intent.risk),
    patienceCost, budgetCost, toneTag, flagsAdd,
  };
}

export function applyDeltas(social: SocialState, d: Resolution["deltas"]): void {
  social.trust = clamp(social.trust + d.trust, 0, 100);
  social.fear = clamp(social.fear + d.fear, 0, 100);
  social.respect = clamp(social.respect + d.respect, 0, 100);
  social.hostility = clamp(social.hostility + d.hostility, 0, 100);
  social.anger = clamp(social.anger + d.anger, 0, 100);
  social.anxiety = clamp(social.anxiety + d.anxiety, 0, 100);
  social.joy = clamp(social.joy + d.joy, 0, 100);
  social.suspicion = clamp(social.suspicion + d.suspicion, 0, 100);
}

// 旁聽者：主體 delta 嘅 0.4 倍；expose/enrage 傳聞擴散。
export function witnessEffect(
  outcome: DialogueOutcome, kind: DialogueKind, witnessAffinity: number,
): { affinity: number; trust: number; suspicion: number; propagate: number } {
  const friendly = witnessAffinity >= 50;
  switch (outcome) {
    case "expose":
      return { affinity: -4, trust: -8, suspicion: 10, propagate: 0.85 };
    case "enrage":
      return { affinity: friendly ? -2 : -5, trust: -3, suspicion: 4, propagate: 0.8 };
    case "offend":
      return { affinity: -2, trust: -1, suspicion: 2, propagate: 0.4 };
    case "success":
      return kind === "threaten"
        ? { affinity: -3, trust: -2, suspicion: 3, propagate: 0.6 }
        : { affinity: 1, trust: 1, suspicion: 0, propagate: kind === "bargain" ? 0.3 : 0.1 };
    default:
      return { affinity: 0, trust: 0, suspicion: 0, propagate: 0 };
  }
}

export function relationTier(value: number, kind: "trust" | "fear" | "respect" | "hostility"): string {
  if (kind === "hostility") {
    return value >= 80 ? "勢不兩立" : value >= 50 ? "敵意深重" : value >= 25 ? "心存芥蒂" : value >= 8 ? "略有不快" : "平和";
  }
  if (kind === "fear") {
    return value >= 70 ? "畏之如虎" : value >= 45 ? "心生畏懼" : value >= 20 ? "有所忌憚" : "不怕你";
  }
  if (kind === "respect") {
    return value >= 70 ? "敬若上賓" : value >= 45 ? "頗為敬重" : value >= 20 ? "以禮相待" : "未放在眼裡";
  }
  return value >= 75 ? "推心置腹" : value >= 55 ? "頗為信任" : value >= 35 ? "願意聽你說" : value >= 15 ? "將信將疑" : "戒心很重";
}

export function moodLabel(social: SocialState): string {
  if (social.hostility >= 80) return "殺氣騰騰";
  if (social.anger >= 55) return "怒意未消";
  if (social.suspicion >= 55) return "滿腹狐疑";
  if (social.anxiety >= 55) return "惴惴不安";
  if (social.joy >= 55) return "心情頗佳";
  if (social.anger >= 28) return "面色不豫";
  if (social.joy >= 28) return "神色稍緩";
  return "不動聲色";
}

// 引擎對白（DRE 重建）：結果由裁決層定，講法由 persona policy 定。
// 舊 archetype 模板池已拆——同一 act 唔同人講法唔同，因為 values/face/
// voice/agenda 唔同。呢句係敘事層唯一准用嘅 NPC 對白，LLM 只寫場景動作。
import {
  cardFor, composePersonaLine, decidePersona, faceFor, validatePersonaLine,
  FALLBACK_LINE, type CharacterCard,
} from "./persona";

export interface DialogueLineCtx {
  kind?: DialogueKind;
  topicId?: string;
  role?: string;
  realmGap?: number; // NPC 境界 idx - 玩家境界 idx，正數 = NPC 高好多
  affinity?: number;
  trust?: number;
  hostility?: number;
  repeated?: boolean;
  npc?: NpcLike; // 有 npc 先有完整人物卡；冇就用 role 推導
}

export function cardOf(ctx: DialogueLineCtx): CharacterCard {
  return cardFor(ctx.npc ?? {
    id: "unknown", name: "", role: ctx.role ?? "", realm: "",
    affinity: ctx.affinity ?? 0, agenda: "", known: "", secret: "", locationId: "",
  });
}

export function dialogueLine(
  _p: Personality, outcome: DialogueOutcome, seedKey: string, ctx: DialogueLineCtx = {},
): string {
  const card = cardOf(ctx);
  const face = faceFor(card, {
    affinity: ctx.affinity ?? ctx.npc?.affinity ?? 0,
    trust: ctx.trust ?? 0,
    hostility: ctx.hostility ?? 0,
    realmGap: ctx.realmGap ?? 0,
  });
  const decision = decidePersona(card, face, ctx.kind ?? "", ctx.topicId, outcome);
  const line = composePersonaLine(card, face, decision, {
    kind: ctx.kind, topicId: ctx.topicId, outcome,
    repeated: ctx.repeated, seed: seedKey,
  });
  // persona validator 把關：違規（exact數/權力倒置/拒絕升級）跌返骨架句
  return validatePersonaLine(card, face, decision, line).length ? FALLBACK_LINE : line;
}
