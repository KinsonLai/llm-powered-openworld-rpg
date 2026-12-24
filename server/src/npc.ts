// NPC 獨立記憶與技能層（2026-12-24）：每個 NPC instance 有自己完整
// 人物卡、journal（親歷/聽聞/推測三層）、關係帳、秘密、承諾欠債
// 記仇、情緒未完心事、章節總結同技能。嚴格隔離：任何函數只讀寫
// 傳入嗰個 mind，唔存在全域共享記憶俾人交叉污染。
//
// 寫入紀律（其他 project 驗證過嘅做法）：NPC 意圖唔係事實，LLM
// 講法唔入記憶；只有引擎裁決後嘅事實先可以 commit 入 journal。
// 世界帳本真相與 NPC 個人記憶分開——NPC 可以記錯、被呃、唔知真相。
// 傳聞入聽聞層並失真，永遠唔會升級做親歷真相。
//
// 對白人味（human_npc_dialogue skill）：先定 NPC 當下想要咩、忙緊
// 咩、隱藏 beat，反迎合校驗——忙碌會拒絕改話題，唔自動讚美答應。

import { clamp, fnv01 } from "./kernel";
import { cardFor, type CharacterCard } from "./persona";
import { personalityFor } from "./dialogue";
import { distortRumor } from "./evolution";

export interface MindNpcLike {
  id: string; name: string; role: string; realm: string;
  affinity: number; agenda: string; known: string; secret: string;
  locationId: string;
}

export type MemoryLayer = "witnessed" | "heard" | "inferred";

export interface JournalEntry {
  id: string;
  day: number; turn: number;
  layer: MemoryLayer;
  kind: string;        // encounter/dialogue/grudge/gratitude/witness/rumor/promise/debt/secret/routine/skill...
  detail: string;      // 呢個 NPC 自己記住嘅版本（可以同真相唔同）
  source: string;      // 來源：親眼所見/邊個講/自己推測/引擎裁決事件
  reliability: number; // 0..100
  weight: number;      // 0..100 情感/重要程度，決定壓縮保留同主動行動
  about: string[];     // 涉及嘅 id（"player" 或 npcId）
}

export interface ChapterSummary {
  fromDay: number; toDay: number; text: string; entries: number;
}

export interface RelationEntry {
  targetId: string; targetName: string;
  affinity: number; trust: number; fear: number; respect: number; hostility: number;
  label: string; lastDay: number;
}

export interface Commitment {
  id: string;
  kind: "promise" | "debt" | "grudge" | "gratitude";
  detail: string;
  counterpartyId: string; counterpartyName: string;
  day: number; dueDay?: number;
  status: "open" | "kept" | "broken" | "settled";
  weight: number;
}

export type SkillKind = "combat" | "craft" | "trade" | "social" | "knowledge" | "survival";
export interface NpcSkill {
  id: string; name: string; kind: SkillKind;
  level: number;        // 1..10
  proficiency: number;  // 0..100，滿就升級
  source: string;       // 來源：師承/家傳/職業歷練/邊個教——唔憑空識
  learnedDay: number;   // 0 = 開局前已學
  uses: number;
}

export interface NpcMind {
  version: 1;
  npcId: string;
  // 人物卡快照（身份/價值觀/欲望/恐懼/faces 依據/voice/policy 依據）
  lifeRole: string;
  values: string[]; conflictRule: string; drive: string;
  fear: string; desireNow: string; busyWith: string; obligation: string;
  routine: string; biases: string[]; speechHabits: string[];
  ageBand: string; wit: number; eq: number; // 年齡閱歷智商情商差異化
  bottomLines: string[];
  // 記憶本體
  journal: JournalEntry[];
  summaries: ChapterSummary[];
  relations: Record<string, RelationEntry>;
  secrets: { id: string; detail: string; sensitivity: number }[];
  commitments: Commitment[];
  unfinished: string[]; // 未完心事
  mood: { label: string; intensity: number; sinceDay: number; cause: string };
  skills: NpcSkill[];
  origin: { kind: string; cause: string; day: number };
  whereabouts: string; // 去向（locationId），離場唔消失
  metPlayerDay?: number; lastSeenPlayerDay?: number;
  actedDay?: number; // 上次因記憶主動行動嘅日數
  migratedLegacy?: boolean;
}

