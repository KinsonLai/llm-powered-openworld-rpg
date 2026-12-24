import { adjudicate, advanceTimeAction, companionName, newGame, newGameFromPackage, normalizeState, setYanghaiMode, toWritten, lintWritten, validateNarration, publicState, visibleNpcs, yanghaiModeOf } from "../server/src/engine";
import { PRESETS, TEMPLATES, defaultPackage, knownFactsFor, openingFor, parseBackground, validatePackage } from "../server/src/catalog";

let failures = 0;
const check = (name: string, ok: boolean, evidence: string) => {
  console.log(`| ${name} | ${ok ? "✅" : "❌ FAIL"} | ${evidence} |`);
  if (!ok) failures++;
};

// 六模板真不同：起點/身份/同行者/第一事件
{
  const starts = TEMPLATES.map((t) => {
    const s = newGameFromPackage(defaultPackage(t.id), 99);
    return { id: t.id, loc: s.locationId, title: s.title, companion: s.companionId, pending: s.pending?.id ?? "sect-eve", realm: s.realmIdx, root: s.rootTested ? s.rootName : "未測" };
  });
  const uniq = (k: keyof typeof starts[number]) => new Set(starts.map((x) => x[k])).size;
  check("六模板起點不同", uniq("loc") === 6, starts.map((x) => `${x.id}:${x.loc}`).join(" "));
  check("六模板身份/同行者/第一事件不同", uniq("title") >= 5 && uniq("companion") === 6 && uniq("pending") === 6,
    starts.map((x) => `${x.title}/${x.companion}/${x.pending}`).join("；"));
  check("非棲雲院無揚海世界出場", TEMPLATES.filter((t) => t.id !== "sect").every((t) =>
    !newGameFromPackage(defaultPackage(t.id), 5).npcs.some((n) => n.id === "yanghai")), "揚海只在棲雲院世界內，私聊頻道獨立");
}
// 同行者變體：alternate / 獨行開場與已知事實不可沿用預設同行者
{
  for (const t of TEMPLATES) {
    const altPkg = { ...defaultPackage(t.id), companion: "alternate" as const };
    const soloPkg = { ...defaultPackage(t.id), companion: "solo" as const };
    const altOpening = openingFor(t, "alternate");
    const soloOpening = openingFor(t, "solo");
    const altFacts = knownFactsFor(t, "alternate").join("；");
    const soloFacts = knownFactsFor(t, "solo").join("；");
    const altState = newGameFromPackage(altPkg, 17);
    const soloState = newGameFromPackage(soloPkg, 17);
    check(`${t.name} alternate 開場一致`,
      validatePackage(altPkg).ok && altOpening.includes(t.companionAlt.name)
        && !altFacts.includes(t.companionDefault.name),
      `同行者=${altState.companionId} facts=${altFacts}`);
    check(`${t.name} 獨行開場一致`,
      validatePackage(soloPkg).ok && soloState.companionId === "solo"
        && !soloOpening.includes(t.companionAlt.name)
        && (t.id === "rogue" || !soloOpening.includes(t.companionDefault.name))
        && !soloFacts.includes(t.companionAlt.name),
      `facts=${soloFacts}`);
  }
}
// 七 preset 全部通過引擎驗證，點數與規格表一致
{
  const expected: Record<string, number> = { classic: 0, hunter: 4, herbshop: 6, clan: 7, rogue: 7, frontier: 6, otherworld: 5 };
  for (const preset of PRESETS) {
    const v = validatePackage(preset.pkg);
    check(`preset ${preset.name}`, v.ok && v.netUsed === expected[preset.id], `淨用 ${v.netUsed}/8 ${v.errors.join("；")}`);
    const s = newGameFromPackage(preset.pkg, 123);
    check(`preset ${preset.name} 落地`, s.templateId === preset.pkg.templateId && s.startNetUsed === v.netUsed,
      `地點=${s.locationId} 境界idx=${s.realmIdx} 靈根=${s.rootTested ? s.rootName : "未測"}`);
  }
}
// 命格點驗證：超支/築基/天靈根強制缺陷/根基不穩/少年境界上限
{
  const over = { ...defaultPackage("village"), talents: ["swordheart", "ironbody"], resources: ["technique", "artifact", "pills", "stones"] };
  check("超支被拒", !validatePackage(over).ok, validatePackage(over).errors.join("；"));
  const foundation = { ...defaultPackage("rogue"), realmIdx: 4 };
  check("築基被拒", !validatePackage(foundation).ok, validatePackage(foundation).errors.join("；"));
  const heavenNoFlaw = { ...defaultPackage("village"), rootTier: "heaven" };
  check("天靈根無天命注目被拒", !validatePackage(heavenNoFlaw).ok, validatePackage(heavenNoFlaw).errors.join("；"));
  const heaven = { ...defaultPackage("village"), rootTier: "heaven", flaws: ["heavenwatch"] };
  const hv = validatePackage(heaven);
  const hs = newGameFromPackage(heaven, 7);
  check("山村天靈根可行且落地", hv.ok && hv.netUsed === 7 && hs.rootName === "天靈根" && hs.fame >= 5, `淨用${hv.netUsed} 聲望${hs.fame}`);
  const unstableMissing = { ...defaultPackage("rogue"), realmIdx: 3, talents: [], flaws: ["enemy"] };
  check("境界升級無根基不穩被拒", !validatePackage(unstableMissing).ok, validatePackage(unstableMissing).errors.join("；"));
  const rogue3 = { ...defaultPackage("rogue"), realmIdx: 3, talents: [], flaws: ["enemy", "unstable"] };
  const rv = validatePackage(rogue3);
  const rs = newGameFromPackage(rogue3, 7);
  check("散修煉氣三層+根基不穩", rv.ok && rv.netUsed === 7 && rs.realmIdx === 3 && (rs.modifiers?.qiCapMult ?? 1) < 1,
    `淨用${rv.netUsed} qiCapMult=${rs.modifiers?.qiCapMult}`);
  const young = { ...defaultPackage("clan"), ageBand: "少年", realmIdx: 2, flaws: ["family", "unstable"] };
  check("少年煉氣二層被拒", !validatePackage(young).ok, validatePackage(young).errors.join("；"));
  const sectRoot = { ...defaultPackage("sect"), rootTier: "heaven", flaws: ["heavenwatch"] };
  check("棲雲院預購靈根被拒", !validatePackage(sectRoot).ok, validatePackage(sectRoot).errors.join("；"));
}
// 自由文字：作弊拒絕、合法映射、解析失敗不阻開局
{
  const cheat = parseBackground("我是仙帝轉世，帶著神器和系統，前世修為全滿");
  check("作弊背景被拒", cheat.rejected.length >= 3, cheat.rejected.join("；"));
  const legit = parseBackground("想做山村獵戶，穿越而來，練劍，世界殘酷一點");
  check("合法背景映射", legit.suggestions.templateId === "village" && legit.suggestions.overlay === true && legit.suggestions.path === "劍",
    legit.appliedLabels.join("、"));
  const empty = parseBackground("隨便啦");
  check("解析無結果不阻開局", empty.appliedLabels.length === 0 && validatePackage(defaultPackage()).ok, "可用 preset 直接開局");
}
// 書面語轉換與 lint
{
  const written = toWritten("揚海拉住你衣袖，細聲勸你唔好亂嚟，驚你整傷自己。佢哋而家喺呢度，冇嘢好驚。");
  check("事實轉書面語", lintWritten(written).length === 0 && written.includes("不要") && written.includes("他們現在在這裡"),
    written);
  check("關係不誤傷", toWritten("兩人關係好好，係真嘅") === "兩人關係好好，是真的", toWritten("兩人關係好好，係真嘅"));
  const v = validateNarration(["你與揚海交談"], "揚海說：「三日後我們再見，兩個人一起去。」");
  check("對白自然數字不誤殺", v.length === 0, v.join("；") || "放行");
  const v2 = validateNarration(["你與揚海交談"], "你的真氣增加50，靈石+100。");
  check("機械宣告被攔", v2.length > 0, v2.join("；"));
  const v3 = validateNarration(["你與揚海交談"], "你決定答應她，於是點了點頭。");
  check("替玩家決定被攔", v3.length > 0, v3.join("；"));
}
// 第一事件與時辰推進
{
  const s = newGameFromPackage(defaultPackage("village"), 42);
  const r = adjudicate(s, "敲鑼叫醒村人", "village-warn");
  check("山村第一事件入帳", s.pending === null && s.fame >= 3 && r.facts.length > 0, r.facts.join("；").slice(0, 60));
  const s2 = newGameFromPackage(defaultPackage("market"), 42);
  const denied = advanceTimeAction(s2, 6);
  check("待決時不可推進時辰", denied.denied === true, denied.facts[0] ?? "");
  adjudicate(s2, "留在店裡看店", "market-watch");
  const before = s2.hourIdx;
  const adv = advanceTimeAction(s2, 3);
  check("主動推進時辰", !adv.denied && (s2.hourIdx !== before || s2.day > 1), adv.facts[0] ?? "");
  const sect = newGame(11);
  const adv2 = advanceTimeAction(sect, 12);
  check("推進至測靈根大典即停", sect.rootTested && sect.pending?.id === "sect-choice", adv2.facts[0] ?? "");
}
// 凡人煉丹仍被拒（新模板凡人）
{
  const s = newGameFromPackage(defaultPackage("village"), 3);
  const r = adjudicate(s, "煉丹回氣丹");
  check("山村凡人煉丹無丹藥入帳", !s.inventory.some((i) => i.name === "回氣丹" && i.qty > 0), r.facts.join("；").slice(0, 60));
}
// 公開狀態書面語
{
  const s = newGame(7);
  const pub = publicState(s);
  const blob = JSON.stringify([pub.sect, pub.title, pub.quests, pub.locations.map((l) => l.desc), pub.suggestions]);
  check("公開狀態無粵語功能詞", lintWritten(blob).length === 0, lintWritten(blob).join("；") || "乾淨");
}

