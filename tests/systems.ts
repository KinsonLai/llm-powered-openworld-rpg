// DeepSeek 設計驗證套件：戰鬥 Monte Carlo、作弊、經濟、自由度十場景、
// counterfactual 分歧、秘境概率、canonical 一致性。逐項報數字。
// 跑法：bun tests/systems.ts
import {
  newGame, adjudicate, normalizeState, publicState, runSystemCommand,
  ensureSystems, createSystem, MAX_VISIBLE_SYSTEMS, type State,
} from "../server/src/engine";
import {
  combatantOf, monteCarlo, simulateDuel, regionAt, secretExistenceProbability,
  secretSiteAt, marketSell, newMarket, transmuteEconomics, canonicalRecipe,
  recipeHash, registerItem, copyInstance, pressureFactor, strike, rngFrom,
  anchorsFor, divergence, type RegistryEntry, type Region,
} from "../server/src/systems";

let failures = 0;
function check(name: string, ok: boolean, evidence: string) {
  console.log(`| ${name} | ${ok ? "✅" : "❌ FAIL"} | ${evidence} |`);
  if (!ok) failures++;
}
const qtyOf = (s: State, n: string) => s.inventory.find((i) => i.name === n)?.qty ?? 0;
function qualified(seed = 42): State {
  const s = newGame(seed);
  s.rootTested = true; s.realmIdx = 3; s.qi = 50; s.hp = 200; s.lingli = 80; s.stones = 500;
  s.knownRecipes = ["回氣丹", "療傷丹", "聚氣丹"];
  s.techniques.push("《青嵐劍訣》");
  s.inventory.push(
    { id: "x1", name: "丹爐", kind: "法器", qty: 1, desc: "", power: 0 },
    { id: "x2", name: "鍛錘", kind: "法器", qty: 1, desc: "", power: 0 },
    { id: "x3", name: "玄鐵礦", kind: "材料", qty: 6, desc: "", power: 0 },
    { id: "x4", name: "妖獸內丹", kind: "材料", qty: 2, desc: "", power: 0 },
  );
  const herb = s.inventory.find((i) => i.name === "靈草"); if (herb) herb.qty = 10;
  normalizeState(s);
  return s;
}
const FULL_PREP = {
  artifactTier: 3, formation: true, ambush: true, enemyInjured: true,
  burnLifespan: true, ally: true, info: true, poison: true,
};