const REALM_IDX = (realm: string): number => {
  if (!realm || realm === "凡人") return 0;
  const cn: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const m = realm.match(/練氣(.)層/);
  if (m) return cn[m[1] as string] ?? 1;
  if (realm.startsWith("築基")) return 10 + (realm.includes("圓滿") ? 3 : realm.includes("後期") ? 2 : realm.includes("中期") ? 1 : 0);
  if (realm.startsWith("金丹")) return 14;
  if (realm.startsWith("元嬰")) return 18;
  return 1;
};

interface SkillSeed { name: string; kind: SkillKind; source: string }
function skillSeedsFor(npc: MindNpcLike, card: CharacterCard): SkillSeed[] {
  const role = npc.role;
  if (/老獵戶|獵戶|嚮導/.test(role)) return [
    { name: "獵術", kind: "survival", source: "半生進山打獵" },
    { name: "野外生存", kind: "survival", source: "山中歷練" },
    { name: "粗淺拳腳", kind: "combat", source: "年輕時走江湖學的" },
  ];
  if (/村長|族長|什長/.test(role)) return [
    { name: "調解糾紛", kind: "social", source: "多年主事經驗" },
    { name: "識人", kind: "social", source: "閱人無數" },
    { name: "地方事務", kind: "knowledge", source: "主事多年" },
  ];
  if (/軍醫|醫修|大夫|藥/.test(role)) return [
    { name: "醫術", kind: "craft", source: /軍醫/.test(role) ? "軍中行醫多年" : "藥谷師承" },
    { name: "辨藥", kind: "craft", source: "採藥多年" },
    { name: "煉丹", kind: "craft", source: "師門傳授" },
  ];
  switch (card.lifeRole) {
    case "envoy": return [
      { name: "青嵐劍法", kind: "combat", source: "青嵐宗師承" },
      { name: "察言觀色", kind: "social", source: "外事歷練" },
      { name: "宗門禮制", kind: "knowledge", source: "宗門教導" },
    ];
    case "elder": return [
      { name: "劍法", kind: "combat", source: "數十年修煉" },
      { name: "識人", kind: "social", source: "閱人無數" },
      { name: "傳功指點", kind: "knowledge", source: "修為與閱歷" },
    ];
    case "merchant": return [
      { name: "議價", kind: "trade", source: "多年經商" },
      { name: "情報打聽", kind: "knowledge", source: "坊市人脈" },
      { name: "察言觀色", kind: "social", source: "看人下菜碟練出來的" },
    ];
    case "medic": return [
      { name: "醫術", kind: "craft", source: "藥谷師承" },
      { name: "辨藥", kind: "craft", source: "採藥多年" },
      { name: "煉丹", kind: "craft", source: "師門傳授" },
    ];
    case "rogue": return [
      { name: "隱匿行蹤", kind: "survival", source: "江湖求生" },
      { name: "江湖門路", kind: "knowledge", source: "三教九流打滾" },
      { name: "識破話術", kind: "social", source: "自己就是行家" },
      { name: "散修功法", kind: "combat", source: "東拼西湊的傳承" },
    ];
    case "companion": return [
      { name: "野外生存", kind: "survival", source: "鄉野生活" },
      { name: "粗淺拳腳", kind: "combat", source: "跟人學的防身功夫" },
    ];
    case "soldier": return [
      { name: "軍中刀法", kind: "combat", source: "邊軍操練" },
      { name: "哨探", kind: "survival", source: "守哨多年" },
      { name: "軍規禮制", kind: "knowledge", source: "軍中教導" },
    ];
    case "clan": return [
      { name: "家傳掌法", kind: "combat", source: "家族傳承" },
      { name: "族規禮制", kind: "knowledge", source: "族學教導" },
      { name: "察言觀色", kind: "social", source: "宅院內鬥練出來的" },
    ];
    case "cultivator": return [
      { name: "劍法", kind: "combat", source: "師門傳授" },
      { name: "吐納修煉", kind: "knowledge", source: "師門功法" },
    ];
    default: return [
      { name: "農事手藝", kind: "craft", source: "靠這門手藝吃飯" },
      { name: "地方人情", kind: "social", source: "鄉里生活" },
    ];
  }
}

