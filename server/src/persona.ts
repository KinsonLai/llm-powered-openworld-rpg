// 人物個性重建層（2026-12-24 DRE）：個性 = decision policy + faces +
// voice + values 衝突裁決 + agenda，唔係形容詞標籤 + scalar。
// 引擎裁決（dialogue.ts 數值記帳）定結果，呢層定「呢個人會點講、
// 點推進自己目標」：speech act、關係定位 face、披露上限、agenda move
// 全部由 policy if-then 決定，措辭喺 voice 約束下組合生成。
// 設計來源：~/workspace/xiu-xian-rpg-combat/PERSONALITY-DRE.md

import { fnv01 } from "./kernel";
export type LifeRole =
  | "envoy" | "elder" | "merchant" | "medic" | "rogue"
  | "companion" | "villager" | "soldier" | "clan" | "cultivator";

export type Face = "superior" | "stranger" | "acquaintance" | "close" | "hostile";
export type AgendaMove = "advance" | "counter" | "redirect" | "close" | "none";
export type SpeechAct =
  | "greet" | "answer" | "refuse" | "refuse_warn" | "counter_offer"
  | "probe_back" | "concede" | "warn" | "threaten" | "dismiss" | "confess_guard";

export interface Voice {
  selfRef: string;               // 自稱：本座/老夫/我/妾身…
  register: "formal" | "plain" | "warm" | "market" | "rough";
  tics: string[];                // 口頭禪/開場習慣
  maxLen: number;                // 單句長度上限（voice 約束）
}

export interface CharacterCard {
  id: string; name: string; role: string; realm: string;
  lifeRole: LifeRole;
  values: string[];              // 排序，index 0 最優先
  conflictRule: string;          // values 衝突點裁決
  drive: string;                 // 長期欲望
  publicAgenda: string;          // 可公開講嘅短期目標（已過濾暗中子句）
  bottomLines: string[];
  voice: Voice;
  traitPhrase: string;           // UI 顯示用：由 values 推導，唔係 scalar 標籤
}

export interface PersonaNpcLike {
  id: string; name: string; role: string; realm: string;
  agenda: string; known: string;
}

const ROLE_RULES: [RegExp, LifeRole][] = [
  [/使者/, "envoy"],
  [/長老|院主|族長|什長/, "elder"],
  [/老闆|掌櫃|商|黑市|夥計/, "merchant"],
  [/醫|藥/, "medic"],
  [/散修|來歷不明/, "rogue"],
  [/青梅竹馬|同行|同村.*少年|少年|少女/, "companion"],
  [/軍|兵|哨|護衛|鏢/, "soldier"],
  [/族/, "clan"],
  [/師姐|師兄|弟子/, "cultivator"],
];

