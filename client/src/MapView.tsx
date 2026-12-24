// 2D 俯視地圖呈現層（2026-12-24）：只做 view + input adapter。
// 裁決全部留喺 engine：移動經 mapMove 驗證、交談/戰鬥/交易經 act、
// 種植建造經 mapBuild。地圖 tile 由 server/src/world2d.ts 純函數生成，
// client 同 server 共用同一份，行到邊生成到邊、返轉頭一致。
// 效能：chunk 烘焙到 offscreen canvas（LRU 12 塊）、角色 sprite pool
// （L0 上限 30）、DPR 上限 2、只畫相機附近 chunk。
// 註：PixiJS 安裝俾安全檢查擋咗，改用瀏覽器原生 Canvas2D + 烘焙，
// 唔引入未通過檢查嘅套件。
import { useEffect, useMemo, useRef, useState } from "react";
import { Coins, Hammer, Leaf, Minus, Plus, Search, Sprout, Store, Swords, User } from "lucide-react";
import {
  CHUNK, INTERIOR_H, INTERIOR_W, L0_CAP, POIS, adjacentWalkable,
  buildingLabelAt, buildingRefAt, chunkAt, findPath, hash2, interiorTileAt, nearestPoi,
  tileAt, type Tile,
} from "../../server/src/world2d";
import spritesheetUrl from "./assets/spritesheet.png";
import type { GameState, PartId } from "./controls";

type MapNpc = GameState["map"]["npcs"][number];
interface ActArgs { text: string; source?: "button" | "free" }

const BAKE_TILE = 32;
// 統一 palette：青灰 + 朱紅 + 墨黑 + 玉綠 + 金（修仙感，唔混風格）
const PAL = {
  grass: ["#7fae6d", "#76a564", "#88b876", "#6f9c5e"],
  grass2: ["#5d8f57", "#557f4f", "#679a5f", "#4f7a4c"],
  forestFloor: "#4c7a4e", bambooFloor: "#5e9468",
  path: "#cbb489", stone: "#b9b3a4", plaza: "#cfc7ae",
  water: "#3d7f8c", sand: "#d9c69a", field: "#8a6b45",
  rock: "#8d9299", cliff: "#6e767e", snow: "#eef1ee",
  wall: "#e8ddc4", wall2: "#ded0b2", roof: "#46586a", roof2: "#b23a2e",
  door: "#6b4a2f", stall: "#a97e2f", ink: "#22303a", jade: "#2e7d68",
  gold: "#c9a45c", seal: "#b23a2e", herb: "#57c785",
};

// ── Gemini sprite sheet（code 切分，座標見 assets/spritesheet.json）──
// 768×512、6 列 × 4 行、cell 128、22 sprites；名稱順序同 names.json 一致。
// 載入失敗/未載入完一律 fallback 程序繪製，遊戲照行。
const SPRITE_NAMES = [
  "player_front", "player_back", "player_left", "player_right",
  "envoy", "elder", "shopkeeper", "catgirl",
  "grass", "stone_path", "wood_floor", "roof_tiles",
  "pine", "bamboo", "rock", "water",
  "inn", "sect_hall", "medicine_shop", "cottage", "market_stall", "stone_lantern",
] as const;
type SpriteName = (typeof SPRITE_NAMES)[number];
const SPRITE_CELL = 128, SPRITE_COLS = 6;
const spriteIndex = new Map<string, number>(SPRITE_NAMES.map((n, i) => [n, i]));
const sheetImg = new Image();
let sheetReady = false;
let sheetGen = 0; // 載入完成 +1，bake/tile cache key 跟住失效重烘焙
sheetImg.onload = () => { sheetReady = true; sheetGen += 1; tileSpriteCache.clear(); };
sheetImg.onerror = () => { sheetReady = false; };
sheetImg.src = spritesheetUrl;

// 以底部中心為錨點畫 sprite（人物腳底/建築門口/樹根都係呢個錨點）
function drawSprite(
  g: CanvasRenderingContext2D, name: SpriteName,
  cx: number, bottomY: number, w: number, h: number, flip = false,
): boolean {
  if (!sheetReady) return false;
  const idx = spriteIndex.get(name);
  if (idx === undefined) return false;
  const sx = (idx % SPRITE_COLS) * SPRITE_CELL;
  const sy = Math.floor(idx / SPRITE_COLS) * SPRITE_CELL;
  if (flip) {
    g.save();
    g.translate(cx, 0); g.scale(-1, 1);
    g.drawImage(sheetImg, sx, sy, SPRITE_CELL, SPRITE_CELL, -w / 2, bottomY - h, w, h);
    g.restore();
  } else {
    g.drawImage(sheetImg, sx, sy, SPRITE_CELL, SPRITE_CELL, cx - w / 2, bottomY - h, w, h);
  }
  return true;
}
// 全格貼圖（地磚）：填滿指定矩形。inset 裁走 cell 邊緣（石路邊帶綠苔框，
// 直接拼會出綠色格線）；flip 按格翻轉打散棋盤重複感。
function drawSpriteFill(
  g: CanvasRenderingContext2D, name: SpriteName,
  x: number, y: number, w: number, h: number, flipSeed = 0,
): boolean {
  if (!sheetReady) return false;
  const idx = spriteIndex.get(name);
  if (idx === undefined) return false;
  // 草格邊緣暗角最重，裁深啲先唔出棋盤格
  const inset = name === "grass" ? 26 : name === "water" ? 16 : 11;
  const sx = (idx % SPRITE_COLS) * SPRITE_CELL + inset;
  const sy = Math.floor(idx / SPRITE_COLS) * SPRITE_CELL + inset;
  const sw = SPRITE_CELL - inset * 2;
  const flipH = (flipSeed & 1) === 1, flipV = (flipSeed & 2) === 2;
  if (!flipH && !flipV) {
    g.drawImage(sheetImg, sx, sy, sw, sw, x, y, w, h);
  } else {
    g.save();
    g.translate(x + w / 2, y + h / 2);
    g.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    g.drawImage(sheetImg, sx, sy, sw, sw, -w / 2, -h / 2, w, h);
    g.restore();
  }
  return true;
}
// 建築標籤 → sprite（按類型揀，唔識嘅用民居/客棧兜底）
function buildingSprite(label: string): SpriteName {
  if (/客棧|酒樓|茶館|茶棚|膳堂/.test(label)) return "inn";
  if (/講堂|藏書|藏經|山門|執事|弟子|劍坪|測靈|大宅|廟|祠|族學|演武|關牆|軍營|烽火/.test(label)) return "sect_hall";
  if (/藥|丹|靈草|雜貨|鐵匠|糧|法器|功法|攤|舖|鋪|行/.test(label)) return "medicine_shop";
  return "cottage";
}
// NPC 身份 → sprite（陸青崖 envoy、長老 elder、蘇三娘 shopkeeper、揚海 catgirl）
function npcSprite(name: string, role: string, companion: boolean): SpriteName {
  if (name === "揚海") return "catgirl";
  if (name === "陸青崖") return "envoy";
  if (name === "蘇三娘" || /商|攤|老闆|掌櫃|客棧|店/.test(role)) return "shopkeeper";
  if (/長老|院主|村長|伯|宗主|掌門/.test(role)) return "elder";
  if (companion) return "player_front";
  return "envoy";
}
// 敵人紅染版 envoy（離屏一次，唔逐 frame 做 source-atop）
let enemySprite: HTMLCanvasElement | null = null;
function drawEnemySprite(g: CanvasRenderingContext2D, cx: number, bottomY: number, size: number): boolean {
  if (!sheetReady) return false;
  if (!enemySprite) {
    enemySprite = document.createElement("canvas");
    enemySprite.width = SPRITE_CELL; enemySprite.height = SPRITE_CELL;
    const eg = enemySprite.getContext("2d") as CanvasRenderingContext2D;
    const idx = spriteIndex.get("envoy") as number;
    eg.drawImage(sheetImg, (idx % SPRITE_COLS) * SPRITE_CELL,
      Math.floor(idx / SPRITE_COLS) * SPRITE_CELL, SPRITE_CELL, SPRITE_CELL, 0, 0, SPRITE_CELL, SPRITE_CELL);
    eg.globalCompositeOperation = "source-atop";
    eg.fillStyle = "rgba(150,34,26,0.42)";
    eg.fillRect(0, 0, SPRITE_CELL, SPRITE_CELL);
  }
  g.save();
  g.translate(cx, 0); g.scale(-1, 1);
  g.drawImage(enemySprite, -size / 2, bottomY - size, size, size);
  g.restore();
  return true;
}