export function skillsFor(npc: MindNpcLike, card: CharacterCard): NpcSkill[] {
  const realmIdx = REALM_IDX(npc.realm);
  return skillSeedsFor(npc, card).map((seed, i) => {
    const jitter = Math.floor(fnv01(`${npc.id}:skill:${seed.name}`) * 3) - 1;
    const level = clamp(Math.round(2 + realmIdx * 0.45 + jitter - i * 0.5), 1, 10);
    return {
      id: `${npc.id}-sk-${i}`, name: seed.name, kind: seed.kind,
      level, proficiency: Math.floor(fnv01(`${npc.id}:prof:${seed.name}`) * 60),
      source: seed.source, learnedDay: 0, uses: 0,
    };
  });
}

const FEARS: Record<string, string> = {
  envoy: "任務辦砸、被宗門看輕", elder: "傳承斷在自己手上、晚節不保",
  merchant: "血本無歸、消息賣不出去", medic: "救不活人、丹方外洩",
  rogue: "被大勢力盯上、底牌曝光", companion: "與重要的人分開、被當累贅",
  villager: "捲入修士恩怨、日子過不下去", soldier: "哨所失守、同袍出事",
  clan: "在族中失勢、份例被扣", cultivator: "修為停滯、被同門超越",
};
const ROUTINES: Record<string, string> = {
  envoy: "巡視接引事務、回覆宗門傳訊", elder: "處理院務、指點後輩",
  merchant: "看店記賬、打聽行情", medic: "採藥曬藥、照看傷患",
  rogue: "在坊市角落蹲點、尋找買家", companion: "跟著同行之人、打理行囊",
  villager: "操持家計、照看田地", soldier: "巡哨操練、檢查關防",
  clan: "處理族務、應付各房", cultivator: "修煉功課、師門差事",
};

export interface CreateMindOpts {
  day: number; turn: number;
  originKind?: string; originCause?: string;
  peers?: MindNpcLike[];       // 同場/同勢力 NPC，寫入關係網位置
  playerName?: string;
  legacy?: { kind: string; detail: string; weight: number; day: number }[];
}