const ROLE_CARDS: Record<LifeRole, Omit<CharacterCard, "id" | "name" | "role" | "realm" | "lifeRole" | "publicAgenda">> = {
  envoy: {
    values: ["宗門利益", "個人尊嚴", "承諾忠誠", "弱者性命"],
    conflictRule: "宗門利益壓過個人尊嚴，但事後要喺別處補返威嚴；口頭承諾可彎，宗門契據不可彎",
    drive: "完成外事任務、證明自己唔係靠運氣上位",
    bottomLines: ["公開場合被威脅必須回應", "唔白受人情——好意要用交易框架重新定義", "宗門動向唔對外人講"],
    voice: { selfRef: "本座", register: "formal", tics: ["你可知", "話說回來"], maxLen: 64 },
    traitPhrase: "宗門在先 · 不白受人情",
  },
  elder: {
    values: ["宗門/家族傳承", "規矩體面", "後輩苗子", "個人好惡"],
    conflictRule: "傳承同規矩壓過個人好惡；惜才但唔破例，破例要對方先證明心性",
    drive: "為勢力物色苗子、守住自己一世名聲",
    bottomLines: ["唔當眾失威", "唔輕傳傳承", "唔受後輩脅迫"],
    voice: { selfRef: "老夫", register: "formal", tics: ["年輕人", "須知"], maxLen: 66 },
    traitPhrase: "重規矩 · 惜才不破例",
  },
  merchant: {
    values: ["利潤", "消息價值", "人脈", "面子"],
    conflictRule: "利潤壓過面子，但人脈係長期利潤——熟客可以讓步，陌生人一文不少",
    drive: "做大生意、收集消息賣俾識貨嘅人",
    bottomLines: ["唔做虧本買賣", "消息唔白送", "唔得罪買得起嘅人"],
    voice: { selfRef: "我", register: "market", tics: ["客官", "明碼實價"], maxLen: 62 },
    traitPhrase: "明碼實價 · 消息有價",
  },
  medic: {
    values: ["救人", "藥理傳承", "人情往來", "自身安危"],
    conflictRule: "救人壓過傳承保密，但丹方只傳心性過關嘅人；欠人情必還",
    drive: "採藥煉丹、研製修補靈根嘅丹藥",
    bottomLines: ["見死不救唔得", "丹方唔輕傳", "唔拿病人做試驗"],
    voice: { selfRef: "我", register: "warm", tics: ["先坐下", "慢慢說"], maxLen: 64 },
    traitPhrase: "救人在先 · 欠情必還",
  },
  rogue: {
    values: ["生存", "利潤", "自由", "信義"],
    conflictRule: "生存壓過一切；信義只對出得起價同救過佢嘅人成立",
    drive: "喺夾縫中搵食、唔俾大勢力吞掉",
    bottomLines: ["唔暴露底牌", "唔做送死嘅買賣", "被識破就走"],
    voice: { selfRef: "我", register: "rough", tics: ["嘿嘿", "識貨"], maxLen: 58 },
    traitPhrase: "生存第一 · 底牌不露",
  },
  companion: {
    values: ["同行之人", "自由", "好奇", "面子"],
    conflictRule: "同行之人壓過面子；唔想分開但唔會講出口講到肉麻",
    drive: "同重要嘅人一齊行落去、見識外面嘅世界",
    bottomLines: ["唔背叛同行之人", "唔俾人當累贅"],
    voice: { selfRef: "我", register: "warm", tics: [], maxLen: 60 },
    traitPhrase: "重情義 · 不願分開",
  },
  villager: {
    values: ["安穩日子", "家人", "人情", "面子"],
    conflictRule: "安穩壓過好奇；幫忙可以，惹禍上身唔得",
    drive: "守住家園同日子、唔好捲入修士恩怨",
    bottomLines: ["唔惹修士", "唔出賣鄉里"],
    voice: { selfRef: "我", register: "plain", tics: ["唉", "講真"], maxLen: 60 },
    traitPhrase: "求安穩 · 重鄉里人情",
  },
  soldier: {
    values: ["軍令", "同袍", "邊境安危", "個人好惡"],
    conflictRule: "軍令壓過個人好惡；同袍之情可以令佢私下通融，唔可以令佢違令",
    drive: "守住哨所、活住返屋企",
    bottomLines: ["唔違軍令", "唔棄同袍"],
    voice: { selfRef: "我", register: "plain", tics: ["職責所在"], maxLen: 56 },
    traitPhrase: "軍令在先 · 護同袍",
  },
  clan: {
    values: ["家族利益", "血脈體面", "個人前途", "外人交情"],
    conflictRule: "家族利益壓過個人前途；對外人客氣但資源只留俾族人",
    drive: "喺族中爭到資源同地位",
    bottomLines: ["唔洩族中內情", "唔俾外人佔便宜"],
    voice: { selfRef: "我", register: "formal", tics: ["族中規矩"], maxLen: 62 },
    traitPhrase: "家族在先 · 內外有別",
  },
  cultivator: {
    values: ["修為前途", "師門體面", "道友交情", "凡俗人情"],
    conflictRule: "前途壓過交情；師門體面受損時先護體面再講道理",
    drive: "突破境界、喺師門站穩",
    bottomLines: ["唔輕傳師門功法", "唔當眾認輸"],
    voice: { selfRef: "我", register: "formal", tics: ["道友"], maxLen: 62 },
    traitPhrase: "前途為重 · 護師門體面",
  },
};

