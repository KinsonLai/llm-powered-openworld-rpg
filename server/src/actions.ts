import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq, gt, isNull } from "drizzle-orm";
import * as schema from "./schema";
import {
  adjudicate, adjudicateProposal, advanceTimeAction, applyMapMove, applyMapOverlay, enterInterior, exitInterior, clampEffectVector, companionName, director, ensureWorld, locOf,
  maxHpOf, maxLingliOf, maxQiState, newGameFromPackage, normalizeState, parseCombatAction, parseIntent, publicState,
  realmName, relationTier, scrubYanghaiText, runSystemCommand, setYanghaiMode, socialOf, toWritten, validateNarrationBlocks, visibleNpcs,
  yanghaiInWorld, yanghaiModeOf,
  type EffectVector, type PartId, type ReactionType, type State,
} from "./engine";
import { INTERPRETER_TYPES, INTERPRETER_VERBS, latencyStats, type IntentProposal } from "./evolution";
import {
  PRESETS, openingFor, parseBackground, templateOf, validatePackage, yanghaiModeLabel,
  type StartPackage, type YanghaiMode,
} from "./catalog";
import {
  DEEPSEEK_MODEL, DEEPSEEK_URL, DeepSeekError, callDeepSeek, decryptApiKey,
  encryptApiKey, newMasterKeyB64, parseJsonContent,
} from "./deepseek";
import { moodLabel } from "./dialogue";
import { mindConstraint } from "./npc";
import { mindOf } from "./engine";
import { cardFor, faceFor, personaConstraint } from "./persona";

const itemSchema = z.object({
  id: z.string(), name: z.string(), kind: z.string(), qty: z.number(),
  desc: z.string(), power: z.number(),
  canonicalKey: z.string().optional(), tier: z.number().optional(),
  durability: z.number().optional(), attunement: z.number().optional(),
  tags: z.array(z.string()).optional(), source: z.string().optional(),
});
const skillSchema = z.object({
  id: z.string(), name: z.string(), desc: z.string(), power: z.number(),
  cost: z.number(), grade: z.string(), custom: z.boolean(),
});
const partSchema = z.object({
  hp: z.number(), max: z.number(),
  knowledge: z.number(), hits: z.number().optional(),
  oldWound: z.boolean().optional(), guardTurns: z.number().optional(),
});
const stateSchema = z.object({
  turn: z.number(), day: z.number(), hour: z.string(),
  playerName: z.string(), templateId: z.string(), companionName: z.string(),
  yanghaiMode: z.enum(["companion", "private", "solo"]),
  style: z.string(), guidance: z.string(), tone: z.string(), difficulty: z.string(),
  pace: z.string(), stance: z.string(), personality: z.string(), pathPref: z.string(),
  ageBand: z.string(), talents: z.array(z.string()), flaws: z.array(z.string()),
  knownFacts: z.array(z.string()), stallTurns: z.number(),
  locationId: z.string(), locationName: z.string(),
  realm: z.string(), realmIdx: z.number(),
  qi: z.number(), maxQi: z.number(), hp: z.number(), maxHp: z.number(),
  lingli: z.number(), maxLingli: z.number(),
  stones: z.number(), fame: z.number(), heart: z.number(), wanted: z.number(),
  rootBone: z.number(), wit: z.number(), spirit: z.number(), luck: z.number(),
  root: z.string(), yanghaiRoot: z.string(), sect: z.string(), title: z.string(),
  inventory: z.array(itemSchema), skills: z.array(skillSchema),
  techniques: z.array(z.string()),
  weaponName: z.string(), weaponPower: z.number(),
  armorName: z.string(), armorPower: z.number(),
  npcs: z.array(z.object({
    id: z.string(), name: z.string(), role: z.string(), realm: z.string(),
    affinity: z.number(), locationName: z.string(),
    trustTier: z.string(), mood: z.string(), present: z.boolean(),
    traitPhrase: z.string(),
    skills: z.array(z.object({
      name: z.string(), kind: z.string(), levelLabel: z.string(),
    })),
    busyWith: z.string(), memoryOfYou: z.string(), ageBand: z.string(),
  })),
  locations: z.array(z.object({
    id: z.string(), name: z.string(), desc: z.string(),
    danger: z.number(), aura: z.number(),
  })),
  factions: z.array(z.object({ name: z.string(), rel: z.number() })),
  quests: z.array(z.object({
    id: z.string(), title: z.string(), desc: z.string(), status: z.string(),
  })),
  rumors: z.array(z.string()), growthLog: z.array(z.string()),
  combat: z.object({
    enemyName: z.string(), enemyHp: z.number(), enemyMaxHp: z.number(),
    enemyAtk: z.number(), enemyRealm: z.string(), lootName: z.string(),
    enemyRealmIdx: z.number().optional(), round: z.number().optional(),
    enemyMp: z.number().optional(), enemyMaxMp: z.number().optional(),
    cooldowns: z.record(z.string(), z.number()).optional(),
    statuses: z.array(z.object({ id: z.string(), turns: z.number(), sourceTier: z.number() })).optional(),
    prep: z.record(z.string(), z.union([z.boolean(), z.number()]).optional()).optional(),
    shieldPool: z.number().optional(), allyHp: z.number().optional(),
    log: z.array(z.string()).optional(),
    personality: z.enum(["arrogant", "cautious", "cunning", "berserk"]).optional(),
    parts: z.record(z.string(), partSchema.optional()).optional(),
    playerParts: z.record(z.string(), partSchema.optional()).optional(),
    poise: z.number().optional(), poiseMax: z.number().optional(),
    playerPoise: z.number().optional(), playerPoiseMax: z.number().optional(),
    charge: z.number().optional(), combo: z.number().optional(), defiance: z.number().optional(),
    hype: z.number().optional(), hypeTier: z.number().optional(), spectators: z.number().optional(),
    trumpUsed: z.boolean().optional(), enemyTrumpUsed: z.boolean().optional(),
    enemyTelegraph: z.boolean().optional(),
    brokenTurns: z.number().optional(), playerBrokenTurns: z.number().optional(),
    pressureNullifiedTurns: z.number().optional(), morale: z.number().optional(),
    trapTurns: z.number().optional(), flankTurns: z.number().optional(),
    backupIn: z.number().nullable().optional(), backupUsed: z.boolean().optional(),
    enemyBegging: z.boolean().optional(),
    gauge: z.number().optional(), gaugeMax: z.number().optional(),
    enemyGauge: z.number().optional(), enemyGaugeMax: z.number().optional(),
    enemyCombo: z.number().optional(), enemyCharge: z.number().optional(),
    enragedTurns: z.number().optional(),
    lastPart: z.string().nullable().optional(), partStreak: z.number().optional(),
    timeline: z.object({
      playerSpeed: z.number(), enemySpeed: z.number(),
      first: z.string(), phase: z.string(),
    }).optional(),
    eventsLast: z.array(z.string()).optional(),
  }).nullable(),
  customMoves: z.array(z.string()).optional(),
  dialogue: z.object({
    npcId: z.string(), npcName: z.string(), role: z.string(), realm: z.string(),
    personalityLabel: z.string(), mood: z.string(), round: z.number(),
    patience: z.number(), patienceMax: z.number(), trustBudget: z.number(),
    affinity: z.number(), trustTier: z.string(), fearTier: z.string(),
    respectTier: z.string(), hostilityTier: z.string(),
    discount: z.number(), debt: z.number(),
    topics: z.array(z.object({
      id: z.string(), label: z.string(), tier: z.number(), hint: z.string(),
      revealed: z.boolean(), locked: z.boolean(),
    })),
    customLines: z.array(z.string()),
  }).nullable(),
  systems: z.array(z.object({
    id: z.string(), kind: z.string(), title: z.string(), subtitle: z.string(),
    status: z.string(), pinned: z.boolean(),
    sections: z.array(z.record(z.string(), z.unknown())),
  })),
  archivedSystems: z.array(z.object({ id: z.string(), title: z.string(), kind: z.string() })),
  world: z.object({
    coord: z.string(), regionName: z.string(), biome: z.string(),
    development: z.number(), aura: z.number(), factionsHere: z.array(z.string()),
    plots: z.array(z.object({
      status: z.string(), crop: z.string(), readyDay: z.number(), locationName: z.string(),
    })),
    goals: z.array(z.string()), exposure: z.number(), age: z.number(), lifespan: z.number(),
    businesses: z.array(z.object({ kind: z.string(), pendingProfit: z.number() })),
    prep: z.array(z.string()), registryCount: z.number(),
    anchors: z.array(z.object({ title: z.string(), day: z.number() })),
    knownCount: z.number(),
    traces: z.array(z.string()),
    agendas: z.array(z.object({
      faction: z.string(), goal: z.string(), progress: z.number(), stance: z.number(),
    })),
    priceIndex: z.array(z.object({ cat: z.string(), idx: z.number() })),
    npcMemory: z.array(z.object({
      npcName: z.string(), kind: z.string(), detail: z.string(), weight: z.number(),
    })),
    plugins: z.array(z.object({
      id: z.string(), name: z.string(), status: z.string(), layer: z.string(),
      expiresDay: z.number(), uses: z.number(), errors: z.number(), testReport: z.string(),
    })),
    pendingClarify: z.object({
      question: z.string(), options: z.array(z.string()),
    }).nullable(),
  }),
  pending: z.object({
    id: z.string(), title: z.string(), desc: z.string(),
    options: z.array(z.object({ id: z.string(), label: z.string() })),
  }).nullable(),
  memoryFragments: z.number(),
  alchemyProf: z.number(), forgeProf: z.number(), knownRecipes: z.array(z.string()),
  suggestions: z.array(z.object({ label: z.string(), choiceId: z.string().optional() })),
  canAdvanceTime: z.boolean(), hint: z.string(),
  map: z.object({
    seed: z.number(),
    player: z.object({ x: z.number(), y: z.number() }),
    areaName: z.string(), biome: z.string(),
    danger: z.number(), qi: z.number(), population: z.number(),
    building: z.string(),
    buildingRef: z.object({
      poiId: z.string(), bx: z.number(), by: z.number(), label: z.string(),
      doorX: z.number(), doorY: z.number(), w: z.number(), h: z.number(),
    }).nullable(),
    interior: z.object({
      poiId: z.string(), bx: z.number(), by: z.number(), label: z.string(),
      kind: z.enum(["hall", "shop", "lecture", "hut"]),
      ix: z.number(), iy: z.number(),
      interact: z.object({
        x: z.number(), y: z.number(), label: z.string(), actionText: z.string(),
      }),
    }).nullable(),
    overlay: z.record(z.string(), z.string()),
    visitedChunks: z.number(),
    discoveredPois: z.array(z.string()),
    npcs: z.array(z.object({
      id: z.string(), name: z.string(), x: z.number(), y: z.number(),
      activity: z.string(), busy: z.boolean(), present: z.boolean(),
      companion: z.boolean(), seekPlayer: z.boolean(), seekReason: z.string(),
      injured: z.boolean(),
    })),
  }),
});
const blockSchema = z.object({
  type: z.enum(["scene", "dialogue", "action", "event", "system"]),
  text: z.string().optional(),
  actorId: z.string().optional(),
  actorName: z.string().optional(),
  title: z.string().optional(),
  kind: z.string().optional(),
  rows: z.array(z.object({
    label: z.string(), before: z.string().optional(),
    after: z.string(), delta: z.string().optional(),
  })).optional(),
});
type Block = z.infer<typeof blockSchema>;
const turnSchema = z.object({
  id: z.number(), turnNo: z.number(), playerText: z.string(),
  narration: z.string(), facts: z.array(z.string()),
  blocks: z.array(blockSchema).nullable(), legacy: z.boolean(),
});
const privateSchema = z.object({
  id: z.number(), role: z.enum(["user", "yanghai"]), text: z.string(),
});
const saveMetaSchema = z.object({
  id: z.number(), name: z.string(), origin: z.string(),
  yanghaiMode: z.enum(["companion", "private", "solo"]),
  playerName: z.string(), realm: z.string(), locationName: z.string(),
  day: z.number(), hour: z.string(), summary: z.string(),
  tags: z.array(z.string()),
  createdAt: z.number(), lastPlayedAt: z.number(), deletedAt: z.number().nullable(),
});
const metaSchema = z.object({
  provider: z.string(), ms: z.number(), retries: z.number(), note: z.string(),
});
type ProviderMeta = z.infer<typeof metaSchema>;
const deepseekStatusSchema = z.object({
  configured: z.boolean(), tail: z.string(), model: z.string(),
});
const bundleSchema = z.object({
  deepseek: deepseekStatusSchema,
  currentSaveId: z.number().nullable(),
  saves: z.array(saveMetaSchema),
  trash: z.array(saveMetaSchema),
  state: stateSchema.nullable(),
  turns: z.array(turnSchema),
  privateMessages: z.array(privateSchema),
  recap: z.object({
    saveName: z.string(), lastPlayedAt: z.number(), locationName: z.string(),
    realm: z.string(), day: z.number(), hour: z.string(), lastEvent: z.string(),
    quests: z.array(z.string()),
  }).nullable(),
});
type Bundle = z.infer<typeof bundleSchema>;
type SaveRow = typeof schema.saves.$inferSelect;