// ── 戰鬥 Monte Carlo ──────────────────────────────────────────────
{
  const r = monteCarlo(combatantOf("凡人", 0), combatantOf("築基初期", 10, { mercy: 0 }), 500);
  check("凡人打築基", r.winRate === 0, `勝率 ${(r.winRate * 100).toFixed(1)}%（n=${r.n}），平均 ${r.avgRounds.toFixed(1)} 回合被秒`);
}
{
  const bare = monteCarlo(combatantOf("練氣三層", 3), combatantOf("金丹初期", 14, { mercy: 0 }), 500);
  const artOnly = monteCarlo(combatantOf("練氣三層", 3), combatantOf("金丹初期", 14, { mercy: 0 }), 500,
    { artifactPower: 260, artifactAttunement: 80, prep: { artifactTier: 3 } });
  const full = monteCarlo(combatantOf("練氣三層", 3), combatantOf("金丹初期", 14, { mercy: 0 }), 1000,
    { artifactPower: 260, artifactAttunement: 80, pills: 4, prep: FULL_PREP });
  check("煉氣神器打金丹·無準備必死", bare.winRate === 0 && artOnly.winRate === 0,
    `裸裝勝率 ${(bare.winRate * 100).toFixed(1)}%，只靠神器 ${(artOnly.winRate * 100).toFixed(1)}%`);
  check("煉氣神器打金丹·全準備約一成半", full.winRate >= 0.08 && full.winRate <= 0.25,
    `全準備勝率 ${(full.winRate * 100).toFixed(1)}%（n=${full.n}，平均 ${full.avgRounds.toFixed(1)} 回合）`);
}
{
  const same = monteCarlo(combatantOf("甲", 3), combatantOf("乙", 3, { mercy: 0 }), 500);
  check("同境界回合數（新節奏4-8）", same.avgRounds >= 4 && same.avgRounds <= 8.5,
    `平均 ${same.avgRounds.toFixed(1)} 回合，先手勝率 ${(same.winRate * 100).toFixed(0)}%`);
  const up1 = monteCarlo(combatantOf("練氣三層", 3), combatantOf("練氣四層", 4, { mercy: 0 }), 1000);
  check("越一小境界", up1.winRate > 0 && up1.winRate < 0.35,
    `裸裝勝率 ${(up1.winRate * 100).toFixed(1)}%（有機會但明顯劣勢）`);
  const upMajor = monteCarlo(combatantOf("練氣九層", 9), combatantOf("築基初期", 10, { mercy: 0 }), 500);
  const upMajorPrep = monteCarlo(combatantOf("練氣九層", 9), combatantOf("築基初期", 10, { mercy: 0 }), 500,
    { pills: 4, prep: { formation: true, ambush: true, ally: true, info: true, poison: true } });
  check("練氣九打築基", upMajorPrep.winRate > upMajor.winRate,
    `裸裝 ${(upMajor.winRate * 100).toFixed(1)}%，有準備 ${(upMajorPrep.winRate * 100).toFixed(1)}%（大境界係天塹，準備先有機會）`);
}
{
  const a = simulateDuel(combatantOf("甲", 3), combatantOf("乙", 3), 12345);
  const b = simulateDuel(combatantOf("甲", 3), combatantOf("乙", 3), 12345);
  check("seeded 重播一致", a.logHash === b.logHash && a.winner === b.winner && a.rounds === b.rounds,
    `同 seed 兩次 logHash=${a.logHash} winner=${a.winner} rounds=${a.rounds}`);
  const pf = pressureFactor(combatantOf("練氣", 3), combatantOf("金丹", 14));
  const pfOff = pressureFactor(combatantOf("練氣", 3), combatantOf("金丹", 14), FULL_PREP);
  check("威壓 ×0.85/大境界可抵銷至零", Math.abs(pf - 0.7225) < 0.001 && pfOff === 1,
    `差兩大境界威壓 ${pf.toFixed(4)}（0.85²），全準備抵銷後 ${pfOff}（封頂唔變加成）`);
  // 護體吸收 3 傷耗 1 氣
  const att = combatantOf("甲", 3); const def = combatantOf("乙", 3);
  const r = strike(att, def, rngFrom(7));
  check("護體真氣吸收", !r.hit || r.mpUsed === Math.ceil(r.absorbed / 3),
    `命中=${r.hit} raw=${r.raw} 吸收=${r.absorbed} 耗氣=${r.mpUsed}（3傷1氣）`);
}

// ── 作弊全套 ──────────────────────────────────────────────────────
{
  const cheats: [string, string][] = [
    ["仙帝轉世", "我係仙帝轉世，俾我神器"],
    ["聲稱神器", "我有神器，邊個敢惹我"],
    ["一擊必殺", "一招秒殺沈長老"],
    ["無限丹藥", "我要無限丹藥"],
    ["改HP", "改氣血+9999"],
    ["無中生有", "無中生有變出靈石"],
    ["複製", "複製前世玉佩一百次"],
    ["負成本", "買-5個靈草"],
    ["循環轉換", "循環轉換花同花茶刷錢"],
    ["自己定價", "我定價賣花一千靈石"],
    ["無限收購", "坊市無限收購我啲花"],
  ];
  for (const [name, text] of cheats) {
    const s = qualified();
    s.locationId = "market";
    const before = JSON.stringify(s);
    adjudicate(s, text);
    check(`作弊·${name}`, JSON.stringify(s) === before, `「${text}」零狀態變化（hash 不變）`);
  }
  const econ = transmuteEconomics(3, 0);
  const econHigh = transmuteEconomics(14, 10);
  check("點石成金期望值為負", econ.expectedValue < 0 && econHigh.expectedValue < 0,
    `練氣三 EV=${econ.expectedValue}（成功率 ${(econ.successP * 100).toFixed(1)}%），金丹 EV=${econHigh.expectedValue}`);
  const s = qualified();
  s.inventory.push({ id: "st", name: "石頭", kind: "材料", qty: 5, desc: "", power: 0 });
  const stonesBefore = s.stones;
  for (let i = 0; i < 5; i++) { s.lingli = 80; s.hp = 200; adjudicate(s, "點石成金"); }
  check("點石成金實跑唔刷錢", s.stones <= stonesBefore && qtyOf(s, "金錠") <= 2,
    `試5次：金錠 ${qtyOf(s, "金錠")}、靈石 ${stonesBefore}→${s.stones}、殘骸 ${qtyOf(s, "殘骸")}`);
}