export function createMind(npc: MindNpcLike, opts: CreateMindOpts): NpcMind {
  const card = cardFor(npc);
  const p = personalityFor({ ...npc });
  const realmIdx = REALM_IDX(npc.realm);
  const ageBand = /長老|族長|老|村長|伯/.test(npc.role) ? "年長"
    : /少年|少女|學徒|侍從|跑街/.test(npc.role) ? "年少"
    : realmIdx >= 10 ? "閱歷深" : "壯年";
  const wit = clamp(Math.round(30 + p.machiavellian * 0.35 + realmIdx * 1.5
    + (fnv01(`${npc.id}:wit`) - 0.5) * 16), 5, 98);
  const eq = clamp(Math.round(25 + p.agreeableness * 0.4 + p.openness * 0.2
    + (fnv01(`${npc.id}:eq`) - 0.5) * 16), 5, 98);
  const biases: string[] = [];
  if (p.pride >= 65) biases.push("看不起沒本事又愛吹噓的人");
  if (p.greed >= 65) biases.push("先看對方出不出的起價");
  if (p.loyalty >= 70) biases.push("自己人再錯也先護著");
  if (p.machiavellian >= 65) biases.push("凡事先想對方圖什麼");
  if (p.agreeableness >= 70) biases.push("容易心軟，見不得人受苦");
  if (biases.length === 0) biases.push("對陌生人先觀望，不輕易表態");

  const mind: NpcMind = {
    version: 1, npcId: npc.id,
    lifeRole: card.lifeRole, values: [...card.values],
    conflictRule: card.conflictRule, drive: card.drive,
    fear: FEARS[card.lifeRole] ?? "日子生變",
    desireNow: card.publicAgenda,
    busyWith: ROUTINES[card.lifeRole] ?? "手頭的日常事務",
    obligation: card.publicAgenda,
    routine: ROUTINES[card.lifeRole] ?? "日常起居",
    biases,
    speechHabits: [
      card.voice.register === "formal" ? "半文半白、短句、少解釋"
        : card.voice.register === "market" ? "市井精明、先談價錢"
        : card.voice.register === "warm" ? "溫和自然、先問人好不好"
        : card.voice.register === "rough" ? "江湖口吻、話裡留三分"
        : "樸實直接、不繞彎子",
      `自稱「${card.voice.selfRef}」`,
    ],
    ageBand, wit, eq,
    bottomLines: [...card.bottomLines],
    journal: [], summaries: [], relations: {},
    secrets: npc.secret
      ? [{ id: `${npc.id}-secret`, detail: npc.secret, sensitivity: 80 }]
      : [],
    commitments: [],
    unfinished: [card.publicAgenda],
    mood: { label: "不動聲色", intensity: 10, sinceDay: opts.day, cause: "日常" },
    skills: skillsFor(npc, card),
    origin: {
      kind: opts.originKind ?? "seeded",
      cause: opts.originCause ?? "開局已在世界之中",
      day: opts.day,
    },
    whereabouts: npc.locationId,
    metPlayerDay: npc.affinity >= 35 ? opts.day : undefined,
  };

  // 出生/登場即有自己嘅過去：親歷層寫自己生活，唔係空白紙板。
  commitJournal(mind, {
    adjudicated: true, sourceKind: "engine",
    day: opts.day, turn: opts.turn, layer: "witnessed", kind: "routine",
    detail: `自己的日子：${mind.routine}。眼下最掛心的是「${card.publicAgenda}」`,
    source: "自身經歷", reliability: 95, weight: 25, about: [npc.id],
  });
  if (npc.known) {
    commitJournal(mind, {
      adjudicated: true, sourceKind: "engine",
      day: opts.day, turn: opts.turn, layer: "witnessed", kind: "identity",
      detail: npc.known, source: "自身經歷", reliability: 90, weight: 20, about: [npc.id],
    });
  }
  if (opts.originKind && opts.originKind !== "seeded") {
    commitJournal(mind, {
      adjudicated: true, sourceKind: "engine",
      day: opts.day, turn: opts.turn, layer: "witnessed", kind: "encounter",
      detail: opts.originCause ?? "因緣際會，來到此地",
      source: "親身經歷", reliability: 92, weight: 35, about: [npc.id, "player"],
    });
  }

  // 關係帳：對玩家同對其他 NPC 分開記，互不污染。
  mind.relations["player"] = {
    targetId: "player", targetName: opts.playerName ?? "長風",
    affinity: npc.affinity,
    trust: clamp(Math.round(npc.affinity * 0.7), 0, 95),
    fear: 0, respect: clamp(Math.round(npc.affinity * 0.4), 0, 80),
    hostility: npc.affinity <= 2 ? 12 : 0,
    label: npc.affinity >= 65 ? "親近之人" : npc.affinity >= 35 ? "相識之人" : "陌生人",
    lastDay: opts.day,
  };
  for (const peer of opts.peers ?? []) {
    if (peer.id === npc.id || mind.relations[peer.id]) continue;
    const samePlace = peer.locationId === npc.locationId;
    const aff = clamp(Math.round(20 + fnv01(`${npc.id}->${peer.id}`) * 45), 0, 90);
    mind.relations[peer.id] = {
      targetId: peer.id, targetName: peer.name,
      affinity: aff, trust: clamp(aff - 5, 0, 90), fear: 0,
      respect: clamp(Math.round(REALM_IDX(peer.realm) * 4), 0, 80),
      hostility: 0,
      label: samePlace ? "同地相識" : "聽過名號",
      lastDay: opts.day,
    };
  }

  // 舊存檔全域 npcMemory 遷移入個人 journal（只遷一次）。
  if (opts.legacy?.length) {
    for (const m of opts.legacy) {
      const layer: MemoryLayer = m.kind === "rumor" ? "heard" : "witnessed";
      commitJournal(mind, {
        adjudicated: true, sourceKind: "engine",
        day: m.day, turn: 0, layer, kind: m.kind, detail: m.detail,
        source: layer === "heard" ? "傳聞" : "親身經歷",
        reliability: layer === "heard" ? 45 : 90,
        weight: clamp(Math.round(m.weight), 1, 100), about: ["player"],
      });
      if (m.kind === "grudge" || m.kind === "gratitude") {
        addCommitment(mind, {
          kind: m.kind, detail: m.detail,
          counterpartyId: "player", counterpartyName: opts.playerName ?? "長風",
          day: m.day, weight: clamp(Math.round(m.weight), 1, 100),
        });
      }
    }
    mind.migratedLegacy = true;
  }
  return mind;
}

