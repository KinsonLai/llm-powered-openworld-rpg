// 2D 俯視世界呈現/空間層（2026-12-24）：
// 鐵律——裁決留喺 engine（傷害/記憶/交易/生成事實），呢度只係
// 「空間真相」：chunk seed 確定性生成、壓力場、POI 錨點、NPC 日程位置、
// 尋路同碰撞。純函數（seed in → data out），client 同 server 共用同一份，
// 所以行到邊生成到邊、返轉頭必然一致；存檔只存 delta overlay，唔存 tile。
// 設計來源：~/workspace/xiu-xian-rpg-combat/2D-WORLD.md（MVP 落地版）。

export const CHUNK = 16; // tile/邊；手機烘焙一塊 16×16，3×3 chunk 常駐
export const L0_CAP = 30; // 同時逐 tick 模擬 NPC 上限，超出降級 L1（只顯示）
export const TILE_PX = 40;

export type TileKind =
  | "grass" | "grass2" | "forest" | "bamboo" | "path" | "stone" | "plaza"
  | "water" | "sand" | "field" | "herb" | "rock" | "cliff" | "snow"
  | "building" | "roof" | "door" | "stall" | "sign" | "bridge" | "ruin" | "gate";

export interface Tile {
  kind: TileKind;
  walkable: boolean;
  feature?: string; // tree/rock/herb/beast/ruin/stall/door/sign/plot…
  poiId?: string;
  variant: number; // 0..3 確定性變體，烘焙時揀紋理細節
}

export interface Poi {
  id: string; name: string; x: number; y: number;
  kind: "academy" | "town" | "market" | "forest" | "herb" | "sect" | "mine"
    | "secret" | "village" | "clan" | "temple" | "frontier" | "wild";
  radius: number; // 入到呢個半徑就算「到咗」該地點（locationId 同步）
  danger: number; aura: number;
}

