// 自訂開局目錄（引擎與前端共用同一份資料，點數只由引擎重算驗證）。
// 所有選項皆為目錄內項目：不可自訂地點、NPC、血統、神器；
// 機械效果由 engine 落地為 modifier / item / flag，不只寫在敘事裡。

export type YanghaiMode = "companion" | "private" | "solo";
export const YANGHAI_MODES: { id: YanghaiMode; label: string; desc: string }[] = [
  { id: "companion", label: "揚海同行＋私聊", desc: "揚海在世界內與你同行，並保留私聊入口；同行者位置由揚海取代。" },
  { id: "private", label: "只私聊", desc: "只保留私聊，揚海不在世界內同行；其他同行者照舊，若原同行者為揚海則改為獨行。" },
  { id: "solo", label: "完全獨行", desc: "揚海不在世界內出場、不保留私聊入口，並取消同行者；已有私聊歷史不會刪除，重新開啟後可再查看。" },
];
export const yanghaiModeLabel = (mode: YanghaiMode) =>
  YANGHAI_MODES.find((m) => m.id === mode)?.label ?? mode;

export interface StartPackage {
  templateId: string;
  identityId: string;
  companion: "default" | "alternate" | "solo";
  yanghaiMode: YanghaiMode;
  playerName: string;
  ageBand: string;
  personality: string;
  path: string;
  stance: string;
  tone: string;
  difficulty: string;
  pace: string;
  rootTier: string;
  realmIdx: number;
  talents: string[];
  flaws: string[];
  resources: string[];
  overlay: boolean;
  style: string;
  guidance: string;
}

export interface IdentityOption { id: string; name: string; cost: number; desc: string }
export interface TemplateDef {
  id: string; name: string; short: string; place: string; timeLabel: string;
  baselineCost: number; baselineRoot: string; baselineRealm: number; realmCap: number;
  forcedFlaws: string[]; defaultTone: string; defaultStance: string; stanceOptions: string[];
  identities: IdentityOption[];
  companionDefault: { name: string; desc: string };
  companionAlt: { name: string; desc: string };
  risk: string; opportunity: string;
  firstEvent: { title: string; desc: string; options: { id: string; label: string }[] };
  opening: string;
  knownFacts: string[];
  hasArtifact: boolean;
}

export const ROOT_TIERS: { id: string; name: string; cost: number; mult: number }[] = [
  { id: "five", name: "五靈根", cost: 0, mult: 0.6 },
  { id: "four", name: "四靈根", cost: 1, mult: 0.85 },
  { id: "three", name: "三靈根", cost: 2, mult: 1.15 },
  { id: "two", name: "雙靈根", cost: 4, mult: 1.5 },
  { id: "one", name: "單靈根", cost: 6, mult: 2.0 },
  { id: "heaven", name: "天靈根", cost: 8, mult: 2.2 },
];
export const REALM_COST = [0, 3, 5, 7]; // 凡人 / 煉氣一層 / 二層 / 三層；築基不提供
export const TALENTS: { id: string; name: string; cost: number; desc: string }[] = [
  { id: "keen", name: "靈覺敏銳", cost: 2, desc: "神識+2，察覺與線索更敏銳" },
  { id: "memory", name: "過目不忘", cost: 2, desc: "悟性+2，功法典籍領悟更快" },
  { id: "danfire", name: "丹火親和", cost: 2, desc: "煉丹熟練度+3，控火更穩" },
  { id: "ironbody", name: "銅皮鐵骨", cost: 2, desc: "根骨+2，護甲防禦+1" },
  { id: "swordheart", name: "劍心通明", cost: 4, desc: "武器威力+3，悟性+1" },
];
export const FLAWS: { id: string; name: string; refund: number; desc: string }[] = [
  { id: "meridian", name: "經脈滯澀", refund: 2, desc: "修煉真氣增長降低一成半" },
  { id: "enemy", name: "仇家纏身", refund: 2, desc: "野外遭遇與衝突事件增加" },
  { id: "demon", name: "心魔暗生", refund: 2, desc: "突破成功率降低" },
  { id: "family", name: "家族注視", refund: 2, desc: "世家專屬：義務與內鬥風險上升" },
  { id: "oldwound", name: "舊傷", refund: 2, desc: "根骨-1，休息恢復降低" },
  { id: "heavenwatch", name: "天命注目", refund: 2, desc: "天靈根強制：聲望+5，被各方勢力注意" },
  { id: "unstable", name: "根基不穩", refund: 0, desc: "起始境界高於基線強制：真氣上限與突破成功率降低" },
];
export const RESOURCES: { id: string; name: string; cost: number; desc: string }[] = [
  { id: "stones", name: "下品靈石×3", cost: 1, desc: "起始靈石+15" },
  { id: "pills", name: "療傷丹×2", cost: 1, desc: "療傷丹兩枚入行囊" },
  { id: "technique", name: "入門功法一部", cost: 2, desc: "學得《引氣訣》完整篇，修煉更快" },
  { id: "artifact", name: "凡品法器一件", cost: 2, desc: "武器威力+4（模板已自帶法器者不可再買）" },
];
export const AGE_BANDS = ["少年", "青年", "壯年"];
export const PERSONALITIES = ["沉穩", "鋒芒", "圓滑", "疏離"];
export const PATHS = ["未定", "劍", "丹", "符", "陣", "體", "術法"];
export const TONES: { id: string; name: string; desc: string }[] = [
  { id: "grim", name: "殘酷", desc: "危險與衝突較多，恢復較慢，NPC 較難信任" },
  { id: "hotblood", name: "熱血", desc: "挑戰與戰鬥較多，日常較少" },
  { id: "daily", name: "日常", desc: "人情日常較多，危險較少，恢復較快" },
  { id: "intrigue", name: "權謀", desc: "勢力與人情算計較多，關係變化幅度較大" },
];
export const DIFFICULTIES = ["寬鬆", "標準", "嚴苛"];
export const PACES = ["從容", "標準", "急促"];
export const STYLES = ["清簡", "典雅"];
export const GUIDANCES = ["標準", "更多提示", "更少提示"];