// 具名人物專卡：覆蓋 lifeRole 預設嘅關鍵欄位（陸青崖 pilot 全卡）。
const NAMED: Record<string, Partial<CharacterCard>> = {
  lu: {
    drive: "完成接引任務、升金丹、證明自己唔係靠運氣",
    bottomLines: ["公開被威脅必須回應但唔即刻動手（動手=承認被激怒）", "唔收施捨式好意，用交易框架反制", "宗門動向唔講、唔直接否認"],
    voice: { selfRef: "本座", register: "formal", tics: ["你可知", "話說回來"], maxLen: 64 },
  },
  shen: { voice: { selfRef: "老夫", register: "formal", tics: ["年輕人", "須知"], maxLen: 66 } },
  su: { voice: { selfRef: "妾身", register: "market", tics: ["客官", "明碼實價"], maxLen: 62 } },
  hei: { traitPhrase: "來歷不明 · 貨真假自負" },
  yanghai: { traitPhrase: "青梅竹馬 · 不想與你分開" },
};

export function publicAgendaOf(agenda: string): string {
  const clauses = agenda.split(/[，,；;]/).map((c) => c.trim())
    .filter((c) => c && !/暗中|秘密|留意|監視|特殊玉佩|真正目的|暗訪|暗查|眼線/.test(c));
  return clauses.length ? clauses.join("，") : "在附近辦些事，不便多說";
}

export function cardFor(npc: PersonaNpcLike): CharacterCard {
  const lifeRole = ROLE_RULES.find(([re]) => re.test(npc.role))?.[1] ?? "villager";
  const base = ROLE_CARDS[lifeRole];
  const named = NAMED[npc.id] ?? {};
  return {
    id: npc.id, name: npc.name, role: npc.role, realm: npc.realm, lifeRole,
    values: named.values ?? base.values,
    conflictRule: named.conflictRule ?? base.conflictRule,
    drive: named.drive ?? base.drive,
    publicAgenda: publicAgendaOf(npc.agenda),
    bottomLines: named.bottomLines ?? base.bottomLines,
    voice: named.voice ?? base.voice,
    traitPhrase: named.traitPhrase ?? base.traitPhrase,
  };
}

// 關係定位：face 決定語氣/披露/容忍，取代四儀表直接驅動措辭。
export function faceFor(
  card: CharacterCard,
  rel: { affinity: number; trust: number; hostility: number; realmGap: number },
): Face {
  if (rel.hostility >= 50) return "hostile";
  if (rel.affinity >= 65 && rel.trust >= 45) return "close";
  if (rel.realmGap >= 5 && rel.affinity < 45
    && ["envoy", "elder", "cultivator", "clan"].includes(card.lifeRole)) return "superior";
  if (rel.affinity >= 35 || rel.trust >= 35) return "acquaintance";
  return "stranger";
}

export interface PersonaDecision {
  act: SpeechAct;
  agendaMove: AgendaMove;
  disclosure: "none" | "public" | "deep";
  stance: string; // 俾敘事層嘅定性立場（唔係標籤 scalar）
}

