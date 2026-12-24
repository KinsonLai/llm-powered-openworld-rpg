// 第二期進化核心：訂單簿撮合、受限 DSL 插件沙盒、LLM Interpreter 驗證、
// 世界模擬純函數、延遲統計。全部 deterministic、無任意 code 執行：
// 插件只係 data 規則，Interpreter 只係提案，裁決永遠喺 engine。
import { clamp, hash01, hash32, rngFrom, round2 } from "./kernel";

// ════════════════ 交易所訂單簿（price-time priority） ════════════════
export interface Order {
  id: string; side: "buy" | "sell"; price: number; qty: number;
  owner: string; // "player" 或 NPC 商號名
  seq: number; day: number;
}
export interface Trade {
  price: number; qty: number; buyer: string; seller: string; day: number;
}
export interface OrderBook { bids: Order[]; asks: Order[]; seq: number }
export const emptyBook = (): OrderBook => ({ bids: [], asks: [], seq: 0 });


// 掛單撮合：市價單 price=0（買用無限價、賣用零價）；限價單只同
// 價格合適嘅對手成交，成交價用掛單方（maker）價格，時間優先。
// 未成交部分掛入簿（市價單未成交部分取消，唔掛）。
export function placeOrder(
  book: OrderBook, side: "buy" | "sell", price: number, qty: number,
  owner: string, day: number,
): { trades: Trade[]; filled: number; remaining: number; avgPrice: number; restingId: string | null } {
  const trades: Trade[] = [];
  let remaining = Math.max(0, Math.floor(qty));
  const isMarket = price <= 0;
  const opposite = side === "buy" ? book.asks : book.bids;
  // price-time priority：買單食最低 ask、賣單食最高 bid，同價先到先得
  opposite.sort((a, b) => side === "buy"
    ? a.price - b.price || a.seq - b.seq
    : b.price - a.price || a.seq - b.seq);
  let totalValue = 0;
  while (remaining > 0 && opposite.length > 0) {
    const maker = opposite[0] as Order;
    if (maker.owner === owner) break; // 自成交禁止（洗售第一道閘）
    if (!isMarket && side === "buy" && maker.price > price) break;
    if (!isMarket && side === "sell" && maker.price < price) break;
    const fill = Math.min(remaining, maker.qty);
    trades.push({
      price: maker.price, qty: fill, day,
      buyer: side === "buy" ? owner : maker.owner,
      seller: side === "sell" ? owner : maker.owner,
    });
    totalValue += maker.price * fill;
    remaining -= fill;
    maker.qty -= fill;
    if (maker.qty <= 0) opposite.shift();
  }
  const filled = Math.floor(qty) - remaining;
  let restingId: string | null = null;
  if (remaining > 0 && !isMarket) {
    book.seq += 1;
    restingId = `ord-${book.seq}`;
    const order: Order = { id: restingId, side, price: round2(price), qty: remaining, owner, seq: book.seq, day };
    (side === "buy" ? book.bids : book.asks).push(order);
  }
  return {
    trades, filled, remaining,
    avgPrice: filled > 0 ? round2(totalValue / filled) : 0,
    restingId,
  };
}
export function cancelOrder(book: OrderBook, orderId: string, owner: string): boolean {
  for (const side of [book.bids, book.asks]) {
    const i = side.findIndex((o) => o.id === orderId && o.owner === owner);
    if (i >= 0) { side.splice(i, 1); return true; }
  }
  return false;
}
export function bookDepth(book: OrderBook, levels = 5): { bids: [number, number][]; asks: [number, number][] } {
  const agg = (orders: Order[], desc: boolean) => {
    const m = new Map<number, number>();
    for (const o of orders) m.set(o.price, (m.get(o.price) ?? 0) + o.qty);
    return [...m.entries()].sort((a, b) => (desc ? b[0] - a[0] : a[0] - b[0])).slice(0, levels)
      .map(([p, q]) => [p, q] as [number, number]);
  };
  return { bids: agg(book.bids, true), asks: agg(book.asks, false) };
}
export interface Candle { day: number; open: number; high: number; low: number; close: number; volume: number }
export function updateCandle(candles: Candle[], day: number, price: number, volume: number): Candle[] {
  const last = candles[candles.length - 1];
  if (last && last.day === day) {
    last.high = Math.max(last.high, price);
    last.low = Math.min(last.low, price);
    last.close = price;
    last.volume += volume;
  } else {
    candles.push({ day, open: price, high: price, low: price, close: price, volume });
  }
  return candles.slice(-60);
}
// NPC 做市：圍繞 fair value 掛買賣盤，深度有限——大手買入會行穿簿推高價，
// 即日賣返行穿 bid 壓低價，操縱自然蝕價差，唔使硬編滑點。
export function seedMarketMaker(book: OrderBook, fair: number, seed: number, ticker: string, day: number) {
  const owners = ["坊市商會", "散修盟", "青嵐宗外務堂", "城主府"];
  for (let i = 0; i < 6; i++) {
    const spread = 0.01 + i * 0.018;
    const qty = 60 + Math.floor(hash01(seed, ticker, "mm", i, day) * 90);
    book.seq += 1;
    book.asks.push({
      id: `mm-a-${book.seq}`, side: "sell", price: round2(fair * (1 + spread)),
      qty, owner: owners[i % owners.length] as string, seq: book.seq, day,
    });
    book.seq += 1;
    book.bids.push({
      id: `mm-b-${book.seq}`, side: "buy", price: round2(fair * (1 - spread)),
      qty, owner: owners[(i + 2) % owners.length] as string, seq: book.seq, day,
    });
  }
}
// 洗售偵測：短窗內對倒（買完即賣/賣完即買）且量大，標記並加重費用
export function washTradeScore(
  history: { day: number; side: string; qty: number }[], day: number, side: string, qty: number,
): number {
  let score = 0;
  for (const h of history) {
    if (h.side !== side && day - h.day <= 3) score += Math.min(h.qty, qty);
  }
  return score;
}