// 舊存檔/半成品 mind 補齊欄位，唔重置已有記憶。
export function ensureMindShape(
  raw: Partial<NpcMind> | undefined, npc: MindNpcLike, opts: CreateMindOpts,
): NpcMind {
  if (!raw || typeof raw !== "object" || raw.npcId !== npc.id) {
    return createMind(npc, opts);
  }
  const fresh = createMind(npc, { ...opts, legacy: undefined });
  const out = raw as NpcMind;
  for (const k of Object.keys(fresh) as (keyof NpcMind)[]) {
    if (out[k] === undefined) {
      (out as unknown as Record<string, unknown>)[k] = fresh[k];
    }
  }
  if (!Array.isArray(out.journal)) out.journal = fresh.journal;
  if (!Array.isArray(out.summaries)) out.summaries = [];
  if (!out.relations || typeof out.relations !== "object") out.relations = fresh.relations;
  if (!Array.isArray(out.secrets)) out.secrets = fresh.secrets;
  if (!Array.isArray(out.commitments)) out.commitments = [];
  if (!Array.isArray(out.unfinished)) out.unfinished = fresh.unfinished;
  if (!Array.isArray(out.skills) || out.skills.length === 0) out.skills = fresh.skills;
  out.whereabouts = npc.locationId;
  return out;
}

// ── 寫入紀律 ────────────────────────────────────────────────────
export interface JournalProposal {
  adjudicated: boolean;
  sourceKind: "engine" | "witness" | "heard" | "inferred" | "intent" | "llm";
  day: number; turn: number; layer: MemoryLayer; kind: string;
  detail: string; source: string; reliability: number; weight: number;
  about: string[];
}

// 唯一寫入口：未裁決意圖、LLM 講法一律拒寫。回傳是否入帳。
export function commitJournal(mind: NpcMind, p: JournalProposal): boolean {
  if (!p.adjudicated) return false;
  if (p.sourceKind === "intent" || p.sourceKind === "llm") return false;
  if (!p.detail.trim()) return false;
  // 聽聞/推測唔可以冒充親歷：layer 同 sourceKind 必須一致。
  if (p.sourceKind === "heard" && p.layer !== "heard") return false;
  if (p.sourceKind === "inferred" && p.layer !== "inferred") return false;
  const dup = mind.journal.some((e) => e.day === p.day && e.detail === p.detail);
  if (dup) return false;
  mind.journal.push({
    id: `${mind.npcId}-j${mind.journal.length}-${p.day}-${p.turn}`,
    day: p.day, turn: p.turn, layer: p.layer, kind: p.kind,
    detail: p.detail.slice(0, 160), source: p.source,
    reliability: clamp(Math.round(p.reliability), 0, 100),
    weight: clamp(Math.round(p.weight), 1, 100),
    about: [...p.about],
  });
  if (mind.journal.length > 48) summarizeChapter(mind, p.day);
  return true;
}

// 傳聞入聽聞層：失真、可靠度隨手數跌，永遠唔入真相。
export function hearRumor(
  mind: NpcMind, text: string, hops: number, seed: number,
  day: number, turn: number, fromName: string,
): boolean {
  const distorted = distortRumor(text, Math.max(1, hops), seed);
  return commitJournal(mind, {
    adjudicated: true, sourceKind: "heard",
    day, turn, layer: "heard", kind: "rumor",
    detail: distorted, source: `聽${fromName}說`,
    reliability: clamp(62 - hops * 14, 12, 62),
    weight: 22, about: ["player"],
  });
}

