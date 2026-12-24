// 2D 世界 tests：chunk 確定性、壓力場合理性、尋路、NPC 日程、
// 地圖移動同步 location、overlay delta、遭遇冷卻。本地可跑：bun tests/world2d.ts
import {
  CHUNK, INTERIOR_DOOR, L0_CAP, POIS, buildingsOf, chunkAt, ensureMapState,
  findPath, interiorInteract, interiorKindFor, interiorTileAt, npcSpotAt,
  poiOf, pressureAt, tileAt,
} from "../server/src/world2d";
import {
  adjudicate, applyMapMove, applyMapOverlay, enterInterior, exitInterior,
  mapView, newGame, normalizeState,
} from "../server/src/engine";

const rows: string[] = [];
let failures = 0;
function check(name: string, ok: boolean, evidence: string) {
  rows.push(`| ${name} | ${ok ? "✅" : "❌ FAIL"} | ${evidence} |`);
  if (!ok) failures++;
}

// 1. Chunk 確定性：同 seed 生成兩次逐格一致（返轉頭唔變）
{
  const a = chunkAt(42, 2, -1);
  const b = chunkAt(42, 2, -1);
  const same = JSON.stringify(a.tiles) === JSON.stringify(b.tiles);
  const c = chunkAt(43, 2, -1);
  check("chunk 確定性", same && JSON.stringify(a.tiles) !== JSON.stringify(c.tiles),
    `seed42 兩次 ${same ? "逐格一致" : "唔一致"}，seed43 不同；chunk ${CHUNK}×${CHUNK}`);
}
// 2. 行到邊生成到邊：遠 chunk 一樣生成到，唔使預載全圖
{
  const far = chunkAt(7, 60, -80);
  check("遠方 chunk 懶生成", far.tiles.length === CHUNK * CHUNK,
    `chunk(60,-80) 生成 ${far.tiles.length} 格`);
}
// 3. 壓力場合理性：青石鎮中心危險低、人口高；遠野危險高
{
  const town = pressureAt(42, 40, 2);
  const wild = pressureAt(42, 200, 160);
  check("壓力場：鎮安全野危險", town.danger < 0.15 && town.population > 0.8 && wild.danger > town.danger + 0.25,
    `鎮 danger ${town.danger.toFixed(2)} pop ${town.population.toFixed(2)}；野 danger ${wild.danger.toFixed(2)}`);
}
// 4. 大城附近冇高階秘境遺跡（dist>70 先出 ruin）
{
  let ruinsNear = 0;
  for (let x = 24; x <= 56; x++) for (let y = -14; y <= 18; y++) {
    if (tileAt(42, x, y).feature === "ruin") ruinsNear++;
  }
  check("聚落附近冇遺跡/秘境", ruinsNear === 0, `青石鎮周圍 33×33 格遺跡 ${ruinsNear} 個`);
}
// 5. POI 中心可企、建築唔可穿、門口可企
{
  const centersOk = POIS.every((p) => tileAt(42, p.x, p.y).walkable);
  let doors = 0, walls = 0;
  for (let x = 24; x <= 56; x++) for (let y = -14; y <= 18; y++) {
    const t = tileAt(42, x, y);
    if (t.kind === "door" && t.walkable) doors++;
    if ((t.kind === "building" || t.kind === "roof") && !t.walkable) walls++;
  }
  check("POI/建築碰撞", centersOk && doors > 0 && walls > 0,
    `中心全可企=${centersOk}，青石鎮門口 ${doors}、牆身 ${walls}`);
}
// 6. 尋路：棲雲院行去青石鎮有路；入水/牆目標拒絕
{
  const path = findPath(42, undefined, { x: 0, y: 2 }, { x: 40, y: 2 }, 260);
  const wall = findPath(42, undefined, { x: 0, y: 2 }, { x: 40, y: 2 }, 5);
  check("A* 尋路", Boolean(path && path.length >= 38) && wall === null,
    `棲雲院→青石鎮 ${path?.length ?? 0} 步，步數上限 5 時拒絕=${wall === null}`);
}
// 7. NPC 日程：同日同時辰位置確定；夜晚活動係歇息
{
  const a = npcSpotAt(42, "lu", "town", 6, 3);
  const b = npcSpotAt(42, "lu", "town", 6, 3);
  const night = npcSpotAt(42, "lu", "town", 0, 3);
  check("NPC 日程確定性", a.x === b.x && a.y === b.y && night.activity === "歇息中",
    `陸青崖午時 (${a.x},${a.y}) ${a.activity}；子時 ${night.activity}`);
}
// 8. 地圖移動同步 location + 同行者跟隨 + visited delta
{
  const s = normalizeState(newGame(42));
  const before = s.locationId;
  const r = applyMapMove(s, 40, 2);
  const companion = s.npcs.find((n) => n.id === "yanghai");
  check("行入青石鎮同步", r.ok && before === "qiyun" && s.locationId === "town"
    && companion?.locationId === "town" && (s.map2d?.visitedChunks.length ?? 0) > 1,
    `${before}→${s.locationId}，揚海跟隨=${companion?.locationId}，visited chunk ${s.map2d?.visitedChunks.length}`);
}
// 9. 戰鬥/交談中唔准地圖移動（零變化）
{
  const s = normalizeState(newGame(42));
  s.locationId = "forest";
  normalizeState(s);
  let guard = 0;
  while (!s.combat && guard++ < 8) adjudicate(s, "狩獵歷練");
  const posBefore = JSON.stringify(s.map2d?.player);
  const r = s.combat ? applyMapMove(s, 0, 0) : { ok: true, message: "冇入戰鬥" };
  check("戰鬥中地圖移動拒絕", !s.combat || (!r.ok && JSON.stringify(s.map2d?.player) === posBefore),
    s.combat ? `拒絕：「${r.message}」位置不變` : "多次狩獵未入戰鬥（跳過）");
}
// 10. Overlay delta：種植/建造只改 overlay，唔改生成 tile 本身
{
  const s = normalizeState(newGame(42));
  const m = ensureMapState(s);
  const tx = m.player.x + 1, ty = m.player.y;
  const err = applyMapOverlay(s, "plant", tx, ty);
  const t = tileAt(s.seed, tx, ty, m.overlay);
  const raw = tileAt(s.seed, tx, ty);
  check("overlay delta", err === "" && t.feature === "crop" && raw.feature !== "crop",
    `overlay 種植後 feature=${t.feature}，原始生成=${raw.kind}`);
}
// 11. mapView：NPC 有地圖位置/活動，seek 判定，L0 上限常數
{
  const s = normalizeState(newGame(42));
  const view = mapView(s);
  const lu = view.npcs.find((n) => n.id === "lu");
  check("mapView NPC", Boolean(lu && typeof lu.x === "number" && lu.activity) && L0_CAP === 30,
    `陸青崖 (${lu?.x},${lu?.y}) ${lu?.activity}，L0_CAP=${L0_CAP}，NPC 共 ${view.npcs.length}`);
}
// 12. 舊存檔冇 map2d 自動補，唔改數值
{
  const s = newGame(9);
  const stones = s.stones, hp = s.hp;
  delete (s as { map2d?: unknown }).map2d;
  normalizeState(s);
  check("舊存檔補地圖", Boolean(s.map2d) && s.stones === stones && s.hp === hp,
    `map2d 補齊，靈石 ${stones} 氣血 ${hp} 不變`);
}
// 13. 文字 travel 後地圖瞬移同步
{
  const s = normalizeState(newGame(42));
  adjudicate(s, "前往坊市");
  normalizeState(s);
  const p = s.map2d?.player;
  check("文字 travel 同步地圖", s.locationId === "market" && Math.abs((p?.x ?? 0) - 80) <= 2,
    `location=${s.locationId} 地圖位置 (${p?.x},${p?.y})`);
}