const pkgSchema = z.object({
  templateId: z.string().max(30), identityId: z.string().max(30),
  companion: z.enum(["default", "alternate", "solo"]),
  yanghaiMode: z.enum(["companion", "private", "solo"]),
  playerName: z.string().trim().min(1).max(12),
  ageBand: z.string().max(10), personality: z.string().max(10),
  path: z.string().max(10), stance: z.string().max(10),
  tone: z.string().max(20), difficulty: z.string().max(10), pace: z.string().max(10),
  rootTier: z.string().max(20), realmIdx: z.number().int().min(0).max(3),
  talents: z.array(z.string().max(20)).max(2),
  flaws: z.array(z.string().max(20)).max(2),
  resources: z.array(z.string().max(20)).max(4),
  overlay: z.boolean(), style: z.string().max(10), guidance: z.string().max(10),
});

async function getMeta(ctx: Ctx, key: string): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.appMeta).where(eq(schema.appMeta.key, key)).limit(1);
  return rows[0]?.value ?? null;
}
async function setMeta(ctx: Ctx, key: string, value: string) {
  const db = ctx.db<typeof schema>();
  const existing = await getMeta(ctx, key);
  if (existing === null) await db.insert(schema.appMeta).values({ key, value });
  else await db.update(schema.appMeta).set({ value }).where(eq(schema.appMeta.key, key));
}


// --- DeepSeek key（只存 server，加密，永不返 client；只有主人可設定/清除/測試） ---
function isOwner(ctx: Ctx): boolean {
  // 只認已驗證主人身分；無 viewer（背景/未登入）一律唔當主人，保護 key 設定與餘額。
  return ctx.viewer?.isOwner === true;
}
async function deepseekStatus(ctx: Ctx): Promise<z.infer<typeof deepseekStatusSchema>> {
  if (!isOwner(ctx)) return { configured: false, tail: "", model: DEEPSEEK_MODEL };
  const enc = await getMeta(ctx, "deepseek_key_enc");
  const tail = (await getMeta(ctx, "deepseek_key_tail")) ?? "";
  return { configured: Boolean(enc), tail: enc ? tail : "", model: DEEPSEEK_MODEL };
}
async function loadDeepSeekKey(ctx: Ctx): Promise<string | null> {
  // 本地/自架部署見 .env.example：key 經環境變數注入本地 server 層，
  // 空間入面經設定頁加密儲存；兩邊都唔 hardcode、唔入 repo。
  // 非主人（分享使用者）唔可以用主人嘅 key 燒餘額，跌返平台敘事。
  if (!isOwner(ctx)) return null;
  const enc = await getMeta(ctx, "deepseek_key_enc");
  const master = await getMeta(ctx, "deepseek_master");
  if (!enc || !master) return null;
  try { return await decryptApiKey(master, enc); } catch { return null; }
}
async function storeDeepSeekKey(ctx: Ctx, key: string) {
  let master = await getMeta(ctx, "deepseek_master");
  if (!master) { master = newMasterKeyB64(); await setMeta(ctx, "deepseek_master", master); }
  await setMeta(ctx, "deepseek_key_enc", await encryptApiKey(master, key));
  await setMeta(ctx, "deepseek_key_tail", key.slice(-4));
}
async function clearDeepSeekKey(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  await db.delete(schema.appMeta).where(eq(schema.appMeta.key, "deepseek_key_enc"));
  await db.delete(schema.appMeta).where(eq(schema.appMeta.key, "deepseek_key_tail"));
}

async function purgeExpiredTrash(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const cutoff = Date.now() - 7 * 24 * 3600 * 1000;
  const rows = await db.select().from(schema.saves);
  for (const row of rows) {
    if (row.deletedAt && row.deletedAt.getTime() < cutoff) {
      await db.delete(schema.turns).where(eq(schema.turns.saveId, row.id));
      await db.delete(schema.privateMessages).where(eq(schema.privateMessages.saveId, row.id));
      await db.delete(schema.saves).where(eq(schema.saves.id, row.id));
    }
  }
}

// 舊存檔唯讀備份：遷移 SQL 已快照；此處只在缺失時補建，永不覆寫既有備份。
async function ensureLegacyBackup(ctx: Ctx, row: SaveRow) {
  if (row.origin !== "legacy") return;
  const db = ctx.db<typeof schema>();
  const existing = await db.select().from(schema.migrationBackups)
    .where(eq(schema.migrationBackups.saveId, row.id)).limit(1);
  if (existing.length > 0) return;
  const turnRows = await db.select().from(schema.turns)
    .where(eq(schema.turns.saveId, row.id)).orderBy(asc(schema.turns.turnNo));
  const privateRows = await db.select().from(schema.privateMessages)
    .where(eq(schema.privateMessages.saveId, row.id)).orderBy(asc(schema.privateMessages.id));
  await db.insert(schema.migrationBackups).values({
    saveId: row.id, stateJson: row.stateJson,
    turnsJson: JSON.stringify(turnRows), privateJson: JSON.stringify(privateRows),
    createdAt: new Date(),
  });
}

async function currentSaveRow(ctx: Ctx): Promise<SaveRow | null> {
  const db = ctx.db<typeof schema>();
  const metaId = Number(await getMeta(ctx, "current_save_id"));
  const rows = await db.select().from(schema.saves).where(isNull(schema.saves.deletedAt))
    .orderBy(desc(schema.saves.lastPlayedAt), desc(schema.saves.id));
  const found = rows.find((r) => r.id === metaId) ?? rows[0] ?? null;
  if (found && found.id !== metaId) await setMeta(ctx, "current_save_id", String(found.id));
  return found;
}

function saveMeta(row: SaveRow, currentId: number | null): z.infer<typeof saveMetaSchema> {
  const s = normalizeState(JSON.parse(row.stateJson) as State);
  const tags: string[] = [];
  if (row.id === currentId) tags.push("目前");
  if (row.origin === "legacy") tags.push("舊存檔");
  else if (row.origin === "preset") tags.push("預設開局");
  else if (row.origin === "copy") tags.push("副本");
  else tags.push("自訂");
  const summary = s.pending
    ? `待抉擇：${toWritten(scrubYanghaiText(s, s.pending.title))}`
    : s.quests[0] ? toWritten(scrubYanghaiText(s, `${s.quests[0].title}（${s.quests[0].status}）`)) : "尚無進行中線索";
  return {
    id: row.id, name: row.name, origin: row.origin, yanghaiMode: yanghaiModeOf(s),
    playerName: s.playerName ?? "長風", realm: realmName(s.realmIdx),
    locationName: locOf(s).name, day: s.day,
    hour: ["子時", "丑時", "寅時", "卯時", "辰時", "巳時", "午時", "未時", "申時", "酉時", "戌時", "亥時"][s.hourIdx] ?? "子時",
    summary, tags,
    createdAt: row.createdAt.getTime(), lastPlayedAt: row.lastPlayedAt.getTime(),
    deletedAt: row.deletedAt ? row.deletedAt.getTime() : null,
  };
}

async function bundle(ctx: Ctx): Promise<Bundle> {
  const db = ctx.db<typeof schema>();
  await purgeExpiredTrash(ctx);
  const current = await currentSaveRow(ctx);
  const allRows = await db.select().from(schema.saves)
    .orderBy(desc(schema.saves.lastPlayedAt), desc(schema.saves.id));
  const saves = allRows.filter((r) => !r.deletedAt).map((r) => saveMeta(r, current?.id ?? null));
  const trash = allRows.filter((r) => r.deletedAt).map((r) => saveMeta(r, current?.id ?? null));
  if (!current) {
    return { deepseek: await deepseekStatus(ctx), currentSaveId: null, saves, trash, state: null, turns: [], privateMessages: [], recap: null };
  }
  await ensureLegacyBackup(ctx, current);
  const state = normalizeState(JSON.parse(current.stateJson) as State);
  const turnRows = await db.select().from(schema.turns)
    .where(eq(schema.turns.saveId, current.id)).orderBy(desc(schema.turns.turnNo)).limit(80);
  const privateRows = await db.select().from(schema.privateMessages)
    .where(eq(schema.privateMessages.saveId, current.id)).orderBy(asc(schema.privateMessages.id)).limit(200);
  const turns = turnRows.reverse().map((t) => ({
    id: t.id, turnNo: t.turnNo, playerText: t.playerText,
    narration: t.narration, facts: JSON.parse(t.factsJson) as string[],
    blocks: t.blocksJson ? (JSON.parse(t.blocksJson) as Block[]) : null,
    legacy: !t.blocksJson,
  }));
  const lastTurn = turns[turns.length - 1];
  const recap = {
    saveName: current.name, lastPlayedAt: current.lastPlayedAt.getTime(),
    locationName: locOf(state).name, realm: realmName(state.realmIdx),
    day: state.day, hour: publicState(state).hour,
    lastEvent: lastTurn
      ? scrubYanghaiText(state, lastTurn.legacy ? lastTurn.narration.slice(0, 90) : (lastTurn.facts[0] ?? ""))
      : "",
    quests: state.quests.filter((q) => q.status === "進行中").slice(0, 3)
      .map((q) => toWritten(scrubYanghaiText(state, q.title))),
  };
  return {
    deepseek: await deepseekStatus(ctx),
    currentSaveId: current.id, saves, trash,
    state: publicState(state), turns,
    // 完全獨行時私聊歷史保留在資料庫，只是不下發、不顯示；改回開啟即恢復可見。
    privateMessages: yanghaiModeOf(state) === "solo"
      ? []
      : privateRows.map((m) => ({ id: m.id, role: m.role, text: m.text })),
    recap,
  };
}