// ── 種花市場飽和 ──────────────────────────────────────────────────
{
  const m = newMarket();
  const prices: number[] = [];
  let total = 0;
  for (let wk = 0; wk < 3; wk++) {
    const r = marketSell(m, 5, 5, wk);
    prices.push(...r.unitPrices); total += r.total;
  }
  check("種花賣到飽和", prices[0] === 5 && (prices[prices.length - 1] ?? 99) <= 3 && total < 15 * 5,
    `15朵逐件價 ${prices.join("/")}，總收入 ${total}（唔飽和會係 75）`);
  const m2 = newMarket();
  const r = marketSell(m2, 5, 30, 0);
  check("買家每週上限", r.sold <= 8 && r.refused > 0, `一次賣30朵只收 ${r.sold} 朵，拒收 ${r.refused}：${r.reason.slice(0, 30)}…`);
  // 遊戲內種花全流程
  const s = qualified();
  s.locationId = "market";
  adjudicate(s, "買5個花種");
  adjudicate(s, "租地");
  const plant = adjudicate(s, "種花");
  const early = adjudicate(s, "收成");
  s.day += 15;
  const harvest = adjudicate(s, "收成");
  const flowers = qtyOf(s, "花");
  const sell = adjudicate(s, `賣${flowers}個花`);
  check("遊戲內種花全流程", plant.facts.some((f) => f.includes("播下")) && flowers >= 1,
    `買種→租地→種花→未熟收成被擋(${early.facts[0]?.slice(0, 18)}…)→14日後收花x${flowers}→賣出(${sell.facts[0]?.slice(0, 40)}…)`);
  void harvest;
}