// Tile sprite 快取：每種 tile/variant 只畫一次，chunk 烘焙變 drawImage 拼貼，
// 手機烘焙由幾十 ms 跌到幾 ms。
const tileSpriteCache = new Map<string, HTMLCanvasElement>();
function tileSprite(tile: Tile, seed: number, wx: number, wy: number, interior = false): HTMLCanvasElement {
  // key 必須含 seed + 細節桶：drawTile 用 hash2(seed,wx,wy) 決定細節，
  // 舊 key 只用 kind:variant:feature，第一格決定全圖同類細節、換 seed 唔清。
  // 細節量化做 8 桶兼用桶座標畫，cache 有界又保留變化。
  // sheetGen：sprite sheet 載入前烘焙嘅程序版要失效；interior：室內地板用木紋，
  // 同大世界同 kind 唔可以共用 cache。
  const detail = Math.floor(hash2(seed, wx, wy, 999) * 8);
  const parity = (Math.abs(wx) & 1) | ((Math.abs(wy) & 1) << 1);
  const key = `${sheetGen}:${interior ? "in" : "out"}:${seed}:${tile.kind}:${tile.variant}:${tile.feature ?? ""}:${detail}:${parity}`;
  let sprite = tileSpriteCache.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas");
    // 2×2 格畫布：地面格喺底邊置中，樹冠/攤檔/燈籠 sprite 可以向上溢出唔俾裁
    sprite.width = BAKE_TILE * 2; sprite.height = BAKE_TILE * 2;
    const g = sprite.getContext("2d") as CanvasRenderingContext2D;
    drawTile(g, tile, BAKE_TILE / 2, BAKE_TILE, seed, detail * 17 + tile.variant, detail * 29 + 3, interior, parity);
    tileSpriteCache.set(key, sprite);
    if (tileSpriteCache.size > 640) {
      const first = tileSpriteCache.keys().next().value as string;
      tileSpriteCache.delete(first);
    }
  }
  return sprite;
}
// overlay invalidation：舊版只用 Object.keys().length，刪一加一唔會重烘焙。
function overlayKey(overlay: Record<string, string>): string {
  let h = 2166136261;
  for (const k of Object.keys(overlay).sort()) {
    const s = `${k}=${overlay[k]};`;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  }
  return (h >>> 0).toString(36);
}
function bakeChunk(seed: number, cx: number, cy: number, overlay: Record<string, string>): HTMLCanvasElement {
  const c = document.createElement("canvas");
  // 四邊留一格 margin：chunk 邊緣嘅樹冠/建築 sprite 溢出唔俾裁，拼貼時重疊對齊
  const M = BAKE_TILE;
  c.width = CHUNK * BAKE_TILE + M * 2; c.height = CHUNK * BAKE_TILE + M * 2;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  const chunk = chunkAt(seed, cx, cy, overlay);
  for (let ly = 0; ly < CHUNK; ly++) {
    for (let lx = 0; lx < CHUNK; lx++) {
      const tile = chunk.tiles[ly * CHUNK + lx] as Tile;
      g.drawImage(tileSprite(tile, seed, cx * CHUNK + lx, cy * CHUNK + ly),
        lx * BAKE_TILE + M - BAKE_TILE / 2, ly * BAKE_TILE + M - BAKE_TILE);
    }
  }
  // 建築 sprite post-pass：成棟按類型貼圖，錨點喺門口底邊。
  // 掃描範圍擴出 chunk 外 3 格，跨界建築喺相鄰 chunk 以同一世界座標重畫，
  // 各自裁切，拼埋無縫；未載入 sheet 就保留程序屋頂/牆身。
  if (sheetReady) {
    const doors: { wx: number; wy: number; label: string }[] = [];
    // chunk 內門口直接用已生成 tiles；只掃四邊外擴帶（跨界建築），唔全圖 tileAt
    for (let ly = 0; ly < CHUNK; ly++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const tile = chunk.tiles[ly * CHUNK + lx] as Tile;
        if (tile.kind === "door" && tile.feature?.startsWith("door:")) {
          doors.push({ wx: cx * CHUNK + lx, wy: cy * CHUNK + ly, label: tile.feature.slice(5) });
        }
      }
    }
    for (let wy = cy * CHUNK - 3; wy < (cy + 1) * CHUNK + 3; wy++) {
      for (let wx = cx * CHUNK - 4; wx < (cx + 1) * CHUNK + 4; wx++) {
        if (wx >= cx * CHUNK && wx < (cx + 1) * CHUNK && wy >= cy * CHUNK && wy < (cy + 1) * CHUNK) continue;
        const tile = tileAt(seed, wx, wy, overlay);
        if (tile.kind === "door" && tile.feature?.startsWith("door:")) {
          doors.push({ wx, wy, label: tile.feature.slice(5) });
        }
      }
    }
    doors.sort((a, b) => a.wy - b.wy);
    for (const d of doors) {
      const ref = buildingRefAt(seed, d.wx, d.wy);
      const bw = ((ref?.w ?? 3) + 0.9) * BAKE_TILE;
      const centerX = ((ref ? ref.bx + ref.w / 2 : d.wx + 0.5) - cx * CHUNK) * BAKE_TILE + M;
      const bottomY = (d.wy + 1 - cy * CHUNK) * BAKE_TILE + M;
      drawSprite(g, buildingSprite(d.label), centerX, bottomY, bw, bw);
      // 門口金色提示點（可入）
      g.fillStyle = "rgba(201,164,92,0.95)";
      g.beginPath();
      g.arc((d.wx + 0.5 - cx * CHUNK) * BAKE_TILE + M, bottomY - 3, 2.6, 0, 7);
      g.fill();
    }
  }
  return c;
}