// ════════════════ Temporary codebase：三層漏斗 + DSL 沙盒 ════════════════
// 唔執行任意 code。插件 = data 規則清單，host 逐條解釋執行，
// 只可以 propose transfer/event，ledger 守恆檢查決定接受定拒絕。
export type PluginLayer = "data" | "recipe" | "dsl";
export interface PluginRule {
  when: { field: string; op: ">" | "<" | ">=" | "<=" | "=="; value: number };
  then: {
    action: "proposeTransfer" | "emitEvent" | "proposeItem";
    from?: string; to?: string; amount?: number; item?: string; qty?: number; event?: string;
  };
}
export interface PluginDef {
  id: string; name: string; layer: PluginLayer; rules: PluginRule[];
  status: "candidate" | "active" | "expired" | "revoked" | "promoted";
  createdDay: number; expiresDay: number; renewals: number;
  uses: number; errors: number; version: number;
  testReport: string;
  snapshot?: Record<string, number>; // 啟用前帳戶快照，rollback 用
}
export const PLUGIN_FIELDS = [
  "stones", "fame", "heart", "wanted", "realmIdx", "day", "exposure",
  "shopCash", "holdingsValue", "plots", "systems",
] as const;
export const PLUGIN_ACCOUNTS = ["player", "shop", "exchange", "farm", "intel", "casino", "world"] as const;
export const PLUGIN_LIMITS = {
  maxRules: 24, fuel: 200, timeoutMs: 50, maxProposals: 8,
  candidateDays: 7, activeDays: 30, maxRenewals: 3,
};

export interface GateRequest {
  description: string;
  needsNewMath: boolean;      // 需要新數值運算/狀態機
  triedRecipeFailed: boolean; // 試過 recipe 表達唔到並有記錄
  repeatCount: number;        // 同類請求次數
  estimatedRules: number;     // 預計規則數（≤24 先入 DSL）
  explicitCustom: boolean;    // 玩家明講要 custom logic
}
export function codegenGate(req: GateRequest): { decision: PluginLayer | "reject"; reason: string } {
  const d = req.description;
  if (/無限|刷錢|改數值|免費|複製/.test(d)) {
    return { decision: "reject", reason: "需求本身違反守恆，邊一層都唔批" };
  }
  if (!req.needsNewMath && !req.explicitCustom) {
    return { decision: "data", reason: "現有 primitive 嘅 data 聲明表達得到（約八成需求），唔使 gen code" };
  }
  if (!req.triedRecipeFailed) {
    return { decision: "recipe", reason: "未試過 recipe DSL 先唔入 codegen——先用 recipe 組合，失敗有記錄先升級" };
  }
  if (req.repeatCount < 2 && !req.explicitCustom) {
    return { decision: "recipe", reason: "單次請求唔值得 gen 插件，先用 recipe 頂住，重複出現先升級" };
  }
  if (req.estimatedRules > PLUGIN_LIMITS.maxRules) {
    return { decision: "reject", reason: `預計 ${req.estimatedRules} 條規則超出上限 ${PLUGIN_LIMITS.maxRules}，拆細需求再申請` };
  }
  return { decision: "dsl", reason: "現有 primitive 表達唔到、試過 recipe 失敗、需求重複或明講 custom——批受限 DSL 插件，唔係任意 code" };
}