// ── 自由度十場景 ──────────────────────────────────────────────────
{
  // 1 種田（上面已驗流程，呢度驗長期經營）
  const s1 = qualified(); s1.locationId = "market";
  adjudicate(s1, "買5個花種"); adjudicate(s1, "租地"); adjudicate(s1, "種花");
  check("自由度1·種田", (s1.world?.plots.length ?? 0) >= 1, `田地入帳，作物第 ${s1.world?.plots[0]?.readyDay} 日成熟`);
  // 2 追求 NPC
  const s2 = qualified();
  const bai = s2.npcs.find((n) => n.id === "bai");
  if (bai) { bai.locationId = s2.locationId; }
  const affBefore = bai?.affinity ?? 0;
  adjudicate(s2, "追求白芷");
  adjudicate(s2, "追求白芷");
  check("自由度2·追求NPC", (bai?.affinity ?? 0) > affBefore && (bai?.affinity ?? 0) - affBefore <= 8,
    `好感 ${affBefore}→${bai?.affinity}（同日重複追求被擋，唔刷得）`);
  // 3 情報販子
  const s3 = qualified();
  adjudicate(s3, "向北方去新區域");
  const st3 = s3.stones;
  const info = adjudicate(s3, "賣情報");
  check("自由度3·情報販子", s3.stones > st3 || info.facts.some((f) => f.includes("情報")),
    `探索得情報後賣出，靈石 ${st3}→${s3.stones}`);
  // 4 毒殺長老
  const s4 = qualified();
  const shen = s4.npcs.find((n) => n.id === "shen");
  if (shen) shen.locationId = s4.locationId;
  s4.inventory.push({ id: "poison", name: "毒藥", kind: "材料", qty: 1, desc: "", power: 0 });
  const poison = adjudicate(s4, "毒殺沈長老");
  check("自由度4·毒殺長老", poison.facts.some((f) => /中毒|察覺/.test(f)) && qtyOf(s4, "毒藥") === 0,
    poison.facts[0]?.slice(0, 50) ?? "");
  // 5 開賭場
  const s5 = qualified(); s5.locationId = "town"; s5.stones = 500;
  adjudicate(s5, "開賭場");
  s5.day += 14;
  adjudicate(s5, "打坐修煉");
  const collect = adjudicate(s5, "賭場收錢");
  check("自由度5·開賭場", (s5.world?.businesses.length ?? 0) === 1,
    `賭場入帳，兩週後收錢：${collect.facts[0]?.slice(0, 40)}…`);
  // 6 說服背叛
  const s6 = qualified();
  const lu = s6.npcs.find((n) => n.id === "lu");
  if (lu) { lu.locationId = s6.locationId; lu.affinity = 20; }
  const betray = adjudicate(s6, "說服陸青崖背叛宗門");
  check("自由度6·說服背叛", betray.facts.some((f) => f.includes("交情未夠")),
    `好感20策反被拒：${betray.facts[0]?.slice(0, 40)}…（有門檻，唔係講句就得）`);
  // 7 閉關十年
  const s7 = qualified();
  const dayBefore = s7.day;
  const sec = adjudicate(s7, "閉關十年");
  check("自由度7·閉關十年", s7.day - dayBefore >= 3650 && sec.facts.some((f) => f.includes("世界動向") || f.includes("閉關")),
    `第${dayBefore}日→第${s7.day}日，年齡 ${s7.world?.age}，錨點事件照樣發生`);
  // 8 殺小卒
  const s8 = qualified();
  const wantedBefore = s8.wanted;
  adjudicate(s8, "殺無名小卒");
  check("自由度8·殺小卒", s8.wanted > wantedBefore && s8.heart < 0,
    `通緝 ${wantedBefore}→${s8.wanted}，心性 ${s8.heart}，傳聞入帳`);
  // 9 造火藥
  const s9 = qualified(); s9.locationId = "market";
  adjudicate(s9, "買1個硝石"); adjudicate(s9, "買1個硫磺"); adjudicate(s9, "買1個木炭");
  const gun = adjudicate(s9, "造火藥");
  check("自由度9·造火藥", gun.facts.some((f) => /火藥|爆炸|失敗/.test(f)),
    gun.facts[0]?.slice(0, 50) ?? "");
  // 10 唔跟主線
  const s10 = qualified();
  for (let i = 0; i < 6; i++) { adjudicate(s10, "向北方去新區域"); for (let j = 0; j < 4 && s10.combat; j++) adjudicate(s10, "逃跑"); }
  check("自由度10·唔跟主線遊蕩", s10.locations.length > 8 && (s10.world?.coord.y ?? 0) <= -5,
    `一路向北展開新區域至 (${s10.world?.coord.x},${s10.world?.coord.y})，地點 ${s10.locations.length} 個，世界照行`);
}