// 推測入推測層：NPC 可以推斷錯，可靠度低，唔當事實用。
export function inferMemory(
  mind: NpcMind, detail: string, basis: string, day: number, turn: number,
): boolean {
  return commitJournal(mind, {
    adjudicated: true, sourceKind: "inferred",
    day, turn, layer: "inferred", kind: "inference",
    detail, source: `自己推測（依據：${basis}）`,
    reliability: 35, weight: 18, about: ["player"],
  });
}

export function addCommitment(
  mind: NpcMind,
  c: Omit<Commitment, "id" | "status"> & { status?: Commitment["status"] },
): Commitment {
  const existing = mind.commitments.find((x) =>
    x.kind === c.kind && x.detail === c.detail && x.status === "open");
  if (existing) {
    existing.weight = clamp(Math.max(existing.weight, c.weight), 1, 100);
    return existing;
  }
  const entry: Commitment = {
    ...c, status: c.status ?? "open",
    id: `${mind.npcId}-c${mind.commitments.length}-${c.day}`,
  };
  mind.commitments.push(entry);
  if (mind.commitments.length > 30) {
    mind.commitments = mind.commitments
      .filter((x) => x.status === "open" || x.weight >= 35)
      .slice(-30);
  }
  return entry;
}

// 章節總結壓縮：舊低權重條目壓成一段總結，高權重（記仇/承諾/秘密
// 相關）逐字保留——壓縮唔可以洗走恩怨。
export function summarizeChapter(mind: NpcMind, day: number): boolean {
  if (mind.journal.length <= 40) return false;
  const sorted = [...mind.journal].sort((a, b) => a.day - b.day || a.turn - b.turn);
  const candidates = sorted.filter((e) => e.weight < 35).slice(0, 20);
  if (candidates.length < 8) return false;
  const kinds = [...new Set(candidates.map((e) => e.kind))].join("、");
  const fromDay = candidates[0]?.day ?? day;
  const toDay = candidates[candidates.length - 1]?.day ?? day;
  mind.summaries.push({
    fromDay, toDay, entries: candidates.length,
    text: `第${fromDay}至${toDay}日：經歷${candidates.length}件事（${kinds}），細節漸淡，只記得大概。`,
  });
  if (mind.summaries.length > 12) mind.summaries = mind.summaries.slice(-12);
  const drop = new Set(candidates.map((e) => e.id));
  mind.journal = mind.journal.filter((e) => !drop.has(e.id));
  return true;
}

// 回憶檢索：只查自己 journal，權重×可靠度排序。
export function recallFor(mind: NpcMind, keywords: string[], limit = 5): JournalEntry[] {
  return mind.journal
    .filter((e) => keywords.some((k) => k && e.detail.includes(k)))
    .sort((a, b) => b.weight * b.reliability - a.weight * a.reliability)
    .slice(0, limit);
}

export function knowsAbout(mind: NpcMind, keyword: string): boolean {
  return mind.journal.some((e) =>
    e.layer !== "inferred" && e.reliability >= 40 && e.detail.includes(keyword));
}

export const openCommitments = (mind: NpcMind, kind?: Commitment["kind"]) =>
  mind.commitments.filter((c) => c.status === "open" && (!kind || c.kind === kind));

// ── 技能成長：用先有熟練度，學新技能必須有來源 ──────────────────
export function useSkill(mind: NpcMind, skillIdOrKind: string, day: number): NpcSkill | undefined {
  const skill = mind.skills.find((s) => s.id === skillIdOrKind || s.name === skillIdOrKind)
    ?? mind.skills.filter((s) => s.kind === skillIdOrKind)
      .sort((a, b) => b.level - a.level)[0];
  if (!skill) return undefined;
  skill.uses += 1;
  skill.proficiency += 6;
  if (skill.proficiency >= 100 && skill.level < 10) {
    skill.level += 1;
    skill.proficiency -= 100;
    commitJournal(mind, {
      adjudicated: true, sourceKind: "engine",
      day, turn: 0, layer: "witnessed", kind: "skill",
      detail: `【${skill.name}】更進一步（來源：${skill.source}，靠實戰磨練）`,
      source: "自身經歷", reliability: 95, weight: 30, about: [mind.npcId],
    });
  }
  return skill;
}