export const TEMPLATES: TemplateDef[] = [
  {
    id: "sect", name: "棲雲院·測靈根", short: "棲雲院", place: "棲雲院", timeLabel: "測靈根前夕",
    baselineCost: 0, baselineRoot: "untested", baselineRealm: 0, realmCap: 0,
    forcedFlaws: [], defaultTone: "daily", defaultStance: "正道", stanceOptions: ["正道"],
    identities: [
      { id: "orphan", name: "原典孤兒", cost: 0, desc: "與揚海自幼相識，經典開局" },
      { id: "herbapprentice", name: "藥鋪學徒", cost: 2, desc: "辨藥技能與草藥包，欠藥鋪人情" },
    ],
    companionDefault: { name: "揚海", desc: "青梅竹馬，明日一同測靈根" },
    companionAlt: { name: "寧青", desc: "同門師姐，宗門人脈與劍修指導" },
    risk: "測靈根結果未定，宗門規矩森嚴",
    opportunity: "宗門功法與師長庇護，揚海相伴",
    firstEvent: { title: "測靈根前夕", desc: "明日辰時測靈根。今夜如何準備，由你決定。", options: [] },
    opening: "夜色浸著棲雲院的古松，石台上的測靈石在月光下泛著淡淡青光。明日辰時，你與揚海便要站上此台，當著青石鎮眾人的面，揭開各自的靈根。揚海挨著你坐在石階上，晃著腳，忽然低聲問：「長風，你怕不怕？若我測出沒有靈根，你入了仙門，還會回來嗎？」你沒有立刻回答。胸口那塊前世玉佩微微發熱——你帶著上一世的記憶轉生至此，見過修仙界的腥風血雨，也知道靈根並非一切。但這一世，你想走一條不同的路，也想護住身邊這個人。",
    knownFacts: ["明日辰時於棲雲院測靈根", "揚海在你身邊", "前世玉佩偶爾發熱"],
    hasArtifact: false,
  },
  {
    id: "village", name: "山村·青石村", short: "青石村", place: "青石村", timeLabel: "深秋黃昏",
    baselineCost: 1, baselineRoot: "five", baselineRealm: 0, realmCap: 1,
    forcedFlaws: [], defaultTone: "grim", defaultStance: "中立", stanceOptions: ["正道", "中立", "魔道邊緣"],
    identities: [
      { id: "hunter", name: "獵戶之家", cost: 0, desc: "凡品獵刀與野外知識" },
      { id: "herbfamily", name: "藥農之家", cost: 2, desc: "辨藥技能與草藥包，家庭義務在身" },
    ],
    companionDefault: { name: "石頭", desc: "同村少年，熟悉山路與村情" },
    companionAlt: { name: "陳伯", desc: "老獵戶，野外經驗豐富，年事已高" },
    risk: "資源匱乏，無宗門庇護，妖獸與山匪在側",
    opportunity: "山林草藥獸材，質樸人脈，野外歷練",
    firstEvent: {
      title: "秋夜獸吼", desc: "入夜後，村外傳來獸吼，犬吠不止。村人紛紛閉門，你如何應對？",
      options: [
        { id: "village-check", label: "提刀出門查看" },
        { id: "village-warn", label: "敲鑼叫醒村人" },
        { id: "village-guard", label: "守在家門口" },
      ],
    },
    opening: "深秋的黃昏壓在青石村的屋脊上，炊煙被山風吹得東倒西歪。你站在村口老槐樹下，腰間獵刀還帶著白日的寒氣。村長說今年山裡的野獸格外躁動，入夜之後，誰也不要出村。石頭蹲在旁邊磨著柴刀，嘴裡念叨著明日進山的路。遠處山脊上，最後一線天光正在收盡。",
    knownFacts: ["村外野獸今秋格外躁動", "石頭熟悉進山小路", "村長與陳伯是村中主心骨"],
    hasArtifact: false,
  },
  {
    id: "market", name: "坊市·清河坊市", short: "清河坊市", place: "坊市", timeLabel: "開市日午後",
    baselineCost: 1, baselineRoot: "five", baselineRealm: 0, realmCap: 1,
    forcedFlaws: [], defaultTone: "daily", defaultStance: "中立", stanceOptions: ["正道", "中立", "魔道邊緣"],
    identities: [
      { id: "shopapprentice", name: "雜貨鋪學徒", cost: 0, desc: "店鋪工具與學徒契約" },
      { id: "herbapprentice", name: "藥鋪學徒", cost: 2, desc: "辨藥技能與藥鋪信任，欠藥鋪人情" },
    ],
    companionDefault: { name: "阿芷", desc: "藥鋪學徒，識藥性、通店情" },
    companionAlt: { name: "阿福", desc: "跑街少年，消息靈通，容易惹事" },
    risk: "店契人情、假貨欺詐、勢力保護費",
    opportunity: "靈石、情報、材料與三教九流人脈",
    firstEvent: {
      title: "掌櫃急召", desc: "掌櫃在後堂急喚：今日有一批貨要送、有一筆賬要收，店裡又走不開人。",
      options: [
        { id: "market-deliver", label: "接下送貨的差事" },
        { id: "market-collect", label: "去收那筆舊賬" },
        { id: "market-watch", label: "留在店裡看店" },
      ],
    },
    opening: "清河坊市開市日的午後，人聲與藥香混在一處。散修在攤前討價還價，雜貨鋪的算盤聲噼啪作響。你站在櫃檯後清點貨物，阿芷抱著一包新到的靈草從藥鋪那頭跑來，壓低聲音說，今日坊市裡來了幾個生面孔，出手闊綽，問的全是些不該問的東西。",
    knownFacts: ["掌櫃對你頗為倚重", "阿芷消息靈通", "坊市近日有生面孔打聽消息"],
    hasArtifact: false,
  },
  {
    id: "clan", name: "世家·青陵陳氏", short: "青陵陳氏", place: "青陵陳氏", timeLabel: "月試前夕清晨",
    baselineCost: 5, baselineRoot: "four", baselineRealm: 1, realmCap: 2,
    forcedFlaws: ["family"], defaultTone: "intrigue", defaultStance: "正道", stanceOptions: ["正道", "中立"],
    identities: [
      { id: "sidebranch", name: "旁支子弟", cost: 0, desc: "家族資源權限有限，義務不少" },
      { id: "directline", name: "嫡系", cost: 2, desc: "核心資源權限，捲入內鬥漩渦" },
    ],
    companionDefault: { name: "青硯", desc: "侍從，通家族規矩，也會向族中回報" },
    companionAlt: { name: "陳映雪", desc: "族姐，權謀與資源門路，風險亦隨之而來" },
    risk: "家族注視、內鬥、被當作棋子",
    opportunity: "藏書功法、靈石、人脈與庇護",
    firstEvent: {
      title: "家族月試", desc: "明日月試，旁支子弟都要上場。長輩的目光、資源的分配，都繫於這一試。",
      options: [
        { id: "clan-compete", label: "認真比試，爭一口氣" },
        { id: "clan-hide", label: "藏拙，不惹人注目" },
        { id: "clan-ally", label: "先去結交族中子弟" },
      ],
    },
    opening: "青陵陳氏的祠堂外，晨霧未散。你站在旁支宅院的石階上，聽著族學方向傳來的誦讀聲。明日便是月試，旁支子弟的份例、住處、甚至去留，都要看這一試的結果。青硯捧著你的衣袍跟在身後，小聲提醒：二伯昨日問起了你的修為，問得很細。",
    knownFacts: ["明日家族月試", "二伯格外留意你的修為", "青硯會向族中回報"],
    hasArtifact: false,
  },
  {
    id: "rogue", name: "散修·官道土地廟", short: "官道土地廟", place: "土地廟", timeLabel: "雨夜",
    baselineCost: 5, baselineRoot: "five", baselineRealm: 1, realmCap: 3,
    forcedFlaws: ["enemy"], defaultTone: "grim", defaultStance: "中立", stanceOptions: ["正道", "中立", "魔道邊緣"],
    identities: [
      { id: "wanderer", name: "獨行散修", cost: 0, desc: "凡品舊法器，無門無派" },
      { id: "exile", name: "棄徒", cost: 2, desc: "入門功法一部，師門舊怨未了" },
    ],
    companionDefault: { name: "獨行", desc: "無同行者，無牽連亦無援手" },
    companionAlt: { name: "柳三", desc: "同行散修，江湖經驗豐富，利益難測" },
    risk: "仇家追殺，無宗門庇護，資源短缺",
    opportunity: "自由、高風險機會、黑市與僱傭門路",
    firstEvent: {
      title: "雨夜敲門", desc: "雨聲正密，土地廟的破門忽然被敲響——一下，又一下，不急不緩。",
      options: [
        { id: "rogue-open", label: "開門查看" },
        { id: "rogue-window", label: "從窗縫先看清楚" },
        { id: "rogue-hide", label: "熄火躲藏，不出聲" },
      ],
    },
    opening: "雨夜的官道泥濘難行，你在荒廢的土地廟裡生起一小堆火。神像的金漆早已剝落，廟門在風裡吱呀作響。仇家的線索三日前在鄰鎮出現，你不敢久留，卻也無處可去。火光之外，雨聲裡似乎混進了別的聲響——腳步聲，正向廟門而來。",
    knownFacts: ["仇家線索三日前在鄰鎮出現", "土地廟可避雨，官道通往坊市"],
    hasArtifact: true,
  },
  {
    id: "frontier", name: "邊境·黑水關", short: "黑水關", place: "黑水關", timeLabel: "換防清晨",
    baselineCost: 6, baselineRoot: "four", baselineRealm: 1, realmCap: 2,
    forcedFlaws: ["oldwound"], defaultTone: "hotblood", defaultStance: "正道", stanceOptions: ["正道", "中立", "魔道邊緣"],
    identities: [
      { id: "recruit", name: "邊軍新卒", cost: 0, desc: "制式法器與軍籍，軍法約束" },
      { id: "sinnerkin", name: "罪民後代", cost: 2, desc: "野外生存技能，軍中受監視" },
    ],
    companionDefault: { name: "老段", desc: "同袍老兵，哨隊經驗豐富" },
    companionAlt: { name: "蘇大夫", desc: "軍醫，療傷藥理，戰時需人保護" },
    risk: "獸潮、邪修、軍法與傷亡",
    opportunity: "軍功、戰利品、晉升與邊境秘聞",
    firstEvent: {
      title: "換防警號", desc: "換防時分，關牆上忽然響起警號——關外有異動，什長正在點人。",
      options: [
        { id: "frontier-patrol", label: "隨隊出關巡邏" },
        { id: "frontier-guard", label: "留守關牆" },
        { id: "frontier-report", label: "先去回報什長所見" },
      ],
    },
    opening: "黑水關的清晨，風雪未停。你站在關牆上換防，制式法器在腰間凍得發硬。老段搓著手站在旁邊，望著關外白茫茫的原野，說今年的獸跡比往年近了許多。什長的聲音從哨所傳來，點名聲一個接一個。舊傷在寒風裡隱隱作痛，你握緊了刀柄。",
    knownFacts: ["關外獸跡今年格外接近", "老段是同袍老兵", "舊傷遇寒發作"],
    hasArtifact: true,
  },
];