// 已知地點錨點（tile 座標）。同 engine LOC_COORDS 同一佈局，放大到 tile 尺度：
// 棲雲院(0,0) 青石鎮東、坊市再東、後山南、靈藥谷西南、青嵐宗北……
export const POIS: Poi[] = [
  { id: "qiyun", name: "棲雲院", x: 0, y: 0, kind: "academy", radius: 13, danger: 0, aura: 1.1 },
  { id: "town", name: "青石鎮", x: 40, y: 2, kind: "town", radius: 16, danger: 0, aura: 0.8 },
  { id: "market", name: "坊市", x: 80, y: 0, kind: "market", radius: 15, danger: 1, aura: 1.0 },
  { id: "forest", name: "後山妖獸林", x: 2, y: 72, kind: "forest", radius: 18, danger: 3, aura: 1.3 },
  { id: "herb", name: "靈藥谷", x: -40, y: 72, kind: "herb", radius: 16, danger: 1, aura: 1.4 },
  { id: "sect", name: "青嵐宗山門", x: 0, y: -72, kind: "sect", radius: 16, danger: 0, aura: 1.8 },
  { id: "mine", name: "廢棄礦洞", x: 80, y: 72, kind: "mine", radius: 14, danger: 4, aura: 0.9 },
  { id: "secret", name: "雲海秘境", x: 0, y: -144, kind: "secret", radius: 16, danger: 6, aura: 2.5 },
  { id: "village", name: "山村", x: -80, y: 0, kind: "village", radius: 15, danger: 1, aura: 0.9 },
  { id: "clan", name: "青陵陳氏", x: 120, y: -36, kind: "clan", radius: 15, danger: 0, aura: 1.2 },
  { id: "temple", name: "散修廟市", x: -120, y: 36, kind: "temple", radius: 15, danger: 1, aura: 1.0 },
  { id: "frontier", name: "黑水關", x: 0, y: -216, kind: "frontier", radius: 16, danger: 3, aura: 1.1 },
];
const poiById = new Map(POIS.map((p) => [p.id, p]));
export function poiOf(locationId: string): Poi | undefined {
  const known = poiById.get(locationId);
  if (known) return known;
  const m = /^region-(-?\d+)-(-?\d+)$/.exec(locationId);
  if (m) {
    const x = Number(m[1]) * 40, y = Number(m[2]) * 40;
    return { id: locationId, name: "遠方區域", x, y, kind: "wild", radius: 18, danger: 3, aura: 1.2 };
  }
  return undefined;
}
export function nearestPoi(x: number, y: number): { poi: Poi; dist: number } {
  let best = POIS[0] as Poi; let bestD = Infinity;
  for (const p of POIS) {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return { poi: best, dist: bestD };
}

// ── 確定性 hash / noise（唔用 Math.random，生成順序唔影響結果）──
export function hash2(seed: number, x: number, y: number, salt = 0): number {
  let h = (seed | 0) ^ Math.imul(x | 0, 0x9e3779b1) ^ Math.imul(y | 0, 0x85ebca6b) ^ Math.imul(salt | 0, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x27d4eb2f);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
function smoothNoise(seed: number, x: number, y: number, scale: number, salt: number): number {
  const gx = x / scale, gy = y / scale;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(seed, x0, y0, salt), b = hash2(seed, x0 + 1, y0, salt);
  const c = hash2(seed, x0, y0 + 1, salt), d = hash2(seed, x0 + 1, y0 + 1, salt);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

// ── 壓力場：coarse 場決定危險/靈氣/人口/宗門影響，唔依賴 chunk 生成順序 ──
export interface Pressure { danger: number; qi: number; population: number; sect: number }
export function pressureAt(seed: number, x: number, y: number): Pressure {
  const { poi, dist } = nearestPoi(x, y);
  const settle = Math.exp(-dist / 55); // 聚落輻射：近鎮人口高、危險低
  const wild = 1 - settle;
  const dangerNoise = smoothNoise(seed, x, y, 90, 11);
  const qiNoise = smoothNoise(seed, x, y, 70, 23);
  const sectDist = Math.hypot(x - 0, y + 72);
  return {
    // 大城附近唔出高階險地：danger 俾 settle 壓到近零（generator 寫死，唔靠玩家猜）
    danger: Math.max(0, Math.min(1, wild * (0.25 + dangerNoise * 0.85) + poi.danger * 0.06 * settle)),
    qi: Math.max(0, Math.min(1, qiNoise * 0.7 + (poi.aura - 0.8) * 0.35 * settle + wild * 0.15)),
    population: Math.max(0, Math.min(1, settle * (poi.kind === "forest" || poi.kind === "secret" ? 0.15 : 1))),
    sect: Math.max(0, Math.min(1, Math.exp(-sectDist / 90))),
  };
}
export function biomeAt(seed: number, x: number, y: number): string {
  const p = pressureAt(seed, x, y);
  if (p.population > 0.45) return "聚落";
  const m = smoothNoise(seed, x, y, 110, 37);
  const wet = smoothNoise(seed, x, y, 80, 41);
  if (y < -170) return "雪原邊境";
  if (m > 0.68) return "群山";
  if (wet > 0.72) return "水澤";
  if (p.qi > 0.62) return "靈氣蔥鬱";
  if (m > 0.45) return "密林";
  return "原野";
}

// 道路：連接已知 POI 嘅 L 形土路（確定性，唔使存檔）
const ROAD_PAIRS: [string, string][] = [
  ["qiyun", "town"], ["town", "market"], ["qiyun", "forest"], ["forest", "herb"],
  ["qiyun", "sect"], ["market", "mine"], ["forest", "mine"], ["qiyun", "village"],
  ["market", "clan"], ["village", "temple"], ["sect", "secret"], ["secret", "frontier"],
  ["herb", "village"], ["town", "forest"],
];
function onRoad(x: number, y: number): boolean {
  for (const [a, b] of ROAD_PAIRS) {
    const pa = poiById.get(a) as Poi, pb = poiById.get(b) as Poi;
    // L 形：先橫後直，路寬 2
    const inX = x >= Math.min(pa.x, pb.x) && x <= Math.max(pa.x, pb.x);
    if (inX && Math.abs(y - pa.y) <= 1) return true;
    const inY = y >= Math.min(pa.y, pb.y) && y <= Math.max(pa.y, pb.y);
    if (inY && Math.abs(x - pb.x) <= 1) return true;
  }
  return false;
}

// 建築佈局：聚落 POI 周圍確定性房屋（矩形 footprint + 門口），
// 唔同 seed 房屋位置唔同，但同 seed 永遠一致。
interface Building { x: number; y: number; w: number; h: number; poiId: string; label: string }
const BUILDING_LABELS: Record<string, string[]> = {
  qiyun: ["講堂", "藏書閣", "弟子舍", "測靈石台", "膳堂"],
  town: ["客棧", "雜貨舖", "鐵匠鋪", "藥舖", "民居", "民居", "茶館", "糧行"],
  market: ["丹藥攤", "靈草攤", "功法攤", "法器攤", "散修攤", "茶棚"],
  sect: ["山門", "執事堂", "弟子院", "劍坪", "藏經閣"],
  village: ["村長屋", "民居", "民居", "穀倉", "祠堂"],
  clan: ["陳氏大宅", "演武場", "族學", "庫房"],
  temple: ["廟宇", "香火攤", "散修棚", "茶棚"],
  frontier: ["關牆", "軍營", "烽火台", "糧倉"],
  herb: ["藥廬", "曬藥場"],
  mine: ["礦洞口", "廢棄工棚"],
  secret: ["秘境石門"],
  forest: ["獵戶棚"],
};
const buildingCache = new Map<string, Building[]>();
export function buildingsOf(seed: number, poi: Poi): Building[] {
  const key = `${seed}:${poi.id}`;
  const hit = buildingCache.get(key);
  if (hit) return hit;
  const labels = BUILDING_LABELS[poi.kind] ?? ["民居"];
  const out: Building[] = [];
  labels.forEach((label, i) => {
    const ang = hash2(seed, i, poi.x, 101) * Math.PI * 2;
    const ring = 5 + hash2(seed, i, poi.y, 103) * Math.max(4, poi.radius - 7);
    const bx = Math.round(poi.x + Math.cos(ang) * ring);
    const by = Math.round(poi.y + Math.sin(ang) * ring * 0.8);
    const w = label.includes("石台") || label.includes("劍坪") || label.includes("演武") ? 5 : 3 + Math.floor(hash2(seed, i, 7, 107) * 3);
    const h = 3;
    if (out.some((b) => Math.abs(b.x - bx) < 6 && Math.abs(b.y - by) < 5)) return;
    out.push({ x: bx, y: by, w, h, poiId: poi.id, label });
  });
  buildingCache.set(key, out);
  return out;
}
function buildingAt(seed: number, x: number, y: number): { b: Building; door: boolean } | null {
  const { poi, dist } = nearestPoi(x, y);
  if (dist > poi.radius + 6) return null;
  for (const b of buildingsOf(seed, poi)) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) {
      const door = y === b.y + b.h - 1 && x === b.x + Math.floor(b.w / 2);
      return { b, door };
    }
  }
  return null;
}
export function buildingLabelAt(seed: number, x: number, y: number): string | null {
  // 門口/建築相鄰格都算「喺呢間建築前」
  for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
    const hit = buildingAt(seed, x + dx, y + dy);
    if (hit) return hit.b.label;
  }
  return null;
}