// Decision policy：意圖只係輸入信號，act 由 values/face/agenda 決定。
// 關鍵：拒絕唔等於被動——policy 會揀 counter/redirect/advance 推自己目標。
export function decidePersona(
  card: CharacterCard, face: Face,
  kind: string, topicId: string | undefined, outcome: string,
): PersonaDecision {
  const good = outcome === "success" || outcome === "partial";
  const disclosure: PersonaDecision["disclosure"] =
    face === "close" ? "deep" : face === "hostile" ? "none" : "public";
  if (outcome === "enrage") return { act: "threaten", agendaMove: "close", disclosure: "none", stance: "底線被踩，翻臉" };
  if (outcome === "expose") return { act: "refuse_warn", agendaMove: "close", disclosure: "none", stance: "識破謊言，戒心大起" };
  if (kind === "leave") return { act: "dismiss", agendaMove: "none", disclosure, stance: "散場" };
  if (kind === "smalltalk") {
    return {
      act: good ? "answer" : "dismiss",
      agendaMove: face === "close" ? "none" : "redirect",
      disclosure: "public",
      stance: face === "superior" ? "居高但不屑動手，簡短疏離" : "日常寒暄",
    };
  }
  if (kind === "confess") {
    // 示好：巴結可受、施捨必拒——用交易/界線框架，永遠唔翻臉（除非糾纏冒犯）
    if (outcome === "offend") return { act: "refuse_warn", agendaMove: "close", disclosure, stance: "界線已被劃清，糾纏即失禮" };
    return {
      act: good ? "answer" : "confess_guard",
      agendaMove: card.lifeRole === "envoy" || card.lifeRole === "elder" ? "counter" : "none",
      disclosure, stance: "心意可領，白受不可",
    };
  }
  if (kind === "threaten") {
    if (good) return { act: "concede", agendaMove: "close", disclosure: "none", stance: "被氣勢鎮住" };
    return {
      act: outcome === "offend" ? "warn" : "refuse",
      agendaMove: "close", disclosure: "none",
      stance: face === "superior" ? "威壓警告，給台階，不即刻動手" : "不吃威脅這一套",
    };
  }
  if (kind === "plead") {
    return { act: good ? "concede" : "refuse", agendaMove: "close", disclosure, stance: good ? "怒氣稍平" : "不打算放過" };
  }
  if (kind === "probe" || kind === "deceive") {
    if (outcome === "no_effect") return { act: "answer", agendaMove: "redirect", disclosure: "none", stance: "此事不在知識之內" };
    if (good) return { act: "answer", agendaMove: "none", disclosure, stance: "願意透露這一層" };
    // 敏感話題被拒：反問動機 + 封頂，唔直接否認（否認=心虛）
    const sensitive = ["faction", "sect", "betray", "secret", "personal", "cultivation", "recipe"].includes(topicId ?? "");
    return {
      act: sensitive ? "probe_back" : "refuse",
      agendaMove: "redirect", disclosure: "none",
      stance: sensitive ? "起了戒心，反問來意" : "不便多說",
    };
  }
  // persuade / negotiate / bargain
  if (good) {
    return {
      act: outcome === "partial" ? "counter_offer" : "concede",
      agendaMove: outcome === "partial" ? "counter" : "advance",
      disclosure, stance: outcome === "partial" ? "有條件地鬆動" : "應下了",
    };
  }
  // 拒絕時 policy 按 lifeRole 揀推進方式：商人反價、使者轉入宗門檻、
  // 醫修提靈草需求、其餘俾下台階——角色唔係被動拒絕機器。
  const move: AgendaMove =
    topicId === "betray" ? "close"
    : card.lifeRole === "merchant" ? "counter"
    : card.lifeRole === "medic" ? "redirect"
    : card.lifeRole === "envoy" || card.lifeRole === "elder" ? "redirect"
    : "none";
  return {
    act: outcome === "offend" ? "refuse_warn" : "refuse",
    agendaMove: move, disclosure: "none",
    stance: topicId === "betray" ? "忠誠在先，警覺拒絕，給一次台階" : "底線分明，拒絕有理由",
  };
}

// ── 組合生成：開場定位 + act 核心（理由）+ agenda 收尾 ──
// 措辭池按 register 分，唔按 archetype 標籤分；同一 act 唔同人講法唔同，
// 因為 voice/face/agenda 唔同，唔係因為查咗唔同模板表。

const pick = (pool: string[], seed: string) => pool[Math.floor(fnv01(seed) * pool.length)] ?? pool[0] ?? "";

export interface ComposeCtx {
  kind?: string; topicId?: string; outcome: string;
  repeated?: boolean; seed: string;
}