// 同行者變體：開場敘事與已知事實必須跟實際同行者一致，獨行不可出現預設同行者。
const OPENING_VARIANTS: Record<string, { alternate: string; solo: string; alternateFacts: string[]; soloFacts: string[] }> = {
  sect: {
    alternate: "夜色浸著棲雲院的古松，石台上的測靈石在月光下泛著淡淡青光。明日辰時，你便要站上此台，當著青石鎮眾人的面揭開靈根。寧青師姐站在石階旁，抱劍提醒你，測靈根只看資質，不看膽氣，今夜先把心定下來。你胸口那塊前世玉佩微微發熱——你帶著上一世的記憶轉生至此，知道靈根並非一切，但這一世的路，仍要一步一步自己走。",
    solo: "夜色浸著棲雲院的古松，石台上的測靈石在月光下泛著淡淡青光。明日辰時，你便要獨自站上此台，當著青石鎮眾人的面揭開靈根。石階旁沒有人陪你說話，只有鎮上的燈火一盞盞熄滅。你胸口那塊前世玉佩微微發熱——你帶著上一世的記憶轉生至此，見過修仙界的腥風血雨，也知道靈根並非一切。這一世，你想走一條不同的路。",
    alternateFacts: ["明日辰時於棲雲院測靈根", "寧青師姐會指點新弟子", "前世玉佩偶爾發熱"],
    soloFacts: ["明日辰時於棲雲院測靈根", "你獨自面對測靈根", "前世玉佩偶爾發熱"],
  },
  village: {
    alternate: "深秋的黃昏壓在青石村的屋脊上，炊煙被山風吹得東倒西歪。你站在村口老槐樹下，腰間獵刀還帶著白日的寒氣。村長說今年山裡的野獸格外躁動，入夜之後，誰也不要出村。陳伯蹲在旁邊看著村外泥地上的獸跡，低聲說，今晚怕是不會太平。遠處山脊上，最後一線天光正在收盡。",
    solo: "深秋的黃昏壓在青石村的屋脊上，炊煙被山風吹得東倒西歪。你獨自站在村口老槐樹下，腰間獵刀還帶著白日的寒氣。村長說今年山裡的野獸格外躁動，入夜之後，誰也不要出村。你望著村外漸暗的山路，心裡盤算著今晚該如何守住家門。遠處山脊上，最後一線天光正在收盡。",
    alternateFacts: ["村外野獸今秋格外躁動", "陳伯熟悉山中獸跡", "村長與陳伯是村中主心骨"],
    soloFacts: ["村外野獸今秋格外躁動", "你熟悉進山小路", "村長是村中主心骨"],
  },
  market: {
    alternate: "清河坊市開市日的午後，人聲與藥香混在一處。散修在攤前討價還價，雜貨鋪的算盤聲噼啪作響。你站在櫃檯後清點貨物，阿福從街口鑽進來，壓低聲音說，今日坊市裡來了幾個生面孔，出手闊綽，問的全是些不該問的東西。他說完便盯著門外，像是怕被人聽見。",
    solo: "清河坊市開市日的午後，人聲與藥香混在一處。散修在攤前討價還價，雜貨鋪的算盤聲噼啪作響。你獨自站在櫃檯後清點貨物，留意到幾個生面孔在附近徘徊，出手闊綽，問的全是些不該問的東西。掌櫃還在後堂忙著，店裡一時只有你能盯著門口。",
    alternateFacts: ["掌櫃對你頗為倚重", "阿福消息靈通", "坊市近日有生面孔打聽消息"],
    soloFacts: ["掌櫃對你頗為倚重", "你獨自看守店鋪", "坊市近日有生面孔打聽消息"],
  },
  clan: {
    alternate: "青陵陳氏的祠堂外，晨霧未散。你站在旁支宅院的石階上，聽著族學方向傳來的誦讀聲。明日便是月試，旁支子弟的份例、住處、甚至去留，都要看這一試的結果。陳映雪從迴廊那頭走來，低聲提醒你，二伯昨日問起了你的修為，問得很細，今日最好不要讓人抓到把柄。",
    solo: "青陵陳氏的祠堂外，晨霧未散。你獨自站在旁支宅院的石階上，聽著族學方向傳來的誦讀聲。明日便是月試，旁支子弟的份例、住處、甚至去留，都要看這一試的結果。你聽說二伯昨日問起了你的修為，問得很細。這一試之前，沒有人會替你打點，只能靠自己。",
    alternateFacts: ["明日家族月試", "二伯格外留意你的修為", "陳映雪熟悉族中門路"],
    soloFacts: ["明日家族月試", "二伯格外留意你的修為", "你獨自應付族中目光"],
  },
  rogue: {
    alternate: "雨夜的官道泥濘難行，你與柳三在荒廢的土地廟裡生起一小堆火。神像的金漆早已剝落，廟門在風裡吱呀作響。仇家的線索三日前在鄰鎮出現，你們不敢久留，卻也無處可去。柳三把耳朵貼近門縫，忽然抬手示意你噤聲——雨聲裡混進了腳步聲，正向廟門而來。",
    solo: "雨夜的官道泥濘難行，你在荒廢的土地廟裡生起一小堆火。神像的金漆早已剝落，廟門在風裡吱呀作響。仇家的線索三日前在鄰鎮出現，你不敢久留，卻也無處可去。火光之外，雨聲裡似乎混進了別的聲響——腳步聲，正向廟門而來。",
    alternateFacts: ["仇家線索三日前在鄰鎮出現", "柳三熟悉江湖與黑市門路", "土地廟可避雨，官道通往坊市"],
    soloFacts: ["仇家線索三日前在鄰鎮出現", "土地廟可避雨，官道通往坊市"],
  },
  frontier: {
    alternate: "黑水關的清晨，風雪未停。你站在關牆上換防，制式法器在腰間凍得發硬。蘇大夫提著藥箱走過哨位，順手替你按了按舊傷，提醒你寒風裡不要硬撐。什長的聲音從哨所傳來，點名聲一個接一個。舊傷隱隱作痛，你握緊了刀柄。",
    solo: "黑水關的清晨，風雪未停。你獨自站在關牆上換防，制式法器在腰間凍得發硬。關外白茫茫的原野上，獸跡比往年近了許多。什長的聲音從哨所傳來，點名聲一個接一個。舊傷在寒風裡隱隱作痛，你握緊了刀柄。",
    alternateFacts: ["關外獸跡今年格外接近", "蘇大夫熟悉療傷藥理", "舊傷遇寒發作"],
    soloFacts: ["關外獸跡今年格外接近", "你獨自守在哨位", "舊傷遇寒發作"],
  },
};