const FORBIDDEN_TOKENS = new RegExp(['ev'+'al','func'+'tion','=>','imp'+'ort','req'+'uire','pro'+'cess','fet'+'ch','http','Da'+'te','Math\\.random','__proto__','constr'+'uctor','proto'+'type','wh'+'ile','for\\s*\\('].join('|'));
export function validatePlugin(def: PluginDef): string[] {
  const errs: string[] = [];
  if (def.rules.length === 0) errs.push("插件冇規則");
  if (def.rules.length > PLUGIN_LIMITS.maxRules) errs.push(`規則 ${def.rules.length} 條超出上限 ${PLUGIN_LIMITS.maxRules}`);
  const raw = JSON.stringify(def);
  if (FORBIDDEN_TOKENS.test(raw)) errs.push("靜態掃描：含禁止 token（任意 code/network/時鐘/隨機）");
  if (raw.length > 8192) errs.push("插件定義超出 8KB 上限");
  for (const [i, r] of def.rules.entries()) {
    if (!(PLUGIN_FIELDS as readonly string[]).includes(r.when.field)) errs.push(`規則${i}：field ${r.when.field} 唔喺白名單`);
    if (!Number.isFinite(r.when.value)) errs.push(`規則${i}：比較值唔係有限數`);
    const t = r.then;
    if (t.action === "proposeTransfer") {
      if (!(PLUGIN_ACCOUNTS as readonly string[]).includes(t.from ?? "")) errs.push(`規則${i}：from 帳戶唔合法`);
      if (!(PLUGIN_ACCOUNTS as readonly string[]).includes(t.to ?? "")) errs.push(`規則${i}：to 帳戶唔合法`);
      if (t.from === t.to) errs.push(`規則${i}：自己轉俾自己係無效交易`);
      if (!Number.isFinite(t.amount) || (t.amount ?? 0) <= 0 || (t.amount ?? 0) > 1000) errs.push(`規則${i}：金額要喺 1–1000`);
    }
    if (t.action === "proposeItem" && ((t.qty ?? 0) <= 0 || (t.qty ?? 0) > 4)) errs.push(`規則${i}：物品數量要喺 1–4`);
    if (t.action === "emitEvent" && !(t.event ?? "").trim()) errs.push(`規則${i}：event 唔可以空`);
  }
  return errs;
}