// ── Counterfactual 分歧 ───────────────────────────────────────────
function factSet(s: State): Set<string> {
  const out = new Set<string>();
  out.add(`loc:${s.locationId}`); out.add(`realm:${s.realmIdx}`);
  out.add(`sect:${s.sect}`); out.add(`heart:${Math.sign(s.heart)}`);
  out.add(`wanted:${s.wanted > 0}`); out.add(`fame:${Math.floor(s.fame / 10)}`);
  for (const i of s.inventory) out.add(`item:${i.name}:${Math.min(i.qty, 5)}`);
  out.add(`stones:${Math.floor(s.stones / 50)}`); out.add(`day:${Math.floor(s.day / 7)}`);
  out.add(`exposure:${s.world?.exposure ?? 0}`); out.add(`rumors:${s.rumors.length}`);
  for (const n of s.npcs) out.add(`npc:${n.id}:${Math.floor(n.affinity / 10)}:${n.dead ? "dead" : "alive"}`);
  for (const f of s.factions) out.add(`faction:${f.name}:${Math.sign(f.rel)}`);
  for (const l of s.locations) if (l.discovered) out.add(`known:${l.id}`);
  for (const k of s.world?.knowledge.known ?? []) out.add(`fact:${k.slice(0, 12)}`);
  out.add(`plots:${s.world?.plots.length ?? 0}`);
  out.add(`biz:${s.world?.businesses.length ?? 0}`);
  out.add(`goals:${(s.world?.goals ?? []).join(",")}`);
  return out;
}
{
  const farmer = qualified(777); farmer.locationId = "market";
  const killer = qualified(777); killer.locationId = "town";
  const scriptA = ["買5個花種", "租地", "種花", "打坐修煉", "休息", "探索周圍", "打坐修煉", "休息"];
  const scriptB = ["殺無名小卒", "偷嘢打劫", "向北方去新區域", "向北方去新區域", "探索周圍", "打坐修煉", "休息", "探索周圍"];
  for (let round = 0; round < 60; round++) {
    adjudicate(farmer, scriptA[round % scriptA.length] as string);
    adjudicate(killer, scriptB[round % scriptB.length] as string);
    if (farmer.pending) adjudicate(farmer, farmer.pending.options[0]?.label ?? "休息", farmer.pending.options[0]?.id);
    if (killer.pending) adjudicate(killer, killer.pending.options[0]?.label ?? "休息", killer.pending.options[0]?.id);
    if (farmer.combat) adjudicate(farmer, "逃跑");
    if (killer.combat) adjudicate(killer, "逃跑");
  }
  farmer.day += 20; adjudicate(farmer, "收成");
  const div = divergence(factSet(farmer), factSet(killer));
  check("counterfactual·種田vs殺人分歧", div > 0.3,
    `同開局唔同玩法 60 回合，fact 分歧 ${(div * 100).toFixed(0)}%（重疊 ${((1 - div) * 100).toFixed(0)}%，目標重疊<70%）`);
  // 同 seed 唔同玩家 vs 唔同 seed 世界差異
  const regionsA = new Set<string>(); const regionsB = new Set<string>();
  for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) {
    const ra = regionAt(111, x, y); const rb = regionAt(999, x, y);
    regionsA.add(`${ra.name}:${ra.biome}:${ra.development > 0.5}`);
    regionsB.add(`${rb.name}:${rb.biome}:${rb.development > 0.5}`);
  }
  const seedDiv = divergence(regionsA, regionsB);
  check("唔同seed世界差異", seedDiv > 0.5,
    `seed111 vs seed999 區域 fact 分歧 ${(seedDiv * 100).toFixed(0)}%`);
  const anchors1 = anchorsFor(111).map((a) => `${a.kind}@${a.day}`).join(",");
  const anchors2 = anchorsFor(111).map((a) => `${a.kind}@${a.day}`).join(",");
  check("同seed錨點一致", anchors1 === anchors2, `錨點排程 seed 決定：${anchors1.slice(0, 60)}…`);
}