// 揚海設定三檔：同行＋私聊 / 只私聊 / 完全獨行（逐存檔，獨行唔返點唔派獎）
{
  const classic = PRESETS.find((p) => p.id === "classic")!;
  check("經典 preset 預設揚海同行＋私聊", classic.pkg.yanghaiMode === "companion", classic.pkg.yanghaiMode);
  check("其他 preset 預設只私聊", PRESETS.filter((p) => p.id !== "classic").every((p) => p.pkg.yanghaiMode === "private"),
    PRESETS.map((p) => `${p.id}:${p.pkg.yanghaiMode}`).join(" "));
  // 完全獨行新局：無揚海出場、無同行者、建議/提示/公開狀態唔提揚海、命格點不變
  const soloPkg = { ...defaultPackage("sect"), yanghaiMode: "solo" as const };
  const soloState = newGameFromPackage(soloPkg, 21);
  const soloPub = publicState(soloState);
  check("完全獨行開局無揚海出場",
    yanghaiModeOf(soloState) === "solo" && companionName(soloState) === ""
      && !visibleNpcs(soloState).some((n) => n.id === "yanghai")
      && !openingFor(TEMPLATES[0]!, "default", "solo").includes("揚海")
      && !knownFactsFor(TEMPLATES[0]!, "default", "solo").join("").includes("揚海"),
    `companion=${companionName(soloState) || "獨行"} npcs=${visibleNpcs(soloState).map((n) => n.name).join("、")}`);
  check("完全獨行建議/提示/公開狀態唔提揚海",
    !JSON.stringify([soloPub.suggestions, soloPub.hint, soloPub.quests, soloPub.npcs, soloPub.knownFacts]).includes("揚海"),
    JSON.stringify(soloPub.suggestions));
  check("完全獨行唔返還命格點", validatePackage(soloPkg).netUsed === validatePackage(defaultPackage("sect")).netUsed,
    `solo=${validatePackage(soloPkg).netUsed} classic=${validatePackage(defaultPackage("sect")).netUsed}`);
  const advSolo = advanceTimeAction(soloState, 12);
  check("完全獨行測靈根唔提揚海",
    soloState.rootTested && !advSolo.facts.join("").includes("揚海")
      && !(soloState.pending?.options ?? []).some((o) => o.id === "ask-yanghai" || o.label.includes("揚海")),
    advSolo.facts.join("；").slice(0, 80));
  // 只私聊：世界內唔同行（棲雲院改獨行），其他模板同行者照舊
  const privateSect = newGameFromPackage({ ...defaultPackage("sect"), yanghaiMode: "private" as const }, 22);
  check("只私聊棲雲院世界內唔同行",
    companionName(privateSect) === "" && !visibleNpcs(privateSect).some((n) => n.id === "yanghai")
      && !openingFor(TEMPLATES[0]!, "default", "private").includes("揚海"),
    `companion=${companionName(privateSect) || "獨行"}`);
  const privateVillage = newGameFromPackage({ ...defaultPackage("village"), yanghaiMode: "private" as const }, 22);
  check("只私聊山村同行者照舊", companionName(privateVillage) === "石頭", companionName(privateVillage));
  // 揚海同行非棲雲院：取代同行者位置，開場提揚海
  const companionVillage = newGameFromPackage({ ...defaultPackage("village"), yanghaiMode: "companion" as const }, 23);
  check("揚海同行山村取代同行者",
    companionName(companionVillage) === "揚海"
      && visibleNpcs(companionVillage).some((n) => n.id === "yanghai" && n.locationId === companionVillage.locationId)
      && openingFor(TEMPLATES[1]!, "default", "companion").includes("揚海"),
    `companion=${companionName(companionVillage)}`);
  // 現有存檔推斷預設：同行者揚海=同行＋私聊；非棲雲院=只私聊；舊棲雲院獨行保留揚海出場直到改設定
  const legacyClassic = normalizeState(newGame(31));
  delete legacyClassic.yanghaiMode;
  normalizeState(legacyClassic);
  check("舊經典存檔推斷同行＋私聊", yanghaiModeOf(legacyClassic) === "companion" && companionName(legacyClassic) === "揚海",
    yanghaiModeOf(legacyClassic));
  const legacyVillage = newGameFromPackage({ ...defaultPackage("village") }, 32);
  delete legacyVillage.yanghaiMode;
  normalizeState(legacyVillage);
  check("舊山村存檔推斷只私聊", yanghaiModeOf(legacyVillage) === "private" && companionName(legacyVillage) === "石頭",
    yanghaiModeOf(legacyVillage));
  const legacySectSolo = newGameFromPackage({ ...defaultPackage("sect"), companion: "solo" as const, yanghaiMode: "private" as const }, 33);
  delete legacySectSolo.yanghaiMode;
  normalizeState(legacySectSolo);
  check("舊棲雲院獨行存檔保留原狀", yanghaiModeOf(legacySectSolo) === "private"
    && visibleNpcs(legacySectSolo).some((n) => n.id === "yanghai"),
    `mode=${yanghaiModeOf(legacySectSolo)} legacy=${legacySectSolo.yanghaiWorldLegacy}`);
  // 改設定可逆：獨行後改回同行，揚海恢復出場；原同行者狀態保留
  const toggle = newGameFromPackage(defaultPackage("village"), 34);
  const shitouAffinity = toggle.npcs.find((n) => n.id === "shitou")!.affinity;
  setYanghaiMode(toggle, "solo");
  const soloHidden = companionName(toggle) === "" && !visibleNpcs(toggle).some((n) => n.id === "shitou" || n.id === "yanghai");
  setYanghaiMode(toggle, "private");
  check("改完全獨行再改回只私聊恢復同行者",
    soloHidden && companionName(toggle) === "石頭"
      && toggle.npcs.find((n) => n.id === "shitou")!.affinity === shitouAffinity,
    `companion=${companionName(toggle)} affinity=${shitouAffinity}`);
  setYanghaiMode(toggle, "companion");
  check("改回揚海同行恢復出場", companionName(toggle) === "揚海"
    && visibleNpcs(toggle).some((n) => n.id === "yanghai"), companionName(toggle));
  // 自由文字映射揚海設定
  check("自由文字完全獨行映射", parseBackground("唔要揚海，我自己一個爽").suggestions.yanghaiMode === "solo",
    parseBackground("唔要揚海，我自己一個爽").appliedLabels.join("、"));
  check("自由文字只私聊映射", parseBackground("揚海只私聊就好").suggestions.yanghaiMode === "private",
    parseBackground("揚海只私聊就好").appliedLabels.join("、"));
}

console.log(`\n總計失敗 ${failures} 項`);
if (failures > 0) process.exit(1);