// 建築唯一身份：label 唔唯一（兩間「民居」），一律用 (poiId,bx,by) 做 key，
// 入 A 出 B 唔會發生。bx,by 係 footprint 左上角 tile 座標。
export interface BuildingRef {
  poiId: string; bx: number; by: number; label: string;
  doorX: number; doorY: number; w: number; h: number;
}
export function buildingRefAt(seed: number, x: number, y: number): BuildingRef | null {
  for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
    const hit = buildingAt(seed, x + dx, y + dy);
    if (hit) {
      const b = hit.b;
      return {
        poiId: b.poiId, bx: b.x, by: b.y, label: b.label,
        doorX: b.x + Math.floor(b.w / 2), doorY: b.y + b.h - 1, w: b.w, h: b.h,
      };
    }
  }
  return null;
}
export function buildingByKey(seed: number, poiId: string, bx: number, by: number): BuildingRef | null {
  const poi = poiOf(poiId);
  if (!poi) return null;
  const b = buildingsOf(seed, poi).find((x) => x.x === bx && x.y === by);
  if (!b) return null;
  return {
    poiId: b.poiId, bx: b.x, by: b.y, label: b.label,
    doorX: b.x + Math.floor(b.w / 2), doorY: b.y + b.h - 1, w: b.w, h: b.h,
  };
}