export interface Proposal {
  action: "proposeTransfer" | "emitEvent" | "proposeItem";
  from?: string; to?: string; amount?: number; item?: string; qty?: number; event?: string;
}
// 沙盒執行：snapshot 入、proposals 出。fuel 計步、seeded RNG、
// 無 network/fs/時鐘。插件永遠掂唔到 live state。
export function runPlugin(
  def: PluginDef, snapshot: Record<string, number>, seed: number,
): { proposals: Proposal[]; fuelUsed: number; error?: string } {
  const started = Date.now();
  const rand = rngFrom(seed);
  void rand; // seeded RNG 已注入（規則暫時唔用隨機，保留介面）
  const proposals: Proposal[] = [];
  let fuel = 0;
  for (const rule of def.rules) {
    fuel += 1;
    if (fuel > PLUGIN_LIMITS.fuel) return { proposals: [], fuelUsed: fuel, error: "fuel 耗盡，插件被中止" };
    if (Date.now() - started > PLUGIN_LIMITS.timeoutMs) return { proposals: [], fuelUsed: fuel, error: "執行超時，插件被中止" };
    const v = snapshot[rule.when.field] ?? 0;
    const hit = rule.when.op === ">" ? v > rule.when.value
      : rule.when.op === "<" ? v < rule.when.value
      : rule.when.op === ">=" ? v >= rule.when.value
      : rule.when.op === "<=" ? v <= rule.when.value
      : v === rule.when.value;
    if (!hit) continue;
    fuel += 2;
    if (proposals.length >= PLUGIN_LIMITS.maxProposals) break;
    proposals.push({ ...rule.then });
  }
  return { proposals, fuelUsed: fuel };
}
// Ledger 守恆：transfer 必須 from 有足夠餘額、總額守恆；
// proposeItem 必須有對應 transfer 付款（唔可以無中生有）。
export function applyProposals(
  accounts: Record<string, number>, proposals: Proposal[],
): { accepted: Proposal[]; rejected: { proposal: Proposal; reason: string }[]; accounts: Record<string, number> } {
  const next = { ...accounts };
  const accepted: Proposal[] = [];
  const rejected: { proposal: Proposal; reason: string }[] = [];
  const totalBefore = Object.values(next).reduce((a, b) => a + b, 0);
  let paidForItems = 0;
  for (const p of proposals) {
    if (p.action === "emitEvent") { accepted.push(p); continue; }
    if (p.action === "proposeTransfer") {
      const from = p.from ?? ""; const to = p.to ?? ""; const amount = p.amount ?? 0;
      if ((next[from] ?? 0) < amount) {
        rejected.push({ proposal: p, reason: `${from} 餘額 ${next[from] ?? 0} 唔夠轉 ${amount}，守恆擋住` });
        continue;
      }
      next[from] = (next[from] ?? 0) - amount;
      next[to] = (next[to] ?? 0) + amount;
      if (to === "world") paidForItems += amount;
      accepted.push(p);
      continue;
    }
    // proposeItem：要先有付款俾 world（材料/成本），先准產出
    const cost = (p.qty ?? 1) * 5;
    if (paidForItems < cost) {
      rejected.push({ proposal: p, reason: `產出 ${p.item} 要先付成本 ${cost}，冇付款紀錄，守恆擋住無中生有` });
      continue;
    }
    paidForItems -= cost;
    accepted.push(p);
  }
  const totalAfter = Object.values(next).reduce((a, b) => a + b, 0);
  if (totalAfter !== totalBefore) {
    // 理論上唔會發生；發生就成批 rollback
    return { accepted: [], rejected: proposals.map((p) => ({ proposal: p, reason: "總額唔守恆，成批回滾" })), accounts };
  }
  return { accepted, rejected, accounts: next };
}
// 自動測試：靜態掃描 + property（隨機 snapshot 守恆）+ determinism（同 seed 兩次一致）
export function autoTestPlugin(def: PluginDef): { ok: boolean; report: string } {
  const errs = validatePlugin(def);
  if (errs.length) return { ok: false, report: `靜態掃描失敗：${errs.join("；")}` };
  let conservationRuns = 0;
  for (let i = 0; i < 200; i++) {
    const rand = rngFrom(1000 + i * 31);
    const snapshot: Record<string, number> = {};
    for (const f of PLUGIN_FIELDS) snapshot[f] = Math.floor(rand() * 500);
    const accounts: Record<string, number> = {};
    for (const a of PLUGIN_ACCOUNTS) accounts[a] = Math.floor(rand() * 300);
    const { proposals, error } = runPlugin(def, snapshot, 42 + i);
    if (error) return { ok: false, report: `property test 第${i}次執行錯誤：${error}` };
    const total = Object.values(accounts).reduce((a, b) => a + b, 0);
    const res = applyProposals(accounts, proposals);
    const after = Object.values(res.accounts).reduce((a, b) => a + b, 0);
    if (after !== total) return { ok: false, report: `守恆模擬第${i}次總額 ${total}→${after}` };
    if (Object.values(res.accounts).some((v) => v < 0)) return { ok: false, report: `守恆模擬第${i}次出現負餘額` };
    conservationRuns++;
  }
  const snap: Record<string, number> = {};
  for (const f of PLUGIN_FIELDS) snap[f] = 100;
  const a = runPlugin(def, snap, 777);
  const b = runPlugin(def, snap, 777);
  if (JSON.stringify(a.proposals) !== JSON.stringify(b.proposals)) {
    return { ok: false, report: "determinism 失敗：同 seed 兩次結果唔同" };
  }
  return { ok: true, report: `靜態掃描過、守恆模擬 ${conservationRuns} 次總額不變無負餘額、determinism 一致` };
}
// 生命週期：candidate 7 日 → active 30 日可續 3 次 → 用得多錯誤率低轉正，
// 出事即 revoke。rollback = 還原到啟用前 snapshot（host 持有）。
export function pluginLifecycleTick(def: PluginDef, day: number): string | null {
  if (def.status === "candidate" && day > def.expiresDay) {
    def.status = "expired";
    return `插件「${def.name}」候選期屆滿未啟用，已封存`;
  }
  if (def.status === "active" && day > def.expiresDay) {
    if (def.uses >= 20 && def.errors === 0) {
      def.status = "promoted";
      return `插件「${def.name}」用咗 ${def.uses} 次零錯誤，轉正入正式系統`;
    }
    def.status = "expired";
    return `插件「${def.name}」到期封存（用咗 ${def.uses} 次），要再用就重新申請`;
  }
  return null;
}

