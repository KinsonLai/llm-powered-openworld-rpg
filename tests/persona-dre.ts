// Persona DRE oracle（2026-12-24）：人物個性重建驗收。
// Rubric：speech act 合理、唔降智、唔洩露、唔 exact 數、唔重複、
// agenda 推進、face 差異、values 衝突裁決。主人投訴情境逐項重放。
// 跑法：bun tests/persona-dre.ts
import {
  cardFor, composePersonaLine, decidePersona, faceFor, greetingFor,
  personaConstraint, validatePersonaLine,
} from "../server/src/persona";
import { newGame, adjudicate, normalizeState, socialOf, type State } from "../server/src/engine";

let failures = 0; let total = 0;
function check(name: string, ok: boolean, evidence: string) {
  total++;
  console.log(`| ${name} | ${ok ? "✅" : "❌ FAIL"} | ${evidence} |`);
  if (!ok) failures++;
}

const NPCS = {
  lu: { id: "lu", name: "陸青崖", role: "青嵐宗使者", realm: "築基初期", agenda: "嚟青石鎮接引新弟子，暗中觀察邊個值得栽培", known: "" },
  shen: { id: "shen", name: "沈長老", role: "棲雲院院主", realm: "築基後期", agenda: "主持測靈根，為青嵐宗物色苗子", known: "" },
  su: { id: "su", name: "蘇三娘", role: "坊市老闆娘", realm: "練氣七層", agenda: "做生意，順便收集消息", known: "" },
  bai: { id: "bai", name: "白芷", role: "藥谷醫修", realm: "練氣九層", agenda: "採藥煉丹，缺靈草", known: "" },
  hei: { id: "hei", name: "黑市客", role: "來歷不明嘅散修", realm: "練氣八層", agenda: "兜售功法殘頁", known: "" },
};
const stranger = { affinity: 10, trust: 5, hostility: 0, realmGap: 8 };
const close = { affinity: 85, trust: 80, hostility: 0, realmGap: 8 };

function line(npc: typeof NPCS.lu, rel: typeof stranger, kind: string, topic: string, outcome: string, seed = "t1") {
  const card = cardFor(npc);
  const face = faceFor(card, rel);
  const d = decidePersona(card, face, kind, topic, outcome);
  const text = composePersonaLine(card, face, d, { kind, topicId: topic, outcome, seed });
  return { card, face, d, text };
}

// ── 陸青崖五情境（clean review oracle）──
{
  const r = line(NPCS.lu, stranger, "smalltalk", "recent", "partial");
  check("陸·寒暄唔升級唔勸降", r.face === "superior" && !/受死|策反|冷笑/.test(r.text), `「${r.text}」face=${r.face}`);
}
{
  const r = line(NPCS.lu, stranger, "probe", "faction", "reject");
  check("陸·套敏感情報反問封頂", r.d.act === "probe_back" && !/接引|栽培|玉佩/.test(r.text), `「${r.text}」act=${r.d.act}`);
}
{
  const r = line(NPCS.lu, stranger, "persuade", "loan", "reject");
  check("陸·借靈石交易框架拒絕", /萍水相逢|周轉/.test(r.text) && r.d.agendaMove === "redirect", `「${r.text}」move=${r.d.agendaMove}`);
}
{
  const r = line(NPCS.lu, stranger, "persuade", "betray", "reject");
  check("陸·策反警覺俾台階唔開戰", /策反|休要再提/.test(r.text) && !/受死|劍下/.test(r.text) && r.d.agendaMove === "close", `「${r.text}」`);
}
{
  const r = line(NPCS.lu, stranger, "confess", "personal", "reject");
  check("陸·示好唔翻臉用界線/交易框架", r.d.act === "confess_guard" && !/受死|滾/.test(r.text), `「${r.text}」`);
}
{
  const r = line(NPCS.lu, stranger, "threaten", "sect", "offend");
  check("陸·被凡人威脅先警告", r.d.act === "warn" && /退下|一時糊塗/.test(r.text), `「${r.text}」`);
}

// ── Face 差異：同一人對陌生人 vs 親近者唔同面孔 ──
{
  const a = line(NPCS.lu, stranger, "smalltalk", "recent", "partial");
  const b = line(NPCS.lu, close, "smalltalk", "recent", "success");
  check("Face·陌生居高 vs 親近放鬆", a.face === "superior" && b.face === "close" && a.text !== b.text,
    `陌生「${a.text}」親近「${b.text}」`);
  const g1 = greetingFor(cardFor(NPCS.lu), "superior", { firstMeet: true, againToday: false });
  const g2 = greetingFor(cardFor(NPCS.lu), "superior", { firstMeet: false, againToday: false });
  check("Face·身份只報一次", g1.includes("青嵐宗使者") && !g2.includes("青嵐宗使者"), `初「${g1}」後「${g2}」`);
}