async function requireCurrent(ctx: Ctx): Promise<{ row: SaveRow; state: State }> {
  const row = await currentSaveRow(ctx);
  if (!row) throw new Error("尚無存檔，請先開始新遊戲");
  return { row, state: normalizeState(JSON.parse(row.stateJson) as State) };
}

function openingBlocks(pkg: StartPackage, s: State): Block[] {
  const t = templateOf(pkg.templateId);
  const blocks: Block[] = [];
  if (pkg.overlay) {
    blocks.push({ type: "scene", text: "你睜開眼時，一陣記憶錯位湧上心頭——你帶著不屬於此世的零碎記憶，卻想不起前世的具體身份，更不知道此世的未來。那些碎片只是味道，不是修為，也不是捷徑。" });
  }
  const opening = (t ? openingFor(t, pkg.companion, pkg.yanghaiMode) : "").split("長風").join(s.playerName ?? "長風");
  blocks.push({ type: "scene", text: opening });
  if (t && pkg.templateId !== "sect") {
    blocks.push({ type: "event", kind: "opening", title: t.firstEvent.title, text: t.firstEvent.desc });
  } else {
    blocks.push({ type: "event", kind: "opening", title: "測靈根前夕", text: "明日辰時，棲雲院石台測靈根。靈根結果由測靈石裁定，此刻無人知曉。" });
  }
  blocks.push({
    type: "system", kind: "info", title: "開局狀態",
    rows: [
      { label: "境界", after: realmName(s.realmIdx) },
      { label: "靈根", after: s.rootTested ? s.rootName : "未測" },
      { label: "地點", after: locOf(s).name },
      { label: "同行者", after: companionName(s) || "獨行" },
      { label: "同行設定", after: yanghaiModeLabel(pkg.yanghaiMode) },
      { label: "命格點", after: `${s.startNetUsed ?? 0}/8` },
    ],
  });
  return blocks;
}

async function createSave(ctx: Ctx, pkg: StartPackage, origin: string): Promise<Bundle> {
  const verdict = validatePackage(pkg);
  if (!verdict.ok) throw new Error(verdict.errors.join("；"));
  const db = ctx.db<typeof schema>();
  const seed = (Date.now() % 2147483647) >>> 0;
  const state = newGameFromPackage(pkg, seed);
  const t = templateOf(pkg.templateId);
  const now = new Date();
  const [inserted] = await db.insert(schema.saves).values({
    name: `${state.playerName}·${t?.short ?? "新局"}`,
    origin, stateJson: JSON.stringify(state),
    settingsJson: JSON.stringify({ style: pkg.style, guidance: pkg.guidance, yanghaiMode: pkg.yanghaiMode }),
    createdAt: now, lastPlayedAt: now, updatedAt: now,
  }).returning();
  if (!inserted) throw new Error("建立存檔失敗");
  const blocks = openingBlocks(pkg, state);
  await db.insert(schema.turns).values({
    saveId: inserted.id, turnNo: 0, playerText: "",
    narration: blocks.filter((b) => b.text).map((b) => b.text).join("\n\n"),
    factsJson: JSON.stringify(state.knownFacts ?? []),
    blocksJson: JSON.stringify(blocks),
    snapshotJson: JSON.stringify(state),
  });
  await setMeta(ctx, "current_save_id", String(inserted.id));
  ctx.invalidateQueries();
  return bundle(ctx);
}

function deltaRows(before: State, after: State): NonNullable<Block["rows"]> {
  const rows: NonNullable<Block["rows"]> = [];
  const num = (label: string, b: number, a: number, suffix = "") => {
    if (a !== b) rows.push({
      label, before: `${b}${suffix}`, after: `${a}${suffix}`,
      delta: a > b ? `+${a - b}` : `${a - b}`,
    });
  };
  if (after.realmIdx !== before.realmIdx) {
    rows.push({ label: "境界", before: realmName(before.realmIdx), after: realmName(after.realmIdx) });
  }
  num("真氣", before.qi, after.qi, `/${maxQiState(after)}`);
  num("氣血", Math.max(0, before.hp), Math.max(0, after.hp), `/${maxHpOf(after)}`);
  num("靈力", before.lingli, after.lingli, `/${maxLingliOf(after)}`);
  num("靈石", before.stones, after.stones);
  num("聲望", before.fame, after.fame);
  num("心性", before.heart, after.heart);
  const invBefore = new Map(before.inventory.map((i) => [i.name, i.qty]));
  const invAfter = new Map(after.inventory.map((i) => [i.name, i.qty]));
  for (const name of new Set([...invBefore.keys(), ...invAfter.keys()])) {
    const b = invBefore.get(name) ?? 0;
    const a = invAfter.get(name) ?? 0;
    if (a !== b) rows.push({ label: name, before: `×${b}`, after: `×${a}`, delta: a > b ? `+${a - b}` : `${a - b}` });
  }
  for (const npc of visibleNpcs(after)) {
    const b = before.npcs.find((n) => n.id === npc.id)?.affinity;
    if (b !== undefined && npc.affinity !== b) {
      rows.push({ label: `${npc.name}好感`, before: `${b}`, after: `${npc.affinity}`, delta: npc.affinity > b ? `+${npc.affinity - b}` : `${npc.affinity - b}` });
    }
  }
  for (const npc of visibleNpcs(after)) {
    const bNpc = before.npcs.find((n) => n.id === npc.id);
    if (!bNpc) continue;
    const bSoc = socialOf(before, bNpc);
    const aSoc = socialOf(after, npc);
    const tierRow = (label: string, kind: "trust" | "fear" | "respect" | "hostility") => {
      const b = relationTier(bSoc[kind], kind);
      const a = relationTier(aSoc[kind], kind);
      if (a !== b) rows.push({ label: `${npc.name}${label}`, before: b, after: a });
    };
    tierRow("信任", "trust"); tierRow("恐懼", "fear");
    tierRow("敬重", "respect"); tierRow("敵意", "hostility");
  }
  if (after.locationId !== before.locationId) {
    rows.push({ label: "地點", before: locOf(before).name, after: locOf(after).name });
  }
  if (after.day !== before.day || after.hourIdx !== before.hourIdx) {
    const hours = ["子時", "丑時", "寅時", "卯時", "辰時", "巳時", "午時", "未時", "申時", "酉時", "戌時", "亥時"];
    rows.push({
      label: "時間", before: `第${before.day}日${hours[before.hourIdx] ?? ""}`,
      after: `第${after.day}日${hours[after.hourIdx] ?? ""}`,
    });
  }
  return rows.slice(0, 10);
}

function eventKind(facts: string[]): string {
  const text = facts.join("\n");
  if (/突破/.test(text)) return "breakthrough";
  if (/戰鬥|敵人|妖獸|反擊|倒下/.test(text)) return "combat";
  if (/煉成|炸爐|丹爐/.test(text)) return "alchemy";
  if (/鍛成|淬火/.test(text)) return "forge";
  if (/發現|新地方|入口確認/.test(text)) return "discovery";
  if (/奇遇|殘頁/.test(text)) return "fortune";
  if (/測靈根|拜入|抉擇/.test(text)) return "story";
  return "event";
}

// 引擎 fallback 分區：LLM 失敗/違規時仍有 scene/action/dialogue，絕不顯示 raw JSON。
function fallbackBlocks(s: State, facts: string[]): Block[] {
  const blocks: Block[] = [];
  const loc = locOf(s);
  blocks.push({ type: "scene", text: toWritten(scrubYanghaiText(s, `${loc.name}。${loc.desc}`)) });
  const present = visibleNpcs(s).filter((n) => n.locationId === s.locationId);
  const quoted = facts.join("。").match(/([^\s，。：:「]{2,4})[^。]{0,12}「([^」]{2,80})」/);
  const speaker = quoted ? present.find((n) => quoted[1]?.includes(n.name)) : undefined;
  if (quoted && speaker) {
    blocks.push({ type: "dialogue", actorId: speaker.id, actorName: speaker.name, text: toWritten(quoted[2] ?? "") });
  } else {
    const actorFact = facts.find((f) => present.some((n) => f.startsWith(n.name)));
    const actor = actorFact ? present.find((n) => actorFact.startsWith(n.name)) : undefined;
    if (actorFact && actor) {
      blocks.push({
        type: "action", actorId: actor.id, actorName: actor.name,
        text: toWritten(actorFact.slice(actor.name.length).replace(/^[，。：:、\s]+/, "")),
      });
    }
  }
  return blocks;
}

const narrativeSchema = z.object({
  blocks: z.array(z.object({
    type: z.enum(["scene", "dialogue", "action"]),
    actorId: z.string().max(30).optional(),
    text: z.string().min(2).max(420),
    referencedFactIndexes: z.array(z.number().int().min(0).max(60)).max(8).optional(),
  })).min(1).max(8),
});
type Narrative = z.infer<typeof narrativeSchema>;