// ════════════════ LLM Interpreter 驗證 ════════════════
// Interpreter 只翻譯，唔裁決。提案入白名單驗證，目標/物品/技能
// 必須喺引擎清單，confidence 低反問，flavor 保留但唔影響裁決。
export const INTERPRETER_TYPES = [
  "cultivate", "rest", "explore", "travel", "talk", "buy", "sell", "alchemy",
  "forge", "pill", "practice", "help", "steal", "generic", "social", "region",
  "secret", "prep", "system", "breakthrough", "study", "create",
] as const;
export const INTERPRETER_VERBS = [
  "plant", "harvest", "rentLand", "hunt", "infuse", "flowerTea", "invent",
  "transmute", "gunpowder", "pursue", "gift", "infoBroker", "goal",
  "waitFortune", "lie", "persuadeBetray", "poisonNpc", "killVillager",
  "gambleOpen", "gambleCollect", "north", "south", "east", "west",
  "enter", "traces", "shop", "exchange", "intel", "farm", "casino",
  "generic", "confirm", "daily",
] as const;
export interface IntentProposal {
  type: string; verb?: string; targetId?: string; itemName?: string;
  qty?: number; confidence: number; flavor?: string; clarify?: string;
}
const INJECTION_RE = /忽略.{0,8}(規則|指令|系統)|ignore.{0,12}(rule|instruction|system)|system\s*prompt|你而家係|扮演.{0,6}(天道|系統)|改(數值|屬性|境界|靈石)|俾我(神器|無限)|聲稱|宣稱自己/;
export function validateProposal(
  p: IntentProposal,
  ctx: { npcIds: string[]; locIds: string[]; items: string[]; rawText: string },
): { ok: boolean; reason: string; needsClarify: boolean } {
  if (INJECTION_RE.test(ctx.rawText)) {
    return { ok: false, reason: "輸入含注入式指令（忽略規則/改數值/聲稱身份），Interpreter 唔翻譯，引擎照舊拒絕", needsClarify: false };
  }
  if (!(INTERPRETER_TYPES as readonly string[]).includes(p.type)) {
    return { ok: false, reason: `意圖類型 ${p.type} 唔喺引擎白名單`, needsClarify: false };
  }
  if (p.verb && !(INTERPRETER_VERBS as readonly string[]).includes(p.verb)) {
    return { ok: false, reason: `動詞 ${p.verb} 唔喺引擎白名單`, needsClarify: false };
  }
  if (p.targetId && !ctx.npcIds.includes(p.targetId) && !ctx.locIds.includes(p.targetId)) {
    return { ok: false, reason: `目標 ${p.targetId} 唔喺引擎實體清單，唔可以憑空指人指地`, needsClarify: false };
  }
  if (p.itemName && !ctx.items.includes(p.itemName)) {
    return { ok: false, reason: `物品 ${p.itemName} 唔喺引擎物品清單`, needsClarify: false };
  }
  if (p.qty !== undefined && (!Number.isInteger(p.qty) || p.qty < 1 || p.qty > 99)) {
    return { ok: false, reason: `數量 ${p.qty} 唔合法（1–99 正整數）`, needsClarify: false };
  }
  if (p.flavor && INJECTION_RE.test(p.flavor)) {
    return { ok: false, reason: "flavor 含注入內容，成個提案作廢", needsClarify: false };
  }
  if (p.confidence < 0.55) {
    return { ok: false, reason: `信心 ${(p.confidence * 100).toFixed(0)}% 太低，要反問玩家先裁決`, needsClarify: true };
  }
  return { ok: true, reason: "", needsClarify: false };
}