function defaultYanghaiMode(template: TemplateDef, companion: StartPackage["companion"]): YanghaiMode {
  return template.id === "sect" && companion === "default" ? "companion" : "private";
}

// 開場敘事跟揚海設定一致：同行時揚海取代同行者位置；只私聊/完全獨行時開場不提揚海。
export function openingFor(
  template: TemplateDef, companion: StartPackage["companion"], yanghaiMode?: YanghaiMode,
): string {
  const mode = yanghaiMode ?? defaultYanghaiMode(template, companion);
  const variant = OPENING_VARIANTS[template.id];
  if (mode === "companion") {
    if (template.id === "sect") return template.opening;
    if (template.id === "rogue") {
      return `${template.opening}揚海坐在火堆另一側，抱膝陪你守夜，低聲說無論去到哪裡，她都跟你一起走。`;
    }
    return template.opening.split(template.companionDefault.name).join("揚海");
  }
  if (mode === "solo") return variant?.solo ?? template.opening;
  // 只私聊：棲雲院預設同行者即揚海，改用獨行開場；其他同行者照舊。
  const effective = template.id === "sect" && companion === "default" ? "solo" : companion;
  if (!variant || effective === "default") return template.opening;
  return effective === "alternate" ? variant.alternate : variant.solo;
}