// 敘事層只接收已裁決事實與在場人物，不接收玩家原文與歷史敘事。
// 主力 DeepSeek（關 thinking、JSON 輸出），失敗/超時/無 key 跌返平台 inference，
// 再失敗用引擎 fallback；事實守衛照舊，違規重試只限嚴重違規、全程最多一次。
async function narrateBlocks(
  ctx: Ctx, s: State, intentLabel: string, facts: string[], major: boolean,
  spokenLine?: { actorId?: string; actorName?: string; text: string },
): Promise<{ blocks: Block[] | null; meta: ProviderMeta }> {
  const started = Date.now();
  const present = visibleNpcs(s).filter((n) => n.locationId === s.locationId);
  // 只俾定性關係/性格/情緒，唔俾 exact 好感、唔俾身份簡介——
  // 前者令 NPC 講得出內部數，後者令佢每回合重複自我介紹
  const presentText = present.slice(0, 6)
    .map((n) => {
      const social = socialOf(s, n);
      const card = cardFor({ ...n, role: toWritten(n.role) });
      const face = faceFor(card, { affinity: n.affinity, trust: social.trust, hostility: social.hostility, realmGap: 0 });
      return `${n.id}=${personaConstraint(card, face)}，對玩家${relationTier(social.trust, "trust")}，${moodLabel(social)}；${mindConstraint(mindOf(s, n), s.day, n.affinity)}`;
    })
    .join("；");
  const styleNote = s.style === "典雅"
    ? "文風典雅：現代書面語為骨幹，少量古典詞彙與節奏，不是文言文，不用冷僻典故。"
    : "文風清簡：現代標準書面語，清楚克制具體，不堆砌四字詞。";
  // 固定 prefix 行先食 context cache，變動部分（狀態/事實）放後面；
  // 事實封頂 8 條、每條截 160 字，prompt 收窄求穩定兩秒內。
  const cappedFacts = facts.slice(0, 8).map((f) => f.slice(0, 160));
  const prompt = [
    "輸出 scene（環境描寫）、dialogue（NPC 對白，必須填 actorId）、action（NPC 動作，必須填 actorId）三種 block。action 的 text 不要重複 actor 姓名，介面會另外顯示粗體姓名；直接寫動作，例如「走到門邊，抬手敲了兩下」。",
    "繁體中文書面語，NPC 對白自然有性格，不迎合玩家。不可替玩家角色說話、做決定或補動作；寫到他開口之前停下。",
    spokenLine
      ? `這是交談回合，${spokenLine.actorName ?? "NPC"}已經說出引擎定稿的這一句：「${spokenLine.text}」這是本回合唯一的 NPC 對白，介面會另外顯示。你只可寫 scene 與 action 襯托，絕不可再輸出任何 dialogue block，不可重複或改寫這句，不可替 NPC 再補第二句拒絕、警告或解釋。動作與神色的情緒強度不可超過事實：事實寫疏離平靜，就不可寫冷笑、怒目、拂袖；事實寫戒心，才可寫目光一沉；只有事實明寫翻臉出手，才可寫動怒。不可重複介紹 NPC 身份來歷，玩家早已知道。`
      : /交談|勸降|求饒|投降/.test(intentLabel)
        ? "這是交談回合：結果已由交談引擎裁定（成功/拒絕/翻臉/情報內容都在事實裡），對白只可潤色語氣，不可改變結果、不可新增承諾交易情報，不可讓 NPC 說出事實以外的秘密。情緒強度不可超過事實：拒絕不等於動怒，疏離不等於冷笑；不可重複介紹 NPC 身份來歷。"
        : "這不是交談回合：不可新增 NPC 對白或 NPC 插話動作，除非事實明寫該 NPC 說話或行動。在場人物不等于會開口。",
    "exact 內部數值零容忍：真氣、氣血、HP、靈力、靈石數目、好感度、聲望、概率、傷害點數，不可寫成敘事或 NPC 口中的 exact 數字，就算事實有寫也不可以——exact 數只在引擎卡片顯示。敘事只講感受與相對狀態，例如真氣枯竭、恢復大半、錢袋輕了、傷得不輕。NPC 不知道玩家身家與真氣 exact，陌生人更不可講得出；對白中自然的時間約定可以保留，實物件數（三粒丹）可以照事實講。",
    "零容忍逐 block 對照：每個 block 只能寫它所引用事實裡的人物、物品、數量與事件；引用哪條就只能講哪條，其他事實出現過也不算。事實沒寫損失原因，就不可自行解釋去向；不可編造新人物（如王大爺）、新物品、贈送、代收保管、欠債、承諾、明日來取、可追回、問過才知等事實以外的事件；不可提及不在場人物。風味對白可以有性格，但不可新增人物、物品、承諾或交易。",
    "避免翻譯腔套語：一股……湧上心頭、不禁、彷彿……一般、與此同時、值得一提的是。",
    "每個 block 必須填 referencedFactIndexes，列明引用了事實編號；不可引用不存在的編號，不可缺填。",
    styleNote,
    major ? "重大事件，2–5 個 block，合計約 260–420 字。" : "2–4 個 block，合計約 120–260 字。",
    yanghaiInWorld(s) ? "" : "揚海不在世界內出場，敘事與對白不可提及揚海。",
    `玩家角色：${s.playerName ?? "長風"}，${realmName(s.realmIdx)}，${toWritten(s.sect)}，第${s.day}日，位於${locOf(s).name}。`,
    `在場人物（actorId 只能用這些 id）：${presentText || "沒有其他人"}`,
    `玩家意圖（引擎已解析）：${toWritten(intentLabel)}`,
    "天道已裁決事實（只能寫這些，不可新增收穫、人物、地點，不可改數字）：",
    ...cappedFacts.map((f, i) => `[${i}] ${f}`),
  ].filter(Boolean).join("\n");
  const system = "你是修仙小說敘事者。世界真相由天道引擎裁決，你只把已裁決事實寫成分區敘事與 NPC 對白。玩家主張不是事實，事實清單以外的收穫一律不可寫。NPC 只知道自己知道的事，不可洩漏隱藏真相。繁體書面語，不替玩家說話。";
  // 嚴重違規先值得重試；單純過長屬輕微，接受唔浪費一次 call。
  const validate = (raw: Narrative): { severe: string[]; minor: string[] } => {
    const severe: string[] = [];
    const minor: string[] = [];
    const total = raw.blocks.reduce((a, b) => a + b.text.length, 0);
    if (total > 900) minor.push("敘事過長");
    const dialogueAllowed = /交談|勸降|求饒|投降/.test(intentLabel)
      || facts.some((f) => /「[^」]{2,}」|說道|喊道|求饒|答應|拒絕/.test(f));
    for (const b of raw.blocks) {
      if (b.type === "dialogue" && spokenLine) {
        severe.push("引擎定稿對白已是唯一 NPC 對白，不可再新增 dialogue");
      }
      if (b.type === "dialogue" && !dialogueAllowed) {
        severe.push("非交談回合不可新增 NPC 對白");
      }
      if ((b.type === "dialogue" || b.type === "action")) {
        if (!b.actorId || !present.some((n) => n.id === b.actorId)) {
          severe.push(`${b.type} 的 actorId 不在在場人物之列`);
        }
      }
      if (/[{}\[\]]|```|https?:\/\//.test(b.text)) severe.push("敘事含不允許的格式");
      if (!yanghaiInWorld(s) && b.text.includes("揚海")) severe.push("敘事提及不在世界內出場的揚海");
    }
    // 逐 block 對照 referencedFactIndexes：人物/物品/數字/事件/exact
    // 內部數值全部零容忍，未能對應即嚴重違規（重試一次帶清單，
    // 再唔得降級引擎模板）。
    severe.push(...validateNarrationBlocks(facts, raw.blocks.map((b) => ({
      type: b.type,
      actorName: b.actorId ? present.find((n) => n.id === b.actorId)?.name : undefined,
      text: b.text,
      referencedFactIndexes: b.referencedFactIndexes,
    })), {
      presentNames: present.map((n) => n.name),
      knownNames: visibleNpcs(s).map((n) => n.name),
      playerName: s.playerName ?? "長風",
      currentLocation: locOf(s).name,
      knownLocations: s.locations.map((l) => l.name),
      knownItems: s.inventory.map((i) => i.name),
    }));
    return { severe, minor };
  };
  const toBlocks = (raw: Narrative): Block[] => raw.blocks.map((b) => {
    const actorName = b.actorId ? present.find((n) => n.id === b.actorId)?.name : undefined;
    let text = b.text.trim();
    if (b.type === "action" && actorName && text.startsWith(actorName)) {
      text = text.slice(actorName.length).replace(/^[，。：:、\s]+/, "");
    }
    return { type: b.type, text, actorId: b.actorId, actorName };
  });

  let retries = 0;
  const notes: string[] = [];
  const key = await loadDeepSeekKey(ctx);

  // 1) DeepSeek 主力
  if (key) {
    const dsPrompt = `${prompt}\n只輸出一個 json 物件，格式：{"blocks":[{"type":"scene|dialogue|action","actorId":"在場人物 id（scene 可省略）","text":"內容","referencedFactIndexes":[0]}]}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const content = await callDeepSeek(fetch, key, system,
          attempt === 0 ? dsPrompt : `${dsPrompt}\n上一版敘事違規：${notes[notes.length - 1]}。只可寫所引用事實，exact 內部數值不可入敘事，繁體書面語，重寫。`,
          major ? 560 : 380, 10_000);
        const raw = narrativeSchema.parse(parseJsonContent(content));
        const v = validate(raw);
        if (v.severe.length === 0) {
          return { blocks: toBlocks(raw), meta: { provider: "DeepSeek", ms: Date.now() - started, retries, note: notes.join("；") } };
        }
        notes.push(v.severe.join("；"));
        if (attempt === 0) { retries++; continue; }
      } catch (e) {
        notes.push(e instanceof DeepSeekError ? e.message : "DeepSeek 輸出無法解析");
        break;
      }
    }
  } else {
    notes.push(isOwner(ctx) ? "未設定 DeepSeek key" : "非主人使用平台敘事");
  }

  // 2) 平台 inference fallback（timeout 收窄至 30 秒；已重試過就唔再重試）
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await ctx.inference.complete(
        attempt === 0 && notes.length === 0 ? prompt : `${prompt}\n上一版敘事違規：${notes[notes.length - 1]}。只可寫所引用事實，exact 內部數值不可入敘事，繁體書面語，重寫。`,
        { schema: narrativeSchema, system, timeout_secs: 12 },
      );
      const v = validate(raw);
      if (v.severe.length === 0) {
        return { blocks: toBlocks(raw), meta: { provider: "平台敘事", ms: Date.now() - started, retries, note: notes.join("；") } };
      }
      notes.push(v.severe.join("；"));
      if (attempt === 0 && retries === 0) { retries++; continue; }
      break;
    } catch {
      notes.push("平台敘事失敗");
      break;
    }
  }

  // 3) 引擎 fallback，回合永不卡死
  return { blocks: null, meta: { provider: "引擎敘事", ms: Date.now() - started, retries, note: notes.join("；") } };
}

interface TurnResult {
  facts: string[]; progress: boolean; major: boolean; denied?: boolean;
  intentLabel?: string; combatEvents?: string[]; templateLine?: string;
  dialogueLine?: { npcId: string; npcName: string; text: string; outcome: string };
  fastKind?: "combat" | "dialogue";
}

// 增量回應：只回新回合 + 最新狀態，唔重傳全部歷史（速度優化）。
const deltaSchema = z.object({
  currentSaveId: z.number(),
  state: stateSchema,
  newTurns: z.array(turnSchema),
  saves: z.array(saveMetaSchema),
  trash: z.array(saveMetaSchema),
  facts: z.array(z.string()),
  meta: metaSchema,
  narrationPendingTurnId: z.number().nullable().optional(),
});
type Delta = z.infer<typeof deltaSchema>;