// ── 建築內部（最小單層 MVP）：獨立室內座標系，唔污染大世界 (x,y) ──
// 3-4 種共用房型，固定 12×10，門口喺底邊中間，行返門口出返精準 return 座標。
export type InteriorKind = "hall" | "shop" | "lecture" | "hut";
export const INTERIOR_W = 12;
export const INTERIOR_H = 10;
export const INTERIOR_DOOR = { x: 6, y: INTERIOR_H - 1 };
export const INTERIOR_SPAWN = { x: 6, y: INTERIOR_H - 2 };
export function interiorKindFor(label: string): InteriorKind {
  if (/講堂|藏書|藏經|族學|弟子|書/.test(label)) return "lecture";
  if (/舖|鋪|攤|館|行|客棧|茶|藥廬|棚|膳堂/.test(label)) return "shop";
  if (/宅|屋|堂|廟|營|祠|倉|庫|關|門|台|場|洞/.test(label)) return "hall";
  return "hut";
}
export interface InteriorInteract { x: number; y: number; label: string; actionText: string }
export function interiorInteract(kind: InteriorKind): InteriorInteract {
  switch (kind) {
    case "shop": return { x: 6, y: 4, label: "櫃檯前打探", actionText: "打探消息" };
    case "lecture": return { x: 6, y: 3, label: "書架前讀書", actionText: "讀書" };
    case "hall": return { x: 6, y: 4, label: "堂前查看", actionText: "探索周圍" };
    case "hut": return { x: 3, y: 3, label: "床邊休息", actionText: "休息" };
  }
}
// 家具（唔可穿）：每房型佈局唔同，互動點喺家具前嘅可企格。
const INTERIOR_FURNITURE: Record<InteriorKind, [number, number, TileKind, string][]> = {
  hall: [
    [5, 1, "sign", "altar"], [6, 1, "sign", "altar"],
    [3, 4, "stall", "table"], [8, 4, "stall", "table"],
    [2, 2, "herb", "plant"], [9, 2, "herb", "plant"],
    [2, 7, "field", "mat"], [9, 7, "field", "mat"],
  ],
  shop: [
    [3, 3, "stall", "counter"], [4, 3, "stall", "counter"], [5, 3, "stall", "counter"],
    [6, 3, "stall", "counter"], [7, 3, "stall", "counter"], [8, 3, "stall", "counter"],
    [2, 1, "sign", "shelf"], [3, 1, "sign", "shelf"], [8, 1, "sign", "shelf"], [9, 1, "sign", "shelf"],
    [2, 7, "stall", "crate"], [9, 7, "stall", "crate"],
  ],
  lecture: [
    [2, 1, "sign", "shelf"], [3, 1, "sign", "shelf"], [4, 1, "sign", "shelf"],
    [7, 1, "sign", "shelf"], [8, 1, "sign", "shelf"], [9, 1, "sign", "shelf"],
    [3, 5, "stall", "desk"], [5, 5, "stall", "desk"], [7, 5, "stall", "desk"],
    [3, 7, "field", "mat"], [5, 7, "field", "mat"], [7, 7, "field", "mat"],
  ],
  hut: [
    [2, 2, "field", "bed"], [3, 2, "field", "bed"],
    [8, 2, "stall", "table"], [9, 6, "sign", "shelf"],
    [2, 7, "herb", "plant"], [8, 7, "stall", "crate"],
  ],
};
export function interiorTileAt(kind: InteriorKind, x: number, y: number): Tile {
  const variant = Math.abs((x * 7 + y * 13) % 4);
  if (x === INTERIOR_DOOR.x && y === INTERIOR_DOOR.y) {
    return { kind: "door", walkable: true, feature: "exit", variant };
  }
  if (x <= 0 || y <= 0 || x >= INTERIOR_W - 1 || y >= INTERIOR_H - 1) {
    return { kind: "building", walkable: false, feature: "wall", variant };
  }
  for (const [fx, fy, fk, feature] of INTERIOR_FURNITURE[kind]) {
    if (fx === x && fy === y) return { kind: fk, walkable: false, feature, variant };
  }
  const it = interiorInteract(kind);
  if (it.x === x && it.y === y) {
    return { kind: "plaza", walkable: true, feature: "interact", variant };
  }
  return { kind: kind === "hut" ? "stone" : "plaza", walkable: true, feature: "floor", variant };
}
export interface InteriorState {
  poiId: string; bx: number; by: number; label: string;
  kind: InteriorKind;
  returnX: number; returnY: number; // 出門精準回到入門前大世界座標
  ix: number; iy: number; // 室內座標（同大世界分開）
}

