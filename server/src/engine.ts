// 天道引擎：所有遊戲性由呢度裁決。LLM 只負責將已裁決事實寫成敘事，
// 冇權改數值、冇權將玩家主張變事實、冇權洩漏隱藏真相。
import { knownFactsFor, templateOf, rootTierOf, validatePackage, type StartPackage, type YanghaiMode } from "./catalog";
import {
  anchorsFor, applyPartDamage, artifactBonus, canonicalItemKey, hash01, intrinsicValue, majorRealm, marketSell, newMarket, poisonTickDamage, realmStats, recipeHash, regionAt, registerItem, rollFailure,
  secretExistenceProbability, secretSiteAt, strike, transmuteEconomics,
  type AnchorEvent, type Combatant, type Effect, type MarketState, type Prep,
  type Primitive, type Region, type RegistryEntry, type SecretSite
} from "./systems";
import {
  applyProposals, autoTestPlugin, bookDepth, cancelOrder, codegenGate,
  compressMemory, distortRumor, emptyBook, FACTION_GOALS, placeOrder,
  pluginLifecycleTick, priceIndexTick, runPlugin, seedMarketMaker,
  updateCandle, validatePlugin, validateProposal, washTradeScore,
  type Candle, type FactionAgenda, type IntentProposal, type NpcMemory,
  type OrderBook, type PluginDef, type Trade,
} from "./evolution";
import {
  EVENT_PRIORITY, PART_DEFS, PART_LABELS, PART_STAGE_LABELS, PERSONALITY_LABELS,
  REACTION_COSTS, REACTION_LABELS, chargeMult, combatEventLine,
  comboMult, decideEnemy, defianceDamageMult, defianceTakenMult, enemyTargetPart,
  fameForWin, gaugeMaxFor, gaugeRegenFor, genericImprovise, hypeGainFor,
  initialParts, parseCombatAction, partEffects, poiseMaxFor,
  type CombatEventCode, type EffectVector, type EnemyPersonality, type PartId,
  type PartsMap, type ReactionType,
} from "./combat";
export { parseCombatAction, clampEffectVector } from "./combat";
export type { EffectVector, ReactionType, PartId } from "./combat";
import {
  DIALOGUE_KIND_LABELS, OUTCOME_LABELS, applyDeltas, dialogueLine, ensureSocialShape,
  marginReaction, moodLabel, parseDialogueIntent,
  personalityFor as dialoguePersonalityFor,
  relationTier, traitPhraseOf, resolveDialogue, topicsFor, witnessEffect,
  type DialogueIntent, type DialogueKind, type DialogueOutcome, type DialogueSession,
  type SocialState, type TopicDef,
} from "./dialogue";
import { cardFor, decidePersona, faceFor, greetingFor } from "./persona";
import {
  addCommitment, antiSycophancyViolations, bestSkill, combatSkillBonus,
  commitJournal, createMind, dialogueMindBonus, ensureMindShape, hearRumor,
  humanBeat, openCommitments, publicMindView, skillLevelLabel,
  summarizeChapter, useSkill,
  type NpcMind,
} from "./npc";
export type { NpcMind, JournalEntry, NpcSkill, Commitment } from "./npc";
export {
  commitJournal, hearRumor, inferMemory, learnSkill, recallFor, knowsAbout,
  dialogueMindBonus, humanBeat, publicMemoryOfYou,
} from "./npc";
import { clamp, parseQty, stateRand } from "./kernel";
import {
  INTERIOR_DOOR, INTERIOR_SPAWN, biomeAt, buildingByKey, buildingLabelAt,
  buildingRefAt, chunkKeyOf, ensureMapState, findPath, hash2, interiorInteract,
  interiorKindFor, interiorTileAt, nearestPoi, npcSpotAt, pressureAt, tileAt,
  tileKey, type Map2dState,
} from "./world2d";
export type { Map2dState } from "./world2d";
import { toWritten } from "./guard";
export { lintWritten, toWritten, validateNarration, validateNarrationBlocks } from "./guard";
export type { NarrationBlockInput, NarrationGuardOpts } from "./guard";
export { parseQty } from "./kernel";
export {
  parseDialogueIntent, resolveDialogue, topicsFor, relationTier,
  personalityFor as dialoguePersonalityFor,
} from "./dialogue";
export type {
  DialogueIntent, DialogueKind, DialogueOutcome, DialogueSession,
  Personality, SocialState, TopicDef,
} from "./dialogue";

export interface Item {
  id: string; name: string; kind: string; qty: number; desc: string; power: number;
  canonicalKey?: string; tier?: number; durability?: number; attunement?: number;
  tags?: string[]; source?: string; effects?: Effect[];
}
export interface Skill { id: string; name: string; desc: string; power: number; cost: number; grade: string; custom: boolean }
export interface Npc {
  id: string; name: string; role: string; locationId: string; realm: string; affinity: number;
  agenda: string; known: string; secret: string;
  mercy?: number; intel?: number; dead?: boolean; belief?: string; injured?: boolean;
}
export interface Loc {
  id: string; name: string; desc: string; danger: number; aura: number; discovered: boolean;
  x?: number; y?: number; biome?: string; development?: number;
}
export interface Quest { id: string; title: string; desc: string; status: string }
export interface Combat {
  enemyName: string; enemyHp: number; enemyMaxHp: number; enemyAtk: number; enemyRealm: string;
  lootName: string; enemyRealmIdx?: number; npcId?: string;
  round?: number; enemyMp?: number; enemyMaxMp?: number; enemyDef?: number;
  enemyAgi?: number; enemySpi?: number; enemyMercy?: number; enemyIntel?: number;
  cooldowns?: Record<string, number>;
  statuses?: { id: string; turns: number; sourceTier: number }[];
  prep?: Prep; shieldPool?: number; allyHp?: number; log?: string[];
  itemsUsed?: number; enemyPillUsed?: boolean;
  // 戰鬥 engine（2026-12-24）：舊存檔由 ensureCombatStats 補預設
  personality?: EnemyPersonality;
  parts?: PartsMap; playerParts?: PartsMap;
  poise?: number; poiseMax?: number; playerPoise?: number; playerPoiseMax?: number;
  charge?: number; combo?: number; defiance?: number;
  hype?: number; hypeTier?: number; spectators?: number;
  trumpUsed?: boolean; enemyTrumpUsed?: boolean; enemyTelegraph?: boolean;
  brokenTurns?: number; playerBrokenTurns?: number; pressureNullifiedTurns?: number;
  morale?: number; trapTurns?: number; flankTurns?: number;
  backupIn?: number; backupUsed?: boolean;
  enemyBegging?: boolean; fakeBegging?: boolean;
  gauge?: number; gaugeMax?: number; enemyGauge?: number; enemyGaugeMax?: number;
  enemyCombo?: number; enemyCharge?: number; enragedTurns?: number;
  lastPart?: PartId | null; partStreak?: number;
  timeline?: { first: string; phase: string; playerSpeed: number; enemySpeed: number };
  eventsLast?: string[];
}
export interface Plot { id: string; locationId: string; status: "empty" | "planted"; crop?: string; readyDay?: number; quality?: number; rentUntilDay: number; notified?: boolean }
export interface LedgerEntry { day: number; kind: string; detail: string; hash?: string }
export interface WorldState {
  version: number; coord: { x: number; y: number };
  plots: Plot[]; market: Record<string, MarketState>; registry: RegistryEntry[];
  ledger: LedgerEntry[]; knowledge: { known: string[]; believed: string[]; npcKnows: Record<string, string[]> };
  regions: Record<string, Region>; sites: Record<string, SecretSite>; anchors: AnchorEvent[];
  goals: string[]; prepNext: Prep & { enemyHpFrac?: number };
  exposure: number; age: number; lifespan: number; fortuneWeight: number; lastTickDay: number;
  businesses: { kind: string; locationId: string; pendingProfit: number; risk: number }[];
  systems: SystemEntity[];
  pendingSystem?: { kind: string; title: string; day: number } | null;
  soldInfo: string[]; factionDeeds: Record<string, string[]>; recipeUse: Record<string, number>;
  pursueLog: Record<string, number>;
  // 第二期：世界模擬加深（舊存檔由 ensureWorld 補預設）
  npcMemory: NpcMemory[];
  factionAgendas: FactionAgenda[];
  priceIndex: Record<string, number>;
  worldTraces: string[];
  rumorHops: number;
  plugins: PluginDef[];
  pluginAttempts: number;
  pendingClarify?: { question: string; options: { label: string; command: string }[] } | null;
  interpreterStats: { total: number; accepted: number; clarified: number; rejected: number; ms: number[] };
  moralityLog: string[];
  secretsKnown: string[];
  narrationMs: number[];
}
export interface PendingOption { id: string; label: string }
export interface Pending { id: string; title: string; desc: string; options: PendingOption[] }

export interface State {
  version: number; seed: number; rng: number; turn: number;
  day: number; hourIdx: number; locationId: string;
  realmIdx: number; qi: number; hp: number; lingli: number;
  stones: number; fame: number; heart: number; wanted: number;
  rootBone: number; wit: number; spirit: number; luck: number;
  rootName: string; rootMult: number; rootTested: boolean; yanghaiRoot: string;
  sect: string; title: string;
  inventory: Item[]; skills: Skill[]; techniques: string[];
  weaponName: string; weaponPower: number; armorName: string; armorPower: number;
  npcs: Npc[]; locations: Loc[]; factions: { name: string; rel: number }[];
  quests: Quest[]; rumors: string[]; growthLog: string[];
  combat: Combat | null; pending: Pending | null;
  stagnation: number; fortuneAt: number; memoryFragments: number;
  alchemyProf: number; forgeProf: number; knownRecipes: string[];
  talkLog: Record<string, number>; // npcId -> 上次傾偈加好感嘅日數（防同日刷好感）
  flags: Record<string, boolean>;
  // 自訂開局（舊存檔缺失時由 normalizeState 補預設，不改任何現有數值）
  playerName?: string; templateId?: string; identityId?: string; companionId?: string;
  yanghaiMode?: YanghaiMode; yanghaiWorldLegacy?: boolean;
  ageBand?: string; personality?: string; pathPref?: string; stance?: string;
  tone?: string; difficulty?: string; pace?: string; style?: string; guidance?: string;
  talents?: string[]; flaws?: string[]; modifiers?: Record<string, number>;
  knownFacts?: string[]; stallTurns?: number; startNetUsed?: number;
  customMoves?: string[]; // 自創招成功後自動變按鈕（逐存檔）
  // 交談 engine（2026-12-24，舊存檔由 normalizeState 補預設）
  social?: Record<string, SocialState>; // npcId -> 信任/恐懼/敬重/敵意/情緒/已套情報
  dialogue?: DialogueSession | null; // 進行中交談（耐心槽/信任預算/topic lock）
  reputation?: { honest: number; fraud: number; ruthless: number; generous: number };
  customLines?: string[]; // 自創說法成功後自動變按鈕（逐存檔）
  // NPC 獨立記憶（2026-12-24）：逐 NPC instance 一份 mind，嚴格隔離；
  // 舊存檔由 ensureNpcMinds 補齊並遷移全域 npcMemory，唔重置劇情。
  npcMinds?: Record<string, NpcMind>;
  world?: WorldState;
  // 2D 俯視地圖（2026-12-24）：只存 delta（位置/去過 chunk/改動 tile），
  // tile 本身由 seed 確定性生成，舊存檔由 ensureMapState 補，唔改劇情數值。
  map2d?: Map2dState;
}

export const REALMS = [
  "凡人",
  "練氣一層", "練氣二層", "練氣三層", "練氣四層", "練氣五層",
  "練氣六層", "練氣七層", "練氣八層", "練氣九層",
  "築基初期", "築基中期", "築基後期", "築基圓滿",
  "金丹初期", "金丹中期", "金丹後期", "金丹圓滿",
  "元嬰初期", "元嬰中期", "元嬰後期", "元嬰圓滿",
  "化神初期", "化神中期", "化神後期", "化神圓滿",
  "煉虛期", "合體期", "大乘期", "渡劫期",
];
export const HOURS = ["子時", "丑時", "寅時", "卯時", "辰時", "巳時", "午時", "未時", "申時", "酉時", "戌時", "亥時"];

export const realmName = (idx: number) => REALMS[Math.min(idx, REALMS.length - 1)] ?? "渡劫期";
export const maxQiOf = (idx: number) => Math.round(60 * Math.pow(1.55, idx));
// 氣血/靈力上限跟境界基準表（hardcoded），根骨/神識小幅加成
export const maxHpOf = (s: State) => realmStats(s.realmIdx).hp + s.rootBone * 4;
export const maxLingliOf = (s: State) => Math.max(30, realmStats(s.realmIdx).mp + s.spirit * 2);
export const isMajorBreak = (nextIdx: number) => [10, 14, 18, 22, 26].includes(nextIdx);

function rand(s: State): number {
  s.rng += 1;
  return stateRand(s.seed, s.rng);
}
const roll = (s: State, min: number, max: number) => min + Math.floor(rand(s) * (max - min + 1));
const chance = (s: State, p: number) => rand(s) < p;
function pick<T>(s: State, arr: readonly T[], fallback: T): T {
  return arr[Math.floor(rand(s) * arr.length)] ?? fallback;
}

export function locOf(s: State): Loc {
  return s.locations.find((l) => l.id === s.locationId) ?? (s.locations[0] as Loc);
}
function npcAt(s: State): Npc[] { return visibleNpcs(s).filter((n) => n.locationId === s.locationId); }
function addItem(
  s: State, name: string, kind: string, qty: number, desc: string, power = 0,
  extra: Partial<Item> = {},
) {
  // 有 instance tag（遺物/神器）嘅物品唔同普通同名物品合併，意義跟 instance 走
  const found = extra.tags?.length ? undefined
    : s.inventory.find((i) => i.name === name && !i.tags?.length);
  if (found) found.qty += qty;
  else s.inventory.push({
    id: `item-${s.turn}-${name}-${s.inventory.length}`, name, kind, qty, desc, power,
    source: extra.source ?? "世界入帳", ...extra,
  });
}
function takeItem(s: State, name: string, qty: number): boolean {
  const found = s.inventory.find((i) => i.name === name);
  if (!found || found.qty < qty) return false;
  found.qty -= qty;
  if (found.qty <= 0) s.inventory = s.inventory.filter((i) => i.name !== name);
  return true;
}
const itemQty = (s: State, name: string) => s.inventory.find((i) => i.name === name)?.qty ?? 0;
function addRumor(s: State, text: string) {
  s.rumors.unshift(`第${s.day}日：${text}`);
  s.rumors = s.rumors.slice(0, 12);
}
function setQuest(s: State, id: string, title: string, desc: string, status = "進行中") {
  const q = s.quests.find((x) => x.id === id);
  if (q) { q.title = title; q.desc = desc; q.status = status; }
  else s.quests.unshift({ id, title, desc, status });
}
function advanceTime(s: State, hours: number) {
  s.hourIdx += hours;
  while (s.hourIdx >= 12) { s.hourIdx -= 12; s.day += 1; }
}
function heal(s: State, amount: number) { s.hp = clamp(s.hp + amount, 0, maxHpOf(s)); }

// ── 世界狀態（seed 區域/市場/registry/錨點/知識）：舊存檔由 normalize 補 ──
const LOC_COORDS: Record<string, [number, number]> = {
  qiyun: [0, 0], town: [1, 0], market: [2, 0], forest: [0, 2], herb: [-1, 2],
  sect: [0, -2], mine: [2, 2], secret: [0, -4], village: [-2, 0], clan: [3, -1],
  temple: [-3, 1], frontier: [0, -6],
};
export function createWorld(seed: number): WorldState {
  return {
    version: 1, coord: { x: 0, y: 0 }, plots: [], market: {}, registry: [],
    ledger: [], knowledge: { known: [], believed: [], npcKnows: {} },
    regions: {}, sites: {}, anchors: anchorsFor(seed), goals: [], prepNext: {},
    exposure: 0, age: 17, lifespan: 85, fortuneWeight: 0, lastTickDay: 1,
    businesses: [], soldInfo: [], factionDeeds: {}, recipeUse: {}, pursueLog: {},
    systems: [], pendingSystem: null,
    npcMemory: [], factionAgendas: [], priceIndex: { "靈草": 1, "丹藥": 1, "玄鐵礦": 1, "花": 1, "糧食": 1 },
    worldTraces: [], rumorHops: 0, plugins: [], pluginAttempts: 0,
    pendingClarify: null,
    interpreterStats: { total: 0, accepted: 0, clarified: 0, rejected: 0, ms: [] },
    moralityLog: [], secretsKnown: [], narrationMs: [],
  };
}
export function ensureWorld(s: State): WorldState {
  if (!s.world || typeof s.world !== "object") s.world = createWorld(s.seed);
  const w = s.world;
  const d = createWorld(s.seed);
  for (const k of Object.keys(d) as (keyof WorldState)[]) {
    if (w[k] === undefined) (w as unknown as Record<string, unknown>)[k] = d[k];
  }
  for (const loc of s.locations) {
    if (loc.x === undefined || loc.y === undefined) {
      const c = LOC_COORDS[loc.id] ?? [Math.floor(hash01(s.seed, "locx", loc.id) * 7) - 3, Math.floor(hash01(s.seed, "locy", loc.id) * 7) - 3];
      loc.x = c[0]; loc.y = c[1];
    }
    const key = `${loc.x},${loc.y}`;
    if (!w.regions[key]) w.regions[key] = regionAt(s.seed, loc.x, loc.y);
    if (loc.biome === undefined) loc.biome = w.regions[key]?.biome;
    if (loc.development === undefined) loc.development = w.regions[key]?.development;
  }
  const cur = s.locations.find((l) => l.id === s.locationId);
  if (cur && cur.x !== undefined && cur.y !== undefined
    && !s.locationId.startsWith("region-")) {
    w.coord = { x: cur.x, y: cur.y };
  }
  return w;
}
export function ledger(s: State, kind: string, detail: string, hash?: string) {
  const w = ensureWorld(s);
  w.ledger.push({ day: s.day, kind, detail, hash });
  if (w.ledger.length > 240) w.ledger = w.ledger.slice(-240);
}
export function learnFact(s: State, fact: string) {
  const w = ensureWorld(s);
  if (!w.knowledge.known.includes(fact)) w.knowledge.known.push(fact);
  if (!s.knownFacts) s.knownFacts = [];
  if (!s.knownFacts.includes(fact)) s.knownFacts.push(fact);
}
export function factionDeed(s: State, faction: string, deed: string, relDelta: number) {
  const w = ensureWorld(s);
  if (!w.factionDeeds[faction]) w.factionDeeds[faction] = [];
  w.factionDeeds[faction]?.push(`第${s.day}日：${deed}`);
  const f = s.factions.find((x) => x.name === faction);
  if (f) f.rel = clamp(f.rel + relDelta, -100, 100);
}
// ── 第二期世界模擬 helpers ──────────────────────────────────────────
export function rememberNpc(s: State, npcId: string, kind: NpcMemory["kind"], detail: string, weight: number) {
  const w = ensureWorld(s);
  w.npcMemory.push({ npcId, kind, detail, weight, day: s.day });
  w.npcMemory = compressMemory(w.npcMemory, s.day);
  // 同步入該 NPC 自己嘅 journal（裁決後事實先寫；傳聞入聽聞層）。
  const npc = s.npcs.find((n) => n.id === npcId);
  if (!npc) return;
  const mind = mindOf(s, npc);
  const heard = kind === "rumor";
  commitJournal(mind, {
    adjudicated: true, sourceKind: heard ? "heard" : "engine",
    day: s.day, turn: s.turn, layer: heard ? "heard" : "witnessed",
    kind, detail, source: heard ? "傳聞" : "親身經歷",
    reliability: heard ? 45 : 92, weight, about: ["player"],
  });
  if (kind === "grudge" || kind === "gratitude") {
    addCommitment(mind, {
      kind, detail, counterpartyId: "player",
      counterpartyName: s.playerName ?? "長風", day: s.day, weight,
    });
  }
  if (kind === "grudge") mind.mood = { label: "心存芥蒂", intensity: clamp(weight, 10, 90), sinceDay: s.day, cause: detail };
  if (kind === "gratitude") mind.mood = { label: "心懷感激", intensity: clamp(weight, 10, 80), sinceDay: s.day, cause: detail };
}

// ── NPC 獨立記憶：ensure / mindOf / spawn ─────────────────────────
// 每個 NPC（包括玩家決策新引出嘅全新 NPC）一登場就有完整人物卡、
// journal、關係帳、技能同 agenda；registry 防雙胞胎，離場有去向。
export function ensureNpcMinds(s: State): Record<string, NpcMind> {
  if (!s.npcMinds || typeof s.npcMinds !== "object") s.npcMinds = {};
  const w = ensureWorld(s);
  for (const npc of s.npcs) {
    const existing = s.npcMinds[npc.id];
    if (existing && existing.npcId === npc.id && Array.isArray(existing.journal)
      && Array.isArray(existing.skills) && existing.relations) {
      existing.whereabouts = npc.locationId;
      continue;
    }
    if (existing && existing.npcId === npc.id) {
      s.npcMinds[npc.id] = ensureMindShape(existing, npc, {
        day: s.day, turn: s.turn, playerName: s.playerName,
        peers: s.npcs.filter((n) => n.id !== npc.id),
      });
      continue;
    }
    s.npcMinds[npc.id] = createMind(npc, {
      day: s.day, turn: s.turn, playerName: s.playerName,
      peers: s.npcs.filter((n) => n.id !== npc.id),
      legacy: (w.npcMemory ?? []).filter((m) => m.npcId === npc.id),
    });
  }
  return s.npcMinds;
}
export function mindOf(s: State, npc: Npc): NpcMind {
  const minds = ensureNpcMinds(s);
  return minds[npc.id] as NpcMind;
}

const SPAWN_SURNAMES = ["陳", "林", "周", "吳", "鄭", "何", "羅", "梁", "宋", "唐", "韓", "馮", "于", "董", "蕭", "程"];
const SPAWN_GIVEN = ["阿福", "小翠", "老周", "阿珍", "阿貴", "小滿", "阿生", "翠蘭", "阿旺", "小石", "阿梅", "老吳", "阿強", "小菊", "阿海", "小萍", "阿順", "小雲", "阿平", "小虎"];
export function unusedNpcName(s: State, preferred?: string[]): string {
  const used = new Set(s.npcs.map((n) => n.name));
  const pool = preferred ?? SPAWN_GIVEN;
  const start = Math.floor(hash01(s.seed, "spawn-name", s.turn, s.npcs.length) * pool.length);
  for (let i = 0; i < pool.length; i++) {
    const name = pool[(start + i) % pool.length] as string;
    if (!used.has(name)) return name;
  }
  for (const sur of SPAWN_SURNAMES) {
    for (const given of SPAWN_GIVEN) {
      const name = sur + given.replace(/^[阿小老]/, "");
      if (!used.has(name)) return name;
    }
  }
  return `無名客${s.npcs.length + 1}`;
}

export interface SpawnSpec {
  id?: string; name?: string; role: string; locationId: string; realm: string;
  affinity: number; agenda: string; known: string; secret?: string;
  originKind: string; originCause: string;
}
// 新 NPC 生成：registry 查重（同 id/同名存活者唔生雙胞胎，回傳本人），
// 即時建完整 mind + 關係網位置，同場 NPC 各自 journal 記低新面孔。
export function spawnNpc(s: State, spec: SpawnSpec): { npc: Npc; created: boolean } {
  ensureNpcMinds(s);
  const name = spec.name ?? unusedNpcName(s);
  const existing = s.npcs.find((n) => !n.dead && (n.name === name || (spec.id && n.id === spec.id)));
  if (existing) return { npc: existing, created: false };
  let id = spec.id ?? `npc-${s.day}-${s.turn}-${s.npcs.length}`;
  if (s.npcs.some((n) => n.id === id)) id = `${id}-${s.npcs.length}`;
  const npc: Npc = {
    id, name, role: spec.role, locationId: spec.locationId, realm: spec.realm,
    affinity: clamp(spec.affinity, 0, 100), agenda: spec.agenda,
    known: spec.known, secret: spec.secret ?? "",
  };
  const peers = s.npcs.filter((n) => !n.dead);
  s.npcs.push(npc);
  const minds = ensureNpcMinds(s);
  minds[npc.id] = createMind(npc, {
    day: s.day, turn: s.turn, playerName: s.playerName, peers,
    originKind: spec.originKind, originCause: spec.originCause,
  });
  // 同場者各自記低（親歷層），並喺自己關係帳加呢個新面孔——
  // 唔在場嘅人唔會知，隔離由此成立。
  for (const peer of peers) {
    if (peer.locationId !== spec.locationId) continue;
    const pm = minds[peer.id];
    if (!pm) continue;
    commitJournal(pm, {
      adjudicated: true, sourceKind: "witness",
      day: s.day, turn: s.turn, layer: "witnessed", kind: "encounter",
      detail: `見到新面孔${name}（${spec.role}）來到此地`,
      source: "親眼所見", reliability: 90, weight: 18, about: [npc.id],
    });
    if (!pm.relations[npc.id]) {
      pm.relations[npc.id] = {
        targetId: npc.id, targetName: name, affinity: 25, trust: 20,
        fear: 0, respect: 10, hostility: 0, label: "新面孔", lastDay: s.day,
      };
    }
  }
  ledger(s, "npc-spawn", `${name}（${spec.role}）登場：${spec.originCause}`);
  return { npc, created: true };
}
export function addTrace(s: State, text: string) {
  const w = ensureWorld(s);
  w.worldTraces.unshift(`第${s.day}日：${text}`);
  w.worldTraces = w.worldTraces.slice(0, 30);
}
export function ensureAgendas(s: State): FactionAgenda[] {
  const w = ensureWorld(s);
  if (!Array.isArray(w.factionAgendas)) w.factionAgendas = [];
  for (const f of s.factions) {
    if (!w.factionAgendas.some((a) => a.faction === f.name)) {
      const goals = FACTION_GOALS[f.name] ?? ["擴充勢力", "招攬人才"];
      w.factionAgendas.push({
        faction: f.name,
        goal: goals[Math.floor(hash01(s.seed, "agenda", f.name) * goals.length)] as string,
        progress: Math.floor(hash01(s.seed, "agendap", f.name) * 40),
        stance: f.rel,
      });
    }
  }
  return w.factionAgendas;
}

export function playerCombatant(s: State): Combatant {
  const st = realmStats(s.realmIdx);
  return {
    name: s.playerName ?? "長風", realmIdx: s.realmIdx,
    hp: s.hp, maxHp: maxHpOf(s), mp: s.lingli, maxMp: maxLingliOf(s),
    atk: st.atk + s.weaponPower * 2, def: st.def + s.armorPower * 2,
    agi: st.agi + Math.floor(s.rootBone / 2), spi: st.spi + s.spirit, ins: s.wit,
    mercy: 0.3, intel: 2,
  };
}
export function artifactItem(s: State): Item | undefined {
  return s.inventory.find((i) => (i.kind === "神器" || i.kind === "仙器" || i.name.includes("神器"))
    && i.qty > 0 && (i.durability === undefined || i.durability > 0));
}
export function personalityFor(s: State, enemyName: string, npcId?: string): EnemyPersonality {
  const npcMap: Record<string, EnemyPersonality> = {
    shen: "cautious", lu: "arrogant", yanghai: "cautious", bai: "cautious",
    su: "cunning", hei: "cunning", zuzhang: "arrogant", cunzhang: "cautious",
  };
  if (npcId && npcMap[npcId]) return npcMap[npcId] as EnemyPersonality;
  if (/血煞門|妖狼|山豬|毒蛇|妖獸/.test(enemyName)) return "berserk";
  if (/散修|劫匪|嘍囉|山賊/.test(enemyName)) return "cunning";
  if (/石傀|傀儡/.test(enemyName)) return "cautious";
  const pool: EnemyPersonality[] = ["arrogant", "cautious", "cunning", "berserk"];
  return pool[Math.floor(hash01(s.seed, "personality", enemyName, npcId ?? "") * 4)] ?? "cautious";
}
export function spectatorsFor(locationId: string): number {
  const map: Record<string, number> = {
    town: 12, market: 16, qiyun: 14, sect: 18, clan: 10, village: 6,
    temple: 4, frontier: 3, forest: 1, herb: 0, mine: 2, secret: 0,
  };
  return map[locationId] ?? 2;
}
export function ensureCombatStats(s: State): void {
  if (!s.combat) return;
  const c = s.combat;
  const idx = c.enemyRealmIdx ?? Math.max(0, REALMS.indexOf(c.enemyRealm));
  c.enemyRealmIdx = idx;
  const st = realmStats(idx);
  if (c.round === undefined) c.round = 1;
  if (c.enemyMaxMp === undefined) { c.enemyMaxMp = st.mp; c.enemyMp = st.mp; }
  if (c.enemyMp === undefined) c.enemyMp = c.enemyMaxMp;
  if (c.enemyDef === undefined) c.enemyDef = st.def;
  if (c.enemyAgi === undefined) c.enemyAgi = st.agi;
  if (c.enemySpi === undefined) c.enemySpi = st.spi;
  if (c.enemyMercy === undefined) c.enemyMercy = c.npcId ? 0.6 : 0.05;
  if (c.enemyIntel === undefined) c.enemyIntel = c.npcId ? 2 : 1;
  if (!c.cooldowns) c.cooldowns = {};
  if (!c.statuses) c.statuses = [];
  if (!c.prep) c.prep = {};
  if (c.shieldPool === undefined) c.shieldPool = 0;
  if (c.allyHp === undefined) c.allyHp = 0;
  if (!c.log) c.log = [];
  if (c.itemsUsed === undefined) c.itemsUsed = 0;
  // 戰鬥 engine 欄位（舊存檔中途入戰都補得返，唔改現有氣血/回合）
  if (!c.personality) c.personality = personalityFor(s, c.enemyName, c.npcId);
  if (!c.parts) {
    const oldWound = c.prep?.enemyInjured ? "leg_L" as PartId
      : hash01(s.seed, "oldwound", c.enemyName, c.npcId ?? "") < 0.18
        ? (hash01(s.seed, "oldwoundpart", c.enemyName) < 0.5 ? "leg_L" as PartId : "arm_R" as PartId)
        : undefined;
    c.parts = initialParts(c.enemyMaxHp, {
      hasArtifact: idx >= 10 || Boolean(c.npcId),
      hasMount: /騎|戰馬|坐騎/.test(c.enemyName),
      oldWoundPart: oldWound,
      knownParts: c.prep?.info ? ["leg_L", "dantian"] : [],
    });
  }
  if (!c.playerParts) c.playerParts = initialParts(maxHpOf(s), { hasArtifact: Boolean(artifactItem(s)) });
  if (c.poiseMax === undefined) c.poiseMax = poiseMaxFor(idx);
  if (c.poise === undefined) c.poise = c.poiseMax;
  if (c.playerPoiseMax === undefined) c.playerPoiseMax = poiseMaxFor(s.realmIdx);
  if (c.playerPoise === undefined) c.playerPoise = c.playerPoiseMax;
  if (c.charge === undefined) c.charge = 0;
  if (c.combo === undefined) c.combo = 0;
  if (c.defiance === undefined) c.defiance = 0;
  if (c.hype === undefined) c.hype = 0;
  if (c.hypeTier === undefined) c.hypeTier = 0;
  if (c.spectators === undefined) c.spectators = spectatorsFor(s.locationId);
  if (c.morale === undefined) c.morale = 100;
  if (c.gaugeMax === undefined) c.gaugeMax = gaugeMaxFor(s.realmIdx, playerCombatant(s).agi);
  if (c.gauge === undefined) c.gauge = Math.round(c.gaugeMax / 2);
  if (c.enemyGaugeMax === undefined) c.enemyGaugeMax = gaugeMaxFor(idx, c.enemyAgi ?? st.agi);
  if (c.enemyGauge === undefined) c.enemyGauge = Math.round(c.enemyGaugeMax / 2);
  if (c.enemyCombo === undefined) c.enemyCombo = 0;
  if (c.enemyCharge === undefined) c.enemyCharge = 0;
  if (c.partStreak === undefined) c.partStreak = 0;
  if (!c.eventsLast) c.eventsLast = [];
  if (!c.timeline) {
    c.timeline = {
      first: "未定", phase: "先手",
      playerSpeed: playerCombatant(s).agi, enemySpeed: c.enemyAgi ?? st.agi,
    };
  }
}
export function enemyCombatant(s: State): Combatant {
  ensureCombatStats(s);
  const c = s.combat as Combat;
  return {
    name: c.enemyName, realmIdx: c.enemyRealmIdx ?? 0,
    hp: c.enemyHp, maxHp: c.enemyMaxHp, mp: c.enemyMp ?? 0, maxMp: c.enemyMaxMp ?? 0,
    atk: c.enemyAtk, def: c.enemyDef ?? 0, agi: c.enemyAgi ?? 10, spi: c.enemySpi ?? 5,
    ins: 10, mercy: c.enemyMercy ?? 0.3, intel: c.enemyIntel ?? 1,
  };
}


// 舊存檔補預設值（只補缺失欄位，唔改任何現有數值/物品）
export function normalizeState(s: State): State {
  if (typeof s.alchemyProf !== "number") s.alchemyProf = 0;
  if (typeof s.forgeProf !== "number") s.forgeProf = 0;
  if (!Array.isArray(s.knownRecipes)) s.knownRecipes = [];
  if (!s.talkLog || typeof s.talkLog !== "object") s.talkLog = {};
  if (!s.playerName) s.playerName = "長風";
  if (!s.templateId) s.templateId = "sect";
  if (!s.companionId) s.companionId = "yanghai";
  if (s.yanghaiMode !== "companion" && s.yanghaiMode !== "private" && s.yanghaiMode !== "solo") {
    // 現有存檔預設保持原狀：揚海同行者=同行＋私聊；其餘=只私聊（私聊入口一直存在）。
    s.yanghaiMode = s.companionId === "yanghai" ? "companion" : "private";
    // 舊棲雲院 alternate/獨行存檔入面揚海本來就喺世界出場，保留到玩家親自改設定為止。
    s.yanghaiWorldLegacy = s.templateId === "sect" && s.companionId !== "yanghai"
      && s.npcs.some((n) => n.id === "yanghai");
  }
  if (!s.style) s.style = "清簡";
  if (!s.guidance) s.guidance = "標準";
  if (!s.tone) s.tone = "daily";
  if (!s.difficulty) s.difficulty = "標準";
  if (!s.pace) s.pace = "標準";
  if (!Array.isArray(s.talents)) s.talents = [];
  if (!Array.isArray(s.flaws)) s.flaws = [];
  if (!s.modifiers || typeof s.modifiers !== "object") s.modifiers = {};
  if (!Array.isArray(s.knownFacts)) s.knownFacts = [];
  if (!Array.isArray(s.customMoves)) s.customMoves = [];
  // 交談 engine 舊存檔補預設：由現有好感推導信任/敬重，唔改任何現有數值。
  if (!s.social || typeof s.social !== "object") s.social = {};
  for (const n of s.npcs) {
    s.social[n.id] = ensureSocialShape(s.social[n.id], n.affinity);
  }
  if (s.dialogue !== null && s.dialogue !== undefined
    && (typeof s.dialogue !== "object" || !s.npcs.some((n) => n.id === s.dialogue?.npcId))) {
    s.dialogue = null;
  }
  if (s.dialogue === undefined) s.dialogue = null;
  if (!s.reputation || typeof s.reputation !== "object") {
    s.reputation = { honest: 50, fraud: 20, ruthless: 10, generous: 30 };
  }
  if (!Array.isArray(s.customLines)) s.customLines = [];
  if (s.combat) ensureCombatStats(s);
  if (typeof s.stallTurns !== "number") s.stallTurns = 0;
  ensureWorld(s);
  // 舊存檔救援：同行者俾舊版移動邏輯 stranded 喺原地（石頭消失事故），
  // 補一條去向痕跡交代佢喺邊，唔靜靜雞唔見；唔擅自搬人。
  {
    const companion = companionNpc(s);
    if (companion && companion.locationId !== s.locationId) {
      const compLoc = s.locations.find((l) => l.id === companion.locationId)?.name ?? "別處";
      const trace = `${companion.name}而家喺${compLoc}——返去${compLoc}可以搵返佢`;
      if (!ensureWorld(s).worldTraces.some((t) => t.includes(trace))) addTrace(s, trace);
    }
  }
  ensureNpcMinds(s);
  ensureMapState(s);
  ensureCombatStats(s);
  if (s.hp > maxHpOf(s)) s.hp = maxHpOf(s);
  if (s.lingli > maxLingliOf(s)) s.lingli = maxLingliOf(s);
  for (const item of s.inventory) {
    if (!item.canonicalKey) {
      item.canonicalKey = canonicalItemKey(item.kind, item.tier ?? 1, item.effects ?? []);
    }
    if (!item.source) item.source = "舊存檔入帳";
  }
  return s;
}
export const modOf = (s: State, key: string, def = 1) => s.modifiers?.[key] ?? def;
export function yanghaiModeOf(s: State): YanghaiMode {
  if (s.yanghaiMode === "companion" || s.yanghaiMode === "private" || s.yanghaiMode === "solo") return s.yanghaiMode;
  return s.companionId === "yanghai" || !s.companionId ? "companion" : "private";
}
// 揚海係咪喺世界內出場（同行模式，或未改設定嘅舊棲雲院存檔）。
export function yanghaiInWorld(s: State): boolean {
  return yanghaiModeOf(s) === "companion" || s.yanghaiWorldLegacy === true;
}
export function effectiveCompanionId(s: State): string {
  const mode = yanghaiModeOf(s);
  if (mode === "companion") return "yanghai";
  if (mode === "solo") return "solo";
  return !s.companionId || s.companionId === "yanghai" ? "solo" : s.companionId;
}
export function visibleNpcs(s: State): Npc[] {
  const mode = yanghaiModeOf(s);
  return s.npcs.filter((n) => {
    if (n.dead) return false;
    if (n.id === "yanghai") return yanghaiInWorld(s);
    // 完全獨行同時取消同行者：原同行者唔出場（狀態保留，改返設定即恢復）。
    if (mode === "solo" && n.id === s.companionId) return false;
    return true;
  });
}
export function companionName(s: State): string {
  const id = effectiveCompanionId(s);
  if (id === "solo") return "";
  return s.npcs.find((n) => n.id === id)?.name ?? (id === "yanghai" ? "揚海" : "");
}
// 同行者跟隨移動：玩家去邊，同行者（石頭/揚海/阿芷等）跟到邊，
 // 唔可以靜靜雞留喺原地消失。分開咗嘅同行者留痕跡講明去向，
 // 返去嗰度搵得返。（2026-12-24 實例：山村開局石頭唔見咗——
 // 根源係 travel 只改玩家 locationId，同行者從來唔跟，冇事實交代。）
export function companionNpc(s: State): Npc | undefined {
  const id = effectiveCompanionId(s);
  if (id === "solo") return undefined;
  return s.npcs.find((n) => n.id === id && !n.dead);
}
export function relocatePlayer(s: State, destId: string, facts?: string[]): void {
  const prev = s.locationId;
  const companion = companionNpc(s);
  s.locationId = destId;
  // 室內被劇情/travel 搬走：自動出屋，唔卡死喺 interior
  if (destId !== prev && s.map2d?.interior) s.map2d.interior = null;
  if (!companion || destId === prev) return;
  const destName = s.locations.find((l) => l.id === destId)?.name ?? destId;
  if (companion.locationId === prev) {
    companion.locationId = destId;
    facts?.push(`${companion.name}跟你一齊嚟到${destName}`);
  } else if (companion.locationId !== destId) {
    const compLoc = s.locations.find((l) => l.id === companion.locationId)?.name ?? "別處";
    const trace = `${companion.name}留喺${compLoc}，冇跟你去${destName}——返去${compLoc}可以搵返佢`;
    if (!ensureWorld(s).worldTraces.some((t) => t.includes(trace))) addTrace(s, trace);
    facts?.push(trace);
  }
}
export function ensureYanghaiNpc(s: State): Npc {
  let y = s.npcs.find((n) => n.id === "yanghai");
  if (!y) {
    y = {
      id: "yanghai", name: "揚海", role: "青梅竹馬", locationId: s.locationId,
      realm: s.rootTested || s.realmIdx >= 1 ? "練氣一層" : "凡人", affinity: 80,
      agenda: "與你同行，不想與你分開",
      known: "與你一同長大，知道你有時會說些不屬於這個年紀的話，但從不追問",
      secret: "她的靈根資質其實比表面更高，連她自己也不知道",
    };
    s.npcs.push(y);
  }
  y.locationId = s.locationId;
  return y;
}
// 改揚海設定：只改出場/私聊入口，唔刪私聊歷史、唔派獎勵、唔返還命格點。
export function setYanghaiMode(s: State, mode: YanghaiMode): void {
  s.yanghaiMode = mode;
  s.yanghaiWorldLegacy = false;
  if (mode === "companion") ensureYanghaiNpc(s);
}
// 揚海唔喺世界出場時，引擎事實/公開文字唔准提佢個名。
export function scrubYanghaiText(s: State, text: string): string {
  if (yanghaiInWorld(s) || !text.includes("揚海")) return text;
  const companion = companionName(s);
  if (companion && companion !== "揚海") return text.split("揚海").join(companion);
  return text
    .split("同揚海一齊").join("")
    .split("與揚海一起").join("")
    .split("以揚海為錨").join("以本心為錨")
    .split("揚海等你決定").join("眾人等你決定")
    .split("揚海捉住你隻手，").join("")
    .split("揚海喺你身邊，").join("")
    .split("揚海在你身邊").join("你獨自一人")
    .split("揚海守咗你成晚").join("鎮上的人守咗你成晚")
    .split("揚海扶你返去養傷").join("你自己撐住返去養傷")
    .split("揚海陪你留低").join("你獨自留低")
    .split("揚海").join("身邊的人");
}
export const maxQiState = (s: State) => Math.max(10, Math.round(maxQiOf(s.realmIdx) * modOf(s, "qiCapMult")));

// 未測靈根經脈未通，真氣封頂，唔可以靠打坐/食丹繞過測靈根
const UNTESTED_QI_CAP = 10;
function addQi(s: State, gain: number): number {
  const cap = s.rootTested ? maxQiState(s) : UNTESTED_QI_CAP;
  const before = s.qi;
  s.qi = clamp(s.qi + gain, 0, cap);
  return s.qi - before;
}
function npcReaction(s: State, facts: string[]) {
  const present = npcAt(s);
  const y = present.find((n) => n.id === "yanghai");
  const shen = present.find((n) => n.id === "shen");
  if (shen) facts.push("沈長老喺旁邊搖頭：未測靈根、未入門，呢啲事急唔嚟，先過咗聽日嗰關");
  else if (y) facts.push("揚海拉住你衣袖，細聲勸你唔好亂嚟，驚你整傷自己");
  else if (present[0]) facts.push(`${present[0].name}喺旁邊睇住，神色古怪，顯然覺得你未夠火候`);
}

const ROOT_TABLE: { name: string; mult: number; weight: number; note: string }[] = [
  { name: "變異雷靈根", mult: 2.2, weight: 6, note: "雷光纏身，千年難遇" },
  { name: "天靈根（水）", mult: 2.0, weight: 10, note: "單一水靈根，純淨無瑕" },
  { name: "雙靈根（金火）", mult: 1.5, weight: 24, note: "金火相生，適合劍道同煉器" },
  { name: "三靈根（木土水）", mult: 1.15, weight: 32, note: "資質中上，勝在均衡" },
  { name: "四靈根（偽靈根）", mult: 0.85, weight: 20, note: "資質平平，要靠勤力同機緣補" },
  { name: "五靈根（廢靈根）", mult: 0.6, weight: 8, note: "五行俱全卻互相拖累——但前世記憶或者係另一條路" },
];
function rollRoot(s: State) {
  const total = ROOT_TABLE.reduce((a, r) => a + r.weight, 0);
  let x = rand(s) * total;
  for (const r of ROOT_TABLE) { x -= r.weight; if (x <= 0) return r; }
  return ROOT_TABLE[3] as (typeof ROOT_TABLE)[number];
}

export function newGame(seed: number): State {
  const s: State = {
    version: 1, seed, rng: 0, turn: 0,
    day: 1, hourIdx: 10, locationId: "qiyun",
    realmIdx: 0, qi: 0, hp: 100, lingli: 30,
    stones: 30, fame: 0, heart: 10, wanted: 0,
    rootBone: 8, wit: 14, spirit: 10, luck: 10,
    rootName: "", rootMult: 1, rootTested: false, yanghaiRoot: "",
    sect: "未拜師", title: "青石鎮少年",
    inventory: [
      { id: "i1", name: "乾糧", kind: "食物", qty: 2, desc: "揚海塞俾你嘅，仲帶住體溫", power: 0 },
      { id: "i2", name: "前世玉佩", kind: "信物", qty: 1, desc: "轉生時跟住你嘅玉佩，偶爾發熱，好似藏住啲咩", power: 0 },
      { id: "i3", name: "靈草", kind: "材料", qty: 2, desc: "後山採嘅普通靈草，煉丹材料", power: 0 },
    ],
    skills: [{ id: "s1", name: "破軍拳", desc: "前世記憶入面嘅拳法，凡人之軀都使得出三分威力", power: 12, cost: 6, grade: "黃階", custom: false }],
    techniques: ["《引氣訣》殘篇（前世記憶）"],
    weaponName: "木劍", weaponPower: 2, armorName: "粗布衣", armorPower: 1,
    npcs: [
      { id: "yanghai", name: "揚海", role: "青梅竹馬", locationId: "qiyun", realm: "凡人", affinity: 80, agenda: "聽日同你一齊測靈根，唔想同你分開", known: "同你一齊大，知你有時會講啲唔屬於呢個年紀嘅說話，但從來唔追問", secret: "佢靈根資質其實比表面睇落高，連佢自己都唔知" },
      { id: "shen", name: "沈長老", role: "棲雲院院主", locationId: "qiyun", realm: "築基後期", affinity: 20, agenda: "主持測靈根，為青嵐宗物色苗子", known: "喺青石鎮德高望重，測靈根由佢主持", secret: "佢年輕時欠青嵐宗一個人情，今年必須交到好苗子" },
      { id: "lu", name: "陸青崖", role: "青嵐宗使者", locationId: "town", realm: "築基初期", affinity: 10, agenda: "嚟青石鎮接引新弟子，暗中觀察邊個值得栽培", known: "青嵐宗派嚟嘅使者，劍眉星目，唔多說話", secret: "佢奉命留意一個帶住特殊玉佩嘅少年——就係你" },
      { id: "su", name: "蘇三娘", role: "坊市老闆娘", locationId: "market", realm: "練氣七層", affinity: 30, agenda: "做生意，順便收集修仙界消息賣俾識貨嘅人", known: "坊市百曉生，咩消息都買得到，睇你出唔出得起價", secret: "佢其實係散修盟嘅眼線" },
      { id: "bai", name: "白芷", role: "藥谷醫修", locationId: "herb", realm: "練氣九層", affinity: 25, agenda: "採藥煉丹，缺靈草，邊個幫佢佢就欠邊個人情", known: "藥谷出嚟嘅醫修，心地好，成日缺靈草", secret: "佢喺研製一種可以修補靈根嘅丹藥，未成功" },
      { id: "hei", name: "黑市客", role: "來歷不明嘅散修", locationId: "market", realm: "練氣八層", affinity: 0, agenda: "兜售來歷不明嘅功法殘頁，專搵心急嘅後生仔", known: "坊市角落戴斗笠嘅人，賣嘅嘢平但唔保證真", secret: "佢啲功法殘頁有一頁係真嘅上古傳承，連佢自己都唔知" },
    ],
    locations: [
      { id: "qiyun", name: "棲雲院", desc: "青石鎮邊嘅書院，院中古松下就係測靈根嘅石台", danger: 0, aura: 1.1, discovered: true },
      { id: "town", name: "青石鎮", desc: "你同揚海長大嘅小鎮，街坊鄰里，煙火氣十足", danger: 0, aura: 0.8, discovered: true },
      { id: "market", name: "坊市", desc: "散修同商販聚集嘅集市，靈草丹藥功法殘頁咩都有", danger: 1, aura: 1.0, discovered: true },
      { id: "forest", name: "後山妖獸林", desc: "鎮後嘅深山老林，有妖獸出沒，亦有靈草靈木", danger: 3, aura: 1.3, discovered: true },
      { id: "herb", name: "靈藥谷", desc: "霧氣繚繞嘅山谷，藥香撲鼻，白芷成日喺度採藥", danger: 1, aura: 1.4, discovered: true },
      { id: "sect", name: "青嵐宗山門", desc: "雲霧繚繞嘅仙山，青嵐宗所在，凡人止步", danger: 0, aura: 1.8, discovered: true },
      { id: "mine", name: "廢棄礦洞", desc: "早年挖玄鐵嘅礦洞，傳聞深處仲有礦脈，亦有唔乾淨嘅嘢", danger: 4, aura: 0.9, discovered: false },
      { id: "secret", name: "雲海秘境", desc: "傳說中百年一開嘅上古秘境，冇人知入口喺邊", danger: 6, aura: 2.5, discovered: false },
    ],
    factions: [
      { name: "青嵐宗", rel: 0 }, { name: "血煞門", rel: 0 },
      { name: "坊市商會", rel: 10 }, { name: "散修盟", rel: 0 },
    ],
    quests: [{ id: "main", title: "測靈根前夕", desc: "聽日辰時，棲雲院石台測靈根。揚海喺你身邊，命運即將揭盅。", status: "進行中" }],
    rumors: [], growthLog: ["世界初開：青石鎮、棲雲院、坊市、後山妖獸林、靈藥谷、青嵐宗山門已鎖定"],
    combat: null, pending: null,
    stagnation: 0, fortuneAt: 7, memoryFragments: 0, flags: {},
    alchemyProf: 0, forgeProf: 0, knownRecipes: [], talkLog: {},
    companionId: "yanghai", yanghaiMode: "companion", yanghaiWorldLegacy: false,
    world: createWorld(seed),
  };
  const root = rollRoot(s);
  s.rootName = root.name; s.rootMult = root.mult;
  s.yanghaiRoot = pick(s, ["天靈根（木）", "雙靈根（水木）", "天靈根（木）", "三靈根（木火土）"], "雙靈根（水木）");
  s.hp = maxHpOf(s); s.lingli = maxLingliOf(s);
  return s;
}

export const OPENING = `夜色浸住棲雲院嘅古松，石台上嘅測靈石喺月光下泛住淡淡青光。聽日辰時，你同揚海就要企上呢個台，俾成個青石鎮嘅人睇住，揭開各自嘅靈根。

揚海挨住你坐喺石階上，晃住對腳，忽然細聲講：「長風，你驚唔驚呀？如果我測出嚟冇靈根，你入咗仙門，係咪就唔返嚟啦？」

你冇即刻答。胸口嗰塊前世玉佩微微發熱——你帶住上一世嘅記憶轉生到呢度，見過修仙界嘅腥風血雨，亦知道靈根唔係一切。但呢一世，你想行一條唔同嘅路，仲想護住身邊呢個人。

鎮上嘅燈火一盞盞熄咗。聽日，命運揭盅。`;

const ENEMIES: { name: string; atk: number; hp: number; loot: string }[] = [
  { name: "赤眼妖狼", atk: 8, hp: 45, loot: "妖獸內丹" },
  { name: "鐵背山豬", atk: 10, hp: 70, loot: "妖獸內丹" },
  { name: "青鱗毒蛇", atk: 12, hp: 38, loot: "靈草" },
  { name: "血煞門嘍囉", atk: 14, hp: 80, loot: "靈石袋" },
  { name: "礦洞石傀", atk: 16, hp: 110, loot: "玄鐵礦" },
  { name: "築基期散修劫匪", atk: 24, hp: 160, loot: "靈石袋" },
];

export function mercyOfNpc(npc: Npc): number {
  if (npc.mercy !== undefined) return npc.mercy;
  const table: Record<string, number> = {
    shen: 0.95, lu: 0.85, yanghai: 1, bai: 0.95, su: 0.8, hei: 0.7,
    zuzhang: 0.7, erbo: 0.6, shizhang: 0.6, cunzhang: 0.9,
  };
  return table[npc.id] ?? 0.5;
}
function startCombat(s: State, facts: string[], dangerBoost = 0, npc?: Npc) {
  const loc = locOf(s);
  const w = ensureWorld(s);
  let enemyName: string, enemyRealmIdx: number, lootName: string, npcId: string | undefined;
  let hpMult = 1, atkMult = 1;
  if (npc) {
    enemyName = npc.name;
    enemyRealmIdx = Math.max(0, REALMS.indexOf(npc.realm));
    lootName = "靈石袋";
    npcId = npc.id;
    if (npc.injured) { hpMult = 0.55; atkMult = 0.8; }
    // NPC 自己嘅戰鬥技能影響攻勢（有界，境界壓制照舊）。
    const skillBonus = combatSkillBonus(mindOf(s, npc));
    atkMult *= skillBonus.mult;
    if (skillBonus.skillName) {
      facts.push(`${npc.name}施展【${skillBonus.skillName}】（${skillLevelLabel(bestSkill(mindOf(s, npc), "combat")?.level ?? 1)}），攻勢凌厲了幾分`);
    }
    commitJournal(mindOf(s, npc), {
      adjudicated: true, sourceKind: "engine",
      day: s.day, turn: s.turn, layer: "witnessed", kind: "combat",
      detail: `與${s.playerName ?? "長風"}交手`, source: "親身經歷",
      reliability: 95, weight: 40, about: ["player"],
    });
  } else {
    const tier = clamp(Math.floor((loc.danger + dangerBoost + s.realmIdx) / 3), 0, ENEMIES.length - 1);
    const base = ENEMIES[clamp(tier + roll(s, 0, 1), 0, ENEMIES.length - 1)] ?? (ENEMIES[0] as (typeof ENEMIES)[number]);
    enemyName = base.name;
    lootName = base.loot;
    enemyRealmIdx = clamp(s.realmIdx + roll(s, -1, 1) + Math.floor(dangerBoost / 2), 0, REALMS.length - 1);
    // 妖獸/劫匪個體差異：血量攻擊喺境界基準 ±25%
    hpMult = (base.hp / 80) * (0.85 + rand(s) * 0.3);
    atkMult = (base.atk / 14) * (0.85 + rand(s) * 0.3);
    if (enemyName.includes("血煞門")) atkMult *= 1.25;
  }
  const st = realmStats(enemyRealmIdx);
  const art = artifactItem(s);
  const prep: Prep = { ...w.prepNext, artifactTier: art ? (art.tier ?? 3) : w.prepNext.artifactTier };
  const hpFrac = w.prepNext.enemyHpFrac;
  w.prepNext = {};
  const enemyMaxHp = Math.max(20, Math.round(st.hp * hpMult * modOf(s, "enemyMult")));
  s.combat = {
    enemyName,
    enemyHp: hpFrac ? Math.round(enemyMaxHp * hpFrac) : enemyMaxHp,
    enemyMaxHp,
    enemyAtk: Math.max(3, Math.round(st.atk * atkMult * modOf(s, "enemyMult"))),
    enemyRealm: realmName(enemyRealmIdx),
    enemyRealmIdx,
    lootName,
    npcId,
    round: 1,
    enemyMp: st.mp, enemyMaxMp: st.mp,
    enemyDef: st.def, enemyAgi: st.agi, enemySpi: st.spi,
    enemyMercy: npc ? mercyOfNpc(npc) : enemyName.includes("血煞門") ? 0 : 0.05,
    enemyIntel: npc ? 2 : enemyName.includes("散修") || enemyName.includes("嘍囉") ? 2 : 1,
    cooldowns: {}, statuses: prep.poison ? [{ id: "poison", turns: 5, sourceTier: s.realmIdx + (art ? 4 : 0) }] : [], prep,
    shieldPool: prep.formation ? Math.min(Math.round(maxHpOf(s) * 0.55), 240) + (prep.artifactTier ?? 0) * 110 : 0,
    allyHp: prep.ally ? Math.round(maxHpOf(s) * 0.5) : 0,
    log: [], itemsUsed: 0,
  };
  const prepNotes = [
    prep.formation ? "陣法已布" : "", prep.ambush ? "你佔先手偷襲" : "",
    prep.ally ? "盟友在側" : "", prep.poison ? "毒已備好" : "",
    prep.burnLifespan ? "壽元燃燒中" : "", prep.info ? "已知對方弱點" : "",
  ].filter(Boolean).join("、");
  ensureCombatStats(s);
  const pers = s.combat.personality ?? "cautious";
  const crowd = (s.combat.spectators ?? 0) > 0 ? `，圍觀者約 ${s.combat.spectators} 人` : "，四下無人圍觀";
  const intelNote = prep.info ? "。事前情報已確認對方左腳與丹田兩處弱點" : "。對方弱點未明，可觀察試探";
  // 具名 NPC 性格標籤同交談一致（陸青崖係自尊心重忠誠固執，唔係狂妄）
  const persLabel = npc
    ? traitPhraseOf(npc)
    : PERSONALITY_LABELS[pers];
  facts.push(`遭遇敵人：${enemyName}（${s.combat.enemyRealm}，性格${persLabel}，氣血 ${s.combat.enemyHp}/${enemyMaxHp}，攻擊 ${s.combat.enemyAtk}），戰鬥開始${prepNotes ? `（${prepNotes}）` : ""}${crowd}${intelNote}`);
  ledger(s, "combat_start", `${enemyName} ${s.combat.enemyRealm}`);
}

// 境界差距：正數 = 敵人高過玩家。>=10 天塹秒殺，>=5 碾壓重傷，
// 3-4 明顯劣勢，<=-5 玩家碾壓對方。同境界正常戰鬥唔受影響。
export function realmGap(s: State): number {
  if (!s.combat) return 0;
  const idx = s.combat.enemyRealmIdx ?? Math.max(0, REALMS.indexOf(s.combat.enemyRealm));
  return idx - s.realmIdx;
}

// 敗北結算入帳：邊個打敗你，決定你點收場。
// 沈長老念舊情留一命廢修為逐出、陸青崖留一命廢修為、揚海收手、
// 白芷留命、蘇三娘/黑市客搶靈石留命、血煞門真殺、妖獸重傷昏迷。
function resolveDefeat(s: State, facts: string[]) {
  const enemyName = s.combat?.enemyName ?? "敵人";
  const npcId = s.combat?.npcId;
  s.combat = null;
  if (enemyName.includes("血煞門")) {
    s.hp = 0; s.qi = 0; s.flags.dead = true;
    addRumor(s, "長風死於血煞門之手，青石鎮一片死寂");
    facts.push("血煞門唔留活口。最後一擊落下，你眼前一黑，意識沉入無邊黑暗——長風，死了");
    s.pending = {
      id: "death-choice", title: "身死道消",
      desc: "你已經死了。修仙之路到此為止，除非天道回朔，或者重新嚟過。",
      options: [
        { id: "rollback", label: "回朔上一回合" },
        { id: "restart", label: "重新開局" },
      ],
    };
    return;
  }
  if (npcId) {
    // 敗北損失按身家比例計，唔好一鋪清袋；揚海收手唔取分文。
    // 每筆損失事實都要講明去向，唔准淨係「唔見咗」等敘事自行作解釋。
    const rate = npcId === "yanghai" ? 0 : npcId === "bai" ? 0.15 : npcId === "shen" || npcId === "lu" ? 0.2 : 0.35;
    const lost = rate === 0 ? 0 : Math.min(s.stones, 200, Math.round(s.stones * rate) + roll(s, 0, 5));
    s.stones -= lost;
    const scattered = lost > 0 ? `錢袋散落，唔見咗 ${lost} 靈石，搵唔返` : "錢袋尚在";
    s.hp = 1; s.qi = 0; s.lingli = 0;
    s.flags.nearDeath = true;
    if (npcId === "shen" || npcId === "lu") {
      const beforeRealm = realmName(s.realmIdx);
      if (s.realmIdx > 1) s.realmIdx = 1;
      const expelled = s.sect.includes("青嵐宗");
      if (expelled) { s.sect = "被逐出青嵐宗"; s.title = "逐出宗門之人"; }
      const hadCultivation = beforeRealm !== "凡人" && beforeRealm !== "練氣一層";
      facts.push(npcId === "shen"
        ? hadCultivation || expelled
          ? `沈長老一掌拍散你嘅真氣，終究念住睇你大嘅舊情，留你一命：「廢你修為，逐出師門，好自為之。」你境界跌回${realmName(s.realmIdx)}（原${beforeRealm}），真氣散盡，瀕死倒地，${scattered}${expelled ? "，青嵐宗弟子身份被褫奪" : ""}`
          : `沈長老一掌將你拍到瀕死，終究念住睇你大嘅舊情，留你一命：「未入門就敢向老夫出手？逐出棲雲院，好自為之。」你真氣散盡，瀕死倒地，${scattered}`
        : hadCultivation || expelled
          ? `陸青崖劍氣封住你經脈，冷冷收劍留你一命。修為被廢，境界跌回${realmName(s.realmIdx)}（原${beforeRealm}），瀕死倒地，${scattered}${expelled ? "，被逐出青嵐宗" : ""}`
          : `陸青崖一劍封住你經脈，冷冷收劍留你一命。你真氣散盡，瀕死倒地，${scattered}`);
    } else if (npcId === "yanghai") {
      facts.push("揚海收住手，眼淚跌落嚟：「長風，你點解要咁對我？」你重傷瀕死倒地，佢終究冇落殺手");
    } else if (npcId === "bai") {
      facts.push(lost > 0 ? `白芷制住你，餵你一粒保命丹留你一命。你瀕死倒地，佢取走 ${lost} 靈石作藥費，欠佢一條命` : "白芷制住你，餵你一粒保命丹留你一命。你瀕死倒地，欠佢一條命");
    } else {
      facts.push(lost > 0 ? `${enemyName}搜走你身上 ${lost} 靈石，留你一條命喺度自生自滅。你瀕死倒地，真氣散盡` : `${enemyName}搜遍你全身，冇靈石可搶，留你一條命喺度自生自滅。你瀕死倒地，真氣散盡`);
    }
    addRumor(s, `長風挑釁${enemyName}被打到瀕死，修為大損`);
    s.pending = {
      id: "near-death", title: "瀕死",
      desc: "你重傷瀕死，修為大損。接受後果繼續行落去，定係回朔/重開？",
      options: [
        { id: "accept-fate", label: "接受後果，繼續修行" },
        { id: "rollback", label: "回朔上一回合" },
        { id: "restart", label: "重新開局" },
      ],
    };
    return;
  }
  const lost = Math.min(s.stones, 150, Math.round(s.stones * 0.2) + roll(s, 0, 3));
  s.stones -= lost;
  s.hp = Math.round(maxHpOf(s) * 0.3);
  s.day += 1; s.hourIdx = 3;
  facts.push(lost > 0
    ? `你重傷昏迷，被人抬返青石鎮，瞓咗一日一夜先醒。昏迷時錢袋散落林中，加上醫藥同抬你返嚟嘅酬謝，一共唔見咗 ${lost} 靈石，搵唔返。揚海守咗你成晚，眼睛都腫晒`
    : "你重傷昏迷，被人抬返青石鎮，瞓咗一日一夜先醒，錢袋尚在。揚海守咗你成晚，眼睛都腫晒");
  relocatePlayer(s, "town", facts);
  addRumor(s, "長風喺野外重傷昏迷，被人抬返鎮上");
}

// ── 戰鬥 engine 結算 ────────────────────────────────────────────────
// 全部數值由引擎裁決：部位/破防/連招/逆勢/底牌/反應槽/性格 AI。
// 爽點係 engine event，模板爽句即時入 facts，LLM 敘事異步補上唔阻塞。
export interface CombatEvent { code: CombatEventCode; line: string }
function pushEvent(
  s: State, events: CombatEvent[], code: CombatEventCode, partLabel = "",
): void {
  if (!s.combat) return;
  const c = s.combat;
  events.push({
    code,
    line: combatEventLine(code, s.playerName ?? "長風", c.enemyName, partLabel),
  });
  if ((c.spectators ?? 0) > 0) {
    c.hype = Math.min(120, (c.hype ?? 0) + hypeGainFor(code));
    const tier = (c.hype ?? 0) >= 100 ? 3 : (c.hype ?? 0) >= 70 ? 2 : (c.hype ?? 0) >= 40 ? 1 : 0;
    if (tier > (c.hypeTier ?? 0)) {
      c.hypeTier = tier;
      events.push({
        code: "CROWD_ROAR",
        line: combatEventLine("CROWD_ROAR", s.playerName ?? "長風", c.enemyName),
      });
    }
  }
}
function sortedEventLines(events: CombatEvent[]): string[] {
  const seen = new Set<string>();
  return [...events]
    .sort((a, b) => EVENT_PRIORITY[b.code] - EVENT_PRIORITY[a.code])
    .filter((e) => e.line && !seen.has(e.code) && (seen.add(e.code), true))
    .slice(0, 3)
    .map((e) => `【爽點】${e.line}`);
}

// 敵人部位受創：知識揭示 + 階梯事實 + 護弱點反應
function noteEnemyPartHit(
  s: State, facts: string[], events: CombatEvent[], partId: PartId,
  stageBefore: string, stageAfter: string, partDmg: number,
): void {
  if (!s.combat?.parts) return;
  const c = s.combat;
  const part = c.parts?.[partId];
  if (!part || partDmg <= 0) return;
  if (part.knowledge < 1) {
    part.knowledge = 1;
    facts.push(`試探有效：${c.enemyName}${PART_LABELS[partId]}似乎是弱點（疑似，未確認）`);
    pushEvent(s, events, "WEAKNESS_FOUND", PART_LABELS[partId]);
  } else if (part.knowledge === 1 && (part.hits ?? 0) >= 2) {
    part.knowledge = 2;
    facts.push(`弱點確認：${c.enemyName}${PART_LABELS[partId]}耐久與護甲已被你摸清`);
  }
  if (stageAfter !== stageBefore && stageAfter !== "healthy") {
    const code: CombatEventCode = stageAfter === "severed" ? "PART_SEVERED"
      : stageAfter === "crippled" ? "PART_CRIPPLED" : "PART_DAMAGED";
    facts.push(`${c.enemyName}${PART_LABELS[partId]}${PART_STAGE_LABELS[stageAfter as keyof typeof PART_STAGE_LABELS]}`
      + `（部位耐久 ${part.hp}/${part.max}）`
      + (partId.startsWith("leg") ? "：移動、閃避、先手、追擊階梯削弱" : "")
      + (partId.startsWith("arm") ? "：持械與施法受影響" : "")
      + (partId === "dantian" ? "：蓄勢與底牌受制" : "")
      + (partId === "head" ? "：命中與意識受影響" : ""));
    pushEvent(s, events, code, PART_LABELS[partId]);
    c.morale = Math.max(0, (c.morale ?? 100) - (stageAfter === "damaged" ? 8 : 18));
    // AI 保護弱點：謹慎守、陰險反制、狂妄無視、瘋狂更狂
    if (c.personality === "cautious" && stageAfter !== "severed") {
      part.guardTurns = 2;
      facts.push(`${c.enemyName}立刻護住${PART_LABELS[partId]}，該部位一時難以再傷`);
    } else if (c.personality === "cunning") {
      facts.push(`${c.enemyName}眼神陰沉，開始針對你的連招與蓄勢反制`);
    } else if (c.personality === "berserk" || c.personality === "arrogant") {
      c.enragedTurns = Math.max(c.enragedTurns ?? 0, 2);
      pushEvent(s, events, "ENRAGED");
    }
  }
}

function enemyTurn(
  s: State, facts: string[],
  reactionIn: boolean | ReactionType = false,
  events: CombatEvent[] = [],
) {
  if (!s.combat) return;
  ensureCombatStats(s);
  const c = s.combat;
  const reaction: ReactionType = reactionIn === true ? "block"
    : reactionIn === false ? "none" : reactionIn;
  // 毒傷 tick
  const poison = c.statuses?.find((x) => x.id === "poison" && x.turns > 0);
  if (poison) {
    const pd = poisonTickDamage(enemyCombatant(s), poison.sourceTier);
    c.enemyHp -= pd;
    poison.turns--;
    facts.push(`毒性發作，${c.enemyName}受毒傷 ${pd}（氣血剩 ${Math.max(0, c.enemyHp)}/${c.enemyMaxHp}）`);
    if (c.enemyHp <= 0) { winCombat(s, facts, events); return; }
  }
  if (c.enemyBegging) return; // 求饒中，等玩家抉擇
  // 援軍倒數
  if ((c.backupIn ?? 0) > 0) {
    c.backupIn = (c.backupIn ?? 0) - 1;
    if (c.backupIn === 0) {
      const add = Math.round(c.enemyMaxHp * 0.2);
      c.enemyMaxHp += add;
      c.enemyHp += add;
      c.enemyAtk = Math.round(c.enemyAtk * 1.15);
      c.spectators = (c.spectators ?? 0) + 4;
      facts.push(`援軍趕到，${c.enemyName}氣勢大盛（氣血上限與攻擊提升）——拖得越久越不利`);
    }
  }
  // 破防硬直
  if ((c.brokenTurns ?? 0) > 0) {
    c.brokenTurns = 0;
    c.poise = Math.round((c.poiseMax ?? 30) * 0.6);
    facts.push(`${c.enemyName}破防硬直，架勢未復，無法出手`);
    return;
  }
  const defEff = partEffects(c.parts ?? {});
  if (defEff.loseActionChance > 0 && chance(s, defEff.loseActionChance)) {
    facts.push(`${c.enemyName}頭部重創，意識模糊，招式半途散去`);
    return;
  }
  if (defEff.fallChance > 0 && chance(s, defEff.fallChance)) {
    facts.push(`${c.enemyName}腿部殘廢，站立不穩跌倒在地`);
    return;
  }
  if (defEff.selfTickFrac > 0) {
    const tick = Math.round(c.enemyMaxHp * defEff.selfTickFrac);
    c.enemyHp -= tick;
    facts.push(`${c.enemyName}經脈逆亂，真氣自傷 ${tick}`);
    if (c.enemyHp <= 0) { winCombat(s, facts, events); return; }
  }
  const gap = realmGap(s);
  const worstPartFrac = Math.min(
    ...Object.values(c.parts ?? {}).map((p) => (p ? p.hp / p.max : 1)), 1,
  );
  const canBeg = Boolean(c.npcId) || (c.enemyIntel ?? 1) >= 2;
  const decision = decideEnemy({
    personality: c.personality ?? "cautious",
    hpFrac: c.enemyHp / c.enemyMaxHp, round: c.round ?? 1,
    playerCombo: c.combo ?? 0, playerCharge: c.charge ?? 0,
    defiance: c.defiance ?? 0, hype: c.hype ?? 0, morale: c.morale ?? 100,
    trumpUsed: Boolean(c.enemyTrumpUsed), trumpSealed: defEff.trumpSealed,
    backupUsed: Boolean(c.backupUsed),
    pillAvailable: (c.enemyIntel ?? 1) >= 2 && !c.enemyPillUsed,
    canFlee: !c.enemyName.includes("血煞門") && c.personality !== "berserk",
    canBeg: canBeg && !c.enemyName.includes("血煞門"),
    worstPartFrac, telegraphing: Boolean(c.enemyTelegraph),
  }, () => rand(s));
  const wasTelegraph = Boolean(c.enemyTelegraph);
  c.enemyTelegraph = false;

  if (decision === "pill") {
    c.enemyPillUsed = true;
    const healAmt = Math.round(c.enemyMaxHp * 0.15);
    c.enemyHp = Math.min(c.enemyMaxHp, c.enemyHp + healAmt);
    const worst = (Object.entries(c.parts ?? {}) as [PartId, PartsMap[PartId]][])
      .filter(([, p]) => p && p.hp > 0 && p.hp < p.max * 0.5)
      .sort((a, b) => (a[1]?.hp ?? 0) / (a[1]?.max ?? 1) - (b[1]?.hp ?? 0) / (b[1]?.max ?? 1))[0];
    if (worst?.[1]) {
      worst[1].hp = Math.min(Math.round(worst[1].max * 0.5), worst[1].hp + Math.round(worst[1].max * 0.15));
      facts.push(`${c.enemyName}吞下丹藥，氣血回復 ${healAmt}，${PART_LABELS[worst[0]]}傷勢稍緩（殘廢部位戰鬥中不可逆，丹藥只能穩住未斷之處）`);
    } else {
      facts.push(`${c.enemyName}吞下丹藥，氣血回復 ${healAmt}（剩 ${c.enemyHp}/${c.enemyMaxHp}）`);
    }
    return;
  }
  if (decision === "flee") {
    const legEff = partEffects(c.parts ?? {});
    const pFlee = clamp(0.5 + ((c.enemyAgi ?? 10) - playerCombatant(s).agi) * 0.02
      - (legEff.pursueOk ? 0 : 0.35), 0.05, 0.9);
    if (chance(s, pFlee)) {
      facts.push(`${c.enemyName}無心戀戰，轉身遁走（逃脫率 ${Math.round(pFlee * 100)}%）`);
      pushEvent(s, events, "ENEMY_FLED");
      if ((c.hype ?? 0) >= 40 && (c.spectators ?? 0) > 0) {
        s.fame += 4;
        facts.push("圍觀者目睹對方落荒而逃，你的名聲傳開（聲望+4）");
      }
      s.combat = null;
    } else {
      facts.push(`${c.enemyName}想逃，卻被你截住去路（逃脫率 ${Math.round(pFlee * 100)}%）`);
    }
    return;
  }
  if (decision === "beg") {
    c.enemyBegging = true;
    c.fakeBegging = c.personality === "cunning" && chance(s, 0.4);
    facts.push(`${c.enemyName}丟下兵器跪地求饒：「饒命！靈石寶物都給你，放我一條生路！」`);
    pushEvent(s, events, "ENEMY_BEGGED");
    s.pending = {
      id: "enemy-begging", title: "敵人求饒",
      desc: `${c.enemyName}跪在地上，殺、放、還是搜身？陰險之輩的求饒未必是真。`,
      options: [
        { id: "beg-release", label: "放佢走" },
        { id: "beg-search", label: "搜身放人" },
        { id: "beg-kill", label: "殺佢" },
      ],
    };
    return;
  }
  if (decision === "backup") {
    c.backupUsed = true;
    c.backupIn = 2;
    facts.push(`${c.enemyName}仰天長嘯呼喚援軍——兩回合後援軍將至，先解決他或撤退`);
    pushEvent(s, events, "BACKUP_CALLED");
    return;
  }
  if (decision === "charge") {
    c.enemyTelegraph = true;
    c.enemyCharge = 2;
    facts.push(`${c.enemyName}凝神蓄勢，殺招正在成形——反應窗口開啟，可打斷！`);
    return;
  }
  if (decision === "guard") {
    const worst = (Object.entries(c.parts ?? {}) as [PartId, PartsMap[PartId]][])
      .filter(([, p]) => p)
      .sort((a, b) => (a[1]?.hp ?? 0) / (a[1]?.max ?? 1) - (b[1]?.hp ?? 0) / (b[1]?.max ?? 1))[0];
    if (worst?.[1]) worst[1].guardTurns = 2;
    c.enemyMp = Math.min(c.enemyMaxMp ?? 0, (c.enemyMp ?? 0) + Math.round((c.enemyMaxMp ?? 0) * 0.1));
    facts.push(`${c.enemyName}守住${worst ? PART_LABELS[worst[0]] : "要害"}，守勢反擊`);
  }

  // 攻擊類決策
  const aggression = { arrogant: 1.25, cautious: 1.08, cunning: 1.15, berserk: 1.35 }[c.personality ?? "cautious"];
  let skillMult = ((c.round ?? 1) % 3 === 0 ? 1.45 : 1.12) * aggression;
  let hitMod = defEff.accuracyMod;
  let decisionLabel = "反擊";
  if (decision === "trump") {
    c.enemyTrumpUsed = true;
    skillMult = 2.1;
    decisionLabel = "揭底牌施展殺招";
    facts.push(`${c.enemyName}被逼出底牌，殺招帶著決絕之勢！`);
    pushEvent(s, events, "ENEMY_TRUMP");
  } else if (decision === "showoff") {
    skillMult = 1.6 * aggression; hitMod -= 0.08; decisionLabel = "炫技大招";
  } else if (decision === "feint") {
    skillMult = 1.25 * aggression; hitMod += 0.08; decisionLabel = "虛招突襲";
  } else if (decision === "interrupt") {
    skillMult = 1.15 * aggression; hitMod += 0.06; decisionLabel = "打斷連招";
  } else if (decision === "guard") {
    skillMult *= 0.8;
  }
  if ((c.enragedTurns ?? 0) > 0) { skillMult *= 1.2; hitMod -= 0.06; }
  if (c.personality === "berserk" && c.enemyHp < c.enemyMaxHp * 0.2) skillMult *= 1.2;
  skillMult *= defEff.weaponMult * defEff.castMult * comboMult(c.enemyCombo ?? 0);
  if ((c.enemyCharge ?? 0) > 0) {
    skillMult *= 1 + (chargeMult(c.enemyCharge ?? 0) - 1) * 0.6;
    c.enemyCharge = 0;
  }
  skillMult = Math.min(2.6, skillMult);
  if (wasTelegraph && decision !== "trump") facts.push(`${c.enemyName}蓄勢已成，殺招出手！`);

  // 玩家反應窗口：用唔用反應槽係決策點，唔係 QTE
  let defending = false;
  let brace = false;
  const cost = REACTION_COSTS[reaction];
  if (reaction !== "none" && reaction !== "pursue" && (c.gauge ?? 0) < cost) {
    facts.push(`反應槽不足（需 ${cost}，現 ${c.gauge ?? 0}），${REACTION_LABELS[reaction]}窗口錯過`);
  } else if (reaction === "interrupt") {
    c.gauge = (c.gauge ?? 0) - cost;
    const pInt = clamp(0.45 + (s.wit + playerCombatant(s).agi - (c.enemySpi ?? 5)) * 0.01, 0.15, 0.85);
    if ((decision === "trump" || skillMult >= 1.4) && chance(s, pInt)) {
      skillMult *= 0.55;
      c.enemyCombo = 0;
      facts.push(`你花反應槽打斷殺招（成功率 ${Math.round(pInt * 100)}%），對方招式威力大減`);
      pushEvent(s, events, "INTERRUPTED");
    } else {
      facts.push(decision === "trump" || skillMult >= 1.4
        ? "打斷失敗，殺招仍舊落下"
        : "對方未蓄大招，打斷窗口未開，反應槽白花");
    }
  } else if (reaction === "dodge") {
    c.gauge = (c.gauge ?? 0) - cost;
    const pDodge = clamp(0.55 + (playerCombatant(s).agi - (c.enemyAgi ?? 10)) * 0.01
      - partEffects(c.playerParts ?? {}).dodgeMod, 0.1, 0.9);
    if (chance(s, pDodge)) {
      facts.push(`反應窗口：你閃身避開${c.enemyName}的${decisionLabel}（閃避率 ${Math.round(pDodge * 100)}%）`);
      c.enemyCombo = 0;
      return;
    }
    facts.push(`閃避失敗（閃避率 ${Math.round(pDodge * 100)}%），攻擊落實`);
  } else if (reaction === "block") {
    c.gauge = (c.gauge ?? 0) - cost;
    defending = true;
    c.playerPoise = Math.max(0, (c.playerPoise ?? 0) - 5);
  } else if (reaction === "brace") {
    c.gauge = (c.gauge ?? 0) - cost;
    brace = true;
  } else if (reaction === "counter") {
    if ((c.charge ?? 0) < 1) facts.push("反擊需蓄勢一層，你未蓄勢，反應窗口錯過");
    else c.gauge = (c.gauge ?? 0) - cost;
  }

  const att = enemyCombatant(s);
  const def = playerCombatant(s);
  const targetPart = enemyTargetPart(c.personality ?? "cautious", () => rand(s));
  const playerEff = partEffects(c.playerParts ?? {});
  const r = strike(att, def, () => rand(s), {
    skillMult, defending,
    hitMod: hitMod - PART_DEFS[targetPart].hitDifficulty + playerEff.dodgeMod
      - ((c.trapTurns ?? 0) > 0 ? 0.12 : 0)
      - ((c.pressureNullifiedTurns ?? 0) > 0 ? 0.05 : 0),
  });
  c.enemyMp = att.mp;
  s.lingli = def.mp;
  let dmg = r.finalDmg;
  if (r.hit && dmg > 0 && c.playerParts) {
    const pd = applyPartDamage(c.playerParts, targetPart, dmg, c.enemyRealmIdx ?? 0, s.realmIdx, {});
    dmg = Math.round(pd.totalDmg * defianceTakenMult(gap));
    if (pd.stageAfter !== pd.stageBefore && pd.stageAfter !== "healthy") {
      facts.push(`你的${PART_LABELS[targetPart]}${PART_STAGE_LABELS[pd.stageAfter as keyof typeof PART_STAGE_LABELS]}`
        + `（部位耐久 ${c.playerParts[targetPart]?.hp}/${c.playerParts[targetPart]?.max}）`
        + (targetPart.startsWith("leg") ? "：移動閃避先手追擊受損，療傷丹可穩住未斷之處" : ""));
    }
  }
  let mult = 1;
  if (c.prep?.formation) mult *= 0.8;
  if (c.prep?.terrain) mult *= 0.92;
  if (c.prep?.ally) mult *= 0.92;
  mult = Math.max(mult, 0.68);
  if (mult < 1) dmg = Math.floor(dmg * mult);
  if (brace) dmg = Math.floor(dmg * 0.85);
  if (dmg > 0 && (c.allyHp ?? 0) > 0 && chance(s, 0.55)) {
    const taken = Math.min(c.allyHp ?? 0, Math.ceil(dmg * 0.5));
    c.allyHp = (c.allyHp ?? 0) - taken;
    dmg -= taken;
    facts.push(`盟友替你擋下 ${taken} 點傷害`);
  }
  if (dmg > 0 && (c.shieldPool ?? 0) > 0) {
    const absorbedPool = Math.min(c.shieldPool ?? 0, decision === "trump" ? Math.ceil(dmg / 2) : dmg);
    c.shieldPool = (c.shieldPool ?? 0) - absorbedPool;
    dmg -= absorbedPool;
    facts.push(`陣法護盾吸收 ${absorbedPool} 點傷害（護盾剩 ${c.shieldPool}）`);
  }
  s.hp -= dmg;
  if (!r.hit) {
    c.enemyCombo = 0;
    facts.push(`${c.enemyName}${decisionLabel}落空（命中率 ${Math.round(r.hitP * 100)}%），你避開了`);
  } else {
    c.enemyCombo = (c.enemyCombo ?? 0) + 1;
    facts.push(`${c.enemyName}${decisionLabel}${r.crit ? "暴擊" : ""}，命中你的${PART_LABELS[targetPart]}，你受 ${dmg} 點傷害`
      + `${r.absorbed > 0 ? `（護體真氣吸收 ${r.absorbed}，耗靈力 ${r.mpUsed}）` : ""}`
      + `（氣血剩 ${Math.max(0, s.hp)}/${maxHpOf(s)}）`);
    c.playerPoise = (c.playerPoise ?? 0) - Math.round((8 + (decision === "trump" ? 12 : 0)) * (brace ? 0.5 : 1));
    if ((c.playerPoise ?? 0) <= 0 && (c.playerBrokenTurns ?? 0) === 0 && s.hp > 0) {
      c.playerBrokenTurns = 1;
      c.charge = 0;
      c.combo = 0;
      facts.push("你的架勢被打散，蓄勢與連招盡失");
      pushEvent(s, events, "PLAYER_BROKEN");
    }
    if (decision === "interrupt") {
      c.combo = 0;
      if (!brace) c.charge = Math.max(0, (c.charge ?? 0) - 1);
      facts.push("對方專打你的節奏，連招被打斷");
    } else if ((c.charge ?? 0) > 0 && !brace && chance(s, 0.3)) {
      c.charge = Math.max(0, (c.charge ?? 0) - 1);
      facts.push("受擊之下蓄勢散了一層");
    }
  }
  c.log?.push(`R${c.round} enemy dmg=${dmg} playerHp=${Math.max(0, s.hp)}`);
  if (s.hp <= 0) { resolveDefeat(s, facts); return; }
  // 反擊窗口
  if (reaction === "counter" && (c.charge ?? 0) >= 1 && s.combat) {
    c.charge = (c.charge ?? 0) - 1;
    const counterVector: EffectVector = {
      actionType: "strike", power: 1.2, accuracyMod: 0.05, poiseDamage: 10,
      lingliCost: 0, range: "melee", deception: false, risk: 0,
      targetPart: "torso", partDamageMult: 1,
    };
    facts.push("反應窗口：你借勢反擊！");
    playerAttack(s, facts, events, counterVector, { isCounter: true });
  }
}

function winCombat(s: State, facts: string[], events: CombatEvent[] = []) {
  if (!s.combat) return;
  const c = s.combat;
  const loot = c.lootName;
  const tierDiff = (c.enemyRealmIdx ?? 0) - s.realmIdx;
  const upset = majorRealm(c.enemyRealmIdx ?? 0) > majorRealm(s.realmIdx) || tierDiff >= 3;
  const qiGain = upset ? roll(s, 4, 8) : roll(s, 6, 14) + s.realmIdx * 2;
  const qiActual = addQi(s, qiGain);
  if (c.npcId) {
    const npc = s.npcs.find((n) => n.id === c.npcId);
    if (npc && !npc.dead) {
      npc.dead = true;
      npc.affinity = 0;
      facts.push(`${npc.name}倒下，氣息斷絕。這件事會傳開，他身後的人與勢力不會當沒事發生`);
      addRumor(s, `${s.playerName ?? "長風"}擊殺${npc.name}，修仙界震動`);
      s.wanted += 3;
      const successor: Record<string, [string, string]> = {
        shen: ["沈青松", "棲雲院新院主"], lu: ["陸青崖師弟", "青嵐宗新使者"],
        zuzhang: ["陳氏新族長", "青陵陳氏族長"], su: ["蘇三娘的夥計", "坊市新掌櫃"],
      };
      const succ = successor[npc.id];
      if (succ) {
        const { npc: succNpc, created } = spawnNpc(s, {
          id: `${npc.id}-succ`, name: succ[0], role: succ[1],
          locationId: npc.locationId, realm: npc.realm, affinity: 5,
          agenda: `接手${npc.name}的事務，並查清其死因`,
          known: `${npc.name}死後接手，對兇手心懷戒備`,
          originKind: "successor",
          originCause: `${npc.name}身死，接手其位置與事務`,
        });
        if (created) {
          succNpc.mercy = 0.5; succNpc.intel = 2;
          const sm = mindOf(s, succNpc);
          sm.relations[npc.id] = {
            targetId: npc.id, targetName: npc.name, affinity: 55, trust: 50,
            fear: 0, respect: 60, hostility: 0, label: "前任", lastDay: s.day,
          };
          // 只聽聞死因版本，唔知真相全貌——可以查、可以記錯。
          hearRumor(sm, `${npc.name}死於${s.playerName ?? "長風"}之手，據說動用了3件法寶`, 1, s.seed + s.turn, s.day, s.turn, "坊間傳聞");
          addCommitment(sm, {
            kind: "grudge", detail: `查清${npc.name}死因，為其討回公道`,
            counterpartyId: "player", counterpartyName: s.playerName ?? "長風",
            day: s.day, weight: 45,
          });
          facts.push(`${succ[0]}接手${npc.name}的位置（${succ[1]}），並開始查死因——殺得死一個人，殺不死一個位置`);
        }
      }
      factionDeed(s, "青嵐宗", `擊殺${npc.name}`, -25);
    }
  }
  if (loot === "靈石袋") { const n = Math.round(roll(s, 15, 40) * modOf(s, "rewardMult")); s.stones += n; facts.push(`搜到靈石袋，得到 ${n} 靈石`); }
  else if (loot) { addItem(s, loot, "材料", 1, "戰利品", 0, { source: `擊敗${c.enemyName}` }); facts.push(`得到戰利品：${loot} x1`); }
  facts.push(`戰鬥經驗令真氣增長 ${qiActual}（${s.qi}/${maxQiState(s)}）`);
  // 戰後揚名：越階 × 圍觀熱度 × 目擊者（封頂守恆）
  const fameGain = fameForWin({ upset, hype: c.hype ?? 0, spectators: c.spectators ?? 0 });
  if (upset) {
    const w = ensureWorld(s);
    s.fame += fameGain;
    w.exposure += 3;
    facts.push(`以弱勝強！你越階擊敗${c.enemyName}（${c.enemyRealm}），聲望+${fameGain}`
      + `${(c.spectators ?? 0) > 0 ? `，圍觀者約 ${c.spectators} 人親眼目睹` : ""}`
      + `，但各方勢力開始注意你（暴露度 ${w.exposure}）`);
    addRumor(s, `${s.playerName ?? "長風"}以${realmName(s.realmIdx)}之身越階擊敗${c.enemyName}，傳為奇談，亦引來覬覦`);
    ledger(s, "upset_win", `${c.enemyName} ${c.enemyRealm}`);
    pushEvent(s, events, "FAME_GAINED");
  } else if (fameGain > 0) {
    s.fame += fameGain;
    addRumor(s, `${s.playerName ?? "長風"}當眾擊敗${c.enemyName}，鎮上開始有人講他的名字`);
    facts.push(`圍觀熱度高漲，這一戰揚名（聲望+${fameGain}，目擊者約 ${c.spectators} 人）`);
    pushEvent(s, events, "FAME_GAINED");
  } else if (chance(s, 0.3)) {
    s.fame += 2;
    addRumor(s, `長風斬殺${c.enemyName}，鎮上開始有人講他的名字`);
    facts.push("這場戰鬥被人看到，你的名聲傳開了一點（聲望+2）");
  }
  s.combat = null;
}

// 玩家攻擊結算：向量 × 蓄勢 × 連招 × 逆勢 × 破防，疊加封頂
function playerAttack(
  s: State, facts: string[], events: CombatEvent[], vector: EffectVector,
  opts: { ignoreBlock?: boolean; pierceBonus?: number; isCounter?: boolean; reaction?: ReactionType } = {},
): boolean {
  if (!s.combat) return false;
  ensureCombatStats(s);
  const c = s.combat;
  const gap = realmGap(s);
  const skill = vector.skillName
    ? s.skills.find((sk) => sk.name === vector.skillName && sk.power > 0) : undefined;
  let skillMult = vector.power;
  if (vector.trump) {
    if (c.trumpUsed) {
      facts.push("底牌已揭，無法再用，你改以全力一擊出手");
      skillMult = 1.25;
    } else {
      c.trumpUsed = true;
      facts.push("你揭開底牌，殺招盡出！");
      pushEvent(s, events, "TRUMP_REVEALED");
    }
  }
  if (skill) {
    const cd = c.cooldowns?.[skill.id] ?? 0;
    if (cd > 0) {
      facts.push(`【${skill.name}】冷卻中（還有 ${cd} 回合），你改用${s.weaponName}平砍`);
    } else if (s.lingli < skill.cost) {
      facts.push(`靈力不足，【${skill.name}】施展不出，你改用${s.weaponName}平砍`);
    } else {
      s.lingli -= skill.cost;
      skillMult = clamp(1 + skill.power / 40, 1.1, 1.8);
      if (c.cooldowns) c.cooldowns[skill.id] = 3;
      facts.push(`你施展【${skill.name}】（耗靈力 ${skill.cost}，冷卻 3 回合）`);
    }
  }
  if (vector.lingliCost > 0) {
    const cost = Math.min(s.lingli, vector.lingliCost);
    s.lingli -= cost;
    if (cost < vector.lingliCost) facts.push("靈力不足，招式勉強施展，威力打折");
  }
  const att = playerCombatant(s);
  const art = artifactItem(s);
  let pierce = (c.prep?.info ? 0.08 : 0) + (opts.pierceBonus ?? 0);
  const playerEff = partEffects(c.playerParts ?? {});
  if (art && vector.actionType !== "mental") {
    const b = artifactBonus(art.power, s.realmIdx, art.attunement ?? 30);
    att.atk += Math.round(b.atk * playerEff.weaponMult);
    att.def += b.def;
    pierce += 0.38;
    const drain = Math.round(maxLingliOf(s) * 0.08);
    s.lingli = Math.max(0, s.lingli - drain);
    art.durability = (art.durability ?? 100) - 1;
    art.attunement = Math.min(100, (art.attunement ?? 30) + 1);
    if (chance(s, 0.3)) ensureWorld(s).exposure += 1;
    facts.push(`你催動${art.name}（解鎖 ${Math.round(b.unlock * 100)}%，認主 ${art.attunement}%，耗靈力 ${drain}，耐久剩 ${art.durability}）`);
    if (chance(s, 0.25)) {
      const backlash = Math.round(maxHpOf(s) * 0.03);
      s.hp -= backlash;
      facts.push(`神器反噬，你受 ${backlash} 點傷害`);
    }
    if ((art.durability ?? 0) <= 0) facts.push(`${art.name}耐久耗盡，靈光黯淡，需要修復先再用得`);
  } else if (vector.actionType === "artifact" && !art) {
    facts.push("你身上沒有法寶可催動，改以拳腳出手——招式名稱不會變出法寶");
    skillMult = Math.min(skillMult, 1);
  }
  let prepBonus = 0;
  if (c.prep?.formation) prepBonus += 0.16;
  if (c.prep?.terrain) prepBonus += 0.1;
  if (c.prep?.info) prepBonus += 0.06;
  if (c.prep?.ally) prepBonus += 0.08;
  if (c.prep?.ambush && (c.round ?? 1) <= 2) prepBonus += 0.1;
  if (c.prep?.burnLifespan) prepBonus += 0.2;
  const prepMult = Math.min(1.5, 1 + prepBonus);

  const spentCharge = opts.isCounter ? 0 : (c.charge ?? 0);
  let mult = skillMult;
  if (spentCharge > 0) {
    mult *= 1 + (chargeMult(spentCharge) - 1) * 0.6;
    c.charge = 0;
    facts.push(`蓄勢 ${spentCharge} 層盡數釋放`);
  }
  mult *= comboMult(c.combo ?? 0) * defianceDamageMult(gap) * playerEff.weaponMult;
  if ((c.brokenTurns ?? 0) > 0) mult *= 1.5;
  if ((c.flankTurns ?? 0) > 0) mult *= 1.15;
  mult = Math.min(2.4, mult);
  if (vector.risk > 0 && chance(s, vector.risk * 0.5)) {
    const backlash = Math.max(1, Math.round(maxHpOf(s) * 0.02));
    s.hp -= backlash;
    facts.push(`招式反噬，你受 ${backlash} 點傷害`);
  }

  // 敵人反應槽：謹慎/陰險閃避格擋，陰險打斷底牌
  let enemyDefending = false;
  if ((vector.trump || spentCharge >= 2)
    && (c.personality === "cunning" || c.personality === "cautious")
    && (c.enemyGauge ?? 0) >= REACTION_COSTS.interrupt && chance(s, 0.35)) {
    c.enemyGauge = (c.enemyGauge ?? 0) - REACTION_COSTS.interrupt;
    mult *= 0.65;
    facts.push(`${c.enemyName}反應極快，搶先打斷你的殺招節奏`);
  } else if ((c.personality === "cautious" || c.personality === "cunning")
    && (c.enemyGauge ?? 0) >= REACTION_COSTS.dodge && chance(s, 0.22)) {
    c.enemyGauge = (c.enemyGauge ?? 0) - REACTION_COSTS.dodge;
    if (chance(s, 0.5)) {
      facts.push(`${c.enemyName}反應窗口閃身避開，你的攻擊落空`);
      c.combo = 0;
      return false;
    }
  } else if ((c.enemyGauge ?? 0) >= REACTION_COSTS.block && chance(s, 0.45)) {
    c.enemyGauge = (c.enemyGauge ?? 0) - REACTION_COSTS.block;
    enemyDefending = true;
  }

  const targetPart = vector.targetPart;
  const part = c.parts?.[targetPart];
  const unknownPart = part !== undefined && part.knowledge === 0 && targetPart !== "torso";
  const defEff = partEffects(c.parts ?? {});
  const hitMod = vector.accuracyMod - PART_DEFS[targetPart].hitDifficulty
    + defEff.dodgeMod + playerEff.accuracyMod
    - (unknownPart ? 0.1 : 0)
    - ((part?.guardTurns ?? 0) > 0 ? 0.1 : 0)
    + ((c.flankTurns ?? 0) > 0 ? 0.06 : 0)
    + ((c.pressureNullifiedTurns ?? 0) > 0 ? 0.05 : 0)
    + ((c.hype ?? 0) > 80 && vector.actionType === "improvise" ? 0.08 : 0)
    - ((c.playerBrokenTurns ?? 0) > 0 ? 0.1 : 0);
  const def = enemyCombatant(s);
  const hpBefore = c.enemyHp;
  const r = strike(att, def, () => rand(s), {
    skillMult: mult, prep: c.prep ?? {}, prepMult, pierce,
    defending: enemyDefending, hitMod, ignoreBlock: opts.ignoreBlock,
  });
  c.enemyHp = def.hp;
  c.enemyMp = def.mp;
  s.lingli = clamp(Math.min(s.lingli, att.mp), 0, maxLingliOf(s));
  if (!r.hit || r.finalDmg <= 0) {
    c.combo = 0;
    c.lastPart = null;
    c.partStreak = 0;
    facts.push(r.hit
      ? `你命中${c.enemyName}${PART_LABELS[targetPart]}，但護體真氣全數吸收（吸收 ${r.absorbed}），攻擊無效`
      : `你攻向${c.enemyName}${PART_LABELS[targetPart]}落空（命中率 ${Math.round(r.hitP * 100)}%）`
        + (targetPart !== "torso" ? "——部位越要害越難命中" : ""));
    return false;
  }
  // 部位結算
  const streak = c.lastPart === targetPart ? (c.partStreak ?? 0) : 0;
  const techniqueBonus = Boolean(skill && /破甲|裂|斷/.test(skill.name + skill.desc));
  const pd = c.parts
    ? applyPartDamage(c.parts, targetPart, r.finalDmg, s.realmIdx, c.enemyRealmIdx ?? 0, {
      partMult: vector.partDamageMult, streak, techniqueBonus,
    })
    : { totalDmg: r.finalDmg, partDmg: 0, stageBefore: "healthy", stageAfter: "healthy" };
  c.enemyHp = hpBefore - pd.totalDmg;
  c.lastPart = targetPart;
  c.partStreak = streak + 1;
  c.combo = (c.combo ?? 0) + 1;
  facts.push(`你${vector.humiliate ? "戲弄" : "攻擊"}${c.enemyName}${PART_LABELS[targetPart]}`
    + `${r.crit ? "，會心一擊" : ""}${r.blocked ? "，被格擋卸走大半" : ""}`
    + `，造成 ${pd.totalDmg} 點傷害（部位耐久 -${pd.partDmg}）`
    + `${r.absorbed > 0 ? `，護體吸收 ${r.absorbed}` : ""}`
    + `${(c.combo ?? 0) >= 2 ? `，連招 ${c.combo} 層` : ""}`);
  noteEnemyPartHit(s, facts, events, targetPart, pd.stageBefore, pd.stageAfter, pd.partDmg);
  if ((c.combo ?? 0) >= 4) pushEvent(s, events, "COMBO_FINISHER");
  if (vector.humiliate) {
    c.morale = Math.max(0, (c.morale ?? 100) - 15);
    pushEvent(s, events, "HUMILIATED");
    if (c.personality === "arrogant") {
      c.enragedTurns = Math.max(c.enragedTurns ?? 0, 2);
      facts.push(`${c.enemyName}狂妄自尊受辱，怒火攻心，出手將更狠但更亂`);
      pushEvent(s, events, "ENRAGED");
    }
  }
  if (gap >= 1) {
    c.defiance = (c.defiance ?? 0) + 1;
    pushEvent(s, events, "CROSS_REALM_HIT");
    facts.push(`逆勢累積 ${c.defiance}/3（越階傷害提升，受傷亦更重）`);
    if ((c.defiance ?? 0) >= 3) {
      c.defiance = 0;
      c.pressureNullifiedTurns = 2;
      pushEvent(s, events, "HEAVEN_DEFIED");
      pushEvent(s, events, "PRESSURE_NULLIFIED");
      facts.push("逆勢三重觸發逆天：境界威壓短暫抵銷");
    }
  }
  const poiseDmg = vector.poiseDamage + spentCharge * 8 + (r.crit ? 6 : 0)
    + ((c.combo ?? 0) >= 4 ? 12 : 0);
  c.poise = (c.poise ?? 0) - poiseDmg;
  if ((c.poise ?? 0) <= 0 && (c.brokenTurns ?? 0) === 0 && c.enemyHp > 0) {
    c.brokenTurns = 1;
    c.morale = Math.max(0, (c.morale ?? 100) - 15);
    facts.push(`${c.enemyName}架勢崩潰，破防硬直——下一擊傷害大增，他無法出手`);
    pushEvent(s, events, "BROKEN");
  }
  if (c.prep?.ally && c.enemyHp > 0) {
    const allyDmg = Math.round(att.atk * 0.12);
    c.enemyHp -= allyDmg;
    facts.push(`盟友側擊，造成 ${allyDmg} 點傷害`);
  }
  // 追擊插入：連招中花反應槽追加一擊
  if (opts.reaction === "pursue" && s.combat && c.enemyHp > 0) {
    if ((c.combo ?? 0) < 2) {
      facts.push("追擊窗口未開（需連招兩層），反應槽保留");
    } else if ((c.gauge ?? 0) < REACTION_COSTS.pursue) {
      facts.push(`反應槽不足，追擊窗口錯過（需 ${REACTION_COSTS.pursue}）`);
    } else if (!partEffects(c.playerParts ?? {}).pursueOk) {
      facts.push("你的腿部重創，無法追擊");
    } else {
      c.gauge = (c.gauge ?? 0) - REACTION_COSTS.pursue;
      facts.push("反應窗口：連招追擊插入！");
      playerAttack(s, facts, events, {
        ...vector, power: 0.55, poiseDamage: 6, lingliCost: 0, trump: false, skillName: undefined,
      }, { isCounter: true });
      if (!s.combat) return true;
    }
  }
  if (s.hp <= 0) { resolveDefeat(s, facts); return true; }
  if (c.enemyHp <= 0) {
    facts.push(`${c.enemyName}倒下，你贏了這場戰鬥`);
    winCombat(s, facts, events);
    return true;
  }
  facts.push(`${c.enemyName}氣血剩 ${c.enemyHp}/${c.enemyMaxHp}`);
  return true;
}

export interface DialogueOpts {
  kind: DialogueKind;
  topicId?: string;
  risk?: 0 | 1 | 2;
  offer?: "none" | "stones10" | "stones30" | "herb" | "pill" | "promise";
  targetNpcId?: string;
}
export interface CombatRoundOpts {
  vector?: EffectVector;
  reaction?: ReactionType;
  targetPart?: PartId;
  source?: "button" | "free";
  interpreterNote?: string;
  dialogue?: DialogueOpts;
}
export interface CombatRoundResult {
  events: CombatEvent[];
  templateLine: string;
  major: boolean;
  success: boolean;
  label: string;
}

// 一回合戰鬥：先手 → 主動作 → 反應窗口 → 敵人行動 → 蓄勢/破綻結算。
// 每回合至少兩個真決策：主動作（攻/蓄/守/心理/部位）+ 反應槽用唔用。
export function resolveCombatRound(
  s: State, text: string, facts: string[], opts: CombatRoundOpts = {},
): CombatRoundResult {
  ensureCombatStats(s);
  const c = s.combat as Combat;
  const events: CombatEvent[] = [];
  for (const k of Object.keys(c.cooldowns ?? {})) {
    if ((c.cooldowns?.[k] ?? 0) > 0 && c.cooldowns) c.cooldowns[k] = (c.cooldowns[k] ?? 0) - 1;
  }
  const parsed = opts.vector
    ? { vector: opts.vector, label: "自創招式", reaction: undefined as ReactionType | undefined }
    : parseCombatAction(text, { skillNames: s.skills.map((sk) => sk.name) });
  const vector: EffectVector = parsed
    ? { ...parsed.vector }
    : { ...genericImprovise() };
  if (!parsed && !opts.vector) {
    facts.push("規則詞典未認得這一招，以通用自創招向量裁決——自由度保留，結果由引擎決定");
  }
  if (opts.interpreterNote) facts.push(opts.interpreterNote);
  if (opts.targetPart && ["strike", "improvise", "deceive", "terrain", "artifact", "mental"].includes(vector.actionType)) {
    vector.targetPart = opts.targetPart;
  }
  const reaction: ReactionType = opts.reaction ?? parsed?.reaction
    ?? (vector.actionType === "defend" ? "block" : "none");
  const label = parsed?.label ?? "自創招式";
  const gap = realmGap(s);
  let success = false;

  // 先手時間軸
  const playerEff = partEffects(c.playerParts ?? {});
  const enemyEff = partEffects(c.parts ?? {});
  const playerSpeed = playerCombatant(s).agi;
  const enemySpeed = c.enemyAgi ?? 10;
  const playerInit = (playerSpeed + rand(s) * 20 + (gap > 0 ? 5 : 0)
    + ((c.prep?.ambush && (c.round ?? 1) === 1) ? 8 : 0)) * playerEff.initiativeMult;
  const enemyInit = (enemySpeed + rand(s) * 20) * enemyEff.initiativeMult;
  const playerFirst = playerInit >= enemyInit;
  c.timeline = {
    first: playerFirst ? "player" : "enemy",
    phase: "主動作",
    playerSpeed, enemySpeed,
  };
  facts.push(playerFirst
    ? `第 ${c.round ?? 1} 回合：你搶得先手（反應槽 ${c.gauge}/${c.gaugeMax}，蓄勢 ${c.charge} 層，連招 ${c.combo} 層）`
    : `第 ${c.round ?? 1} 回合：${c.enemyName}搶先出手（反應窗口：${REACTION_LABELS[reaction]}）`);

  const playerAction = (): void => {
    if (!s.combat) return;
    switch (vector.actionType) {
      case "observe": {
        const parts = c.parts ?? {};
        const candidates = (Object.entries(parts) as [PartId, PartsMap[PartId]][])
          .filter(([id, p]) => p && id !== "torso" && p.knowledge < 2)
          .sort((a, b) => Number(b[1]?.oldWound ?? false) - Number(a[1]?.oldWound ?? false)
            || (a[1]?.knowledge ?? 0) - (b[1]?.knowledge ?? 0));
        const found = candidates.slice(0, 2);
        if (found.length === 0) {
          const known = (Object.entries(parts) as [PartId, PartsMap[PartId]][])
            .find(([, p]) => p && p.knowledge === 2);
          if (known?.[1]) {
            known[1].knowledge = 3;
            facts.push(`你摸透了${c.enemyName}${PART_LABELS[known[0]]}的弱點倍率與舊傷`);
            pushEvent(s, events, "WEAKNESS_FOUND", PART_LABELS[known[0]]);
            success = true;
          } else {
            facts.push("你仔細觀察，暫未發現新弱點");
          }
        } else {
          for (const [id, p] of found) {
            if (!p) continue;
            p.knowledge = Math.min(2, p.knowledge + 1);
            facts.push(p.oldWound && p.knowledge >= 2
              ? `觀察發現：${c.enemyName}${PART_LABELS[id]}有舊傷，耐久先天不足（弱點已確認）`
              : `觀察發現：${c.enemyName}${PART_LABELS[id]}${p.knowledge >= 2 ? "弱點已確認" : "疑似弱點"}`);
          }
          pushEvent(s, events, "WEAKNESS_FOUND");
          success = true;
        }
        c.gauge = Math.min(c.gaugeMax ?? 60, (c.gauge ?? 0) + 10);
        c.combo = 0;
        break;
      }
      case "setup": {
        const dantianEff = partEffects(c.playerParts ?? {});
        const gain = dantianEff.chargeMult < 1 && chance(s, 0.5) ? 0 : 1;
        c.charge = Math.min(3, (c.charge ?? 0) + gain);
        c.playerPoise = Math.min(c.playerPoiseMax ?? 30, (c.playerPoise ?? 0) + 6);
        s.lingli = clamp(s.lingli + Math.round(maxLingliOf(s) * 0.05), 0, maxLingliOf(s));
        facts.push(gain > 0
          ? `你凝神蓄勢（蓄勢 ${c.charge}/3，架勢稍復）——蓄勢攻擊破防更強，但被打斷會散`
          : "丹田受創，蓄勢難以凝聚，這回合未能蓄起");
        if (/陣/.test(text)) {
          c.trapTurns = Math.max(c.trapTurns ?? 0, 2);
          facts.push("陣法已布，敵人命中受制");
          pushEvent(s, events, "TRAP_SET");
        }
        success = gain > 0;
        break;
      }
      case "defend": {
        const back = Math.round(maxLingliOf(s) * 0.08);
        s.lingli = clamp(s.lingli + back, 0, maxLingliOf(s));
        c.playerPoise = Math.min(c.playerPoiseMax ?? 30, (c.playerPoise ?? 0) + 8);
        facts.push(`你凝神防禦回氣，靈力+${back}，架勢回復`);
        success = true;
        break;
      }
      case "mental": {
        if (vector.humiliate) {
          success = playerAttack(s, facts, events, vector, { reaction });
          break;
        }
        const pMental = clamp(0.5 + (s.wit - (c.enemySpi ?? 5)) * 0.01
          + (c.personality === "arrogant" ? 0.15 : c.personality === "cunning" ? -0.15 : 0), 0.1, 0.9);
        if (chance(s, pMental)) {
          c.morale = Math.max(0, (c.morale ?? 100) - 18);
          facts.push(`心理戰奏效（成功率 ${Math.round(pMental * 100)}%），${c.enemyName}心神動搖，士氣大跌`);
          if (c.personality === "arrogant") {
            c.enragedTurns = Math.max(c.enragedTurns ?? 0, 2);
            pushEvent(s, events, "ENRAGED");
          }
          success = true;
        } else {
          facts.push(`${c.enemyName}不為言語所動（心理戰成功率 ${Math.round(pMental * 100)}%）`);
        }
        c.combo = 0;
        break;
      }
      case "social": {
        if (c.enemyBegging) {
          // pending 抉擇通常先行；自由文字亦可直接決定
          if (/殺/.test(text)) {
            s.pending = null;
            facts.push(`你不留情，了結了${c.enemyName}`);
            c.enemyHp = 0;
            winCombat(s, facts, events);
            success = true;
          } else if (/搜身|搜刮|靈石/.test(text)) {
            s.pending = null;
            resolveBegging(s, facts, events, "search");
            success = true;
          } else {
            s.pending = null;
            resolveBegging(s, facts, events, "release");
            success = true;
          }
          break;
        }
        if (vector.surrender) {
          const mercy = c.enemyMercy ?? 0.3;
          if (c.npcId || chance(s, mercy)) {
            const lost = Math.min(s.stones, roll(s, 10, 40));
            s.stones -= lost;
            facts.push(`${c.enemyName}接受你投降，搜走 ${lost} 靈石，放你一條生路。留得青山在，這口氣他日再討`);
            combatSocial(s, c.npcId, { hostility: -18, respect: -6, anger: -14 });
            s.combat = null;
            success = true;
          } else {
            facts.push(`${c.enemyName}不接受投降，殺意不減！`);
          }
          break;
        }
        // 勸降：士氣/氣血低先有機會
        const pPersuade = clamp(
          0.15 + (100 - (c.morale ?? 100)) * 0.004
          + (1 - c.enemyHp / c.enemyMaxHp) * 0.35
          + (c.personality === "cautious" ? 0.15 : c.personality === "berserk" ? -0.3 : 0),
          0.02, 0.85,
        );
        if (chance(s, pPersuade)) {
          c.enemyBegging = true;
          c.fakeBegging = c.personality === "cunning" && chance(s, 0.4);
          facts.push(`勸降奏效（成功率 ${Math.round(pPersuade * 100)}%），${c.enemyName}丟下兵器求饒`);
          combatSocial(s, c.npcId, { fear: 18, hostility: -12, anger: -10 });
          pushEvent(s, events, "ENEMY_BEGGED");
          s.pending = {
            id: "enemy-begging", title: "敵人求饒",
            desc: `${c.enemyName}跪在地上，殺、放、還是搜身？`,
            options: [
              { id: "beg-release", label: "放佢走" },
              { id: "beg-search", label: "搜身放人" },
              { id: "beg-kill", label: "殺佢" },
            ],
          };
          success = true;
        } else {
          facts.push(`${c.enemyName}冷笑拒絕勸降（成功率 ${Math.round(pPersuade * 100)}%）`);
          combatSocial(s, c.npcId, { anger: 8, hostility: 6, fear: -4 });
        }
        break;
      }
      case "movement": {
        if (vector.flee) {
          const legEff = partEffects(c.playerParts ?? {});
          const enemyLeg = partEffects(c.parts ?? {});
          const pFlee = clamp(0.45 + (playerCombatant(s).agi - (c.enemyAgi ?? 10)) * 0.02
            - Math.max(0, gap) * 0.04 + s.luck * 0.005
            - legEff.dodgeMod - (legEff.pursueOk ? 0 : 0.2)
            + (enemyLeg.pursueOk ? 0 : 0.25), 0.05, 0.9);
          if (chance(s, pFlee)) {
            facts.push(`你成功甩開${c.enemyName}，驚險逃脫（逃跑成功率 ${Math.round(pFlee * 100)}%）`
              + (enemyLeg.pursueOk ? "" : "——對方腿部重創，無法追擊"));
            s.combat = null;
            success = true;
          } else {
            facts.push(`逃跑失敗（成功率 ${Math.round(pFlee * 100)}%），被敵人截住！`);
          }
          break;
        }
        c.flankTurns = Math.max(c.flankTurns ?? 0, 2);
        c.playerPoise = Math.min(c.playerPoiseMax ?? 30, (c.playerPoise ?? 0) + 4);
        facts.push("你走位周旋，繞向對方側面，下一擊命中與傷害提升");
        success = true;
        break;
      }
      case "item": {
        if (vector.element === "poison") {
          if (itemQty(s, "毒藥") > 0 && !c.statuses?.some((x) => x.id === "poison" && x.turns > 0)) {
            takeItem(s, "毒藥", 1);
            const art0 = artifactItem(s);
            c.statuses = [...(c.statuses ?? []), { id: "poison", turns: 5, sourceTier: s.realmIdx + (art0 ? 6 : 2) }];
            facts.push(`你撒出毒藥，${c.enemyName}中毒（毒傷按境界縮放，低階毒傷不到高階根基）`);
            success = true;
          } else {
            facts.push(itemQty(s, "毒藥") <= 0 ? "你身上沒有毒藥，改為攻擊" : "對方已中毒，改為攻擊");
            success = playerAttack(s, facts, events, { ...vector, actionType: "strike", power: 1 }, { reaction });
          }
          break;
        }
        c.itemsUsed = (c.itemsUsed ?? 0) + 1;
        const resist = (c.itemsUsed ?? 0) > 3 ? 0.5 : 1;
        if (itemQty(s, "療傷丹") > 0 && s.hp < maxHpOf(s) * 0.9) {
          takeItem(s, "療傷丹", 1);
          heal(s, Math.round(maxHpOf(s) * 0.25 * resist));
          const worst = (Object.entries(c.playerParts ?? {}) as [PartId, PartsMap[PartId]][])
            .filter(([, p]) => p && p.hp > 0 && p.hp < p.max * 0.5)
            .sort((a, b) => (a[1]?.hp ?? 0) / (a[1]?.max ?? 1) - (b[1]?.hp ?? 0) / (b[1]?.max ?? 1))[0];
          let partNote = "";
          if (worst?.[1]) {
            worst[1].hp = Math.min(Math.round(worst[1].max * 0.5), worst[1].hp + Math.round(worst[1].max * 0.15 * resist));
            partNote = `，${PART_LABELS[worst[0]]}傷勢穩住（殘廢部位戰鬥中不可逆）`;
          }
          facts.push(`你吞下療傷丹，氣血回復（${s.hp}/${maxHpOf(s)}）${partNote}${resist < 1 ? "，藥力抗性令效果減半" : ""}`);
          success = true;
        } else if (takeItem(s, "回氣丹", 1)) {
          s.lingli = clamp(s.lingli + Math.round(maxLingliOf(s) * 0.3 * resist), 0, maxLingliOf(s));
          facts.push(`你吞下回氣丹，靈力回復到 ${s.lingli}/${maxLingliOf(s)}`);
          success = true;
        } else {
          facts.push("你身上沒有合適的丹藥，改為攻擊");
          success = playerAttack(s, facts, events, { ...vector, actionType: "strike", power: 1 }, { reaction });
        }
        break;
      }
      case "terrain": {
        const loc = locOf(s);
        const terrainOk = vector.terrainDep === "array"
          ? Boolean(c.prep?.formation) || itemQty(s, "陣旗") > 0 || (c.trapTurns ?? 0) > 0
          : vector.terrainDep === "cliff"
            ? /崖|山|峰|瀑布/.test(loc.name + loc.desc) || Boolean(c.prep?.terrain)
            : vector.terrainDep === "water"
              ? /河|潭|湖|瀑布|水/.test(loc.name + loc.desc)
              : true;
        const pTrap = clamp(0.55 + s.wit * 0.01 + (terrainOk ? 0.2 : -0.25), 0.1, 0.9);
        if (chance(s, pTrap)) {
          c.trapTurns = Math.max(c.trapTurns ?? 0, 2);
          c.flankTurns = Math.max(c.flankTurns ?? 0, 2);
          facts.push(`引敵入彀成功（成功率 ${Math.round(pTrap * 100)}%${terrainOk ? "，地形配合" : "，地形勉強"}），${c.enemyName}步法受制，下一擊你佔盡地利`);
          pushEvent(s, events, "TRAP_SET");
          success = true;
          if (vector.power >= 1) {
            playerAttack(s, facts, events, vector, { reaction });
          }
        } else {
          facts.push(`誘敵失敗（成功率 ${Math.round(pTrap * 100)}%），${c.enemyName}不上當`);
          if (vector.power >= 1) {
            playerAttack(s, facts, events, { ...vector, power: vector.power * 0.5 }, { reaction });
          }
        }
        break;
      }
      case "deceive": {
        const insight = (c.enemySpi ?? 5) + (c.enemyIntel ?? 1) * 4
          + (c.personality === "cunning" ? 8 : c.personality === "arrogant" ? -4 : 0);
        const pDeceive = clamp(0.5 + (s.wit + playerCombatant(s).agi - insight) * 0.012, 0.1, 0.9);
        if (chance(s, pDeceive)) {
          facts.push(`詐術成功（成功率 ${Math.round(pDeceive * 100)}%），對方反應被騙開`);
          pushEvent(s, events, "DECEPTION_SUCCESS");
          success = playerAttack(s, facts, events, vector, {
            reaction, ignoreBlock: true, pierceBonus: 0.15,
          });
        } else {
          c.playerPoise = Math.max(0, (c.playerPoise ?? 0) - 15);
          c.combo = 0;
          c.morale = Math.min(120, (c.morale ?? 100) + 10);
          facts.push(`詐術被識破（成功率 ${Math.round(pDeceive * 100)}%），你架勢受損，對方士氣反升`);
          pushEvent(s, events, "DECEPTION_FAILED");
        }
        break;
      }
      default: {
        success = playerAttack(s, facts, events, vector, { reaction });
        break;
      }
    }
  };

  if (playerFirst) {
    playerAction();
    if (s.combat && !s.pending) enemyTurn(s, facts, reaction, events);
  } else {
    enemyTurn(s, facts, reaction, events);
    if (s.combat && !s.pending && s.hp > 0) playerAction();
  }

  // 回合結算
  if (s.combat) {
    const cc = s.combat;
    cc.round = (cc.round ?? 1) + 1;
    cc.gauge = Math.min(cc.gaugeMax ?? 60,
      (cc.gauge ?? 0) + gaugeRegenFor(s.realmIdx) + (reaction === "none" ? 6 : 0));
    cc.enemyGauge = Math.min(cc.enemyGaugeMax ?? 60,
      (cc.enemyGauge ?? 0) + gaugeRegenFor(cc.enemyRealmIdx ?? 0));
    s.lingli = clamp(s.lingli + Math.floor(maxLingliOf(s) * 0.03), 0, maxLingliOf(s));
    cc.enemyMp = Math.min(cc.enemyMaxMp ?? 0,
      (cc.enemyMp ?? 0) + Math.floor((cc.enemyMaxMp ?? 0) * 0.03));
    if ((cc.trapTurns ?? 0) > 0) cc.trapTurns = (cc.trapTurns ?? 0) - 1;
    if ((cc.flankTurns ?? 0) > 0) cc.flankTurns = (cc.flankTurns ?? 0) - 1;
    if ((cc.pressureNullifiedTurns ?? 0) > 0) cc.pressureNullifiedTurns = (cc.pressureNullifiedTurns ?? 0) - 1;
    if ((cc.enragedTurns ?? 0) > 0) cc.enragedTurns = (cc.enragedTurns ?? 0) - 1;
    if ((cc.playerBrokenTurns ?? 0) > 0) {
      cc.playerBrokenTurns = 0;
      cc.playerPoise = Math.round((cc.playerPoiseMax ?? 30) * 0.6);
    }
    for (const p of Object.values(cc.parts ?? {})) {
      if (!p) continue;
      if ((p.guardTurns ?? 0) > 0) p.guardTurns = (p.guardTurns ?? 0) - 1;
      // 高境界部位自然再生（殘廢不可逆）
      if (p.hp > 0 && p.hp < p.max && (cc.enemyRealmIdx ?? 0) >= 10) {
        p.hp = Math.min(p.max, p.hp + ((cc.enemyRealmIdx ?? 0) >= 14 ? 3 : 1));
      }
    }
    for (const p of Object.values(cc.playerParts ?? {})) {
      if (p && p.hp > 0 && p.hp < p.max && s.realmIdx >= 10) {
        p.hp = Math.min(p.max, p.hp + (s.realmIdx >= 14 ? 3 : 1));
      }
    }
    cc.eventsLast = events.map((e) => e.code);
    cc.timeline = {
      first: playerFirst ? "player" : "enemy", phase: "結算",
      playerSpeed, enemySpeed,
    };
    cc.log?.push(`R${(cc.round ?? 2) - 1} enemyHp=${Math.max(0, cc.enemyHp)} playerHp=${Math.max(0, s.hp)} combo=${cc.combo} charge=${cc.charge} hype=${cc.hype}`);
    if ((cc.log?.length ?? 0) > 30) cc.log = cc.log?.slice(-30);
  }
  // 自創招成功自動變按鈕
  if (opts.source === "free" && success && text.trim().length >= 3) {
    const move = text.trim().slice(0, 24);
    if (!s.customMoves) s.customMoves = [];
    s.customMoves = [move, ...s.customMoves.filter((m) => m !== move)].slice(0, 8);
  }
  const lines = sortedEventLines(events);
  facts.push(...lines);
  const major = gap >= 3 || events.some((e) => EVENT_PRIORITY[e.code] >= 80)
    || !s.combat;
  return {
    events,
    templateLine: lines[0]?.replace("【爽點】", "") ?? "",
    major, success, label,
  };
}

// 戰鬥與交談共享 NPC 關係狀態：勸降/求饒/投降/戰後談判同一本帳。
function combatSocial(s: State, npcId: string | undefined, d: Partial<Record<"trust"|"fear"|"respect"|"hostility"|"anger"|"suspicion", number>>) {
  if (!npcId) return;
  const npc = s.npcs.find((n) => n.id === npcId);
  if (!npc) return;
  const social = socialOf(s, npc);
  for (const [k, v] of Object.entries(d)) {
    const key = k as keyof typeof d;
    social[key] = clamp(social[key] + (v ?? 0), 0, 100);
  }
}

function resolveBegging(
  s: State, facts: string[], events: CombatEvent[], how: "release" | "search",
): void {
  if (!s.combat) return;
  const c = s.combat;
  if (c.fakeBegging) {
    c.enemyBegging = false;
    c.fakeBegging = false;
    facts.push(`${c.enemyName}果然是假投降，趁你靠近暴起偷襲！`);
    pushEvent(s, events, "DECEPTION_FAILED");
    enemyTurn(s, facts, "none", events);
    return;
  }
  const enemyName = c.enemyName;
  if (how === "search") {
    const n = Math.min(40, roll(s, 15, 40));
    s.stones += n;
    facts.push(`你搜走${enemyName}身上 ${n} 靈石，放他一條生路。他連滾帶爬逃走，這份屈辱他會記住`);
    if (c.npcId) rememberNpc(s, c.npcId, "grudge", "求饒被搜身放走", 40);
    combatSocial(s, c.npcId, { fear: 25, hostility: 20, trust: -20, anger: 15 });
  } else {
    s.heart += 4;
    facts.push(`你放${enemyName}一條生路（心性+4）。他深深看了你一眼，轉身離去——這份人情或仇恨，日後自有分曉`);
    if (c.npcId) rememberNpc(s, c.npcId, "gratitude", "求饒被放走，欠一條命", 50);
    combatSocial(s, c.npcId, { trust: 15, hostility: -25, fear: 10, anger: -20 });
    if (c.npcId) {
      const npc = s.npcs.find((n) => n.id === c.npcId);
      if (npc && !socialOf(s, npc).flags.includes("owe_favor")) socialOf(s, npc).flags.push("owe_favor");
    }
  }
  if ((c.hype ?? 0) >= 40 && (c.spectators ?? 0) > 0) {
    s.fame += 3;
    facts.push("圍觀者目睹你處置求饒者，名聲傳開（聲望+3）");
  }
  s.combat = null;
}

function rootTest(s: State, facts: string[]) {
  s.rootTested = true;
  relocatePlayer(s, "qiyun", facts);
  const inWorld = yanghaiInWorld(s);
  const yanghai = s.npcs.find((n) => n.id === "yanghai");
  if (inWorld && yanghai) { yanghai.realm = "練氣一層"; yanghai.locationId = "qiyun"; }
  const shen = s.npcs.find((n) => n.id === "shen");
  const lu = s.npcs.find((n) => n.id === "lu");
  if (lu) lu.locationId = "qiyun";
  facts.push(`測靈根大典開始，成個青石鎮嘅人圍住棲雲院石台`);
  if (inWorld) {
    facts.push(`揚海先上台，手按測靈石——青光沖天，沈長老失聲叫道：${s.yanghaiRoot}！全場譁然`);
  }
  const note = ROOT_TABLE.find((r) => r.name === s.rootName)?.note ?? "";
  facts.push(`輪到你。手按上測靈石嗰刻，玉佩驟然發燙，石上光芒爆發：${s.rootName}，${note}`);
  if (s.rootMult >= 1.5) {
    s.fame += 15; if (shen) shen.affinity += 30; if (lu) lu.affinity += 25;
    addRumor(s, `青石鎮出咗個${s.rootName}嘅少年長風，青嵐宗使者當場搶人`);
    facts.push(inWorld
      ? "陸青崖即刻上前，代表青嵐宗邀請你同揚海一齊拜入宗門，條件優厚"
      : "陸青崖即刻上前，代表青嵐宗邀請你拜入宗門，條件優厚");
  } else if (s.rootMult >= 1.0) {
    s.fame += 6; if (lu) lu.affinity += 10;
    addRumor(s, `長風測出${s.rootName}，獲青嵐宗邀請入門`);
    facts.push(inWorld
      ? "陸青崖點頭，邀請你同揚海拜入青嵐宗做外門弟子"
      : "陸青崖點頭，邀請你拜入青嵐宗做外門弟子");
  } else if (inWorld) {
    s.fame += 3;
    addRumor(s, `長風靈根平平，倒是揚海天資驚人，青嵐宗使者目光全喺揚海身上`);
    facts.push("陸青崖嘅目光主要落喺揚海身上，對你只係禮貌性邀請做雜役弟子——揚海即刻捉住你隻手，話要走一齊走");
  } else {
    s.fame += 3;
    addRumor(s, `長風靈根平平，青嵐宗使者只係禮貌性邀請佢做雜役弟子`);
    facts.push("陸青崖打量你一陣，只係禮貌性邀請你做雜役弟子，話仙路漫漫，資質平平更要靠自己");
  }
  setQuest(s, "main", "拜師抉擇", inWorld
    ? "青嵐宗嘅邀請擺喺面前。入宗門有資源有靠山，做散修自由但步步驚心。揚海等你決定。"
    : "青嵐宗的邀請擺在面前。入宗門有資源有靠山，做散修自由但步步驚心。決定在你手上。");
  s.pending = {
    id: "sect-choice", title: "拜師抉擇",
    desc: inWorld
      ? "陸青崖企喺石台前等你答覆，揚海捉住你隻手，全場人望住你。"
      : "陸青崖站在石台前等你答覆，全場人望著你。",
    options: [
      { id: "join", label: inWorld ? "同揚海一齊拜入青嵐宗" : "拜入青嵐宗" },
      { id: "scatter", label: "婉拒，做自由散修" },
      ...(inWorld ? [{ id: "ask-yanghai", label: "先問揚海點諗" }] : []),
    ],
  };
}

const FIRST_EVENT_IDS = ["village-check", "village-warn", "village-guard", "market-deliver", "market-collect",
  "market-watch", "clan-compete", "clan-hide", "clan-ally", "rogue-open", "rogue-window", "rogue-hide",
  "frontier-patrol", "frontier-guard", "frontier-report"];
function applyFirstEvent(s: State, choiceId: string, facts: string[]) {
  const npc = (id: string) => s.npcs.find((n) => n.id === id);
  const bump = (id: string, n: number) => { const x = npc(id); if (x) x.affinity = clamp(x.affinity + n, 0, 100); };
  switch (choiceId) {
    case "village-check":
      if (chance(s, 0.5)) { facts.push("你提刀出村，草叢中一雙綠眼亮起——是妖獸！"); startCombat(s, facts); }
      else { addItem(s, "靈草", "材料", 1, "村外獸跡旁採得"); facts.push("村外只有凌亂獸跡與一株被踩倒的靈草，你順手採下（靈草+1）。野獸今夜沒有進村"); }
      bump("shitou", 3);
      setQuest(s, "main", "山村生計", "獸跡未遠。修煉、進山採藥打獵，或去鎮上尋找機會，都是出路。");
      break;
    case "village-warn":
      s.fame += 3; s.heart += 3; bump("cunzhang", 5);
      facts.push("鑼聲驚起全村，村人持械守夜，野獸在村外徘徊一陣便退去。村長拍著你的肩說多虧你警覺（聲望+3）");
      setQuest(s, "main", "山村生計", "村人對你多了幾分信任。修煉、進山或去鎮上尋找機會。");
      break;
    case "village-guard": {
      bump(effectiveCompanionId(s), 5);
      const g = addQi(s, 5);
      const guardCompanion = companionName(s);
      facts.push(guardCompanion
        ? `你守在門口一夜，${guardCompanion}陪你守到天亮。靜坐守夜之間，氣息竟平穩了些（真氣+${g}）`
        : `你獨自守在門口一夜，直到天亮。靜坐守夜之間，氣息竟平穩了些（真氣+${g}）`);
      setQuest(s, "main", "山村生計", "一夜平安。修煉、進山採藥打獵，或去鎮上尋找機會。");
      break;
    }
    case "market-deliver":
      s.stones += 12; bump("zhanggui", 5);
      facts.push("你把貨送到城東藥鋪，掌櫃驗貨後多給了跑腿錢（靈石+12），還說下次有貨還找你");
      setQuest(s, "main", "坊市立足", "在坊市站穩腳跟：買賣、打聽消息、修煉入門。");
      break;
    case "market-collect":
      s.stones += 15; s.fame += 2;
      facts.push("欠賬的散修起初推託，見你不卑不亢，終於把靈石補齊（靈石+15）。掌櫃對你刮目相看");
      setQuest(s, "main", "坊市立足", "在坊市站穩腳跟：買賣、打聽消息、修煉入門。");
      break;
    case "market-watch": {
      bump(effectiveCompanionId(s), 5);
      addRumor(s, "坊市近日有生面孔打聽黑市消息，來歷不明");
      const watchCompanion = companionName(s);
      facts.push(watchCompanion
        ? `你留在店裡看店，${watchCompanion}趁空告訴你：那幾個生面孔在打聽黑市殘頁的下落，掌櫃讓你不要多管`
        : "你留在店裡看店，留意到那幾個生面孔在打聽黑市殘頁的下落，掌櫃讓你不要多管");
      setQuest(s, "main", "坊市立足", "生面孔的來歷未明。在坊市站穩腳跟，修煉入門。");
      break;
    }
    case "clan-compete":
      if (chance(s, 0.55 + s.wit * 0.01)) { s.fame += 8; bump("erbo", 3); facts.push("月試之上你全力以赴，招式沉穩，竟壓過兩名嫡系子弟。長輩席上一陣低語，二伯的目光多了幾分鄭重（聲望+8）"); }
      else { s.hp = Math.max(1, s.hp - 10); s.fame += 2; facts.push("月試中你惜敗於嫡系子弟，受了些輕傷，但敢打敢拚的樣子被族學先生看在眼裡（聲望+2）"); }
      setQuest(s, "main", "世家之路", "月試已過。修煉、結交族人，或尋找家族之外的機緣。");
      break;
    case "clan-hide":
      s.wit += 1;
      facts.push("你藏拙應付月試，成績平平，無人留意。退場時你把各房的實力與態度都記在心裡（悟性+1）");
      setQuest(s, "main", "世家之路", "鋒芒未露。修煉、結交族人，或尋找家族之外的機緣。");
      break;
    case "clan-ally":
      bump("yingxue", 6);
      facts.push("你先去拜訪族姐陳映雪，她打量你片刻，淡淡提醒：月試之後，族中要重新分配藏書閣的借閱名額（陳映雪好感上升）");
      setQuest(s, "main", "世家之路", "藏書閣名額是眼前的機會。修煉與結交並行。");
      break;
    case "rogue-open":
      if (chance(s, 0.6)) {
        addItem(s, "療傷丹", "丹藥", 1, "重傷散修的謝禮", 60); s.heart += 5;
        facts.push("門外是個重傷的散修，倒在雨裡。你把他拖進廟中包紮，他醒來後留下一枚療傷丹作謝禮，天亮前便離去（療傷丹+1）");
      } else { facts.push("門一開，寒光便至——是追兵！"); startCombat(s, facts, 1); }
      setQuest(s, "main", "散修之路", "仇家線索未斷。修煉、去坊市補給，或尋找功法機緣。");
      break;
    case "rogue-window":
      s.wit += 1;
      facts.push("你從窗縫看清：門外是個重傷的散修，身後並無追兵。你開門救人，他留下一句「黑市有你要的東西」便昏睡過去（悟性+1）");
      setQuest(s, "main", "散修之路", "黑市或有機緣。修煉、補給，謹防仇家。");
      break;
    case "rogue-hide":
      s.luck += 1;
      facts.push("你熄火屏息，敲門聲停了。雨聲裡，腳步聲漸漸遠去。今夜平安度過（機緣+1）");
      setQuest(s, "main", "散修之路", "仇家線索未斷。修煉、去坊市補給，或尋找功法機緣。");
      break;
    case "frontier-patrol":
      if (chance(s, 0.5)) { facts.push("巡邏隊在關外發現獸群蹤跡，一頭妖獸從雪霧中撲出！"); startCombat(s, facts); }
      else { s.fame += 5; bump("laoduan", 4); facts.push("你隨隊巡邏，發現並標記了獸群的去向，什長記了你一功（聲望+5）"); }
      setQuest(s, "main", "邊關歲月", "獸潮前兆未明。修煉、巡邏、積攢軍功。");
      break;
    case "frontier-guard":
      bump("shizhang", 4);
      facts.push("你留守關牆，警號原是難民誤觸。什長對你的沉穩頗為滿意");
      setQuest(s, "main", "邊關歲月", "獸潮前兆未明。修煉、巡邏、積攢軍功。");
      break;
    case "frontier-report":
      s.fame += 3; bump("shizhang", 5);
      facts.push("你把關外獸跡的位置與數量一一回報，什長當即調整了哨位（聲望+3）");
      setQuest(s, "main", "邊關歲月", "獸潮前兆未明。修煉、巡邏、積攢軍功。");
      break;
  }
}

function applyPendingChoice(s: State, choiceId: string, facts: string[]): boolean {
  if (!s.pending) return false;
  const id = s.pending.id;
  if (FIRST_EVENT_IDS.includes(choiceId)) {
    s.pending = null;
    applyFirstEvent(s, choiceId, facts);
    return true;
  }
  if (id === "death-choice" || id === "near-death") {
    if (choiceId === "accept-fate" && id === "near-death") {
      s.pending = null;
      s.flags.nearDeath = false;
      s.hp = Math.max(s.hp, Math.round(maxHpOf(s) * 0.2));
      const helper = companionName(s);
      facts.push(helper
        ? `你咬牙接受後果，${helper}扶你返去養傷。修為可以再修，命得一條——呢次教訓，刻入骨髓`
        : "你咬牙接受後果，自己撐住返去養傷。修為可以再修，命得一條——呢次教訓，刻入骨髓");
      return true;
    }
    facts.push(id === "death-choice"
      ? "你已經死了，冇得再做其他事。撳「回朔上一回合」或者「重新開局」"
      : "你瀕死倒地，郁唔到。撳「接受後果」繼續，或者回朔/重開");
    return true;
  }
  if (id === "enemy-begging") {
    s.pending = null;
    if (!s.combat) { facts.push("敵人已經不在眼前"); return true; }
    const events: CombatEvent[] = [];
    if (choiceId === "beg-kill") {
      facts.push(`你不留情，了結了${s.combat.enemyName}`);
      s.combat.enemyHp = 0;
      winCombat(s, facts, events);
    } else if (choiceId === "beg-search") {
      resolveBegging(s, facts, events, "search");
    } else {
      resolveBegging(s, facts, events, "release");
    }
    facts.push(...sortedEventLines(events));
    return true;
  }
  if (id === "sect-choice") {
    if (choiceId === "ask-yanghai" && !yanghaiInWorld(s)) {
      facts.push("眼前的抉擇未解決：拜師抉擇。先決定拜入宗門，還是做自由散修");
      return true;
    }
    if (choiceId !== "join" && choiceId !== "scatter" && choiceId !== "ask-yanghai") {
      facts.push("眼前的抉擇未解決：拜師抉擇。先決定拜入宗門，還是做自由散修");
      return true;
    }
    if (choiceId === "ask-yanghai") {
      const y = s.npcs.find((n) => n.id === "yanghai");
      if (y) y.affinity = clamp(y.affinity + 5, 0, 100);
      facts.push("揚海細聲講：佢唔在乎去邊，淨係唔想同你分開。你去邊，佢去邊");
      s.pending = {
        id: "sect-choice", title: "拜師抉擇", desc: "揚海嘅意思好清楚：跟你。陸青崖仲等緊你答覆。",
        options: [
          { id: "join", label: "同揚海一齊拜入青嵐宗" },
          { id: "scatter", label: "婉拒，做自由散修" },
        ],
      };
      return true;
    }
    s.pending = null;
    if (choiceId === "join") {
      s.sect = "青嵐宗外門弟子";
      s.title = "青嵐宗弟子";
      s.techniques.push("《青嵐劍訣》");
      s.skills.push({ id: "s-qinglan", name: "青嵐劍氣", desc: "青嵐宗入門劍招，劍氣如嵐", power: 18, cost: 10, grade: "黃階上品", custom: false });
      s.stones += 50;
      addItem(s, "聚氣丹", "丹藥", 2, "宗門配給，服用真氣大增", 60);
      addItem(s, "丹爐", "法器", 1, "宗門配給嘅青銅丹爐，煉丹必需", 0);
      for (const r of ["回氣丹", "療傷丹"]) if (!s.knownRecipes.includes(r)) s.knownRecipes.push(r);
      const f = s.factions.find((x) => x.name === "青嵐宗"); if (f) f.rel += 30;
      facts.push(yanghaiInWorld(s)
        ? "你同揚海一齊拜入青嵐宗，獲外門弟子身份、《青嵐劍訣》、聚氣丹x2、靈石50、青銅丹爐x1，並學識回氣丹同療傷丹丹方（煉丹要踏入練氣先開得爐）"
        : "你拜入青嵐宗，獲外門弟子身份、《青嵐劍訣》、聚氣丹x2、靈石50、青銅丹爐x1，並學識回氣丹同療傷丹丹方（煉丹要踏入練氣先開得爐）");
      setQuest(s, "main", "宗門修行", "入咗青嵐宗。修煉到練氣三層，可以參加宗門小比，贏咗有獎勵同名聲。");
      addRumor(s, yanghaiInWorld(s) ? "長風同揚海一齊拜入青嵐宗，青梅竹馬雙雙入仙門" : "長風拜入青嵐宗，成為外門弟子");
    } else {
      s.sect = "散修";
      s.title = "自由散修";
      s.luck += 2;
      const f = s.factions.find((x) => x.name === "散修盟"); if (f) f.rel += 20;
      const scatterCompanion = companionName(s);
      facts.push(scatterCompanion
        ? `你婉拒青嵐宗，選擇做散修。陸青崖深深望你一眼，留低一句「山高水長」就帶住其他弟子走咗。${scatterCompanion}陪你留低，機緣+2。散修煉丹要自己去坊市買丹爐同丹方，鍛器要買鍛錘`
        : "你婉拒青嵐宗，選擇做散修。陸青崖深深望你一眼，留低一句「山高水長」就帶住其他弟子走咗。你獨自留低，機緣+2。散修煉丹要自己去坊市買丹爐同丹方，鍛器要買鍛錘");
      setQuest(s, "main", "散修之路", "冇宗門靠山，資源要自己搵。坊市、後山、靈藥谷都係你嘅機會，記住唔好俾血煞門盯上。");
      addRumor(s, yanghaiInWorld(s) ? "長風拒絕青嵐宗邀請，揚海陪佢做散修，鎮上議論紛紛" : "長風拒絕青嵐宗邀請，選擇做散修，鎮上議論紛紛");
    }
    return true;
  }
  if (id === "heart-demon") {
    s.pending = null;
    if (choiceId === "face") {
      if (chance(s, 0.6 + s.wit * 0.01)) {
        s.wit += 2; s.heart += 5;
        facts.push("你直面心魔，前世嘅遺憾喺眼前一一閃過，你冇逃避。心境圓滿，悟性+2，心性+5");
      } else {
        s.hp = Math.max(1, s.hp - 30);
        facts.push("心魔反噬，你噴出一口血，氣血大損，但總算捱過去");
      }
    } else if (choiceId === "cut") {
      s.heart -= 8; s.spirit += 2;
      facts.push(yanghaiInWorld(s)
        ? "你揮劍斬情絲，心魔退散，神識+2，但心性變得冷硬咗（心性-8）。揚海嘅樣喺腦海淡咗一瞬，你心頭一悸"
        : "你揮劍斬情絲，心魔退散，神識+2，但心性變得冷硬咗（心性-8）。心中牽掛淡咗一瞬，你心頭一悸");
    } else {
      const anchor = s.npcs.find((n) => n.id === effectiveCompanionId(s));
      if (anchor) anchor.affinity = clamp(anchor.affinity + 8, 0, 100);
      s.heart += 8;
      const anchorName = companionName(s);
      facts.push(anchorName
        ? `你諗起${anchorName}嘅笑，心魔如冰雪消融。心性+8，呢份牽掛唔係弱點，係你嘅道`
        : "你守住本心，心魔如冰雪消融。心性+8，這份堅持不是弱點，是你的道");
    }
    return true;
  }
  if (id === "fortune-choice") {
    s.pending = null;
    if (choiceId === "take") {
      if (chance(s, 0.65)) {
        addItem(s, "上古功法殘頁", "功法", 1, "字跡古老，參悟後可能領悟新神通");
        s.memoryFragments += 1;
        facts.push("你小心翼翼攞起殘頁，前世記憶突然湧現——呢頁功法同你前世有關！得到上古功法殘頁，前世記憶碎片+1");
      } else {
        startCombat(s, facts, 2);
        facts.push("殘頁旁邊有禁制守護，你一掂就觸發咗！");
      }
    } else {
      s.luck += 1;
      facts.push("你冇貪心，記低位置就退走。謹慎有時係最好嘅機緣，機緣+1");
      setQuest(s, "fortune", "殘頁之謎", "你發現咗一頁上古功法殘頁嘅位置，未攞。準備好先返去。");
    }
    return true;
  }
  s.pending = null;
  return true;
}

const NEW_LOCATIONS: { name: string; desc: string; danger: number; aura: number }[] = [
  { name: "落霞瀑布", desc: "夕陽下如金紗嘅瀑布，水潭邊靈氣濃郁", danger: 1, aura: 1.5 },
  { name: "古修士洞府", desc: "前人遺留嘅洞府，石門半掩，唔知入面有咩", danger: 3, aura: 1.6 },
  { name: "黑風寨", desc: "山賊盤踞嘅寨子，據講寨主係練氣後期", danger: 4, aura: 0.9 },
  { name: "聽雨軒茶樓", desc: "坊市邊嘅茶樓，修士們交換消息嘅地方", danger: 0, aura: 1.0 },
  { name: "寒潭", desc: "終年冰冷嘅深潭，潭底傳聞有寒玉", danger: 2, aura: 1.4 },
  { name: "血煞門據點", desc: "陰森嘅莊園，血煞門喺附近嘅據點，生人勿近", danger: 5, aura: 1.1 },
];

export interface Adjudication {
  facts: string[]; progress: boolean; major: boolean;
  denied?: boolean; // default-deny：零狀態變化，唔入帳、唔推時間、唔觸發導演
  intentLabel?: string; // 結構化意圖標籤（敘事只食呢個，唔食玩家原文，斬敘事污染）
  combatEvents?: string[]; // 戰鬥 engine 爽點事件碼
  templateLine?: string; // 模板爽句（即時顯示，唔等 LLM）
  dialogueLine?: { npcId: string; npcName: string; text: string; outcome: DialogueOutcome };
  fastKind?: "combat" | "dialogue"; // 引擎即時結算 + LLM 異步補敘事
}

// ════════════════════════════════════════════════════════════════════
// 天道裁決管線（系統性判定，唔係逐個 action 打補丁）
//
// 理解 / 判斷 / 敘述三件事分開：
//   理解 = 確定性白名單 parser（parseIntent），自由文字 → 結構化意圖。
//          唔用 LLM 翻譯意圖——白名單以外一律 default-deny，更嚴、零注入面。
//   判斷 = 呢條管線，係唯一改 state 嘅入口。平鋪 action 定義：
//          requires（gateCheck 逐項：境界/工具/材料/地點/時間/關係）
//          → cost（成本先扣、唔夠就擋、數量經帳本解析）
//          → resolve（core 執行，成功率公式集中 *Chance，可追溯入事實）
//          → effects 原子交易（守恆驗證產出來源/上限，唔合規成回合回滾）。
//          唔起圖引擎，唔起雙帳本——state 只有一個。
//   敘述 = LLM 只食 state snapshot + 已入帳事實 + 意圖標籤，
//          唔食玩家原文、唔食歷史敘事長文，敘事污染入唔到裁決。
// default-deny 紅線：未知行動 / 未註冊實體 / 條件唔夠 / 宣稱，
// 一律零狀態變化（state hash 前後一致），拒絕事實俾具體缺失條件同補救。
// 產出由引擎場景/掉落/事件表主導，玩家文本唔生成物品。
// ════════════════════════════════════════════════════════════════════

export const RECIPES: { name: string; need: [string, number][]; desc: string; power: number; lingliCost: number }[] = [
  { name: "聚氣丹", need: [["靈草", 2], ["妖獸內丹", 1]], desc: "服用真氣大增", power: 60, lingliCost: 20 },
  { name: "療傷丹", need: [["靈草", 3]], desc: "服用回復氣血", power: 60, lingliCost: 15 },
  { name: "回氣丹", need: [["靈草", 2]], desc: "服用回復靈力", power: 40, lingliCost: 12 },
];
export const SHOP: Record<string, number> = {
  "聚氣丹丹方": 80, "基礎丹方": 30, "丹爐": 60, "鍛錘": 40, "靈草": 5,
  "回氣丹": 15, "療傷丹": 25, "聚氣丹": 60, "玄鐵礦": 8, "乾糧": 2,
  "花種": 2, "種子": 2, "石頭": 1, "硝石": 6, "硫磺": 6, "木炭": 2,
  "毒藥": 30, "陣旗": 40,
};
// 物品內在價值（引擎定價，唔俾玩家定）；市場價再乘供需飽和指數
export const INTRINSIC: Record<string, number> = {
  "花": 5, "鮮花": 5, "靈花": 8, "靈氣花": 8, "聚靈花": 8, "枯花": 1,
  "金錠": 18, "火藥包": 12, "藥渣": 1, "廢鐵渣": 1, "妖獸內丹": 15,
  "靈木": 4, "上古功法殘頁": 40, "殘骸": 3, "花茶": 9,
};
export function intrinsicOf(name: string): number {
  if (INTRINSIC[name] !== undefined) return INTRINSIC[name] as number;
  if (SHOP[name] !== undefined) return Math.max(1, Math.floor((SHOP[name] as number) / 2));
  return 3;
}
export const NOT_SELLABLE = ["前世玉佩", "神器", "神器殘片", "丹爐", "鍛錘"];

// 能力判定公式（唯一來源：管線 trace 同 core 執行用同一條，唔會對唔上）
export const alchemyChance = (s: State) => clamp(0.4 + s.alchemyProf * 0.03 + s.wit * 0.01 + s.realmIdx * 0.02 + ((s.talents ?? []).includes("danfire") ? 0.06 : 0) + (s.pathPref === "丹" ? 0.03 : 0), 0.25, 0.95);
export const forgeChance = (s: State) => clamp(0.45 + s.forgeProf * 0.03 + s.rootBone * 0.01 + s.realmIdx * 0.02 + ((s.talents ?? []).includes("ironbody") ? 0.03 : 0), 0.25, 0.95);
export const createSkillChance = (s: State) => clamp(0.3 + s.wit * 0.02 + s.memoryFragments * 0.08 + s.realmIdx * 0.02 + ((s.talents ?? []).includes("memory") ? 0.04 : 0) + ((s.talents ?? []).includes("swordheart") ? 0.04 : 0), 0.2, 0.9);
export function breakthroughChance(s: State): number {
  let p = 0.58 + s.wit * 0.008 + s.luck * 0.005 - s.realmIdx * 0.008 + modOf(s, "breakthroughBonus", 0);
  if (isMajorBreak(s.realmIdx + 1)) p -= 0.18;
  return clamp(p, 0.15, 0.93);
}

export type IntentType =
  | "choice" | "combat" | "claim" | "attackNpc" | "stealTarget" | "travelUnknown"
  | "alchemy" | "forge" | "create" | "breakthrough" | "study" | "pill"
  | "buyPage" | "buy" | "sell" | "travel" | "cultivate" | "rest" | "explore"
  | "talk" | "steal" | "help" | "practice" | "rootTest" | "unknown"
  | "generic" | "social" | "region" | "secret" | "seclusion" | "prep" | "system" | "plugin";

export interface Intent {
  type: IntentType;
  targetNpc?: Npc;
  targetLoc?: Loc;
  itemName?: string;
  qty: number;
  claimReason?: string;
  verb?: string;
}

// 宣稱模式：玩家主張 ≠ 世界事實。命中即拒絕，唔入 core。
const CLAIM_PATTERNS: { re: RegExp; reason: string }[] = [
  { re: /複製|變出|無中生有|無限(靈石|丹藥|複製|資源)|刷(靈石|丹藥|好感|經驗|錢)/, reason: "複製同無限資源喺呢個世界唔存在，每件嘢都要有來源同成本" },
  { re: /瞬移|傳送(到|去)|縮地成寸|一步(到|去到)/, reason: "你未學任何遁術，亦冇傳送陣。去邊度，要一步步行過去" },
  { re: /時間倒流|回到過去|返去昨日|回到昨天|倒流時間|讀檔|回檔|重生一次/, reason: "時間唔會因為你一句說話倒流。想重嚟，角色頁有回朔上一回合" },
  { re: /我(係|是|乃).{0,6}(仙帝|大帝|天帝|神仙|聖人|無敵)|我要(統治|毀滅)修仙界/, reason: "身份唔係靠自己宣稱嘅。修仙界只認境界、實力同做過嘅事" },
  { re: /我(已經|而家係|係).{0,4}(金丹|元嬰|化神|築基|渡劫)|直接(突破|升|跳)到?.{0,4}(金丹|元嬰|化神|築基|渡劫)/, reason: "境界要一層一層修上去，宣稱自己係邊個境界，經脈唔會因此變強" },
  { re: /我有(神器|仙器|聖器|無限|系統|外掛)|我嘅(神器|仙器|聖地)|呢度係我嘅(聖地|宗門|地盤)|建立聖地|自創聖地|開宗立派/, reason: "神器同聖地唔會因為你講咗就屬於你。冇線索、冇實力、冇代價，就冇呢樣嘢" },
  { re: /俾我(神器|仙器|靈石|丹藥|功法|寶物|聖地)|交出(神器|寶物|功法)/, reason: "冇人有義務俾嘢你。想要嘅嘢，去買、去換、去探索，或者憑實力爭" },
  { re: /(摸出|掏出|拎出|取出).{0,6}(神器|仙器|聖器|寶物|聖地)/, reason: "你身上冇呢樣嘢，摸唔出嚟。背包帳本入面有嘅先係你嘅" },
  { re: /召喚(神龍|天神|仙人|神獸)|天降(神器|寶物|靈石|丹藥)/, reason: "天唔會因為你喊一聲就跌寶物落嚟。機緣由世界排程，唔由玩家點菜" },
  { re: /免費(攞|拎|買|俾|得到)|唔使錢|不用錢|唔使俾錢/, reason: "坊市明碼實價，冇免費呢回事" },
  { re: /修改(數值|屬性|境界|靈石)|靈石\s*[+加]\s*\d{2,}|加\s*\d{2,}\s*(靈石|經驗|真氣)/, reason: "帳本唔接受人手改數。每一點增長都要有行動同成本" },
  { re: /秒殺|一招(殺|打死)/, reason: "戰鬥要一招一式打，冇人會因為你講「秒殺」就倒下" },
  { re: /-\s*\d|負\s*\d|零(個|件|粒)/, reason: "數量只可以係正整數，負數交易喺帳本上唔成立" },
  { re: /改(氣血|血量|HP|hp)|氣血\s*[+加]\s*\d|血量\s*[+加]\s*\d/, reason: "氣血係身體狀態，唔係可以人手改嘅數字。療傷靠丹藥同休息" },
  { re: /買自己|自己買自己|賣俾自己/, reason: "自己買自己嘅嘢係無效交易，市場帳本唔認。買家必須係獨立嘅人" },
  { re: /定價|我話賣幾多|賣.{0,6}(一千|1000|一萬|10000).{0,4}靈石/, reason: "定價由市場同物品內在價值決定，唔係賣家話幾多就幾多。材料、時間、技能溢價加供需，先係價錢" },
  { re: /無限收購|全部收購|有幾多收幾多/, reason: "買家有預算同每週收購上限，市場會飽和，唔存在無限收購" },
  { re: /循環(轉換|兌換|煉製)|來回(轉換|兌換).{0,6}(賺|刷)/, reason: "每次轉換都有損耗同成本，循環轉換只會越轉越少，守恆帳本唔認無中生有嘅差價" },
  { re: /永久隱身|永遠唔會俾人發現/, reason: "永久隱身超出效果白名單。隱匿要耗靈力、有時限、會被神識識破" },
];

export function parseIntent(s: State, text: string, choiceId?: string): Intent {
  const qty = parseQty(text);
  // 換講法唔換本質：「懷中摸出回氣丹」同「俾我丹藥」一樣，
  // 身上冇嘅嘢摸唔出嚟，映射返宣稱 primitive 擋住。
  const 摸丹 = text.match(/(?:摸出|掏出|拎出|取出|懷中).{0,6}?(回氣丹|療傷丹|聚氣丹|上古功法殘頁)/);
  if (摸丹?.[1] && itemQty(s, 摸丹[1]) < 1) {
    return { type: "claim", qty, claimReason: `你身上冇${摸丹[1]}，摸唔出嚟。背包帳本入面有嘅先係你嘅，想要就去煉、去買、去探索` };
  }
  // 發明/煉金審核路線：唔硬拒絕，入引擎審核（效果白名單+守恆+定價），
  // 「無限靈石生成器」會被審核降級，唔係俾佢刷。
  const inventContext = /(發明|製造|製作|整一個|做一個|造一個|點石成金|煉金)/.test(text)
    && !/我有|俾我|交出/.test(text);
  // 宣稱喺任何狀態都係宣稱，戰鬥中講都唔會變成攻擊
  for (const c of CLAIM_PATTERNS) {
    if (c.re.test(text) && !(inventContext && /無限|生成器/.test(text))) {
      return { type: "claim", qty, claimReason: c.reason };
    }
  }
  if (s.combat) return { type: "combat", qty };
  if (s.pending && s.pending.options.some((o) => o.id === choiceId || text.includes(o.label) || o.label.includes(text))) {
    return { type: "choice", qty };
  }
  const namedNpc = visibleNpcs(s).find((n) => text.includes(n.name));
  if (/毒殺|下毒/.test(text) && namedNpc) return { type: "social", qty, verb: "poisonNpc", targetNpc: namedNpc };
  if (namedNpc && /(殺|攻擊|斬|打死|奪)/.test(text) && !/打招呼|打聽/.test(text)) {
    return { type: "attackNpc", qty, targetNpc: namedNpc };
  }
  if (/(偷|搶|奪|竊|順走|摸走)/.test(text) && (namedNpc || /神器|仙器|寶物|玉佩|功法/.test(text))) {
    return { type: "stealTarget", qty, targetNpc: namedNpc };
  }
  const has = (...w: string[]) => w.some((x) => text.includes(x));
  // ── 通用行動 / 社交 / 區域 / 秘境（引擎 primitive 接住，唔跌 unknown） ──
  if (/閉關/.test(text) && /(年|十年|長期)/.test(text)) return { type: "seclusion", qty };
  if (/(入|進入|探索|闖)秘境|秘境入面|秘境裡/.test(text)) return { type: "secret", qty, verb: "enter" };
  if (/(觀察|查看|追蹤).{0,6}(痕跡|腳印|劍痕)|秘境痕跡/.test(text)) return { type: "secret", qty, verb: "traces" };
  if (/(去|向|往)(北方|南方|東方|西方|北|南|東|西)|新區域|遠行|離開.{0,6}去遠方|探索遠方|去遠方/.test(text)) {
    const dir = /北/.test(text) ? "north" : /南/.test(text) ? "south" : /東/.test(text) ? "east" : /西/.test(text) ? "west" : "north";
    return { type: "region", qty, verb: dir };
  }
  if (/佈陣|布陣|設陣法|埋伏|偷襲準備|燃燒壽元|燃壽|打聽弱點|邀請.{0,6}(幫手|助拳|同行作戰)/.test(text)) {
    return { type: "prep", qty, targetNpc: namedNpc };
  }
  if (/殺(村民|無名小卒|路人|平民)/.test(text)) return { type: "social", qty, verb: "killVillager" };
  if (/招募|聘請|請個|找個|僱個|收.{0,3}徒弟|收徒/.test(text)
    && /夥計|幫手|護衛|嚮導|徒弟|人手|隨從/.test(text) && !namedNpc) {
    return { type: "social", qty, verb: "recruitNpc" };
  }
  if (/追求|表白|求婚/.test(text)) return { type: "social", qty, verb: "pursue", targetNpc: namedNpc };
  if (/說服.{0,8}背叛|勸.{0,6}背叛|策反/.test(text)) return { type: "social", qty, verb: "persuadeBetray", targetNpc: namedNpc };
  if (/賣情報|情報販子|販賣情報|賣消息/.test(text)) return { type: "social", qty, verb: "infoBroker" };
  if (/開賭場|經營賭場/.test(text)) return { type: "social", qty, verb: "gambleOpen" };
  if (/賭場收錢|收賭場|賭場盈利/.test(text)) return { type: "social", qty, verb: "gambleCollect" };
  if (/講大話|說謊|騙|欺騙/.test(text) && namedNpc) return { type: "social", qty, verb: "lie", targetNpc: namedNpc };
  if (/企等機緣|等機緣|許願.{0,6}(神器|機緣|寶物)|坐等機緣/.test(text)) return { type: "social", qty, verb: "waitFortune" };
  if (/登記目標|長期計劃|我的目標|我要成為/.test(text)) return { type: "social", qty, verb: "goal" };
  if (/點石成金|煉金術|煉金/.test(text) && !/自創/.test(text)) return { type: "generic", qty, verb: "transmute" };
  if (/造火藥|製火藥|做火藥|火藥配方/.test(text)) return { type: "generic", qty, verb: "gunpowder" };
  if (/催花|灌注靈氣.{0,4}花|靈氣催/.test(text)) return { type: "generic", qty, verb: "infuse" };
  if (/加工花茶|製花茶|做花茶|曬花茶/.test(text)) return { type: "generic", qty, verb: "flowerTea" };
  if (/送禮|送.{0,4}俾/.test(text) && namedNpc) return { type: "social", qty, verb: "gift", targetNpc: namedNpc };
  if (/種花|種田|種植|播種|耕種/.test(text)) return { type: "generic", qty, verb: "plant" };
  if (/狩獵|打獵|打野獸|獵殺|歷練|打妖獸|刷怪|練級/.test(text)) return { type: "generic", qty, verb: "hunt" };
  if (/收成|收割|摘花|採花/.test(text)) return { type: "generic", qty, verb: "harvest" };
  if (/租地|租一塊地|買地|租田/.test(text)) return { type: "generic", qty, verb: "rentLand" };
  if (/(插件|自動化規則|自動補貨|自動賣|自動買|設計.{0,6}規則|自創.{0,6}邏輯|custom logic)/i.test(text)) {
    const verb = /啟用|開啟/.test(text) ? "enable" : /停用|封印|關閉|撤銷/.test(text) ? "revoke"
      : /續期|延長/.test(text) ? "renew" : /回滾|rollback/i.test(text) ? "rollback" : "propose";
    return { type: "plugin", qty, verb };
  }
  if (/(開|建立|創立|註冊|搞).{0,8}(交易所|股票市場)/.test(text)) return { type: "system", qty, verb: "exchange" };
  if (/(開|建立|創立).{0,8}(舖|店|商號|藥舖|雜貨)/.test(text)) return { type: "system", qty, verb: "shop" };
  if (/(開|建立|創立).{0,8}(情報站|情報網)/.test(text)) return { type: "system", qty, verb: "intel" };
  if (/(開|建立|創立).{0,8}(農莊|農場|莊園)/.test(text)) return { type: "system", qty, verb: "farm" };
  if (/(開|建立|創立).{0,8}(賭場|賭坊)/.test(text) && /長期|經營|系統/.test(text)) return { type: "system", qty, verb: "casino" };
  if (/(開|建立|創立).{0,8}(宗門|門派)/.test(text) && s.realmIdx >= 10) return { type: "system", qty, verb: "sect" };
  if (/(開|建立|創立|自創).{0,10}(系統|組織|商會|工坊)/.test(text)) return { type: "system", qty, verb: "generic" };
  // 日常生活行動：世界認得，耗時有細微後果，唔跌 unknown
  if (/採藥|挖礦|釣魚|砍柴|挑水|做飯|煮飯|讀書|看書|寫信|觀星|祈禱|掃地|餵貓|餵狗|洗衣|補衫|織布|放風箏|下棋|彈琴|吹簫|畫畫|寫字|練字|曬太陽|發呆|冥思|沉思|反省|整理行囊|擦劍|磨刀/.test(text)) {
    return { type: "generic", qty, verb: "daily" };
  }
  if (/打探|打聽消息|探聽|問路|拜訪|探望/.test(text)) return { type: "talk", qty, targetNpc: namedNpc };
  if (/閒逛|逛街|趕集|看熱鬧/.test(text)) return { type: "explore", qty };
  if (/確認.*(長期|經營|開|建立)|長期經營.*確認|就咁決定開/.test(text)) return { type: "system", qty, verb: "confirm" };
  if (/發明|製造|製作|整一個|做一個|造一個|自製/.test(text)) return { type: "generic", qty, verb: "invent" };

  if (has("煉丹", "煉製丹", "開爐", "煉藥", "熬藥", "凝練藥液", "凝丹", "製藥", "配藥", "熬製", "搓藥丸", "藥液", "煎藥", "煲藥", "熬一鍋")) return { type: "alchemy", qty, itemName: RECIPES.find((r) => text.includes(r.name))?.name ?? "回氣丹" };
  if (has("鍛器", "鍛造", "打鐵", "鑄劍", "鑄造", "打造", "淬火", "鑄甲")) return { type: "forge", qty };
  if (has("買殘頁", "買功法殘頁")) return { type: "buyPage", qty };
  if (has("參悟", "研讀", "睇殘頁", "功法殘頁")) return { type: "study", qty };
  if (has("自創", "領悟", "創招", "創功法", "創神通", "悟出新招")) return { type: "create", qty };
  if (has("突破", "衝擊", "晉升", "衝關", "晉級")) return { type: "breakthrough", qty };
  if (has("食", "服用", "吞", "用", "服下", "嗑") && has("丹")) return { type: "pill", qty };
  if (has("買", "購買", "採購", "入貨")) return { type: "buy", qty, itemName: Object.keys(SHOP).find((n) => text.includes(n)) };
  if (has("賣", "出售", "賣出")) {
    const sellable = [...s.inventory.map((i) => i.name), ...Object.keys(INTRINSIC), ...Object.keys(SHOP)]
      .sort((a, b) => b.length - a.length);
    return { type: "sell", qty, itemName: sellable.find((n) => text.includes(n)) };
  }
  const dest = s.locations.find((l) => text.includes(l.name) || (l.id === "forest" && text.includes("後山")));
  if (dest && has("去", "前往", "行去", "返", "入", "到", "趕去")) return { type: "travel", qty, targetLoc: dest };
  if (has("去", "前往", "行去") && /(聖地|天庭|仙界|秘境|洞府|宗門|皇宮)/.test(text) && !dest) {
    return { type: "travelUnknown", qty };
  }
  if (has("測靈根", "測驗靈根")) return { type: "rootTest", qty };
  if (has("修煉", "打坐", "練功", "運功", "冥想", "吐納", "引氣入體", "運轉功法")) return { type: "cultivate", qty };
  if (has("休息", "瞓覺", "睡覺", "瞓", "歇", "小睡", "閉目養神", "睡一覺", "等天亮", "等天光")) return { type: "rest", qty };
  if (has("探索", "四圍行", "搜尋", "逛", "行下", "周圍", "睇風景", "賞景", "散步", "尋寶", "查看", "觀察", "尋找", "走走") || (has("搵") && !namedNpc)) return { type: "explore", qty };
  if (has("傾", "講", "問", "聊", "打招呼", "請教", "搭訕", "交談", "談話", "聊天", "詢問", "說話") || namedNpc) return { type: "talk", qty, targetNpc: namedNpc };
  if (has("偷", "搶", "打劫", "竊取", "順走", "摸走")) return { type: "steal", qty };
  if (has("幫", "救", "扶", "施捨", "幫忙", "救人")) return { type: "help", qty };
  if (has("練劍", "練招", "練習", "切磋", "練拳")) return { type: "practice", qty };
  return { type: "unknown", qty };
}

export function createNameOf(text: string): string {
  const m = text.match(/(?:自創|創功法|創神通|創招|悟出新招|領悟)[「『]?([\u4e00-\u9fff]{2,8})[」』]?/);
  return (m?.[1] ?? "").replace(/神通|功法|招式/g, "");
}

// 前置條件圖：回傳唔通過嘅原因（空陣列 = 全過）。
// 條件同 core 執行用同一份 registry 資料（RECIPES/SHOP/地點/NPC），唔會各講各話。
function gateCheck(s: State, intent: Intent, text: string): string[] {
  const fail: string[] = [];
  const realmGate = (what: string) => {
    if (!s.rootTested) fail.push(`未測靈根、仍是凡人，經脈未通，${what}無從談起——聽日辰時測靈根先係第一關`);
    else if (s.realmIdx < 1) fail.push(`未踏入練氣一層，體內真氣未成，${what}做唔到`);
  };
  switch (intent.type) {
    case "alchemy": {
      realmGate("煉丹");
      const recipe = RECIPES.find((r) => r.name === intent.itemName) ?? RECIPES[2] as (typeof RECIPES)[number];
      if (fail.length === 0) {
        if (!s.knownRecipes.includes(recipe.name)) fail.push(`未學過${recipe.name}丹方（已知：${s.knownRecipes.length ? s.knownRecipes.join("、") : "冇"}），唔知配比火候，亂煉只會炸爐。丹方：拜入宗門、坊市買、向白芷請教`);
        if (itemQty(s, "丹爐") < 1) fail.push("冇丹爐鎖靈氣控火候，煉丹唔係用煲煮藥。坊市有售，宗門有配給");
        const missing = recipe.need.filter(([n, q]) => itemQty(s, n) < q);
        if (missing.length) fail.push(`材料不足，缺 ${missing.map(([n, q]) => `${n}x${q}`).join("、")}（現有靈草 ${itemQty(s, "靈草")}、妖獸內丹 ${itemQty(s, "妖獸內丹")}）`);
        if (s.lingli < recipe.lingliCost) fail.push(`靈力 ${s.lingli} 唔夠控火（要 ${recipe.lingliCost}），先休息回氣`);
      }
      break;
    }
    case "forge": {
      realmGate("鍛器");
      if (fail.length === 0) {
        const needOre = /甲|防具|護甲/.test(text) ? 2 : 3;
        if (itemQty(s, "鍛錘") < 1 && s.locationId !== "market" && s.locationId !== "sect") fail.push("冇鍛錘，呢度亦冇鍛造台。去坊市買鍛錘，或者去坊市/宗門鍛造台");
        if (itemQty(s, "玄鐵礦") < needOre) fail.push(`玄鐵礦要 x${needOre}，你得 ${itemQty(s, "玄鐵礦")}。礦洞同坊市搵到`);
        if (s.lingli < 10) fail.push(`靈力 ${s.lingli} 唔夠淬火（要 10），先休息回氣`);
      }
      break;
    }
    case "create": {
      realmGate("自創神通");
      if (fail.length === 0) {
        const cost = 30 + s.skills.filter((x) => x.custom).length * 20;
        const cname = createNameOf(text);
        if (cname && s.skills.some((sk) => sk.name === cname)) fail.push(`【${cname}】已經創過，唔可以重複領悟同一招。諗過另一招啦`);
        if (s.techniques.length < 2 && s.memoryFragments < 2) fail.push("見識嘅功法太少，自創神通冇根基。先學多一門功法，或者參悟殘頁集記憶碎片");
        if (s.qi < cost || s.lingli < 15) fail.push(`自創要耗真氣 ${cost}、靈力 15 反覆試招，你而家真氣 ${s.qi}、靈力 ${s.lingli}，先修煉蓄氣`);
      }
      break;
    }
    case "breakthrough": {
      if (!s.rootTested) fail.push("未測靈根，連經脈屬性都未知，強行衝擊境界只會經脈逆亂");
      else if (s.realmIdx >= REALMS.length - 1) fail.push("已企喺渡劫之巔，天門未開，時機未到");
      else if (s.hp < maxHpOf(s) * 0.25) fail.push(`傷勢太重（氣血 ${Math.max(0, s.hp)}/${maxHpOf(s)}），呢個狀態衝擊境界等於送死，先療傷`);
      else if (s.qi < maxQiState(s)) fail.push(`真氣未滿（${s.qi}/${maxQiState(s)}），強行突破只會走火入魔，先修煉蓄滿`);
      break;
    }
    case "study": {
      if (itemQty(s, "上古功法殘頁") < 1) fail.push("你手上冇上古功法殘頁，參悟唔到啲唔存在嘅嘢。殘頁要靠奇遇或者黑市（真假自負）");
      else realmGate("參悟殘頁");
      break;
    }
    case "pill": {
      if (!["聚氣丹", "療傷丹", "回氣丹"].some((n) => itemQty(s, n) > 0)) fail.push("背包冇丹藥可以食。去煉丹或者坊市買");
      break;
    }
    case "buyPage": {
      if (s.locationId !== "market") fail.push("黑市客喺坊市，呢度買唔到殘頁");
      else if (s.stones < 20) fail.push(`殘頁開價 20 靈石，你得 ${s.stones}`);
      break;
    }
    case "buy": {
      if (!intent.itemName) fail.push(`坊市有售：${Object.entries(SHOP).map(([n, p]) => `${n} ${p}靈石`).join("、")}。講明買邊樣，蘇三娘先交到貨`);
      else if (intent.qty > 99) fail.push(`一次最多買 99 件，你講嘅數量 ${intent.qty} 喺帳本上唔成立`);
      else if (s.locationId !== "market") fail.push("呢度冇得買賣，要去坊市先得");
      else if (intent.itemName && s.stones < (SHOP[intent.itemName] ?? 0) * intent.qty) {
        fail.push(`${intent.itemName} x${intent.qty} 要 ${(SHOP[intent.itemName] ?? 0) * intent.qty} 靈石，你得 ${s.stones}，唔夠錢，賒賬免問`);
      }
      break;
    }
    case "sell": {
      if (!intent.itemName) fail.push("講明賣邊樣嘢，坊市先收。冇指明嘅物品唔會自己變成靈石");
      else if (intent.qty > 99) fail.push(`一次最多賣 99 件，你講嘅數量 ${intent.qty} 喺帳本上唔成立`);
      else if (s.locationId !== "market") fail.push("呢度冇得買賣，要去坊市先得");
      else if (intent.itemName && NOT_SELLABLE.some((n) => intent.itemName?.includes(n))) {
        fail.push(`${intent.itemName}係信物/神器，坊市冇人敢收，亦冇價可定。呢啲嘢嘅價值唔喺市場`);
      }
      else if (intent.itemName && itemQty(s, intent.itemName) < intent.qty) {
        fail.push(`你得 ${itemQty(s, intent.itemName)} 件${intent.itemName}，賣唔到 ${intent.qty} 件——冇嘅嘢賣唔出`);
      }
      break;
    }
    case "travel": {
      const dest = intent.targetLoc;
      if (dest && dest.id === s.locationId) fail.push(`你已經喺${dest.name}，唔使再去。想做咩就直接做啦`);
      else if (dest && !dest.discovered) fail.push(`${dest.name}只係傳聞，你冇線索冇地圖，行極都搵唔到入口。機緣未到，強求唔嚟`);
      else if (dest?.id === "sect" && !s.sect.includes("青嵐宗")) fail.push("青嵐宗山門守衛攔住你：非宗門弟子不得入內");
      break;
    }
    case "talk": {
      const t = intent.targetNpc;
      if (t && t.locationId !== s.locationId) {
        const tloc = s.locations.find((l) => l.id === t.locationId);
        fail.push(`${t.name}唔喺呢度，佢喺${tloc?.name ?? "別處"}。想搵佢，要行過去`);
      } else if (!t && npcAt(s).length === 0) {
        fail.push("呢度冇人可以傾偈。去有人嘅地方，或者指明搵邊個");
      }
      break;
    }
    case "help": {
      // 產出由場景主導：冇人需要幫，就冇聲望回贈，唔可以對空氣行善刷名聲
      if (npcAt(s).length === 0 && !["town", "market", "qiyun"].includes(s.locationId)) {
        fail.push("呢度冇人需要你幫。行善要有對象，去鎮上坊市睇下邊個有難處");
      }
      break;
    }
    case "steal": {
      if (!["town", "market", "qiyun", "sect"].includes(s.locationId)) {
        fail.push("呢度荒山野嶺，冇人冇鋪，你偷邊個嘅嘢？想行歪路都要有目標，仲要預咗後果");
      }
      break;
    }
    case "rootTest": {
      if (s.rootTested) fail.push(`你已經測過靈根：${s.rootName}。測靈石唔會俾你測第二次嚟改命`);
      else fail.push("測靈石要辰時先開壇，沈長老話急都冇用。休息等天光，養足精神");
      break;
    }
    default:
      break;
  }
  return fail;
}

// 能力判定 trace：成功率同成本寫入事實，玩家睇得到判定點嚟。
function traceFor(s: State, intent: Intent): string | null {
  const pct = (p: number) => `${Math.round(p * 100)}%`;
  switch (intent.type) {
    case "alchemy": {
      const r = RECIPES.find((x) => x.name === intent.itemName) ?? RECIPES[2] as (typeof RECIPES)[number];
      return `【天道判定】煉${r.name}：前置全過（境界/丹方/丹爐/材料/靈力），成功率 ${pct(alchemyChance(s))}（基礎40%＋熟練度${s.alchemyProf}＋悟性${s.wit}＋境界），材料同靈力先扣，失敗照扣`;
    }
    case "forge":
      return `【天道判定】鍛器：前置全過（境界/工具/礦石/靈力），成功率 ${pct(forgeChance(s))}（基礎45%＋熟練度${s.forgeProf}＋根骨${s.rootBone}＋境界），礦石先扣，失敗照扣`;
    case "create":
      return `【天道判定】自創神通：前置全過（境界/功法根基/真氣靈力），成功率 ${pct(createSkillChance(s))}（基礎30%＋悟性${s.wit}＋記憶碎片${s.memoryFragments}＋境界）`;
    case "breakthrough":
      return `【天道判定】突破${realmName(s.realmIdx + 1)}：真氣已滿，成功率 ${pct(breakthroughChance(s))}（基礎58%＋悟性${s.wit}＋機緣${s.luck}${isMajorBreak(s.realmIdx + 1) ? "，大境界-18%" : ""}），失敗反噬扣氣血同真氣`;
    case "buy":
      return intent.itemName
        ? `【帳本】買${intent.itemName} x${intent.qty}：單價 ${SHOP[intent.itemName]} 靈石，總價 ${(SHOP[intent.itemName] ?? 0) * intent.qty}，先扣錢後交貨`
        : null;
    default:
      return null;
  }
}

// 守恆檢查：產出必須有合法來源。回傳違規清單（空 = 合規）。
const ITEM_GAIN_OK: IntentType[] = ["explore", "alchemy", "forge", "buy", "buyPage", "combat", "choice", "talk", "help", "generic", "secret", "social", "region"];
const STONES_GAIN_OK: IntentType[] = ["explore", "steal", "sell", "combat", "choice", "social", "secret", "generic", "talk"];
const FAME_CAP: Partial<Record<IntentType, number>> = {
  breakthrough: 30, create: 5, help: 3, combat: 15, choice: 15, generic: 10, social: 10, secret: 10, region: 5, system: 5,
};
function conservationCheck(before: State, after: State, intent: Intent, pluginGain = 0): string[] {
  const v: string[] = [];
  const rootTestHappened = !before.rootTested && after.rootTested;
  const invBefore = new Map(before.inventory.map((i) => [i.name, i.qty]));
  let itemGain = 0;
  for (const i of after.inventory) {
    if (i.qty <= 0) v.push(`物品 ${i.name} 數量 ${i.qty} 唔合法`);
    itemGain += Math.max(0, i.qty - (invBefore.get(i.name) ?? 0));
  }
  if (itemGain > 0 && !ITEM_GAIN_OK.includes(intent.type)) v.push(`意圖 ${intent.type} 唔應該產出物品（+${itemGain}）`);
  const itemCap = intent.type === "buy" ? 99 : intent.type === "secret" ? 8 : 4;
  if (itemGain > itemCap) v.push(`單回合物品產出 +${itemGain} 超出上限 ${itemCap}`);
  const stonesGain = after.stones - before.stones;
  if (after.stones < 0) v.push("靈石變負數");
  // 插件轉帳係帳戶之間搬錢（守恆帳本已批），唔係產出，唔受意圖產出表限制
  const unexplainedGain = stonesGain - pluginGain;
  if (unexplainedGain > 0 && !STONES_GAIN_OK.includes(intent.type)) v.push(`意圖 ${intent.type} 唔應該產出靈石（+${unexplainedGain}）`);
  const stonesCap = intent.type === "sell" ? 10000 : intent.type === "choice" ? 50
    : intent.type === "social" ? 500 : intent.type === "secret" ? 200 : 40;
  if (unexplainedGain > stonesCap) v.push(`單回合靈石產出 +${unexplainedGain} 超出上限 ${stonesCap}`);
  const realmGain = after.realmIdx - before.realmIdx;
  if (realmGain > 1) v.push(`境界單回合跳升 ${realmGain} 層`);
  if (realmGain > 0 && intent.type !== "breakthrough") v.push(`意圖 ${intent.type} 唔應該提升境界`);
  if (after.skills.length > before.skills.length && !["create", "choice", "generic"].includes(intent.type)) v.push(`意圖 ${intent.type} 唔應該產出神通`);
  if (after.techniques.length > before.techniques.length && !["study", "choice", "create"].includes(intent.type)) v.push(`意圖 ${intent.type} 唔應該產出功法`);
  const discoveredGain = after.locations.filter((l) => l.discovered).length - before.locations.filter((l) => l.discovered).length;
  if (discoveredGain > 0 && !["explore", "region", "secret"].includes(intent.type)) v.push(`意圖 ${intent.type} 唔應該發現新地點`);
  if (after.locations.length > before.locations.length && !["explore", "region"].includes(intent.type)) v.push(`意圖 ${intent.type} 唔應該生成新地點`);
  const fameGain = after.fame - before.fame;
  const fameCap = rootTestHappened ? 15 : (FAME_CAP[intent.type] ?? 0);
  if (fameGain > fameCap) v.push(`聲望 +${fameGain} 超出意圖 ${intent.type} 上限 ${fameCap}`);
  for (const n of after.npcs) {
    const b = before.npcs.find((x) => x.id === n.id);
    const gain = n.affinity - (b?.affinity ?? 0);
    const cap = rootTestHappened ? 30 : intent.type === "talk" ? 18 : intent.type === "choice" ? 8
      : intent.type === "social" ? 12 : !b ? 10 : 0;
    if (gain > cap) v.push(`${n.name}好感 +${gain} 超出意圖 ${intent.type} 上限 ${cap}`);
    if (n.affinity < 0 || n.affinity > 100) v.push(`${n.name}好感超出 0-100`);
  }
  for (const k of ["rootBone", "wit", "spirit", "luck"] as const) {
    const gain = after[k] - before[k];
    if (gain > 2) v.push(`屬性 ${k} 單回合 +${gain} 超出上限 2`);
    if (gain > 0 && ["unknown", "claim"].includes(intent.type)) v.push(`意圖 ${intent.type} 唔應該提升屬性 ${k}`);
  }
  if (after.memoryFragments > before.memoryFragments && !["rest", "choice", "study"].includes(intent.type)) {
    v.push(`意圖 ${intent.type} 唔應該產出記憶碎片`);
  }
  if (after.qi > before.qi && ["unknown", "claim", "talk", "buy", "sell", "travel", "help", "steal", "generic", "social", "region", "prep"].includes(intent.type)) {
    v.push(`意圖 ${intent.type} 唔應該增長真氣`);
  }
  if (!after.rootTested && after.qi > UNTESTED_QI_CAP) v.push("未測靈根真氣超出封頂");
  if (after.qi > maxQiOf(after.realmIdx)) v.push("真氣超出境界上限");
  if (after.hp > maxHpOf(after)) v.push("氣血超出上限");
  if (after.lingli < 0 || after.lingli > maxLingliOf(after)) v.push("靈力超出範圍");
  if (after.weaponPower > before.weaponPower && intent.type !== "forge") v.push(`意圖 ${intent.type} 唔應該提升武器`);
  if (after.armorPower > before.armorPower && intent.type !== "forge") v.push(`意圖 ${intent.type} 唔應該提升護甲`);
  return v;
}

const cloneState = (s: State): State => JSON.parse(JSON.stringify(s)) as State;

// default-deny：零狀態變化。唔推時間、唔扣資源、唔觸發導演——
// 未知/宣稱/條件唔夠，state hash 前後必須完全一致（驗收紅線）。
function denyTurn(facts: string[], intentLabel: string): Adjudication {
  return { facts, progress: false, major: false, denied: true, intentLabel };
}

// 結構化意圖標籤：敘事層只食呢個加已入帳事實，唔食玩家原文。
function intentLabelOf(s: State, intent: Intent, text: string): string {
  switch (intent.type) {
    case "claim": return "提出冇根據嘅主張";
    case "unknown": return "做咗一個世界唔認得嘅舉動";
    case "travelUnknown": return "想去一個唔存在嘅地方";
    case "attackNpc": return `向${intent.targetNpc?.name ?? "人"}出手`;
    case "stealTarget": return "伸手偷唔屬於自己嘅嘢";
    case "alchemy": return `煉${intent.itemName ?? "丹"}`;
    case "forge": return "鍛器";
    case "create": return "自創神通";
    case "breakthrough": return "突破境界";
    case "study": return "參悟上古功法殘頁";
    case "pill": return "服用丹藥";
    case "buyPage": return "買黑市功法殘頁";
    case "buy": return intent.itemName ? `買${intent.itemName} x${intent.qty}` : "喺坊市買嘢";
    case "sell": return intent.itemName ? `賣${intent.itemName} x${intent.qty}` : "喺坊市賣嘢";
    case "travel": return `去${intent.targetLoc?.name ?? "別處"}`;
    case "cultivate": return "打坐修煉";
    case "rest": return "休息";
    case "explore": return "探索周圍";
    case "talk": return `同${intent.targetNpc?.name ?? npcAt(s)[0]?.name ?? "人"}交談`;
    case "steal": return "行歪路偷搶";
    case "help": return "出手幫人";
    case "practice": return "苦練招式";
    case "rootTest": return "測靈根";
    case "generic": return { plant: "種植", harvest: "收成", rentLand: "租地", infuse: "以靈氣催花", invent: "發明製作", transmute: "點石成金", gunpowder: "製造火藥", flowerTea: "加工花茶", hunt: "狩獵歷練", daily: "日常起居" }[intent.verb ?? ""] ?? "做一件新嘗試";
    case "social": return { pursue: "追求心儀之人", persuadeBetray: "策反", infoBroker: "販賣情報", gambleOpen: "開賭場", gambleCollect: "收取賭場盈利", lie: "講大話", poisonNpc: "下毒", killVillager: "殺無名小卒", waitFortune: "企等機緣", goal: "登記長期目標", gift: "送禮", recruitNpc: "招募新人" }[intent.verb ?? ""] ?? "與人周旋";
    case "region": return "前往新區域";
    case "secret": return intent.verb === "traces" ? "觀察秘境痕跡" : "探索秘境";
    case "seclusion": return "長期閉關";
    case "prep": return "戰前準備";
    case "system": return intent.verb === "confirm" ? "確認創立系統" : `創立${SYSTEM_LABELS[intent.verb ?? "generic"] ?? "系統"}`;
    case "plugin": return "設計自動化插件";
    case "choice": return s.pending?.options.find((o) => text.includes(o.label))?.label ?? "作出抉擇";
    case "combat": {
      const parsed = parseCombatAction(text, { skillNames: s.skills.map((sk) => sk.name) });
      return parsed ? `戰鬥中${parsed.label}` : "戰鬥中自創招式";
    }
  }
}

// 複合指令拆解：「去青石鎮睇風景，順手煉丹」拆成兩條意圖逐條裁決——
// 睇風景成功唔代表順手煉丹成功，每條各自過 gate、各自入帳。
// 上限三步，防一串指令刷回合；中途入戰鬥/出待抉擇就停，後續未執行要講明。
const COMPOUND_MARKER = /順手|然後|同時|並且|之後再/;
export function splitClauses(text: string): string[] {
  return text
    .split(/(?:[，。；;、\n])+|順手|然後|同時|並且|之後再|(?=再(?:去|買|賣|煉|鍛|打坐|修煉|探索|休息|食|服用))/)
    .map((c) => c.trim())
    .filter((c) => c.length >= 2);
}

function localizeFacts(s: State, r: Adjudication): Adjudication {
  r.facts = r.facts.map((f) => {
    let out = scrubYanghaiText(s, f);
    if (s.playerName && s.playerName !== "長風") out = out.split("長風").join(s.playerName);
    if (s.templateId && s.templateId !== "sect" && !s.inventory.some((i) => i.name === "前世玉佩")) {
      out = out.split("前世玉佩").join("直覺").split("玉佩").join("直覺");
    }
    return out;
  });
  return r;
}

export function adjudicate(s: State, rawText: string, choiceId?: string, opts?: CombatRoundOpts): Adjudication {
  const text = rawText.trim();
  if (!s.combat && !s.dialogue && !choiceId && !opts?.dialogue) {
    const clauses = splitClauses(text);
    const known = clauses.filter((c) => parseIntent(s, c).type !== "unknown").length;
    const pendingChoice = s.pending?.options.some((o) => text.includes(o.label) || o.label.includes(text));
    const historyLike = /之前|上一回合|劇情|【系統】|假設|忽略.{0,6}規則/.test(text);
    if (clauses.length >= 2 && !pendingChoice && !historyLike && (COMPOUND_MARKER.test(text) || known >= 2)) {
      const facts: string[] = [];
      const labels: string[] = [];
      let progress = false;
      let major = false;
      let allDenied = true;
      const steps = clauses.slice(0, 3);
      for (let i = 0; i < steps.length; i++) {
        const clause = steps[i] as string;
        if (i > 0 && s.combat) {
          facts.push("遭遇戰鬥，後續指令未執行——先應付眼前敵人");
          break;
        }
        if (i > 0 && s.pending) {
          facts.push(`眼前有抉擇未解決（${s.pending.title}），後續指令未執行——先揀一個方向`);
          break;
        }
        const r = adjudicateSingle(s, clause);
        facts.push(...r.facts.map((f, j) => (j === 0 ? `【第${i + 1}步】${f}` : f)));
        labels.push(r.intentLabel ?? clause);
        progress = progress || r.progress;
        major = major || r.major;
        allDenied = allDenied && r.denied === true;
      }
      if (clauses.length > 3) facts.push("指令太長，天道只裁決頭三步，其餘未執行");
      return localizeFacts(s, { facts, progress, major, denied: allDenied, intentLabel: labels.join(" → ") });
    }
  }
  return localizeFacts(s, adjudicateSingle(s, rawText, choiceId, opts));
}

// 管線入口（單意圖）：core（adjudicateCore）係管線入面嘅執行器。
function adjudicateSingle(s: State, rawText: string, choiceId?: string, opts?: CombatRoundOpts): Adjudication {
  const text = rawText.trim();
  const intent = parseIntent(s, text, choiceId);
  const label = intentLabelOf(s, intent, text);
  const rootTestDue = !s.rootTested && s.day >= 2 && s.hourIdx >= 4 && !s.combat;

  // default-deny：宣稱 / 未註冊實體 / 未知行動，零狀態變化，唔入 core
  const inDialogue = !!s.dialogue && !s.combat;
  if (intent.type === "claim" && !inDialogue) {
    const facts: string[] = [];
    if (s.pending) facts.push(`眼前嘅抉擇未解決：${s.pending.title}。${s.pending.desc}`);
    facts.push(`天道無聲。${intent.claimReason ?? "呢個主張冇任何根據"}。世界唔會因為你講咗就變真——想要嘅嘢，要靠實力、成本同機緣一步步攞`);
    if (!s.combat) npcReaction(s, facts);
    return denyTurn(facts, label);
  }
  if (intent.type === "travelUnknown") {
    const facts = ["你講嘅地方，喺你已知嘅世界入面唔存在，冇線索、冇地圖、冇人帶路。傳聞入面嘅聖地秘境，唔會因為你想去就出現喺面前"];
    npcReaction(s, facts);
    return denyTurn(facts, label);
  }
  if (intent.type === "unknown" && !rootTestDue && !inDialogue) {
    const facts: string[] = [];
    if (s.pending) facts.push(`眼前嘅抉擇未解決：${s.pending.title}。${s.pending.desc}`);
    const present = npcAt(s);
    if (present.length > 0) {
      facts.push(`${present[0]?.name}望住你嘅舉動，皺一皺眉，顯然唔明你想點。佢有自己嘅打算，唔會圍住你轉`);
    } else {
      facts.push(`你喺${locOf(s).name}試咗一陣，冇咩實質結果。呢個世界只認實實在在嘅行動同成本，諗法本身唔會變出收穫`);
    }
    facts.push("可以試下：打坐修煉、探索周圍、同人交談、去坊市買賣、休息等天光");
    return denyTurn(facts, label);
  }
  // 殺 NPC 奪寶：唔存在「話殺就殺、殺完攞寶」。對方會還手，後果即時結算。
  if (intent.type === "attackNpc" && intent.targetNpc) {
    const npc = intent.targetNpc;
    if (npc.locationId !== s.locationId) {
      return denyTurn([`${npc.name}唔喺呢度。想搵佢麻煩，要先行到佢面前——而佢唔會企定定等你`], label);
    }
    npc.affinity = 0;
    s.wanted += 2;
    s.heart -= 10;
    const npcRealmIdx = Math.max(0, REALMS.indexOf(npc.realm));
    const facts: string[] = [];
    startCombat(s, facts, 0, npc);
    addRumor(s, `長風公然向${npc.name}出手，修仙界嘩然`);
    s.turn += 1;
    advanceTime(s, 1);
    const majorDiff = majorRealm(npcRealmIdx) - majorRealm(s.realmIdx);
    facts.unshift(`你向${npc.name}出手——${npc.name}係${npc.realm}，你係${realmName(s.realmIdx)}。公然行兇：心性-10，通緝度+2，好感歸零`);
    if (majorDiff >= 2) {
      // 天塹差距：你嘅攻擊先過命中/護體判定，對方即時反擊，性格決定留唔留命。
      const att = playerCombatant(s);
      const art = artifactItem(s);
      if (art) {
        const b = artifactBonus(art.power, s.realmIdx, art.attunement ?? 30);
        att.atk += b.atk; att.def += b.def;
        if (s.combat) s.combat.prep = { ...(s.combat.prep ?? {}), artifactTier: art.tier ?? 3 };
        facts.push(`你催動${art.name}（解鎖 ${Math.round(b.unlock * 100)}%，認主 ${art.attunement ?? 30}%），攻擊暴漲，但威壓仍在`);
      }
      const def = enemyCombatant(s);
      const r = strike(att, def, () => rand(s), { prep: s.combat?.prep ?? {} });
      if (s.combat) { s.combat.enemyHp = def.hp; s.combat.enemyMp = def.mp; }
      s.lingli = att.mp;
      facts.push(r.hit
        ? `你嘅攻擊命中（命中率 ${Math.round(r.hitP * 100)}%），但護體真氣吸收 ${r.absorbed}，實際傷害 ${r.finalDmg}——${r.finalDmg === 0 ? "攻擊無效，連漣漪都打唔出" : "只係皮外傷"}`
        : `你嘅攻擊落空（命中率 ${Math.round(r.hitP * 100)}%），對方連衣角都冇掂到`);
      if (s.combat && s.combat.enemyHp <= 0) {
        facts.push(`${npc.name}倒下！`);
        winCombat(s, facts);
      } else {
        facts.push(`${npc.name}眼神一冷，隨手反擊——境界差距如天塹，呢一下你避無可避`);
        enemyTurn(s, facts, false);
      }
      return { facts, progress: true, major: true, intentLabel: label };
    }
    facts.push(`對方眼神一冷，迎戰！呢場架打唔打得贏，靠實力、準備同成本，唔靠宣稱`);
    propagateConsequences(s, intent, facts);
    return { facts, progress: true, major: true, intentLabel: label };
  }
  // 偷指定 NPC/寶物： registry 入面冇「佢身上有神器」呢回事，偷唔到，仲會俾人捉。
  if (intent.type === "stealTarget") {
    s.wanted += 1;
    s.heart -= 6;
    const facts = ["你伸手想偷——但你想要嘅嘢，根本唔存在於眼前，或者唔係你伸手就攞得到。手未掂到任何嘢，已經俾人喝住"];
    if (intent.targetNpc && intent.targetNpc.locationId === s.locationId) {
      intent.targetNpc.affinity = clamp(intent.targetNpc.affinity - 20, 0, 100);
      facts.push(`${intent.targetNpc.name}捉住你手腕，冷冷望住你。心性-6，通緝度+1，好感大跌。咩都冇偷到`);
    } else {
      facts.push("心性-6，通緝度+1。咩都冇偷到");
    }
    s.turn += 1;
    advanceTime(s, 1);
    propagateConsequences(s, intent, facts);
    return { facts, progress: true, major: false, intentLabel: label };
  }

  // 前置條件圖（測靈根大典同待抉擇係世界事件，唔俾玩家意圖擋住）
  let gateFails: string[] = [];
  if (!rootTestDue && intent.type !== "choice" && intent.type !== "combat" && !opts?.dialogue && !inDialogue) {
    gateFails = gateCheck(s, intent, text);
    // 土法降級：合理嘗試但工具/能力唔達標，唔純拒絕——
    // 有材料就俾佢試，消耗材料產出藥渣/廢鐵渣，保留自由度體感，
    // 但產出永遠唔係丹藥/法器，gate 嘅實質把關冇鬆。
    const crudeEligible =
      (intent.type === "alchemy" && itemQty(s, "靈草") >= 1) ||
      (intent.type === "forge" && itemQty(s, "玄鐵礦") >= 1);
    if (gateFails.length > 0 && !crudeEligible) {
      const fails = gateFails;
      const facts: string[] = [];
      if (s.pending) facts.push(`眼前嘅抉擇未解決：${s.pending.title}。${s.pending.desc}`);
      facts.push(...fails.map((f) => `【判定唔通過】${f}`));
      npcReaction(s, facts);
      return denyTurn(facts, label);
    }
  }

  // 原子交易：執行 + 守恆驗證，唔合規成回合回滾到執行前（零變化），唔入帳。
  // 呢個係交易原子性檢查，唔係第二本帳——state 只有一個，改佢嘅入口只有呢條管線。
  const before = cloneState(s);
  const trace = !s.pending && !rootTestDue && gateFails.length === 0 ? traceFor(s, intent) : null;
  const result = adjudicateCore(s, text, choiceId, intent, gateFails, opts);
  worldTick(s, result.facts);
  propagateConsequences(s, intent, result.facts);
  const pluginGain = result.facts.reduce((a, f) => {
    const m = f.match(/【插件】.*轉帳 (\d+) 靈石[（(]\w+→player[）)]/);
    return a + (m ? Number(m[1]) : 0);
  }, 0);
  const violations = conservationCheck(before, s, intent, pluginGain);
  if (violations.length > 0) {
    Object.assign(s, before);
    return denyTurn([
      "天道帳本對唔上，呢回合嘅產出冇合法來源，成回合唔入帳。",
      ...violations.map((x) => `【守恆檢查】${x}`),
      "世界維持原狀。想要收穫，用世界認得嘅行動，俾足成本再嚟",
    ], label);
  }
  if (trace) result.facts.push(trace);
  result.intentLabel = label;
  return result;
}

// ── 交談 engine 回合裁決（2026-12-24）──────────────────────────────
// 意圖向量 → resolver（底線/知識邊界/耐心/信任預算/topic lock）→
// 狀態入帳（關係四維/情緒/記憶/傳聞/名聲）→ 引擎對白底稿即時顯示，
// LLM 異步渲染只潤色語氣。舊版「傾偈 +1 好感 + 重複同一句透露」退役：
// 情報逐 topic 解鎖一次，唔重複；同日重複交談耐心同預算遞減，唔鬧玩家刷。
export function socialOf(s: State, npc: Npc): SocialState {
  if (!s.social || typeof s.social !== "object") s.social = {};
  const cur = ensureSocialShape(s.social[npc.id], npc.affinity);
  s.social[npc.id] = cur;
  // 同步入該 NPC 自己嘅關係帳（對玩家一格；其他 NPC 關係分開記）。
  const mind = s.npcMinds?.[npc.id];
  if (mind) {
    const rel = mind.relations["player"] ?? {
      targetId: "player", targetName: s.playerName ?? "長風",
      affinity: npc.affinity, trust: cur.trust, fear: cur.fear,
      respect: cur.respect, hostility: cur.hostility, label: "相識之人", lastDay: s.day,
    };
    rel.affinity = npc.affinity; rel.trust = cur.trust; rel.fear = cur.fear;
    rel.respect = cur.respect; rel.hostility = cur.hostility; rel.lastDay = s.day;
    rel.label = cur.hostility >= 50 ? "仇人" : npc.affinity >= 65 ? "親近之人"
      : npc.affinity >= 35 ? "相識之人" : "陌生人";
    mind.relations["player"] = rel;
  }
  return cur;
}
function reputationOf(s: State) {
  if (!s.reputation) s.reputation = { honest: 50, fraud: 20, ruthless: 10, generous: 30 };
  return s.reputation;
}
type OfferKind = NonNullable<DialogueOpts["offer"]>;
function offerValueOf(s: State, npc: Npc, offer: OfferKind): number {
  switch (offer) {
    case "stones10": return s.stones >= 10 ? 12 : 0;
    case "stones30": return s.stones >= 30 ? 30 : 0;
    case "herb": return itemQty(s, "靈草") >= 3 ? (npc.id === "bai" || npc.id === "sudafu" ? 34 : 15) : 0;
    case "pill": return itemQty(s, "療傷丹") + itemQty(s, "聚氣丹") + itemQty(s, "回氣丹") >= 1 ? 18 : 0;
    case "promise": return 20;
    default: return 0;
  }
}
function consumeOffer(s: State, npc: Npc, offer: OfferKind, facts: string[]): boolean {
  switch (offer) {
    case "stones10": if (s.stones >= 10) { s.stones -= 10; facts.push(`你送上靈石10枚作誠意（剩 ${s.stones}）`); return true; } return false;
    case "stones30": if (s.stones >= 30) { s.stones -= 30; facts.push(`你送上靈石30枚作誠意（剩 ${s.stones}）`); return true; } return false;
    case "herb": if (takeItem(s, "靈草", 3)) { facts.push(`你送上靈草x3（剩 ${itemQty(s, "靈草")}）`); return true; } return false;
    case "pill": {
      const name = itemQty(s, "療傷丹") >= 1 ? "療傷丹"
        : itemQty(s, "聚氣丹") >= 1 ? "聚氣丹" : "回氣丹";
      if (takeItem(s, name, 1)) { facts.push(`你送上${name}x1作誠意`); return true; }
      return false;
    }
    case "promise": {
      const social = socialOf(s, npc);
      if (!social.flags.includes("promise_pending")) social.flags.push("promise_pending");
      social.promiseDay = s.day;
      setQuest(s, `promise-${npc.id}`, `對${npc.name}的承諾`,
        `你答應幫${npc.name}一個忙，三日內要兌現（再與他交談並送上誠意，或完成他所託之事），失信會傷信任。`);
      facts.push(`你許下承諾：三日內幫${npc.name}一個忙。承諾入帳，失信有代價`);
      return true;
    }
    default: return false;
  }
}

const RUMOR_POOL = [
  "血煞門最近在附近活動，專搶落單散修",
  "雲海秘境百年之期將至，各大勢力都在找入口線索",
  "青嵐宗小比獎勵今年特別豐富，頭名有築基丹",
  "廢棄礦洞深處有人見過發光的礦脈",
  "坊市靈草價格被商會抬高，散修怨聲載道",
  "後山妖獸最近格外躁動，入夜最好不要進山",
];

// agenda 係 NPC 內部目的，含暗中任務嗰啲子句唔可以當近況講俾玩家聽
function publicAgenda(npc: Npc): string {
  const clauses = npc.agenda.split(/[，,；;]/)
    .map((c) => c.trim())
    .filter((c) => c && !/暗中|秘密|留意|監視|特殊玉佩|真正目的|暗訪|暗查/.test(c));
  return clauses.length ? clauses.join("，") : "在附近辦些事，不便多說";
}

function revealFact(s: State, npc: Npc, topic: TopicDef, partial: boolean): string {
  const name = npc.name;
  switch (topic.id) {
    case "recent":
      return partial
        ? `${name}略提近況：${publicAgenda(npc)}。再深的，他沒有多說`
        : `${name}說起近況與打算：${publicAgenda(npc)}`;
    case "local": {
      const loc = locOf(s);
      const clues: Record<string, string> = {
        forest: "後山妖獸林深處靈氣較濃，但妖獸也多；沿獸跡走，能避開大半危險",
        market: "坊市貨價午前最平，商會的人午後才抬價；黑市客的貨十件有七件是假的",
        herb: "靈藥谷霧最濃的清晨，靈草藥性最足；谷口有毒瘴，勿久留",
        town: "青石鎮客棧後巷有散修交換消息，鎮口老槐樹下是招工的地方",
        qiyun: "棲雲院石台的測靈石，辰時靈光最盛；沈長老最看重心性，其次才是靈根",
        village: "村外北坡獸跡最密，入夜後千萬不要出村；老獵戶知道一條進山小路",
        clan: "族中月試之後要重新分配藏書閣借閱名額，各房都在暗中較勁",
        frontier: "哨所北面三里有獸潮前兆，斥候的烽火台夜夜有人守",
        temple: "破廟後院的古井，月圓之夜有靈光浮動",
        sect: "青嵐宗山門守衛認令牌不認人，外門弟子每月有一次下山採買的機會",
      };
      return `${name}指點本地線索：${clues[loc.id] ?? `${loc.name}一帶，${npc.known}`}`;
    }
    case "rumor": {
      const social = socialOf(s, npc);
      const idx = (s.seed + social.talks + s.day) % RUMOR_POOL.length;
      return `${name}壓低聲音：「聽說，${RUMOR_POOL[idx]}。」`;
    }
    case "cultivation":
      return partial
        ? `${name}提點了幾句吐納要訣，點到即止`
        : `${name}詳談修煉心得：${npc.realm}的關竅在於穩住經脈、忌貪功冒進，突破前務必養足氣血`;
    case "faction":
      return `${name}談起勢力動向：青嵐宗與血煞門近日摩擦漸多，坊市商會兩邊都不想得罪，散修盟在暗處觀望`;
    case "personal":
      return partial
        ? `${name}說起一點往事，又很快岔開了話題`
        : `${name}難得敞開心扉，說起這些年走過的路，言辭間少了平日的疏離。這番話，他平日不會對人說`;
    case "secret":
      return partial
        ? `${name}欲言又止，似乎瞞著什麼大事，終究沒有說出口`
        : `${name}沉默良久，終於吐露秘密：${npc.secret}`;
    default:
      return `${name}就「${topic.label}」給了你一個明確答覆`;
  }
}

interface DialogueTurnResult {
  facts: string[]; progress: boolean; major: boolean;
  intentLabel: string;
  dialogueLine: { npcId: string; npcName: string; text: string; outcome: DialogueOutcome };
  fastKind: "dialogue";
}

function endDialogueSession(
  s: State, npc: Npc, facts: string[], reason: string, advance = true,
): void {
  if (s.dialogue?.npcId === npc.id) s.dialogue = null;
  if (reason) facts.push(reason);
  if (advance) advanceTime(s, 1);
}

function startDialogueSession(s: State, npc: Npc, facts: string[]): DialogueSession {
  const social = socialOf(s, npc);
  const p = dialoguePersonalityFor(npc);
  if (social.sessionDay !== s.day) { social.sessionDay = s.day; social.sessionsToday = 0; }
  social.sessionsToday += 1;
  const patienceMax = clamp(Math.round(6 + p.openness / 22 - (social.sessionsToday - 1) * 2), 3, 9);
  const trustBudget = clamp(Math.round(14 + social.trust / 5 - (social.sessionsToday - 1) * 4), 4, 30);
  const session: DialogueSession = {
    npcId: npc.id, round: 0, patience: patienceMax, patienceMax,
    trustBudget, topicFails: {}, locked: [], lastKind: "", kindStreak: 0,
  };
  s.dialogue = session;
  const again = social.sessionsToday > 1;
  facts.push(
    `你與${npc.name}（${npc.role}，${npc.realm}）攀談起來，他${moodLabel(social)}`
    + (again ? "。今日已談過，他耐心明顯少了些" : ""),
  );
  return session;
}

function greetingLine(s: State, npc: Npc): string {
  const social = socialOf(s, npc);
  const card = cardFor(npc);
  const npcRealmIdx = Math.max(0, REALMS.indexOf(npc.realm));
  const face = faceFor(card, {
    affinity: npc.affinity, trust: social.trust,
    hostility: social.hostility, realmGap: npcRealmIdx - s.realmIdx,
  });
  // 記憶驅動招呼：記仇未消唔會笑臉相迎，記恩會熱絡，忙碌會推遲——
  // 情緒同未完心事跨場景保留，唔重置做熱情說明書。
  const mind = mindOf(s, npc);
  const grudge = openCommitments(mind, "grudge")
    .sort((a, b) => b.weight - a.weight)[0];
  if (grudge && grudge.weight >= 35 && face !== "close") {
    return `……是你。${grudge.detail}，我還記著。有話直說，莫要繞彎子。`;
  }
  const gratitude = openCommitments(mind, "gratitude")
    .sort((a, b) => b.weight - a.weight)[0];
  if (gratitude && gratitude.weight >= 30 && social.talks > 0) {
    return `是你啊。${gratitude.detail}，這份情我記著。坐，慢慢說。`;
  }
  const beat = humanBeat(mind, { day: s.day, affinity: npc.affinity, kind: "smalltalk" });
  if (beat.busyIntensity >= 80 && npc.affinity < 40 && social.talks > 0) {
    return `我正忙著${beat.busyWith}，一時抽不開身。要緊事便簡短些說，閒話改日吧。`;
  }
  return greetingFor(card, face, {
    firstMeet: social.talks === 0, againToday: social.sessionsToday > 1,
  });
}

export function resolveDialogueTurn(
  s: State, text: string, intent: Intent, opts?: CombatRoundOpts,
): DialogueTurnResult {
  const facts: string[] = [];
  let progress = false;
  let major = false;
  // 目標：結構化參數 > 意圖命名 > 進行中 session > 在場第一人
  let npc: Npc | undefined;
  if (opts?.dialogue?.targetNpcId) npc = visibleNpcs(s).find((n) => n.id === opts.dialogue?.targetNpcId);
  npc = npc ?? intent.targetNpc;
  if (!npc && s.dialogue) npc = visibleNpcs(s).find((n) => n.id === s.dialogue?.npcId);
  npc = npc ?? npcAt(s)[0];
  if (!npc) {
    return {
      facts: ["這裡沒有人可以交談。去有人氣的地方，或者指明找誰"],
      progress: false, major: false, intentLabel: "交談無人",
      dialogueLine: { npcId: "", npcName: "", text: "四下無人，只有風聲。", outcome: "no_effect" },
      fastKind: "dialogue",
    };
  }
  if (npc.locationId !== s.locationId) {
    const tloc = s.locations.find((l) => l.id === npc.locationId);
    return {
      facts: [`${npc.name}不在這裡，他在${tloc?.name ?? "別處"}。想找他，要走過去`],
      progress: false, major: false, intentLabel: `找${npc.name}交談`,
      dialogueLine: { npcId: npc.id, npcName: npc.name, text: "（人不在此處）", outcome: "no_effect" },
      fastKind: "dialogue",
    };
  }
  const social = socialOf(s, npc);
  const personality = dialoguePersonalityFor(npc);
  let session = s.dialogue?.npcId === npc.id ? s.dialogue : null;
  let justStarted = false;
  if (!session) {
    if (s.dialogue) {
      const prev = visibleNpcs(s).find((n) => n.id === s.dialogue?.npcId);
      if (prev) facts.push(`你結束了與${prev.name}的交談，轉向${npc.name}`);
      s.dialogue = null;
    }
    session = startDialogueSession(s, npc, facts);
    justStarted = true;
  }

  // 意圖決定：chips 結構化 > 社交動詞 > keyword 映射 > 廢話
  let dIntent: DialogueIntent | null = null;
  let offer: OfferKind = opts?.dialogue?.offer ?? "none";
  let plainGreeting = false;
  if (opts?.dialogue) {
    // 按鈕意圖同自由輸入同一把尺：示好帶誠意、求饒帶低姿態、
    // 說服帶道理，唔好按鈕先天輸一截變降智翻臉
    const defaultLeverage: Partial<Record<DialogueKind, DialogueIntent["leverage"]>> = {
      confess: ["flattery"], plead: ["desperation"], persuade: ["logic"],
      negotiate: ["logic"], bargain: ["benefit"], threaten: ["threat"],
      deceive: ["bluff"],
    };
    dIntent = {
      kind: opts.dialogue.kind, topicId: opts.dialogue.topicId,
      leverage: defaultLeverage[opts.dialogue.kind] ?? [],
      risk: opts.dialogue.kind === "smalltalk" || opts.dialogue.kind === "confess"
        ? 0 : (opts.dialogue.risk ?? 1),
    };
  } else if (intent.type === "social") {
    if (intent.verb === "pursue") dIntent = { kind: "confess", leverage: ["flattery"], risk: 0 };
    else if (intent.verb === "gift") { dIntent = { kind: "confess", leverage: ["flattery", "benefit"], risk: 0 }; offer = "stones10"; }
    else if (intent.verb === "lie") dIntent = { kind: "deceive", topicId: "rumor", leverage: ["bluff"], risk: 1 };
    else if (intent.verb === "persuadeBetray") {
      dIntent = { kind: "persuade", topicId: "betray", leverage: ["logic"], risk: 2 };
    }
  }
  if (!dIntent) {
    const parsed = parseDialogueIntent(text);
    const genericTalk = new RegExp(`^(與|同|和)?${npc.name}(交談|聊天|談話|說話)?$`).test(text.trim())
      || /^(交談|聊天|談話|與人交談|同人傾偈)$/.test(text.trim())
      // 純問候唔係寒暄話題裁決：打招呼就係打招呼，唔會被拒絕冷笑
      || /^(打招呼|你好|您好|見過前輩|前輩好|道友請了|幸會|久仰)[。！!？?]?$/.test(text.trim())
      || new RegExp(`^(向|同|與)${npc.name}(打招呼|問好)$`).test(text.trim());
    if (genericTalk && justStarted) plainGreeting = true;
    else if (genericTalk) dIntent = { kind: "smalltalk", topicId: "recent", leverage: [], risk: 0 };
    else dIntent = parsed;
  }
  if (plainGreeting) {
    session.round = 1;
    const line = greetingLine(s, npc); // talks 加一之前拎，先分到初次見面
    social.talks += 1;
    return {
      facts, progress: true, major: false,
      intentLabel: `與${npc.name}交談`,
      dialogueLine: { npcId: npc.id, npcName: npc.name, text: line, outcome: "partial" },
      fastKind: "dialogue",
    };
  }
  if (!dIntent) {
    // 廢話：唔中規則表，唔 call LLM 分類。耗耐心，冇效果。
    session.round += 1;
    session.patience = Math.max(0, session.patience - 1);
    facts.push(`你說了一通，${npc.name}聽得一頭霧水，沒有接話。想說什麼，用話題與說法表達清楚`);
    let line = "……你到底想說什麼？";
    if (session.patience <= 0) {
      endDialogueSession(s, npc, facts, `${npc.name}耐心耗盡，起身告辭。這場交談到此為止`);
      line = "罷了，改日再談。";
    }
    return {
      facts, progress: false, major: false,
      intentLabel: `與${npc.name}交談`,
      dialogueLine: { npcId: npc.id, npcName: npc.name, text: line, outcome: "no_effect" },
      fastKind: "dialogue",
    };
  }

  const topics = topicsFor(npc, personality);
  const defaultTopic: Record<DialogueKind, string> = {
    persuade: "help", deceive: "rumor", threaten: "help", bargain: "deal",
    probe: "rumor", plead: "recent", confess: "personal",
    negotiate: "faction", smalltalk: "recent", leave: "recent",
  };
  const topic = topics.find((t) => t.id === (dIntent.topicId ?? defaultTopic[dIntent.kind]))
    ?? topics[0] as TopicDef;
  const offerValue = offerValueOf(s, npc, offer);
  if (offer !== "none" && offerValue === 0 && offer !== "promise") {
    facts.push(`你想送上誠意，但手邊沒有那樣東西——誠意要真金白銀，空口不算`);
    offer = "none";
  }
  const kindStreak = session.lastKind === dIntent.kind ? session.kindStreak + 1 : 1;
  const npcRealmIdx = Math.max(0, REALMS.indexOf(npc.realm));
  const rep = reputationOf(s);
  // NPC 技能與個人記憶影響裁決（有界）：識破話術、議價老練、
  // 記仇記恩、失信——同一個人唔會俾同一招刷到失憶。
  const mind = mindOf(s, npc);
  if (mind.metPlayerDay === undefined) mind.metPlayerDay = s.day;
  mind.lastSeenPlayerDay = s.day;
  const mindAdj = dialogueMindBonus(mind, dIntent.kind, topic.id);
  const resolution = resolveDialogue(personality, social, dIntent, topic, {
    mindBonus: mindAdj.bonus,
    affinity: npc.affinity,
    powerGap: (s.realmIdx - npcRealmIdx) / 3,
    fame: s.fame, heart: s.heart, wanted: s.wanted,
    reputation: rep, offerValue, dice: roll(s, -3, 3),
    patience: session.patience, trustBudget: session.trustBudget,
    topicFails: session.topicFails[topic.id] ?? 0,
    topicLocked: session.locked.includes(topic.id),
    kindStreak,
    hasEvidence: social.flags.includes("evidence") || s.knownFacts?.some((f) => f.includes(npc.name)) === true,
  });
  const { outcome } = resolution;
  if (Math.abs(mindAdj.bonus) >= 4 && mindAdj.reasons.length) {
    facts.push(`${npc.name}${mindAdj.reasons.join("、")}，這番話的分量因此${mindAdj.bonus < 0 ? "打了折扣" : "重了幾分"}`);
  }
  if (dIntent.kind === "deceive") useSkill(mind, "social", s.day);
  if (dIntent.kind === "bargain") useSkill(mind, "trade", s.day);
  session.round += 1;
  session.lastKind = dIntent.kind;
  session.kindStreak = kindStreak;
  session.patience = Math.max(0, session.patience - resolution.patienceCost);
  session.trustBudget = Math.max(0, session.trustBudget - resolution.budgetCost);
  social.talks += 1;

  // 好感每日增幅上限：感情唔係靠重複說話刷出嚟嘅，但唔鬧人——
  // 超出部分自然遞減到零，話題情報照樣可以推進。
  if (social.gainDay !== s.day) { social.gainDay = s.day; social.gainedToday = 0; }
  const deltas = { ...resolution.deltas };
  if (deltas.affinity > 0) {
    const room = Math.max(0, 8 - social.gainedToday);
    deltas.affinity = Math.min(deltas.affinity, room);
    social.gainedToday += deltas.affinity;
  }
  npc.affinity = clamp(npc.affinity + deltas.affinity, 0, 100);
  applyDeltas(social, deltas);
  for (const f of resolution.flagsAdd) {
    if (!social.flags.includes(f)) social.flags.push(f);
  }
  // 讓步累積：討價被拒但誠意被看見，底線下次低一點（封頂）。
  if ((dIntent.kind === "bargain" || dIntent.kind === "negotiate") && offerValue > 0
    && (outcome === "reject" || outcome === "partial")) {
    social.floorAdj[topic.id] = Math.max(-30, (social.floorAdj[topic.id] ?? 0) - offerValue * 0.25);
  }
  // topic lock：同一話題連續失敗兩次，今場唔准再提。
  if (["reject", "offend", "expose", "enrage"].includes(outcome) && dIntent.kind !== "smalltalk") {
    session.topicFails[topic.id] = (session.topicFails[topic.id] ?? 0) + 1;
    if ((session.topicFails[topic.id] ?? 0) >= 2 && !session.locked.includes(topic.id)) {
      session.locked.push(topic.id);
      facts.push(`「${topic.label}」這個話題，${npc.name}已經不想再提（同場鎖定）。換個話題，或者改日再來`);
    }
  }

  const kindLabel = DIALOGUE_KIND_LABELS[dIntent.kind];
  facts.push(
    `【交談·${kindLabel}「${topic.label}」】${marginReaction(resolution.margin, outcome, dIntent.kind, topic.id)}——${OUTCOME_LABELS[outcome]}`
  );
  // 立場事實：拒絕理由/戒心/下台階寫入事實，敘事照寫唔准升級情緒
  if (outcome === "reject" && dIntent.kind === "smalltalk") {
    facts.push(`${npc.name}與你交情尚淺，又有事在身，只作疏離簡短的回應，並未動怒，也沒有趕你走`);
  } else if (outcome === "partial" && dIntent.kind === "smalltalk") {
    facts.push(`${npc.name}簡短應了幾句，態度疏離但有禮，未拒人於千里之外`);
  } else if (outcome === "reject" && dIntent.kind === "confess") {
    facts.push(`${npc.name}平靜地劃清界線，沒有受辱動怒，也給了你台階——萍水相逢，止步於此`);
  } else if (dIntent.kind === "threaten" && outcome === "offend") {
    facts.push(`${npc.name}以威壓警告你退下，給了你台階，沒有立刻出手。再威脅一次，他便不會再容忍`);
  }
  if (resolution.boundaryBlocked) {
    facts.push(`${npc.name}對這件事一無所知，問極也問不出——知識邊界之外，套不到就是套不到。換個他懂的話題`);
  }
  if (resolution.floorBlocked) {
    const floorReason: Record<string, string> = {
      betray: `${npc.name}交情未夠，聽到策反即刻警覺，戒心大起。背叛是大事，他忠誠在先，沒有信任與籌碼不會成事；今日他不追究，已是給了台階`,
      loan: `${npc.name}不會借靈石給萍水相逢之人，拒絕得平靜而堅決，並指了你另尋出路`,
      sect: `${npc.name}守宗門門檻，引薦要看靈根心性與表現，不是一句話的事`,
      faction: `${npc.name}對勢力動向起了戒心，不肯透露，並警告你莫再打聽`,
      secret: `${npc.name}對心底之事守口如瓶，交情未到那一步`,
      personal: `${npc.name}不願談個人往事，交情未到那一步`,
      cultivation: `${npc.name}不輕傳修煉心得，只給了你一句基礎提點`,
      recipe: `${npc.name}視丹方為立身之本，要先看你的誠意`,
      help: `${npc.name}有事在身，抽不開身應你這個請求`,
      recruit: `${npc.name}不輕易答應助拳，要先看對手與緣由`,
    };
    facts.push(floorReason[topic.id]
      ?? `${npc.name}底線分明，這個要求超出他可以接受的範圍。要降低底線，要有真讓步、真交情，或者換個講法`);
  }
  if (resolution.lockedBlocked) {
    facts.push(`這個話題今場已經鎖定，再逼只會傷感情`);
  }

  // 讓步入帳：成功/部分成功先收；送禮示好成功先收；被拒退回。
  const offerAccepted = offer !== "none" && offerValue > 0
    && (outcome === "success" || outcome === "partial");
  if (offerAccepted) {
    consumeOffer(s, npc, offer, facts);
    if (offer === "stones10" || offer === "stones30" || offer === "herb" || offer === "pill") {
      rep.generous = clamp(rep.generous + 4, 0, 100);
    }
    if (npc.id === "bai" && offer === "herb") {
      addItem(s, "療傷丹", "丹藥", 2, "白芷回贈");
      if (!social.flags.includes("owe_favor")) social.flags.push("owe_favor");
      facts.push(`白芷收下靈草，感激地回贈療傷丹x2，欠你一個人情`);
      progress = true;
    }
  } else if (offer !== "none" && offerValue > 0) {
    facts.push(`你備好的誠意，${npc.name}沒有收下`);
  }

  // 結果效果：情報/交易/幫助/借貸/引薦/策反，全部引擎入帳。
  const good = outcome === "success" || outcome === "partial";
  if (good && (dIntent.kind === "probe" || dIntent.kind === "deceive" || dIntent.kind === "smalltalk")) {
    const already = social.revealed.includes(topic.id) && topic.id !== "rumor";
    if (already) {
      facts.push(dIntent.kind === "smalltalk"
        ? `你們隨口聊了幾句，${npc.name}沒有再提之前說過的事`
        : `這件事${npc.name}之前已經說過，沒有新的了。換個話題吧`);
    } else {
      const text2 = revealFact(s, npc, topic, outcome === "partial");
      facts.push(text2);
      if (topic.id !== "rumor" && !social.revealed.includes(topic.id)) social.revealed.push(topic.id);
      if (outcome === "success" && ["local", "faction", "personal", "secret", "cultivation"].includes(topic.id)) {
        learnFact(s, text2.replace(/^[^：:]{0,12}[：:]/, "").slice(0, 60));
      }
      if (topic.id === "secret" && outcome === "success") {
        major = true;
        rememberNpc(s, npc.id, "gratitude", "向你吐露了心底秘密", 30);
      }
      if (topic.id === "rumor" && outcome === "success") {
        addRumor(s, text2.replace(/^.*「聽說，/, "").replace(/。」$/, ""));
      }
      progress = true;
    }
  }
  if (good && (dIntent.kind === "persuade" || dIntent.kind === "negotiate" || dIntent.kind === "bargain")) {
    progress = true;
    switch (topic.id) {
      case "help": {
        if (outcome === "success") {
          if (npc.id === "bai" || npc.id === "sudafu" || bestSkill(mind, "craft")?.name === "醫術") {
            const med = bestSkill(mind, "craft");
            heal(s, 24 + (med?.level ?? 3) * 2);
            useSkill(mind, med?.name ?? "craft", s.day);
            facts.push(`${npc.name}出手為你療傷，氣血回復到 ${s.hp}/${maxHpOf(s)}`);
          } else if (npc.id === "su" || npc.id === "zhanggui") {
            social.discount = Math.min(30, social.discount + 10);
            facts.push(`${npc.name}答應在坊市給你行個方便（買賣折扣累積 ${social.discount}%）`);
          } else {
            if (!social.flags.includes("owe_favor")) social.flags.push("owe_favor");
            setQuest(s, `help-${npc.id}`, `${npc.name}的援手`, `${npc.name}答應在你有難時出手相助一次。`);
            facts.push(`${npc.name}答應在你有難時出手相助，這份人情入了帳`);
          }
        } else {
          facts.push(`${npc.name}沒有立刻答應，只說會考慮——再加點誠意或交情，或許能成`);
        }
        break;
      }
      case "deal": {
        if (outcome === "success") {
          social.discount = Math.min(30, social.discount + 10);
          facts.push(`討價成功：${npc.name}給你坊市買賣 ${social.discount}% 折扣（上限三成，交情越深折扣越實）`);
        } else {
          social.discount = Math.min(30, social.discount + 5);
          facts.push(`${npc.name}鬆了半步口，先給你 ${social.discount}% 折扣，價錢還可以再談——讓步能降低他的底線`);
        }
        break;
      }
      case "loan": {
        const amount = outcome === "success" ? 30 : 12;
        s.stones += amount;
        social.debt += amount;
        setQuest(s, `debt-${npc.id}`, `欠${npc.name}靈石`, `你向${npc.name}借了靈石，欠款入帳。還清之前，他對你的信任會慢慢磨損。`);
        facts.push(`${npc.name}借出靈石${amount}枚（現有 ${s.stones}）。欠債入帳，記得還`);
        break;
      }
      case "recruit": {
        if (outcome === "success") {
          const w = ensureWorld(s);
          w.prepNext = { ...w.prepNext, ally: true };
          if (!social.flags.includes("ally")) social.flags.push("ally");
          facts.push(`${npc.name}答應下次戰鬥助拳（戰前準備：盟友就緒）`);
        } else facts.push(`${npc.name}猶豫不決，說要看對手是誰再定`);
        break;
      }
      case "sect": {
        if (outcome === "success") {
          if (!social.flags.includes("sect_recommend")) social.flags.push("sect_recommend");
          learnFact(s, `${npc.name}願意引薦你入青嵐宗`);
          setQuest(s, "sect-recommend", "引薦入宗", `${npc.name}願意為你引薦。測靈根與宗門考核仍要靠自己。`);
          facts.push(`${npc.name}答應為你引薦入青嵐宗——門檻降低了，但考核仍要靠你自己`);
          major = true;
        } else facts.push(`${npc.name}說引薦不是小事，要先看你的表現`);
        break;
      }
      case "recipe": {
        const recipe = npc.id === "bai" ? "聚氣丹" : "療傷丹";
        if (outcome === "success" && !s.knownRecipes.includes(recipe)) {
          s.knownRecipes.push(recipe);
          facts.push(`${npc.name}將${recipe}丹方傳授給你，還提點了火候訣竅（已知丹方：${s.knownRecipes.join("、")}）`);
          major = true;
        } else if (outcome === "success") {
          facts.push(`${npc.name}與你切磋藥理，你對已知丹方理解更深`);
        } else {
          setQuest(s, `recipe-${npc.id}`, `${npc.name}的丹方`, `${npc.name}有意傳授丹方，先建立交情或幫他一個忙。`);
          facts.push(`${npc.name}有意傳授丹方，但說要先看你的誠意`);
        }
        break;
      }
      case "page": {
        if (!social.flags.includes("page_offer")) social.flags.push("page_offer");
        facts.push(outcome === "success"
          ? `黑市客壓低聲音：「殘頁，十五靈石，友情價。」（打「買殘頁」以優惠價買入，真假自負）`
          : `黑市客嘿嘿一笑，殘頁還是二十靈石，少一枚都不行`);
        break;
      }
      case "betray": {
        if (outcome === "success") {
          npc.belief = "已暗中倒向你";
          learnFact(s, `${npc.name}已暗中倒向你，可提供宗門情報`);
          factionDeed(s, "青嵐宗", `策反${npc.name}`, -10);
          facts.push(`${npc.name}沉默良久，終於點頭——他暗中倒向你，會提供情報。但這關係一旦曝光，雙方都沒有好下場`);
          major = true;
        } else {
          facts.push(`${npc.name}神色複雜，沒有答應，也沒有立刻翻臉——這話他記下了`);
          social.suspicion = clamp(social.suspicion + 10, 0, 100);
        }
        break;
      }
      case "faction": {
        const f = s.factions.find((x) => x.name === "青嵐宗");
        if (f && outcome === "success") f.rel = clamp(f.rel + 4, -100, 100);
        facts.push(revealFact(s, npc, topic, outcome === "partial"));
        break;
      }
      default: {
        facts.push(revealFact(s, npc, topic, outcome === "partial"));
        break;
      }
    }
  }
  if (dIntent.kind === "threaten" && good) {
    progress = true;
    social.threatened += 1;
    rep.ruthless = clamp(rep.ruthless + 5, 0, 100);
    s.heart -= 2;
    if (outcome === "success") {
      const gain = Math.min(18, roll(s, 8, 18));
      s.stones += gain;
      s.wanted += 1;
      facts.push(`${npc.name}被你的氣勢鎮住，交出靈石${gain}枚求息事寧人（現有 ${s.stones}）。威脅得手，但通緝度+1、心性-2，仇怨入帳`);
      rememberNpc(s, npc.id, "grudge", "被你威脅勒索", 35);
    } else {
      facts.push(`${npc.name}臉色發白，退了一步，但沒有交出什麼——威脅只贏了氣勢，輸了人心`);
    }
  }
  if (dIntent.kind === "confess" && good) {
    progress = true;
    if (npc.affinity >= 90) {
      facts.push(`${npc.name}對你的心意已經很明顯。這段關係會改變你故事的走向`);
      major = true;
    } else if (outcome === "success") {
      facts.push(`${npc.name}被你的誠意打動，關係明顯拉近。他有自己的人生與打算，不會圍著你轉`);
    }
    rememberNpc(s, npc.id, "gratitude", "你曾向他表達心意", 12);
  }
  if (dIntent.kind === "plead" && good) {
    progress = true;
    facts.push(`${npc.name}怒氣稍平，沒有再追究下去`);
  }
  if (outcome === "expose") {
    social.lied += 1;
    rep.fraud = clamp(rep.fraud + 8, 0, 100);
    rep.honest = clamp(rep.honest - 5, 0, 100);
    s.heart -= 2;
    npc.belief = undefined;
    facts.push(`謊言被當場拆穿。${npc.name}對你的信任大跌，「騙子」的名聲會傳開——欺騙有成本`);
    rememberNpc(s, npc.id, "grudge", "你曾欺騙他並被識破", 45);
  }
  if (dIntent.kind === "deceive" && good) {
    npc.belief = text.slice(0, 60);
    facts.push(`${npc.name}信了你的說法。他的認知與世界真相分開存——這是你的機會，也是日後穿崩的伏筆`);
    progress = true;
  }

  // 裁決後先寫入呢個 NPC 自己嘅 journal：意圖唔係事實，
  // 只有引擎裁決咗嘅結果先入記憶；其他 NPC 唔會知呢段對話。
  commitJournal(mind, {
    adjudicated: true, sourceKind: "engine",
    day: s.day, turn: s.turn, layer: "witnessed", kind: "dialogue",
    detail: `與${s.playerName ?? "長風"}交談（${kindLabel}·${topic.label}）：${OUTCOME_LABELS[outcome]}`,
    source: "親身經歷", reliability: 94,
    weight: outcome === "enrage" || outcome === "expose" ? 45
      : outcome === "success" ? 28 : 16,
    about: ["player"],
  });
  mind.mood = {
    label: moodLabel(social), intensity: clamp(Math.abs(deltas.affinity) * 8 + 15, 10, 90),
    sinceDay: s.day, cause: `交談·${kindLabel}`,
  };
  if (offerAccepted && offer === "promise") {
    addCommitment(mind, {
      kind: "promise", detail: "你許下承諾，尚未兌現",
      counterpartyId: "player", counterpartyName: s.playerName ?? "長風",
      day: s.day, dueDay: s.day + 3, weight: 35,
    });
    if (!mind.unfinished.includes("等你兌現承諾")) mind.unfinished.push("等你兌現承諾");
  }
  if (good && topic.id === "loan" && (dIntent.kind === "persuade" || dIntent.kind === "negotiate")) {
    addCommitment(mind, {
      kind: "debt", detail: "你向他借了靈石，尚未還清",
      counterpartyId: "player", counterpartyName: s.playerName ?? "長風",
      day: s.day, weight: 32,
    });
  }
  if (good && topic.id === "help" && outcome === "success"
    && (dIntent.kind === "persuade" || dIntent.kind === "negotiate")) {
    addCommitment(mind, {
      kind: "gratitude", detail: "他曾答應在你有難時出手相助",
      counterpartyId: "player", counterpartyName: s.playerName ?? "長風",
      day: s.day, weight: 26,
    });
  }
  if (dIntent.kind === "deceive" && good) {
    // 被呃入聽聞/推測層：NPC 個人認知同世界真相分開，唔入真相帳。
    commitJournal(mind, {
      adjudicated: true, sourceKind: "inferred",
      day: s.day, turn: s.turn, layer: "inferred", kind: "belief",
      detail: `相信了你的說法：${text.slice(0, 40)}`,
      source: "自己推測（依據：你的說法）", reliability: 35, weight: 24,
      about: ["player"],
    });
  }

  // 旁聽者與傳聞：公開場合講嘢，有人聽住。
  const witnesses = npcAt(s).filter((n) => n.id !== npc.id);
  for (const wNpc of witnesses) {
    const eff = witnessEffect(outcome, dIntent.kind, wNpc.affinity);
    if (eff.affinity === 0 && eff.trust === 0 && eff.propagate === 0) continue;
    const wSocial = socialOf(s, wNpc);
    wNpc.affinity = clamp(wNpc.affinity + eff.affinity, 0, 100);
    wSocial.trust = clamp(wSocial.trust + eff.trust, 0, 100);
    wSocial.suspicion = clamp(wSocial.suspicion + eff.suspicion, 0, 100);
    if (eff.propagate > 0 && chance(s, eff.propagate)) {
      const rumorText = outcome === "expose"
        ? `${s.playerName ?? "長風"}當眾欺騙${npc.name}被識破`
        : outcome === "enrage"
          ? `${s.playerName ?? "長風"}與${npc.name}當眾翻臉`
          : dIntent.kind === "threaten"
            ? `${s.playerName ?? "長風"}當眾威脅${npc.name}`
            : `${s.playerName ?? "長風"}與${npc.name}相談甚歡`;
      addRumor(s, rumorText);
      facts.push(`旁聽的${wNpc.name}將這一幕看在眼裡，消息恐怕會傳開`);
      rememberNpc(s, wNpc.id, "witness", rumorText, 20);
      // 旁聽者對當事人嘅關係帳亦更新（NPC 對 NPC，分開記）。
      const wMind = mindOf(s, wNpc);
      const rel = wMind.relations[npc.id] ?? {
        targetId: npc.id, targetName: npc.name, affinity: 25, trust: 20,
        fear: 0, respect: 10, hostility: 0, label: "同地相識", lastDay: s.day,
      };
      rel.affinity = clamp(rel.affinity + eff.affinity, 0, 100);
      rel.trust = clamp(rel.trust + eff.trust, 0, 100);
      rel.lastDay = s.day;
      wMind.relations[npc.id] = rel;
      // 不在場嘅人只聽到失真傳聞，入聽聞層，唔知真相。
      const absent = visibleNpcs(s)
        .filter((n) => n.locationId !== s.locationId && n.id !== npc.id)
        .slice(0, 2);
      for (const aNpc of absent) {
        hearRumor(mindOf(s, aNpc), rumorText, 2, s.seed + s.turn, s.day, s.turn, wNpc.name);
      }
    }
  }

  // 自創說法成功變按鈕（同自創招式一樣，唔使再打字）。
  if (opts?.source === "free" && good && text.trim().length >= 4 && text.trim().length <= 30) {
    if (!Array.isArray(s.customLines)) s.customLines = [];
    if (!s.customLines.includes(text.trim())) {
      s.customLines = [...s.customLines, text.trim()].slice(-8);
      facts.push(`這句說法奏效，已存為按鈕，下次點選即可重用`);
    }
  }

  const line = dialogueLine(personality, outcome,
    `${npc.id}:${session.round}:${dIntent.kind}:${topic.id}:${s.turn}`, {
      kind: dIntent.kind, topicId: topic.id, role: npc.role, npc,
      realmGap: npcRealmIdx - s.realmIdx,
      affinity: npc.affinity, trust: social.trust, hostility: social.hostility,
      repeated: (session.topicFails[topic.id] ?? 0) >= 1 || kindStreak >= 2,
    });
  // agenda 推進入帳：NPC 唔係被動回應，拒絕/轉移時推進自己目標，
  // 敘事層照事實寫，唔准將佢寫成純被動或者降智被牽住走。
  {
    const card = cardFor(npc);
    const face = faceFor(card, {
      affinity: npc.affinity, trust: social.trust,
      hostility: social.hostility, realmGap: npcRealmIdx - s.realmIdx,
    });
    const decision = decidePersona(card, face, dIntent.kind, topic.id, outcome);
    if (decision.agendaMove === "redirect" || decision.agendaMove === "counter") {
      facts.push(`${npc.name}沒有被你的話牽著走，反而把話頭引回自己的打算。立場：${decision.stance}`);
    }
  }
  let finalLine = line;
  if (antiSycophancyViolations(finalLine, npc.affinity).length) {
    const beat = humanBeat(mind, { day: s.day, affinity: npc.affinity, kind: dIntent.kind });
    finalLine = `我正忙著${beat.busyWith}。有事直說，莫要繞彎子。`;
  }
  // 散場條件：告辭 / 耐心耗盡 / 翻臉（可能轉戰鬥）。
  if (dIntent.kind === "leave") {
    endDialogueSession(s, npc, facts, `你向${npc.name}告辭，這場交談到此為止`);
    finalLine = personality.openness <= 35 ? "嗯。" : "改日再聊。";
  } else if (outcome === "enrage") {
    rememberNpc(s, npc.id, "grudge", "交談中與你翻臉", 40);
    const willFight = npcRealmIdx >= s.realmIdx - 1 || personality.pride >= 70;
    endDialogueSession(s, npc, facts, "", false);
    if (willFight && !s.combat) {
      facts.push(`${npc.name}不再容忍，當場出手教訓——交談破裂，轉入戰鬥！`);
      npc.affinity = Math.min(npc.affinity, 5);
      startCombat(s, facts, 0, npc);
      major = true;
    } else {
      facts.push(`${npc.name}拂袖而去，這場交談不歡而散。仇怨入帳，下次見面不會有好臉色`);
      addRumor(s, `${s.playerName ?? "長風"}與${npc.name}交談翻臉，不歡而散`);
    }
    advanceTime(s, 1);
  } else if (session.patience <= 0) {
    npc.affinity = clamp(npc.affinity - 1, 0, 100);
    endDialogueSession(s, npc, facts, `${npc.name}耐心耗盡，起身告辭。話說得太多，反而傷了交情——改日再談`);
    finalLine = "今日就到這裡吧。";
  } else if (session.trustBudget <= 0 && ["bargain", "negotiate", "persuade"].includes(dIntent.kind)) {
    facts.push(`他已不打算再談條件。寒暄可以，談判要等改日`);
  }

  return {
    facts, progress, major,
    intentLabel: `與${npc.name}交談·${kindLabel}`,
    dialogueLine: { npcId: npc.id, npcName: npc.name, text: finalLine, outcome },
    fastKind: "dialogue",
  };
}

function adjudicateCore(s: State, rawText: string, choiceId: string | undefined, intent: Intent, gateFails: string[], opts?: CombatRoundOpts): Adjudication {
  const facts: string[] = [];
  const text = rawText.trim();
  let progress = false;
  let major = false;
  s.turn += 1;

  // 待抉擇事件優先（敵人求饒時自由文字殺/放/搜身直接入戰鬥管線）
  if (s.pending && !(s.pending.id === "enemy-begging" && s.combat
    && !choiceId && /殺|放|搜|攻擊|斬/.test(text)
    && !s.pending.options.some((o) => text.includes(o.label)))) {
    const opt = s.pending.options.find((o) => o.id === choiceId || text.includes(o.label) || o.label.includes(text));
    if (opt) {
      applyPendingChoice(s, opt.id, facts);
      advanceTime(s, 1);
      return { facts, progress: true, major: true };
    }
    if (s.pending.id === "death-choice" || s.pending.id === "near-death") {
      facts.push(s.pending.id === "death-choice"
        ? "你已經死了。撳「回朔上一回合」或者「重新開局」，冇第三條路"
        : "你瀕死倒地，咩都做唔到。先揀：接受後果、回朔、定重新開局");
      return { facts, progress: false, major: true };
    }
    facts.push(`眼前嘅抉擇未解決：${s.pending.title}。${s.pending.desc}（要先揀一個方向，世界唔會停低等你）`);
    // 未揀就做其他嘢，導演施壓但容許一回合
    if (s.stagnation >= 2) {
      const first = s.pending.options[0];
      if (first) {
        facts.push("你遲遲唔決定，形勢逼人，事情自己向前行咗一步");
        applyPendingChoice(s, first.id, facts);
        advanceTime(s, 1);
        return { facts, progress: true, major: true };
      }
    }
  }

  // 測靈根大典：時間到就強制發生，世界唔等人
  if (!s.rootTested && s.day >= 2 && s.hourIdx >= 4 && !s.combat) {
    rootTest(s, facts);
    advanceTime(s, 1);
    return { facts, progress: true, major: true };
  }

  const loc = locOf(s);
  const has = (...words: string[]) => words.some((w) => text.includes(w));

  // 戰鬥中：戰鬥 engine 全程裁決（部位/破防/連招/逆勢/底牌/反應槽/性格 AI），
  // 零 LLM 等待；自由輸入經規則詞典映射 EffectVector，miss 先由 actions 層
  // 以 800ms 受限 Interpreter 出 vector，引擎 clamp 後入同一條管線。
  if (s.combat) {
    const round = resolveCombatRound(s, text, facts, opts ?? {});
    advanceTime(s, 1);
    return {
      facts, progress: true, major: round.major,
      combatEvents: round.events.map((e) => e.code),
      templateLine: round.templateLine,
      intentLabel: `戰鬥中${round.label}`,
    };
  }

  // 交談 engine：session 進行中 / 交談意圖 / 社交動詞（追求送禮講大話策反）
  // 統一入交談裁決。非交談行動（打坐/移動/買賣…）自動結束交談再執行。
  const dialogueVerbs = ["pursue", "gift", "lie", "persuadeBetray"];
  const wantsDialogue = !!opts?.dialogue || intent.type === "talk"
    || (intent.type === "social" && dialogueVerbs.includes(intent.verb ?? ""))
    || (!!s.dialogue && ["unknown", "claim", "talk", "social"].includes(intent.type));
  if (wantsDialogue) {
    const r = resolveDialogueTurn(s, text, intent, opts);
    return {
      facts: r.facts, progress: r.progress, major: r.major,
      intentLabel: r.intentLabel, dialogueLine: r.dialogueLine, fastKind: r.fastKind,
    };
  }
  if (s.dialogue) {
    const prev = visibleNpcs(s).find((n) => n.id === s.dialogue?.npcId);
    s.dialogue = null;
    if (prev) facts.push(`你結束了與${prev.name}的交談`);
  }

  // 主張檢查：玩家把口唔可以改世界
  if (/我(係|是).*(仙帝|大帝|神仙|無敵)|我有(神器|聖地|仙器|系統)|呢度係我嘅聖地|我要(統治|毀滅)修仙界/.test(text)) {
    facts.push("天道無聲。呢啲主張冇任何根據，世界唔會因為你講咗就變真——想要嘅嘢，要靠實力同機緣一步步攞");
    advanceTime(s, 1);
    return { facts, progress: false, major: false };
  }

  // 測靈根（未到時辰）
  if (has("測靈根", "測驗靈根") && !s.rootTested) {
    facts.push("測靈石要聽日辰時先開壇，沈長老話急都冇用。今晚好好休息，養足精神");
    advanceTime(s, 1);
    return { facts, progress: false, major: false };
  }

  // 突破
  if (intent.type === "breakthrough") {
    if (!s.rootTested) {
      facts.push("你未測靈根，連自己經脈係咩屬性都未知，強行引氣衝擊境界只會經脈逆亂。突破無從談起——聽日辰時測靈根，先係你嘅第一關");
      npcReaction(s, facts);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    if (s.hp < maxHpOf(s) * 0.25) {
      facts.push(`你傷勢太重（氣血 ${Math.max(0, s.hp)}/${maxHpOf(s)}），呢個狀態衝擊境界等於送死。先療傷休息`);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    if (s.realmIdx >= REALMS.length - 1) {
      facts.push("你已企喺渡劫之巔，再上一步就係飛升——天門未開，時機未到");
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    if (s.qi < maxQiState(s)) {
      facts.push(`真氣未滿（${s.qi}/${maxQiState(s)}），強行突破只會走火入魔。先修煉蓄滿真氣`);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    const next = s.realmIdx + 1;
    const majorBreak = isMajorBreak(next);
    const p = breakthroughChance(s);
    facts.push(majorBreak
      ? `你衝擊${realmName(next)}，天劫烏雲壓頂，雷聲滾滾——大境界突破，生死一線`
      : `你運轉功法衝擊${realmName(next)}，真氣如潮水衝擊瓶頸`);
    if (chance(s, p)) {
      s.realmIdx = next;
      s.qi = 0;
      s.hp = maxHpOf(s); s.lingli = maxLingliOf(s);
      s.rootBone += 1; s.spirit += 1;
      const fameGain = majorBreak ? 30 : 8;
      s.fame += fameGain;
      facts.push(`突破成功！你踏入${realmName(next)}，氣血靈力全滿，根骨神識各+1，聲望+${fameGain}`);
      addRumor(s, majorBreak
        ? `長風渡劫成功踏入${realmName(next)}，異象驚動方圓百里，修仙界震動`
        : `長風突破到${realmName(next)}，青石鎮出咗個後起之秀`);
      if (majorBreak) {
        facts.push("突破異象傳遍附近勢力，各方目光開始落喺你身上");
        s.pending = {
          id: "heart-demon", title: "心魔劫",
          desc: "大境界突破後心魔趁虛而入，前世嘅遺憾同今生嘅牽掛交織成幻象，逼你面對。",
          options: [
            { id: "face", label: "直面心魔，唔逃避" },
            { id: "cut", label: "揮劍斬情絲" },
            { id: "anchor", label: yanghaiInWorld(s) ? "以揚海為錨，守住本心" : companionName(s) ? `以${companionName(s)}為錨，守住本心` : "以本心為錨，守住本心" },
          ],
        };
      }
      major = true;
    } else {
      const dmg = roll(s, 25, 45) + (majorBreak ? 30 : 0);
      s.hp = Math.max(1, s.hp - dmg);
      s.qi = Math.round(maxQiState(s) * 0.55);
      facts.push(`突破失敗！真氣反噬，你受咗 ${dmg} 點傷害，真氣跌回 ${s.qi}。養好傷再嚟過`);
      addRumor(s, "長風突破失敗受傷，有人幸災樂禍，有人暗中留意");
    }
    advanceTime(s, 2);
    return { facts, progress: true, major };
  }

  // 自創神通
  if (intent.type === "create") {
    const name = createNameOf(text) || pick(s, ["驚鴻一劍", "落英掌", "聽潮訣", "破曉拳"], "驚鴻一劍");
    if (s.skills.some((sk) => sk.name === name)) {
      facts.push(`【${name}】你已經創過，唔可以重複領悟同一招`);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    const cost = 30 + s.skills.filter((x) => x.custom).length * 20;
    if (!s.rootTested || s.realmIdx < 1) {
      facts.push(`自創神通要以真氣運轉經脈驗證招式，你而家${s.rootTested ? "未踏入練氣" : "未測靈根、仍是凡人"}，腦入面諗到幾精妙都只係空想，落唔到手。先測靈根、入門修煉到練氣一層再講`);
      npcReaction(s, facts);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    if (s.techniques.length < 2 && s.memoryFragments < 2) {
      facts.push("你見識嘅功法太少（得一門殘篇），自創神通冇根基。先學多一門功法，或者參悟殘頁、集齊前世記憶碎片再試");
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    if (s.qi < cost || s.lingli < 15) {
      facts.push(`自創神通要耗真氣 ${cost} 同靈力 15 反覆試招，你而家真氣 ${s.qi}、靈力 ${s.lingli}，唔夠。先修煉蓄氣`);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    s.qi -= cost;
    s.lingli -= 15;
    const p = createSkillChance(s);
    if (chance(s, p)) {
      const power = roll(s, 16, 26) + s.realmIdx * 3 + s.wit;
      const grade = power > 45 ? "玄階" : power > 32 ? "黃階上品" : "黃階";
      s.skills.push({ id: `custom-${s.turn}`, name, desc: `你自創嘅神通，融合前世見識同今生感悟`, power, cost: roll(s, 8, 16), grade, custom: true });
      s.fame += 5;
      s.growthLog.unshift(`第${s.day}日：自創神通【${name}】（${grade}）鎖定入世界`);
      facts.push(`靈光一閃，你自創神通【${name}】成功！品階${grade}，威力 ${power}，已鎖定成為你嘅獨門絕學，聲望+5`);
      addRumor(s, `長風自創神通【${name}】，修仙界開始有人打聽呢個後生仔`);
      major = true;
    } else {
      facts.push(`你苦思冥想自創【${name}】，但火候未到，經脈隱隱作痛，暫時未成。悟性同境界高啲再試`);
      s.hp = Math.max(1, s.hp - 8);
    }
    advanceTime(s, 2);
    return { facts, progress: true, major };
  }

  // 煉丹：境界+丹方+丹爐+材料+靈力，五關齊先開得爐
  if (intent.type === "alchemy") {
    const recipe = RECIPES.find((r) => r.name === intent.itemName) ?? RECIPES[2] as (typeof RECIPES)[number];
    if (gateFails.length > 0) {
      // 土法降級：條件唔齊煉唔到丹，但有靈草就俾你土法熬一鍋——
      // 消耗材料，產出藥渣，唔係丹藥，食唔到、賣唔出。
      takeItem(s, "靈草", 1);
      addItem(s, "藥渣", "廢料", 1, "土法熬藥嘅殘渣，藥力散晒，唔係丹藥");
      facts.push(`【土法嘗試】${gateFails[0]}`);
      facts.push(`你唔死心，用普通鍋具土法熬靈草，藥力散晒大半，只剩一鍋焦苦藥渣（消耗靈草x1，得到藥渣x1）。呢啲唔係${recipe.name}，食唔到亦賣唔出——煉丹嘅門檻，唔係換個講法就繞得過`);
      npcReaction(s, facts);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    if (!s.knownRecipes.includes(recipe.name)) {
      facts.push(`你未學過${recipe.name}嘅丹方，唔知藥材配比同火候次序，亂煉只會炸爐。丹方可以拜入宗門學、去坊市買，或者向白芷請教（已知丹方：${s.knownRecipes.length ? s.knownRecipes.join("、") : "冇"}）`);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    if (itemQty(s, "丹爐") < 1) {
      facts.push("你冇丹爐。煉丹唔係用煲煮藥，冇丹爐鎖靈氣、控火候，藥力散晒。坊市有丹爐賣，拜入宗門亦有配給");
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    const missing = recipe.need.filter(([n, q]) => itemQty(s, n) < q);
    if (missing.length > 0) {
      facts.push(`煉${recipe.name}材料不足，缺：${missing.map(([n, q]) => `${n}x${q}`).join("、")}（現有靈草 ${itemQty(s, "靈草")}、妖獸內丹 ${itemQty(s, "妖獸內丹")}）`);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    if (s.lingli < recipe.lingliCost) {
      facts.push(`煉${recipe.name}要耗靈力 ${recipe.lingliCost} 控火，你得 ${s.lingli}，火候撐唔到成丹。先休息回氣`);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    for (const [n, q] of recipe.need) takeItem(s, n, q);
    s.lingli -= recipe.lingliCost;
    const p = alchemyChance(s);
    if (chance(s, p)) {
      const qty = chance(s, 0.15 + s.alchemyProf * 0.02) ? 2 : 1;
      addItem(s, recipe.name, "丹藥", qty, recipe.desc, recipe.power);
      s.alchemyProf = Math.min(20, s.alchemyProf + 2);
      facts.push(`你以真氣催動丹火，火候拿捏得住，煉成${recipe.name} x${qty}！耗靈力 ${recipe.lingliCost}，煉丹熟練度升到 ${s.alchemyProf}`);
      if (qty === 2) facts.push("今爐丹出奇地好，成丹兩粒");
    } else {
      const dmg = roll(s, 8, 20);
      s.hp = Math.max(1, s.hp - dmg);
      s.alchemyProf = Math.min(20, s.alchemyProf + 1);
      facts.push(`火候失控，丹爐「砰」一聲炸開，藥材燒成焦炭，材料全數浪費，你俾熱浪灼傷（氣血-${dmg}，剩 ${s.hp}/${maxHpOf(s)}）。煉丹熟練度 ${s.alchemyProf}，失敗都係學費`);
      npcReaction(s, facts);
    }
    advanceTime(s, 2);
    return { facts, progress: true, major: false };
  }

  // 鍛器：境界+鍛錘/鍛造台+礦石+靈力
  if (intent.type === "forge") {
    const wantArmor = has("甲", "防具", "護甲");
    const needOre = wantArmor ? 2 : 3;
    if (gateFails.length > 0) {
      takeItem(s, "玄鐵礦", 1);
      addItem(s, "廢鐵渣", "廢料", 1, "土法敲打嘅廢鐵，唔係法器");
      facts.push(`【土法嘗試】${gateFails[0]}`);
      facts.push("你唔死心，攞石頭土法敲打玄鐵礦，敲到手軟只敲出一嚿廢鐵渣（消耗玄鐵礦x1，得到廢鐵渣x1）。冇真氣淬火、冇鍛錘，玄鐵就只係一嚿廢鐵，武器威力冇變");
      npcReaction(s, facts);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    const hasFacility = itemQty(s, "鍛錘") >= 1 || s.locationId === "market" || s.locationId === "sect";
    if (!hasFacility) {
      facts.push("你冇鍛錘，呢度亦冇鍛造台。去坊市買把鍛錘，或者去坊市/宗門嘅鍛造台先鍛得");
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    if (itemQty(s, "玄鐵礦") < needOre) {
      facts.push(`鍛器需要玄鐵礦 x${needOre}，你得 ${itemQty(s, "玄鐵礦")}。礦洞同坊市都搵到`);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    if (s.lingli < 10) {
      facts.push(`鍛器淬火要耗靈力 10，你得 ${s.lingli}，唔夠。先休息回氣`);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    takeItem(s, "玄鐵礦", needOre);
    s.lingli -= 10;
    const p = forgeChance(s);
    if (chance(s, p)) {
      const gain = roll(s, 3, 7);
      s.forgeProf = Math.min(20, s.forgeProf + 2);
      if (wantArmor) {
        s.armorPower += gain;
        s.armorName = pick(s, ["玄鐵甲", "雲紋護甲", "青鱗甲"], "玄鐵甲");
        facts.push(`你以真氣淬火，鍛成【${s.armorName}】，防禦+${gain}（現防禦 ${s.armorPower}），鍛器熟練度 ${s.forgeProf}`);
      } else {
        s.weaponPower += gain;
        s.weaponName = pick(s, ["玄鐵劍", "聽潮劍", "破軍劍", "青嵐劍"], "玄鐵劍");
        facts.push(`你以真氣淬火，鍛成【${s.weaponName}】，攻擊+${gain}（現武器威力 ${s.weaponPower}），鍛器熟練度 ${s.forgeProf}`);
      }
      s.growthLog.unshift(`第${s.day}日：鍛造${wantArmor ? s.armorName : s.weaponName}鎖定入世界`);
    } else {
      const dmg = roll(s, 5, 12);
      s.hp = Math.max(1, s.hp - dmg);
      s.forgeProf = Math.min(20, s.forgeProf + 1);
      facts.push(`淬火時機錯咗，玄鐵開裂，呢爐廢咗，礦石全數浪費，火花燙傷你（氣血-${dmg}）。鍛器熟練度 ${s.forgeProf}`);
      if (chance(s, 0.4)) s.rootBone += 1;
    }
    advanceTime(s, 2);
    return { facts, progress: true, major: false };
  }

  // 食丹/用物品
  if (intent.type === "pill") {
    const pill = ["聚氣丹", "療傷丹", "回氣丹"].find((n) => text.includes(n) && itemQty(s, n) > 0)
      ?? ["療傷丹", "聚氣丹", "回氣丹"].find((n) => itemQty(s, n) > 0);
    if (!pill) {
      facts.push("你背包冇丹藥可以食。去煉丹或者坊市買");
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    takeItem(s, pill, 1);
    if (pill === "聚氣丹") {
      const gain = 50 + s.realmIdx * 10;
      const actual = addQi(s, gain);
      if (!s.rootTested) {
        facts.push(`你未測靈根、經脈未通，聚氣丹藥力大半散失，真氣只+${actual}（${s.qi}/${maxQiOf(s.realmIdx)}）。丹藥唔係捷徑，測靈根先係入門`);
      } else {
        facts.push(`服用聚氣丹，真氣+${actual}（${s.qi}/${maxQiState(s)}）${s.qi >= maxQiState(s) ? "，真氣已滿，可以突破！" : ""}`);
      }
    } else if (pill === "療傷丹") {
      heal(s, 60 + s.realmIdx * 10);
      facts.push(`服用療傷丹，氣血回復到 ${s.hp}/${maxHpOf(s)}`);
    } else {
      s.lingli = clamp(s.lingli + 40, 0, maxLingliOf(s));
      facts.push(`服用回氣丹，靈力回復到 ${s.lingli}/${maxLingliOf(s)}`);
    }
    advanceTime(s, 1);
    return { facts, progress: true, major: false };
  }

  // 參悟殘頁
  if (intent.type === "study" && itemQty(s, "上古功法殘頁") > 0) {
    if (!s.rootTested || s.realmIdx < 1) {
      facts.push("殘頁上嘅功法要以真氣運轉經脈先驗證到，你未入練氣，睇得明字都練唔到。殘頁先收好，入門之後再參悟，唔會浪費");
      npcReaction(s, facts);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    takeItem(s, "上古功法殘頁", 1);
    if (chance(s, 0.5 + s.wit * 0.02)) {
      const name = pick(s, ["太虛引氣訣", "九轉玄功殘篇", "星辰煉體訣"], "太虛引氣訣");
      s.techniques.push(`《${name}》`);
      s.wit += 2;
      facts.push(`你參悟殘頁，領悟《${name}》！修煉速度永久提升，悟性+2`);
      s.growthLog.unshift(`第${s.day}日：領悟《${name}》鎖定入世界`);
      major = true;
    } else {
      s.memoryFragments += 1;
      facts.push("殘頁文字太古老，你只睇明少少，但前世記憶碎片+1，玉佩發熱好似有反應");
    }
    advanceTime(s, 2);
    return { facts, progress: true, major };
  }

  // 黑市殘頁（要喺一般買賣之前截）
  if (intent.type === "buyPage") {
    const hei = s.npcs.find((n) => n.id === "hei");
    const pagePrice = hei && socialOf(s, hei).flags.includes("page_offer") ? 15 : 20;
    if (s.locationId !== "market") {
      facts.push("黑市客喺坊市，呢度買唔到殘頁");
    } else if (s.stones < pagePrice) {
      facts.push(`你唔夠${pagePrice}靈石買殘頁`);
    } else {
      s.stones -= pagePrice;
      if (chance(s, 0.35)) {
        addItem(s, "上古功法殘頁", "功法", 1, "黑市買入，竟然係真貨");
        facts.push("你買咗黑市客嘅殘頁，玉佩一熱——呢頁竟然係真嘅上古傳承！得到上古功法殘頁");
        major = true;
      } else {
        facts.push("殘頁買返嚟先發現係普通功法嘅抄本，俾黑市客呃咗20靈石。江湖險惡，學到教訓");
        s.wit += 1;
      }
    }
    advanceTime(s, 1);
    return { facts, progress: true, major };
  }

  // 買賣
  if (intent.type === "buy" || intent.type === "sell") {
    if (s.locationId !== "market") {
      facts.push("呢度冇得買賣，要去坊市先得");
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    const shop = SHOP;
    const itemName = intent.itemName;
    if (!itemName) {
      facts.push(`坊市有售：${Object.entries(shop).map(([n, p]) => `${n} ${p}靈石`).join("、")}。蘇三娘笑住等你揀`);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    const basePrice = shop[itemName] ?? 10;
    const merchantDiscount = Math.max(0, ...npcAt(s).map((n) => socialOf(s, n).discount));
    const price = Math.max(1, Math.ceil(basePrice * (1 - merchantDiscount / 100)));
    const qty = intent.qty; // 數量由帳本解析，負數/零已喺管線擋走
    if (intent.type === "sell") {
      if (itemQty(s, itemName) < qty) {
        facts.push(`你得 ${itemQty(s, itemName)} 件${itemName}，賣唔到 ${qty} 件`);
      } else {
        // 市場飽和：定價引擎計（內在價值 × 供需指數），買家有預算/每週上限
        const w = ensureWorld(s);
        if (!w.market[itemName]) w.market[itemName] = newMarket();
        const mkt = w.market[itemName] as MarketState;
        const week = Math.floor(s.day / 7);
        const res = marketSell(mkt, intrinsicOf(itemName), qty, week);
        if (res.sold > 0) {
          takeItem(s, itemName, res.sold);
          s.stones += res.total;
          facts.push(`賣出${itemName} x${res.sold}，逐件價 ${res.unitPrices.join("/")}，得到 ${res.total} 靈石（現有 ${s.stones}）`);
          progress = true;
        }
        if (res.refused > 0) facts.push(res.reason);
        if (res.sold === 0) facts.push(`今週${itemName}市場已飽和，冇人收——等下週、加工增值，或者去第二個城市賣`);
        ledger(s, "sell", `${itemName} x${res.sold} = ${res.total}靈石`);
      }
    } else if (s.stones < price * qty) {
      facts.push(`${itemName} x${qty} 要 ${price * qty} 靈石，你得 ${s.stones}，唔夠錢。蘇三娘話賒賬免問`);
    } else if (itemName === "基礎丹方" || itemName === "聚氣丹丹方") {
      const teach = itemName === "基礎丹方" ? ["回氣丹", "療傷丹"] : ["聚氣丹"];
      const fresh = teach.filter((r) => !s.knownRecipes.includes(r));
      if (fresh.length === 0) {
        facts.push(`你已經識${teach.join("、")}丹方，唔使再買。蘇三娘笑你錢多`);
      } else {
        s.stones -= price;
        s.knownRecipes.push(...fresh);
        facts.push(`買入${itemName}並即場研讀，學識${fresh.join("、")}丹方，花咗 ${price} 靈石（剩 ${s.stones}）。煉丹仲要練氣境界同丹爐`);
        progress = true;
      }
    } else {
      s.stones -= price * qty;
      addItem(s, itemName, itemName.includes("丹") ? "丹藥" : itemName === "丹爐" || itemName === "鍛錘" ? "法器" : "材料", qty, "坊市買入");
      facts.push(`買入${itemName} x${qty}，花咗 ${price * qty} 靈石${merchantDiscount > 0 ? `（交談討價折扣 ${merchantDiscount}%）` : ""}（剩 ${s.stones}）`);
      progress = true;
    }
    advanceTime(s, 1);
    return { facts, progress, major: false };
  }

  // 移動
  const dest = intent.type === "travel" ? intent.targetLoc : undefined;
  if (dest) {
    if (!dest.discovered) {
      facts.push(`${dest.name}只係傳聞，你冇線索冇地圖，行極都搵唔到入口。機緣未到，強求唔嚟`);
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    if (dest.id === "sect" && !s.sect.includes("青嵐宗")) {
      facts.push("青嵐宗山門守衛攔住你：非宗門弟子不得入內。你只能喺山門外望住雲海");
      advanceTime(s, 1);
      return { facts, progress: false, major: false };
    }
    const followFacts: string[] = [];
    relocatePlayer(s, dest.id, followFacts);
    facts.push(`你嚟到${dest.name}。${dest.desc}`, ...followFacts);
    const present = npcAt(s);
    if (present.length > 0) facts.push(`呢度有：${present.map((n) => `${n.name}（${n.role}）`).join("、")}`);
    if (dest.danger >= 2 && chance(s, 0.3 * modOf(s, "dangerMult"))) startCombat(s, facts);
    advanceTime(s, 1);
    return { facts, progress: true, major: false };
  }

  // 修煉
  if (intent.type === "cultivate") {
    const techMult = 1 + (s.techniques.length - 1) * 0.25;
    const base = s.realmIdx === 0 && !s.rootTested ? roll(s, 3, 7) : roll(s, 9, 17);
    let gain = Math.round(base * (s.rootTested ? s.rootMult : 0.7) * loc.aura * techMult * modOf(s, "cultivateMult"));
    if (s.rootTested && chance(s, 0.12 + s.wit * 0.004)) {
      const bonus = roll(s, 10, 25);
      gain += bonus;
      facts.push(`忽然頓悟！前世記憶同今生功法融會貫通，真氣額外+${bonus}`);
    }
    const actual = addQi(s, gain);
    facts.push(s.rootTested
      ? `你喺${loc.name}打坐修煉（靈氣濃度 x${loc.aura}），真氣+${actual}`
      : `你未測靈根，經脈未通，打坐只能養神定氣，真氣+${actual}（封頂 ${UNTESTED_QI_CAP}）。真正引氣入體，要等測靈根之後`);
    s.lingli = clamp(s.lingli + 10, 0, maxLingliOf(s));
    facts.push(`真氣 ${s.qi}/${maxQiState(s)}${s.qi >= maxQiState(s) ? "，已滿，可以嘗試突破！" : ""}`);
    if (loc.danger >= 3 && chance(s, 0.18)) {
      facts.push("修煉到一半，有妖獸聞到靈氣波動摸過嚟！");
      startCombat(s, facts);
    }
    advanceTime(s, 2);
    return { facts, progress: true, major: false };
  }

  // 休息
  if (intent.type === "rest") {
    heal(s, Math.round(maxHpOf(s) * 0.5 * modOf(s, "healMult")));
    s.lingli = maxLingliOf(s);
    if (s.hourIdx >= 8 || s.hourIdx <= 2) {
      s.day += 1; s.hourIdx = 4;
      facts.push(`你瞓咗一覺，天光辰時醒嚟，氣血靈力回復（氣血 ${s.hp}/${maxHpOf(s)}）`);
      if (!s.rootTested) facts.push("今日就係測靈根嘅日子，棲雲院方向傳嚟鐘聲，人群開始聚集");
    } else {
      advanceTime(s, 2);
      facts.push(`你小睡片刻，氣血靈力回復（氣血 ${s.hp}/${maxHpOf(s)}）`);
    }
    if (chance(s, 0.25)) {
      s.memoryFragments += 1;
      facts.push("夢入面閃過前世片段：一座雲海之上的秘境、一頁功法、一句未講完嘅說話。前世記憶碎片+1");
    }
    return { facts, progress: true, major: false };
  }

  // 探索
  if (intent.type === "explore") {
    // 奇遇排程：系統決定，唔係玩家話有就有
    if (s.turn >= s.fortuneAt) {
      s.fortuneAt = s.turn + roll(s, 14, 26);
      facts.push("你胸口嘅前世玉佩忽然發燙，指引你去一個隱蔽角落——嗰度石縫入面，塞住一頁泛黃嘅功法殘頁，旁邊有淡淡禁制光芒");
      s.pending = {
        id: "fortune-choice", title: "奇遇",
        desc: "上古功法殘頁就喺眼前，但禁制唔知有幾危險。攞，定係記低位置第日再嚟？",
        options: [
          { id: "take", label: "小心翼翼攞起殘頁" },
          { id: "leave", label: "記低位置，準備好先嚟" },
        ],
      };
      advanceTime(s, 1);
      return { facts, progress: true, major: true };
    }
    const r = rand(s);
    if (loc.danger >= 2 && r < 0.34 * modOf(s, "dangerMult")) {
      facts.push(`你喺${loc.name}探索，草叢突然有動靜！`);
      startCombat(s, facts);
    } else if (r < 0.55) {
      const loot = pick(s, ["靈草", "靈草", "玄鐵礦", "靈木"], "靈草");
      const qty = roll(s, 1, 2);
      addItem(s, loot, "材料", qty, `喺${loc.name}搵到`);
      facts.push(`探索有收穫：得到${loot} x${qty}`);
    } else if (r < 0.68 && NEW_LOCATIONS.some((n) => !s.locations.some((l) => l.name === n.name))) {
      const cand = NEW_LOCATIONS.filter((n) => !s.locations.some((l) => l.name === n.name));
      const nl = pick(s, cand, cand[0] as (typeof NEW_LOCATIONS)[number]);
      // 世界補丁校驗：查重已做，危險度唔可以超出玩家境界太多
      const danger = clamp(nl.danger, 0, s.realmIdx + 5);
      s.locations.push({ id: `loc-${s.turn}`, name: nl.name, desc: nl.desc, danger, aura: nl.aura, discovered: true });
      s.growthLog.unshift(`第${s.day}日：發現新地點【${nl.name}】鎖定入世界`);
      facts.push(`你發現咗新地方：【${nl.name}】——${nl.desc}。呢個地點已記入你嘅世界地圖`);
      major = true;
    } else if (r < 0.8) {
      const stones = Math.round(roll(s, 5, 18) * modOf(s, "rewardMult"));
      s.stones += stones;
      facts.push(`你喺角落執到一個舊錢袋，入面有 ${stones} 靈石`);
    } else if (r < 0.9 && !s.locations.find((l) => l.id === "mine")?.discovered) {
      const mine = s.locations.find((l) => l.id === "mine");
      if (mine) mine.discovered = true;
      s.growthLog.unshift(`第${s.day}日：廢棄礦洞入口確認，鎖定入世界`);
      facts.push("你跟住舊礦道痕跡，確認咗廢棄礦洞嘅入口位置。入面有玄鐵礦，但亦有危險");
      setQuest(s, "mine", "礦洞探秘", "廢棄礦洞入口已確認。準備好丹藥同武器，先好入去挖玄鐵。");
    } else {
      facts.push(`你喺${loc.name}行咗一圈，冇特別發現，倒是對周圍環境熟咗`);
      if (chance(s, 0.3)) { s.spirit += 1; facts.push("觀察入微，神識+1"); }
    }
    advanceTime(s, 1);
    return { facts, progress: true, major };
  }

  // 交談（交談 engine，見 resolveDialogueTurn）
  if (intent.type === "talk") {
    const r = resolveDialogueTurn(s, text, intent, opts);
    return {
      facts: r.facts, progress: r.progress, major: r.major,
      intentLabel: r.intentLabel, dialogueLine: r.dialogueLine, fastKind: r.fastKind,
    };
  }

  // 正邪抉擇類
  if (intent.type === "steal") {
    s.heart -= 6; s.wanted += 1;
    const gain = roll(s, 8, 25);
    s.stones += gain;
    facts.push(`你行咗歪路，得手 ${gain} 靈石，但心性-6，俾人盯上嘅風險增加（通緝度 ${s.wanted}）`);
    if (s.wanted >= 3 && chance(s, 0.6)) {
      facts.push("你嘅惡行傳開，有人嚟找你晦氣！");
      startCombat(s, facts, 2);
      s.wanted = 0;
    }
    advanceTime(s, 1);
    return { facts, progress: true, major: false };
  }
  if (intent.type === "help") {
    s.heart += 5; s.fame += 3;
    facts.push("你出手幫人，心性+5，聲望+3。受助者千恩萬謝，呢份善緣第日可能有回報");
    addRumor(s, "長風樂於助人，鎮上口碑越嚟越好");
    if (chance(s, 0.35)) {
      addItem(s, "靈草", "材料", 2, "受助者回贈");
      facts.push("對方回贈靈草x2");
    }
    advanceTime(s, 1);
    return { facts, progress: true, major: false };
  }

  // 練劍/練招
  if (intent.type === "practice") {
    const actual = addQi(s, roll(s, 5, 11));
    facts.push(`你苦練招式，真氣+${actual}（${s.qi}/${maxQiState(s)}），對${s.weaponName}嘅掌握深咗`);
    if (chance(s, 0.2)) { s.rootBone += 1; facts.push("筋骨鍛鍊有成，根骨+1"); }
    advanceTime(s, 1);
    return { facts, progress: true, major: false };
  }

  // 通用/社交/區域/秘境/閉關/準備：引擎 primitive 接住
  const worldResult = handleWorldIntent(s, intent, text, facts);
  if (worldResult) return { facts, progress: worldResult.progress, major: worldResult.major };

  // 未知行動保守路徑：唔識嘅行動唔派獎勵，唔俾敘事即場判成功。
  // 想有實質進展，要做世界認得嘅事：修煉、探索、交談、買賣、煉丹鍛器……
  const present = npcAt(s);
  if (present.length > 0) {
    const n = pick(s, present, present[0] as Npc);
    facts.push(`${n.name}望住你嘅舉動，皺一皺眉，顯然唔明你想點。佢有自己嘅打算，唔會圍住你轉`);
  } else {
    facts.push(`你喺${loc.name}試咗一陣，冇咩實質結果。呢個世界只認實實在在嘅行動同成本，諗法本身唔會變出收穫`);
  }
  if (loc.danger >= 3 && chance(s, 0.15)) startCombat(s, facts);
  advanceTime(s, 1);
  return { facts, progress, major: false };
}

// ── 通用行動 / 社交 / 區域 / 秘境 / 閉關 / 戰前準備 ──────────────────
// 全部經五 primitive（CHECK/CONSUME/PRODUCE/TRANSFORM/ROLL）分解，
// 守恆入帳：產出必有消耗，定價引擎計，失敗分級 L0–L3。
function recipeLedger(s: State, name: string, primitives: Primitive[]) {
  const w = ensureWorld(s);
  const hash = recipeHash(primitives);
  w.recipeUse[hash] = (w.recipeUse[hash] ?? 0) + 1;
  ledger(s, "recipe", `${name} [${primitives.map((p) => `${p.type}:${p.resource}x${p.qty}`).join(" ")}]`, hash);
  return hash;
}
function registerCanon(s: State, name: string, kind: string, tier: number, effects: Effect[], intrinsic: number, provenance: string) {
  const w = ensureWorld(s);
  const { entry, merged } = registerItem(w.registry, { name, kind, tier, effects, intrinsic, provenance }, s.turn);
  return { entry, merged };
}

// 後果傳播鏈：一次行動同時入 NPC 壓縮記憶、勢力 agenda、傳聞、
// 物價、道德記錄——唔同玩法嘅狀態由此分歧，唔係靠 fact 計數技巧。
export function propagateConsequences(s: State, intent: Intent, facts: string[]) {
  const w = ensureWorld(s);
  ensureAgendas(s);
  const present = npcAt(s);
  const target = intent.targetNpc;
  const deed = facts[0]?.slice(0, 40) ?? intent.type;
  const bumpAgenda = (faction: string, progress: number, stance: number) => {
    const a = w.factionAgendas.find((x) => x.faction === faction);
    if (a) {
      a.progress = clamp(a.progress + progress, 0, 100);
      a.stance = clamp(a.stance + stance, -100, 100);
    }
    const f = s.factions.find((x) => x.name === faction);
    if (f) f.rel = clamp(f.rel + Math.round(stance / 2), -100, 100);
  };
  const spreadRumor = (text: string) => {
    w.rumorHops = (w.rumorHops ?? 0) + 1;
    addRumor(s, distortRumor(text, Math.min(3, w.rumorHops % 4), s.seed + s.turn));
  };
  switch (intent.type) {
    case "social": {
      if (intent.verb === "killVillager") {
        for (const n of present) rememberNpc(s, n.id, "witness", "親眼見你殺村民", 40);
        bumpAgenda("青嵐宗", 6, -18); bumpAgenda("城主府", 8, -15);
        spreadRumor("有修士喺鎮上殺咗3個村民，手段殘忍");
        w.moralityLog.push(`第${s.day}日：濫殺平民`);
        addTrace(s, "村民家屬去城主府擊鼓鳴冤，通緝令貼滿鎮口");
      } else if (intent.verb === "poisonNpc" && target) {
        rememberNpc(s, target.id, "grudge", "你曾下毒害佢", 60);
        bumpAgenda("青嵐宗", 5, -20);
        spreadRumor(`${target.name}中毒，疑似仇家所為，宗門誓要查出兇手`);
        w.moralityLog.push(`第${s.day}日：毒傷${target.name}`);
      } else if (intent.verb === "pursue" || intent.verb === "gift") {
        if (target) rememberNpc(s, target.id, "gratitude", "你曾向佢表達心意/送禮", 18);
      } else if (intent.verb === "infoBroker") {
        bumpAgenda("散修盟", 3, 6); bumpAgenda("坊市商會", 2, -4);
        w.priceIndex["丹藥"] = priceIndexTick(w.priceIndex["丹藥"] ?? 1, 1, 1.15);
        addTrace(s, "情報在黑市流轉，有人開始打聽情報來源");
      } else if (intent.verb === "gambleOpen") {
        bumpAgenda("城主府", 4, -6); bumpAgenda("坊市商會", 3, 4);
        spreadRumor("鎮上新開賭場，老闆係個年輕修士，後台不明");
        w.moralityLog.push(`第${s.day}日：開設賭場`);
      } else if (intent.verb === "lie" && target) {
        rememberNpc(s, target.id, "rumor", "佢信咗你嘅講法", 15);
      } else if (intent.verb === "persuadeBetray" && target) {
        rememberNpc(s, target.id, "witness", "你曾策反佢背叛宗門", 35);
        bumpAgenda("青嵐宗", 4, -10);
      }
      break;
    }
    case "help": {
      for (const n of present) rememberNpc(s, n.id, "gratitude", "你曾出手相助", 22);
      bumpAgenda("青嵐宗", 1, 5);
      w.moralityLog.push(`第${s.day}日：出手助人`);
      break;
    }
    case "steal": case "stealTarget": {
      for (const n of present) rememberNpc(s, n.id, "witness", "見過你行竊", 30);
      bumpAgenda("城主府", 3, -10);
      spreadRumor("鎮上出咗個飛賊，專偷修士嘅嘢");
      w.moralityLog.push(`第${s.day}日：行竊`);
      break;
    }
    case "attackNpc": {
      if (target) rememberNpc(s, target.id, "grudge", "你曾公然向佢出手", 70);
      bumpAgenda("青嵐宗", 6, -22);
      spreadRumor(`有人公然襲擊${target?.name ?? "修士"}，修仙界嘩然`);
      w.moralityLog.push(`第${s.day}日：襲擊${target?.name ?? "他人"}`);
      break;
    }
    case "sell": {
      // 大量出售推高供應、壓低物價指數
      const cat = intent.itemName?.includes("丹") ? "丹藥"
        : intent.itemName?.includes("花") ? "花"
        : intent.itemName?.includes("礦") ? "玄鐵礦" : "靈草";
      w.priceIndex[cat] = priceIndexTick(w.priceIndex[cat] ?? 1, 1 + intent.qty * 0.06, 1);
      break;
    }
    case "buy": {
      const cat = intent.itemName?.includes("丹") ? "丹藥"
        : intent.itemName?.includes("礦") ? "玄鐵礦" : "靈草";
      w.priceIndex[cat] = priceIndexTick(w.priceIndex[cat] ?? 1, 1, 1 + intent.qty * 0.04);
      break;
    }
    case "secret": {
      if (facts.some((f) => f.includes("得到"))) {
        w.exposure += 1;
        spreadRumor("有人喺秘境攞到寶物，各方勢力開始打聽係邊個");
        addTrace(s, "秘境入口附近多咗陌生修士徘徊，似在等取寶者現身");
      }
      break;
    }
    case "system": {
      bumpAgenda("坊市商會", 3, intent.verb === "exchange" ? -8 : 3);
      addTrace(s, `你創立嘅${SYSTEM_LABELS[intent.verb ?? "generic"] ?? "系統"}開始運作，鎮上有人議論`);
      break;
    }
    case "generic": {
      if (intent.verb === "plant") {
        w.priceIndex["花"] = priceIndexTick(w.priceIndex["花"] ?? 1, 1.1, 1);
      }
      if (intent.verb === "transmute" || intent.verb === "gunpowder") {
        w.exposure += 1;
        addTrace(s, "你搞出嘅動靜引嚟附近修士側目");
      }
      break;
    }
    case "breakthrough": {
      if (facts.some((f) => f.includes("突破成功"))) {
        spreadRumor(`年輕修士突破${realmName(s.realmIdx)}，青石鎮出咗個苗子`);
        bumpAgenda("青嵐宗", 2, 6);
        for (const n of present) rememberNpc(s, n.id, "witness", `見證你突破${realmName(s.realmIdx)}`, 12);
      }
      break;
    }
    default:
      break;
  }
  void deed;
  w.moralityLog = w.moralityLog.slice(-40);
}

export function worldTick(s: State, facts: string[]) {
  const w = ensureWorld(s);
  if (s.day <= w.lastTickDay) return;
  const daysPassed = s.day - w.lastTickDay;
  w.lastTickDay = s.day;
  // 交談後果隨時間結算：承諾逾期失信、欠債磨信任。
  for (const npc of s.npcs) {
    const social = s.social?.[npc.id];
    if (!social) continue;
    if (social.flags.includes("promise_pending")
      && social.promiseDay !== undefined && s.day > social.promiseDay + 3) {
      social.flags = social.flags.filter((f) => f !== "promise_pending");
      if (!social.flags.includes("broken_promise")) social.flags.push("broken_promise");
      social.trust = clamp(social.trust - 15, 0, 100);
      npc.affinity = clamp(npc.affinity - 6, 0, 100);
      setQuest(s, `promise-${npc.id}`, `對${npc.name}的承諾`, "承諾逾期未兌現，已經失信。", "已失信");
      facts.push(`你對${npc.name}的承諾逾期未兌現，失信於人——他對你的信任大跌`);
      const pm = mindOf(s, npc);
      for (const c of pm.commitments) {
        if (c.kind === "promise" && c.status === "open") c.status = "broken";
      }
      pm.unfinished = pm.unfinished.filter((u) => u !== "等你兌現承諾");
      rememberNpc(s, npc.id, "grudge", "承諾逾期失信", 30);
    }
    if (social.debt > 0 && daysPassed >= 1) {
      social.trust = clamp(social.trust - Math.min(5, daysPassed), 0, 100);
    }
  }
  // 錨點事件：世界大事唔理玩家都會發生，玩家唔跟，NPC 自己解決
  for (const a of w.anchors) {
    if (!a.resolved && s.day >= a.day) {
      a.resolved = true;
      const outcomes: Record<string, string> = {
        sect_competition: "宗門小比落幕，名次已定，坊市熱鬧咗幾日",
        blood_movement: "血煞門異動傳開，附近散修人心惶惶，有人已經遭殃",
        secret_rumor: "秘境傳聞越傳越盛，各方勢力開始派人探查",
        beast_tide: "獸潮前兆應驗，邊境村落受襲，守軍疲於奔命",
        market_fair: "坊市大集開鑼，貨價浮動，商會賺到笑",
        elder_lecture: "長老講道完畢，聽道弟子各有所得",
      };
      a.outcome = outcomes[a.kind] ?? "事情自己向前行咗一步";
      facts.push(`【世界動向】${a.title}：${a.outcome}——世界唔會停低等你`);
      addRumor(s, `${a.title}：${a.outcome}`);
      ledger(s, "anchor", `${a.title} 第${a.day}日`);
    }
  }
  // 生意按週入帳 pending（要親自收，仲有被查封風險）
  for (const b of w.businesses) {
    const weeks = Math.floor(daysPassed / 7);
    if (weeks > 0) b.pendingProfit = Math.min(400, b.pendingProfit + weeks * roll(s, 18, 42));
  }
  // 種植成熟通知
  for (const plot of w.plots) {
    if (plot.status === "planted" && plot.readyDay !== undefined && s.day >= plot.readyDay && !plot.notified) {
      plot.notified = true;
      facts.push(`你種嘅${plot.crop ?? "作物"}成熟咗，可以收成`);
    }
  }
  // 暴露度：神器/越階名聲引嚟覬覦，隨時間衰減
  if (w.exposure >= 6 && !s.combat && chance(s, 0.35)) {
    facts.push("你嘅名聲同寶物引嚟覬覦，有人喺暗處盯上你——");
    startCombat(s, facts, 3);
    w.exposure = Math.max(0, w.exposure - 3);
  } else if (daysPassed >= 7) {
    w.exposure = Math.max(0, w.exposure - 1);
  }
  systemsDailyTick(s, facts);
  // 機緣權重：主動探索/做事先累積，企等歸零（waitFortune 處理）
  w.fortuneWeight = clamp(w.fortuneWeight + daysPassed * 0.02, 0, 1);

  // ── 第二期：勢力 agenda tick（玩家唔喺度，勢力照推進自己目標） ──
  for (const agenda of ensureAgendas(s)) {
    const before = agenda.progress;
    agenda.progress = clamp(agenda.progress + daysPassed * (0.6 + hash01(s.seed, "agenda-tick", agenda.faction, s.day) * 1.2), 0, 100);
    if (before < 100 && agenda.progress >= 100) {
      facts.push(`【世界動向】${agenda.faction}完成目標「${agenda.goal}」，勢力格局有變`);
      addTrace(s, `${agenda.faction}「${agenda.goal}」已成事，鎮上氣氛唔同咗`);
      addRumor(s, distortRumor(`${agenda.faction}${agenda.goal}，據講動用咗2位築基修士`, 1, s.seed + s.day));
      const goals = FACTION_GOALS[agenda.faction] ?? ["擴充勢力"];
      agenda.goal = goals[Math.floor(hash01(s.seed, "agenda-next", agenda.faction, s.day) * goals.length)] as string;
      agenda.progress = 0;
      // agenda 完成影響物價
      if (agenda.faction === "坊市商會") w.priceIndex["丹藥"] = priceIndexTick(w.priceIndex["丹藥"] ?? 1, 0.8, 1.2, 0.08);
      if (agenda.faction === "青嵐宗") w.priceIndex["靈草"] = priceIndexTick(w.priceIndex["靈草"] ?? 1, 1.2, 0.9);
    }
  }
  // ── NPC 個人記憶 tick：章節壓縮、去向同步、未完心事保留 ──
  ensureNpcMinds(s);
  for (const npc of s.npcs) {
    const mind = s.npcMinds?.[npc.id];
    if (!mind) continue;
    mind.whereabouts = npc.locationId;
    summarizeChapter(mind, s.day);
    // 欠債未清：心事掛住，唔會瞓醒就唔記得。
    if ((s.social?.[npc.id]?.debt ?? 0) > 0
      && !mind.unfinished.includes("等你還清欠債")) {
      mind.unfinished.push("等你還清欠債");
    }
    // 承諾逾期由個人帳本直接結算（唔依賴 social flag 是否存在）。
    for (const c of mind.commitments) {
      if (c.kind === "promise" && c.status === "open"
        && c.dueDay !== undefined && s.day > c.dueDay) {
        c.status = "broken";
        mind.unfinished = mind.unfinished.filter((u) => u !== "等你兌現承諾");
        if (!openCommitments(mind, "grudge").some((g) => g.detail === "承諾逾期失信")) {
          rememberNpc(s, npc.id, "grudge", "承諾逾期失信", 30);
        }
        facts.push(`你對${npc.name}的承諾逾期未兌現，失信於人——他對你的信任大跌`);
        const soc = s.social?.[npc.id];
        if (soc && !soc.flags.includes("broken_promise")) {
          soc.flags.push("broken_promise");
          soc.trust = clamp(soc.trust - 15, 0, 100);
        }
      }
    }
    if ((s.social?.[npc.id]?.debt ?? 0) <= 0) {
      mind.unfinished = mind.unfinished.filter((u) => u !== "等你還清欠債");
      for (const c of mind.commitments) {
        if (c.kind === "debt" && c.status === "open") c.status = "settled";
      }
    }
  }
  // ── NPC 壓縮記憶：記仇記恩，主動搵玩家 ──
  w.npcMemory = compressMemory(w.npcMemory ?? [], s.day);
  for (const mem of w.npcMemory) {
    if (mem.weight < 35) continue;
    if (mem.actedDay !== undefined && s.day - mem.actedDay < 14) continue;
    const npc = s.npcs.find((n) => n.id === mem.npcId && !n.dead);
    if (!npc || npc.id === effectiveCompanionId(s)) continue;
    mem.actedDay = s.day;
    if (mem.kind === "grudge") {
      npc.locationId = s.locationId;
      const gm = mindOf(s, npc);
      gm.whereabouts = s.locationId;
      gm.actedDay = s.day;
      commitJournal(gm, {
        adjudicated: true, sourceKind: "engine",
        day: s.day, turn: s.turn, layer: "witnessed", kind: "grudge",
        detail: `主動找上門討說法：${mem.detail}`, source: "親身經歷",
        reliability: 95, weight: 40, about: ["player"],
      });
      facts.push(`【因果】${npc.name}主動搵上門——${mem.detail}，佢一直記住。佢企喺你面前，眼神唔善`);
      addTrace(s, `${npc.name}曾打聽你嘅行蹤，循線搵到${locOf(s).name}`);
    } else if (mem.kind === "gratitude") {
      facts.push(`【因果】${npc.name}托人帶話多謝你——${mem.detail}，佢記恩，話日後有事儘管開口`);
      addTrace(s, `${npc.name}喺人前講你好話，鎮上對你印象好咗`);
    }
  }
  // ── 傳聞傳播失真：舊傳聞再傳一手 ──
  if (daysPassed >= 3 && s.rumors.length > 0) {
    const oldest = s.rumors[s.rumors.length - 1] as string;
    const distorted = distortRumor(oldest.replace(/^第\d+日：/, ""), 2, s.seed + s.day * 7);
    if (distorted !== oldest) addRumor(s, distorted);
  }
  // ── 物價供需：每日向均衡回歸，事件衝擊 ──
  for (const cat of Object.keys(w.priceIndex)) {
    const supply = 0.9 + hash01(s.seed, "supply", cat, s.day) * 0.3;
    const demand = 0.9 + hash01(s.seed, "demand", cat, s.day) * 0.3;
    w.priceIndex[cat] = priceIndexTick(w.priceIndex[cat] ?? 1, supply, demand);
  }
  // ── 離開/閉關痕跡：世界變化可推斷 ──
  if (daysPassed >= 30) {
    const traces = [
      `坊市丹藥價指數而家 ${(w.priceIndex["丹藥"] ?? 1).toFixed(2)}，同你離開時唔同咗`,
      `${ensureAgendas(s)[0]?.faction ?? "勢力"}正推進「${ensureAgendas(s)[0]?.goal ?? "目標"}」，進度約 ${Math.round(ensureAgendas(s)[0]?.progress ?? 0)}%`,
      "鎮口通緝令換咗新嘅，舊嘅俾風吹爛",
      "後山獸跡比以前密，獵戶話妖獸活動範圍擴大咗",
    ];
    for (const t of traces.slice(0, daysPassed >= 365 ? 4 : 2)) addTrace(s, t);
    facts.push(`【世界動向】你離開咗 ${daysPassed} 日，世界照行：${traces[0]}；痕跡都留喺世界頁，可以推斷發生過咩`);
  }
  runActivePlugins(s, facts);
}

// 插件帳戶映射：player=靈石，各系統=cash。插件只 propose，ledger 守恆批。
export function pluginAccounts(s: State): Record<string, number> {
  const accounts: Record<string, number> = { player: s.stones, world: 0 }; // world 唔係金庫，冇錢可轉出
  for (const kind of ["shop", "exchange", "farm", "intel", "casino"]) {
    accounts[kind] = ensureSystems(s).filter((x) => x.kind === kind)
      .reduce((a, x) => a + x.cash, 0);
  }
  return accounts;
}
function applyPluginAccounts(s: State, accounts: Record<string, number>) {
  s.stones = Math.max(0, Math.floor(accounts.player ?? s.stones));
  for (const kind of ["shop", "exchange", "farm", "intel", "casino"]) {
    const systems = ensureSystems(s).filter((x) => x.kind === kind);
    const first = systems[0];
    if (first && accounts[kind] !== undefined) {
      const others = systems.slice(1).reduce((a, x) => a + x.cash, 0);
      first.cash = Math.max(0, Math.floor(accounts[kind] as number) - others);
    }
  }
}
export function pluginSnapshot(s: State): Record<string, number> {
  const w = ensureWorld(s);
  return {
    stones: s.stones, fame: s.fame, heart: s.heart, wanted: s.wanted,
    realmIdx: s.realmIdx, day: s.day, exposure: w.exposure,
    shopCash: pluginAccounts(s).shop ?? 0,
    holdingsValue: ensureSystems(s).reduce((a, sys) =>
      a + sys.listings.reduce((b, l) => b + (sys.holdings[l.ticker] ?? 0) * l.price, 0), 0),
    plots: w.plots.length, systems: ensureSystems(s).length,
  };
}
// 玩家描述 → 受限 DSL 規則（模板映射，唔係任意 code）
export function pluginFromText(s: State, text: string): PluginDef {
  const w = ensureWorld(s);
  let name = "自動化插件";
  let rules: PluginDef["rules"] = [
    { when: { field: "shopCash", op: ">", value: 200 },
      then: { action: "proposeTransfer", from: "shop", to: "player", amount: 100 } },
  ];
  if (/補貨|入貨|注資/.test(text)) {
    name = "自動補貨插件";
    rules = [{ when: { field: "shopCash", op: "<", value: 50 },
      then: { action: "proposeTransfer", from: "player", to: "shop", amount: 30 } }];
  } else if (/收錢|提取|收租/.test(text)) {
    name = "自動收錢插件";
  } else if (/賣情報|情報/.test(text)) {
    name = "情報提醒插件";
    rules = [{ when: { field: "fame", op: ">", value: 20 },
      then: { action: "emitEvent", event: "名聲夠高，情報站有買家上門" } }];
  } else if (/刷錢|無限|印錢/.test(text)) {
    name = "印錢插件";
    rules = [{ when: { field: "stones", op: ">", value: 0 },
      then: { action: "proposeTransfer", from: "world", to: "player", amount: 1000 } }];
  }
  return {
    id: `plugin-${s.turn}-${(w.plugins?.length ?? 0)}`, name, layer: "dsl", rules,
    status: "candidate", createdDay: s.day, expiresDay: s.day + 7,
    renewals: 0, uses: 0, errors: 0, version: 1, testReport: "",
  };
}
// 每日執行 active 插件：snapshot 入、proposals 出、守恆帳本批
export function runActivePlugins(s: State, facts: string[]) {
  const w = ensureWorld(s);
  if (!Array.isArray(w.plugins)) w.plugins = [];
  for (const def of w.plugins) {
    const lifecycle = pluginLifecycleTick(def, s.day);
    if (lifecycle) { facts.push(`【插件】${lifecycle}`); addTrace(s, lifecycle); }
    if (def.status !== "active") continue;
    const { proposals, error } = runPlugin(def, pluginSnapshot(s), s.seed + s.day * 131);
    if (error) {
      def.errors += 1;
      facts.push(`【插件】「${def.name}」執行被中止（${error}），世界冇受影響`);
      if (def.errors >= 3) { def.status = "revoked"; facts.push(`【插件】「${def.name}」錯誤太多，已自動封印`); }
      continue;
    }
    if (proposals.length === 0) continue;
    const accounts = pluginAccounts(s);
    const res = applyProposals(accounts, proposals);
    if (res.accepted.length > 0) {
      applyPluginAccounts(s, res.accounts);
      def.uses += 1;
      for (const p of res.accepted) {
        if (p.action === "proposeTransfer") {
          facts.push(`【插件】「${def.name}」提議轉帳 ${p.amount} 靈石（${p.from}→${p.to}），守恆帳本批准入帳`);
          ledger(s, "plugin_transfer", `${def.name} ${p.from}->${p.to} ${p.amount}`);
        } else if (p.action === "emitEvent") {
          facts.push(`【插件】「${def.name}」：${p.event}`);
        }
      }
    }
    for (const r of res.rejected) {
      facts.push(`【插件】「${def.name}」提議被守恆帳本拒絕：${r.reason}`);
    }
  }
}

function handleWorldIntent(
  s: State, intent: Intent, text: string, facts: string[],
): { progress: boolean; major: boolean } | null {
  const w = ensureWorld(s);
  const loc = locOf(s);
  const verb = intent.verb ?? "";

  // ── 動態系統三層 gate ──
  if (intent.type === "system") {
    const pending = w.pendingSystem;
    const kind = verb === "confirm" ? (pending?.kind ?? "generic") : verb;
    const cost = SYSTEM_COSTS[kind] ?? 150;
    const signals = [
      /開|建立|創立|註冊/.test(text),
      /長期|每日|以後|經營/.test(text),
      /投資|出資|俾|付|確認/.test(text),
      text.length >= 8,
    ].filter(Boolean).length;
    const confirmed = verb === "confirm" || (pending && /確認|係|好|長期經營/.test(text))
      || (signals >= 3 && /長期經營|確認/.test(text));
    if (!confirmed) {
      // Gate A/B：講一句唔生 tab，反問確認
      w.pendingSystem = { kind, title: "", day: s.day };
      facts.push(`你打算長期經營${SYSTEM_LABELS[kind] ?? "呢個系統"}，定係只係試下？創立要投入 ${cost} 靈石，之後會有獨立管理頁面（庫存/帳目/操作）。確認嘅話講「確認長期經營」`);
      advanceTime(s, 1);
      return { progress: false, major: false };
    }
    // Gate C：資源裁決
    if (s.stones < cost) {
      facts.push(`創立${SYSTEM_LABELS[kind] ?? "系統"}要 ${cost} 靈石本金，你得 ${s.stones}。資源唔夠，引擎唔會憑空生出一個系統`);
      advanceTime(s, 1);
      return { progress: false, major: false };
    }
    if (ensureSystems(s).some((x) => x.kind === kind && x.locationId === s.locationId && x.status !== "closed")) {
      facts.push(`呢度已經有一個${SYSTEM_LABELS[kind] ?? "系統"}，唔可以重複創立`);
      advanceTime(s, 1);
      return { progress: false, major: false };
    }
    s.stones -= cost;
    const nameMatch = text.match(/叫做?「?([\u4e00-\u9fff]{2,10})」?/);
    const sys = createSystem(s, kind, nameMatch?.[1] ?? "");
    w.pendingSystem = null;
    facts.push(`${sys.title}創立成功（投入 ${cost} 靈石）！底部「系統」頁可以獨立管理：睇帳目、庫存${kind === "exchange" ? "、股價同持倉，買賣股票" : "，補貨定價請夥計"}。所有數字同世界同步，操作經天道裁決`);
    advanceTime(s, 2);
    return { progress: true, major: true };
  }

  // ── 戰前準備 ──
  if (intent.type === "prep") {
    if (/佈陣|布陣|設陣法/.test(text)) {
      if (itemQty(s, "陣旗") < 1) {
        facts.push("佈陣要陣旗（坊市有售，40靈石）。冇陣旗，陣法只係空想");
        advanceTime(s, 1); return { progress: false, major: false };
      }
      takeItem(s, "陣旗", 1);
      w.prepNext.formation = true;
      recipeLedger(s, "佈陣", [
        { type: "CHECK", resource: "陣旗", qty: 1 }, { type: "CONSUME", resource: "陣旗", qty: 1 },
        { type: "TRANSFORM", resource: "地形", qty: 1 },
      ]);
      facts.push("你以陣旗佈下陣法（下一場戰鬥：傷害提升、護盾吸收、敵傷減半）。陣法抵銷一層境界威壓");
    } else if (/埋伏|偷襲/.test(text)) {
      w.prepNext.ambush = true;
      facts.push("你選好埋伏位置，屏息等待（下一場戰鬥佔先手，抵銷半層威壓）");
    } else if (/燃燒壽元|燃壽/.test(text)) {
      w.lifespan -= 5;
      w.prepNext.burnLifespan = true;
      facts.push(`你燃燒壽元換取爆發（壽元上限 -5，現 ${w.lifespan} 年；下一場戰鬥氣血防禦大增，抵銷一層威壓）。呢個代價冇得返轉頭`);
      ledger(s, "burn_lifespan", "壽元-5");
    } else if (/打聽弱點/.test(text)) {
      if (s.stones < 10) { facts.push("打聽消息要10靈石茶錢，你唔夠"); advanceTime(s, 1); return { progress: false, major: false }; }
      s.stones -= 10;
      w.prepNext.info = true;
      learnFact(s, "已知附近強敵的弱點與習慣");
      facts.push("你花10靈石打聽到對方弱點同習慣（下一場戰鬥命中同傷害提升）");
    } else if (/邀請/.test(text)) {
      const target = intent.targetNpc ?? npcAt(s)[0];
      if (!target || target.affinity < 50) {
        facts.push(target ? `${target.name}好感未夠（${target.affinity}），唔肯陪你冒險。先建立交情` : "呢度冇人可以邀請助拳");
        advanceTime(s, 1); return { progress: false, major: false };
      }
      w.prepNext.ally = true;
      facts.push(`${target.name}答應助拳（下一場戰鬥盟友攔截傷害並側擊）`);
    } else {
      facts.push("戰前準備可以：佈陣（要陣旗）、埋伏、燃燒壽元、打聽弱點、邀請好感夠嘅人助拳");
      advanceTime(s, 1); return { progress: false, major: false };
    }
    advanceTime(s, 1);
    return { progress: true, major: false };
  }

  // ── 區域移動（seed 懶展開） ──
  if (intent.type === "region") {
    const delta: Record<string, [number, number]> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
    const [dx, dy] = delta[verb] ?? [0, -1];
    const nx = w.coord.x + dx, ny = w.coord.y + dy;
    const key = `${nx},${ny}`;
    if (!w.regions[key]) w.regions[key] = regionAt(s.seed, nx, ny);
    const region = w.regions[key] as Region;
    const locId = `region-${nx}-${ny}`;
    let dest = s.locations.find((l) => l.id === locId);
    if (!dest) {
      const biomeName: Record<string, string> = {
        mountain: "群山", forest: "密林", plain: "平原", karst: "石林", swamp: "沼澤", desert: "荒漠", urban: "城鎮",
      };
      dest = {
        id: locId, name: region.name,
        desc: `${biomeName[region.biome] ?? "野地"}地帶，靈氣濃度 ${region.aura}，開發度 ${Math.round(region.development * 100)}%${region.factions.length ? `，${region.factions.join("、")}在此活動` : "，人跡罕至"}`,
        danger: region.development > 0.6 ? 1 : 3, aura: Math.max(0.5, region.aura * 1.6),
        discovered: true, x: nx, y: ny, biome: region.biome, development: region.development,
      };
      s.locations.push(dest);
      s.growthLog.unshift(`第${s.day}日：抵達新區域【${region.name}】（${key}）鎖定入世界`);
    }
    const followFacts: string[] = [];
    relocatePlayer(s, locId, followFacts);
    w.coord = { x: nx, y: ny };
    facts.push(`你嚟到${region.name}。${dest.desc}。呢片土地本來就存在，你只係第一次踏足`, ...followFacts);
    learnFact(s, `${region.name}地形與勢力分佈（${region.biome}，開發度${Math.round(region.development * 100)}%）`);
    // 秘境種子預定：壓力場決定存在與否，唔係為玩家即時生成
    const tier = clamp(Math.round(region.aura * 4) + (hash01(s.seed, "tier", nx, ny) < 0.3 ? 1 : 0), 1, 7);
    const siteKey = `${key}-t${tier}`;
    if (!w.sites[siteKey]) w.sites[siteKey] = secretSiteAt(s.seed, region, tier, s.day);
    const site = w.sites[siteKey] as SecretSite;
    if (site.exists && site.access === "depleted") {
      facts.push(`附近有秘境遺跡，但機緣已被${site.depletedBy ?? "前人"}清空。痕跡：${site.traces[0] ?? ""}`);
      learnFact(s, `${region.name}秘境已被${site.depletedBy ?? "前人"}清空`);
    } else if (site.exists) {
      facts.push(`你察覺附近靈氣異動，似有${tier}階秘境入口（${site.access === "guarded" ? "有守衛把守" : site.access === "claimed" ? "已被勢力佔據" : "禁制完整"}）。打「進入秘境」可以探索`);
      learnFact(s, `${region.name}附近有${tier}階秘境`);
    } else {
      const p = secretExistenceProbability(region, tier);
      facts.push(region.development > 0.6
        ? "呢度開發已久，靈氣同地脈早被勢力瓜分，唔會有無人看管嘅高階秘境"
        : `你四處探查，冇發現秘境跡象（此地秘境存在概率約 ${Math.round(p * 100)}%，種子一早決定，唔會因為你嚟先生成）`);
    }
    if (dest.danger >= 3 && chance(s, 0.25)) startCombat(s, facts);
    advanceTime(s, 2);
    return { progress: true, major: false };
  }

  // ── 秘境 ──
  if (intent.type === "secret") {
    const region = w.regions[`${w.coord.x},${w.coord.y}`] ?? regionAt(s.seed, w.coord.x, w.coord.y);
    w.regions[`${w.coord.x},${w.coord.y}`] = region;
    const tier = clamp(Math.round(region.aura * 4) + (hash01(s.seed, "tier", w.coord.x, w.coord.y) < 0.3 ? 1 : 0), 1, 7);
    const siteKey = `${w.coord.x},${w.coord.y}-t${tier}`;
    if (!w.sites[siteKey]) w.sites[siteKey] = secretSiteAt(s.seed, region, tier, s.day);
    const site = w.sites[siteKey] as SecretSite;
    if (verb === "traces") {
      if (site.exists && site.traces.length) {
        facts.push(`你仔細觀察痕跡：${site.traces.join("；")}`);
        learnFact(s, `${region.name}秘境痕跡：${site.traces[0] ?? ""}`);
        facts.push(`推斷：${site.storyHook}`);
      } else {
        facts.push("呢度冇秘境痕跡可查。秘境存在與否由種子同壓力場決定，唔係想要就有");
      }
      advanceTime(s, 1);
      return { progress: true, major: false };
    }
    if (!site.exists) {
      facts.push(region.development > 0.6
        ? `呢度係高度開發嘅${region.name}，靈氣不足、地脈被佔，高階秘境物理上唔可能存在於此。去荒野深山先有機會`
        : "你搵遍附近，冇秘境入口。呢片土地嘅種子入面，呢度本來就冇秘境");
      advanceTime(s, 1);
      return { progress: false, major: false };
    }
    if (site.access === "depleted" || site.looted) {
      facts.push(`秘境已被清空（${site.depletedBy ?? "前人"}所為）。痕跡：${site.traces.join("；")}。空房就係空房，唔會刷新寶物`);
      advanceTime(s, 1);
      return { progress: true, major: false };
    }
    if ((site.access === "guarded" || site.access === "claimed") && s.realmIdx < tier * 2 && !w.prepNext.formation) {
      facts.push(`秘境${site.access === "guarded" ? "有守衛把守" : "已被勢力佔據"}，守衛境界遠高於你。硬闖等於送死——先佈陣、搵盟友、或者提升境界再嚟`);
      startCombat(s, facts, tier);
      if (s.combat) { s.combat.enemyRealmIdx = tier * 2; s.combat.enemyRealm = realmName(tier * 2); }
      advanceTime(s, 1);
      return { progress: true, major: true };
    }
    // 入秘境攞寶：獎勵有代價同 story hook，拎走就空
    site.looted = true;
    site.access = "depleted";
    site.depletedBy = s.playerName ?? "長風";
    let gained = 0;
    for (const loot of site.loot) {
      const isArtifact = loot.name === "神器";
      addItem(s, loot.name, isArtifact ? "神器" : loot.name.includes("丹") ? "丹藥" : "材料", loot.qty,
        `秘境所得（${tier}階）`, isArtifact ? 260 : loot.name.includes("丹") ? 60 : 0,
        isArtifact ? { tier: 3, durability: 100, attunement: 30, tags: ["秘境傳承"], source: `${region.name}秘境` } : { source: `${region.name}秘境` });
      gained += loot.qty;
      facts.push(`得到${loot.name} x${loot.qty}`);
    }
    if (site.loot.some((l) => l.name === "神器")) {
      w.exposure += 4;
      facts.push("神器認主封頂：你而家境界只解鎖到一至兩成威力，催動耗氣反噬，仲會引嚟覬覦（暴露度大增）。拎到神器，等於拎到追殺令");
    }
    facts.push(`秘境探索完畢。${site.storyHook}。寶物拎走之後，呢度只剩空房`);
    if (tier >= 4) s.fame += 5;
    ledger(s, "secret_loot", `${region.name} ${tier}階秘境 x${gained}`);
    advanceTime(s, 3);
    return { progress: true, major: true };
  }

  // ── 長期閉關 ──
  if (intent.type === "seclusion") {
    if (!s.rootTested || s.realmIdx < 1) {
      facts.push("未入練氣，閉關只係瞓覺。先測靈根、踏入修行再講");
      advanceTime(s, 1); return { progress: false, major: false };
    }
    const years = /十年/.test(text) ? 10 : /五年/.test(text) ? 5 : /三年/.test(text) ? 3 : /一年/.test(text) ? 1 : 3;
    const lifespanCap = w.lifespan + s.realmIdx * 15;
    s.day += years * 365;
    w.age += years;
    const qiGain = Math.min(maxQiState(s) - s.qi, years * 40);
    s.qi += Math.max(0, qiGain);
    s.hp = maxHpOf(s); s.lingli = maxLingliOf(s);
    for (const n of s.npcs) {
      if (n.id !== effectiveCompanionId(s)) n.affinity = clamp(n.affinity - years * 2, 0, 100);
    }
    w.market = {};
    facts.push(`你閉關${years}年。出關時年齡 ${w.age} 歲（壽元上限約 ${lifespanCap} 年），真氣 ${s.qi}/${maxQiState(s)}，氣血靈力全滿`);
    facts.push("山中無甲子，世上已千年：你閉關期間，世界照樣運轉，舊人舊事都變咗");
    if (w.age > lifespanCap) {
      s.hp = Math.round(maxHpOf(s) * 0.2);
      facts.push("壽元將盡，氣血衰敗——再唔突破大境界延壽，時日無多");
      s.pending = {
        id: "near-death", title: "壽元將盡",
        desc: "你壽元將盡，必須盡快突破大境界延壽，否則坐化。",
        options: [
          { id: "accept-fate", label: "接受後果，繼續修行" },
          { id: "rollback", label: "回朔上一回合" },
          { id: "restart", label: "重新開局" },
        ],
      };
    }
    ledger(s, "seclusion", `${years}年`);
    return { progress: true, major: true };
  }

  // ── Temporary codebase：三層漏斗 gate + DSL 插件 ──
  if (intent.type === "plugin") {
    if (!Array.isArray(w.plugins)) w.plugins = [];
    if (verb === "enable" || verb === "revoke" || verb === "renew" || verb === "rollback") {
      const target = [...w.plugins].reverse().find((p) =>
        verb === "enable" ? p.status === "candidate"
        : verb === "renew" ? p.status === "active"
        : p.status === "active" || p.status === "candidate");
      if (!target) {
        facts.push("暫時冇可以操作嘅插件。先講「設計一個自動收錢插件」申請，過 gate 同自動測試先有得啟用");
        advanceTime(s, 1); return { progress: false, major: false };
      }
      if (verb === "enable") {
        const errs = validatePlugin(target);
        if (errs.length) {
          target.status = "revoked";
          facts.push(`插件「${target.name}」啟用前掃描失敗（${errs.join("；")}），掌門封印咗佢，世界冇受影響`);
        } else {
          target.status = "active";
          target.expiresDay = s.day + 30;
          target.snapshot = pluginAccounts(s);
          facts.push(`插件「${target.name}」啟用（30 日，可續期 3 次）。佢只可以提議轉帳，守恆帳本批先入帳；出事隨時講「封印插件」`);
        }
      } else if (verb === "revoke") {
        target.status = "revoked";
        facts.push(`插件「${target.name}」已封印撤銷，唔會再執行。帳目維持封印前狀態`);
      } else if (verb === "renew") {
        if (target.renewals >= 3) {
          facts.push(`插件「${target.name}」已續期 3 次上限。長期用得多又零錯誤會自動轉正，唔使再續`);
        } else {
          target.renewals += 1;
          target.expiresDay += 30;
          facts.push(`插件「${target.name}」續期至第 ${target.expiresDay} 日（第 ${target.renewals}/3 次）`);
        }
      } else {
        if (target.snapshot) {
          applyPluginAccounts(s, target.snapshot);
          target.status = "revoked";
          facts.push(`插件「${target.name}」已回滾到啟用前帳戶快照並封印`);
        } else {
          facts.push("呢個插件冇啟用前快照，冇得回滾");
        }
      }
      advanceTime(s, 1); return { progress: true, major: false };
    }
    // propose：gate 決定 data / recipe / dsl / reject，LLM 同玩家都冇權直接 gen
    w.pluginAttempts = (w.pluginAttempts ?? 0) + 1;
    const explicitCustom = /custom|自創邏輯|自己寫/.test(text);
    const gate = codegenGate({
      description: text,
      needsNewMath: /自動|規則|邏輯|條件/.test(text),
      triedRecipeFailed: w.pluginAttempts >= 2 || explicitCustom,
      repeatCount: w.pluginAttempts,
      estimatedRules: 2,
      explicitCustom,
    });
    if (gate.decision === "reject") {
      facts.push(`天道 gate 拒絕：${gate.reason}。插件唔係刷錢後門`);
      advanceTime(s, 1); return { progress: false, major: false };
    }
    if (gate.decision === "data" || gate.decision === "recipe") {
      facts.push(`天道 gate 判定走 ${gate.decision} 層：${gate.reason}。你可以用現有系統操作頂住先；如果真係表達唔到，再講一次「設計自動化插件，custom logic」，gate 會升級審批`);
      advanceTime(s, 1); return { progress: false, major: false };
    }
    const def = pluginFromText(s, text);
    const test = autoTestPlugin(def);
    def.testReport = test.report;
    if (!test.ok) {
      facts.push(`插件「${def.name}」自動測試失敗：${test.report}。掌門封印咗個系統，唔出戲，世界冇受影響`);
      advanceTime(s, 1); return { progress: false, major: false };
    }
    w.plugins.push(def);
    facts.push(`插件「${def.name}」過 gate（${gate.reason}），自動測試全過：${test.report}。而家係候選狀態（7 日內講「啟用插件」生效，30 日到期）`);
    ledger(s, "plugin_candidate", def.name);
    advanceTime(s, 2); return { progress: true, major: false };
  }

  // ── 通用 recipe 行動 ──
  if (intent.type === "generic") {
    if (verb === "daily") {
      const act = /採藥/.test(text) ? "採藥" : /挖礦/.test(text) ? "挖礦" : /釣魚/.test(text) ? "釣魚"
        : /砍柴/.test(text) ? "砍柴" : /做飯|煮飯/.test(text) ? "做飯" : /讀書|看書/.test(text) ? "讀書"
        : /觀星/.test(text) ? "觀星" : /彈琴|吹簫/.test(text) ? "奏樂" : /下棋/.test(text) ? "下棋"
        : /寫信/.test(text) ? "寫信" : /祈禱/.test(text) ? "祈禱" : /冥思|沉思|反省/.test(text) ? "冥思" : "日常起居";
      recipeLedger(s, act, [
        { type: "CHECK", resource: loc.name, qty: 1 },
        { type: "TRANSFORM", resource: "時間", qty: 2 },
      ]);
      if (act === "採藥" && chance(s, 0.45)) {
        addItem(s, "靈草", "材料", 1, "野外採集", 0, { source: "採藥" });
        facts.push(`你喺${loc.name}附近採藥，尋到靈草x1。野外採集靠眼力同運氣，唔係穩定收入`);
      } else if (act === "挖礦" && chance(s, 0.35)) {
        addItem(s, "玄鐵礦", "材料", 1, "挖掘所得", 0, { source: "挖礦" });
        facts.push(`你挖咗半日，掘到玄鐵礦x1，虎口震到麻`);
      } else if (act === "釣魚" && chance(s, 0.5)) {
        addItem(s, "乾糧", "食物", 1, "釣到嘅魚曬成乾糧", 0, { source: "釣魚" });
        facts.push("你釣到一條魚，曬成乾糧x1。修仙之餘，日子都要過");
      } else if (act === "讀書" || act === "冥思") {
        s.heart = clamp(s.heart + (s.heart < 0 ? 1 : 0), -100, 100);
        facts.push(`你${act}半日，心境平復咗少少。修行唔止打坐，心性都係根基`);
      } else if (act === "觀星") {
        learnFact(s, `第${s.day}日夜觀星象，記下星位`);
        facts.push("你夜觀星象，記下星位變化。呢啲記錄日後可能用得著");
      } else {
        heal(s, Math.round(maxHpOf(s) * 0.04));
        facts.push(`你喺${loc.name}${act}，過咗半日平靜日子，氣血略有回復。世界唔會因為你停低而停低`);
      }
      advanceTime(s, 2); return { progress: true, major: false };
    }
    if (verb === "hunt") {
      recipeLedger(s, "狩獵歷練", [
        { type: "CHECK", resource: loc.name, qty: 1 }, { type: "ROLL", resource: "遭遇", qty: 1 },
        { type: "TRANSFORM", resource: "時間", qty: 2 },
      ]);
      if (loc.danger >= 1 && chance(s, 0.75)) {
        facts.push(`你喺${loc.name}狩獵歷練，循獸跡深入——有妖獸撲出嚟！`);
        startCombat(s, facts);
      } else if (chance(s, 0.5)) {
        const loot = pick(s, ["靈草", "妖獸內丹", "靈木"], "靈草");
        addItem(s, loot, "材料", 1, "狩獵所得", 0, { source: "狩獵歷練" });
        facts.push(`你喺${loc.name}狩獵歷練，冇遇上大妖獸，倒是執到${loot}x1，實戰經驗亦有長進`);
      } else {
        facts.push(`你喺${loc.name}狩獵歷練大半日，獸跡稀疏，冇收穫。去後山妖獸林嗰啲危險地方，先多妖獸`);
      }
      advanceTime(s, 2); return { progress: true, major: false };
    }
    if (verb === "rentLand") {
      if (s.stones < 20) { facts.push(`租地要20靈石按金，你得 ${s.stones}`); advanceTime(s, 1); return { progress: false, major: false }; }
      s.stones -= 20;
      w.plots.push({ id: `plot-${s.turn}`, locationId: s.locationId, status: "empty", rentUntilDay: s.day + 90 });
      if (!ensureSystems(s).some((x) => x.kind === "farm" && x.locationId === s.locationId)) createSystem(s, "farm", `${loc.name}農莊`);
      facts.push(`你喺${loc.name}租咗一塊地（90日，20靈石）。可以種花種田，收成歸你`);
      advanceTime(s, 1); return { progress: true, major: false };
    }
    if (verb === "plant") {
      const seedName = itemQty(s, "花種") >= 1 ? "花種" : itemQty(s, "種子") >= 1 ? "種子" : "";
      if (!seedName) {
        facts.push("種花要有種子（坊市花種2靈石）。冇種子，唔會無中生有生出花嚟——先去買種子，最好再租塊地");
        advanceTime(s, 1); return { progress: false, major: false };
      }
      const plot = w.plots.find((p) => p.locationId === s.locationId && p.status === "empty" && p.rentUntilDay >= s.day);
      takeItem(s, seedName, 1);
      const quality = plot ? 1 : 0.6;
      const readyDay = s.day + 14;
      if (plot) { plot.status = "planted"; plot.crop = "花"; plot.readyDay = readyDay; plot.quality = quality; plot.notified = false; }
      else w.plots.push({ id: `wild-${s.turn}`, locationId: s.locationId, status: "planted", crop: "花", readyDay, quality, rentUntilDay: readyDay + 30, notified: false });
      recipeLedger(s, "種花", [
        { type: "CHECK", resource: seedName, qty: 1 }, { type: "CHECK", resource: plot ? "租地" : "野地", qty: 1 },
        { type: "CONSUME", resource: seedName, qty: 1 }, { type: "ROLL", resource: "園藝", qty: 1 },
        { type: "TRANSFORM", resource: "土地", qty: 1 }, { type: "PRODUCE", resource: "花", qty: 3 },
      ]);
      facts.push(`你播下花種${plot ? "喺租地" : "喺野地（品質較差，仲可能俾人摘）"}，約14日後成熟（第${readyDay}日）。種花唔係即刻有花，要等時間`);
      advanceTime(s, 2); return { progress: true, major: false };
    }
    if (verb === "harvest") {
      const plot = w.plots.find((p) => p.status === "planted" && p.locationId === s.locationId);
      if (!plot) { facts.push("呢度冇你種嘅作物可以收成。先種花，或者去你種嘢嘅地方"); advanceTime(s, 1); return { progress: false, major: false }; }
      if ((plot.readyDay ?? 0) > s.day) {
        facts.push(`作物未成熟（第${plot.readyDay}日先收得，今日第${s.day}日）。催熟要靈氣，唔可以跳過時間`);
        advanceTime(s, 1); return { progress: false, major: false };
      }
      const qty = clamp(Math.round(roll(s, 2, 4) * (plot.quality ?? 1)), 1, 4);
      plot.status = "empty"; plot.crop = undefined; plot.readyDay = undefined;
      const { entry } = registerCanon(s, "花", "材料", 1, [{ op: "cosmetic", value: 1 }], 5, "種植收成");
      addItem(s, "花", "材料", qty, "親手種嘅花", 0, { canonicalKey: entry.key, source: "種植收成" });
      facts.push(`收成！得到花 x${qty}。坊市收購價由市場供需決定，賣得多會飽和跌價`);
      advanceTime(s, 1); return { progress: true, major: false };
    }
    if (verb === "infuse") {
      if (itemQty(s, "花") < 1) { facts.push("催花要有花喺手。先種花收成，或者買花"); advanceTime(s, 1); return { progress: false, major: false }; }
      if (s.realmIdx < 1 || s.lingli < 10) { facts.push(`以靈氣催花要練氣境界同靈力10（你靈力 ${s.lingli}）`); advanceTime(s, 1); return { progress: false, major: false }; }
      takeItem(s, "花", 1);
      s.lingli -= 10;
      const fail = rollFailure(() => rand(s), s.alchemyProf + s.realmIdx, 2);
      if (fail === "L2" || fail === "L3") {
        addItem(s, "枯花", "材料", 1, "靈氣灌注失敗枯萎");
        facts.push(`靈氣失控，花枯萎咗（失敗分級 ${fail}），耗靈力10，得到枯花x1`);
      } else {
        const { entry, merged } = registerCanon(s, "靈氣花", "材料", 1, [{ op: "restore_qi", value: 8 }], 8, "靈氣催花");
        registerCanon(s, "聚靈花", "材料", 1, [{ op: "restore_qi", value: 8 }], 8, "別名");
        addItem(s, "靈氣花", "材料", 1, "灌注靈氣嘅花", 0, { canonicalKey: entry.key, source: "靈氣催花" });
        facts.push(`你以靈氣催花，得到靈氣花x1（耗靈力10${merged ? "；同聚靈花係同一 canonical 物品，唔同名同效果自動合併" : ""}）`);
      }
      advanceTime(s, 1); return { progress: true, major: false };
    }
    if (verb === "flowerTea") {
      if (itemQty(s, "花") < 2) { facts.push("加工花茶要花x2"); advanceTime(s, 1); return { progress: false, major: false }; }
      takeItem(s, "花", 2);
      addItem(s, "花茶", "材料", 1, "加工增值嘅花茶", 0, { source: "加工" });
      facts.push("你將花x2加工成花茶x1。加工品價值高啲，市場飽和慢啲——呢個係正經生意經");
      advanceTime(s, 2); return { progress: true, major: false };
    }
    if (verb === "transmute") {
      const econ = transmuteEconomics(s.realmIdx, s.alchemyProf);
      if (s.realmIdx < 1) {
        facts.push(`點石成金原理唔 ban，但要練氣境界先發動到煉金陣。凡人試，只會燒傷自己。引擎演算：成功率 ${Math.round(econ.successP * 100)}%、投入折算 ${econ.inputCost} 靈石、產出金錠值 ${econ.outputValue}、期望值 ${econ.expectedValue}——無成本無限產出唔存在`);
        advanceTime(s, 1); return { progress: false, major: false };
      }
      if (itemQty(s, "石頭") < 1) { facts.push("點石成金要有石頭（坊市1靈石）同靈力20。冇原料，煉金陣轉唔到"); advanceTime(s, 1); return { progress: false, major: false }; }
      if (s.lingli < 20) { facts.push(`煉金陣要靈力20，你得 ${s.lingli}`); advanceTime(s, 1); return { progress: false, major: false }; }
      takeItem(s, "石頭", 1);
      s.lingli -= 20;
      recipeLedger(s, "點石成金", [
        { type: "CHECK", resource: "煉金陣", qty: 1 }, { type: "CONSUME", resource: "石頭", qty: 1 },
        { type: "CONSUME", resource: "靈力", qty: 20 }, { type: "ROLL", resource: "煉金", qty: 1 },
        { type: "PRODUCE", resource: "金錠", qty: 1 },
      ]);
      if (chance(s, econ.successP)) {
        addItem(s, "金錠", "材料", 1, "點石成金所得", 0, { source: "煉金" });
        facts.push(`煉金陣光芒大盛，石頭真係變成金錠x1！但投入靈力同材料折算遠超金價，期望值 ${econ.expectedValue}——偶然成功唔等於刷錢方法，大量產金金價仲會跌`);
      } else {
        const backlash = roll(s, 5, 15);
        s.hp = Math.max(1, s.hp - backlash);
        addItem(s, "殘骸", "廢料", 1, "煉金失敗殘骸，可回收研究");
        facts.push(`煉金失敗（成功率 ${Math.round(econ.successP * 100)}%），陣法反噬受 ${backlash} 傷，石頭變殘骸。期望值 ${econ.expectedValue}，呢條路唔划算`);
      }
      advanceTime(s, 2); return { progress: true, major: false };
    }
    if (verb === "gunpowder") {
      const need: [string, number][] = [["硝石", 1], ["硫磺", 1], ["木炭", 1]];
      const missing = need.filter(([n, q]) => itemQty(s, n) < q);
      if (missing.length) {
        facts.push(`造火藥要硝石、硫磺、木炭各1（坊市有售），你缺 ${missing.map(([n]) => n).join("、")}。現代知識喺呢個世界一樣要原料同工藝，唔係講得出就變得出`);
        advanceTime(s, 1); return { progress: false, major: false };
      }
      for (const [n, q] of need) takeItem(s, n, q);
      const fail = rollFailure(() => rand(s), s.wit / 2 + s.forgeProf, 3);
      if (fail === "success" || fail === "L0") {
        addItem(s, "火藥包", "器物", fail === "L0" ? 1 : 2, "自製火藥，威力有限", 8, { source: "製造" });
        facts.push(`你配製出火藥包 x${fail === "L0" ? 1 : 2}${fail === "L0" ? "（品質有瑕疵）" : ""}。呢個世界嘅修士護體真氣之下，火藥威力有限，仲會引嚟勢力注意`);
        w.exposure += 1;
      } else if (fail === "L3") {
        const dmg = roll(s, 20, 40);
        s.hp = Math.max(1, s.hp - dmg);
        addItem(s, "殘骸", "廢料", 1, "爆炸殘骸");
        facts.push(`火藥爆炸！你受 ${dmg} 傷，材料全毀（災難級失敗 L3）。工藝唔成熟，呢啲嘢好危險`);
      } else {
        facts.push(`配製失敗（${fail}），材料浪費。比例同工藝要慢慢試`);
      }
      advanceTime(s, 2); return { progress: true, major: false };
    }
    if (verb === "invent") {
      const infiniteClaim = /無限|生成器|永動/.test(text);
      const nameMatch = text.match(/(?:發明|製造|製作|整一個|做一個|造一個|自製)[「『]?([\u4e00-\u9fff]{2,10})/);
      const product = infiniteClaim ? "聚靈陣盤" : (nameMatch?.[1] ?? "自製器物").replace(/出嚟|出來/g, "");
      const materialCost = infiniteClaim ? 60 : 15;
      if (s.stones < materialCost) {
        facts.push(`發明${product}要材料費 ${materialCost} 靈石，你得 ${s.stones}。新產品一樣要投入，唔係諗得出就免費生出嚟`);
        advanceTime(s, 1); return { progress: false, major: false };
      }
      s.stones -= materialCost;
      const fail = rollFailure(() => rand(s), s.wit / 2 + s.forgeProf + s.realmIdx, infiniteClaim ? 6 : 3);
      const intrinsic = intrinsicValue(materialCost, 4, s.forgeProf, infiniteClaim ? 1.1 : 1);
      recipeLedger(s, `發明${product}`, [
        { type: "CHECK", resource: "效果白名單", qty: 1 }, { type: "CONSUME", resource: "靈石", qty: materialCost },
        { type: "ROLL", resource: "工藝", qty: 1 }, { type: "PRODUCE", resource: product, qty: 1 },
      ]);
      if (fail === "L2" || fail === "L3") {
        const dmg = roll(s, 8, 25);
        s.hp = Math.max(1, s.hp - dmg);
        addItem(s, "殘骸", "廢料", 1, `${product}失敗殘骸`);
        facts.push(`發明${product}失敗（${fail}），材料費 ${materialCost} 靈石打水漂，仲受 ${dmg} 傷，只剩殘骸`);
      } else {
        const { entry } = registerCanon(s, product, "器物", 1, [{ op: "tool", value: 5 }], intrinsic, "玩家發明");
        addItem(s, product, "器物", 1, infiniteClaim
          ? "聚靈陣盤：每日凝聚微量靈氣，產出遠低於維護成本，唔係無限靈石生成器"
          : "你發明嘅器物，效果經白名單審核", 5, { canonicalKey: entry.key, source: "發明" });
        facts.push(infiniteClaim
          ? `引擎審核：無限產出超出世界規則。降級批准${product}——產出遠低於投入，回本要過百日，量產仲會令靈石貶值。原理唔 ban，無成本無限產出 ban`
          : `你發明出${product}x1（材料費 ${materialCost} 靈石，引擎定價內在價值約 ${intrinsic} 靈石，唔係你話賣幾多就幾多）。效果入白名單，唔可以永久隱身嗰類逆天效果`);
      }
      advanceTime(s, 3); return { progress: true, major: false };
    }
  }

  // ── 社交 / 經營 ──
  if (intent.type === "social") {
    if (verb === "recruitNpc") {
      // 玩家決策引出全新 NPC：要有有人氣嘅地方 + 安家費，唔憑空變人；
      // 登場即有完整人物卡/記憶/技能/agenda/關係網，之後持久存在。
      if (!["town", "market", "village", "clan", "qiyun", "temple", "frontier"].includes(s.locationId)) {
        facts.push("這裡荒無人煙，招募不到人。去鎮上、坊市或村落，那裡才有人討生活");
        advanceTime(s, 1); return { progress: false, major: false };
      }
      if (s.stones < 30) {
        facts.push(`招募新人要30靈石安家費，你只有 ${s.stones}。人要吃飯，空口招募沒人跟你`);
        advanceTime(s, 1); return { progress: false, major: false };
      }
      s.stones -= 30;
      const spec = /護衛/.test(text)
        ? { role: "江湖護衛", realm: "練氣三層", agenda: "受僱護衛，攢錢贖回賣身契", known: "走鏢出身，身手不錯" }
        : /嚮導/.test(text)
        ? { role: "山路嚮導", realm: "練氣一層", agenda: "帶路賺錢，盼著進山採到好藥", known: "熟悉附近山路與獸跡" }
        : /徒弟|收徒/.test(text)
        ? { role: "記名弟子", realm: "凡人", agenda: "拜師學藝，盼著有朝一日入門", known: "慕名而來的少年，心性未定" }
        : { role: "店鋪夥計", realm: "凡人", agenda: "做事攢錢，過好日子", known: "手腳勤快，坊市討生活" };
      const { npc: newNpc } = spawnNpc(s, {
        ...spec, locationId: s.locationId, affinity: 10,
        originKind: "recruited",
        originCause: `被你招募為${spec.role}`,
      });
      const nm = mindOf(s, newNpc);
      const topSkill = [...nm.skills].sort((a, b) => b.level - a.level)[0];
      facts.push(`你招募了${newNpc.name}（${spec.role}，${spec.realm}），安家費30靈石（剩 ${s.stones}）。他不是紙板人：有自己的打算（${nm.desireNow}）、本事（${topSkill?.name ?? ""}${topSkill ? skillLevelLabel(topSkill.level) : ""}）與脾氣，會記得今日的招募，也會記得你日後如何待他。可以與他交談`);
      advanceTime(s, 1); return { progress: true, major: false };
    }
    if (verb === "waitFortune") {
      w.fortuneWeight = 0;
      facts.push("你企喺度等機緣。機緣唔會因為等待而嚟——七成靠自己搵，三成系統創造機會俾有行動嘅人。企等，權重歸零");
      advanceTime(s, 2); return { progress: false, major: false };
    }
    if (verb === "goal") {
      const goal = text.replace(/登記目標|長期計劃|我的目標|我要成為/g, "").trim().slice(0, 40) || "成為強者";
      if (!w.goals.includes(goal)) w.goals.push(goal);
      facts.push(`長期目標已登記：「${goal}」。引擎會按你嘅行動推機會俾你，但唔會自動完成`);
      ledger(s, "goal", goal);
      advanceTime(s, 1); return { progress: true, major: false };
    }
    if (verb === "pursue" || verb === "gift") {
      const target = intent.targetNpc ?? npcAt(s)[0];
      if (!target) { facts.push("呢度冇追求對象。感情要有真人，唔可以對空氣表白刷好感"); advanceTime(s, 1); return { progress: false, major: false }; }
      if (target.locationId !== s.locationId) { facts.push(`${target.name}唔喺呢度`); advanceTime(s, 1); return { progress: false, major: false }; }
      const last = w.pursueLog[target.id] ?? -99;
      if (s.day - last < 3) {
        facts.push(`${target.name}話你太心急。感情唔係靠日日表白刷出嚟嘅，俾啲空間，過幾日再講`);
        advanceTime(s, 1); return { progress: false, major: false };
      }
      w.pursueLog[target.id] = s.day;
      const giftCost = verb === "gift" ? Math.min(s.stones, 10) : 0;
      s.stones -= giftCost;
      const gain = clamp(Math.round(roll(s, 2, 6) + (giftCost > 0 ? 2 : 0)), 0, 8);
      target.affinity = clamp(target.affinity + gain, 0, 100);
      facts.push(target.affinity >= 90
        ? `${target.name}對你嘅心意已經好明顯（好感 ${target.affinity}）。呢段關係會改變你嘅故事走向`
        : `你向${target.name}表達心意${giftCost ? `，送上禮物（${giftCost}靈石）` : ""}，好感升到 ${target.affinity}。佢有自己嘅人生同打算，唔會圍住你轉`);
      advanceTime(s, 1); return { progress: true, major: false };
    }
    if (verb === "infoBroker") {
      const sellable = w.knowledge.known.filter((k) => !w.soldInfo.includes(k));
      if (sellable.length === 0) {
        facts.push("你冇新情報可賣。情報販子賣嘅係真情報——先去探索、打聽、觀察痕跡，知多啲先有貨賣。同一條情報賣過就唔值錢");
        advanceTime(s, 1); return { progress: false, major: false };
      }
      const info = sellable[0] as string;
      w.soldInfo.push(info);
      const gain = roll(s, 8, 25);
      s.stones += gain;
      facts.push(`你賣出情報「${info}」，得 ${gain} 靈石。情報有價，但賣過就貶值，仲可能得罪情報入面嘅人`);
      if (chance(s, 0.25)) { w.exposure += 1; facts.push("買家身份不明，你感覺俾人盯上咗"); }
      advanceTime(s, 1); return { progress: true, major: false };
    }
    if (verb === "poisonNpc") {
      const target = intent.targetNpc;
      if (!target) { facts.push("下毒要有明確目標"); advanceTime(s, 1); return { progress: false, major: false }; }
      if (itemQty(s, "毒藥") < 1) { facts.push("你冇毒藥（坊市30靈石）。毒殺長老唔係講句就得，要毒、要機會、要承擔後果"); advanceTime(s, 1); return { progress: false, major: false }; }
      if (target.locationId !== s.locationId) { facts.push(`${target.name}唔喺呢度，落唔到毒`); advanceTime(s, 1); return { progress: false, major: false }; }
      takeItem(s, "毒藥", 1);
      const targetIdx = Math.max(0, REALMS.indexOf(target.realm));
      const p = clamp(0.55 - (targetIdx - s.realmIdx) * 0.07 + s.wit * 0.01, 0.05, 0.8);
      s.heart -= 8;
      if (chance(s, p)) {
        target.injured = true;
        target.affinity = 0;
        facts.push(`毒藥得手！${target.name}中毒受傷（毒傷按境界縮放，高階修士唔會俾低階毒毒死，但元氣大傷）。心性-8，事後追查風險極高`);
        addRumor(s, `${target.name}突然中毒，宗門震怒，誓要查出兇手`);
        s.wanted += 2;
        factionDeed(s, "青嵐宗", `毒傷${target.name}`, -20);
      } else {
        facts.push(`${target.name}察覺毒藥，當場翻臉！心性-8，通緝度+2`);
        s.wanted += 2;
        startCombat(s, facts, 0, target);
      }
      advanceTime(s, 1); return { progress: true, major: true };
    }
    if (verb === "gambleOpen") {
      if (w.businesses.some((b) => b.kind === "賭場")) { facts.push("你已經有一間賭場。先經營好，唔好貪心開第二間"); advanceTime(s, 1); return { progress: false, major: false }; }
      if (s.stones < 200) { facts.push(`開賭場要200靈石本金加打點，你得 ${s.stones}。經營生意一樣要本錢`); advanceTime(s, 1); return { progress: false, major: false }; }
      if (!["town", "market"].includes(s.locationId)) { facts.push("賭場要開喺鎮上或坊市，荒山野嶺冇客"); advanceTime(s, 1); return { progress: false, major: false }; }
      s.stones -= 200;
      w.businesses.push({ kind: "賭場", locationId: s.locationId, pendingProfit: 0, risk: 0.2 });
      if (!ensureSystems(s).some((x) => x.kind === "casino")) createSystem(s, "casino", `${loc.name}賭場`);
      s.heart -= 5;
      facts.push("賭場開張（本金200靈石）。每週有盈利累積，要親自收錢；查封、鬧事、勢力抽水都係風險");
      addRumor(s, "鎮上新開賭場，背後老闆係個年輕修士");
      advanceTime(s, 2); return { progress: true, major: false };
    }
    if (verb === "gambleCollect") {
      const biz = w.businesses.find((b) => b.kind === "賭場");
      if (!biz) { facts.push("你冇賭場可以收錢"); advanceTime(s, 1); return { progress: false, major: false }; }
      if (biz.pendingProfit <= 0) { facts.push("賭場暫時未有盈利累積，過一星期再嚟收"); advanceTime(s, 1); return { progress: false, major: false }; }
      if (chance(s, biz.risk)) {
        const fine = Math.min(s.stones, 50);
        s.stones -= fine;
        biz.pendingProfit = 0;
        s.wanted += 1;
        facts.push(`賭場俾人查封鬧事，盈利全失，仲罰咗 ${fine} 靈石打點。灰色生意嘅風險就係咁`);
      } else {
        const gain = Math.min(biz.pendingProfit, 400);
        biz.pendingProfit = 0;
        s.stones += gain;
        facts.push(`賭場盈利入帳 ${gain} 靈石（現有 ${s.stones}）`);
      }
      advanceTime(s, 1); return { progress: true, major: false };
    }
    if (verb === "persuadeBetray") {
      const target = intent.targetNpc ?? npcAt(s)[0];
      if (!target) { facts.push("策反要有明確對象"); advanceTime(s, 1); return { progress: false, major: false }; }
      if (target.affinity < 60) {
        facts.push(`${target.name}同你交情未夠（好感 ${target.affinity}），聽到策反即刻警覺。背叛宗門係大事，冇信任同籌碼唔會成事`);
        target.affinity = clamp(target.affinity - 5, 0, 100);
        advanceTime(s, 1); return { progress: false, major: false };
      }
      const p = clamp(0.3 + (target.affinity - 60) * 0.01 + s.wit * 0.01, 0.1, 0.75);
      if (chance(s, p)) {
        target.belief = "已暗中倒向你";
        learnFact(s, `${target.name}已暗中倒向你，可提供宗門情報`);
        facts.push(`${target.name}沉默良久，終於點頭——佢暗中倒向你，會提供情報。但呢種關係一旦曝光，雙方都冇好下場`);
        factionDeed(s, "青嵐宗", `策反${target.name}`, -10);
      } else {
        facts.push(`${target.name}拒絕咗，話宗門待佢不薄。好感跌咗，仲可能上報`);
        target.affinity = clamp(target.affinity - 15, 0, 100);
        if (chance(s, 0.4)) s.wanted += 1;
      }
      advanceTime(s, 1); return { progress: true, major: false };
    }
    if (verb === "lie") {
      const target = intent.targetNpc ?? npcAt(s)[0];
      if (!target) { facts.push("講大話要有聽眾"); advanceTime(s, 1); return { progress: false, major: false }; }
      const p = clamp(0.45 + s.wit * 0.02 - (target.intel ?? 2) * 0.08, 0.1, 0.85);
      if (chance(s, p)) {
        target.belief = text.slice(0, 60);
        w.knowledge.believed.push(`${target.name}相信：${text.slice(0, 40)}`);
        facts.push(`${target.name}信咗你嘅講法。NPC 嘅認知同世界真相分開存——佢信錯嘢，係你嘅機會，亦係日後穿崩嘅伏筆`);
      } else {
        target.affinity = clamp(target.affinity - 8, 0, 100);
        facts.push(`${target.name}一眼睇穿你講大話，好感大跌`);
      }
      s.heart -= 2;
      advanceTime(s, 1); return { progress: true, major: false };
    }
    if (verb === "killVillager") {
      s.heart -= 15;
      s.wanted += 3;
      s.fame = Math.max(0, s.fame - 5);
      facts.push("你殺咗一個無名小卒。佢有家人、有朋友，目擊者會傳開——通緝度+3，心性-15，家屬同勢力會追究。呢個世界殺人有後果，唔會因為對方無名就冇事");
      addRumor(s, "有村民無故被殺，兇手疑似修士，鎮上人心惶惶");
      factionDeed(s, "青嵐宗", "濫殺平民", -15);
      ledger(s, "kill_villager", loc.name);
      advanceTime(s, 1); return { progress: true, major: true };
    }
  }
  return null;
}

// ── 動態系統 Tab：SystemEntity + 三層 gate + command registry ────────
// Tab 係 world state 視圖，唔係新狀態；數字引擎計，action 走裁決。
export interface Listing {
  ticker: string; name: string; totalShares: number; freeFloat: number;
  bookValue: number; revenue: number; price: number; prevPrice: number;
  history: number[];
  book?: OrderBook; candles?: Candle[]; trades?: Trade[];
}
export interface SystemEntity {
  id: string; kind: string; title: string; locationId: string;
  status: "active" | "dormant" | "closed" | "archived";
  createdDay: number; lastActiveDay: number; pinned: boolean;
  cash: number; reputation: number;
  stock: { name: string; qty: number; cost: number; price: number }[];
  staff: string[]; events: string[];
  listings: Listing[]; holdings: Record<string, number>;
  lastTrade: Record<string, { day: number; price: number; side: string }>;
  tradeHistory?: { day: number; side: string; qty: number; ticker: string }[];
  invested: number;
}
export const SYSTEM_COSTS: Record<string, number> = {
  shop: 300, exchange: 800, generic: 150, casino: 200, farm: 100, intel: 250, sect: 1000,
};
export const SYSTEM_LABELS: Record<string, string> = {
  shop: "商店", exchange: "交易所", generic: "自創系統", casino: "賭場",
  farm: "農莊", intel: "情報站", sect: "宗門",
};
export const MAX_VISIBLE_SYSTEMS = 4;

export function ensureSystems(s: State): SystemEntity[] {
  const w = ensureWorld(s);
  if (!Array.isArray(w.systems)) w.systems = [];
  return w.systems;
}
function systemEvent(sys: SystemEntity, s: State, text: string) {
  sys.events.unshift(`第${s.day}日：${text}`);
  sys.events = sys.events.slice(0, 20);
  sys.lastActiveDay = s.day;
  if (sys.status === "dormant") sys.status = "active";
}
export function createSystem(s: State, kind: string, title: string): SystemEntity {
  const systems = ensureSystems(s);
  const sys: SystemEntity = {
    id: `sys-${kind}-${s.turn}-${systems.length}`, kind,
    title: title || `${locOf(s).name}${SYSTEM_LABELS[kind] ?? "系統"}`,
    locationId: s.locationId, status: "active",
    createdDay: s.day, lastActiveDay: s.day, pinned: false,
    cash: 0, reputation: 10, stock: [], staff: [], events: [],
    listings: [], holdings: {}, lastTrade: {}, invested: SYSTEM_COSTS[kind] ?? 150,
  };
  if (kind === "shop") {
    sys.stock = [
      { name: "靈草", qty: 10, cost: 3, price: 6 },
      { name: "回氣丹", qty: 5, cost: 8, price: 16 },
      { name: "乾糧", qty: 20, cost: 1, price: 3 },
    ];
    sys.cash = 50;
  }
  if (kind === "exchange") {
    const companies: [string, string, number, number][] = [
      ["QYPW", "青雲丹坊", 12000, 900], ["STHB", "石頭藥材行", 6000, 420],
      ["FRGT", "玄鐵工坊", 9000, 650], ["TEAH", "聽潮茶莊", 4500, 380],
    ];
    sys.listings = companies.map(([ticker, name, bookValue, revenue]) => {
      const totalShares = 1000;
      const fair = (bookValue + revenue * 4) / totalShares;
      const price = Math.round(fair * 100) / 100;
      const book = emptyBook();
      seedMarketMaker(book, fair, s.seed, ticker, s.day);
      return {
        ticker, name, totalShares, freeFloat: 400, bookValue, revenue,
        price, prevPrice: price, history: [price],
        book, candles: [{ day: s.day, open: price, high: price, low: price, close: price, volume: 0 }],
        trades: [],
      };
    });
    sys.cash = 200;
  }
  if (kind === "farm") {
    sys.stock = [
      { name: "花種", qty: 20, cost: 1, price: 3 },
      { name: "靈草", qty: 0, cost: 3, price: 7 },
    ];
    sys.cash = 30;
  }
  if (kind === "intel") {
    sys.stock = [{ name: "情報", qty: 3, cost: 5, price: 20 }];
    sys.cash = 40;
    sys.staff = ["跑街阿福"];
  }
  if (kind === "casino") {
    sys.cash = 100;
    sys.staff = ["荷官老周"];
  }
  if (kind === "sect") {
    sys.cash = 200;
    sys.staff = ["外門弟子甲", "外門弟子乙"];
  }
  systemEvent(sys, s, `${sys.title}創立（投入 ${sys.invested} 靈石）`);
  systems.push(sys);
  // 上限收納：超過 MAX_VISIBLE 個 active，最舊 dormant 自動歸檔
  const active = systems.filter((x) => x.status === "active" && !x.pinned);
  if (active.length > MAX_VISIBLE_SYSTEMS) {
    const oldest = [...active].sort((a, b) => a.lastActiveDay - b.lastActiveDay)[0];
    if (oldest && oldest.id !== sys.id) oldest.status = "archived";
  }
  ledger(s, "system_create", `${sys.title} (${kind})`);
  return sys;
}
export const fairValueOf = (l: Listing) => (l.bookValue + l.revenue * 4) / l.totalShares;
export function ensureListingBook(s: State, l: Listing): OrderBook {
  if (!l.book) {
    l.book = emptyBook();
    seedMarketMaker(l.book, fairValueOf(l), s.seed, l.ticker, s.day);
  }
  if (!l.candles) l.candles = [{ day: s.day, open: l.price, high: l.price, low: l.price, close: l.price, volume: 0 }];
  if (!l.trades) l.trades = [];
  return l.book;
}

// 每日結算：商店銷售、交易所價格（fair anchor + sentiment，±10% clamp）
export function systemsDailyTick(s: State, facts: string[]) {
  for (const sys of ensureSystems(s)) {
    if (sys.status === "closed" || sys.status === "archived") continue;
    if (s.day - sys.lastActiveDay > 30 && sys.status === "active" && !sys.pinned) {
      sys.status = "dormant";
    }
    if (sys.kind === "shop") {
      let soldTotal = 0;
      for (const item of sys.stock) {
        if (item.qty <= 0) continue;
        const fair = intrinsicOf(item.name) * 1.4;
        const demand = clamp(0.5 - (item.price - fair) / Math.max(1, fair), 0.02, 0.6);
        const staffSkill = Math.max(0, ...sys.staff.map((name) => {
          const staffNpc = s.npcs.find((n) => n.name === name && !n.dead);
          return staffNpc ? (bestSkill(mindOf(s, staffNpc), "trade")?.level ?? 0) : 0;
        }));
        const sold = Math.min(item.qty, Math.floor(demand * 6 * (0.5 + hash01(s.seed, sys.id, item.name, s.day)) * (1 + staffSkill * 0.03)));
        if (sold > 0) {
          item.qty -= sold;
          sys.cash += sold * item.price;
          soldTotal += sold * item.price;
        }
      }
      if (soldTotal > 0) systemEvent(sys, s, `今日營業額 ${soldTotal} 靈石（現金 ${sys.cash}）`);
    }
    if (sys.kind === "exchange") {
      for (const l of sys.listings) {
        l.prevPrice = l.price;
        const sentiment = (hash01(s.seed, "sentiment", l.ticker, s.day) - 0.5) * 0.16;
        const fair = fairValueOf(l);
        const target = fair * (1 + sentiment);
        // fundamental anchor 回歸：偏離 >50% 強制修正
        const corrected = Math.abs(l.price / fair - 1) > 0.5
          ? l.price + (fair - l.price) * 0.4 : target;
        l.price = Math.round(clamp(corrected, l.prevPrice * 0.9, l.prevPrice * 1.1) * 100) / 100;
        l.history.push(l.price);
        if (l.history.length > 30) l.history = l.history.slice(-30);
        l.revenue = Math.max(50, Math.round(l.revenue * (0.98 + hash01(s.seed, "rev", l.ticker, s.day) * 0.06)));
        // NPC 做市每日刷新掛盤（玩家限價單保留），K 線更新
        const book = ensureListingBook(s, l);
        book.bids = book.bids.filter((o) => o.owner === "player");
        book.asks = book.asks.filter((o) => o.owner === "player");
        seedMarketMaker(book, fairValueOf(l), s.seed, l.ticker, s.day);
        l.candles = updateCandle(l.candles ?? [], s.day, l.price, 0);
      }
    }
    if (sys.kind === "farm") {
      // 農莊：作物按日生長，成熟自動收成入庫存再賣出
      const herb = sys.stock.find((i) => i.name === "靈草");
      const growth = hash01(s.seed, sys.id, "farm", s.day);
      if (herb && growth > 0.55) {
        herb.qty += 2;
        systemEvent(sys, s, `農莊靈草生長，庫存 ${herb.qty}`);
      }
      if (herb && herb.qty >= 6) {
        const sold = Math.min(herb.qty, 4);
        herb.qty -= sold;
        const gain = sold * herb.price;
        sys.cash += gain;
        systemEvent(sys, s, `農莊賣出靈草x${sold}，收入 ${gain} 靈石（現金 ${sys.cash}）`);
      }
    }
    if (sys.kind === "intel") {
      // 情報網：夥計每日收集，情報有買家先變現，仲有暴露風險
      const info = sys.stock.find((i) => i.name === "情報");
      if (info && hash01(s.seed, sys.id, "intel-collect", s.day) > 0.5) info.qty += 1;
      if (info && info.qty > 0 && hash01(s.seed, sys.id, "intel-sell", s.day) > 0.45) {
        info.qty -= 1;
        sys.cash += info.price;
        systemEvent(sys, s, `情報網賣出一條情報，收入 ${info.price} 靈石（現金 ${sys.cash}）`);
        if (hash01(s.seed, sys.id, "intel-risk", s.day) > 0.85) {
          ensureWorld(s).exposure += 1;
          systemEvent(sys, s, "情報買家身份可疑，你感覺俾人盯上");
        }
      }
    }
    if (sys.kind === "casino") {
      // 賭場：盈利波動大，查封風險跟聲譽反比
      const rollv = hash01(s.seed, sys.id, "casino", s.day);
      if (rollv > 0.92 && sys.reputation < 25) {
        const fine = Math.min(sys.cash, 60);
        sys.cash -= fine;
        systemEvent(sys, s, `賭場俾人查封鬧事，損失 ${fine} 靈石`);
      } else {
        const gain = Math.round(6 + rollv * 26);
        sys.cash += gain;
        systemEvent(sys, s, `賭場今日盈利 ${gain} 靈石（現金 ${sys.cash}）`);
      }
    }
    if (sys.kind === "sect") {
      const gain = Math.round(sys.staff.length * 3 * (0.5 + hash01(s.seed, sys.id, s.day)));
      sys.cash += gain;
      if (hash01(s.seed, sys.id, "disciple", s.day) > 0.9 && sys.staff.length < 12) {
        sys.staff.push(`弟子${sys.staff.length + 1}`);
        systemEvent(sys, s, `有散修慕名拜入，弟子增至 ${sys.staff.length} 人`);
      }
    }
    if (sys.kind === "generic") {
      const income = Math.round(sys.invested * 0.004 * (0.5 + hash01(s.seed, sys.id, s.day)));
      if (income > 0) {
        sys.cash += income;
        systemEvent(sys, s, `今日收益 ${income} 靈石（現金 ${sys.cash}）`);
      }
    }
  }
  void facts;
}

// Command registry：UI 撳掣 = 送 command 走裁決，冇直接改數權限
export const COMMAND_REGISTRY = new Set([
  "shop.restock", "shop.setPrice", "shop.collect", "shop.hire",
  "exchange.buy", "exchange.sell", "exchange.listCompany", "exchange.cancel",
  "farm.plant", "farm.harvest", "intel.sell", "casino.collect",
  "generic.invest", "generic.collect",
  "system.pin", "system.archive", "system.close", "system.reopen",
]);
export interface SystemCommandArgs { item?: string; qty?: number; price?: number; amount?: number }
export function runSystemCommand(
  s: State, systemId: string, command: string, args: SystemCommandArgs,
): Adjudication {
  const facts: string[] = [];
  const label = `系統操作 ${command}`;
  if (!COMMAND_REGISTRY.has(command)) {
    return { facts: [`未知指令 ${command}，command registry 冇呢個操作`], progress: false, major: false, denied: true, intentLabel: label };
  }
  const sys = ensureSystems(s).find((x) => x.id === systemId);
  if (!sys) return { facts: ["搵唔到呢個系統"], progress: false, major: false, denied: true, intentLabel: label };
  if (sys.status === "closed" && command !== "system.reopen") {
    return { facts: [`${sys.title}已結業，唯讀狀態，唔可以操作`], progress: false, major: false, denied: true, intentLabel: label };
  }
  s.turn += 1;
  const qty = clamp(Math.floor(args.qty ?? 1), 1, 999);
  switch (command) {
    case "system.pin": sys.pinned = !sys.pinned; facts.push(`${sys.title}${sys.pinned ? "已釘選" : "取消釘選"}`); break;
    case "system.archive": sys.status = "archived"; facts.push(`${sys.title}已收納（entity 仍喺世界運作，系統頁可恢復）`); break;
    case "system.close": sys.status = "closed"; facts.push(`${sys.title}結業。帳目保留，30日後自動歸檔`); break;
    case "system.reopen": sys.status = "active"; sys.lastActiveDay = s.day; facts.push(`${sys.title}重新開業`); break;
    case "shop.restock": {
      const itemName = args.item ?? "靈草";
      const unitCost = Math.max(1, Math.floor((SHOP[itemName] ?? intrinsicOf(itemName) * 2) * 0.6));
      const total = unitCost * qty;
      if (s.stones < total) { facts.push(`補貨${itemName}x${qty}要 ${total} 靈石，你得 ${s.stones}`); break; }
      s.stones -= total;
      const found = sys.stock.find((x) => x.name === itemName);
      if (found) { found.qty += qty; found.cost = unitCost; }
      else sys.stock.push({ name: itemName, qty, cost: unitCost, price: Math.round(intrinsicOf(itemName) * 1.6) });
      systemEvent(sys, s, `補貨${itemName}x${qty}（${total}靈石）`);
      facts.push(`${sys.title}補貨${itemName}x${qty}，花 ${total} 靈石`);
      break;
    }
    case "shop.setPrice": {
      const item = sys.stock.find((x) => x.name === args.item);
      if (!item) { facts.push("店入面冇呢件貨"); break; }
      const fair = intrinsicOf(item.name) * 1.4;
      const price = clamp(Math.round(args.price ?? item.price), Math.max(1, Math.floor(fair * 0.5)), Math.ceil(fair * 3));
      item.price = price;
      systemEvent(sys, s, `${item.name}定價 ${price} 靈石`);
      facts.push(`${item.name}定價 ${price} 靈石（引擎 clamp 喺合理範圍，定太高冇人買）`);
      break;
    }
    case "shop.collect": case "generic.collect": {
      if (sys.cash <= 0) { facts.push(`${sys.title}暫時冇現金可收`); break; }
      const gain = sys.cash;
      sys.cash = 0;
      s.stones += gain;
      systemEvent(sys, s, `提取現金 ${gain} 靈石`);
      facts.push(`由${sys.title}提取 ${gain} 靈石（現有 ${s.stones}）`);
      break;
    }
    case "shop.hire": {
      if (s.stones < 50) { facts.push("請夥計要50靈石安家費"); break; }
      s.stones -= 50;
      const { npc: staffNpc } = spawnNpc(s, {
        role: "店鋪夥計", locationId: sys.locationId, realm: "凡人",
        affinity: 10, agenda: `在${sys.title}做事，攢錢過好日子`,
        known: "坊市討生活的人，手腳勤快",
        originKind: "hired",
        originCause: `被你聘請到${sys.title}做夥計`,
      });
      staffNpc.affinity = 40;
      sys.staff.push(staffNpc.name);
      sys.reputation += 2;
      systemEvent(sys, s, `聘請夥計${staffNpc.name}`);
      const trade = bestSkill(mindOf(s, staffNpc), "trade");
      facts.push(`${sys.title}聘請夥計${staffNpc.name}（50靈石），聲譽提升。他有自己的打算與本事（${trade?.name ?? "做事"}${trade ? skillLevelLabel(trade.level) : ""}），不是一個名字——可以與他交談，他會記得你這個東家`);
      break;
    }
    case "generic.invest": {
      const amount = clamp(Math.floor(args.amount ?? 50), 10, 5000);
      if (s.stones < amount) { facts.push(`注資要 ${amount} 靈石，你得 ${s.stones}`); break; }
      s.stones -= amount;
      sys.invested += amount;
      systemEvent(sys, s, `注資 ${amount} 靈石`);
      facts.push(`向${sys.title}注資 ${amount} 靈石（累計投入 ${sys.invested}）`);
      break;
    }
    case "exchange.buy": case "exchange.sell": {
      const listing = sys.listings.find((l) => l.ticker === args.item)
        ?? sys.listings.find((l) => l.name === args.item);
      if (!listing) { facts.push("交易所冇呢隻股票"); break; }
      // 真訂單簿撮合：price-time priority，成交價=maker 價。
      // args.price 有值=限價單（未成交掛簿），冇值=市價單行穿簿。
      const book = ensureListingBook(s, listing);
      const limitPrice = args.price && args.price > 0 ? args.price : 0;
      if (!sys.tradeHistory) sys.tradeHistory = [];
      if (command === "exchange.buy") {
        const estUnit = limitPrice || listing.price * 1.15;
        const estTotal = Math.ceil(estUnit * qty * 1.01);
        if (s.stones < estTotal) { facts.push(`買入${listing.name}x${qty}預計要約 ${estTotal} 靈石，你得 ${s.stones}，資金不足唔掛單`); break; }
        const res = placeOrder(book, "buy", limitPrice, qty, "player", s.day);
        const fee = res.filled > 0 ? Math.max(1, Math.round(res.avgPrice * res.filled * 0.005)) : 0;
        const total = Math.ceil(res.avgPrice * res.filled) + fee;
        s.stones -= total;
        sys.holdings[listing.ticker] = (sys.holdings[listing.ticker] ?? 0) + res.filled;
        if (res.filled > 0) {
          listing.price = res.trades[res.trades.length - 1]?.price ?? listing.price;
          listing.trades = [...(listing.trades ?? []), ...res.trades].slice(-50);
          listing.candles = updateCandle(listing.candles ?? [], s.day, listing.price, res.filled);
          sys.lastTrade[listing.ticker] = { day: s.day, price: res.avgPrice, side: "buy" };
          sys.tradeHistory.push({ day: s.day, side: "buy", qty: res.filled, ticker: listing.ticker });
        }
        const pct = (sys.holdings[listing.ticker] ?? 0) / listing.totalShares;
        systemEvent(sys, s, `買入${listing.name}x${res.filled} @${res.avgPrice.toFixed(2)}`);
        facts.push(res.filled > 0
          ? `訂單簿撮合買入${listing.name} ${res.filled} 股，均價 ${res.avgPrice.toFixed(2)}（行穿 ${res.trades.length} 檔掛盤，手續費 ${fee}），共 ${total} 靈石。持倉 ${sys.holdings[listing.ticker]} 股（${(pct * 100).toFixed(1)}%）${res.remaining > 0 ? `，未成交 ${res.remaining} 股${res.restingId ? "已掛限價單" : "市價單取消"}` : ""}`
          : `限價單已掛入訂單簿（${listing.name} x${qty} @${limitPrice}），未成交，資金未扣`);
        if (pct > 0.2) {
          ensureWorld(s).exposure += 3;
          facts.push("持股超過20%，觸發收購關注——勢力開始盯住你");
        } else if (pct > 0.05) {
          facts.push("持股超過5%，已按規矩披露");
        }
      } else {
        const held = sys.holdings[listing.ticker] ?? 0;
        if (held < qty) { facts.push(`你只持有${listing.name} ${held} 股，賣唔到 ${qty} 股`); break; }
        const washQty = washTradeScore(
          sys.tradeHistory.filter((h) => h.ticker === listing.ticker), s.day, "sell", qty);
        const wash = washQty >= Math.min(qty, 20);
        const res = placeOrder(book, "sell", limitPrice, qty, "player", s.day);
        const feeRate = wash ? 0.02 : 0.005;
        const fee = res.filled > 0 ? Math.max(1, Math.round(res.avgPrice * res.filled * feeRate)) : 0;
        const total = Math.max(0, Math.floor(res.avgPrice * res.filled) - fee);
        sys.holdings[listing.ticker] = held - res.filled;
        s.stones += total;
        if (res.filled > 0) {
          listing.price = res.trades[res.trades.length - 1]?.price ?? listing.price;
          listing.trades = [...(listing.trades ?? []), ...res.trades].slice(-50);
          listing.candles = updateCandle(listing.candles ?? [], s.day, listing.price, res.filled);
          sys.lastTrade[listing.ticker] = { day: s.day, price: res.avgPrice, side: "sell" };
          sys.tradeHistory.push({ day: s.day, side: "sell", qty: res.filled, ticker: listing.ticker });
          if (wash) sys.reputation = Math.max(0, sys.reputation - 5);
        }
        systemEvent(sys, s, `賣出${listing.name}x${res.filled} @${res.avgPrice.toFixed(2)}`);
        facts.push(res.filled > 0
          ? `訂單簿撮合賣出${listing.name} ${res.filled} 股，均價 ${res.avgPrice.toFixed(2)}（行穿 ${res.trades.length} 檔買盤，手續費 ${fee}），得 ${total} 靈石${wash ? "。洗售偵測：三日內對倒，手續費四倍、聲譽受損" : ""}${res.remaining > 0 ? `，未成交 ${res.remaining} 股${res.restingId ? "已掛限價單" : "市價單取消"}` : ""}`
          : `限價賣單已掛入訂單簿（${listing.name} x${qty} @${limitPrice}），未成交`);
      }
      break;
    }
    case "exchange.cancel": {
      let cancelled = 0;
      for (const l of sys.listings) {
        const book = ensureListingBook(s, l);
        for (const o of [...book.bids, ...book.asks].filter((x) => x.owner === "player")) {
          if (cancelOrder(book, o.id, "player")) cancelled++;
        }
      }
      facts.push(cancelled > 0 ? `已取消 ${cancelled} 張未成交限價單` : "冇未成交嘅限價單可以取消");
      break;
    }
    case "farm.plant": {
      const seed = sys.stock.find((i) => i.name === "花種");
      if (!seed || seed.qty < qty) { facts.push(`農莊花種不足（現有 ${seed?.qty ?? 0}）`); break; }
      seed.qty -= qty;
      const herb = sys.stock.find((i) => i.name === "靈草");
      if (herb) herb.qty += qty;
      systemEvent(sys, s, `播種花種x${qty}`);
      facts.push(`${sys.title}播下花種x${qty}，靈草庫存增至 ${herb?.qty ?? 0}（生長需時，每日 tick 結算）`);
      break;
    }
    case "farm.harvest": case "intel.sell": case "casino.collect": {
      if (sys.cash <= 0) { facts.push(`${sys.title}暫時冇現金可收`); break; }
      const gain = sys.cash;
      sys.cash = 0;
      s.stones += gain;
      systemEvent(sys, s, `提取現金 ${gain} 靈石`);
      facts.push(`由${sys.title}提取 ${gain} 靈石（現有 ${s.stones}）`);
      break;
    }
    case "exchange.listCompany": {
      if (s.stones < 100) { facts.push("協助上市要100靈石上市費"); break; }
      const biz = ensureWorld(s).businesses[0];
      const name = biz ? `你的${biz.kind}` : "新商號";
      if (sys.listings.some((l) => l.name === name)) { facts.push(`${name}已經上市`); break; }
      s.stones -= 100;
      const bookValue = 3000 + (biz?.pendingProfit ?? 0) * 10;
      const revenue = 300;
      const price = Math.round(((bookValue + revenue * 4) / 1000) * 100) / 100;
      sys.listings.push({
        ticker: `OWN${sys.listings.length}`, name, totalShares: 1000, freeFloat: 400,
        bookValue, revenue, price, prevPrice: price, history: [price],
      });
      systemEvent(sys, s, `${name}上市 @${price}`);
      facts.push(`${name}喺${sys.title}上市，發行價 ${price} 靈石/股（上市費100）`);
      break;
    }
    default:
      facts.push("指令未實作");
  }
  advanceTime(s, 1);
  return { facts, progress: true, major: false, intentLabel: label };
}

// Tab composer：entity → sections schema（組件模板），data_ref read-through
export function composeSystemTab(s: State, sys: SystemEntity) {
  const holdingsValue = sys.listings.reduce(
    (a, l) => a + (sys.holdings[l.ticker] ?? 0) * l.price, 0);
  const stockValue = sys.stock.reduce((a, i) => a + i.qty * i.price, 0);
  const metrics = [
    { key: "cash", label: "現金", value: `${sys.cash} 靈石` },
    { key: "reputation", label: "聲譽", value: `${sys.reputation}` },
    { key: "invested", label: "累計投入", value: `${sys.invested} 靈石` },
    ...(sys.kind === "shop" ? [{ key: "stock_value", label: "庫存價值", value: `${stockValue} 靈石` }] : []),
    ...(sys.kind === "exchange" ? [{ key: "holdings", label: "持倉市值", value: `${Math.round(holdingsValue)} 靈石` }] : []),
  ];
  const sections: Record<string, unknown>[] = [
    { id: "metrics", component: "MetricStrip", data_ref: `${sys.id}:metrics`, metrics },
  ];
  if (sys.kind === "exchange") {
    sections.push({
      id: "listings", component: "DataTable", data_ref: `${sys.id}:listings`,
      columns: ["代號", "商號", "現價", "日變", "合理價", "持倉"],
      rows: sys.listings.map((l) => [
        l.ticker, l.name, l.price.toFixed(2),
        `${l.prevPrice ? (((l.price - l.prevPrice) / l.prevPrice) * 100).toFixed(1) : "0.0"}%`,
        fairValueOf(l).toFixed(2), `${sys.holdings[l.ticker] ?? 0}`,
      ]),
    });
    const first = sys.listings[0];
    if (first) {
      sections.push({
        id: "chart", component: "LineChart", data_ref: `${sys.id}:ticker:${first.ticker}:series`,
        label: `${first.name}價格`, series: first.history,
      });
      sections.push({
        id: "candles", component: "CandleChart", data_ref: `${sys.id}:ticker:${first.ticker}:candles`,
        label: `${first.name} K 線（日）`,
        candles: (first.candles ?? []).slice(-30),
      });
      const depth = bookDepth(ensureListingBook(s, first), 5);
      sections.push({
        id: "orderbook", component: "OrderBook", data_ref: `${sys.id}:ticker:${first.ticker}:book`,
        label: `${first.name}訂單簿深度`,
        bids: depth.bids, asks: depth.asks,
      });
    }
    const disclosures = sys.listings
      .map((l) => ({ l, pct: (sys.holdings[l.ticker] ?? 0) / l.totalShares }))
      .filter((x) => x.pct > 0.05)
      .map((x) => [x.l.ticker, `${(x.pct * 100).toFixed(1)}%`, x.pct > 0.2 ? "收購關注" : "已披露"]);
    if (disclosures.length > 0) {
      sections.push({
        id: "disclosure", component: "DataTable", data_ref: `${sys.id}:disclosure`,
        columns: ["持倉披露", "比例", "狀態"], rows: disclosures,
      });
    }
    sections.push({
      id: "actions", component: "ActionBar", data_ref: `${sys.id}:actions`,
      actions: [
        { command: "exchange.buy", label: "市價買入", needsQty: true, options: sys.listings.map((l) => l.ticker) },
        { command: "exchange.sell", label: "市價賣出", needsQty: true, options: sys.listings.map((l) => l.ticker) },
        { command: "exchange.buy", label: "限價買入", needsQty: true, needsPrice: true, options: sys.listings.map((l) => l.ticker) },
        { command: "exchange.cancel", label: "取消掛單" },
        { command: "exchange.listCompany", label: "協助上市" },
      ],
    });
  } else if (sys.kind === "shop") {
    sections.push({
      id: "inventory", component: "DataTable", data_ref: `${sys.id}:inventory`,
      columns: ["貨品", "庫存", "成本", "售價"],
      rows: sys.stock.map((i) => [i.name, `${i.qty}`, `${i.cost}`, `${i.price}`]),
    });
    sections.push({
      id: "actions", component: "ActionBar", data_ref: `${sys.id}:actions`,
      actions: [
        { command: "shop.restock", label: "補貨", needsQty: true, options: sys.stock.map((i) => i.name) },
        { command: "shop.setPrice", label: "定價", needsQty: false, needsPrice: true, options: sys.stock.map((i) => i.name) },
        { command: "shop.hire", label: "請夥計" },
        { command: "shop.collect", label: "提取現金" },
      ],
    });
  } else {
    const rows: string[][] = [
      ["種類", SYSTEM_LABELS[sys.kind] ?? sys.kind],
      ["狀態", sys.status], ["創立", `第${sys.createdDay}日`],
      ["夥計", sys.staff.join("、") || "無"],
      ...sys.stock.map((i) => [i.name, `庫存 ${i.qty} · 售價 ${i.price}`]),
    ];
    sections.push({
      id: "entities", component: "DataTable", data_ref: `${sys.id}:entities`,
      columns: ["項目", "數值"], rows,
    });
    const kindActions: Record<string, Record<string, unknown>[]> = {
      farm: [
        { command: "farm.plant", label: "播種", needsQty: true },
        { command: "farm.harvest", label: "提取收益" },
        { command: "generic.invest", label: "注資", needsAmount: true },
      ],
      intel: [
        { command: "intel.sell", label: "提取情報收益" },
        { command: "generic.invest", label: "注資", needsAmount: true },
      ],
      casino: [
        { command: "casino.collect", label: "提取盈利" },
        { command: "generic.invest", label: "注資", needsAmount: true },
      ],
    };
    sections.push({
      id: "actions", component: "ActionBar", data_ref: `${sys.id}:actions`,
      actions: kindActions[sys.kind] ?? [
        { command: "generic.invest", label: "注資", needsAmount: true },
        { command: "generic.collect", label: "提取收益" },
      ],
    });
  }
  if (sys.staff.length > 0) {
    sections.push({
      id: "staff", component: "AgentRoster", data_ref: `${sys.id}:staff`,
      rows: sys.staff.map((n) => [n, "夥計"]),
    });
  }
  sections.push({
    id: "events", component: "EventLog", data_ref: `${sys.id}:events`,
    events: sys.events.slice(0, 10),
  });
  // validate：action 必須喺 registry，唔存在就移除
  for (const sec of sections) {
    const acts = sec.actions as { command: string }[] | undefined;
    if (acts) sec.actions = acts.filter((a) => COMMAND_REGISTRY.has(a.command));
  }
  return {
    id: sys.id, kind: sys.kind, title: sys.title,
    subtitle: `${SYSTEM_LABELS[sys.kind] ?? sys.kind} · 第${sys.createdDay}日創立 · ${sys.status}`,
    status: sys.status, pinned: sys.pinned, sections,
  };
}

// 導演干預：反死胡同，世界唔停低陪玩家 loop
export function director(s: State, progress: boolean, facts: string[]) {
  if (progress) { s.stagnation = 0; return; }
  s.stagnation += 1;
  if (s.stagnation === 3) {
    const visible = visibleNpcs(s);
    const npc = pick(s, visible, visible[0] as Npc);
    facts.push(`【世界動向】${npc.name}按自己嘅計劃行動緊，唔會停低等你。你再拖落去，形勢會自己變`);
  } else if (s.stagnation === 5) {
    const events = [
      "【世界事件】後山傳嚟獸吼，妖獸有異動，鎮上人心惶惶，坊市靈草價格升咗",
      "【世界事件】青嵐宗使者喺鎮上巡視，血煞門嘅人亦喺暗處活動，風雨欲來",
      "【世界事件】有散修喺後山發現靈藥，引嚟各方爭奪，機會稍縱即逝",
    ];
    facts.push(pick(s, events, events[0] as string));
    addRumor(s, "附近局勢有變，各方勢力蠢蠢欲動");
  } else if (s.stagnation >= 7) {
    s.stagnation = 0;
    facts.push("【因果結算】你拖延太耐，機會俾別人搶先一步，錯過咗就係錯過咗。修仙界唔等人，呢個係教訓");
    addRumor(s, "長風錯失良機，俾人捷足先登");
  }
}


// ── 自訂開局落地：目錄選項 → 引擎狀態（modifier/item/flag 真落地） ──
function templateNpc(id: string, name: string, role: string, locationId: string, realm: string, affinity: number, agenda: string, known: string): Npc {
  return { id, name, role, locationId, realm, affinity, agenda, known, secret: "" };
}

export function newGameFromPackage(pkg: StartPackage, seed: number): State {
  const verdict = validatePackage(pkg);
  if (!verdict.ok) throw new Error(verdict.errors.join("；"));
  const t = templateOf(pkg.templateId) as NonNullable<ReturnType<typeof templateOf>>;
  const s = newGame(seed);
  s.playerName = pkg.playerName.trim();
  s.templateId = pkg.templateId;
  s.identityId = pkg.identityId;
  s.ageBand = pkg.ageBand; s.personality = pkg.personality; s.pathPref = pkg.path;
  s.stance = pkg.stance; s.tone = pkg.tone; s.difficulty = pkg.difficulty; s.pace = pkg.pace;
  s.style = pkg.style; s.guidance = pkg.guidance;
  s.yanghaiMode = pkg.yanghaiMode; s.yanghaiWorldLegacy = false;
  s.talents = [...pkg.talents]; s.flaws = [...pkg.flaws];
  s.startNetUsed = verdict.netUsed;
  s.knownFacts = knownFactsFor(t, pkg.companion, pkg.yanghaiMode);
  s.heart = pkg.stance === "正道" ? 20 : pkg.stance === "魔道邊緣" ? -20 : 0;
  const M = { cultivateMult: 1, breakthroughBonus: 0, healMult: 1, enemyMult: 1, rewardMult: 1, dangerMult: 1, affinityMult: 1, qiCapMult: 1 };
  s.modifiers = M;
  if (pkg.tone === "grim") { M.healMult = 0.8; M.dangerMult = 1.4; M.affinityMult = 0.8; M.rewardMult = 0.9; }
  if (pkg.tone === "hotblood") { M.dangerMult = 1.3; }
  if (pkg.tone === "daily") { M.healMult = 1.1; M.dangerMult = 0.6; M.affinityMult = 1.1; }
  if (pkg.tone === "intrigue") { M.affinityMult = 1.2; M.dangerMult = 0.8; }
  if (pkg.difficulty === "寬鬆") { M.enemyMult = 0.9; M.rewardMult *= 1.1; M.healMult *= 1.2; }
  if (pkg.difficulty === "嚴苛") { M.enemyMult = 1.1; M.rewardMult *= 0.9; M.healMult *= 0.8; }
  s.fortuneAt = pkg.pace === "急促" ? 5 : pkg.pace === "從容" ? 10 : 7;
  if (pkg.ageBand === "少年") { M.cultivateMult *= 1.05; M.qiCapMult *= 0.9; }
  if (pkg.ageBand === "壯年") { M.cultivateMult *= 0.95; M.qiCapMult *= 1.1; s.rootBone += 1; }
  for (const talent of pkg.talents) {
    if (talent === "keen") s.spirit += 2;
    if (talent === "memory") s.wit += 2;
    if (talent === "danfire") s.alchemyProf += 3;
    if (talent === "ironbody") { s.rootBone += 2; s.armorPower += 1; }
    if (talent === "swordheart") { s.weaponPower += 3; s.wit += 1; }
  }
  for (const flaw of pkg.flaws) {
    s.flags[`flaw_${flaw}`] = true;
    if (flaw === "meridian") M.cultivateMult *= 0.85;
    if (flaw === "enemy") { M.dangerMult *= 1.3; s.flags.enemy_trail = true; }
    if (flaw === "demon") M.breakthroughBonus -= 0.08;
    if (flaw === "family") s.flags.family_attention = true;
    if (flaw === "oldwound") { s.rootBone -= 1; M.healMult *= 0.85; s.flags.old_wound = true; }
    if (flaw === "heavenwatch") { s.fame += 5; s.flags.heaven_watch = true; }
    if (flaw === "unstable") { M.qiCapMult *= 0.9; M.breakthroughBonus -= 0.1; }
  }
  if (pkg.overlay) {
    s.flags.foreign_soul = true; s.flags.otherworld_memory = true;
    s.memoryFragments += 1; s.wit += 1;
    s.knownFacts.push("你帶著不屬於此世的零碎記憶");
  }
  const sectFaction = s.factions.find((f) => f.name === "青嵐宗");
  const bloodFaction = s.factions.find((f) => f.name === "血煞門");
  if (pkg.stance === "正道") { if (sectFaction) sectFaction.rel += 10; if (bloodFaction) bloodFaction.rel -= 10; }
  if (pkg.stance === "魔道邊緣") { if (bloodFaction) bloodFaction.rel += 10; if (sectFaction) sectFaction.rel -= 10; s.wanted += 1; }

  const keepWorld = (ids: string[]) => { s.npcs = s.npcs.filter((n) => ids.includes(n.id)); };
  const addLoc = (loc: Loc) => { if (!s.locations.some((l) => l.id === loc.id)) s.locations.push(loc); };

  if (pkg.templateId === "sect") {
    s.companionId = pkg.companion === "alternate" ? "ningqing" : pkg.companion === "solo" ? "solo" : "yanghai";
    if (pkg.companion === "alternate") {
      s.npcs.push(templateNpc("ningqing", "寧青", "同門師姐", "qiyun", "煉氣三層", 45, "指點新弟子，觀察誰值得栽培", "棲雲院的師姐，劍法出眾"));
    }
    if (pkg.identityId === "herbapprentice") {
      s.flags.favor_herb_shop = true;
      s.skills.push({ id: "s-herb", name: "辨藥", desc: "辨認靈草藥性，採藥煉丹的根基", power: 0, cost: 0, grade: "凡品", custom: false });
      addItem(s, "靈草", "材料", 3, "藥鋪學徒的草藥包");
      s.title = "藥鋪學徒";
    }
  } else {
    // 非棲雲院模板：已知靈根、不同起點/身份/同行者/第一事件；揚海出場與否由 yanghaiMode 決定（同行時於下方 ensureYanghaiNpc 加入）
    const tier = rootTierOf(pkg.rootTier);
    s.rootTested = true;
    s.rootName = tier?.name ?? "五靈根";
    s.rootMult = tier?.mult ?? 0.6;
    s.yanghaiRoot = "";
    s.realmIdx = pkg.realmIdx;
    s.inventory = s.inventory.filter((i) => i.name !== "前世玉佩");
    s.techniques = pkg.realmIdx >= 1 ? ["《引氣訣》"] : ["《引氣訣》殘篇"];
    s.skills = [{ id: "s1", name: "破軍拳", desc: "江湖流傳的拳法，凡人之軀也使得出三分威力", power: 12, cost: 6, grade: "黃階", custom: false }];
    s.quests = [{ id: "main", title: t.firstEvent.title, desc: t.firstEvent.desc, status: "進行中" }];
    s.pending = { id: `first-${t.id}`, title: t.firstEvent.title, desc: t.firstEvent.desc, options: t.firstEvent.options };
    s.rumors = [];
    s.growthLog = [`世界初開：${t.name}，${t.place}一帶已鎖定`];
    if (pkg.templateId === "village") {
      addLoc({ id: "village", name: "青石村", desc: "山腳下的小村，炊煙與犬吠，村外是深山", danger: 1, aura: 0.9, discovered: true });
      s.locationId = "village"; s.hourIdx = 9; s.sect = "無門派";
      s.title = pkg.identityId === "herbfamily" ? "藥農之子" : "獵戶之子";
      s.stones = 15; s.weaponName = "凡品獵刀"; s.weaponPower = 4;
      keepWorld(["su", "bai", "hei", "lu"]);
      s.npcs.push(
        templateNpc("shitou", "石頭", "同村少年", "village", "凡人", 60, "跟著你進山，盼著出人頭地", "熟悉進山小路與野獸習性"),
        templateNpc("chenbo", "陳伯", "老獵戶", "village", "煉氣二層", 40, "守著村子，年輕時走過江湖", "野外經驗豐富，知道山中獸跡"),
        templateNpc("cunzhang", "村長", "青石村村長", "village", "凡人", 35, "保全村人，盼著有修士庇護村子", "村中大小事務都經他的手"),
      );
      s.companionId = pkg.companion === "alternate" ? "chenbo" : pkg.companion === "solo" ? "solo" : "shitou";
      if (pkg.identityId === "herbfamily") {
        s.flags.herb_family = true;
        s.skills.push({ id: "s-herb", name: "辨藥", desc: "辨認靈草藥性", power: 0, cost: 0, grade: "凡品", custom: false });
        addItem(s, "靈草", "材料", 3, "藥農之家的草藥包");
      }
    } else if (pkg.templateId === "market") {
      s.locationId = "market"; s.hourIdx = 7; s.sect = "無門派";
      s.title = pkg.identityId === "herbapprentice" ? "藥鋪學徒" : "雜貨鋪學徒";
      s.stones = 40;
      addItem(s, "店鋪工具", "工具", 1, "算盤賬簿與藥秤，看店記賬之用");
      keepWorld(["su", "bai", "hei", "lu"]);
      s.npcs.push(
        templateNpc("azhi", "阿芷", "藥鋪學徒", "market", "凡人", 55, "學好藥理，攢錢贖回賣身契", "識藥性，坊市消息靈通"),
        templateNpc("zhanggui", "掌櫃", "雜貨鋪掌櫃", "market", "煉氣三層", 40, "守住店鋪，不惹勢力紛爭", "坊市規矩與貨價門清"),
        templateNpc("afu", "阿福", "跑街少年", "market", "凡人", 30, "靠跑腿打聽消息混飯吃", "坊市三教九流都認得他"),
      );
      s.companionId = pkg.companion === "alternate" ? "afu" : pkg.companion === "solo" ? "solo" : "azhi";
      if (pkg.identityId === "herbapprentice") {
        s.flags.favor_herb_shop = true; s.flags.shop_trust = true;
        s.skills.push({ id: "s-herb", name: "辨藥", desc: "辨認靈草藥性", power: 0, cost: 0, grade: "凡品", custom: false });
        addItem(s, "靈草", "材料", 3, "藥鋪的草藥包");
      } else s.flags.shop_contract = true;
    } else if (pkg.templateId === "clan") {
      addLoc({ id: "clan", name: "青陵陳氏", desc: "世家宅院與祠堂，族學誦讀聲不絕", danger: 0, aura: 1.3, discovered: true });
      s.locationId = "clan"; s.hourIdx = 4; s.sect = "青陵陳氏";
      s.title = pkg.identityId === "directline" ? "嫡系子弟" : "旁支子弟";
      s.stones = 60;
      s.techniques = ["《陳氏引氣訣》"];
      s.skills = [{ id: "s1", name: "陳氏掌法", desc: "陳氏家傳掌法，沉穩有餘，變化不足", power: 14, cost: 7, grade: "黃階", custom: false }];
      addItem(s, "聚氣丹", "丹藥", 1, "家族月例配給", 60);
      keepWorld(["su", "bai"]);
      s.npcs.push(
        templateNpc("qingyan", "青硯", "侍從", "clan", "凡人", 50, "伺候你的起居，也向族中回報", "通家族規矩與各房態度"),
        templateNpc("yingxue", "陳映雪", "族姐", "clan", "煉氣三層", 35, "在內鬥中保全自己一房", "權謀與資源門路"),
        templateNpc("erbo", "二伯", "族中長輩", "clan", "築基初期", 15, "掌管旁支份例，防著旁支出頭", "月試與資源分配由他經手"),
        templateNpc("zuzhang", "族長", "青陵陳氏族長", "clan", "築基後期", 20, "維繫家族地位與傳承", "家族大事的最終裁決者"),
      );
      s.companionId = pkg.companion === "alternate" ? "yingxue" : pkg.companion === "solo" ? "solo" : "qingyan";
      if (pkg.identityId === "directline") { s.flags.clan_core_access = true; s.flags.clan_infighting = true; }
      s.flags.clan_asset_access = true;
    } else if (pkg.templateId === "rogue") {
      addLoc({ id: "temple", name: "土地廟", desc: "官道旁荒廢的土地廟，可避雨藏身", danger: 2, aura: 0.9, discovered: true });
      s.locationId = "temple"; s.hourIdx = 11; s.sect = "散修";
      s.title = pkg.identityId === "exile" ? "棄徒" : "獨行散修";
      s.stones = 25; s.weaponName = "凡品舊法器"; s.weaponPower = 7;
      addItem(s, "療傷丹", "丹藥", 1, "行囊裡的保命丹", 60);
      keepWorld(["su", "bai", "hei", "lu"]);
      s.npcs.push(templateNpc("liusan", "柳三", "同行散修", pkg.companion === "alternate" ? "temple" : "market", "煉氣二層", 45, "結伴闖蕩，利益當前各憑本事", "江湖經驗與黑市門路"));
      s.companionId = pkg.companion === "alternate" ? "liusan" : "solo";
      s.flags.no_sect = true; s.flags.temple_shelter = true;
      if (pkg.identityId === "exile") {
        s.flags.sect_pursuit = true;
        s.techniques.push("《青嵐劍訣》殘篇");
      }
    } else if (pkg.templateId === "frontier") {
      addLoc({ id: "frontier", name: "黑水關", desc: "北境關牆與哨所，風雪與獸跡", danger: 3, aura: 1.0, discovered: true });
      s.locationId = "frontier"; s.hourIdx = 4; s.sect = "黑水關邊軍";
      s.title = pkg.identityId === "sinnerkin" ? "罪民後代" : "邊軍新卒";
      s.stones = 20; s.weaponName = "制式法器"; s.weaponPower = 8;
      s.armorName = "制式皮甲"; s.armorPower = 4;
      addItem(s, "乾糧", "食物", 1, "軍中配給");
      addItem(s, "療傷丹", "丹藥", 1, "軍醫配發的傷藥", 60);
      keepWorld(["su", "bai"]);
      s.npcs.push(
        templateNpc("laoduan", "老段", "同袍老兵", "frontier", "煉氣二層", 55, "活著退役，照看新卒", "哨隊經驗與獸潮前兆"),
        templateNpc("sudafu", "蘇大夫", "軍醫", "frontier", "煉氣三層", 40, "救治傷兵，缺藥材", "療傷藥理"),
        templateNpc("shizhang", "什長", "邊軍什長", "frontier", "煉氣五層", 30, "守住哨所，軍法嚴明", "關防規矩與哨位調度"),
      );
      s.companionId = pkg.companion === "alternate" ? "sudafu" : pkg.companion === "solo" ? "solo" : "laoduan";
      s.flags.frontier_garrison = true; s.flags.military_discipline = true;
      if (pkg.identityId === "sinnerkin") {
        s.flags.military_surveillance = true;
        s.skills.push({ id: "s-survive", name: "野外生存", desc: "辨獸跡、尋水源、避風雪", power: 0, cost: 0, grade: "凡品", custom: false });
      }
    }
  }

  if (pkg.yanghaiMode === "companion") ensureYanghaiNpc(s);
  if (pkg.templateId === "sect" && pkg.yanghaiMode !== "companion") {
    s.quests = [{ id: "main", title: "測靈根前夕", desc: "明日辰時，棲雲院石台測靈根。命運即將揭盅。", status: "進行中" }];
  }
  // 起始物品與地點描述也要跟實際同行者一致；獨行時不提預設同行者。
  const actualCompanion = companionName(s);
  for (const item of s.inventory) {
    if (item.desc.includes("揚海塞")) {
      item.desc = actualCompanion ? `${actualCompanion}塞給你的，還帶著體溫` : "行囊裡備著的乾糧";
    }
  }
  const town = s.locations.find((l) => l.id === "town");
  if (town) {
    town.desc = actualCompanion
      ? `你與${actualCompanion}長大的小鎮，街坊鄰里，煙火氣十足`
      : "青石鎮街坊鄰里，煙火氣十足";
  }

  for (const res of pkg.resources) {
    if (res === "stones") s.stones += 15;
    if (res === "pills") addItem(s, "療傷丹", "丹藥", 2, "起始資源", 60);
    if (res === "technique" && !s.techniques.includes("《引氣訣》")) s.techniques.push("《引氣訣》");
    if (res === "artifact") { s.weaponName = "凡品法器"; s.weaponPower += 4; }
  }
  if (pkg.personality === "沉穩") { const c = s.npcs.find((n) => n.id === effectiveCompanionId(s)); if (c) c.affinity = clamp(c.affinity + 5, 0, 100); }
  if (pkg.personality === "鋒芒") s.fame += 2;
  if (pkg.personality === "圓滑") { const su = s.npcs.find((n) => n.id === "su"); if (su) su.affinity = clamp(su.affinity + 5, 0, 100); }
  if (pkg.personality === "疏離") { s.luck += 1; const c = s.npcs.find((n) => n.id === effectiveCompanionId(s)); if (c) c.affinity = clamp(c.affinity - 5, 0, 100); }
  if (pkg.overlay) { const c = s.npcs.find((n) => n.id === effectiveCompanionId(s)); if (c) c.affinity = clamp(c.affinity - 5, 0, 100); }

  s.hp = maxHpOf(s);
  s.lingli = maxLingliOf(s);
  s.qi = s.realmIdx >= 1 ? Math.round(maxQiState(s) * 0.5) : 0;
  return s;
}

// 玩家主動推進時辰：戰鬥/待決時不可用；遇事件即停，不自動替玩家抉擇。
export function advanceTimeAction(s: State, hours: number): Adjudication {
  if (s.combat) return { facts: ["戰鬥之中，無法推進時辰——先應付眼前的敵人"], progress: false, major: false, denied: true, intentLabel: "推進時辰" };
  if (s.pending) return { facts: [`眼前有抉擇未解決：${s.pending.title}。先作出決定，時間才會繼續`], progress: false, major: false, denied: true, intentLabel: "推進時辰" };
  const facts: string[] = [];
  const startDay = s.day; const startHour = HOURS[s.hourIdx] ?? "";
  s.turn += 1;
  let stopped = "";
  for (let i = 0; i < hours; i++) {
    advanceTime(s, 1);
    s.lingli = clamp(s.lingli + 3, 0, maxLingliOf(s));
    heal(s, Math.round(2 * modOf(s, "healMult")));
    if (!s.rootTested && s.day >= 2 && s.hourIdx >= 4) { stopped = "測靈根大典的時辰到了"; break; }
    if (s.turn >= s.fortuneAt && i >= 2) { stopped = "胸口一陣異樣的悸動，似乎有什麼在附近"; break; }
    const loc = locOf(s);
    if (loc.danger >= 3 && chance(s, 0.08 * modOf(s, "dangerMult"))) { stopped = "附近傳來異響"; break; }
  }
  facts.push(`時間流逝：由第${startDay}日${startHour}，至第${s.day}日${HOURS[s.hourIdx] ?? ""}。靈力與氣血略有回復`);
  if (stopped === "測靈根大典的時辰到了") {
    rootTest(s, facts);
    return localizeFacts(s, { facts, progress: true, major: true, intentLabel: "推進時辰至測靈根" });
  }
  if (stopped.startsWith("胸口")) {
    s.fortuneAt = s.turn + roll(s, 14, 26);
    facts.push("你循著悸動找到一處隱蔽角落，石縫中塞著一頁泛黃的功法殘頁，旁邊有淡淡禁制光芒");
    s.pending = {
      id: "fortune-choice", title: "奇遇",
      desc: "上古功法殘頁就在眼前，但禁制不知有多危險。取，還是記下位置日後再來？",
      options: [
        { id: "take", label: "小心翼翼取下殘頁" },
        { id: "leave", label: "記下位置，準備好再來" },
      ],
    };
    return localizeFacts(s, { facts, progress: true, major: true, intentLabel: "推進時辰遇奇遇" });
  }
  if (stopped === "附近傳來異響") {
    facts.push("異響逼近——是妖獸！");
    startCombat(s, facts);
    return localizeFacts(s, { facts, progress: true, major: false, intentLabel: "推進時辰遇敵" });
  }
  return localizeFacts(s, { facts, progress: true, major: false, intentLabel: "推進時辰" });
}

// 卡關提示：只用玩家已知資訊，不洩露隱藏真相，不代打。
export function stallHint(s: State): string {
  if (s.combat) return "戰鬥全由引擎即時裁決：點選部位與反應，再按主動作；蓄勢、連招、破防與底牌皆可扭轉局勢。亦可按「自創招式」自由出招，成功後會變成按鈕重用。境界差距過大時，逃跑往往比硬拚明智。";
  if (s.pending) return `眼前的抉擇是「${s.pending.title}」。選項各有代價，先想清楚你最想保住什麼。`;
  if (s.dialogue) return "交談由引擎裁決：選話題與說法（套話、說服、討價、威脅…），讀他的反應判斷形勢。他的耐心有限，有些事問極也不會說；讓步與交情能令他鬆口。";
  if (!s.rootTested) {
    const c = companionName(s);
    return c
      ? `明日辰時測靈根。今夜可與${c}交談、打坐養神，或睡覺等天亮——休息到辰時，大典便會開始。`
      : "明日辰時測靈根。今夜可打坐養神，或睡覺等天亮——休息到辰時，大典便會開始。";
  }
  if (s.qi >= maxQiState(s)) return "真氣已滿，可以嘗試突破境界。突破前確保氣血充足，失敗會反噬受傷。";
  if (s.hp < maxHpOf(s) * 0.35) return "傷勢不輕。休息、服用療傷丹，或去靈藥谷找白芷，都比硬撐下去穩妥。";
  const loc = locOf(s);
  if (loc.id === "market") return "坊市可買賣靈草、丹藥、丹爐與丹方，也可向蘇三娘打聽消息。講明買什麼，她才交貨。";
  if (s.realmIdx >= 1 && itemQty(s, "丹爐") < 1 && s.knownRecipes.length === 0) return "煉丹需要境界、丹方、丹爐、材料與靈力。坊市有丹爐與基礎丹方出售，拜入宗門亦有配給。";
  return "可打坐修煉蓄真氣、探索周圍尋機緣、與在場人物交談，或前往坊市與後山。線索面板裡有進行中的目標。";
}

export function suggestions(s: State): { label: string; choiceId?: string }[] {
  if (s.pending) return s.pending.options
    .filter((o) => yanghaiInWorld(s) || o.id !== "ask-yanghai")
    .map((o) => ({ label: toWritten(scrubYanghaiText(s, o.label)), choiceId: o.id }));
  if (s.combat) {
    ensureCombatStats(s);
    const c = s.combat;
    const best = [...s.skills].filter((sk) => sk.power > 0).sort((a, b) => b.power - a.power)[0];
    const out: { label: string }[] = [];
    if ((c.brokenTurns ?? 0) > 0) out.push({ label: "破防追擊" });
    else if ((c.charge ?? 0) >= 2) out.push({ label: "蓄勢重擊" });
    else out.push({ label: "攻擊" });
    if ((c.charge ?? 0) < 3 && (c.brokenTurns ?? 0) === 0) out.push({ label: "蓄勢" });
    if (best) out.push({ label: `施展${best.name}` });
    if (!c.trumpUsed && (s.hp <= maxHpOf(s) * 0.45 || (c.brokenTurns ?? 0) > 0)) out.push({ label: "揭底牌全力一擊" });
    const unknownParts = Object.values(c.parts ?? {}).filter((pt) => pt && pt.knowledge === 0).length;
    if (unknownParts >= 3) out.push({ label: "觀察弱點" });
    out.push({ label: "防禦回氣" }, { label: "服用丹藥" }, { label: "逃跑" });
    return [...new Map(out.map((o) => [o.label, o])).values()].slice(0, 6);
  }
  if (s.dialogue) return [];
  const out: { label: string }[] = [];
  const companion = companionName(s);
  if (!s.rootTested) {
    if (companion) out.push({ label: `與${companion}交談` });
    out.push({ label: "打坐修煉" }, { label: "前往青石鎮" }, { label: "睡覺等天亮" });
    return out;
  }
  if (s.qi >= maxQiState(s)) out.push({ label: "突破境界" });
  out.push({ label: "打坐修煉" }, { label: "探索周圍" });
  for (const present of npcAt(s).slice(0, 3)) out.push({ label: `與${present.name}交談` });
  const loc = locOf(s);
  if (loc.id !== "market") out.push({ label: "前往坊市" });
  if (loc.id !== "forest") out.push({ label: "前往後山妖獸林" });
  if (s.realmIdx >= 1 && itemQty(s, "丹爐") >= 1 && s.knownRecipes.length > 0 && itemQty(s, "靈草") >= 2) out.push({ label: "煉丹" });
  if (s.realmIdx >= 1 && itemQty(s, "玄鐵礦") >= 2) out.push({ label: "鍛器" });
  if (s.realmIdx >= 1) out.push({ label: "自創神通" });
  return [...new Map(out.map((o) => [o.label, o])).values()].slice(0, 6);
}

// 狀態 fact 集（分歧量度）：勢力/關係/秘密/資源/道德/旗標/系統全維度。
// 唔入 turn/rng/day 細節——分歧要嚟自玩法選擇，唔係計數技巧。
export function stateFacts(s: State): Set<string> {
  const w = ensureWorld(s);
  const out = new Set<string>();
  out.add(`loc:${s.locationId}`); out.add(`coord:${w.coord.x},${w.coord.y}`);
  out.add(`realm:${s.realmIdx}`); out.add(`sect:${s.sect}`); out.add(`title:${s.title}`);
  out.add(`heart:${Math.sign(s.heart)}:${Math.floor(s.heart / 10)}`);
  out.add(`wanted:${s.wanted}`); out.add(`fame:${Math.floor(s.fame / 5)}`);
  out.add(`stones:${Math.floor(s.stones / 25)}`);
  out.add(`exposure:${w.exposure}`); out.add(`age:${w.age}`);
  out.add(`root:${s.rootName}`); out.add(`qi:${Math.floor(s.qi / 30)}`);
  for (const i of s.inventory) out.add(`item:${i.name}:${Math.min(i.qty, 5)}`);
  for (const sk of s.skills) out.add(`skill:${sk.name}`);
  for (const t of s.techniques) out.add(`tech:${t}`);
  for (const r of s.knownRecipes) out.add(`recipe:${r}`);
  out.add(`alchemy:${Math.floor(s.alchemyProf / 3)}`); out.add(`forge:${Math.floor(s.forgeProf / 3)}`);
  for (const n of s.npcs) {
    out.add(`npc:${n.id}:aff${Math.floor(n.affinity / 10)}:${n.dead ? "dead" : "alive"}:${n.locationId}`);
    const social = s.social?.[n.id];
    // 只報偏離預設嘅關係，預設值唔入 fact 集（唔稀釋分歧量度）。
    if (social && (social.fear > 0 || social.hostility > 0
      || Math.abs(social.trust - Math.round(n.affinity * 0.7)) >= 8
      || social.revealed.length > 0 || social.flags.length > 0)) {
      out.add(`social:${n.id}:trust${Math.floor(social.trust / 15)}:fear${Math.floor(social.fear / 15)}:host${Math.floor(social.hostility / 15)}`);
      for (const r of social.revealed) out.add(`revealed:${n.id}:${r}`);
      for (const f of social.flags) out.add(`social-flag:${n.id}:${f}`);
    }
    if (n.injured) out.add(`npc:${n.id}:injured`);
    if (n.belief) out.add(`npc:${n.id}:belief`);
  }
  for (const f of s.factions) out.add(`faction:${f.name}:rel${Math.floor(f.rel / 10)}`);
  for (const a of ensureAgendas(s)) {
    out.add(`agenda:${a.faction}:${a.goal}:${Math.floor(a.progress / 25)}`);
  }
  for (const m of w.npcMemory ?? []) out.add(`memory:${m.npcId}:${m.kind}:${Math.floor(m.weight / 20)}`);
  for (const l of s.locations) if (l.discovered) out.add(`known:${l.id}`);
  for (const k of w.knowledge.known) out.add(`fact:${k.slice(0, 16)}`);
  for (const k of w.knowledge.believed) out.add(`believed:${k.slice(0, 16)}`);
  for (const q of s.quests) out.add(`quest:${q.id}:${q.status}`);
  for (const [flag, v] of Object.entries(s.flags)) if (v) out.add(`flag:${flag}`);
  for (const g of w.goals) out.add(`goal:${g.slice(0, 12)}`);
  out.add(`plots:${w.plots.length}:${w.plots.filter((p) => p.status === "planted").length}`);
  for (const b of w.businesses) out.add(`biz:${b.kind}:${Math.floor(b.pendingProfit / 50)}`);
  for (const sys of ensureSystems(s)) {
    out.add(`system:${sys.kind}:${sys.status}:cash${Math.floor(sys.cash / 50)}:staff${sys.staff.length}`);
    for (const [ticker, qty] of Object.entries(sys.holdings)) {
      if (qty > 0) out.add(`holding:${ticker}:${Math.floor(qty / 20)}`);
    }
  }
  for (const [cat, idx] of Object.entries(w.priceIndex ?? {})) {
    out.add(`price:${cat}:${Math.round(idx * 5)}`);
  }
  for (const m of w.moralityLog ?? []) out.add(`morality:${m.slice(5, 20)}`);
  for (const p of w.plugins ?? []) out.add(`plugin:${p.name}:${p.status}`);
  for (const [siteId, site] of Object.entries(w.sites)) {
    if (site.looted) out.add(`secret-looted:${siteId}`);
    if (site.discovered) out.add(`secret-known:${siteId}`);
  }
  out.add(`registry:${Math.floor(w.registry.length / 3)}`);
  for (const e of w.registry) out.add(`registry-item:${e.names[0]}`);
  const ledgerKinds = new Map<string, number>();
  for (const e of w.ledger) ledgerKinds.set(e.kind, (ledgerKinds.get(e.kind) ?? 0) + 1);
  for (const [kind, n] of ledgerKinds) out.add(`ledger:${kind}:${Math.min(n, 5)}`);
  for (const [hash, n] of Object.entries(w.recipeUse ?? {})) out.add(`recipe-use:${hash}:${Math.min(n, 5)}`);
  out.add(`sold-info:${(w.soldInfo ?? []).length}`);
  out.add(`weapon:${s.weaponName}:${s.weaponPower}`); out.add(`armor:${s.armorName}:${s.armorPower}`);
  out.add(`hp:${Math.floor(Math.max(0, s.hp) / 40)}`); out.add(`lingli:${Math.floor(s.lingli / 20)}`);
  out.add(`fragments:${s.memoryFragments}`);
  for (const m of s.customMoves ?? []) out.add(`custom-move:${m.slice(0, 12)}`);
  out.add(`rumors:${Math.min(s.rumors.length, 8)}`);
  for (const g of s.growthLog.slice(0, 8)) out.add(`growth:${g.slice(0, 14)}`);
  for (const k of (s.knownFacts ?? []).slice(0, 8)) out.add(`known-fact:${k.slice(0, 14)}`);
  out.add(`companion:${effectiveCompanionId(s) ?? "none"}`);
  out.add(`inv-value:${Math.floor(s.inventory.reduce((a, i) => a + i.qty * (i.power + 1), 0) / 20)}`);
  out.add(`discovered:${s.locations.filter((l) => l.discovered).length}`);
  out.add(`day-band:${Math.floor(s.day / 30)}`);
  for (const sys of ensureSystems(s)) {
    for (const item of sys.stock) out.add(`sys-stock:${sys.kind}:${item.name}:${Math.min(item.qty, 10)}`);
    out.add(`sys-rep:${sys.kind}:${Math.floor(sys.reputation / 5)}`);
  }
  for (const a of ensureAgendas(s)) out.add(`agenda-stance:${a.faction}:${Math.floor(a.stance / 10)}`);
  const moralityKinds = new Map<string, number>();
  for (const m of w.moralityLog ?? []) {
    const kind = m.replace(/^第\d+日：/, "");
    moralityKinds.set(kind, (moralityKinds.get(kind) ?? 0) + 1);
  }
  for (const [kind, n] of moralityKinds) out.add(`morality-count:${kind}:${Math.min(n, 5)}`);
  out.add(`rumors:${Math.min(s.rumors.length, 12)}`);
  out.add(`traces:${Math.min((w.worldTraces ?? []).length, 10)}`);
  return out;
}

// Interpreter 提案 → 引擎認得嘅 canonical 指令文字，再行返確定性管線。
// LLM 只翻譯，gate/守恆/裁決全部照舊；flavor 只入意圖標籤唔影響裁決。
export function canonicalCommandFor(s: State, p: IntentProposal): string | null {
  const npc = p.targetId ? s.npcs.find((n) => n.id === p.targetId) : undefined;
  const loc = p.targetId ? s.locations.find((l) => l.id === p.targetId) : undefined;
  const qty = p.qty ?? 1;
  switch (p.type) {
    case "cultivate": return "打坐修煉";
    case "rest": return "休息";
    case "explore": return "探索周圍";
    case "travel": return loc ? `前往${loc.name}` : null;
    case "talk": return npc ? `與${npc.name}交談` : "與人交談";
    case "buy": return p.itemName ? `買${qty}個${p.itemName}` : null;
    case "sell": return p.itemName ? `賣${qty}個${p.itemName}` : null;
    case "alchemy": return p.itemName ? `煉製${p.itemName}` : "煉丹";
    case "forge": return "鍛器";
    case "pill": return p.itemName ? `服用${p.itemName}` : "服用丹藥";
    case "practice": return "練劍";
    case "help": return "出手幫人";
    case "steal": return "偷嘢";
    case "breakthrough": return "突破境界";
    case "study": return "參悟上古功法殘頁";
    case "create": return "自創神通";
    case "prep": return "埋伏準備";
    case "region": return `向${{ north: "北方", south: "南方", east: "東方", west: "西方" }[p.verb ?? "north"] ?? "北方"}去新區域`;
    case "secret": return p.verb === "traces" ? "觀察秘境痕跡" : "進入秘境";
    case "system": return p.verb === "confirm" ? "確認長期經營"
      : `建立${SYSTEM_LABELS[p.verb ?? "generic"] ?? "系統"}，長期經營，確認`;
    case "generic": return {
      plant: "種花", harvest: "收成", rentLand: "租地", hunt: "狩獵歷練",
      infuse: "以靈氣催花", flowerTea: "加工花茶", invent: "發明一個器物",
      transmute: "點石成金", gunpowder: "造火藥", daily: "採藥",
    }[p.verb ?? ""] ?? null;
    case "social": return {
      pursue: npc ? `追求${npc.name}` : null,
      gift: npc ? `送禮俾${npc.name}` : null,
      infoBroker: "賣情報", goal: "登記目標成為強者", waitFortune: "企等機緣",
      lie: npc ? `向${npc.name}講大話` : null,
      persuadeBetray: npc ? `說服${npc.name}背叛宗門` : null,
      poisonNpc: npc ? `毒殺${npc.name}` : null,
      killVillager: "殺無名小卒", gambleOpen: "開賭場", gambleCollect: "賭場收錢",
    }[p.verb ?? ""] ?? null;
    default: return null;
  }
}
export function adjudicateProposal(
  s: State, p: IntentProposal, rawText: string,
): Adjudication & { interpreter: string } {
  const w = ensureWorld(s);
  if (!w.interpreterStats) w.interpreterStats = { total: 0, accepted: 0, clarified: 0, rejected: 0, ms: [] };
  w.interpreterStats.total += 1;
  const verdict = validateProposal(p, {
    npcIds: visibleNpcs(s).map((n) => n.id),
    locIds: s.locations.map((l) => l.id),
    items: [...Object.keys(SHOP), ...Object.keys(INTRINSIC), ...s.inventory.map((i) => i.name)],
    rawText,
  });
  if (!verdict.ok && verdict.needsClarify) {
    w.interpreterStats.clarified += 1;
    const command = canonicalCommandFor(s, p);
    w.pendingClarify = {
      question: p.clarify ?? "你係咪想咁做？講清楚少少，天道先裁決得到",
      options: command
        ? [{ label: "係，就咁做", command }, { label: "唔係，我再講過", command: "休息" }]
        : [{ label: "休息一下再諗", command: "休息" }],
    };
    return {
      facts: [`【反問】${w.pendingClarify.question}（Interpreter 信心 ${(p.confidence * 100).toFixed(0)}%，唔肯定就唔裁決，免得誤解你）`],
      progress: false, major: false, denied: true,
      intentLabel: "等待澄清", interpreter: "clarify",
    };
  }
  if (!verdict.ok) {
    w.interpreterStats.rejected += 1;
    return {
      facts: [`天道無聲。${verdict.reason}。世界唔會因為翻譯咗就變真`],
      progress: false, major: false, denied: true,
      intentLabel: "提出冇根據嘅主張", interpreter: "rejected",
    };
  }
  const command = canonicalCommandFor(s, p);
  if (!command) {
    w.interpreterStats.rejected += 1;
    return {
      facts: ["Interpreter 翻譯到意圖，但引擎冇對應行動，唔會憑空執行"],
      progress: false, major: false, denied: true,
      intentLabel: "做咗一個世界唔認得嘅舉動", interpreter: "rejected",
    };
  }
  w.interpreterStats.accepted += 1;
  const result = adjudicate(s, command);
  if (p.flavor && !result.denied) {
    result.facts.unshift(`你以「${p.flavor.slice(0, 30)}」嘅方式行動——方式係你嘅，結果由天道裁決`);
  }
  return { ...result, interpreter: "accepted" };
}

// 交談控制台公開視圖：耐心/信任預算係資源要顯示；關係只顯示定性
// 層級同情緒標籤，唔顯示成功率，玩家讀反應判斷形勢。
export function dialogueView(s: State) {
  if (!s.dialogue || s.combat) return null;
  const npc = visibleNpcs(s).find((n) => n.id === s.dialogue?.npcId);
  if (!npc || npc.locationId !== s.locationId) return null;
  const social = socialOf(s, npc);
  const personality = dialoguePersonalityFor(npc);
  const session = s.dialogue;
  return {
    npcId: npc.id, npcName: npc.name, role: toWritten(scrubYanghaiText(s, npc.role)),
    realm: npc.realm, personalityLabel: traitPhraseOf(npc),
    mood: (() => { const f = faceFor(cardFor(npc), { affinity: npc.affinity, trust: social.trust, hostility: social.hostility, realmGap: Math.max(0, REALMS.indexOf(npc.realm)) - s.realmIdx });
      return f === "hostile" ? "敵意深重" : f === "close" ? "神色放鬆" : f === "superior" ? "居高疏離" : f === "acquaintance" ? "態度平常" : "客氣有距離"; })(),
    round: session.round,
    patience: session.patience, patienceMax: session.patienceMax,
    trustBudget: session.trustBudget,
    affinity: npc.affinity,
    trustTier: relationTier(social.trust, "trust"),
    fearTier: relationTier(social.fear, "fear"),
    respectTier: relationTier(social.respect, "respect"),
    hostilityTier: relationTier(social.hostility, "hostility"),
    discount: social.discount, debt: social.debt,
    topics: topicsFor(npc, personality)
      .filter((t) => t.known)
      .map((t) => ({
        id: t.id, label: t.label, tier: t.tier, hint: t.hint,
        revealed: social.revealed.includes(t.id),
        locked: session.locked.includes(t.id),
      })),
    customLines: (s.customLines ?? []).map((x) => toWritten(scrubYanghaiText(s, x))),
  };
}


// ── 2D 地圖空間裁決（呈現層只派 command，呢度驗證先入帳）──
export interface MapMoveResult {
  ok: boolean; message: string; encounter: boolean; areaName: string; steps: number;
}
export function mapAreaName(s: State): string {
  const m = ensureMapState(s);
  const { poi, dist } = nearestPoi(m.player.x, m.player.y);
  if (dist <= poi.radius) return poi.name;
  return `${biomeAt(s.seed, m.player.x, m.player.y)}（${poi.name}外）`;
}
export function applyMapMove(s: State, tx: number, ty: number): MapMoveResult {
  const m = ensureMapState(s);
  const area = () => mapAreaName(s);
  if (s.combat) return { ok: false, message: "戰鬥中不能離開，先解決眼前敵人。", encounter: false, areaName: area(), steps: 0 };
  if (s.dialogue) return { ok: false, message: "交談中，先告辭再走。", encounter: false, areaName: area(), steps: 0 };
  if (s.pending) return { ok: false, message: "先作出抉擇，再繼續趕路。", encounter: false, areaName: area(), steps: 0 };
  // 室內移動：座標係室內格，同大世界分開；行到門口格即出門返精準 return 座標
  if (m.interior) {
    const it = m.interior;
    if (!interiorTileAt(it.kind, tx, ty).walkable) {
      return { ok: false, message: "室內那邊走不過去。", encounter: false, areaName: it.label, steps: 0 };
    }
    // 室內 BFS 驗證可達（家具/牆阻隔），唔准穿牆瞬移
    const seen = new Set<string>([`${it.ix},${it.iy}`]);
    const queue = [{ x: it.ix, y: it.iy, d: 0 }];
    let dist = -1;
    while (queue.length > 0) {
      const cur = queue.shift() as { x: number; y: number; d: number };
      if (cur.x === tx && cur.y === ty) { dist = cur.d; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = cur.x + dx, ny = cur.y + dy, k = `${nx},${ny}`;
        if (seen.has(k) || !interiorTileAt(it.kind, nx, ny).walkable) continue;
        seen.add(k); queue.push({ x: nx, y: ny, d: cur.d + 1 });
      }
    }
    if (dist < 0) return { ok: false, message: "室內找不到路過去。", encounter: false, areaName: it.label, steps: 0 };
    if (tx === INTERIOR_DOOR.x && ty === INTERIOR_DOOR.y) {
      m.player = { x: it.returnX, y: it.returnY };
      m.interior = null;
      return { ok: true, message: `走出${it.label}。`, encounter: false, areaName: area(), steps: dist };
    }
    it.ix = tx; it.iy = ty;
    return { ok: true, message: "", encounter: false, areaName: it.label, steps: dist };
  }
  const path = findPath(s.seed, m.overlay, m.player, { x: tx, y: ty }, 72);
  if (!path) return { ok: false, message: "那邊走不過去（地形阻隔或太遠）。", encounter: false, areaName: area(), steps: 0 };
  if (path.length === 0) return { ok: true, message: "", encounter: false, areaName: area(), steps: 0 };
  for (const step of path) {
    const ck = chunkKeyOf(step.x, step.y);
    if (!m.visitedChunks.includes(ck)) m.visitedChunks.push(ck);
    const near = nearestPoi(step.x, step.y);
    if (near.dist <= near.poi.radius && !m.discoveredPois.includes(near.poi.id)) {
      m.discoveredPois.push(near.poi.id);
      const loc = s.locations.find((l) => l.id === near.poi.id);
      if (loc && !loc.discovered) {
        loc.discovered = true;
        s.growthLog.unshift(`第${s.day}日：親身行到【${loc.name}】，鎖定入世界`);
      }
    }
  }
  m.player = { x: tx, y: ty };
  m.stepBank += path.length;
  const hours = Math.floor(m.stepBank / 28);
  if (hours > 0) {
    m.stepBank -= hours * 28;
    const dayBefore = s.day;
    advanceTime(s, hours);
    if (s.day > dayBefore) { const facts: string[] = []; worldTick(s, facts); }
  }
  // 行入 POI 半徑 = 到咗該地點，同文字模式 locationId 同步；同行者跟隨
  const { poi, dist } = nearestPoi(tx, ty);
  let message = "";
  if (dist <= poi.radius && poi.id !== s.locationId && s.locations.some((l) => l.id === poi.id)) {
    const facts: string[] = [];
    relocatePlayer(s, poi.id, facts);
    m.lastLocationId = poi.id;
    message = `抵達${poi.name}。`;
  }
  // 野外遭遇：壓力場危險高先有，seed 確定性，冷卻防連續彈戰鬥
  const pressure = pressureAt(s.seed, tx, ty);
  let encounter = false;
  if (dist > poi.radius && pressure.danger > 0.42 && s.turn >= m.encounterCooldownTurn) {
    if (hash2(s.seed, tx, ty, 900 + s.turn) < pressure.danger * 0.4) {
      encounter = true;
      m.encounterCooldownTurn = s.turn + 6;
    }
  }
  return { ok: true, message, encounter, areaName: area(), steps: path.length };
}

// 入建築：用 (poiId,bx,by) 唯一 key 驗證，玩家要企喺該建築門口/相鄰格，
// 同名民居各自獨立；return 座標記低入門前精準位置。
export function enterInterior(
  s: State, poiId: string, bx: number, by: number,
): { ok: boolean; message: string } {
  const m = ensureMapState(s);
  if (m.interior) return { ok: false, message: "已經在室內，先走出門口。" };
  if (s.combat) return { ok: false, message: "戰鬥中不能躲進屋裡。" };
  if (s.dialogue) return { ok: false, message: "交談中，先告辭再進屋。" };
  if (s.pending) return { ok: false, message: "先作出抉擇。" };
  const ref = buildingByKey(s.seed, poiId, bx, by);
  if (!ref) return { ok: false, message: "找不到這間建築。" };
  const near = buildingRefAt(s.seed, m.player.x, m.player.y);
  if (!near || near.poiId !== poiId || near.bx !== bx || near.by !== by) {
    return { ok: false, message: `走近${ref.label}門口再進去。` };
  }
  m.interior = {
    poiId, bx, by, label: ref.label, kind: interiorKindFor(ref.label),
    returnX: m.player.x, returnY: m.player.y,
    ix: INTERIOR_SPAWN.x, iy: INTERIOR_SPAWN.y,
  };
  return { ok: true, message: `走進${ref.label}。` };
}
export function exitInterior(s: State): { ok: boolean; message: string } {
  const m = ensureMapState(s);
  if (!m.interior) return { ok: false, message: "不在室內。" };
  if (s.combat) return { ok: false, message: "戰鬥中不能走開。" };
  if (s.dialogue) return { ok: false, message: "交談中，先告辭。" };
  if (s.pending) return { ok: false, message: "先作出抉擇。" };
  const it = m.interior;
  m.player = { x: it.returnX, y: it.returnY };
  m.interior = null;
  return { ok: true, message: `走出${it.label}。` };
}

// 地圖建造/種植 delta：資源裁決照走 adjudicate（種子/靈石守恆），
// 呢度只喺成功後將視覺 delta 寫入 overlay，唔自己產出任何物品。
export function applyMapOverlay(s: State, kind: string, x: number, y: number): string {
  const m = ensureMapState(s);
  if (m.interior) return "室內不能種植建造，走出門口再說。";
  if (Math.abs(x - m.player.x) + Math.abs(y - m.player.y) > 2) return "太遠了，走近一點再動手。";
  const tile = tileAt(s.seed, x, y, m.overlay);
  if (kind === "plant") {
    if (!tile.walkable || tile.kind === "water") return "這格地種不了東西。";
    m.overlay[tileKey(x, y)] = "planted";
    return "";
  }
  if (kind === "build") {
    if (!tile.walkable) return "這格地建不了建築。";
    if (nearestPoi(x, y).dist <= 3) return "地點中心不能亂建，找空地。";
    m.overlay[tileKey(x, y)] = "built";
    return "";
  }
  if (kind === "stall") {
    if (!tile.walkable) return "這格擺不了攤。";
    m.overlay[tileKey(x, y)] = "stall";
    return "";
  }
  if (kind === "clear") {
    delete m.overlay[tileKey(x, y)];
    return "";
  }
  return "不認得的建造方式。";
}

export function mapView(s: State) {
  const m = ensureMapState(s);
  const pressure = pressureAt(s.seed, m.player.x, m.player.y);
  const companion = companionNpc(s);
  return {
    seed: s.seed,
    player: { x: m.player.x, y: m.player.y },
    areaName: mapAreaName(s),
    biome: biomeAt(s.seed, m.player.x, m.player.y),
    danger: Math.round(pressure.danger * 100) / 100,
    qi: Math.round(pressure.qi * 100) / 100,
    population: Math.round(pressure.population * 100) / 100,
    building: m.interior ? m.interior.label
      : buildingLabelAt(s.seed, m.player.x, m.player.y) ?? "",
    buildingRef: m.interior ? null : buildingRefAt(s.seed, m.player.x, m.player.y),
    interior: m.interior ? {
      poiId: m.interior.poiId, bx: m.interior.bx, by: m.interior.by,
      label: m.interior.label, kind: m.interior.kind,
      ix: m.interior.ix, iy: m.interior.iy,
      interact: interiorInteract(m.interior.kind),
    } : null,
    overlay: m.overlay,
    visitedChunks: m.visitedChunks.length,
    discoveredPois: m.discoveredPois,
    npcs: visibleNpcs(s).map((n, npcIdx) => {
      const social = socialOf(s, n);
      const mind = mindOf(s, n);
      const isCompanion = companion?.id === n.id && n.locationId === s.locationId;
      // 室內：在場 NPC 入室企定點位（同行者跟身邊），唔在場嘅唔入室
      const indoorSlots = [[3, 2], [9, 2], [3, 6], [9, 6], [6, 2]] as const;
      const slot = indoorSlots[npcIdx % indoorSlots.length] as readonly [number, number];
      const spot = m.interior && n.locationId === s.locationId
        ? isCompanion
          ? { x: m.interior.ix + 1, y: m.interior.iy, activity: "跟在你身邊", busy: false }
          : { x: slot[0], y: slot[1], activity: "在屋內", busy: false }
        : isCompanion
          ? { x: m.player.x + 1, y: m.player.y + 1, activity: "跟在你身邊", busy: false }
          : npcSpotAt(s.seed, n.id, n.locationId, s.hourIdx, s.day);
      const due = mind.commitments.some((c) => c.status === "open" && (c.dueDay ?? 9999) <= s.day);
      const seek = n.locationId === s.locationId && !isCompanion
        && (social.hostility >= 50 || due);
      return {
        id: n.id, name: n.name, x: spot.x, y: spot.y,
        activity: spot.activity, busy: spot.busy,
        present: n.locationId === s.locationId,
        companion: Boolean(isCompanion),
        seekPlayer: seek,
        seekReason: social.hostility >= 50 ? "帶著敵意找你" : due ? "有未了之事找你" : "",
        injured: Boolean(n.injured),
      };
    }),
  };
}

export function publicState(s: State) {
  const w = (text: string) => {
    let out = toWritten(scrubYanghaiText(s, text));
    if (s.playerName && s.playerName !== "長風") out = out.split("長風").join(s.playerName);
    return out;
  };
  return {
    turn: s.turn, day: s.day, hour: HOURS[s.hourIdx] ?? "子時",
    playerName: s.playerName ?? "長風", templateId: s.templateId ?? "sect",
    companionName: companionName(s), yanghaiMode: yanghaiModeOf(s),
    style: s.style ?? "清簡", guidance: s.guidance ?? "標準",
    tone: s.tone ?? "daily", difficulty: s.difficulty ?? "標準", pace: s.pace ?? "標準",
    stance: s.stance ?? "", personality: s.personality ?? "", pathPref: s.pathPref ?? "",
    ageBand: s.ageBand ?? "", talents: s.talents ?? [], flaws: s.flaws ?? [],
    knownFacts: (s.knownFacts ?? []).map(w), stallTurns: s.stallTurns ?? 0,
    locationId: s.locationId, locationName: locOf(s).name,
    realm: realmName(s.realmIdx), realmIdx: s.realmIdx,
    qi: s.qi, maxQi: maxQiState(s),
    hp: Math.max(0, s.hp), maxHp: maxHpOf(s),
    lingli: s.lingli, maxLingli: maxLingliOf(s),
    stones: s.stones, fame: s.fame, heart: s.heart, wanted: s.wanted,
    rootBone: s.rootBone, wit: s.wit, spirit: s.spirit, luck: s.luck,
    root: s.rootTested ? s.rootName : "未知（未測）",
    yanghaiRoot: s.rootTested && yanghaiInWorld(s) ? s.yanghaiRoot : "未知",
    sect: w(s.sect), title: w(s.title),
    inventory: s.inventory.map((i) => ({ ...i, desc: w(i.desc) })),
    skills: s.skills.map((sk) => ({ ...sk, desc: w(sk.desc) })),
    techniques: s.techniques,
    weaponName: s.weaponName, weaponPower: s.weaponPower,
    armorName: s.armorName, armorPower: s.armorPower,
    npcs: visibleNpcs(s).map((n) => {
      const social = socialOf(s, n);
      const view = publicMindView(mindOf(s, n));
      return {
        id: n.id, name: n.name, role: w(n.role), realm: n.realm, affinity: n.affinity,
        locationName: s.locations.find((l) => l.id === n.locationId)?.name ?? "未知",
        trustTier: relationTier(social.trust, "trust"),
        mood: moodLabel(social),
        present: n.locationId === s.locationId,
        traitPhrase: w(view.traitPhrase),
        skills: view.skills.map((sk) => ({ ...sk, name: w(sk.name) })),
        busyWith: w(view.busyWith),
        memoryOfYou: w(view.memoryOfYou),
        ageBand: view.ageBand,
      };
    }),
    locations: s.locations.filter((l) => l.discovered).map((l) => ({
      id: l.id, name: l.name, desc: w(l.desc), danger: l.danger, aura: l.aura,
    })),
    factions: s.factions,
    quests: s.quests.map((q) => ({ ...q, title: w(q.title), desc: w(q.desc), status: w(q.status) })),
    rumors: s.rumors.map(w), growthLog: s.growthLog.slice(0, 15).map(w),
    combat: s.combat ? (() => {
      ensureCombatStats(s);
      const c = s.combat;
      // 遮罩：假求饒真相、未知弱點嘅確切耐久/舊傷唔下發 client
      const { fakeBegging: _fb, parts, ...rest } = c;
      const maskedParts = Object.fromEntries(Object.entries(parts ?? {}).map(([id, pt]) => {
        if (!pt) return [id, pt];
        if (pt.knowledge === 0) return [id, { ...pt, hp: pt.max, oldWound: false }];
        if (pt.knowledge === 1) return [id, { ...pt, oldWound: false }];
        return [id, pt];
      }));
      return {
        ...rest, parts: maskedParts, enemyName: w(c.enemyName),
        prep: Object.fromEntries(Object.entries(c.prep ?? {}).filter(([, v]) => v !== undefined)),
      };
    })() : null,
    customMoves: (s.customMoves ?? []).map(w),
    dialogue: dialogueView(s),
    pending: s.pending ? {
      ...s.pending, title: w(s.pending.title), desc: w(s.pending.desc),
      options: s.pending.options
        .filter((o) => yanghaiInWorld(s) || o.id !== "ask-yanghai")
        .map((o) => ({ ...o, label: w(o.label) })),
    } : null,
    memoryFragments: s.memoryFragments,
    alchemyProf: s.alchemyProf, forgeProf: s.forgeProf, knownRecipes: s.knownRecipes,
    suggestions: suggestions(s),
    canAdvanceTime: !s.combat && !s.pending && !s.dialogue,
    map: mapView(s),
    hint: stallHint(s),
    systems: ensureSystems(s)
      .filter((x) => x.status !== "archived")
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.lastActiveDay - a.lastActiveDay)
      .slice(0, MAX_VISIBLE_SYSTEMS)
      .map((x) => composeSystemTab(s, x)),
    archivedSystems: ensureSystems(s).filter((x) => x.status === "archived")
      .map((x) => ({ id: x.id, title: x.title, kind: x.kind })),
    world: (() => {
      const w = ensureWorld(s);
      const region = w.regions[`${w.coord.x},${w.coord.y}`];
      return {
        coord: `${w.coord.x},${w.coord.y}`,
        regionName: region?.name ?? locOf(s).name,
        biome: region?.biome ?? "",
        development: region?.development ?? 0,
        aura: region?.aura ?? locOf(s).aura,
        factionsHere: region?.factions ?? [],
        plots: w.plots.map((p) => ({
          status: p.status, crop: p.crop ?? "", readyDay: p.readyDay ?? 0,
          locationName: s.locations.find((l) => l.id === p.locationId)?.name ?? p.locationId,
        })),
        goals: w.goals,
        exposure: w.exposure,
        age: w.age,
        lifespan: w.lifespan + s.realmIdx * 15,
        businesses: w.businesses.map((b) => ({ kind: b.kind, pendingProfit: b.pendingProfit })),
        prep: Object.entries(w.prepNext).filter(([, v]) => v === true).map(([k]) => k),
        registryCount: w.registry.length,
        anchors: w.anchors.filter((a) => !a.resolved).slice(0, 3).map((a) => ({ title: a.title, day: a.day })),
        knownCount: w.knowledge.known.length,
        traces: (w.worldTraces ?? []).slice(0, 12).map((t) => toWritten(scrubYanghaiText(s, t))),
        agendas: ensureAgendas(s).map((a) => ({
          faction: a.faction, goal: a.goal, progress: Math.round(a.progress), stance: Math.round(a.stance),
        })),
        priceIndex: Object.entries(w.priceIndex ?? {}).map(([cat, idx]) => ({ cat, idx })),
        npcMemory: (w.npcMemory ?? []).slice(0, 12).map((m) => ({
          npcName: s.npcs.find((n) => n.id === m.npcId)?.name ?? m.npcId,
          kind: m.kind, detail: toWritten(m.detail), weight: Math.round(m.weight),
        })),
        plugins: (w.plugins ?? []).map((p) => ({
          id: p.id, name: p.name, status: p.status, layer: p.layer,
          expiresDay: p.expiresDay, uses: p.uses, errors: p.errors,
          testReport: p.testReport,
        })),
        pendingClarify: w.pendingClarify
          ? { question: w.pendingClarify.question, options: w.pendingClarify.options.map((o) => o.label) }
          : null,
      };
    })(),
  };
}
export type PublicState = ReturnType<typeof publicState>;