// 14. 建築內部：入屋切室內座標、出門返精準 return 座標
{
  const s = normalizeState(newGame(42));
  const town = poiOf("town") as NonNullable<ReturnType<typeof poiOf>>;
  const inn = buildingsOf(42, town).find((b) => b.label === "客棧") ?? buildingsOf(42, town)[0];
  const m = ensureMapState(s);
  s.locationId = "town"; m.lastLocationId = "town";
  m.player = { x: (inn?.x ?? 0) + Math.floor((inn?.w ?? 3) / 2), y: (inn?.y ?? 0) + (inn?.h ?? 3) };
  const returnPos = { ...m.player };
  const entered = inn ? enterInterior(s, "town", inn.x, inn.y) : { ok: false, message: "冇建築" };
  const view = mapView(s);
  const moved = applyMapMove(s, 6, 6);
  const wall = applyMapMove(s, 0, 0);
  const exited = exitInterior(s);
  check("入屋/室內移動/出門精準座標",
    entered.ok && view.interior?.label === inn?.label && moved.ok && !wall.ok
      && exited.ok && m.interior === null
      && m.player.x === returnPos.x && m.player.y === returnPos.y,
    `入${inn?.label} kind=${view.interior?.kind} 互動=${view.interior?.interact.label}，`
    + `室內行=${moved.ok} 撞牆拒=${!wall.ok}，出門返 (${m.player.x},${m.player.y})`
    + `=入門前 (${returnPos.x},${returnPos.y})`);
}
// 15. 同名民居各自獨立：入 A 出 A、入 B 出 B，唔會入 A 出 B
{
  const s = normalizeState(newGame(3));
  const town = poiOf("town") as NonNullable<ReturnType<typeof poiOf>>;
  const homes = buildingsOf(3, town).filter((b) => b.label === "民居");
  const m = ensureMapState(s);
  s.locationId = "town"; m.lastLocationId = "town";
  const results: string[] = [];
  let ok = homes.length >= 2;
  for (const home of homes.slice(0, 2)) {
    m.player = { x: home.x + Math.floor(home.w / 2), y: home.y + home.h };
    const ret = { ...m.player };
    const e = enterInterior(s, "town", home.x, home.y);
    const keyOk = m.interior?.bx === home.x && m.interior?.by === home.y;
    // 行到門口格自動出門
    const out = applyMapMove(s, INTERIOR_DOOR.x, INTERIOR_DOOR.y);
    const backOk = m.interior === null && m.player.x === ret.x && m.player.y === ret.y;
    results.push(`民居(${home.x},${home.y}) 入=${e.ok} key=${keyOk} 門口出=${out.ok} 返原位=${backOk}`);
    ok = ok && e.ok && keyOk && out.ok && backOk;
  }
  check("同名民居獨立出入口", ok, results.join("；") || `民居只有 ${homes.length} 間`);
}
// 16. 舊存檔冇 interior 補 null；室內文字 travel 自動清 interior
{
  const s = normalizeState(newGame(42));
  const m = ensureMapState(s);
  delete (m as { interior?: unknown }).interior;
  normalizeState(s);
  const nulled = m.interior === null;
  const town = poiOf("town") as NonNullable<ReturnType<typeof poiOf>>;
  const b = buildingsOf(42, town)[0] as NonNullable<ReturnType<typeof buildingsOf>[number]>;
  s.locationId = "town"; m.lastLocationId = "town";
  m.player = { x: b.x + Math.floor(b.w / 2), y: b.y + b.h };
  const e = enterInterior(s, "town", b.x, b.y);
  adjudicate(s, "前往坊市");
  normalizeState(s);
  check("舊存檔 interior=null + travel 清室內",
    nulled && e.ok && s.locationId === "market" && m.interior === null,
    `補 null=${nulled}，入屋=${e.ok}，travel 後 location=${s.locationId} interior=${m.interior}`);
}
// 17. 四種房型都有互動點 + 門口可企 + 牆唔可穿
{
  const kinds = ["hall", "shop", "lecture", "hut"] as const;
  const ok = kinds.every((k) => {
    const it = interiorInteract(k);
    return it.label.length > 0 && it.actionText.length > 0
      && interiorTileAt(k, it.x, it.y).walkable
      && interiorTileAt(k, INTERIOR_DOOR.x, INTERIOR_DOOR.y).walkable
      && !interiorTileAt(k, 0, 0).walkable;
  }) && interiorKindFor("客棧") === "shop" && interiorKindFor("講堂") === "lecture"
    && interiorKindFor("民居") === "hut";
  check("四房型互動點/門口/牆", ok,
    kinds.map((k) => `${k}:${interiorInteract(k).label}`).join("、"));
}

console.log(rows.join("\n"));
console.log(`\n總計 ${rows.length} 項，失敗 ${failures} 項`);
if (failures > 0) process.exit(1);