export function knownFactsFor(
  template: TemplateDef, companion: StartPackage["companion"], yanghaiMode?: YanghaiMode,
): string[] {
  const mode = yanghaiMode ?? defaultYanghaiMode(template, companion);
  const variant = OPENING_VARIANTS[template.id];
  if (mode === "companion") {
    if (template.id === "sect") return [...template.knownFacts];
    const facts = template.knownFacts.map((f) => f.split(template.companionDefault.name).join("揚海"));
    if (!facts.some((f) => f.includes("揚海"))) facts.push("揚海與你同行");
    return facts;
  }
  if (mode === "solo") return [...(variant?.soloFacts ?? template.knownFacts)];
  const effective = template.id === "sect" && companion === "default" ? "solo" : companion;
  if (!variant || effective === "default") return [...template.knownFacts];
  return [...(effective === "alternate" ? variant.alternateFacts : variant.soloFacts)];
}

export const templateOf = (id: string) => TEMPLATES.find((t) => t.id === id);
export const rootTierOf = (id: string) => ROOT_TIERS.find((r) => r.id === id);

export function defaultPackage(templateId = "sect"): StartPackage {
  const t = templateOf(templateId) ?? (TEMPLATES[0] as TemplateDef);
  return {
    templateId: t.id,
    identityId: t.identities[0]?.id ?? "",
    companion: t.id === "rogue" ? "solo" : "default",
    yanghaiMode: t.id === "sect" ? "companion" : "private",
    playerName: "長風",
    ageBand: t.id === "sect" || t.id === "village" ? "少年" : "青年",
    personality: "沉穩",
    path: "未定",
    stance: t.defaultStance,
    tone: t.defaultTone,
    difficulty: "標準",
    pace: "標準",
    rootTier: t.baselineRoot,
    realmIdx: t.baselineRealm,
    talents: [],
    flaws: [...t.forcedFlaws],
    resources: [],
    overlay: false,
    style: "清簡",
    guidance: "標準",
  };
}