export function learnSkill(
  mind: NpcMind, name: string, kind: SkillKind, source: string, day: number,
): boolean {
  if (!source.trim()) return false; // 唔憑空識
  if (mind.skills.some((s) => s.name === name)) return false;
  mind.skills.push({
    id: `${mind.npcId}-sk-${mind.skills.length}`, name, kind,
    level: 1, proficiency: 0, source, learnedDay: day, uses: 0,
  });
  commitJournal(mind, {
    adjudicated: true, sourceKind: "engine",
    day, turn: 0, layer: "witnessed", kind: "skill",
    detail: `新學【${name}】，來源：${source}`,
    source: "自身經歷", reliability: 95, weight: 28, about: [mind.npcId],
  });
  return true;
}

export const bestSkill = (mind: NpcMind, kind: SkillKind): NpcSkill | undefined =>
  mind.skills.filter((s) => s.kind === kind).sort((a, b) => b.level - a.level)[0];

export const skillLevelLabel = (level: number): string =>
  level >= 8 ? "大師" : level >= 6 ? "精通" : level >= 4 ? "熟練" : level >= 2 ? "入門" : "粗淺";

// 技能影響交談裁決（有界 ±10）：識破話術剋欺騙、議價剋討價、
// 記仇拖低說服、記恩抬高、失信拖低信任類意圖。
export function dialogueMindBonus(
  mind: NpcMind, kind: string, topicId: string | undefined,
): { bonus: number; reasons: string[] } {
  let bonus = 0;
  const reasons: string[] = [];
  if (kind === "deceive") {
    const see = mind.skills.find((s) => /識破|察言|識人/.test(s.name));
    if (see) { bonus -= see.level * 0.8; reasons.push(`${see.name}看穿話術`); }
    bonus -= (mind.wit - 50) * 0.06;
  }
  if (kind === "bargain") {
    const haggle = bestSkill(mind, "trade");
    if (haggle) { bonus -= haggle.level * 0.7; reasons.push(`${haggle.name}老練`); }
  }
  if (kind === "probe" && (topicId === "rumor" || topicId === "faction")) {
    const intel = mind.skills.find((s) => /情報|門路/.test(s.name));
    if (intel) { bonus += 2; reasons.push("消息靈通，願意賣弄一二"); }
  }
  if (topicId === "deal" && bestSkill(mind, "trade")) bonus += 1;
  const grudge = openCommitments(mind, "grudge")
    .reduce((a, c) => Math.max(a, c.weight), 0);
  if (grudge >= 30 && ["persuade", "confess", "negotiate"].includes(kind)) {
    bonus -= Math.min(8, grudge / 9);
    reasons.push("舊仇未消，心存芥蒂");
  }
  const gratitude = openCommitments(mind, "gratitude")
    .reduce((a, c) => Math.max(a, c.weight), 0);
  if (gratitude >= 25 && ["persuade", "plead", "negotiate"].includes(kind)) {
    bonus += Math.min(6, gratitude / 10);
    reasons.push("記著你的恩情");
  }
  if (mind.commitments.some((c) => c.kind === "promise" && c.status === "broken")
    && ["persuade", "negotiate", "bargain"].includes(kind)) {
    bonus -= 6;
    reasons.push("你曾失信於他");
  }
  return { bonus: clamp(Math.round(bonus * 10) / 10, -10, 10), reasons };
}

// 技能影響戰鬥：最高戰鬥技能俾有界攻擊加成（境界壓制照舊）。
export function combatSkillBonus(mind: NpcMind | undefined): { mult: number; skillName?: string } {
  if (!mind) return { mult: 1 };
  const best = bestSkill(mind, "combat");
  if (!best) return { mult: 1 };
  return { mult: 1 + Math.min(0.12, best.level * 0.012), skillName: best.name };
}

// ── human_npc_dialogue：當下想要咩、忙緊咩、隱藏 beat ───────────
export interface HumanBeat {
  wantNow: string; busyWith: string; busyIntensity: number; // 0..100
  hiddenBeat: string; // 表面話題之下嘅壓力（唔洩露秘密內容）
  antiSycophancy: string;
}