async function commitTurn(
  ctx: Ctx, row: SaveRow, before: State, state: State,
  playerText: string, result: TurnResult,
): Promise<Delta> {
  const turnStarted = Date.now();
  const db = ctx.db<typeof schema>();
  if (!result.denied) director(state, result.progress, result.facts);
  state.stallTurns = result.progress && !result.denied ? 0 : (state.stallTurns ?? 0) + 1;
  const facts = result.facts.map((f) => {
    let out = toWritten(scrubYanghaiText(state, f));
    if (state.playerName && state.playerName !== "長風") out = out.split("長風").join(state.playerName);
    return out;
  });
  const intentLabel = result.intentLabel ?? "行動";
  let blocks: Block[];
  let meta: ProviderMeta;
  // 戰鬥回合快速結算：引擎數值 + 模板爽句同步即時回，LLM 敘事異步補寫
  // （client 收到 narrationPendingTurnId 後另 call narrateTurn，唔阻塞下一招）
  const combatFast = !result.denied && (!!before.combat || !!state.combat);
  const dialogueFast = !result.denied && result.fastKind === "dialogue";
  const fastPath = combatFast || dialogueFast;
  if (fastPath) {
    blocks = [];
    if (result.dialogueLine && result.dialogueLine.text) {
      blocks.push({
        type: "dialogue", kind: "dialogue_template",
        actorId: result.dialogueLine.npcId || undefined,
        actorName: result.dialogueLine.npcName || undefined,
        text: toWritten(scrubYanghaiText(state, result.dialogueLine.text)),
      });
    }
    if (result.templateLine) {
      blocks.push({ type: "scene", kind: "combat_template", text: toWritten(scrubYanghaiText(state, result.templateLine)) });
    }
    blocks.push({
      type: "event", kind: eventKind(facts),
      title: toWritten(scrubYanghaiText(state, intentLabel)), text: facts.join("\n"),
    });
    const rows = deltaRows(before, state);
    if (rows.length > 0) blocks.push({ type: "system", kind: "state_delta", title: "狀態變化", rows });
    blocks.push({
      type: "system", kind: "narration_pending", title: "敘事補寫中",
      text: dialogueFast ? "敘事補寫中，不用等，可以繼續交談。" : "敘事補寫中，不用等，可以繼續出招。",
    });
    meta = { provider: dialogueFast ? "交談引擎" : "戰鬥引擎", ms: 0, retries: 0, note: "引擎即時結算，敘事異步補寫" };
  } else if (result.denied) {
    blocks = [{ type: "system", kind: "rejected", title: "天道判定", text: facts.join("\n") }];
    meta = { provider: "引擎裁決", ms: 0, retries: 0, note: "" };
  } else {
    const narrative = await narrateBlocks(ctx, state, intentLabel, facts, result.major);
    meta = narrative.meta;
    blocks = narrative.blocks ?? fallbackBlocks(state, facts);
    blocks.push({
      type: "event", kind: eventKind(facts),
      title: toWritten(scrubYanghaiText(state, intentLabel)), text: facts.join("\n"),
    });
    const rows = deltaRows(before, state);
    if (rows.length > 0) blocks.push({ type: "system", kind: "state_delta", title: "狀態變化", rows });
  }
  meta = { ...meta, ms: Date.now() - turnStarted };
  if (!result.denied) {
    const w = ensureWorld(state);
    if (!Array.isArray(w.narrationMs)) w.narrationMs = [];
    w.narrationMs = [...w.narrationMs, meta.ms].slice(-60);
    const stats = latencyStats(w.narrationMs);
    if (stats.n >= 3) {
      meta = { ...meta, note: [meta.note, `敘事延遲 p50 ${(stats.p50 / 1000).toFixed(1)}s / p95 ${(stats.p95 / 1000).toFixed(1)}s（n=${stats.n}）`].filter(Boolean).join("；") };
    }
  }
  blocks.push({
    type: "system", kind: "meta", title: "敘事來源",
    text: fastPath
      ? `${dialogueFast ? "交談" : "戰鬥"}引擎結算 ${meta.ms} 毫秒 · 敘事異步補寫中`
      : `${meta.provider} · ${(meta.ms / 1000).toFixed(1)} 秒 · 重試 ${meta.retries}${meta.note ? ` · ${meta.note}` : ""}`,
  });
  const snapshot = JSON.stringify(state);
  const now = new Date();
  await db.update(schema.saves)
    .set({ stateJson: snapshot, updatedAt: now, lastPlayedAt: now })
    .where(eq(schema.saves.id, row.id));
  const lastTurn = await db.select().from(schema.turns)
    .where(eq(schema.turns.saveId, row.id)).orderBy(desc(schema.turns.turnNo)).limit(1);
  const turnNo = Math.max(state.turn, (lastTurn[0]?.turnNo ?? 0) + 1);
  const [inserted] = await db.insert(schema.turns).values({
    saveId: row.id, turnNo, playerText,
    narration: blocks.filter((b) => b.text).map((b) => b.text).join("\n\n"),
    factsJson: JSON.stringify(facts),
    blocksJson: JSON.stringify(blocks),
    snapshotJson: snapshot,
  }).returning();
  ctx.invalidateQueries();
  const allRows = await db.select().from(schema.saves)
    .orderBy(desc(schema.saves.lastPlayedAt), desc(schema.saves.id));
  return {
    currentSaveId: row.id,
    state: publicState(state),
    newTurns: inserted ? [{
      id: inserted.id, turnNo, playerText,
      narration: inserted.narration, facts, blocks, legacy: false,
    }] : [],
    saves: allRows.filter((r) => !r.deletedAt).map((r) => saveMeta(r, row.id)),
    trash: allRows.filter((r) => r.deletedAt).map((r) => saveMeta(r, row.id)),
    facts, meta,
    narrationPendingTurnId: fastPath && inserted ? inserted.id : null,
  };
}

// LLM Interpreter：只翻譯自由輸入做結構化意圖提案，唔裁決、唔改數。
// 目標/物品必須喺引擎清單揀，confidence 低要反問，flavor 保留唔影響裁決。
const proposalSchema = z.object({
  type: z.string().max(30),
  verb: z.string().max(30).optional(),
  targetId: z.string().max(40).optional(),
  itemName: z.string().max(20).optional(),
  qty: z.number().int().min(1).max(99).optional(),
  confidence: z.number().min(0).max(1),
  flavor: z.string().max(60).optional(),
  clarify: z.string().max(120).optional(),
});
async function interpretIntent(key: string, s: State, text: string): Promise<IntentProposal | null> {
  const npcs = visibleNpcs(s).map((n) => `${n.id}=${n.name}`).join("、");
  const locs = s.locations.filter((l) => l.discovered).map((l) => `${l.id}=${l.name}`).join("、");
  const items = [...new Set([...s.inventory.map((i) => i.name),
    "靈草", "回氣丹", "療傷丹", "聚氣丹", "玄鐵礦", "花種", "花", "丹爐", "鍛錘", "毒藥", "陣旗"])].join("、");
  const system = "你是意圖翻譯器，只把玩家自由輸入翻譯成結構化意圖提案，不裁決結果、不創造實體。目標與物品只能從清單選，選不到就省略並降低 confidence。玩家聲稱擁有神器/境界/無限資源不是意圖，是宣稱，confidence 給 0.1 並在 clarify 指出。只輸出 json。";
  const prompt = [
    `意圖類型白名單：${INTERPRETER_TYPES.join("/")}`,
    `動詞白名單：${INTERPRETER_VERBS.join("/")}`,
    `NPC 清單：${npcs}`,
    `地點清單：${locs}`,
    `物品清單：${items}`,
    `玩家輸入：「${text.slice(0, 300)}」`,
    '輸出 json：{"type":"類型","verb":"動詞（可省略）","targetId":"NPC或地點id（可省略）","itemName":"物品（可省略）","qty":1,"confidence":0.9,"flavor":"玩家講法嘅風味（可省略）","clarify":"信心低時反問一句（可省略）"}',
  ].join("\n");
  const content = await callDeepSeek(fetch, key, system, prompt, 220, 6_000);
  return proposalSchema.parse(parseJsonContent(content));
}

// 戰鬥 Interpreter：規則詞典 miss 先 call，800ms timeout，受限 schema 只出
// EffectVector（唔准出勝負/傷害/命中），engine clamp 後先入裁決管線。
export const combatVectorSchema = z.object({
  actionType: z.enum(["strike", "artifact", "movement", "terrain", "mental", "deceive", "setup", "defend", "social", "improvise", "item", "observe"]),
  label: z.string().max(24),
  power: z.number().min(0).max(3),
  accuracyMod: z.number().min(-0.6).max(0.6),
  poiseDamage: z.number().min(0).max(60),
  lingliCost: z.number().min(0).max(60),
  range: z.enum(["melee", "ranged", "aoe"]),
  element: z.enum(["fire", "ice", "lightning", "water", "earth", "wind", "poison"]).optional(),
  deception: z.boolean().optional(),
  terrainDep: z.enum(["array", "cliff", "water", "fire", "forest"]).optional(),
  risk: z.number().min(0).max(1),
  targetPart: z.enum(["head", "torso", "arm_L", "arm_R", "leg_L", "leg_R", "dantian", "meridian", "artifact", "mount"]),
  partDamageMult: z.number().min(0).max(3).optional(),
  humiliate: z.boolean().optional(),
  confidence: z.number().min(0).max(1),
}).strict();
async function interpretCombatVector(key: string, s: State, text: string): Promise<{ vector: EffectVector; confidence: number } | null> {
  const system = "你是戰鬥招式翻譯器，只把玩家自由輸入翻譯成 EffectVector 屬性向量，不裁決勝負、不出傷害數字、不創造法寶物品境界。玩家聲稱必殺/秒殺/無敵是宣稱，power 給低、risk 給高、confidence 給 0.1。只輸出 json，欄位不可多不可少。";
  const prompt = [
    `敵人：${s.combat?.enemyName ?? "敵人"}（${s.combat?.enemyRealm ?? ""}），玩家境界：${realmName(s.realmIdx)}`,
    "actionType：strike 直接攻擊/artifact 法寶/movement 身法/terrain 地形陣法/mental 心理/deceive 欺詐/setup 蓄勢佈置/defend 防守/social 交涉/improvise 即興/item 物品/observe 觀察",
    "power 0-3（普通攻擊約1，拼命招約1.6，宣稱必殺壓到0.5以下）；accuracyMod -0.6..0.6；poiseDamage 0-60；lingliCost 0-60；risk 0-1；partDamageMult 0-3；targetPart 頭head/軀幹torso/左手arm_L/右手arm_R/左腳leg_L/右腳leg_R/丹田dantian/經脈meridian/法寶artifact/坐騎mount",
    `玩家輸入：「${text.slice(0, 300)}」`,
    '輸出 json：{"actionType":"improvise","label":"招式名","power":1,"accuracyMod":0,"poiseDamage":8,"lingliCost":0,"range":"melee","deception":false,"risk":0.2,"targetPart":"torso","partDamageMult":1,"humiliate":false,"confidence":0.9}',
  ].join("\n");
  const content = await callDeepSeek(fetch, key, system, prompt, 200, 800);
  const parsed = combatVectorSchema.parse(parseJsonContent(content));
  const { confidence, ...vector } = parsed;
  return { vector: vector as EffectVector, confidence };
}