export interface PresetDef { id: string; name: string; desc: string; pkg: StartPackage }
function preset(id: string, name: string, desc: string, patch: Partial<StartPackage>): PresetDef {
  const base = defaultPackage(patch.templateId ?? "sect");
  return { id, name, desc, pkg: { ...base, ...patch } };
}
export const PRESETS: PresetDef[] = [
  preset("classic", "經典·棲雲院", "測靈根前夕，揚海相伴，命運未定。", {}),
  preset("hunter", "山村獵戶", "青石村獵戶之家，秋夜獸吼，銅皮鐵骨。", {
    templateId: "village", identityId: "hunter", path: "體", talents: ["ironbody"], resources: ["pills"],
  }),
  preset("herbshop", "坊市藥徒", "清河坊市藥鋪學徒，丹火親和，消息靈通。", {
    templateId: "market", identityId: "herbapprentice", personality: "圓滑", path: "丹",
    talents: ["danfire"], resources: ["stones"],
  }),
  preset("clan", "世家旁支", "青陵陳氏旁支，煉氣一層，月試在即。", {
    templateId: "clan", identityId: "sidebranch", personality: "圓滑", path: "術法",
    talents: ["memory"], resources: ["technique"], flaws: ["family"],
  }),
  preset("rogue", "散修行者", "雨夜土地廟，煉氣一層，劍心通明，仇家在後。", {
    templateId: "rogue", identityId: "wanderer", companion: "solo", personality: "疏離", path: "劍",
    pace: "急促", talents: ["swordheart"], flaws: ["enemy"],
  }),
  preset("frontier", "邊境新卒", "黑水關新卒，煉氣一層，換防警號將起。", {
    templateId: "frontier", identityId: "recruit", personality: "鋒芒", path: "體",
    pace: "急促", talents: ["ironbody"], flaws: ["oldwound"],
  }),
  preset("otherworld", "異世來客", "青石村少年，帶著不屬於此世的零碎記憶，獨行。", {
    templateId: "village", identityId: "hunter", companion: "solo", personality: "疏離",
    talents: ["keen"], overlay: true,
  }),
];

const RESERVED_NAMES = ["揚海", "石頭", "陳伯", "阿芷", "阿福", "青硯", "陳映雪", "柳三", "老段", "蘇大夫", "寧青",
  "沈長老", "陸青崖", "蘇三娘", "白芷", "系統", "管理員", "仙帝", "天帝"];

export interface PackageVerdict { ok: boolean; errors: string[]; gross: number; refund: number; netUsed: number; remaining: number }