// ── Tile 生成（純函數）──
export type Overlay = Record<string, string>; // "x,y" -> planted|built|cleared|harvested|stall
export const tileKey = (x: number, y: number) => `${x},${y}`;

export function tileAt(seed: number, x: number, y: number, overlay?: Overlay): Tile {
  const variant = Math.floor(hash2(seed, x, y, 3) * 4);
  const ov = overlay?.[tileKey(x, y)];
  if (ov === "planted") return { kind: "field", walkable: true, feature: "crop", variant };
  if (ov === "built") return { kind: "building", walkable: false, feature: "player-building", variant };
  if (ov === "stall") return { kind: "stall", walkable: false, feature: "player-stall", variant };

  const { poi, dist } = nearestPoi(x, y);
  const p = pressureAt(seed, x, y);
  const inPoi = dist <= poi.radius;

  const bld = buildingAt(seed, x, y);
  if (bld) {
    if (bld.door) return { kind: "door", walkable: true, feature: `door:${bld.b.label}`, poiId: poi.id, variant };
    const roofRow = y === bld.b.y;
    return { kind: roofRow ? "roof" : "building", walkable: false, feature: bld.b.label, poiId: poi.id, variant };
  }
  if (inPoi && dist <= 2.5) {
    // POI 中心：石台/廣場/關口——玩家同 NPC 嘅落點，保證可企
    return { kind: poi.kind === "secret" ? "gate" : "plaza", walkable: true, feature: "center", poiId: poi.id, variant };
  }
  if (onRoad(x, y)) return { kind: "path", walkable: true, variant };
  if (inPoi && p.population > 0.35) {
    const r = hash2(seed, x, y, 53);
    if (poi.kind === "market" && r < 0.10) return { kind: "stall", walkable: false, feature: "stall", poiId: poi.id, variant };
    if (r < 0.05) return { kind: "sign", walkable: false, feature: "sign", poiId: poi.id, variant };
    if (r < 0.14) return { kind: "field", walkable: true, feature: "plot", poiId: poi.id, variant };
    return { kind: dist < poi.radius * 0.55 ? "stone" : "grass", walkable: true, poiId: poi.id, variant };
  }

  // 野外：水體/山/林由 noise 決定；聚落附近壓低險地同秘境（壓力場合理性）
  const wet = smoothNoise(seed, x, y, 26, 61);
  const mount = smoothNoise(seed, x, y, 34, 67);
  const forestN = smoothNoise(seed, x, y, 20, 71);
  if (y < -175 && hash2(seed, x, y, 73) < 0.7) return { kind: "snow", walkable: true, variant };
  if (wet > 0.78 && p.population < 0.3) return { kind: "water", walkable: false, feature: "water", variant };
  if (mount > 0.80 && p.population < 0.25) return { kind: "cliff", walkable: false, feature: "cliff", variant };
  const r = hash2(seed, x, y, 79);
  if (ov !== "cleared") {
    if (forestN > 0.58 && r < 0.42) return { kind: p.qi > 0.6 ? "bamboo" : "forest", walkable: false, feature: "tree", variant };
    if (r < 0.03 + p.danger * 0.03) return { kind: "rock", walkable: false, feature: "rock", variant };
    // 靈草只喺靈氣高處；妖獸痕跡只喺危險野外；遺跡遠離聚落先出現
    if (p.qi > 0.55 && r > 0.965) return { kind: "herb", walkable: true, feature: "herb", variant };
    if (p.danger > 0.45 && r > 0.978) return { kind: "grass2", walkable: true, feature: "beast-tracks", variant };
    if (dist > 70 && p.danger > 0.4 && r > 0.994) return { kind: "ruin", walkable: true, feature: "ruin", variant };
  }
  if (wet > 0.68) return { kind: "sand", walkable: true, variant };
  return { kind: forestN > 0.5 ? "grass2" : "grass", walkable: true, variant };
}