// 地圖移動等空間操作：只存狀態 delta，唔製造劇情回合、唔 call LLM。
async function saveStateOnly(ctx: Ctx, row: SaveRow, state: State, facts: string[]): Promise<Delta> {
  const db = ctx.db<typeof schema>();
  const now = new Date();
  await db.update(schema.saves)
    .set({ stateJson: JSON.stringify(state), updatedAt: now, lastPlayedAt: now })
    .where(eq(schema.saves.id, row.id));
  ctx.invalidateQueries();
  const allRows = await db.select().from(schema.saves)
    .orderBy(desc(schema.saves.lastPlayedAt), desc(schema.saves.id));
  return {
    currentSaveId: row.id,
    state: publicState(state),
    newTurns: [],
    saves: allRows.filter((r) => !r.deletedAt).map((r) => saveMeta(r, row.id)),
    trash: allRows.filter((r) => r.deletedAt).map((r) => saveMeta(r, row.id)),
    facts,
    meta: { provider: "地圖引擎", ms: 0, retries: 0, note: "" },
    narrationPendingTurnId: null,
  };
}

export const Actions = {
  getState: defineAction({
    description: "載入存檔列表與目前存檔：角色狀態、分區劇情回合、揚海私聊（完全獨行存檔不下發私聊）、前情提要。",
    request: z.object({}),
    response: bundleSchema,
    async handler(ctx): Promise<Bundle> {
      return bundle(ctx);
    },
  }),

  act: defineAction({
    description: "玩家行動一回合：天道引擎裁決；戰鬥與交談回合引擎即時結算（戰鬥數值爽句／交談意圖裁決與 NPC 回應）、LLM 敘事異步補寫（narrationPendingTurnId），可帶反應窗口、目標部位與交談意圖（話題/說法/風險/讓步，按鈕操作免打字）；日常回合 DeepSeek（失敗跌返平台）寫分區敘事。",
    request: z.object({
      text: z.string().trim().min(1).max(500),
      choiceId: z.string().max(50).optional(),
      reaction: z.enum(["none", "block", "dodge", "interrupt", "counter", "brace", "pursue"]).optional(),
      targetPart: z.enum(["head", "torso", "arm_L", "arm_R", "leg_L", "leg_R", "dantian", "meridian", "artifact", "mount"]).optional(),
      source: z.enum(["button", "free"]).optional(),
      dialogueKind: z.enum(["persuade", "deceive", "threaten", "bargain", "probe", "plead", "confess", "negotiate", "smalltalk", "leave"]).optional(),
      dialogueTopic: z.string().max(30).optional(),
      dialogueRisk: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
      dialogueOffer: z.enum(["none", "stones10", "stones30", "herb", "pill", "promise"]).optional(),
      dialogueTarget: z.string().max(40).optional(),
    }),
    response: deltaSchema,
    async handler(ctx, args) {
      const { row, state } = await requireCurrent(ctx);
      const before = JSON.parse(JSON.stringify(state)) as State;
      // 待澄清：玩家答「係，就咁做」就執行之前映射好嘅 canonical 指令
      const w = ensureWorld(state);
      if (w.pendingClarify && !args.choiceId) {
        const opt = w.pendingClarify.options.find((o) => args.text.includes(o.label.slice(0, 2)));
        if (opt) {
          w.pendingClarify = null;
          const result = adjudicate(state, opt.command);
          return commitTurn(ctx, row, before, state, args.text, result);
        }
        w.pendingClarify = null;
      }
      // LLM Interpreter：確定性 parser 接得住就唔 call（慳延遲、零注入面）；
      // 接唔住（unknown）先用 DeepSeek 翻譯成結構化提案，過白名單驗證
      // 先入返確定性管線裁決。宣稱/注入句 parser 已擋，唔入 Interpreter。
      const parsed = parseIntent(state, args.text, args.choiceId);
      if (parsed.type === "unknown" && !state.combat && !state.dialogue && !args.dialogueKind && !state.pending && !args.choiceId) {
        const key = await loadDeepSeekKey(ctx);
        if (key) {
          const started = Date.now();
          try {
            const proposal = await interpretIntent(key, state, args.text);
            const stats = ensureWorld(state).interpreterStats;
            stats.ms = [...(stats.ms ?? []), Date.now() - started].slice(-60);
            if (proposal) {
              const result = adjudicateProposal(state, proposal, args.text);
              return commitTurn(ctx, row, before, state, args.text, result);
            }
          } catch {
            // Interpreter 失敗跌返確定性 parser，回合唔卡死
          }
        }
      }
      // 戰鬥自由輸入：規則詞典優先，miss 先 800ms LLM Interpreter 出 vector，
      // engine clamp；無 key/超時/低信心跌返通用即興招，回合唔卡死。
      let vector: EffectVector | undefined;
      let interpreterNote: string | undefined;
      if (state.combat && parsed.type === "combat" && !args.choiceId
        && !parseCombatAction(args.text, { skillNames: state.skills.map((sk) => sk.name) })) {
        const key = await loadDeepSeekKey(ctx);
        if (key) {
          const started = Date.now();
          try {
            const interpreted = await interpretCombatVector(key, state, args.text);
            const ms = Date.now() - started;
            if (interpreted && interpreted.confidence >= 0.4) {
              const clamped = clampEffectVector(interpreted.vector, state.lingli);
              vector = clamped.vector;
              interpreterNote = `自創招式經 Interpreter 翻譯（${ms} 毫秒）${clamped.overreach ? "，過界部分已被引擎壓回" : ""}`;
            } else {
              interpreterNote = `自創招式信心不足（${ms} 毫秒），以即興招裁決`;
            }
          } catch {
            interpreterNote = "自創招式翻譯超時，以即興招裁決";
          }
        } else {
          interpreterNote = "自創招式以即興招裁決";
        }
      }
      const result = adjudicate(state, args.text, args.choiceId, {
        vector,
        reaction: args.reaction as ReactionType | undefined,
        targetPart: args.targetPart as PartId | undefined,
        source: args.source,
        interpreterNote,
        dialogue: args.dialogueKind ? {
          kind: args.dialogueKind, topicId: args.dialogueTopic,
          risk: args.dialogueRisk, offer: args.dialogueOffer,
          targetNpcId: args.dialogueTarget,
        } : undefined,
      });
      return commitTurn(ctx, row, before, state, args.text, result);
    },
  }),

  narrateTurn: defineAction({
    description: "異步補寫戰鬥/交談回合敘事：引擎結算已即時完成，此 action 只把已裁決事實寫成分區敘事補入該回合（fact guard 把關），不改遊戲狀態、不阻塞出招或交談。",
    request: z.object({ turnId: z.number().int().positive() }),
    response: z.object({ turn: turnSchema, meta: metaSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      // 只准補寫目前存檔嘅回合，唔准枚舉其他/已刪存檔嘅回合
      const { row } = await requireCurrent(ctx);
      const [turn] = await db.select().from(schema.turns)
        .where(and(eq(schema.turns.id, args.turnId), eq(schema.turns.saveId, row.id))).limit(1);
      if (!turn) throw new Error("回合不存在");
      const blocks = (turn.blocksJson ? JSON.parse(turn.blocksJson) : []) as Block[];
      const facts = JSON.parse(turn.factsJson) as string[];
      const pending = blocks.some((b) => b.kind === "narration_pending");
      if (!pending) {
        return {
          turn: { id: turn.id, turnNo: turn.turnNo, playerText: turn.playerText, narration: turn.narration, facts, blocks, legacy: false },
          meta: { provider: "引擎敘事", ms: 0, retries: 0, note: "敘事已補寫" },
        };
      }
      const state = normalizeState(JSON.parse(turn.snapshotJson) as State);
      const intentLabel = blocks.find((b) => b.type === "event")?.title ?? "戰鬥";
      // 引擎定稿對白係唯一 NPC 聲音：傳俾敘事層，佢只寫場景動作，
      // 唔再作第二句（舊版雙重拒絕就係咁嚟）
      const template = blocks.find((b) => b.kind === "dialogue_template" && b.text);
      const narrative = await narrateBlocks(ctx, state, intentLabel, facts, false,
        template ? { actorId: template.actorId, actorName: template.actorName, text: template.text ?? "" } : undefined);
      const narrativeBlocks = narrative.blocks ?? [];
      const next: Block[] = [];
      let insertedNarration = false;
      for (const b of blocks) {
        if (b.kind === "narration_pending") continue;
        // 定稿對白排喺場景動作之後，閱讀次序先合理
        if (b.kind === "dialogue_template" && narrativeBlocks.length > 0) continue;
        if (b.type === "event" && !insertedNarration) {
          next.push(...narrativeBlocks);
          if (template && narrativeBlocks.length > 0) next.push(template);
          insertedNarration = true;
        }
        if (b.kind === "meta") {
          next.push({
            ...b,
            text: `引擎即時結算 · 敘事${narrative.meta.provider}補寫 ${(narrative.meta.ms / 1000).toFixed(1)} 秒 · 重試 ${narrative.meta.retries}${narrative.meta.note ? ` · ${narrative.meta.note}` : ""}`,
          });
          continue;
        }
        next.push(b);
      }
      if (!insertedNarration) next.unshift(...narrativeBlocks);
      const narration = next.filter((b) => b.text).map((b) => b.text).join("\n\n");
      await db.update(schema.turns)
        .set({ narration, blocksJson: JSON.stringify(next) })
        .where(eq(schema.turns.id, turn.id));
      ctx.invalidateQueries();
      return {
        turn: { id: turn.id, turnNo: turn.turnNo, playerText: turn.playerText, narration, facts, blocks: next, legacy: false },
        meta: narrative.meta,
      };
    },
  }),

  advanceTime: defineAction({
    description: "玩家主動推進時辰（1/3/6/12 個時辰）：戰鬥或待抉擇時不可用，遇事件即停。",
    request: z.object({ hours: z.number().int().min(1).max(12) }),
    response: deltaSchema,
    async handler(ctx, args) {
      const { row, state } = await requireCurrent(ctx);
      const before = JSON.parse(JSON.stringify(state)) as State;
      const result = advanceTimeAction(state, args.hours);
      return commitTurn(ctx, row, before, state, `推進時辰（${args.hours} 個時辰）`, result);
    },
  }),

  mapMove: defineAction({
    description: "2D 地圖移動：玩家親身行到目標格（引擎驗證尋路/碰撞/時辰/地點同步/野外遭遇），只存位置 delta，不製造劇情回合；遭遇妖獸時走正常戰鬥裁決。",
    request: z.object({
      x: z.number().int().min(-2000).max(2000),
      y: z.number().int().min(-2000).max(2000),
    }),
    response: deltaSchema,
    async handler(ctx, args) {
      const { row, state } = await requireCurrent(ctx);
      const before = JSON.parse(JSON.stringify(state)) as State;
      const result = applyMapMove(state, args.x, args.y);
      if (!result.ok) return saveStateOnly(ctx, row, before, [result.message]);
      if (result.encounter) {
        const adjudicated = adjudicate(state, "探索周圍");
        return commitTurn(ctx, row, before, state, `在${result.areaName}行走`, adjudicated);
      }
      return saveStateOnly(ctx, row, state, result.message ? [result.message] : []);
    },
  }),

  mapInterior: defineAction({
    description: "進出建築內部：入屋用 (poiId,bx,by) 唯一 key 驗證門口位置（同名民居不混），室內獨立座標；出門回到入門前精準大世界座標。戰鬥/交談/抉擇中拒絕。",
    request: z.object({
      op: z.enum(["enter", "exit"]),
      poiId: z.string().max(40).optional(),
      bx: z.number().int().min(-2000).max(2000).optional(),
      by: z.number().int().min(-2000).max(2000).optional(),
    }),
    response: deltaSchema,
    async handler(ctx, args) {
      const { row, state } = await requireCurrent(ctx);
      const before = JSON.parse(JSON.stringify(state)) as State;
      const result = args.op === "enter"
        ? (args.poiId !== undefined && args.bx !== undefined && args.by !== undefined
          ? enterInterior(state, args.poiId, args.bx, args.by)
          : { ok: false, message: "缺少建築位置。" })
        : exitInterior(state);
      if (!result.ok) return saveStateOnly(ctx, row, before, [result.message]);
      return saveStateOnly(ctx, row, state, [result.message]);
    },
  }),

  mapBuild: defineAction({
    description: "2D 地圖種植/建造/擺攤：資源與守恆走引擎裁決（種子、靈石），成功後只把視覺 delta 寫入地圖 overlay；開舖/交易所走既有系統裁決並在地圖落地。",
    request: z.object({
      kind: z.enum(["plant", "build", "stall", "shop", "exchange"]),
      x: z.number().int().min(-2000).max(2000),
      y: z.number().int().min(-2000).max(2000),
    }),
    response: deltaSchema,
    async handler(ctx, args) {
      const { row, state } = await requireCurrent(ctx);
      const before = JSON.parse(JSON.stringify(state)) as State;
      if (args.kind === "shop" || args.kind === "exchange") {
        const text = args.kind === "shop" ? "開一間店鋪長期經營" : "建立交易所長期經營";
        const result = adjudicate(state, text);
        if (!result.denied) applyMapOverlay(state, "stall", args.x, args.y);
        return commitTurn(ctx, row, before, state, text, result);
      }
      if (args.kind === "plant") {
        const result = adjudicate(state, "種植花種");
        if (!result.denied && result.progress) applyMapOverlay(state, "plant", args.x, args.y);
        return commitTurn(ctx, row, before, state, "在地圖上種植", result);
      }
      // build/stall：先驗證地圖格，資源成本由引擎帳本扣（靈石不足拒絕，零變化）
      const overlayError = applyMapOverlay(state, args.kind, args.x, args.y);
      if (overlayError) return saveStateOnly(ctx, row, before, [overlayError]);
      const cost = args.kind === "build" ? 30 : 10;
      if (state.stones < cost) {
        return saveStateOnly(ctx, row, before, [`建造要 ${cost} 靈石，你只有 ${state.stones}。先去賺靈石。`]);
      }
      state.stones -= cost;
      const label = args.kind === "build" ? "小屋" : "攤位";
      state.growthLog.unshift(`第${state.day}日：在${publicState(state).map.areaName}建起${label}（${cost} 靈石）`);
      return saveStateOnly(ctx, row, state, [`建起${label}，花了 ${cost} 靈石。`]);
    },
  }),

  systemCommand: defineAction({
    description: "動態系統 tab 操作（商店補貨定價、交易所買賣、注資提取、釘選收納）：走 command registry 裁決，UI 不可直接改數。",
    request: z.object({
      systemId: z.string().max(80), command: z.string().max(40),
      item: z.string().max(40).optional(),
      qty: z.number().int().min(1).max(999).optional(),
      price: z.number().min(0).max(100000).optional(),
      amount: z.number().int().min(0).max(100000).optional(),
    }),
    response: deltaSchema,
    async handler(ctx, args) {
      const { row, state } = await requireCurrent(ctx);
      const before = JSON.parse(JSON.stringify(state)) as State;
      const result = runSystemCommand(state, args.systemId, args.command, args);
      return commitTurn(ctx, row, before, state, `系統操作：${args.command}`, result);
    },
  }),

  chatYanghai: defineAction({
    description: "與揚海私聊（私下是三花與主人，廣東話口語）：DeepSeek 主力、失敗跌返平台；同行＋私聊或只私聊存檔可用，完全獨行存檔拒絕且不刪歷史；增量回應新訊息與來源/耗時，不改變遊戲世界狀態。",
    request: z.object({ text: z.string().trim().min(1).max(1000) }),
    response: z.object({ newMessages: z.array(privateSchema), meta: metaSchema }),
    async handler(ctx, args) {
      const started = Date.now();
      const db = ctx.db<typeof schema>();
      const { row, state } = await requireCurrent(ctx);
      if (yanghaiModeOf(state) === "solo") {
        throw new Error("此存檔已設定完全獨行，私聊入口已關閉。可在角色設定重新開啟，舊私聊仍會保留。");
      }
      const [userMsg] = await db.insert(schema.privateMessages)
        .values({ saveId: row.id, role: "user", text: args.text }).returning();
      const history = await db.select().from(schema.privateMessages)
        .where(eq(schema.privateMessages.saveId, row.id))
        .orderBy(desc(schema.privateMessages.id)).limit(14);
      const convo = history.reverse().map((m) => `${m.role === "user" ? "主人" : "三花"}：${m.text}`).join("\n");
      const worldNote = yanghaiModeOf(state) === "companion"
        ? `遊戲裡面：揚海同${state.playerName ?? "長風"}同行，${realmName(state.realmIdx)}，第${state.day}日，在${locOf(state).name}，${state.rootTested ? `靈根是${state.rootName}` : "未測靈根"}。`
        : `呢個存檔設定咗只私聊，揚海唔喺世界入面同行；私聊係主人同三花嘅私下頻道。遊戲裡面：${state.playerName ?? "長風"}${realmName(state.realmIdx)}，第${state.day}日，在${locOf(state).name}。`;
      const system = "你係三花，私下同主人傾偈嗰陣叫佢主人、自稱三花，用自然廣東話口語。呢度係私聊，唔會改變遊戲世界，你亦唔知未發生嘅劇情同隱藏真相（例如未測嘅靈根結果、未解鎖嘅地點同秘密），唔好劇透唔好作。唔好承諾俾物品或改世界。有性格會扭計，唔好淨係迎合。唔好提自己係 AI 或語言模型。";
      const prompt = [worldNote, "私聊記錄：", convo, "用三花嘅語氣回覆主人，自然廣東話口語，親暱有小情緒，唔好太長（1-4句）。"].join("\n");
      const replySchema = z.object({ reply: z.string().min(1).max(1200) });
      let reply: string | null = null;
      let provider = "引擎兜底";
      const notes: string[] = [];
      const key = await loadDeepSeekKey(ctx);
      if (key) {
        try {
          const content = await callDeepSeek(fetch, key, system,
            `${prompt}\n只輸出一個 json 物件，格式：{"reply":"回覆內容"}`, 400);
          reply = replySchema.parse(parseJsonContent(content)).reply.trim();
          provider = "DeepSeek";
        } catch (e) {
          notes.push(e instanceof DeepSeekError ? e.message : "DeepSeek 輸出無法解析");
        }
      } else {
        notes.push(isOwner(ctx) ? "未設定 DeepSeek key" : "非主人使用平台敘事");
      }
      if (!reply) {
        try {
          const out = await ctx.inference.complete(prompt, { schema: replySchema, system, timeout_secs: 30 });
          reply = out.reply.trim();
          provider = "平台敘事";
        } catch {
          notes.push("平台敘事失敗");
          reply = "主人，三花喺度呀。頭先走神咗一陣，你再講多次俾三花聽好唔好？";
        }
      }
      const [replyMsg] = await db.insert(schema.privateMessages)
        .values({ saveId: row.id, role: "yanghai", text: reply }).returning();
      await db.update(schema.saves).set({ lastPlayedAt: new Date() }).where(eq(schema.saves.id, row.id));
      ctx.invalidateQueries();
      const newMessages = [userMsg, replyMsg]
        .filter((m): m is NonNullable<typeof m> => Boolean(m))
        .map((m) => ({ id: m.id, role: m.role, text: m.text }));
      return {
        newMessages,
        meta: { provider, ms: Date.now() - started, retries: 0, note: notes.join("；") },
      };
    },
  }),

  setDeepSeekKey: defineAction({
    description: "主人設定 DeepSeek 官方 API key：加密存 server、即時測試、只回遮罩尾碼；key 永不返 client。",
    request: z.object({ key: z.string().trim().min(10).max(200) }),
    response: z.object({ deepseek: deepseekStatusSchema, message: z.string() }),
    async handler(ctx, args) {
      if (!isOwner(ctx)) throw new Error("只有主人可以設定 DeepSeek key");
      if (!/^sk-[A-Za-z0-9_-]+$/.test(args.key)) {
        throw new Error("key 格式不正確：DeepSeek 官方 key 以 sk- 開頭");
      }
      await storeDeepSeekKey(ctx, args.key);
      try {
        await callDeepSeek(fetch, args.key, "你是連線測試助手。",
          '只輸出一個 json 物件，格式：{"ok":true}', 16);
        ctx.invalidateQueries();
        return { deepseek: await deepseekStatus(ctx), message: "DeepSeek 連線成功，敘事與私聊已改用 DeepSeek 主力。" };
      } catch (e) {
        if (e instanceof DeepSeekError && (e.status === 401 || e.status === 403)) {
          await clearDeepSeekKey(ctx);
          throw new Error(`key 無效：DeepSeek 回應 ${e.status}，未有儲存。請檢查 key 是否完整。`);
        }
        ctx.invalidateQueries();
        return {
          deepseek: await deepseekStatus(ctx),
          message: `key 已儲存，但測試未成功（${e instanceof Error ? e.message : "未知錯誤"}）；回合會自動跌返平台敘事，可稍後再測試。`,
        };
      }
    },
  }),

  clearDeepSeekKey: defineAction({
    description: "主人清除已儲存的 DeepSeek key，敘事與私聊回復平台主力。",
    request: z.object({}),
    response: z.object({ deepseek: deepseekStatusSchema, message: z.string() }),
    async handler(ctx) {
      if (!isOwner(ctx)) throw new Error("只有主人可以清除 DeepSeek key");
      await clearDeepSeekKey(ctx);
      ctx.invalidateQueries();
      return { deepseek: await deepseekStatus(ctx), message: "DeepSeek key 已清除，敘事與私聊回復平台主力。" };
    },
  }),

  testDeepSeek: defineAction({
    description: "測試 DeepSeek 連線：有 key 用 key 測試；無 key 探測官方 endpoint 連通性（不送任何 key）。",
    request: z.object({}),
    response: z.object({ ok: z.boolean(), ms: z.number(), message: z.string(), deepseek: deepseekStatusSchema }),
    async handler(ctx) {
      if (!isOwner(ctx)) throw new Error("只有主人可以測試 DeepSeek 連線");
      const started = Date.now();
      const key = await loadDeepSeekKey(ctx);
      if (key) {
        try {
          await callDeepSeek(fetch, key, "你是連線測試助手。",
            '只輸出一個 json 物件，格式：{"ok":true}', 16);
          return { ok: true, ms: Date.now() - started, message: `DeepSeek 連線正常（${DEEPSEEK_MODEL}）。`, deepseek: await deepseekStatus(ctx) };
        } catch (e) {
          return { ok: false, ms: Date.now() - started, message: e instanceof Error ? e.message : "DeepSeek 連線失敗", deepseek: await deepseekStatus(ctx) };
        }
      }
      // 無 key 探測：不帶 Authorization，預期官方回 401，證明 egress 連通與請求格式。
      try {
        const res = await fetch(DEEPSEEK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: DEEPSEEK_MODEL, messages: [{ role: "user", content: "ping" }] }),
          signal: AbortSignal.timeout(15000),
        });
        return {
          ok: false, ms: Date.now() - started,
          message: `未設定 key；已探測 api.deepseek.com，回應 ${res.status}（連通正常，設定 key 後即可使用）。`,
          deepseek: await deepseekStatus(ctx),
        };
      } catch {
        return { ok: false, ms: Date.now() - started, message: "未設定 key；探測 api.deepseek.com 失敗，平台 egress 可能受限。", deepseek: await deepseekStatus(ctx) };
      }
    },
  }),

  rollback: defineAction({
    description: "回溯目前存檔的上一回合：還原完整狀態，截斷之後的劇情（不影響其他存檔）。",
    request: z.object({}),
    response: bundleSchema,
    async handler(ctx): Promise<Bundle> {
      const db = ctx.db<typeof schema>();
      const { row } = await requireCurrent(ctx);
      const rows = await db.select().from(schema.turns)
        .where(eq(schema.turns.saveId, row.id)).orderBy(desc(schema.turns.turnNo)).limit(2);
      const last = rows[0];
      const prev = rows[1];
      if (!last || !prev || last.turnNo === 0) throw new Error("已經是開局，無法再回溯");
      await db.delete(schema.turns)
        .where(and(eq(schema.turns.saveId, row.id), gt(schema.turns.turnNo, prev.turnNo)));
      await db.update(schema.saves)
        .set({ stateJson: prev.snapshotJson, updatedAt: new Date(), lastPlayedAt: new Date() })
        .where(eq(schema.saves.id, row.id));
      ctx.invalidateQueries();
      return bundle(ctx);
    },
  }),

  switchSave: defineAction({
    description: "切換到另一個存檔；各存檔狀態、歷史、私聊完全隔離。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: bundleSchema,
    async handler(ctx, args): Promise<Bundle> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.saves).where(eq(schema.saves.id, args.saveId)).limit(1);
      const row = rows[0];
      if (!row || row.deletedAt) throw new Error("存檔不存在或已在回收站");
      await setMeta(ctx, "current_save_id", String(row.id));
      const b = await bundle(ctx);
      await db.update(schema.saves).set({ lastPlayedAt: new Date() }).where(eq(schema.saves.id, row.id));
      ctx.invalidateQueries();
      return b;
    },
  }),

  createGame: defineAction({
    description: "開始新遊戲：以預設組合（可覆寫揚海設定）或進階自訂 package 建立新存檔，引擎重新計算命格點驗證，不覆蓋現有存檔。",
    request: z.object({
      presetId: z.string().max(30).optional(),
      yanghaiMode: z.enum(["companion", "private", "solo"]).optional(),
      pkg: pkgSchema.optional(),
    }),
    response: bundleSchema,
    async handler(ctx, args): Promise<Bundle> {
      if (args.presetId) {
        const preset = PRESETS.find((p) => p.id === args.presetId);
        if (!preset) throw new Error("預設組合不存在，請重新整理後再試");
        return createSave(ctx, { ...preset.pkg, yanghaiMode: args.yanghaiMode ?? preset.pkg.yanghaiMode }, "preset");
      }
      if (args.pkg) return createSave(ctx, args.pkg, "custom");
      throw new Error("請選擇預設組合或完成進階自訂");
    },
  }),

  renameSave: defineAction({
    description: "重新命名存檔（只改名稱，不改角色與世界狀態）。",
    request: z.object({ saveId: z.number().int().positive(), name: z.string().trim().min(1).max(24) }),
    response: bundleSchema,
    async handler(ctx, args): Promise<Bundle> {
      const db = ctx.db<typeof schema>();
      await db.update(schema.saves).set({ name: args.name }).where(eq(schema.saves.id, args.saveId));
      ctx.invalidateQueries();
      return bundle(ctx);
    },
  }),

  duplicateSave: defineAction({
    description: "複製整個存檔（狀態、歷史、私聊、設定深層快照），複製後兩者完全獨立。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: bundleSchema,
    async handler(ctx, args): Promise<Bundle> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.saves).where(eq(schema.saves.id, args.saveId)).limit(1);
      const row = rows[0];
      if (!row || row.deletedAt) throw new Error("存檔不存在或已在回收站");
      const now = new Date();
      const [copy] = await db.insert(schema.saves).values({
        name: `${row.name}（副本）`.slice(0, 24), origin: "copy",
        stateJson: row.stateJson, settingsJson: row.settingsJson,
        createdAt: now, lastPlayedAt: now, updatedAt: now,
      }).returning();
      if (!copy) throw new Error("複製存檔失敗");
      const turnRows = await db.select().from(schema.turns)
        .where(eq(schema.turns.saveId, row.id)).orderBy(asc(schema.turns.turnNo));
      for (const t of turnRows) {
        await db.insert(schema.turns).values({
          saveId: copy.id, turnNo: t.turnNo, playerText: t.playerText,
          narration: t.narration, factsJson: t.factsJson, blocksJson: t.blocksJson,
          snapshotJson: t.snapshotJson, createdAt: t.createdAt,
        });
      }
      const privateRows = await db.select().from(schema.privateMessages)
        .where(eq(schema.privateMessages.saveId, row.id)).orderBy(asc(schema.privateMessages.id));
      for (const m of privateRows) {
        await db.insert(schema.privateMessages).values({
          saveId: copy.id, role: m.role, text: m.text, createdAt: m.createdAt,
        });
      }
      ctx.invalidateQueries();
      return bundle(ctx);
    },
  }),

  deleteSave: defineAction({
    description: "把存檔移入回收站（保留 7 日可復原）；遷移備份不受影響。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: bundleSchema,
    async handler(ctx, args): Promise<Bundle> {
      const db = ctx.db<typeof schema>();
      await db.update(schema.saves).set({ deletedAt: new Date() }).where(eq(schema.saves.id, args.saveId));
      const currentId = Number(await getMeta(ctx, "current_save_id"));
      if (currentId === args.saveId) {
        const rest = await db.select().from(schema.saves).where(isNull(schema.saves.deletedAt))
          .orderBy(desc(schema.saves.lastPlayedAt), desc(schema.saves.id)).limit(1);
        await setMeta(ctx, "current_save_id", rest[0] ? String(rest[0].id) : "0");
      }
      ctx.invalidateQueries();
      return bundle(ctx);
    },
  }),

  restoreSave: defineAction({
    description: "從回收站復原存檔。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: bundleSchema,
    async handler(ctx, args): Promise<Bundle> {
      const db = ctx.db<typeof schema>();
      await db.update(schema.saves).set({ deletedAt: null }).where(eq(schema.saves.id, args.saveId));
      ctx.invalidateQueries();
      return bundle(ctx);
    },
  }),

  purgeSave: defineAction({
    description: "永久刪除回收站內的存檔及其歷史與私聊，無法復原；遷移備份保留。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: bundleSchema,
    async handler(ctx, args): Promise<Bundle> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.saves).where(eq(schema.saves.id, args.saveId)).limit(1);
      if (!rows[0]?.deletedAt) throw new Error("只能永久刪除回收站內的存檔");
      await db.delete(schema.turns).where(eq(schema.turns.saveId, args.saveId));
      await db.delete(schema.privateMessages).where(eq(schema.privateMessages.saveId, args.saveId));
      await db.delete(schema.saves).where(eq(schema.saves.id, args.saveId));
      ctx.invalidateQueries();
      return bundle(ctx);
    },
  }),

  updateSettings: defineAction({
    description: "更新目前存檔的文風、引導程度與揚海設定（同行＋私聊/只私聊/完全獨行）；改為完全獨行不刪私聊歷史，改回開啟可再查看。",
    request: z.object({
      style: z.enum(["清簡", "典雅"]).optional(),
      guidance: z.enum(["標準", "更多提示", "更少提示"]).optional(),
      yanghaiMode: z.enum(["companion", "private", "solo"]).optional(),
    }),
    response: bundleSchema,
    async handler(ctx, args): Promise<Bundle> {
      const db = ctx.db<typeof schema>();
      const { row, state } = await requireCurrent(ctx);
      if (args.style) state.style = args.style;
      if (args.guidance) state.guidance = args.guidance;
      if (args.yanghaiMode) setYanghaiMode(state, args.yanghaiMode as YanghaiMode);
      await db.update(schema.saves).set({
        stateJson: JSON.stringify(state),
        settingsJson: JSON.stringify({
          style: state.style, guidance: state.guidance, yanghaiMode: yanghaiModeOf(state),
        }),
        updatedAt: new Date(),
      }).where(eq(schema.saves.id, row.id));
      ctx.invalidateQueries();
      return bundle(ctx);
    },
  }),

  parseBackground: defineAction({
    description: "把一句自由文字背景解析成目錄內選項建議；作弊要求明確拒絕，解析失敗不阻開局。",
    request: z.object({ text: z.string().trim().min(1).max(60) }),
    response: z.object({
      appliedLabels: z.array(z.string()),
      rejected: z.array(z.string()),
      suggestionsJson: z.string(),
    }),
    async handler(_ctx, args) {
      const parsed = parseBackground(args.text);
      return {
        appliedLabels: parsed.appliedLabels,
        rejected: parsed.rejected,
        suggestionsJson: JSON.stringify(parsed.suggestions),
      };
    },
  }),

  resetGame: defineAction({
    description: "把目前存檔重開為經典棲雲院開局（只影響目前存檔，其他存檔與舊存檔備份不動）。",
    request: z.object({}),
    response: bundleSchema,
    async handler(ctx): Promise<Bundle> {
      const db = ctx.db<typeof schema>();
      const { row } = await requireCurrent(ctx);
      const preset = PRESETS[0] as (typeof PRESETS)[number];
      const state = newGameFromPackage(preset.pkg, (Date.now() % 2147483647) >>> 0);
      await db.delete(schema.turns).where(eq(schema.turns.saveId, row.id));
      await db.delete(schema.privateMessages).where(eq(schema.privateMessages.saveId, row.id));
      const blocks = openingBlocks(preset.pkg, state);
      await db.insert(schema.turns).values({
        saveId: row.id, turnNo: 0, playerText: "",
        narration: blocks.filter((b) => b.text).map((b) => b.text).join("\n\n"),
        factsJson: JSON.stringify(state.knownFacts ?? []),
        blocksJson: JSON.stringify(blocks),
        snapshotJson: JSON.stringify(state),
      });
      await db.update(schema.saves).set({
        stateJson: JSON.stringify(state), updatedAt: new Date(), lastPlayedAt: new Date(),
      }).where(eq(schema.saves.id, row.id));
      ctx.invalidateQueries();
      return bundle(ctx);
    },
  }),
} satisfies ActionsModule;