// ── Values 衝突 / agenda 推進：唔同 lifeRole 拒絕方式唔同 ──
{
  const su = line(NPCS.su, stranger, "bargain", "deal", "reject");
  check("商人·拒絕反價推進生意", su.d.agendaMove === "counter" && /誠意|價/.test(su.text), `「${su.text}」`);
  const bai = line(NPCS.bai, stranger, "persuade", "recipe", "reject");
  check("醫修·拒絕丹方轉靈草需求", bai.d.agendaMove === "redirect" && /靈草|誠意/.test(bai.text), `「${bai.text}」`);
  const hei = line(NPCS.hei, stranger, "probe", "page", "reject");
  check("散修·底牌不露", !/上古|傳承/.test(hei.text), `「${hei.text}」`);
  const shen = line(NPCS.shen, stranger, "persuade", "sect", "reject");
  check("長老·惜才不破例", /靈根|心性|本事/.test(shen.text), `「${shen.text}」`);
  const luCard = cardFor(NPCS.lu);
  check("Values·排序同衝突規則存在", luCard.values[0] === "宗門利益" && luCard.conflictRule.length > 10,
    luCard.values.join("＞"));
  check("Agenda·暗中子句唔入公開目標", !/暗中|栽培/.test(luCard.publicAgenda), luCard.publicAgenda);
}

// ── 全情境 rubric 掃描：5 NPC × 6 意圖 × 3 結果 ──
{
  let n = 0, exact = 0, escalate = 0, leak = 0, invalid = 0, agendaMoves = 0;
  const kinds: [string, string][] = [
    ["smalltalk", "recent"], ["probe", "faction"], ["persuade", "loan"],
    ["confess", "personal"], ["bargain", "deal"], ["persuade", "betray"],
  ];
  for (const npc of Object.values(NPCS)) {
    for (const [kind, topic] of kinds) {
      for (const outcome of ["success", "partial", "reject"]) {
        const r = line(npc, stranger, kind, topic, outcome, `${npc.id}:${kind}:${outcome}`);
        n++;
        if (/\d/.test(r.text)) exact++;
        if (outcome === "reject" && /受死|劍下無情/.test(r.text)) escalate++;
        if (/暗中|特殊玉佩|值得栽培|眼線/.test(r.text)) leak++;
        if (validatePersonaLine(r.card, r.face, r.d, r.text).length) invalid++;
        if (r.d.agendaMove !== "none") agendaMoves++;
      }
    }
  }
  check(`Rubric掃描 ${n} 情境`, exact === 0 && escalate === 0 && leak === 0 && invalid === 0,
    `exact=${exact} 拒絕升級=${escalate} 洩露=${leak} validator違規=${invalid}`);
  check("Agenda·多數情境有推進/收線", agendaMoves >= n * 0.5, `${agendaMoves}/${n} 有 agendaMove`);
}

// ── Validator 捉壞句（舊 bug 重放）──
{
  const card = cardFor(NPCS.lu);
  const d = decidePersona(card, "superior", "smalltalk", "recent", "reject");
  check("Validator·捉代收幻覺", validatePersonaLine(card, "superior", d, "你身上少了十三塊靈石，是他們替你收著的，問過才知。").length > 0, "代收句被擋");
  check("Validator·捉拒絕升級", validatePersonaLine(card, "superior", d, "狂妄小輩，受死！").length > 0, "示好翻臉句被擋");
  check("Validator·捉權力倒置", validatePersonaLine(card, "superior", d, "求求你，行行好饒了我吧。").length > 0, "使者求饒句被擋");
  check("Validator·放行正常句", validatePersonaLine(card, "superior", d, "我奉命在身，不便久談。有正事便簡短些說。").length === 0, "正常句放行");
}

// ── LLM constraint block：俾 values/face/voice，唔俾 scalar 標籤 ──
{
  const c = personaConstraint(cardFor(NPCS.lu), "superior");
  check("Constraint·含values/face/voice無標籤scalar",
    /宗門利益/.test(c) && /居高/.test(c) && /本座/.test(c) && !/自尊心重|忠誠固執|\d/.test(c), c.slice(0, 60) + "…");
}

// ── 引擎整合：投訴情境重放（寒暄→示好→套話，唔降智唔翻臉）──
{
  const s: State = newGame(201);
  s.rootTested = true; s.realmIdx = 0; s.locationId = "town"; normalizeState(s);
  const lu = s.npcs.find((x) => x.id === "lu")!;
  const talk = (kind: string, topicId: string) => adjudicate(s, `交談${kind}`, undefined, {
    source: "button",
    dialogue: { kind: kind as never, topicId, risk: kind === "smalltalk" || kind === "confess" ? 0 : 1, offer: "none", targetNpcId: "lu" },
  });
  const r1 = talk("smalltalk", "recent");
  const r2 = talk("confess", "personal");
  const r3 = talk("probe", "faction");
  check("引擎重放·寒暄示好套話唔翻臉唔開戰",
    !s.combat && [r1, r2, r3].every((r) => r.dialogueLine?.outcome !== "enrage"),
    `寒暄「${r1.dialogueLine?.text}」示好「${r2.dialogueLine?.text}」套話「${r3.dialogueLine?.text}」`);
  check("引擎重放·agenda推進入帳",
    [r1, r2, r3].some((r) => r.facts.join("").includes("沒有被你的話牽著走")),
    `facts含agenda推進=${[r1, r2, r3].map((r) => r.facts.join("").includes("牽著走")).join(",")}`);
  check("引擎重放·特質短語由values推導", socialOf(s, lu) !== undefined && cardFor(lu).traitPhrase.includes("宗門"),
    cardFor(lu).traitPhrase);
}

console.log(failures === 0 ? `\nPersona DRE oracle 全過（${total} 項）` : `\n${failures}/${total} 項失敗`);
if (failures) process.exit(1);