function drawTile(g: CanvasRenderingContext2D, t: Tile, px: number, py: number, seed: number, wx: number, wy: number, interior = false, parity = 0) {
  const S = BAKE_TILE, v = t.variant;
  const base = (color: string) => { g.fillStyle = color; g.fillRect(px, py, S, S); };
  const rnd = (salt: number) => hash2(seed, wx, wy, salt);
  // ── Sprite sheet 貼圖路徑（載入成功先行；唔得跌返下面程序繪製）──
  if (sheetReady) {
    const cx = px + S / 2, bottom = py + S + 2;
    // 鏡像拼貼：按真實格座標奇偶翻轉，相鄰格邊緣必然吻合，唔出棋盤接縫
    const flipSeed = parity;
    if (interior) {
      // 室內：木地板做底，牆身木紋壓暗，家具保留程序形狀但企喺木地板上
      if (t.kind === "plaza" || t.kind === "stone") { drawSpriteFill(g, "wood_floor", px, py, S, S, flipSeed); return; }
      if (t.kind === "building") {
        drawSpriteFill(g, "wood_floor", px, py, S, S, flipSeed);
        g.fillStyle = "rgba(52,34,18,0.55)"; g.fillRect(px, py, S, S);
        g.fillStyle = "rgba(201,164,92,0.5)"; g.fillRect(px, py + S - 3, S, 3);
        return;
      }
      if (t.kind === "door") {
        drawSpriteFill(g, "wood_floor", px, py, S, S, flipSeed);
        g.fillStyle = PAL.door; g.fillRect(px + 9, py + 4, 14, S - 4);
        g.fillStyle = PAL.gold; g.beginPath(); g.arc(px + 20, py + 18, 1.8, 0, 7); g.fill();
        return;
      }
      if (t.kind === "herb") {
        drawSpriteFill(g, "wood_floor", px, py, S, S, flipSeed);
        drawSprite(g, "bamboo", cx, bottom, S * 1.1, S * 1.1);
        return;
      }
      // stall/sign/field 家具：先鋪木地板，再跌落程序家具（base 改木色）
      drawSpriteFill(g, "wood_floor", px, py, S, S, flipSeed);
    } else {
      switch (t.kind) {
        case "grass": case "grass2": case "herb": {
          drawSpriteFill(g, "grass", px, py, S, S, flipSeed);
          // 統一色罩壓低格與格之間深淺差，接近連續草地
          g.fillStyle = "rgba(86,138,78,0.20)"; g.fillRect(px, py, S, S);
          if (t.kind === "grass2") { g.fillStyle = "rgba(28,66,38,0.24)"; g.fillRect(px, py, S, S); }
          if (t.kind === "herb") {
            for (let i = 0; i < 5; i++) {
              const x = px + 7 + rnd(80 + i) * 20, y = py + 9 + rnd(85 + i) * 18;
              g.fillStyle = PAL.herb; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
              g.fillStyle = "#d8ffd8"; g.beginPath(); g.arc(x - 1, y - 1, 1.3, 0, 7); g.fill();
            }
          }
          if (t.feature === "beast-tracks") {
            g.fillStyle = "rgba(60,44,28,0.65)";
            for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(px + 8 + i * 8, py + 12 + (i % 2) * 9, 3, 2.1, 0.6, 0, 7); g.fill(); }
          }
          return;
        }
        case "forest":
          drawSpriteFill(g, "grass", px, py, S, S, flipSeed);
          g.fillStyle = "rgba(86,138,78,0.20)"; g.fillRect(px, py, S, S);
          drawSprite(g, "pine", cx, bottom, S * 1.65, S * 1.65);
          return;
        case "bamboo":
          drawSpriteFill(g, "grass", px, py, S, S, flipSeed);
          g.fillStyle = "rgba(86,138,78,0.20)"; g.fillRect(px, py, S, S);
          drawSprite(g, "bamboo", cx, bottom, S * 1.5, S * 1.5);
          return;
        case "path": case "stone": case "plaza":
          drawSpriteFill(g, "stone_path", px, py, S, S, flipSeed);
          if (t.kind === "path") { g.fillStyle = "rgba(196,158,96,0.28)"; g.fillRect(px, py, S, S); }
          return;
        case "water":
          drawSpriteFill(g, "water", px, py, S, S, flipSeed);
          return;
        case "rock": case "cliff":
          drawSpriteFill(g, "grass", px, py, S, S, flipSeed);
          g.fillStyle = "rgba(86,138,78,0.20)"; g.fillRect(px, py, S, S);
          drawSprite(g, "rock", cx, bottom, S * (t.kind === "cliff" ? 1.7 : 1.35), S * (t.kind === "cliff" ? 1.7 : 1.35));
          return;
        case "roof":
          drawSpriteFill(g, "roof_tiles", px, py, S, S, flipSeed);
          return;
        case "building": case "door":
          // 成棟建築 sprite 喺 bakeChunk post-pass 蓋上嚟，底下鋪石地
          if (t.feature === "player-building") drawSpriteFill(g, "roof_tiles", px, py, S, S, flipSeed);
          else drawSpriteFill(g, "stone_path", px, py, S, S, flipSeed);
          return;
        case "stall":
          drawSpriteFill(g, "stone_path", px, py, S, S, flipSeed);
          drawSprite(g, "market_stall", cx, bottom, S * 1.6, S * 1.6);
          return;
        case "sign":
          drawSpriteFill(g, "grass", px, py, S, S, flipSeed);
          g.fillStyle = "rgba(86,138,78,0.20)"; g.fillRect(px, py, S, S);
          drawSprite(g, "stone_lantern", cx, bottom, S * 1.25, S * 1.25);
          return;
        default:
          break; // field/sand/snow/gate/ruin 保留程序繪製
      }
    }
  }
  switch (t.kind) {
    case "grass": case "grass2": {
      base((t.kind === "grass" ? PAL.grass : PAL.grass2)[v] as string);
      g.strokeStyle = "rgba(34,64,40,0.35)"; g.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const x = px + 5 + rnd(10 + i) * 30, y = py + 8 + rnd(20 + i) * 26;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y - 5); g.moveTo(x + 3, y); g.lineTo(x + 5, y - 5); g.stroke();
      }
      if (rnd(31) > 0.86) { g.fillStyle = "#e8e3f2"; g.beginPath(); g.arc(px + 10 + rnd(32) * 20, py + 10 + rnd(33) * 20, 2.2, 0, 7); g.fill(); }
      if (t.feature === "beast-tracks") {
        g.fillStyle = "rgba(60,44,28,0.65)";
        for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(px + 10 + i * 9, py + 14 + (i % 2) * 10, 3.4, 2.4, 0.6, 0, 7); g.fill(); }
      }
      break;
    }
    case "forest": case "bamboo": {
      base(t.kind === "forest" ? PAL.forestFloor : PAL.bambooFloor);
      if (t.kind === "bamboo") {
        for (let i = 0; i < 5; i++) {
          const x = px + 6 + rnd(40 + i) * 28;
          g.strokeStyle = "#3f7d4e"; g.lineWidth = 3.4;
          g.beginPath(); g.moveTo(x, py + S - 3); g.lineTo(x + (rnd(50 + i) - 0.5) * 6, py + 3); g.stroke();
          g.strokeStyle = "rgba(20,50,30,0.5)"; g.lineWidth = 1;
          g.beginPath(); g.moveTo(x - 2, py + 14); g.lineTo(x + 2, py + 14); g.stroke();
        }
      } else {
        g.fillStyle = "#5a4632"; g.fillRect(px + S / 2 - 2.5, py + S - 13, 5, 11);
        const greens = ["#2f6b45", "#357a4e", "#2a5f3e"];
        for (let i = 0; i < 3; i++) {
          g.fillStyle = greens[(v + i) % 3] as string;
          g.beginPath();
          g.arc(px + S / 2 + (i - 1) * 8, py + 15 - (i === 1 ? 5 : 0), 12.5 - (i === 1 ? 2 : 0), 0, 7);
          g.fill();
        }
        g.fillStyle = "rgba(255,255,255,0.14)";
        g.beginPath(); g.arc(px + S / 2 - 5, py + 9, 5, 0, 7); g.fill();
      }
      break;
    }
    case "path": case "stone": case "plaza": {
      base(t.kind === "path" ? PAL.path : t.kind === "stone" ? PAL.stone : PAL.plaza);
      g.strokeStyle = "rgba(90,76,52,0.28)"; g.lineWidth = 1;
      g.strokeRect(px + 0.5, py + 0.5, S - 1, S - 1);
      if (t.kind === "path") {
        g.fillStyle = "rgba(120,98,64,0.4)";
        for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(px + 7 + rnd(60 + i) * 26, py + 7 + rnd(65 + i) * 26, 2, 0, 7); g.fill(); }
      }
      break;
    }
    case "water": {
      base(PAL.water);
      g.strokeStyle = "rgba(220,245,245,0.55)"; g.lineWidth = 1.6;
      for (let i = 0; i < 2; i++) {
        const y = py + 11 + i * 15 + rnd(70 + i) * 5;
        g.beginPath(); g.moveTo(px + 5, y);
        g.quadraticCurveTo(px + 14, y - 4, px + 22, y);
        g.quadraticCurveTo(px + 30, y + 4, px + 36, y); g.stroke();
      }
      break;
    }
    case "sand": base(PAL.sand); break;
    case "snow": {
      base(PAL.snow);
      g.fillStyle = "rgba(160,190,205,0.5)";
      g.beginPath(); g.arc(px + 10 + rnd(71) * 20, py + 12 + rnd(72) * 16, 3, 0, 7); g.fill();
      break;
    }
    case "field": {
      base(PAL.field);
      g.strokeStyle = "rgba(60,42,24,0.55)"; g.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        g.beginPath(); g.moveTo(px + 3, py + 9 + i * 12); g.lineTo(px + S - 3, py + 9 + i * 12); g.stroke();
      }
      if (t.feature === "crop") {
        g.fillStyle = "#7fc46a";
        for (let i = 0; i < 6; i++) {
          const x = px + 6 + (i % 3) * 13, y = py + 9 + Math.floor(i / 3) * 18;
          g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill();
        }
      }
      break;
    }
    case "herb": {
      base(PAL.grass2[v] as string);
      for (let i = 0; i < 5; i++) {
        const x = px + 7 + rnd(80 + i) * 26, y = py + 9 + rnd(85 + i) * 22;
        g.fillStyle = PAL.herb; g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill();
        g.fillStyle = "#d8ffd8"; g.beginPath(); g.arc(x - 1, y - 1, 1.4, 0, 7); g.fill();
      }
      break;
    }
    case "rock": case "cliff": {
      base(PAL.grass2[v] as string);
      g.fillStyle = t.kind === "rock" ? PAL.rock : PAL.cliff;
      g.beginPath();
      g.moveTo(px + 6, py + S - 6); g.lineTo(px + 13, py + 9); g.lineTo(px + 26, py + 6);
      g.lineTo(px + S - 5, py + S - 8); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,255,255,0.22)";
      g.beginPath(); g.moveTo(px + 13, py + 9); g.lineTo(px + 26, py + 6); g.lineTo(px + 24, py + 18); g.lineTo(px + 15, py + 19); g.closePath(); g.fill();
      break;
    }
    case "roof": case "building": case "door": {
      if (t.kind === "roof") {
        base(v === 0 ? PAL.roof2 : PAL.roof);
        g.strokeStyle = "rgba(20,28,38,0.45)"; g.lineWidth = 1.4;
        for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(px + 4 + i * 10, py + 2); g.lineTo(px + 4 + i * 10, py + S - 2); g.stroke(); }
        g.fillStyle = "rgba(255,255,255,0.16)"; g.fillRect(px, py, S, 5);
      } else {
        base(v % 2 ? PAL.wall : PAL.wall2);
        g.fillStyle = "rgba(120,90,55,0.5)"; g.fillRect(px, py + S - 6, S, 6);
        if (t.kind === "door") {
          g.fillStyle = PAL.door; g.fillRect(px + 11, py + 8, 18, S - 8);
          g.fillStyle = PAL.gold; g.beginPath(); g.arc(px + 25, py + 24, 2, 0, 7); g.fill();
          g.fillStyle = PAL.roof2; g.fillRect(px + 7, py + 3, 26, 6);
        } else if (rnd(90) > 0.45) {
          g.fillStyle = "#31414f"; g.fillRect(px + 12, py + 10, 16, 14);
          g.strokeStyle = "#8a6b45"; g.lineWidth = 2; g.strokeRect(px + 12, py + 10, 16, 14);
          g.beginPath(); g.moveTo(px + 20, py + 10); g.lineTo(px + 20, py + 24); g.stroke();
        }
      }
      break;
    }
    case "stall": {
      if (!(interior && sheetReady)) base(PAL.stone);
      g.fillStyle = "#7a5a38"; g.fillRect(px + 5, py + 20, S - 10, 13);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? "#f2e7cf" : PAL.roof2;
        g.beginPath();
        g.moveTo(px + 3 + i * 9, py + 20); g.lineTo(px + 7 + i * 9, py + 7); g.lineTo(px + 12 + i * 9, py + 20);
        g.closePath(); g.fill();
      }
      g.fillStyle = PAL.gold;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(px + 12 + i * 8, py + 26, 2.6, 0, 7); g.fill(); }
      break;
    }
    case "sign": {
      if (!(interior && sheetReady)) base(PAL.grass[v] as string);
      g.fillStyle = "#6b4a2f"; g.fillRect(px + 18, py + 16, 4, 20);
      g.fillStyle = "#8a6b45"; g.fillRect(px + 8, py + 5, 24, 13);
      g.fillStyle = "#f2e7cf"; g.font = "bold 9px serif"; g.textAlign = "center";
      g.fillText("路", px + 20, py + 15);
      break;
    }
    case "gate": {
      base(PAL.plaza);
      g.fillStyle = PAL.ink; g.fillRect(px + 4, py + 4, 7, S - 6); g.fillRect(px + S - 11, py + 4, 7, S - 6);
      g.fillStyle = PAL.roof; g.fillRect(px + 1, py + 1, S - 2, 8);
      g.fillStyle = "rgba(87,199,133,0.5)";
      g.beginPath(); g.arc(px + S / 2, py + 24, 9, 0, 7); g.fill();
      break;
    }
    case "ruin": {
      base(PAL.grass2[v] as string);
      g.fillStyle = "#a9a294";
      g.fillRect(px + 8, py + 12, 7, 22); g.fillRect(px + 25, py + 18, 7, 16);
      g.fillStyle = "#8f897b"; g.fillRect(px + 6, py + 8, 11, 6);
      g.strokeStyle = "rgba(60,60,55,0.5)"; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(px + 11, py + 14); g.lineTo(px + 13, py + 26); g.stroke();
      break;
    }
    default: base(PAL.grass[v] as string);
  }
}

const ROBE_COLORS = ["#2e7d68", "#46586a", "#7a4a63", "#8a6b45", "#5b6ab0", "#94502e", "#3f7d8c", "#6b5b95"];
function robeOf(id: string, companion: boolean): string {
  if (companion) return "#c96f8a";
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return ROBE_COLORS[Math.abs(h) % ROBE_COLORS.length] as string;
}