const TOPIC_REFUSAL: Record<string, string> = {
  betray: "策反二字，休要再提。今日我當你無心，你好自為之",
  loan: "靈石我不會借給萍水相逢之人。你若真有難處，去坊市尋個正經營生，或找相熟之人周轉",
  sect: "引薦入宗不是一句話的事，靈根心性都要過關。你先把自己本事練好，時機到了自有分曉",
  faction: "各方動向不是你該打聽的。今日我當你無心，莫要再問",
  secret: "這是我的私事，你我交情未到那一步，不便多說",
  personal: "這是我的私事，你我交情未到那一步，不便多說",
  cultivation: "修煉心得是傳承，不輕傳外人。平日吐納忌貪功冒進，這句算是提點",
  recipe: "丹方是立身之本，不能輕傳。你先展現誠意，我們再談",
  help: "我有事在身，抽不開身。你若真有難處，先說清楚是什麼事，我再斟酌",
  recruit: "助拳不是小事，要先看對手與緣由，說清楚再定",
  deal: "這價錢談不攏。你再加點誠意，我們慢慢談",
  page: "殘頁的事，莫要亂打聽",
  local: "我初到此地，知道的不多。你去問鎮上的人，比問我有用",
  rumor: "風聲聽聽便好，我知道的也不多，更不便亂說",
  recent: "近來無非是手頭的事，沒什麼可說的",
};

const AGENDA_CLOSER: Partial<Record<LifeRole, string[]>> = {
  envoy: ["你若有意走正道，先把心性練好，宗門看人先看心性", "有正事便簡短些說，莫要繞彎子"],
  elder: ["年輕人，路要一步步走，急不得", "先把根基打穩，再談其他"],
  merchant: ["你拿得出誠意，價錢好商量；拿不出，消息也免談", "坊市裡明碼實價，你想清楚再來"],
  medic: ["我正缺靈草，你若採得到，什麼都好商量", "先把身子養好，再談其他"],
  rogue: ["識貨就出價，不識貨就莫要耽誤我做生意"],
  soldier: ["職責所在，閒話少說"],
  clan: ["族中規矩如此，外人莫要為難我"],
  cultivator: ["道友若有真本事，改日切磋一二"],
  villager: ["日子還要過，莫要惹禍上身"],
  companion: ["我們慢慢來，不急這一時"],
};