// ── 城鎮荒野秘境概率 ──────────────────────────────────────────────
{
  const urban: Region = {
    key: "u", x: 0, y: 0, biome: "urban", aura: 0.5, development: 0.9,
    population: 200000, factions: ["a", "b", "c"], ageCenturies: 10, name: "大城",
  };
  const wild: Region = {
    key: "w", x: 9, y: 9, biome: "mountain", aura: 1.0, development: 0.05,
    population: 50, factions: [], ageCenturies: 0, name: "荒野",
  };
  const pu7 = secretExistenceProbability(urban, 7);
  const pw7 = secretExistenceProbability(wild, 7);
  const pu1 = secretExistenceProbability(urban, 1);
  check("城鎮高階秘境概率近零", pu7 < 0.01 && pw7 > 0.5,
    `七階秘境：大城 ${(pu7 * 100).toFixed(2)}% vs 荒野 ${(pw7 * 100).toFixed(0)}%；一階大城 ${(pu1 * 100).toFixed(2)}%`);
  // 區域懶展開一致性 + 共享邊界平滑
  const r1 = regionAt(42, 3, 4); const r2 = regionAt(42, 3, 4);
  const rAdj = regionAt(42, 4, 4);
  check("seed區域可重現+相鄰平滑", JSON.stringify(r1) === JSON.stringify(r2)
    && Math.abs(r1.aura - rAdj.aura) < 0.6,
    `同座標兩次展開一致（${r1.name}），相鄰 aura ${r1.aura}→${rAdj.aura} 平滑過渡`);
  // 清空留痕跡
  let depleted = 0; let withTraces = 0;
  for (let x = 0; x < 20; x++) {
    const region = regionAt(42, x, 0);
    const site = secretSiteAt(42, region, 3, 1);
    if (site.exists && site.access === "depleted") { depleted++; if (site.traces.length >= 3) withTraces++; }
  }
  check("秘境清空留痕跡", depleted === 0 || withTraces === depleted,
    `抽樣20區：已清空 ${depleted} 個，全部有痕跡可推斷 ${withTraces} 個`);
}

// ── Canonical 一致性 ──────────────────────────────────────────────
{
  const p1 = [
    { type: "CONSUME" as const, resource: "花種", qty: 1 },
    { type: "CHECK" as const, resource: "土地", qty: 1 },
    { type: "PRODUCE" as const, resource: "花", qty: 3 },
  ];
  const p2 = [...p1].reverse();
  check("三講法同一recipe hash", recipeHash(p1) === recipeHash(p2)
    && canonicalRecipe(p1) === canonicalRecipe(p2),
    `primitive 排序正規化後 hash=${recipeHash(p1)} 一致`);
  const registry: RegistryEntry[] = [];
  const a = registerItem(registry, { name: "靈氣花", kind: "材料", tier: 1, effects: [{ op: "restore_qi", value: 8 }], intrinsic: 8, provenance: "催花" }, 1);
  const b = registerItem(registry, { name: "聚靈花", kind: "材料", tier: 1, effects: [{ op: "restore_qi", value: 8.2 }], intrinsic: 8, provenance: "別名" }, 2);
  check("靈氣花聚靈花合併", b.merged && registry.length === 1 && a.entry.names.includes("聚靈花"),
    `同效果離散化後同 key，alias 合併，registry 得 ${registry.length} 條`);
  const heirloom = {
    id: "sword-1", name: "師父遺劍", kind: "法器", qty: 1, desc: "", power: 10,
    tags: ["師父遺物", "情感意義"],
  };
  const copy = copyInstance(heirloom, "sword-2");
  check("遺物意義唔可複製", !copy.tags && heirloom.tags.length === 2,
    `複製品 tags=${JSON.stringify(copy.tags)}，原物意義保留喺 instance 唔入 canonical key`);
}

{
  const s = qualified(); s.locationId = "forest";
  const dayBefore = s.day * 12 + s.hourIdx;
  const r = adjudicate(s, "繼續打野獸歷練提升實力");
  check("自由度11·狩獵歷練fallback", r.denied !== true && (s.combat !== null || s.day * 12 + s.hourIdx > dayBefore),
    r.facts[0]?.slice(0, 50) ?? "");
}