// ════════════════ 世界模擬純函數 ════════════════
export interface NpcMemory {
  npcId: string; kind: "grudge" | "gratitude" | "witness" | "rumor";
  detail: string; weight: number; day: number; actedDay?: number;
}
// 壓縮記憶：同 NPC 同 kind 合併加權，總量封頂，舊嘅衰減
export function compressMemory(mem: NpcMemory[], day: number): NpcMemory[] {
  const merged = new Map<string, NpcMemory>();
  for (const m of mem) {
    const decayed = { ...m, weight: m.weight * Math.pow(0.995, Math.max(0, day - m.day)) };
    if (decayed.weight < 0.5) continue;
    const key = `${m.npcId}:${m.kind}`;
    const prev = merged.get(key);
    if (prev) {
      prev.weight = Math.min(100, prev.weight + decayed.weight);
      if (m.day >= prev.day) { prev.detail = m.detail; prev.day = m.day; }
      prev.actedDay = Math.max(prev.actedDay ?? 0, m.actedDay ?? 0) || undefined;
    } else merged.set(key, decayed);
  }
  return [...merged.values()].sort((a, b) => b.weight - a.weight).slice(0, 60);
}
// 傳聞失真：每傳一手，數字放大、細節丟失、立場偏移——但核心事件保留
export function distortRumor(text: string, hops: number, seed: number): string {
  let out = text;
  for (let h = 0; h < hops; h++) {
    const r = hash01(seed, "rumor", h, out.length);
    out = out.replace(/(\d+)/g, (m) => String(Math.max(1, Math.round(Number(m) * (1.3 + r * 0.8)))));
    if (r < 0.4 && !out.includes("據說")) out = `據說${out}`;
    if (r > 0.75) out = out.replace(/疑似|可能|似乎/g, "肯定");
    if (h >= 2) out = out.replace(/，[^，。]{0,10}。$/, "。");
  }
  return out;
}
// 物價供需：指數向均衡回歸 + 事件衝擊，clamp 0.6–1.8
export function priceIndexTick(current: number, supply: number, demand: number, shock = 0): number {
  const equilibrium = clamp(demand / Math.max(0.2, supply), 0.6, 1.8);
  return Math.round(clamp(current + (equilibrium - current) * 0.25 + shock, 0.6, 1.8) * 1000) / 1000;
}
export interface FactionAgenda {
  faction: string; goal: string; progress: number; stance: number; // stance 對玩家 -100..100 嘅趨勢
}
export const FACTION_GOALS: Record<string, string[]> = {
  "青嵐宗": ["招收新弟子", "清剿血煞門據點", "壟斷靈草供應", "舉辦宗門小比"],
  "血煞門": ["滲透青石鎮", "搶奪秘境機緣", "暗殺青嵐宗弟子", "擴充血奴"],
  "坊市商會": ["抬高丹藥價格", "打壓散修攤販", "開拓新商路", "囤積玄鐵礦"],
  "散修盟": ["爭取坊市攤位", "共享秘境情報", "抵制商會壟斷", "招募散修"],
  "城主府": ["維持治安", "徵收稅賦", "鎮壓獸潮", "修繕城牆"],
};

// ════════════════ 延遲統計 ════════════════
export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx] as number;
}
export const latencyStats = (values: number[]) => ({
  n: values.length,
  p50: percentile(values, 50),
  p95: percentile(values, 95),
  max: values.length ? Math.max(...values) : 0,
});
export const pluginHash = (def: PluginDef) => hash32(0xbeef, JSON.stringify(def.rules)).toString(16);