function drawPerson(
  g: CanvasRenderingContext2D, sx: number, sy: number, scale: number,
  robe: string, opts: { moving: boolean; t: number; flip: boolean; elder?: boolean; enemy?: boolean },
) {
  const bob = opts.moving ? Math.abs(Math.sin(opts.t * 10)) * 2.2 * scale : Math.sin(opts.t * 2) * 0.5 * scale;
  const w = 17 * scale, h = 25 * scale;
  g.fillStyle = "rgba(20,30,25,0.30)";
  g.beginPath(); g.ellipse(sx, sy + 2 * scale, w * 0.62, 4.4 * scale, 0, 0, 7); g.fill();
  const top = sy - h - bob;
  // 袍身
  g.fillStyle = robe;
  g.beginPath();
  g.moveTo(sx - w / 2, sy - bob * 0.4);
  g.quadraticCurveTo(sx - w * 0.34, top + h * 0.42, sx - w * 0.26, top + h * 0.34);
  g.lineTo(sx + w * 0.26, top + h * 0.34);
  g.quadraticCurveTo(sx + w * 0.34, top + h * 0.42, sx + w / 2, sy - bob * 0.4);
  g.closePath(); g.fill();
  // 袖
  const swing = opts.moving ? Math.sin(opts.t * 10) * 3 * scale : 0;
  g.strokeStyle = robe; g.lineWidth = 4.6 * scale; g.lineCap = "round";
  g.beginPath(); g.moveTo(sx - w * 0.28, top + h * 0.44); g.lineTo(sx - w * 0.52, top + h * 0.72 + swing); g.stroke();
  g.beginPath(); g.moveTo(sx + w * 0.28, top + h * 0.44); g.lineTo(sx + w * 0.52, top + h * 0.72 - swing); g.stroke();
  // 腰帶 + 交領
  g.strokeStyle = "rgba(242,231,207,0.9)"; g.lineWidth = 2 * scale;
  g.beginPath(); g.moveTo(sx - w * 0.3, top + h * 0.62); g.lineTo(sx + w * 0.3, top + h * 0.62); g.stroke();
  g.strokeStyle = "rgba(20,30,25,0.35)"; g.lineWidth = 1.4 * scale;
  g.beginPath(); g.moveTo(sx - w * 0.16, top + h * 0.36); g.lineTo(sx, top + h * 0.52); g.lineTo(sx + w * 0.16, top + h * 0.36); g.stroke();
  // 頭 + 髮髻
  const hr = 6.4 * scale, hy = top + hr + 1 * scale;
  g.fillStyle = "#f0c8a0";
  g.beginPath(); g.arc(sx, hy, hr, 0, 7); g.fill();
  g.fillStyle = opts.elder ? "#cfd4d6" : "#2b2622";
  g.beginPath(); g.arc(sx, hy - hr * 0.32, hr, Math.PI, 0); g.fill();
  g.beginPath(); g.arc(sx + (opts.flip ? -1.5 : 1.5) * scale, hy - hr * 1.18, 2.6 * scale, 0, 7); g.fill();
  // 眼
  g.fillStyle = "#22303a";
  const ex = (opts.flip ? -1 : 1) * 1.6 * scale;
  g.beginPath(); g.arc(sx + ex - 2.2 * scale, hy + 0.6 * scale, 0.85 * scale, 0, 7); g.fill();
  g.beginPath(); g.arc(sx + ex + 2.2 * scale, hy + 0.6 * scale, 0.85 * scale, 0, 7); g.fill();
  if (opts.enemy) {
    g.strokeStyle = "#5e2620"; g.lineWidth = 2.4 * scale;
    g.beginPath(); g.moveTo(sx + w * 0.5, top + h * 0.7); g.lineTo(sx + w * 0.95, top + h * 0.28); g.stroke();
  }
}

// Sprite 人物：腳底錨點 + 行走 bob + 影；sheet 未載入回 false，呼叫方跌返 drawPerson
function drawPersonSprite(
  g: CanvasRenderingContext2D, name: SpriteName, sx: number, feetY: number,
  tilePx: number, moving: boolean, t: number, flip = false,
): boolean {
  if (!sheetReady) return false;
  const size = tilePx * 1.5;
  const bob = moving ? Math.abs(Math.sin(t * 10)) * tilePx * 0.05 : Math.sin(t * 2) * tilePx * 0.012;
  g.fillStyle = "rgba(20,30,25,0.30)";
  g.beginPath(); g.ellipse(sx, feetY + 2, tilePx * 0.3, tilePx * 0.1, 0, 0, 7); g.fill();
  return drawSprite(g, name, sx, feetY - bob, size, size, flip);
}

function label(g: CanvasRenderingContext2D, text: string, sx: number, sy: number, accent = false) {
  g.font = "600 11px system-ui, sans-serif";
  const w = g.measureText(text).width + 10;
  g.fillStyle = accent ? "rgba(178,58,46,0.92)" : "rgba(24,36,44,0.78)";
  g.beginPath(); g.roundRect(sx - w / 2, sy - 9, w, 16, 8); g.fill();
  g.fillStyle = "#f4efe2"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, sx, sy - 0.5);
}

interface Props {
  s: GameState;
  busy: boolean;
  selectedPart: PartId;
  onSelectPart: (p: PartId) => void;
  onAct: (args: ActArgs) => void;
  onMapMove: (x: number, y: number) => void;
  onMapBuild: (kind: "plant" | "build" | "stall" | "shop" | "exchange", x: number, y: number) => void;
  onMapInterior: (args: { op: "enter" | "exit"; poiId?: string; bx?: number; by?: number }) => void;
  onOpenSystems: () => void;
}