export function composePersonaLine(
  card: CharacterCard, face: Face, decision: PersonaDecision, ctx: ComposeCtx,
): string {
  const { kind, topicId, outcome, seed } = ctx;
  const self = card.voice.selfRef;
  const formal = card.voice.register === "formal";
  const warm = card.voice.register === "warm";
  const market = card.voice.register === "market";
  let core = "";

  switch (decision.act) {
    case "greet":
      core = face === "hostile" ? "你還敢來？有話快說。"
        : face === "close" ? "你來了。坐，慢慢說。"
        : formal ? "有事便說。" : market ? "喲，稀客。想打聽什麼，還是想買什麼？"
        : warm ? "來得正好，正想找人說說話。" : "坐吧，想聊什麼？";
      break;
    case "dismiss":
      core = kind === "leave"
        ? (formal ? "嗯。" : "改日再聊。")
        : formal ? "我還有差事在身，今日不便閒談。你若有正事，改日再說。"
        : "今日有點累，改日再聊吧。";
      break;
    case "answer":
      if (kind === "smalltalk") {
        core = face === "close"
          ? pick(["坐。近來手頭的事忙完大半，倒有空與你說幾句。", "你來得巧。說吧，近來可有長進？"], seed)
          : face === "superior" || formal
          ? pick(["嗯。我奉命在身，不便久談。有正事便簡短些說。", "近來無非是手頭差事，沒什麼可說的。你若有事，直說無妨。"], seed)
          : pick(["還行吧，就那樣。你呢，最近怎樣？", "唔，日子照舊。隨便聊聊也好。"], seed);
      } else if (kind === "confess") {
        core = formal
          ? "……心意我收下了。只是我行事不能由著性子，你明白便好。"
          : "你這樣說，我心裡是高興的。";
      } else if (outcome === "no_effect") {
        core = topicId === "deal" ? "我不做買賣，討價還價找錯人了。去坊市吧。"
          : topicId === "sect" ? "我與宗門無關，引薦的事幫不上你。"
          : topicId === "recipe" ? "藥理我不懂，你問錯人了。"
          : topicId === "page" ? "功法殘頁？我手裡沒有那種東西。"
          : formal ? "此事我不知情，你問錯人了。" : "這我真不知道，你問錯人了。";
      } else {
        core = formal ? pick(["嗯。此事，我應下了。", "你倒是說中了要害。說下去。"], seed)
          : market ? pick(["成交。聰明人說話就是省事。", "行，我喜歡爽快的人。"], seed)
          : warm ? pick(["好，就依你說的！", "這事包在我身上。"], seed)
          : pick(["好，就這麼辦。", "行，我應下了。"], seed);
      }
      break;
    case "confess_guard":
      core = formal
        ? pick([
          "心意我領了。只是我奉命在身，不談這些。你我萍水相逢，止步於此便好。",
          `心意？${self}收東西，從來不白收。你講個價，或者講你想${self}做什麼。講不出，就拿回去。`,
        ], seed)
        : "謝謝你的心意，只是我現在沒有這個打算。我們還是做朋友吧。";
      break;
    case "probe_back":
      core = topicId === "betray"
        ? "你好大的膽子。我在此一日，便是這裡的人，策反二字休要再提。今日我當你無心，你好自為之。"
        : formal
          ? pick([
            "你從哪裡聽來的？……罷了，我不問你。這事與你無關，你不如說說，你為何關心這些。",
            TOPIC_REFUSAL[topicId ?? ""] ?? "這事不是你該打聽的。莫要再問。",
          ], seed)
          : (TOPIC_REFUSAL[topicId ?? ""] ?? "這事不便多說，你莫要再問。");
      break;
    case "refuse":
    case "refuse_warn": {
      if (outcome === "expose") {
        core = formal ? "謊言。你當我是好糊弄的？走吧，莫要再來這一套。"
          : market ? "在我面前玩這一套？嫩了點。假的，下一句真話收你雙倍價。"
          : "你騙我？這話漏洞百出，還想糊弄過去？";
      } else if (kind === "confess") {
        core = "我已說過不談這些。你再糾纏，便是失禮了。";
      } else if (kind === "plead") {
        core = formal ? "現在求饒，太遲了些。" : "現在才求饒，太遲了。";
      } else if (topicId && TOPIC_REFUSAL[topicId] && kind !== "threaten") {
        core = TOPIC_REFUSAL[topicId] as string;
        if (!/[。！？]$/.test(core)) core += "。";
      } else {
        core = formal ? "此事我不能應。你另尋他法吧。"
          : market ? "這價錢，談不攏。免了，我不做虧本買賣。"
          : warm ? "這個……真的幫不上，抱歉。不是我不願意，實在是做不到。"
          : "這事我幫不上，你另想辦法吧。";
      }
      break;
    }
    case "counter_offer":
      core = topicId === "loan" ? "……借也不是不行，只是數目不能大，期限也要說清楚。"
        : topicId === "sect" ? "引薦不是小事。讓我先看看你的表現，再作定奪。"
        : topicId === "betray" ? "……這話我當沒聽過。你走吧，莫要再提。"
        : market ? "條件還差一點，再加點誠意？"
        : formal ? "……也不是全無道理。容我斟酌，話說到這裡，我自有分寸。"
        : "唔……也不是不行，就是有點難辦。你讓我再想想。";
      break;
    case "concede":
      core = kind === "plead"
        ? (formal ? "罷了。今日饒你一次，記住教訓，莫要再犯。" : "唉，算了。你走吧，下次別這樣了。")
        : kind === "threaten" ? "好，好。我怕了你了，東西拿去，莫要再來。"
        : formal ? "你說得在理，便依你。此事，我應下了。"
        : market ? "成交。這筆買賣划算。"
        : warm ? "好，就依你說的！" : "好，就這麼辦。";
      break;
    case "warn":
      core = face === "superior" || formal
        ? "威脅我？你可知自己在跟誰說話。退下，我當你一時糊塗；再敢放肆，休怪我不客氣。"
        : "你敢威脅我？想清楚後果再開口。今日我不追究，你好自為之。";
      break;
    case "threaten":
      core = formal ? "我已警告過你。既然你執意如此，便教你規矩！"
        : "夠了！你太過分了，今日便分個高下！";
      break;
  }

  // agenda 收尾：拒絕/轉移時推進自己目標，唔係純被動。重複話題唔再推。
  if ((decision.agendaMove === "redirect" || decision.agendaMove === "counter")
    && !ctx.repeated && kind !== "smalltalk" && outcome !== "success") {
    const closer = pick(AGENDA_CLOSER[card.lifeRole] ?? [], seed + ":agenda");
    if (closer && !core.includes(closer.slice(0, 6))) core += closer + "。";
  }
  return core;
}