export interface ChunkData { cx: number; cy: number; tiles: Tile[] }
export function chunkAt(seed: number, cx: number, cy: number, overlay?: Overlay): ChunkData {
  const tiles: Tile[] = new Array(CHUNK * CHUNK);
  for (let ly = 0; ly < CHUNK; ly++) {
    for (let lx = 0; lx < CHUNK; lx++) {
      tiles[ly * CHUNK + lx] = tileAt(seed, cx * CHUNK + lx, cy * CHUNK + ly, overlay);
    }
  }
  return { cx, cy, tiles };
}
export const chunkKeyOf = (x: number, y: number) =>
  `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`;

// ── A* 尋路（tile grid，步數上限防卡；NPC/玩家共用）──
export function findPath(
  seed: number, overlay: Overlay | undefined,
  from: { x: number; y: number }, to: { x: number; y: number }, maxSteps = 220,
): { x: number; y: number }[] | null {
  const start = { x: Math.round(from.x), y: Math.round(from.y) };
  const goal = { x: Math.round(to.x), y: Math.round(to.y) };
  if (start.x === goal.x && start.y === goal.y) return [];
  if (!tileAt(seed, goal.x, goal.y, overlay).walkable) return null;
  const open = new Map<string, { x: number; y: number; g: number; f: number; parent: string | null }>();
  const closed = new Map<string, { x: number; y: number; parent: string | null }>();
  const sk = tileKey(start.x, start.y);
  open.set(sk, { ...start, g: 0, f: Math.abs(goal.x - start.x) + Math.abs(goal.y - start.y), parent: null });
  let steps = 0;
  while (open.size > 0 && steps++ < maxSteps * 4) {
    let curKey = ""; let cur: { x: number; y: number; g: number; f: number; parent: string | null } | null = null;
    for (const [k, v] of open) if (!cur || v.f < cur.f) { cur = v; curKey = k; }
    if (!cur) break;
    open.delete(curKey);
    closed.set(curKey, { x: cur.x, y: cur.y, parent: cur.parent });
    if (cur.x === goal.x && cur.y === goal.y) {
      const path: { x: number; y: number }[] = [];
      let k: string | null = curKey;
      while (k && k !== sk) {
        const node = closed.get(k);
        if (!node) break;
        path.unshift({ x: node.x, y: node.y });
        k = node.parent;
      }
      return path.length <= maxSteps ? path : null;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = cur.x + dx, ny = cur.y + dy, nk = tileKey(nx, ny);
      if (closed.has(nk)) continue;
      if (!tileAt(seed, nx, ny, overlay).walkable) continue;
      const g = cur.g + 1;
      const exist = open.get(nk);
      if (exist && exist.g <= g) continue;
      open.set(nk, { x: nx, y: ny, g, f: g + Math.abs(goal.x - nx) + Math.abs(goal.y - ny), parent: curKey });
    }
  }
  return null;
}
// 目標格唔可企（NPC/建築）時，搵相鄰可企格
export function adjacentWalkable(
  seed: number, overlay: Overlay | undefined, x: number, y: number,
): { x: number; y: number } | null {
  const cands = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const;
  for (const [dx, dy] of cands) {
    if (tileAt(seed, x + dx, y + dy, overlay).walkable) return { x: x + dx, y: y + dy };
  }
  return null;
}