export function MapView({ s, busy, selectedPart, onSelectPart, onAct, onMapMove, onMapBuild, onMapInterior, onOpenSystems }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const miniRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 360, h: 420 });
  const [zoom, setZoomState] = useState(40);
  const [nearNpc, setNearNpc] = useState<MapNpc | null>(null);
  const [perf, setPerf] = useState({ fps: 0, bakeMs: 0, l0: 0 });
  const [toast, setToast] = useState("");

  const stateRef = useRef(s);
  stateRef.current = s;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  // zoom 唯一真相係 zoomRef（繪製同 hit-test 都讀佢）；state 只做 UI 同步，
  // pinch 期間唔逐 frame setState，避免 re-render 風暴同點撳偏移。
  const zoomRef = useRef(40);
  const setZoom = (z: number) => {
    const c = Math.max(28, Math.min(54, Math.round(z)));
    zoomRef.current = c;
    setZoomState(c);
  };
  const selectedPartRef = useRef(selectedPart);
  selectedPartRef.current = selectedPart;
  const callbacks = useRef({ onAct, onMapMove, onMapBuild, onMapInterior, onSelectPart });
  callbacks.current = { onAct, onMapMove, onMapBuild, onMapInterior, onSelectPart };

  const world = useRef({
    px: s.map.interior ? s.map.interior.ix : s.map.player.x,
    py: s.map.interior ? s.map.interior.iy : s.map.player.y,
    path: [] as { x: number; y: number }[],
    dest: null as { x: number; y: number } | null,
    npcPos: new Map<string, { x: number; y: number; tx: number; ty: number; wanderAt: number; flip: boolean }>(),
    keys: new Set<string>(),
    joy: { active: false, dx: 0, dy: 0 },
    lastSent: s.map.interior
      ? { x: s.map.interior.ix, y: s.map.interior.iy }
      : { x: s.map.player.x, y: s.map.player.y },
    sendAt: 0,
    flip: false, moving: false,
    facing: "front" as "front" | "back" | "left" | "right",
    camX: s.map.interior ? s.map.interior.ix : s.map.player.x,
    camY: s.map.interior ? s.map.interior.iy : s.map.player.y,
    bakeCache: new Map<string, HTMLCanvasElement>(),
    bakeMs: [] as number[],
    frames: 0, fpsAt: performance.now(), fps: 0,
    nearId: "",
  });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setSize({ w: Math.max(280, r.width), h: Math.max(300, r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // server 位置同步：瞬移（文字 travel/回朔/進出建築）即跟；行走中唔拉返轉頭
  const interiorKey = s.map.interior
    ? `${s.map.interior.poiId}:${s.map.interior.bx},${s.map.interior.by}` : "";
  const prevInteriorKey = useRef(interiorKey);
  useEffect(() => {
    const w = world.current;
    const sp = s.map.interior
      ? { x: s.map.interior.ix, y: s.map.interior.iy } : s.map.player;
    const switched = prevInteriorKey.current !== interiorKey;
    prevInteriorKey.current = interiorKey;
    const dist = Math.hypot(sp.x - w.px, sp.y - w.py);
    if (switched || (dist > 4 && w.path.length === 0 && !w.joy.active)) {
      w.px = sp.x; w.py = sp.y; w.camX = sp.x; w.camY = sp.y;
      w.path = []; w.dest = null;
      w.lastSent = { x: sp.x, y: sp.y };
      w.npcPos.clear();
    }
  }, [s.map.player.x, s.map.player.y, interiorKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendMove = (force = false) => {
    const w = world.current;
    const tx = Math.round(w.px), ty = Math.round(w.py);
    const now = performance.now();
    if (!force && now - w.sendAt < 700) return;
    if (tx === w.lastSent.x && ty === w.lastSent.y) return;
    const st0 = stateRef.current;
    const walkable = st0.map.interior
      ? interiorTileAt(st0.map.interior.kind, tx, ty).walkable
      : tileAt(st0.map.seed, tx, ty, st0.map.overlay).walkable;
    if (!walkable) return;
    w.lastSent = { x: tx, y: ty };
    w.sendAt = now;
    callbacks.current.onMapMove(tx, ty);
  };

  const walkTo = (tx: number, ty: number) => {
    const st = stateRef.current;
    if (st.combat || st.dialogue || st.pending) {
      setToast(st.combat ? "戰鬥中不能走開" : st.dialogue ? "交談中，先告辭" : "先作出抉擇");
      return;
    }
    const w = world.current;
    let goal = { x: Math.round(tx), y: Math.round(ty) };
    if (st.map.interior) {
      const kind = st.map.interior.kind;
      if (!interiorTileAt(kind, goal.x, goal.y).walkable) {
        // 撳家具/牆：行去相鄰可企格
        const adj = [[0, 1], [0, -1], [1, 0], [-1, 0]]
          .map(([dx, dy]) => ({ x: goal.x + (dx as number), y: goal.y + (dy as number) }))
          .find((c) => interiorTileAt(kind, c.x, c.y).walkable);
        if (!adj) { setToast("那邊走不過去"); return; }
        goal = adj;
      }
      // 室內 BFS（12×10，唔用大世界 A*）
      const start = { x: Math.round(w.px), y: Math.round(w.py) };
      const prev = new Map<string, string | null>([[`${start.x},${start.y}`, null]]);
      const queue = [start];
      while (queue.length > 0) {
        const cur = queue.shift() as { x: number; y: number };
        if (cur.x === goal.x && cur.y === goal.y) break;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = cur.x + dx, ny = cur.y + dy, k = `${nx},${ny}`;
          if (prev.has(k) || !interiorTileAt(kind, nx, ny).walkable) continue;
          prev.set(k, `${cur.x},${cur.y}`); queue.push({ x: nx, y: ny });
        }
      }
      if (!prev.has(`${goal.x},${goal.y}`)) { setToast("找不到路過去"); return; }
      const path: { x: number; y: number }[] = [];
      let k: string | null = `${goal.x},${goal.y}`;
      while (k && k !== `${start.x},${start.y}`) {
        const [x, y] = k.split(",").map(Number);
        path.unshift({ x: x as number, y: y as number });
        k = prev.get(k) ?? null;
      }
      w.path = path; w.dest = goal;
      return;
    }
    if (!tileAt(st.map.seed, goal.x, goal.y, st.map.overlay).walkable) {
      const adj = adjacentWalkable(st.map.seed, st.map.overlay, goal.x, goal.y);
      if (!adj) { setToast("那邊走不過去"); return; }
      goal = adj;
    }
    const path = findPath(st.map.seed, st.map.overlay, { x: w.px, y: w.py }, goal, 260);
    if (!path) { setToast("找不到路過去"); return; }
    w.path = path;
    w.dest = goal;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext("2d") as CanvasRenderingContext2D;
    let raf = 0;
    let last = performance.now();
    let nearTick = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      world.current.frames += 1;
      const st = stateRef.current;
      const w = world.current;
      const { w: vw, h: vh } = { w: canvas.clientWidth, h: canvas.clientHeight };
      if (vw === 0 || vh === 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
        canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const tilePx = zoomRef.current;
      const t = now / 1000;

      // ── 玩家移動：路徑 / 搖桿 / 鍵盤 ──
      w.moving = false;
      if (!st.combat && !st.dialogue && !st.pending && !busyRef.current) {
        let mx = 0, my = 0;
        if (w.joy.active && (Math.abs(w.joy.dx) > 0.18 || Math.abs(w.joy.dy) > 0.18)) {
          mx = w.joy.dx; my = w.joy.dy; w.path = [];
        } else if (w.keys.size > 0) {
          if (w.keys.has("a") || w.keys.has("arrowleft")) mx -= 1;
          if (w.keys.has("d") || w.keys.has("arrowright")) mx += 1;
          if (w.keys.has("w") || w.keys.has("arrowup")) my -= 1;
          if (w.keys.has("s") || w.keys.has("arrowdown")) my += 1;
          if (mx || my) w.path = [];
        }
        if (mx || my) {
          const len = Math.hypot(mx, my) || 1;
          const speed = 4.6 * dt;
          const nx = w.px + (mx / len) * speed;
          const ny = w.py + (my / len) * speed;
          const walkAt = (x: number, y: number) => st.map.interior
            ? interiorTileAt(st.map.interior.kind, x, y).walkable
            : tileAt(st.map.seed, x, y, st.map.overlay).walkable;
          if (walkAt(Math.round(nx), Math.round(w.py))) w.px = nx;
          if (walkAt(Math.round(w.px), Math.round(ny))) w.py = ny;
          w.moving = true;
          if (mx !== 0) w.flip = mx < 0;
          w.facing = Math.abs(mx) > Math.abs(my)
            ? (mx < 0 ? "left" : "right") : (my < 0 ? "back" : "front");
          sendMove();
        } else if (w.path.length > 0) {
          const next = w.path[0] as { x: number; y: number };
          const dx = next.x - w.px, dy = next.y - w.py;
          const dist = Math.hypot(dx, dy);
          const speed = 4.8 * dt;
          if (dist <= speed) {
            w.px = next.x; w.py = next.y; w.path.shift();
            if (w.path.length === 0) { w.dest = null; sendMove(true); }
            else if (w.path.length % 18 === 0) sendMove(true);
          } else {
            w.px += (dx / dist) * speed; w.py += (dy / dist) * speed;
            if (dx !== 0) w.flip = dx < 0;
            w.facing = Math.abs(dx) > Math.abs(dy)
              ? (dx < 0 ? "left" : "right") : (dy < 0 ? "back" : "front");
          }
          w.moving = true;
        }
      }

      // 相機平滑跟隨；室內置中成間房（12×10），唔貼門口切走房頂/互動點
      const camTx = st.map.interior ? INTERIOR_W / 2 - 0.5 : w.px;
      const camTy = st.map.interior ? INTERIOR_H / 2 - 0.5 : w.py;
      w.camX += (camTx - w.camX) * Math.min(1, dt * 6);
      w.camY += (camTy - w.camY) * Math.min(1, dt * 6);
      const toScreen = (x: number, y: number) => ({
        sx: vw / 2 + (x - w.camX) * tilePx,
        sy: vh / 2 + (y - w.camY) * tilePx,
      });

      // ── 室內 / Chunk 烘焙 + 繪製（只畫相機附近）──
      if (st.map.interior) {
        g.fillStyle = "#1d2b38"; g.fillRect(0, 0, vw, vh);
        const kind = st.map.interior.kind;
        for (let y = 0; y < INTERIOR_H; y++) {
          for (let x = 0; x < INTERIOR_W; x++) {
            const tile = interiorTileAt(kind, x, y);
            const { sx, sy } = toScreen(x - 0.5, y - 0.5);
            g.drawImage(tileSprite(tile, st.map.seed, x + st.map.interior.bx, y + st.map.interior.by, true),
              sx - tilePx / 2, sy - tilePx, tilePx * 2, tilePx * 2);
            if (tile.feature === "interact") {
              g.strokeStyle = PAL.gold; g.lineWidth = 2;
              g.beginPath(); g.arc(sx + tilePx / 2, sy + tilePx / 2, tilePx * 0.34 + Math.sin(t * 4) * 2, 0, 7); g.stroke();
              g.fillStyle = PAL.gold; g.font = "bold 12px system-ui";
              g.textAlign = "center"; g.textBaseline = "middle";
              g.fillText("!", sx + tilePx / 2, sy + tilePx / 2);
            }
            if (tile.feature === "exit") {
              g.fillStyle = "#f4efe2"; g.font = "600 10px system-ui";
              g.textAlign = "center"; g.fillText("出門", sx + tilePx / 2, sy + tilePx - 7);
            }
          }
        }
        const title = toScreen(INTERIOR_W / 2 - 0.5, -1.1);
        label(g, `${st.map.interior.label}（室內）`, title.sx, title.sy);
      } else {
      g.fillStyle = "#5d8f57"; g.fillRect(0, 0, vw, vh);
      const halfW = vw / 2 / tilePx + 1, halfH = vh / 2 / tilePx + 1;
      const cx0 = Math.floor((w.camX - halfW) / CHUNK), cx1 = Math.floor((w.camX + halfW) / CHUNK);
      const cy0 = Math.floor((w.camY - halfH) / CHUNK), cy1 = Math.floor((w.camY + halfH) / CHUNK);
      const ovKey = overlayKey(st.map.overlay);
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const key = `${sheetGen}:${st.map.seed}:${cx},${cy}:${ovKey}`;
          let baked = w.bakeCache.get(key);
          if (!baked) {
            const t0 = performance.now();
            baked = bakeChunk(st.map.seed, cx, cy, st.map.overlay);
            w.bakeMs = [...w.bakeMs.slice(-19), performance.now() - t0];
            w.bakeCache.set(key, baked);
            if (w.bakeCache.size > 12) {
              const first = w.bakeCache.keys().next().value as string;
              w.bakeCache.delete(first);
            }
          }
          const { sx, sy } = toScreen(cx * CHUNK - 0.5, cy * CHUNK - 0.5);
          // baked 含四邊一格 margin
          g.drawImage(baked, sx - tilePx, sy - tilePx, (CHUNK + 2) * tilePx, (CHUNK + 2) * tilePx);
        }
      }

      // POI 名牌
      for (const poi of POIS) {
        if (!st.map.discoveredPois.includes(poi.id) && poi.id !== st.locationId) continue;
        const { sx, sy } = toScreen(poi.x, poi.y - 3.4);
        if (sx < -80 || sx > vw + 80 || sy < -30 || sy > vh + 30) continue;
        g.font = "700 13px 'Noto Serif TC', serif";
        const tw = g.measureText(poi.name).width + 16;
        g.fillStyle = "rgba(24,36,44,0.72)";
        g.beginPath(); g.roundRect(sx - tw / 2, sy - 11, tw, 21, 10); g.fill();
        g.strokeStyle = "rgba(201,164,92,0.8)"; g.lineWidth = 1; g.stroke();
        g.fillStyle = "#f0e6cc"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(poi.name, sx, sy);
      }

      }
      // 路徑預覽 + 目的地
      if (w.path.length > 0) {
        g.fillStyle = "rgba(244,239,226,0.75)";
        for (let i = 0; i < w.path.length; i += 2) {
          const p = w.path[i] as { x: number; y: number };
          const { sx, sy } = toScreen(p.x, p.y);
          g.beginPath(); g.arc(sx, sy, 2.4, 0, 7); g.fill();
        }
        if (w.dest) {
          const { sx, sy } = toScreen(w.dest.x, w.dest.y);
          g.strokeStyle = PAL.gold; g.lineWidth = 2;
          g.beginPath(); g.arc(sx, sy, 9 + Math.sin(t * 5) * 2, 0, 7); g.stroke();
        }
      }

      // ── NPC 模擬：L0 上限 30，近先逐 tick；日程目標 + 閒逛；seek/圍觀 ──
      const npcs = st.map.npcs
        .map((n) => ({ n, d: Math.hypot(n.x - w.px, n.y - w.py) }))
        .filter(({ n, d }) => st.map.interior ? n.present : (n.present || d < 34))
        .sort((a, b) => a.d - b.d)
        .slice(0, L0_CAP);
      const drawList: { sx: number; sy: number; draw: () => void }[] = [];
      npcs.forEach(({ n }, idx) => {
        let pos = w.npcPos.get(n.id);
        if (!pos) {
          pos = { x: n.x, y: n.y, tx: n.x, ty: n.y, wanderAt: now + 1500 + idx * 300, flip: false };
          w.npcPos.set(n.id, pos);
        }
        // 目標：同行者跟玩家；seek 主動行近；戰鬥圍觀成圈；交談對象企定；其餘日程+閒逛
        let tx = n.x, ty = n.y;
        if (n.companion) { tx = w.px - 1.1; ty = w.py + 0.7; }
        else if (st.combat && n.present) {
          const ang = (idx / Math.max(1, npcs.length)) * Math.PI * 2 + 0.6;
          tx = w.px + Math.cos(ang) * 4.2; ty = w.py + Math.sin(ang) * 3.2;
        } else if (n.seekPlayer && !st.combat && !st.dialogue) {
          tx = w.px + 1.4; ty = w.py;
        } else if (st.dialogue?.npcId === n.id) {
          // 交談對象企喺玩家身邊（唔好隔成個鎮傾偈）
          tx = w.px + 1.35; ty = w.py;
          if (Math.hypot(pos.x - tx, pos.y - ty) > 6) { pos.x = tx; pos.y = ty; }
          pos.tx = tx; pos.ty = ty;
        } else if (!n.busy && now > pos.wanderAt) {
          pos.wanderAt = now + 2600 + hash2(st.map.seed, idx, Math.floor(now / 1000), 301) * 3200;
          const wx = n.x + Math.round((hash2(st.map.seed, idx, Math.floor(now / 997), 303) - 0.5) * 6);
          const wy = n.y + Math.round((hash2(st.map.seed, idx, Math.floor(now / 991), 305) - 0.5) * 6);
          const wanderOk = st.map.interior
            ? interiorTileAt(st.map.interior.kind, wx, wy).walkable
            : tileAt(st.map.seed, wx, wy, st.map.overlay).walkable;
          if (wanderOk) { pos.tx = wx; pos.ty = wy; }
        }
        if (n.companion || n.seekPlayer || st.combat) { pos.tx = tx; pos.ty = ty; }
        else if (Math.hypot(n.x - pos.x, n.y - pos.y) > 9) { pos.tx = n.x; pos.ty = n.y; }
        const dx = pos.tx - pos.x, dy = pos.ty - pos.y;
        const dist = Math.hypot(dx, dy);
        const speed = (n.seekPlayer ? 3.4 : n.companion ? 4.4 : 1.7) * dt;
        const moving = dist > 0.12;
        if (moving) {
          pos.x += (dx / dist) * Math.min(speed, dist);
          pos.y += (dy / dist) * Math.min(speed, dist);
          if (dx !== 0) pos.flip = dx < 0;
        }
        const { sx, sy } = toScreen(pos.x, pos.y);
        if (sx < -60 || sx > vw + 60 || sy < -70 || sy > vh + 40) return;
        const role = st.npcs.find((x) => x.id === n.id)?.role ?? "";
        const elder = /長老|院主|村長|伯/.test(role);
        drawList.push({
          sx, sy,
          draw: () => {
            const sprited = drawPersonSprite(g, npcSprite(n.name, role, n.companion),
              sx, sy + tilePx * 0.34, tilePx, moving, t + idx * 0.7, pos.flip);
            if (!sprited) {
              drawPerson(g, sx, sy + tilePx * 0.32, tilePx / 40, robeOf(n.id, n.companion),
                { moving, t: t + idx * 0.7, flip: pos.flip, elder });
            }
            const labelDy = sprited ? 1.26 : 0.62;
            label(g, n.name, sx, sy - tilePx * labelDy);
            if (n.seekPlayer && !st.combat) {
              g.fillStyle = PAL.gold;
              g.beginPath(); g.arc(sx + 16, sy - tilePx * (labelDy + 0.16), 8, 0, 7); g.fill();
              g.fillStyle = PAL.ink; g.font = "bold 11px system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
              g.fillText("!", sx + 16, sy - tilePx * (labelDy + 0.16) + 0.5);
            } else if (n.busy && n.present) {
              g.fillStyle = "rgba(244,239,226,0.9)"; g.font = "bold 11px system-ui";
              g.textAlign = "center"; g.fillText("…", sx + 15, sy - tilePx * (labelDy + 0.1));
            }
            if (n.injured) {
              g.fillStyle = PAL.seal; g.font = "bold 11px system-ui"; g.textAlign = "center";
              g.fillText("傷", sx - 16, sy - tilePx * (labelDy + 0.1));
            }
          },
        });
      });

      // 敵人（戰鬥）：企玩家東邊，部位熱區 + 氣血/破防槽畫喺地圖上
      if (st.combat) {
        const ex = w.px + 2.4, ey = w.py;
        const { sx, sy } = toScreen(ex, ey);
        drawList.push({
          sx, sy,
          draw: () => {
            const c = st.combat as NonNullable<GameState["combat"]>;
            const sprited = sheetReady
              && drawEnemySprite(g, sx, sy + tilePx * 0.36, tilePx * 1.65);
            if (!sprited) {
              drawPerson(g, sx, sy + tilePx * 0.34, (tilePx / 40) * 1.18, "#5e2620",
                { moving: false, t, flip: true, enemy: true });
            }
            const labelDy = sprited ? 1.48 : 0.85;
            const barDy = sprited ? 1.34 : 0.72;
            label(g, `${c.enemyName} · ${c.enemyRealm}`, sx, sy - tilePx * labelDy, true);
            const bw = 74;
            g.fillStyle = "rgba(24,36,44,0.75)";
            g.beginPath(); g.roundRect(sx - bw / 2, sy - tilePx * barDy, bw, 13, 6); g.fill();
            g.fillStyle = PAL.seal;
            g.fillRect(sx - bw / 2 + 2, sy - tilePx * barDy + 2, (bw - 4) * Math.max(0, c.enemyHp / Math.max(1, c.enemyMaxHp)), 4);
            g.fillStyle = PAL.gold;
            g.fillRect(sx - bw / 2 + 2, sy - tilePx * barDy + 8, (bw - 4) * Math.max(0, (c.poise ?? 0) / Math.max(1, c.poiseMax ?? 1)), 3);
            // 部位熱區（撳地圖敵人部位選目標；dy 同 handleTap 一致，跟 sprite 身高）
            const parts: { id: PartId; label: string; dx: number; dy: number }[] = sprited ? [
              { id: "head", label: "頭", dx: 0, dy: -1.02 },
              { id: "arm_L", label: "手", dx: -0.45, dy: -0.62 },
              { id: "torso", label: "軀", dx: 0, dy: -0.58 },
              { id: "dantian", label: "丹", dx: 0, dy: -0.32 },
              { id: "leg_L", label: "腳", dx: -0.2, dy: 0.08 },
              { id: "leg_R", label: "腳", dx: 0.2, dy: 0.08 },
            ] : [
              { id: "head", label: "頭", dx: 0, dy: -0.52 },
              { id: "arm_L", label: "手", dx: -0.42, dy: -0.18 },
              { id: "torso", label: "軀", dx: 0, dy: -0.14 },
              { id: "dantian", label: "丹", dx: 0, dy: 0.12 },
              { id: "leg_L", label: "腳", dx: -0.2, dy: 0.34 },
              { id: "leg_R", label: "腳", dx: 0.2, dy: 0.34 },
            ];
            for (const part of parts) {
              const hx = sx + part.dx * tilePx, hy = sy + part.dy * tilePx;
              const active = selectedPartRef.current === part.id;
              g.fillStyle = active ? "rgba(201,164,92,0.92)" : "rgba(24,36,44,0.55)";
              g.beginPath(); g.arc(hx, hy, active ? 11 : 9, 0, 7); g.fill();
              g.strokeStyle = active ? "#fff2d8" : "rgba(244,239,226,0.7)"; g.lineWidth = 1.4; g.stroke();
              g.fillStyle = active ? PAL.ink : "#f4efe2";
              g.font = "bold 10px system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
              g.fillText(part.label, hx, hy + 0.5);
            }
            if ((c.gauge ?? 0) > 0 || (c.enemyTelegraph)) {
              g.fillStyle = "rgba(24,36,44,0.8)";
              g.beginPath(); g.roundRect(sx - 40, sy + tilePx * 0.52, 80, 15, 7); g.fill();
              g.fillStyle = "#f4efe2"; g.font = "600 10px system-ui"; g.textAlign = "center";
              g.fillText(c.enemyTelegraph ? "敵蓄勢中——打斷！" : `反應槽 ${c.gauge ?? 0}/${c.gaugeMax ?? 0}`, sx, sy + tilePx * 0.52 + 8);
            }
          },
        });
      }

      // 玩家
      {
        const { sx, sy } = toScreen(w.px, w.py);
        drawList.push({
          sx, sy,
          draw: () => {
            g.strokeStyle = "rgba(201,164,92,0.85)"; g.lineWidth = 2;
            g.beginPath(); g.ellipse(sx, sy + tilePx * 0.34, tilePx * 0.34, tilePx * 0.13, 0, 0, 7); g.stroke();
            const facingSprite = (`player_${w.facing}`) as SpriteName;
            const sprited = drawPersonSprite(g, facingSprite, sx, sy + tilePx * 0.36,
              tilePx, w.moving, t);
            if (!sprited) {
              drawPerson(g, sx, sy + tilePx * 0.34, tilePx / 40, PAL.jade,
                { moving: w.moving, t, flip: w.flip });
            }
            label(g, st.playerName, sx, sy - tilePx * (sprited ? 1.26 : 0.62));
          },
        });
      }
      drawList.sort((a, b) => a.sy - b.sy).forEach((d) => d.draw());

      // 夜色 + 燈火
      const hour = st.hour;
      const nightAlpha = hour === "子時" || hour === "丑時" ? 0.42
        : hour === "寅時" || hour === "亥時" ? 0.3
        : hour === "戌時" || hour === "酉時" ? 0.16 : 0;
      if (nightAlpha > 0) {
        g.fillStyle = `rgba(16,24,48,${nightAlpha})`;
        g.fillRect(0, 0, vw, vh);
        const { poi, dist } = nearestPoi(w.px, w.py);
        if (st.map.interior || dist < poi.radius + 8) {
          const { sx, sy } = toScreen(w.px, w.py);
          const grad = g.createRadialGradient(sx, sy, 10, sx, sy, tilePx * 4.2);
          grad.addColorStop(0, "rgba(255,196,110,0.20)");
          grad.addColorStop(1, "rgba(255,196,110,0)");
          g.fillStyle = grad; g.fillRect(0, 0, vw, vh);
        }
      }

      // 近距離 NPC 偵測（4Hz，唔好每 frame setState）
      if (now - nearTick > 240) {
        nearTick = now;
        let best: MapNpc | null = null; let bestD = 2.4;
        for (const { n } of npcs) {
          if (n.companion) continue;
          const pos = w.npcPos.get(n.id);
          if (!pos) continue;
          const d = Math.hypot(pos.x - w.px, pos.y - w.py);
          if (d < bestD) { bestD = d; best = n; }
        }
        const id = best?.id ?? "";
        if (id !== w.nearId) { w.nearId = id; setNearNpc(best); }
        if (now - w.fpsAt > 1000) {
          w.fps = Math.round(w.frames * 1000 / (now - w.fpsAt));
          w.frames = 0; w.fpsAt = now;
        }
        const bakeAvg = w.bakeMs.length ? w.bakeMs.reduce((a, b) => a + b, 0) / w.bakeMs.length : 0;
        setPerf({ fps: w.fps, bakeMs: Math.round(bakeAvg * 10) / 10, l0: npcs.length });
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 鍵盤移動（桌面）
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        if ((e.target as HTMLElement)?.tagName === "INPUT") return;
        world.current.keys.add(k);
      }
    };
    const up = (e: KeyboardEvent) => {
      world.current.keys.delete(e.key.toLowerCase());
      if (world.current.keys.size === 0) sendMove(true);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 小地圖
  useEffect(() => {
    const mini = miniRef.current;
    if (!mini) return;
    const g = mini.getContext("2d") as CanvasRenderingContext2D;
    const W = mini.width, H = mini.height;
    g.fillStyle = "rgba(24,36,44,0.88)"; g.fillRect(0, 0, W, H);
    const scale = W / 340;
    const cx = W / 2 - s.map.player.x * scale, cy = H / 2 - s.map.player.y * scale;
    g.strokeStyle = "rgba(201,164,92,0.35)"; g.lineWidth = 1;
    for (const poi of POIS) {
      if (!s.map.discoveredPois.includes(poi.id)) continue;
      g.fillStyle = poi.id === s.locationId ? "#c9a45c" : "#9fb4a8";
      g.beginPath(); g.arc(cx + poi.x * scale, cy + poi.y * scale, poi.id === s.locationId ? 3.4 : 2.4, 0, 7); g.fill();
    }
    g.fillStyle = "#57c785";
    g.beginPath(); g.arc(cx + s.map.player.x * scale, cy + s.map.player.y * scale, 3.6, 0, 7); g.fill();
    g.strokeStyle = "#f4efe2"; g.stroke();
  }, [s.map.player.x, s.map.player.y, s.map.discoveredPois, s.locationId]);

  const handleTap = (clientX: number, clientY: number, rect: DOMRect) => {
    const w = world.current;
    const tilePx = zoomRef.current; // hit-test 同繪製同一 zoom，縮放後唔偏移
    const wx = w.camX + (clientX - rect.left - rect.width / 2) / tilePx;
    const wy = w.camY + (clientY - rect.top - rect.height / 2) / tilePx;
    // 戰鬥：撳敵人部位熱區
    if (s.combat) {
      const ex = w.px + 2.4, ey = w.py;
      const parts: { id: PartId; dx: number; dy: number }[] = sheetReady ? [
        { id: "head", dx: 0, dy: -1.02 }, { id: "arm_L", dx: -0.45, dy: -0.62 },
        { id: "torso", dx: 0, dy: -0.58 }, { id: "dantian", dx: 0, dy: -0.32 },
        { id: "leg_L", dx: -0.2, dy: 0.08 }, { id: "leg_R", dx: 0.2, dy: 0.08 },
      ] : [
        { id: "head", dx: 0, dy: -0.52 }, { id: "arm_L", dx: -0.42, dy: -0.18 },
        { id: "torso", dx: 0, dy: -0.14 }, { id: "dantian", dx: 0, dy: 0.12 },
        { id: "leg_L", dx: -0.2, dy: 0.34 }, { id: "leg_R", dx: 0.2, dy: 0.34 },
      ];
      for (const part of parts) {
        if (Math.hypot(wx - (ex + part.dx), wy - (ey + part.dy)) < 0.42) {
          onSelectPart(part.id);
          setToast(`目標部位：${{ head: "頭", torso: "軀幹", arm_L: "左手", arm_R: "右手", leg_L: "左腳", leg_R: "右腳", dantian: "丹田", meridian: "經脈", artifact: "法寶", mount: "坐騎" }[part.id]}`);
          return;
        }
      }
      setToast("戰鬥中——撳敵人部位選目標，或用下面招式");
      return;
    }
    // 室內互動點：撳金圈直接做該功能（櫃檯打探/讀書/查看/休息）
    if (s.map.interior) {
      const it = s.map.interior.interact;
      if (Math.hypot(wx - it.x, wy - it.y) < 0.7) {
        onAct({ text: it.actionText, source: "button" });
        return;
      }
    }
    // 撳 NPC：行過去
    for (const n of s.map.npcs) {
      if (s.map.interior && !n.present) continue;
      const pos = world.current.npcPos.get(n.id);
      const nx = pos?.x ?? n.x, ny = pos?.y ?? n.y;
      if (Math.hypot(wx - nx, wy - ny) < 0.9 && n.present) {
        if (s.map.interior) walkTo(nx, ny);
        else {
          const adj = adjacentWalkable(s.map.seed, s.map.overlay, Math.round(nx), Math.round(ny));
          if (adj) walkTo(adj.x, adj.y);
        }
        setToast(`走向${n.name}（${n.activity}）`);
        return;
      }
    }
    walkTo(wx, wy);
  };

  // ── Pointer 狀態機：單指放開（位移細）先算 tap；雙指 pinch 縮放 28..54，
  // 過程唔誤觸行路/部位；搖桿用緊時地圖 tap 唔生效。──
  const activePointers = useRef(new Map<number, { x: number; y: number; sx: number; sy: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    if (activePointers.current.size === 2) {
      const pts = [...activePointers.current.values()];
      const a = pts[0] as { x: number; y: number };
      const b = pts[1] as { x: number; y: number };
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: zoomRef.current };
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rec = activePointers.current.get(e.pointerId);
    if (!rec) return;
    rec.x = e.clientX; rec.y = e.clientY;
    if (pinch.current && activePointers.current.size >= 2) {
      const pts = [...activePointers.current.values()];
      const a = pts[0] as { x: number; y: number };
      const b = pts[1] as { x: number; y: number };
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current.dist > 0) {
        // 只改 zoomRef（繪製即時跟），唔逐 frame setState
        zoomRef.current = Math.max(28, Math.min(54, pinch.current.zoom * dist / pinch.current.dist));
      }
    }
  };
  const onPointerEnd = (e: React.PointerEvent<HTMLCanvasElement>, cancelled: boolean) => {
    const rec = activePointers.current.get(e.pointerId);
    const wasPinch = pinch.current !== null;
    activePointers.current.delete(e.pointerId);
    if (activePointers.current.size < 2 && pinch.current) {
      pinch.current = null;
      setZoom(zoomRef.current); // 手勢完先同步 state
    }
    if (cancelled || wasPinch || !rec) return;
    if (world.current.joy.active) return; // 搖桿第二指唔亂跳/唔誤觸行路
    const moved = Math.hypot(e.clientX - rec.sx, e.clientY - rec.sy);
    if (moved > 12) return; // 拖動唔算 tap
    handleTap(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
  };

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(id);
  }, [toast]);
  const joyRef = useRef<HTMLDivElement>(null);
  const joyPointerId = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyPointer = (e: React.PointerEvent, phase: "down" | "move" | "up") => {
    const el = joyRef.current;
    if (!el) return;
    if (phase === "up") {
      if (joyPointerId.current !== null && e.pointerId !== joyPointerId.current) return;
      joyPointerId.current = null;
      world.current.joy = { active: false, dx: 0, dy: 0 };
      setJoyKnob({ x: 0, y: 0 });
      sendMove(true);
      return;
    }
    if (phase === "down") {
      if (joyPointerId.current !== null) return; // 第二指唔搶搖桿
      joyPointerId.current = e.pointerId;
      el.setPointerCapture(e.pointerId);
    }
    if (e.pointerId !== joyPointerId.current) return;
    if (!world.current.joy.active && phase === "move") return;
    const r = el.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    world.current.joy = { active: true, dx, dy };
    setJoyKnob({ x: dx * 26, y: dy * 26 });
  };

  const building = useMemo(
    () => s.map.building || buildingLabelAt(s.map.seed, s.map.player.x, s.map.player.y) || "",
    [s.map.building, s.map.seed, s.map.player.x, s.map.player.y],
  );
  const nearNpcInfo = nearNpc ? s.npcs.find((n) => n.id === nearNpc.id) : undefined;
  const adjacentTile = () => {
    const w = world.current;
    return { x: Math.round(w.px) + (w.flip ? -1 : 1), y: Math.round(w.py) };
  };
  const dangerLabel = s.map.danger > 0.55 ? "險地" : s.map.danger > 0.3 ? "野外" : s.map.population > 0.4 ? "聚落" : "郊野";

  return (
    <div ref={wrapRef} className="relative min-h-[196px] flex-1 overflow-hidden bg-[#5d8f57]">
      <canvas
        ref={canvasRef}
        aria-label={s.map.interior
          ? `室內地圖：${s.map.interior.label}，點撳地面行走，行到門口出門，雙指縮放`
          : `2D 地圖：${s.map.areaName}，點撳地面行走，行近人物互動，雙指縮放`}
        className="block h-full w-full touch-none"
        style={{ width: size.w, height: size.h }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => onPointerEnd(e, false)}
        onPointerCancel={(e) => onPointerEnd(e, true)}
      />
      {/* 左上：地點/壓力場/perf */}
      <div className="pointer-events-none absolute left-2 top-2 max-w-[56%] rounded-lg bg-[rgba(24,36,44,0.82)] px-2.5 py-1.5 text-[#f4efe2]">
        <p className="font-scroll text-sm font-bold leading-5">
          {s.map.interior ? s.map.interior.label : s.map.areaName}
          {building && !s.map.interior && <span className="ml-1.5 text-[11px] font-semibold text-[#c9a45c]">{building}前</span>}
          {s.map.interior && <span className="ml-1.5 text-[11px] font-semibold text-[#c9a45c]">室內</span>}
          <span className="ml-1.5 text-[11px] font-normal text-[#c8d4cc]">{dangerLabel} · 靈氣 {Math.round(s.map.qi * 100)}</span>
        </p>
        <p className="text-[10px] tabular-nums leading-4 text-[#93a89b]">
          {perf.fps} fps · 烘焙 {perf.bakeMs}ms · NPC {perf.l0}/{L0_CAP} · 縮放 {zoom} · 探索 {s.map.visitedChunks} 區
        </p>
      </div>
      {/* 小地圖 */}
      {!s.map.interior && (
        <canvas ref={miniRef} width={64} height={64} aria-label="小地圖"
          className="absolute right-2 top-2 rounded-lg border border-[rgba(201,164,92,0.5)]" />
      )}
      {/* 縮放 */}
      <div className="absolute right-2 top-[72px] flex gap-1.5">
        <button type="button" aria-label="放大地圖" onClick={() => setZoom(zoomRef.current + 6)}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[rgba(24,36,44,0.82)] text-[#f4efe2]">
          <Plus size={17} />
        </button>
        <button type="button" aria-label="縮小地圖" onClick={() => setZoom(zoomRef.current - 6)}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[rgba(24,36,44,0.82)] text-[#f4efe2]">
          <Minus size={17} />
        </button>
      </div>

      {/* 近距離互動卡（唔全屏，地圖照見） */}
      {nearNpc && nearNpcInfo && !s.combat && !s.dialogue && (
        <section aria-label={`與${nearNpc.name}互動`}
          className="absolute left-1/2 top-[74px] w-[min(92%,340px)] -translate-x-1/2 rounded-2xl border border-[var(--accent)] bg-[var(--surface)] px-3.5 py-2.5 shadow-lg">
          <p className="flex items-baseline gap-2">
            <strong className="font-scroll text-base">{nearNpc.name}</strong>
            <span className="truncate text-xs text-[var(--dim)]">{nearNpcInfo.role} · {nearNpcInfo.realm}</span>
          </p>
          <p className="mt-0.5 text-xs leading-5 text-[var(--dim)]">
            {nearNpc.seekPlayer ? nearNpc.seekReason : nearNpc.activity}
            {nearNpc.busy ? "（正忙，未必有空理你）" : ""} · {nearNpcInfo.mood}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" disabled={busy}
              onClick={() => onAct({ text: `與${nearNpc.name}交談`, source: "button" })}
              className="flex items-center gap-1 rounded-full bg-[var(--accent)] px-3.5 py-2 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50">
              <User size={14} />交談
            </button>
            {(s.locationId === "market" || /商|攤|老闆|客/.test(nearNpcInfo.role)) && (
              <button type="button" disabled={busy}
                onClick={() => onAct({ text: `與${nearNpc.name}談交易`, source: "button" })}
                className="flex items-center gap-1 rounded-full border border-[var(--border)] px-3.5 py-2 text-sm disabled:opacity-50">
                <Coins size={14} />交易
              </button>
            )}
            <button type="button" disabled={busy}
              onClick={() => onAct({ text: `與${nearNpc.name}切磋`, source: "button" })}
              className="flex items-center gap-1 rounded-full border border-[var(--border)] px-3.5 py-2 text-sm disabled:opacity-50">
              <Swords size={14} />切磋
            </button>
            <button type="button" disabled={busy}
              onClick={() => onAct({ text: `打探${nearNpc.name}近況`, source: "button" })}
              className="flex items-center gap-1 rounded-full border border-[var(--border)] px-3.5 py-2 text-sm disabled:opacity-50">
              <Search size={14} />打探
            </button>
          </div>
        </section>
      )}

      {/* 進出建築/室內互動：獨立顯示，唔俾近 NPC 卡遮住 */}
      {!s.combat && !s.dialogue && !s.pending && (s.map.interior || s.map.buildingRef) && (
        <div className="absolute bottom-[118px] right-2.5 flex max-w-[72%] flex-wrap justify-end gap-1.5">
          {s.map.interior ? (
            <>
              <button type="button" disabled={busy}
                onClick={() => onAct({ text: s.map.interior?.interact.actionText ?? "探索周圍", source: "button" })}
                className="rounded-full bg-[var(--accent)] px-3.5 py-2 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50">
                {s.map.interior.interact.label}
              </button>
              <button type="button" disabled={busy}
                onClick={() => onMapInterior({ op: "exit" })}
                className="rounded-full bg-[rgba(24,36,44,0.86)] px-3.5 py-2 text-sm font-medium text-[#f4efe2] disabled:opacity-50">
                走出{s.map.interior.label}
              </button>
            </>
          ) : (
            <button type="button" disabled={busy}
              onClick={() => {
                const ref = s.map.buildingRef;
                if (ref) onMapInterior({ op: "enter", poiId: ref.poiId, bx: ref.bx, by: ref.by });
              }}
              className="rounded-full bg-[var(--accent)] px-3.5 py-2 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50">
              進入{building}
            </button>
          )}
        </div>
      )}
      {/* 建築/野外快捷（冇近 NPC 先出，唔遮地圖） */}
      {!nearNpc && !s.combat && !s.dialogue && !s.pending && (
        <div className="absolute bottom-3 right-2.5 flex max-w-[58%] flex-wrap justify-end gap-1.5">
          {!s.map.interior && (s.locationId === "town" || s.locationId === "market") && (
            <>
              <button type="button" disabled={busy}
                onClick={() => { const t = adjacentTile(); onMapBuild("shop", t.x, t.y); }}
                className="flex items-center gap-1 rounded-full bg-[rgba(24,36,44,0.86)] px-3.5 py-2 text-sm font-medium text-[#f4efe2] disabled:opacity-50">
                <Store size={14} />開舖
              </button>
              <button type="button" disabled={busy}
                onClick={() => { const t = adjacentTile(); onMapBuild("exchange", t.x, t.y); }}
                className="flex items-center gap-1 rounded-full bg-[rgba(24,36,44,0.86)] px-3.5 py-2 text-sm font-medium text-[#f4efe2] disabled:opacity-50">
                <Coins size={14} />交易所
              </button>
            </>
          )}
          {s.systems.length > 0 && (
            <button type="button" onClick={onOpenSystems}
              className="rounded-full bg-[var(--accent)] px-3.5 py-2 text-sm font-semibold text-[var(--on-accent)]">
              管理生意
            </button>
          )}
          {!s.map.interior && (<>
          <button type="button" disabled={busy}
            onClick={() => { const t = adjacentTile(); onMapBuild("plant", t.x, t.y); }}
            className="flex items-center gap-1 rounded-full bg-[rgba(24,36,44,0.86)] px-3.5 py-2 text-sm font-medium text-[#f4efe2] disabled:opacity-50">
            <Sprout size={14} />種植
          </button>
          <button type="button" disabled={busy}
            onClick={() => { const t = adjacentTile(); onMapBuild("build", t.x, t.y); }}
            className="flex items-center gap-1 rounded-full bg-[rgba(24,36,44,0.86)] px-3.5 py-2 text-sm font-medium text-[#f4efe2] disabled:opacity-50">
            <Hammer size={14} />建造
          </button>
          {s.map.danger > 0.3 && (
            <button type="button" disabled={busy} onClick={() => onAct({ text: "狩獵歷練", source: "button" })}
              className="flex items-center gap-1 rounded-full bg-[rgba(178,58,46,0.92)] px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-50">
              <Leaf size={14} />狩獵
            </button>
          )}
          </>)}
        </div>
      )}

      {/* 虛擬搖桿 */}
      <div
        ref={joyRef}
        role="slider" aria-label="移動搖桿" aria-valuetext="拖動移動角色"
        className="absolute bottom-3 left-3 h-20 w-20 touch-none rounded-full border border-[rgba(244,239,226,0.35)] bg-[rgba(24,36,44,0.45)]"
        onPointerDown={(e) => joyPointer(e, "down")}
        onPointerMove={(e) => joyPointer(e, "move")}
        onPointerUp={(e) => joyPointer(e, "up")}
        onPointerCancel={(e) => joyPointer(e, "up")}
      >
        <div className="absolute left-1/2 top-1/2 h-11 w-11 rounded-full bg-[rgba(244,239,226,0.88)] shadow"
          style={{ transform: `translate(calc(-50% + ${joyKnob.x}px), calc(-50% + ${joyKnob.y}px))` }} />
      </div>

      {toast && (
        <p role="status" className="absolute bottom-[118px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[rgba(24,36,44,0.88)] px-3.5 py-1.5 text-xs font-medium text-[#f4efe2]">
          {toast}
        </p>
      )}
    </div>
  );
}