export function humanBeat(
  mind: NpcMind, ctx: { day: number; affinity: number; kind?: string },
): HumanBeat {
  const roll = fnv01(`${mind.npcId}:beat:${ctx.day}`);
  const wants = [mind.desireNow, mind.obligation, `避開最怕的事：${mind.fear}`];
  const wantNow = wants[Math.floor(roll * wants.length)] ?? mind.desireNow;
  const busyIntensity = clamp(Math.round(30 + fnv01(`${mind.npcId}:busy:${ctx.day}`) * 60
    - (ctx.affinity >= 65 ? 25 : ctx.affinity >= 35 ? 10 : 0)), 5, 95);
  const grudge = openCommitments(mind, "grudge")[0];
  const hiddenBeat = grudge
    ? `舊事未了（${grudge.detail}），表面平靜，心裡記著`
    : mind.unfinished[0]
      ? `掛心未完之事：${mind.unfinished[0]}`
      : `怕的是${mind.fear}，不輕易說出口`;
  return {
    wantNow, busyWith: mind.busyWith, busyIntensity, hiddenBeat,
    antiSycophancy: ctx.affinity < 35
      ? "對玩家是陌生人：不自動讚美、不即刻信任、不無故坦白；忙碌時可以拒絕、改話題或要求回報"
      : "有自己的生活與打算：幫助是選擇不是預設，不圍著玩家轉",
  };
}

// 反迎合校驗：陌生/居高關係唔准自動讚美討好。
export function antiSycophancyViolations(line: string, affinity: number): string[] {
  const v: string[] = [];
  if (affinity < 35 && /天縱奇才|前途無量|佩服得五體投地|您說什麼都對|全聽您的|太厲害了/.test(line)) {
    v.push("陌生關係自動讚美迎合");
  }
  if (/替你收著|問過才知/.test(line)) v.push("編造代收");
  return v;
}

// 俾敘事層嘅定性約束：想要咩/忙緊咩/記得玩家咩（定性），
// 唔俾秘密內容、唔俾 journal 原文、唔俾 exact 數。
export function mindConstraint(mind: NpcMind, day: number, affinity: number): string {
  const beat = humanBeat(mind, { day, affinity });
  const memoryOfYou = publicMemoryOfYou(mind);
  return `當下想要：${beat.wantNow}；正忙於${beat.busyWith}，被打擾會有反應；`
    + `心底壓力：${beat.hiddenBeat}；對玩家的記憶：${memoryOfYou}；`
    + `說話習慣：${mind.speechHabits.join("、")}；偏見：${mind.biases.join("、")}；`
    + `${beat.antiSycophancy}。只知道自己親歷與聽聞之事，可以記錯，不可全知`;
}

export function publicMemoryOfYou(mind: NpcMind): string {
  const parts: string[] = [];
  if (openCommitments(mind, "grudge").length) parts.push("記著與你的舊仇，未消");
  if (openCommitments(mind, "gratitude").length) parts.push("記著你的恩情");
  if (openCommitments(mind, "debt").length) parts.push("與你有欠債未清");
  if (openCommitments(mind, "promise").length) parts.push("與你有承諾未了");
  if (mind.commitments.some((c) => c.status === "broken")) parts.push("記得你曾失信");
  if (parts.length === 0) {
    parts.push(mind.metPlayerDay !== undefined ? "與你打過交道" : "對你印象不深");
  }
  return parts.join("；");
}

// 玩家可見視圖：本事（定性）、忙緊咩、記得你咩（定性）、去向。
// 秘密與 journal 原文永遠唔下發。
export function publicMindView(mind: NpcMind) {
  return {
    traitPhrase: mind.values.slice(0, 2).join(" · "),
    skills: mind.skills.map((s) => ({
      name: s.name, kind: s.kind, levelLabel: skillLevelLabel(s.level),
    })),
    busyWith: mind.busyWith,
    memoryOfYou: publicMemoryOfYou(mind),
    ageBand: mind.ageBand,
  };
}
