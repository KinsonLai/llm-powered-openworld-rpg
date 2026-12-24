// 統一 kernel（全 project DRE 2026-12-24）：所有 core 共用嘅確定性
// primitive 唯一來源。之前 clamp 有四份（clamp/clampC/clampD/engine 本地）、
// FNV hash 有兩份（dialogue/persona 各自 hashStr）、RNG 有兩套散落
// systems/engine、中文數字解析有兩套（parseQty/parseCnNumber）。
// 拆走重複，算法逐字保留——golden differential（tests/dre-differential.ts）
// 證明序列同數值改前改後一致，存檔 RNG 進度唔受影響。

export const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

export const round2 = (v: number) => Math.round(v * 100) / 100;

// ── 確定性 hash ──────────────────────────────────────────────────────
export function hash32(seed: number, ...parts: (number | string)[]): number {
  let h = (seed >>> 0) || 0x9e3779b9;
  for (const p of parts) {
    const s = String(p);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i) + i * 0x9e37;
      h = Math.imul(h, 0x85ebca6b);
      h ^= h >>> 13;
    }
    h = Math.imul(h ^ 0x27d4eb2f, 0x165667b1);
    h ^= h >>> 15;
  }
  return h >>> 0;
}
export const hash01 = (seed: number, ...parts: (number | string)[]) =>
  hash32(seed, ...parts) / 4294967296;

// FNV-1a → [0,1)：字串種子揀池/性格擾動用（原 dialogue/persona hashStr）
export function fnv01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

// ── RNG（兩套算法各有用途，唔可以互換：序列即存檔/世界 canon）──────
// rngFrom：seed 串流（Monte Carlo、世界生成、訂單簿做市）
export function rngFrom(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
// stateRand：遊戲 state 內 (seed, rng counter) 索引式抽取（原 engine rand）。
// counter 由 caller 遞增入 state，呢度純函數——回朔還原 counter 即還原序列。
export function stateRand(seed: number, counter: number): number {
  let t = (seed + Math.imul(counter, 0x6d2b79f5)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ── 中文數字（唯一解析器：數量帳本 + fact guard 共用）────────────────
export const CN_DIGITS: Record<string, number> = {
  零: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
};
export function parseCnNumber(text: string): number | null {
  if (/^\d+$/.test(text)) return Number(text);
  let total = 0, current = 0, seen = false;
  for (const ch of text) {
    if (ch in CN_DIGITS) { current = CN_DIGITS[ch] ?? 0; seen = true; }
    else if (ch === "十") { total += (current === 0 && !seen ? 1 : current) * 10; current = 0; seen = true; }
    else if (ch === "百") { total += (current || 1) * 100; current = 0; seen = true; }
    else if (ch === "千") { total += (current || 1) * 1000; current = 0; seen = true; }
    else if (ch === "萬") { total = (total + current || 1) * 10000; current = 0; seen = true; }
    else return null;
  }
  return seen ? total + current : null;
}

// 數量解析：帳本只認正整數。負數/零喺意圖層已經擋走，呢度再兜底。
export function parseQty(text: string): number {
  const digit = text.match(/(\d+)\s*(?:個|件|粒|份|株|塊|枚)?/);
  if (digit?.[1]) return clamp(parseInt(digit[1], 10), 1, 999);
  const cn = text.match(/([一二兩三四五六七八九十]+)\s*(?:個|件|粒|份|株|塊|枚)/);
  if (cn?.[1]) {
    const t = cn[1];
    if (t === "十") return 10;
    const tenIdx = t.indexOf("十");
    if (tenIdx >= 0) {
      const hi = tenIdx === 0 ? 1 : (CN_DIGITS[t[tenIdx - 1] ?? ""] ?? 1);
      const lo = tenIdx === t.length - 1 ? 0 : (CN_DIGITS[t[tenIdx + 1] ?? ""] ?? 0);
      return clamp(hi * 10 + lo, 1, 999);
    }
    return CN_DIGITS[t] ?? 1;
  }
  return 1;
}