// ── NPC 日程：時辰決定應該喺邊做咩（POI 內 waypoint），
// L2/L3 位置由日程推導，玩家靠近先實體化行走。──
export interface NpcSpot { x: number; y: number; activity: string; busy: boolean }
const ACTIVITIES: Record<string, string[]> = {
  academy: ["在石台邊打坐", "翻看講義", "與同窗閒談", "掃院中落葉"],
  town: ["在街口閒逛", "幫街坊搬貨", "在茶館聽書", "回家路上"],
  market: ["守著攤位", "與客人討價", "整理貨物", "打聽消息"],
  forest: ["巡查獸跡", "採集靈木", "在林邊歇腳"],
  herb: ["採藥", "曬藥", "照料藥圃"],
  sect: ["守山門", "巡視劍坪", "打坐修煉"],
  mine: ["探查礦洞", "在工棚歇息"],
  village: ["下田幹活", "在祠堂前閒談", "挑水回家"],
  clan: ["在演武場練功", "巡視宅院"],
  temple: ["上香", "守香火攤"],
  frontier: ["巡城牆", "操練"],
  secret: ["守著石門"],
  wild: ["趕路", "歇腳"],
};
export function npcSpotAt(
  seed: number, npcId: string, locationId: string, hourIdx: number, day: number,
): NpcSpot {
  const poi = poiOf(locationId) ?? (POIS[0] as Poi);
  // 夜晚（子丑寅）多數返屋企/歇息，活動點收窄近中心
  const night = hourIdx <= 2 || hourIdx >= 10;
  const slot = Math.floor(hourIdx / 3); // 每 3 個時辰換一個活動點
  const idHash = [...npcId].reduce((a, c) => a + c.charCodeAt(0) * 31, 7);
  const ang = hash2(seed, idHash, slot + day * 4, 201) * Math.PI * 2;
  const ring = night
    ? 2 + hash2(seed, idHash, slot, 203) * 3
    : 3 + hash2(seed, idHash, slot + day, 205) * Math.max(3, poi.radius - 5);
  let x = Math.round(poi.x + Math.cos(ang) * ring);
  let y = Math.round(poi.y + Math.sin(ang) * ring * 0.8);
  if (!tileAt(seed, x, y).walkable) {
    const adj = adjacentWalkable(seed, undefined, x, y);
    if (adj) { x = adj.x; y = adj.y; } else { x = poi.x; y = poi.y; }
  }
  const acts = ACTIVITIES[poi.kind] ?? ACTIVITIES.wild as string[];
  const activity = night ? "歇息中" : (acts[Math.floor(hash2(seed, idHash, slot, 207) * acts.length)] ?? "閒逛");
  return { x, y, activity, busy: night || activity.includes("守") || activity.includes("打坐") };
}

// ── 地圖存檔狀態：只存 delta（玩家位置、去過嘅 chunk、改動過嘅 tile）──
export interface Map2dState {
  player: { x: number; y: number };
  lastLocationId: string; // 同文字模式 travel 同步用
  visitedChunks: string[];
  overlay: Overlay;
  stepBank: number; // 累計步數，夠數先推進時辰
  encounterCooldownTurn: number;
  discoveredPois: string[];
  interior?: InteriorState | null; // 舊存檔冇呢欄，ensureMapState 補 null
}
export function freshMapState(locationId: string): Map2dState {
  const poi = poiOf(locationId) ?? (POIS[0] as Poi);
  return {
    player: { x: poi.x, y: poi.y + 2 },
    lastLocationId: locationId,
    visitedChunks: [chunkKeyOf(poi.x, poi.y)],
    overlay: {},
    stepBank: 0,
    encounterCooldownTurn: 0,
    discoveredPois: [poi.id],
    interior: null,
  };
}
export function ensureMapState(
  holder: { map2d?: Map2dState; locationId: string },
): Map2dState {
  if (!holder.map2d || typeof holder.map2d.player?.x !== "number") {
    holder.map2d = freshMapState(holder.locationId);
    return holder.map2d;
  }
  const m = holder.map2d;
  if (!Array.isArray(m.visitedChunks)) m.visitedChunks = [];
  if (!m.overlay || typeof m.overlay !== "object") m.overlay = {};
  if (!Array.isArray(m.discoveredPois)) m.discoveredPois = [];
  if (typeof m.stepBank !== "number") m.stepBank = 0;
  if (typeof m.encounterCooldownTurn !== "number") m.encounterCooldownTurn = 0;
  if (m.interior === undefined) m.interior = null;
  if (m.interior !== null && (typeof m.interior !== "object"
    || typeof m.interior.bx !== "number" || typeof m.interior.by !== "number"
    || typeof m.interior.returnX !== "number" || typeof m.interior.returnY !== "number"
    || typeof m.interior.ix !== "number" || typeof m.interior.iy !== "number")) {
    m.interior = null;
  }
  // 文字模式 travel 改咗 locationId 而地圖未跟：瞬移到該 POI（唔改其他狀態）
  if (m.lastLocationId !== holder.locationId) {
    // 室內經文字 travel 去另一地點：自動出屋，唔卡死喺 interior
    m.interior = null;
    const poi = poiOf(holder.locationId);
    if (poi) {
      m.player = { x: poi.x, y: poi.y + 2 };
      if (!m.discoveredPois.includes(poi.id)) m.discoveredPois.push(poi.id);
      const ck = chunkKeyOf(poi.x, poi.y);
      if (!m.visitedChunks.includes(ck)) m.visitedChunks.push(ck);
    }
    m.lastLocationId = holder.locationId;
  }
  return m;
}