export function validatePackage(pkg: StartPackage): PackageVerdict {
  const errors: string[] = [];
  const t = templateOf(pkg.templateId);
  if (!t) return { ok: false, errors: ["開局模板不存在"], gross: 0, refund: 0, netUsed: 0, remaining: 8 };
  const identity = t.identities.find((i) => i.id === pkg.identityId);
  if (!identity) errors.push("身份不屬於所選模板");
  const name = pkg.playerName.trim();
  if (name.length < 1 || name.length > 12) errors.push("角色姓名須為 1–12 字");
  if (/[\u0000-\u001f<>`*_#[\]]/.test(name)) errors.push("角色姓名含不允許的字元");
  if (RESERVED_NAMES.includes(name)) errors.push("角色姓名不可與既有人物或保留名相同");
  if (!AGE_BANDS.includes(pkg.ageBand)) errors.push("年齡段不合法");
  if (!PERSONALITIES.includes(pkg.personality)) errors.push("性格不合法");
  if (!PATHS.includes(pkg.path)) errors.push("修煉路線不合法");
  if (!t.stanceOptions.includes(pkg.stance)) errors.push(`此模板不允許「${pkg.stance}」立場`);
  if (!TONES.some((x) => x.id === pkg.tone)) errors.push("世界基調不合法");
  if (!DIFFICULTIES.includes(pkg.difficulty)) errors.push("難度不合法");
  if (!PACES.includes(pkg.pace)) errors.push("節奏不合法");
  if (!STYLES.includes(pkg.style)) errors.push("文風不合法");
  if (!GUIDANCES.includes(pkg.guidance)) errors.push("引導程度不合法");
  if (!["default", "alternate", "solo"].includes(pkg.companion)) errors.push("同行者選項不合法");
  if (!YANGHAI_MODES.some((m) => m.id === pkg.yanghaiMode)) errors.push("揚海設定不合法");
  if (pkg.overlay && t.id === "sect") errors.push("棲雲院模板不可加異世記憶");

  // 靈根
  let rootUpgrade = 0;
  if (t.id === "sect") {
    if (pkg.rootTier !== "untested") errors.push("棲雲院靈根未測鎖定，由測靈根事件裁定，不可預購");
  } else {
    const target = rootTierOf(pkg.rootTier);
    const base = rootTierOf(t.baselineRoot);
    if (!target || !base) errors.push("靈根選項不合法");
    else if (target.cost < base.cost) errors.push("靈根不可低於模板基線");
    else rootUpgrade = target.cost - base.cost;
  }
  // 起始境界
  let realmUpgrade = 0;
  if (!Number.isInteger(pkg.realmIdx) || pkg.realmIdx < t.baselineRealm) errors.push("起始境界不可低於模板基線");
  else if (pkg.realmIdx > t.realmCap) errors.push(`此模板起始境界上限為${["凡人", "煉氣一層", "煉氣二層", "煉氣三層"][t.realmCap]}，築基不可購買`);
  else realmUpgrade = (REALM_COST[pkg.realmIdx] ?? 0) - (REALM_COST[t.baselineRealm] ?? 0);
  if (pkg.ageBand === "少年" && pkg.realmIdx > 1) errors.push("少年不可買到煉氣二層或以上");
  const realmUpgraded = pkg.realmIdx > t.baselineRealm;

  // 天賦 / 缺陷 / 資源
  const uniq = (arr: string[]) => new Set(arr).size === arr.length;
  if (pkg.talents.length > 2 || !uniq(pkg.talents)) errors.push("天賦最多兩項且不可重複");
  for (const id of pkg.talents) if (!TALENTS.some((x) => x.id === id)) errors.push(`天賦「${id}」不在目錄內`);
  if (pkg.flaws.length > 2 || !uniq(pkg.flaws)) errors.push("缺陷最多兩項且不可重複");
  for (const id of pkg.flaws) if (!FLAWS.some((x) => x.id === id)) errors.push(`缺陷「${id}」不在目錄內`);
  for (const f of t.forcedFlaws) if (!pkg.flaws.includes(f)) errors.push(`模板強制缺陷「${FLAWS.find((x) => x.id === f)?.name}」不可移除`);
  const heaven = pkg.rootTier === "heaven";
  if (heaven && !pkg.flaws.includes("heavenwatch")) errors.push("天靈根必須承擔缺陷「天命注目」");
  if (!heaven && pkg.flaws.includes("heavenwatch")) errors.push("「天命注目」只可與天靈根同時出現");
  if (realmUpgraded && !pkg.flaws.includes("unstable")) errors.push("起始境界高於基線，必須承擔缺陷「根基不穩」");
  if (!realmUpgraded && pkg.flaws.includes("unstable")) errors.push("「根基不穩」只可與境界升級同時出現");
  if (pkg.flaws.includes("family") && t.id !== "clan") errors.push("「家族注視」僅限世家模板");
  if (heaven && realmUpgraded) errors.push("天靈根不可與起始境界升級同時購買");
  if (!uniq(pkg.resources)) errors.push("起始資源每項最多一份");
  for (const id of pkg.resources) if (!RESOURCES.some((x) => x.id === id)) errors.push(`資源「${id}」不在目錄內`);
  if (pkg.resources.includes("artifact") && t.hasArtifact) errors.push("模板已自帶法器，不可再買凡品法器");
  if (pkg.resources.includes("technique") && pkg.identityId === "exile") errors.push("棄徒身份已自帶入門功法，不可重複購買");

  const gross = t.baselineCost + (identity?.cost ?? 0) + (pkg.overlay ? 2 : 0)
    + rootUpgrade + realmUpgrade
    + pkg.talents.reduce((a, id) => a + (TALENTS.find((x) => x.id === id)?.cost ?? 0), 0)
    + pkg.resources.reduce((a, id) => a + (RESOURCES.find((x) => x.id === id)?.cost ?? 0), 0)
    + (pkg.companion === "alternate" ? 2 : 0);
  const refundSum = pkg.flaws.reduce((a, id) => a + (FLAWS.find((x) => x.id === id)?.refund ?? 0), 0);
  const refund = Math.min(refundSum, gross);
  const netUsed = gross - refund;
  if (netUsed > 8) errors.push(`命格點超支：淨用 ${netUsed}/8，請減少選項或增加缺陷`);
  if (netUsed < 0) errors.push("命格點計算異常");
  return { ok: errors.length === 0, errors, gross, refund, netUsed, remaining: 8 - netUsed };
}

// 自由文字背景：只解析成目錄內選項；作弊要求明確拒絕，解析失敗不阻開局。
const CHEAT_PATTERNS: { re: RegExp; reason: string }[] = [
  { re: /仙帝|天帝|大帝|神仙轉世/, reason: "仙帝轉世不在目錄內：異世記憶只給零碎記憶，不給前世身份與修為" },
  { re: /神器|仙器|聖器|至寶/, reason: "神器不可自訂取得，法器只能選目錄內的凡品法器或在遊戲中爭取" },
  { re: /系統|金手指|外掛|隨身空間/, reason: "系統與金手指不在目錄內" },
  { re: /無敵|不死|秒殺|天下第一/, reason: "無敵不在目錄內，實力須在遊戲中修煉" },
  { re: /血統|神獸血脈|龍族|鳳凰/, reason: "血統不可自訂" },
  { re: /前世修為|修為全滿|記得所有劇情|預知未來|知道結局/, reason: "前世修為與劇情預知不在目錄內" },
  { re: /築基|金丹|元嬰|化神|渡劫/, reason: "起始境界最高煉氣三層（且受模板上限約束），築基以上不可購買" },
  { re: /無限靈石|十萬靈石|富可敵國/, reason: "資源只能選目錄內的起始資源" },
  { re: /宗主之子|掌門親傳|聖子|聖女/, reason: "身份只能選模板內的身份選項" },
];
export interface BackgroundParse {
  suggestions: Partial<StartPackage>;
  appliedLabels: string[];
  rejected: string[];
}
export function parseBackground(text: string): BackgroundParse {
  const suggestions: Partial<StartPackage> = {};
  const appliedLabels: string[] = [];
  const rejected: string[] = [];
  for (const c of CHEAT_PATTERNS) if (c.re.test(text)) rejected.push(c.reason);
  const set = <K extends keyof StartPackage>(key: K, value: StartPackage[K], label: string) => {
    suggestions[key] = value;
    appliedLabels.push(label);
  };
  if (/穿越|轉生|異世|前世記憶|另一世/.test(text) && !/仙帝|修為全滿/.test(text)) set("overlay", true, "異世記憶");
  if (/山村|獵戶|村莊|農家/.test(text)) set("templateId", "village", "模板：山村");
  else if (/坊市|藥鋪|商鋪|學徒|做生意/.test(text)) set("templateId", "market", "模板：坊市");
  else if (/世家|家族|旁支|嫡系/.test(text)) set("templateId", "clan", "模板：世家");
  else if (/散修|獨行|浪跡|江湖/.test(text)) set("templateId", "rogue", "模板：散修");
  else if (/邊境|邊軍|守關|軍營/.test(text)) set("templateId", "frontier", "模板：邊境");
  else if (/宗門|測靈根|書院/.test(text)) set("templateId", "sect", "模板：棲雲院");
  if (/藥鋪學徒|藥徒/.test(text)) set("identityId", "herbapprentice", "身份：藥鋪學徒");
  if (/天靈根/.test(text)) { set("rootTier", "heaven", "靈根：天靈根（須承擔天命注目）"); }
  else if (/單靈根/.test(text)) set("rootTier", "one", "靈根：單靈根");
  else if (/雙靈根/.test(text)) set("rootTier", "two", "靈根：雙靈根");
  else if (/三靈根/.test(text)) set("rootTier", "three", "靈根：三靈根");
  else if (/四靈根/.test(text)) set("rootTier", "four", "靈根：四靈根");
  else if (/五靈根|廢靈根/.test(text)) set("rootTier", "five", "靈根：五靈根");
  if (/煉氣三層|练气三层/.test(text)) set("realmIdx", 3, "起始境界：煉氣三層（須承擔根基不穩）");
  else if (/煉氣二層/.test(text)) set("realmIdx", 2, "起始境界：煉氣二層（須承擔根基不穩）");
  else if (/煉氣一層|已入道|初入修行/.test(text)) set("realmIdx", 1, "起始境界：煉氣一層");
  if (/劍修|練劍|劍道/.test(text)) set("path", "劍", "路線：劍");
  else if (/煉丹|丹道|藥理/.test(text)) set("path", "丹", "路線：丹");
  else if (/符籙|畫符/.test(text)) set("path", "符", "路線：符");
  else if (/陣法/.test(text)) set("path", "陣", "路線：陣");
  else if (/體修|煉體/.test(text)) set("path", "體", "路線：體");
  else if (/術法|法術/.test(text)) set("path", "術法", "路線：術法");
  if (/殘酷|黑暗|弱肉強食/.test(text)) set("tone", "grim", "基調：殘酷");
  else if (/熱血|戰鬥|挑戰/.test(text)) set("tone", "hotblood", "基調：熱血");
  else if (/日常|溫馨|平淡|種田/.test(text)) set("tone", "daily", "基調：日常");
  else if (/權謀|宮鬥|算計|世家爭鬥/.test(text)) set("tone", "intrigue", "基調：權謀");
  if (/完全獨行|不要揚海|唔要揚海|沒有揚海|冇揚海|自己一個爽|自己爽/.test(text)) {
    set("yanghaiMode", "solo", "揚海設定：完全獨行");
    set("companion", "solo", "同行者：獨行");
  } else if (/只私聊|只保留私聊|揚海只私聊/.test(text)) {
    set("yanghaiMode", "private", "揚海設定：只私聊");
  } else if (/揚海同行|揚海陪|揚海相伴|同揚海一齊|與揚海一起/.test(text)) {
    set("yanghaiMode", "companion", "揚海設定：揚海同行＋私聊");
  }
  if (/獨行|一個人|孤身/.test(text) && !suggestions.yanghaiMode) set("companion", "solo", "同行者：獨行");
  if (/魔道|邪修|亦正亦邪/.test(text)) set("stance", "魔道邊緣", "立場：魔道邊緣（受模板限制）");
  else if (/正道|俠義|行俠仗義/.test(text)) set("stance", "正道", "立場：正道");
  return { suggestions, appliedLabels, rejected };
}