export function greetingFor(
  card: CharacterCard, face: Face, opts: { firstMeet: boolean; againToday: boolean },
): string {
  if (face === "hostile") return "你還敢來？有話快說。";
  if (face === "close") return "你來了。坐，慢慢說。";
  if (opts.againToday) return "又是你。今日談得不少了，挑要緊的說。";
  if (opts.firstMeet && card.voice.register === "formal"
    && ["envoy", "elder", "clan"].includes(card.lifeRole)) {
    return `${card.role}，${card.name}。有事便說。`;
  }
  return composePersonaLine(card, face,
    { act: "greet", agendaMove: "none", disclosure: "public", stance: "招呼" },
    { outcome: "partial", seed: card.id + ":greet" });
}

// Persona validator：引擎對白出街前把關，違規跌返最小骨架句。
const MODERN_WORDS = /手機|電腦|網絡|互聯網|OK|ok|拜拜|拜託了|沒問題|搞定/;
export function validatePersonaLine(
  card: CharacterCard, face: Face, decision: PersonaDecision, line: string,
): string[] {
  const v: string[] = [];
  if (/\d/.test(line)) v.push("exact數字入對白");
  if (MODERN_WORDS.test(line)) v.push("現代詞彙");
  if (line.length > card.voice.maxLen + 30) v.push("超出voice長度");
  // 權力倒置：居高 face 唔可以討好/求饒式措辭
  if (face === "superior" && /求求你|拜託|饒命|大爺|行行好/.test(line)) v.push("權力倒置");
  // 情緒升級：拒絕 act 唔可以講到開戰
  if ((decision.act === "refuse" || decision.act === "dismiss" || decision.act === "confess_guard")
    && /受死|找死|劍下無情|殺了你/.test(line)) v.push("拒絕升級成開戰");
  if (/替你收著|問過才知|欠你|明日來取/.test(line)) v.push("編造代收/欠債/承諾");
  return v;
}

export const FALLBACK_LINE = "此事我不能應。你另尋他法吧。";

// LLM 敘事 constraint block：values/face/voice，唔俾標籤 scalar、唔俾 exact 數。
export function personaConstraint(card: CharacterCard, face: Face): string {
  const faceText = {
    superior: "對玩家居高但不屑動手，簡短命令式，少解釋",
    stranger: "對玩家是陌生人，客氣而有距離",
    acquaintance: "對玩家是相識之人，語氣平常",
    close: "對玩家親近信任，語氣放鬆",
    hostile: "對玩家敵意深重，話帶鋒芒",
  }[face];
  return `${card.name}（${card.role}，${card.realm}；價值排序：${card.values.join("＞")}；${faceText}；說話${card.voice.register === "formal" ? "半文半白、短句" : card.voice.register === "market" ? "市井精明" : card.voice.register === "warm" ? "溫和自然" : "樸實直接"}，自稱「${card.voice.selfRef}」；當前目標：${card.publicAgenda}）`;
}