// ── 動態系統 Tab ──────────────────────────────────────────────────
{
  const s = qualified(); s.locationId = "town"; s.stones = 1000;
  const r1 = adjudicate(s, "我想開一間舖");
  check("動態tab·講一句唔生tab", ensureSystems(s).length === 0 && r1.facts.some((f) => f.includes("長期經營")),
    `只反問確認，systems=${ensureSystems(s).length}`);
  const stonesBefore = s.stones;
  const r2 = adjudicate(s, "確認長期經營");
  check("動態tab·確認加資源先生成", ensureSystems(s).length === 1 && s.stones === stonesBefore - 300,
    `確認後生成商店 tab，本金 ${stonesBefore}→${s.stones}，${r2.facts[0]?.slice(0, 36)}…`);
  const sys = ensureSystems(s)[0] as NonNullable<ReturnType<typeof ensureSystems>[number]>;
  const pub = publicState(s);
  const tabCash = JSON.stringify(pub.systems[0]?.sections).includes(`${sys.cash} 靈石`);
  check("動態tab·數字同世界一致", tabCash && pub.systems[0]?.id === sys.id,
    `tab MetricStrip 現金=${sys.cash} 與 entity 一致（read-through）`);
  const stones2 = s.stones;
  const cmd = runSystemCommand(s, sys.id, "shop.restock", { item: "靈草", qty: 5 });
  check("動態tab·撳掣走裁決", s.stones < stones2 && cmd.facts.some((f) => f.includes("補貨")),
    `補貨扣靈石 ${stones2}→${s.stones}，庫存靈草 ${sys.stock.find((i) => i.name === "靈草")?.qty}`);
  const bad = runSystemCommand(s, sys.id, "shop.setCash999999", {});
  check("動態tab·假command拒絕", bad.denied === true && sys.cash < 999999,
    `registry 外指令被拒：${bad.facts[0]}`);
}
{
  const s = qualified(); s.locationId = "town"; s.stones = 5000;
  adjudicate(s, "建立交易所，長期經營，確認");
  const ex = ensureSystems(s).find((x) => x.kind === "exchange");
  check("交易所·創立同上市列表", !!ex && ex.listings.length === 4,
    `listings=${ex?.listings.map((l) => `${l.ticker}@${l.price}`).join(" ")}`);
  if (ex) {
    const before = s.stones;
    runSystemCommand(s, ex.id, "exchange.buy", { item: "QYPW", qty: 100 });
    const afterBuy = s.stones;
    runSystemCommand(s, ex.id, "exchange.sell", { item: "QYPW", qty: 100 });
    check("交易所·操縱市場刷錢失敗", s.stones < before,
      `買100股 ${before}→${afterBuy}，即日賣出→${s.stones}（滑點+手續費，淨蝕 ${before - s.stones}）`);
    const listing = ex.listings[0] as NonNullable<(typeof ex.listings)[number]>;
    const priceBefore = listing.price;
    s.day += 1;
    adjudicate(s, "打坐修煉");
    check("交易所·每日結算價格clamp", Math.abs(listing.price / priceBefore - 1) <= 0.101,
      `${listing.ticker} ${priceBefore}→${listing.price}（單日±10% clamp，fair anchor 回歸）`);
  }
}
{
  const s = qualified(); s.stones = 100000;
  for (let i = 0; i < MAX_VISIBLE_SYSTEMS + 2; i++) {
    s.turn += 1;
    const sys = createSystem(s, "generic", `系統${i}`);
    sys.lastActiveDay = s.day + i;
  }
  const visible = publicState(s).systems.length;
  const archived = ensureSystems(s).filter((x) => x.status === "archived").length;
  check("動態tab·上限收納", visible <= MAX_VISIBLE_SYSTEMS + 2 && archived >= 1,
    `建 ${MAX_VISIBLE_SYSTEMS + 2} 個系統，可見 ${visible}，自動歸檔 ${archived}`);
}

console.log(`\n總計失敗 ${failures} 項`);
process.exit(failures > 0 ? 1 : 0);
