// 敘事校驗層（全 project DRE 2026-12-24 自 engine.ts 拆出重建）：
// 書面語轉換/lint + fact guard 逐 block 零容忍。之前呢層埋喺 6800 行
// engine monolith 入面，同裁決邏輯纏埋；而家獨立成層——輸入係
// 「已入帳事實 + 敘事 block」，輸出違規清單，唔掂任何遊戲 state。
// validateBlockText 重構成具名規則管線（GUARD_RULES），每條規則
// 獨立可測、順序即違規輸出順序（golden differential 鎖死）。
import { parseCnNumber } from "./kernel";

// 引擎事實文字轉繁體書面語（新回合顯示用；舊歷史原文不經此函數）。
// 確定性詞彙對照，順序敏感：先長詞組，後單字；保護書面語同形詞。
const WRITTEN_MAP: [string, string][] = [
  ["關係", "\u0001"], ["企圖", "\u0002"], ["食物", "\u0003"], ["住處", "\u0004"],
  ["居住", "\u0005"], ["住所", "\u0006"], ["緊張", "\u0007"], ["要緊", "\u0008"],
  ["握緊", "\u0009"], ["耐心", "\u000a"], ["忍耐", "\u000b"], ["耐力", "\u000c"],
  ["驚險", "\u000d"], ["驚動", "\u000e"], ["飲食", "\u000f"], ["住宿", "\u0010"],
  ["同意", "\u0011"], ["相同", "\u0012"], ["共同", "\u0013"], ["一同", "\u0014"],
  ["同行", "\u0015"], ["同門", "\u0016"], ["同時", "\u0017"], ["同學", "\u0018"],
  ["同村", "\u0019"], ["同袍", "\u001a"], ["同伴", "\u001b"], ["同族", "\u001c"], ["同鄉", "\u001d"],
  ["佢哋", "他們"], ["佢話", "他說"], ["唔係", "不是"], ["係唔係", "是不是"], ["係咪", "是不是"],
  ["知唔知", "知不知道"], ["有冇", "有沒有"], ["得唔得", "可不可以"], ["好唔好", "好不好"],
  ["去唔去", "去不去"], ["嚟唔嚟", "來不來"], ["食唔食", "吃不吃"], ["睇唔睇", "看不看"],
  ["唔好意思", "不好意思"], ["唔可以", "不可以"], ["唔記得", "不記得"], ["唔同", "不同"],
  ["唔好", "不要"], ["唔使", "不用"], ["唔會", "不會"], ["唔知", "不知道"], ["唔明", "不明白"],
  ["唔夠", "不夠"], ["唔見", "不見"], ["唔想", "不想"], ["唔敢", "不敢"], ["唔准", "不准"],
  ["唔識", "不懂"], ["唔啱", "不對"], ["唔耐", "不久"], ["唔錯", "不錯"],
  ["冇得", "不能"], ["冇咗", "沒有了"], ["冇人", "沒有人"], ["冇嘢", "沒有東西"], ["冇錯", "沒錯"],
  ["喺度", "在這裡"], ["成日", "整天"], ["成晚", "整晚"], ["先醒", "才醒"],
  ["腫晒", "腫了"], ["搵唔返", "找不回"], ["入面", "裡面"], ["入邊", "裡邊"],
  ["出面", "外面"], ["呢邊", "這邊"], ["嗰邊", "那邊"], ["啱好", "正好"], ["而家", "現在"], ["呢度", "這裡"], ["呢個", "這個"], ["呢啲", "這些"], ["呢次", "這次"], ["呢場", "這場"],
  ["嗰度", "那裡"], ["嗰個", "那個"], ["嗰啲", "那些"], ["嗰陣", "那時"], ["嗰晚", "那晚"],
  ["點解", "為什麼"], ["點樣", "怎樣"], ["點算", "怎麼辦"], ["邊度", "哪裡"], ["邊個", "誰"],
  ["邊啲", "哪些"], ["乜嘢", "什麼"], ["咩嘢", "什麼東西"], ["幾多", "多少"], ["幾時", "何時"],
  ["幾耐", "多久"], ["聽日", "明日"], ["尋日", "昨日"], ["頭先", "剛才"], ["啱啱", "剛剛"],
  ["即刻", "立刻"], ["卒之", "終於"], ["細聲", "低聲"], ["細個", "小時候"], ["後生仔", "年輕人"],
  ["後生", "年輕"], ["傾偈", "交談"], ["傾計", "交談"], ["瞓覺", "睡覺"], ["天光", "天亮"],
  ["落雨", "下雨"], ["行雷", "打雷"], ["朝早", "早上"], ["晏晝", "下午"], ["幫手", "幫忙"],
  ["好似", "好像"], ["好彩", "幸好"], ["真係", "真是"], ["學識", "學會"], ["識得", "懂得"],
  ["聽講", "聽說"], ["俾人", "被人"], ["俾你", "給你"], ["俾佢", "給他"], ["俾我", "給我"],
  ["行去", "前往"], ["返去", "回去"], ["返嚟", "回來"], ["入去", "進去"], ["落去", "下去"],
  ["落嚟", "下來"], ["坐低", "坐下"], ["捉住", "抓住"], ["抱住", "抱著"], ["拉住", "拉著"],
  ["守住", "守著"], ["企住", "站著"], ["望住", "望著"], ["跟住", "跟著"], ["帶住", "帶著"],
  ["諗住", "想著"], ["試下", "試一下"], ["搞掂", "辦妥"], ["多謝", "謝謝"], ["算啦", "算了"],
  ["咁樣", "這樣"], ["咁多", "這麼多"], ["咁少", "這麼少"], ["咁快", "這麼快"], ["咁耐", "這麼久"],
  ["先至", "才"], ["先係", "才是"], ["就係", "就是"], ["仲有", "還有"], ["仲未", "還未"],
  ["仲係", "還是"], ["仲要", "還要"], ["好耐", "很久"], ["一啲", "一些"], ["有啲", "有些"],
  ["嘅時候", "的時候"], ["嘅話", "的話"],
  ["佢", "他"], ["嘅", "的"], ["咗", "了"], ["喺", "在"], ["啲", "些"], ["嚟", "來"],
  ["睇", "看"], ["揀", "選"], ["諗", "想"], ["攞", "拿"], ["拎", "拿"], ["嗰", "那"],
  ["哋", "們"], ["唔", "不"], ["冇", "沒有"], ["瞓", "睡"], ["俾", "給"], ["搵", "找"],
  ["嘢", "東西"], ["咩", "什麼"], ["乜", "什麼"], ["企", "站"], ["講", "說"], ["食", "吃"],
  ["飲", "喝"], ["掂", "碰"], ["撳", "按"], ["郁", "動"], ["攰", "累"], ["晒", "完"],
  ["啦", "了"], ["喇", "了"], ["囉", "了"], ["呀", "啊"], ["喎", "啊"], ["㗎", "的"],
  ["啫", "而已"], ["咋", "而已"], ["吓", "一下"], ["咁", "這樣"], ["係", "是"], ["仲", "還"],
  ["住", "著"], ["緊", "著"], ["耐", "久"], ["返", "回"], ["同", "與"],
  ["\u0001", "關係"], ["\u0002", "企圖"], ["\u0003", "食物"], ["\u0004", "住處"],
  ["\u0005", "居住"], ["\u0006", "住所"], ["\u0007", "緊張"], ["\u0008", "要緊"],
  ["\u0009", "握緊"], ["\u000a", "耐心"], ["\u000b", "忍耐"], ["\u000c", "耐力"],
  ["\u000d", "驚險"], ["\u000e", "驚動"], ["\u000f", "飲食"], ["\u0010", "住宿"],
  ["\u0011", "同意"], ["\u0012", "相同"], ["\u0013", "共同"], ["\u0014", "一同"],
  ["\u0015", "同行"], ["\u0016", "同門"], ["\u0017", "同時"], ["\u0018", "同學"],
  ["\u0019", "同村"], ["\u001a", "同袍"], ["\u001b", "同伴"], ["\u001c", "同族"], ["\u001d", "同鄉"],
];
export function toWritten(text: string): string {
  let out = text;
  for (const [from, to] of WRITTEN_MAP) out = out.split(from).join(to);
  return out;
}
// 書面語 lint：只查粵語功能詞，不誤傷「關係」中的「係」等書面語用法。
export function lintWritten(text: string): string[] {
  const hits = text.match(/[嘅咗喎唔佢啲嚟睇揀諗攞冇嗰哋喺俾瞓搵嘢囉啫㗎]|而家|呢度|呢個|呢啲|嗰度|嗰個|唔係/g);
  return hits ? [`敘事含粵語口語字詞：${[...new Set(hits)].slice(0, 6).join("、")}`] : [];
}

// 敘事後置校驗（fact guard 零容忍）：逐 block 對照佢自己引用嘅
// referencedFactIndexes，唔係成段同全部 facts 對——數字/人物/物品喺
// 其他 fact 出現過，都唔可以蒙混過關。未能對應即係幻覺：重試一次
// 帶違規清單，再唔得降級引擎模板，唔出街。
// （2026-12-24 實例：事實只寫不見了 13 靈石，敘事作「是他們替你
// 收著的，問過才知」；其後再發現成段對全部 facts 仍有歸因窿。）
const NARRATION_CLAIMS: { claim: RegExp; factOk: RegExp; label: string }[] = [
  { claim: /煉成.{0,6}丹|成丹/, factOk: /煉成/, label: "敘事寫煉成丹，但所引用事實冇煉成" },
  { claim: /鍛成|鑄成/, factOk: /鍛成/, label: "敘事寫鍛成法器，但所引用事實冇鍛成" },
  { claim: /獲得|得到|入手|攞到|賺到|賺了/, factOk: /得到|獲得|入手|買入|回贈|戰利品|執到|搜到|配給|學識|領悟|賣出|煉成|鍛成|獎勵|賺/, label: "敘事寫有收穫入手，但所引用事實冇產出" },
  { claim: /突破成功|踏入(練氣|築基|金丹|元嬰|化神|煉虛|合體|大乘|渡劫)|進階|晉升|修為大漲/, factOk: /突破|進階|晉升/, label: "敘事寫突破進階，但所引用事實冇突破" },
  { claim: /學識|學會了|領悟《|傳授.{0,6}丹方/, factOk: /學識|學會|領悟|傳授/, label: "敘事寫學識功法丹方，但所引用事實冇傳授" },
  { claim: /創出.{0,6}神通|自創神通【/, factOk: /自創神通【.+】成功/, label: "敘事寫自創神通成功，但所引用事實冇成功" },
  { claim: /正式拜入|拜入|加入了|成為.{0,4}(弟子|長老|掌門|盟主)/, factOk: /拜入|加入|弟子|長老|掌門|盟主/, label: "敘事寫拜入加入，但所引用事實未入帳" },
  { claim: /發現了|發現【|尋得了|找到了.{0,6}(寶|秘|洞|遺跡|靈草|丹)/, factOk: /發現|尋得|找到|入口確認/, label: "敘事寫發現新地點寶物，但所引用事實冇發現" },
  // 代收/保管/追回/欠債/承諾/損失去向/贈送/約定，事實冇入帳一律係幻覺。
  { claim: /替你收|幫你收|代為保管|替你保管|幫你保管|替.{1,3}收著|收著的|保管著/, factOk: /保管|代收|收著/, label: "敘事作代收保管事件，但所引用事實冇代收" },
  { claim: /會還給|還給你|拿得回|討得回|要得回|可以取回|隨時取回|取回來|來取|來拿|來領/, factOk: /還給|取回|討回|要回|保管|來取|來領/, label: "敘事暗示可追回或來取，但所引用事實冇可追回入帳" },
  { claim: /問過才知|問了才知道|打聽過才知|查過才知|問過他們|問過他/, factOk: /問過|打聽過|查過/, label: "敘事替玩家問過查過，但所引用事實冇呢個行動" },
  { claim: /欠.{0,6}(靈石|錢|債|人情|她|他|你)|欠債|欠下|借給你|向你借|借你.{0,4}靈石|還你.{0,6}靈石/, factOk: /欠|借|還/, label: "敘事作欠債借貸，但所引用事實冇欠債入帳" },
  { claim: /承諾|答應了你|答應你|我答應|說好了|約定好|立下約定|保證會|發誓|我保證/, factOk: /承諾|答應|約定|保證|說好|發誓/, label: "敘事作承諾約定，但所引用事實冇承諾入帳" },
  { claim: /(明日|明天|改日|三日後|下次|明早|今晚).{0,8}(來取|來拿|取回|來領|交付|等你|還你|來找你|交給你)/, factOk: /明日|明天|改日|三日|約|來取|等候|交付/, label: "敘事作明日來取等約定事件，但所引用事實冇約定入帳" },
  { claim: /少了|不見了|遺失了|被搶走|被搜走|被扣了|被拿走|被奪走|花了.{0,6}靈石|付了.{0,6}靈石|賠了|偷走了|搶走了|奪走了|拿走了|搜走了/, factOk: /不見|唔見|遺失|搜走|搶|扣|花|付|賠|散落|藥費|酬謝|偷|奪|拿走/, label: "敘事寫損失去向，但所引用事實冇損失入帳" },
  { claim: /送給|送你|贈給|贈你|遞給你|交給你|塞給你|獎勵你|賞你|賣給了你|賣給你|買下了|賣出了|已經成交|成交了|付了錢|收了錢/, factOk: /送|贈|遞|交給|塞|獎勵|回贈|賣|買|成交|交易|付|收|得到|獲得|入手/, label: "敘事作贈送交易完成，但所引用事實冇交易入帳" },
  { claim: /昏迷了|昏了過去|暈了過去|暈倒|昏倒|失去知覺/, factOk: /昏迷|昏|暈/, label: "敘事寫昏迷，但所引用事實冇昏迷" },
  { claim: /殺死|擊殺|身亡|斷氣|倒地不起|命喪/, factOk: /擊殺|倒下|身亡|死亡|殺/, label: "敘事寫擊殺死亡，但所引用事實冇死亡入帳" },
  { claim: /吐血|中毒|重傷|受了傷|受傷了/, factOk: /傷害|受傷|重傷|中毒|吐血|氣血/, label: "敘事寫受傷中毒，但所引用事實冇受傷入帳" },
  { claim: /逃走了|逃脫了|消失不見|溜走了/, factOk: /逃|消失|溜/, label: "敘事寫逃走消失，但所引用事實冇逃走入帳" },
  { claim: /得知|打聽到|查明了|聽說.{0,10}(秘境|寶藏|長老|宗門|遺跡)/, factOk: /得知|打聽|查明|聽說|傳聞|消息|線索/, label: "敘事作得知消息，但所引用事實冇消息入帳" },
];
// 中文數字解析用 kernel parseCnNumber（唯一解析器）
const NUM = "(\\d+|[零一二兩三四五六七八九十百千萬]+)";
// 物品詞彙：轉移/憑空出現嘅物品必須喺所引用事實入面出現，
// 唔可以因為背包本來有同類嘢就作多一次贈送。
const ITEM_NOUNS = "寶劍|長劍|短劍|飛劍|靈劍|寶刀|長刀|長槍|法器|法寶|神器|靈器|丹藥|療傷丹|回氣丹|聚氣丹|築基丹|靈草|草藥|藥材|符籙|靈符|玉佩|令牌|戒指|儲物袋|功法|秘笈|丹方|陣盤|靈石|金錠|銀錠|銅錢|寶物|寶藏|軟甲|道袍|種子|花茶|鍛錘|藥渣|殘頁|劍|刀|槍|弓|丹|符";
const ITEM_RE = new RegExp(ITEM_NOUNS, "g");
const TRANSFER_CTX = /送|贈|遞給|交給|塞給|給你|得到|獲得|入手|買下|賣出|賣給|撿到|拾到|撿起|拾起|收下|接過|奪得|搶到|偷到|獎勵|戰利品|憑空|多了|多出|懷中多|身上多|袖中多|腰間多|手中多/;
const EXIST_CTX = /有一把|有一枚|有一件|有一顆|有一粒|掛著|放著|躺著|擱著|擺著/;
// 新人物偵測：姓氏+稱謂（王大爺）、姓氏+名字+互動動詞（李小明說道）。
const SURNAMES = "王李張劉陳楊黃周吳徐孫胡朱高林何郭馬羅梁宋鄭謝韓唐馮董蕭程曹袁鄧許傅沈曾彭呂蘇盧蔣蔡賈丁魏薛葉閻余潘杜戴夏鍾汪田任姜范方石姚譚廖鄒熊金陸郝孔白崔康毛邱秦江史顧侯邵孟龍萬段雷錢湯尹黎易常武莫賀賴龔文";
const PERSON_TITLE_RE = new RegExp(`([${SURNAMES}])(大爺|大娘|老伯|老爺子|公子|姑娘|小姐|少爺|掌櫃|長老|師兄|師姐|師弟|師妹|道友|前輩|先生|夫人|老闆|攤主)`, "g");
const PERSON_NAME_RE = new RegExp(`([${SURNAMES}])([一-鿿]{1,2}?)(說道|笑道|冷笑道|走來|走上前|遞給|送給|出現在|攔住|叫住|望著你|看著你|站在你|對你說)`, "g");
const NAME_STOP = /[聲邊面上中裏來去望看笑說走站坐青石鎮宗門山水天衣風雲月日夜人手心頭眼眉髮袖角階路橋城村林間外內前後左右上下多少長短高低遠近新舊老男女]/;
const GENERIC_PERSON_RE = /(老者|老婦|中年男子|中年婦人|黑衣人|神秘人|陌生人|攤主|掌櫃|店主|商人|獵戶|農夫|乞丐)(.{0,10}?)(送|給你|遞給|叫住|攔住|對你說|向你|賣給你|欠你|承諾|塞給)/g;

export interface NarrationBlockInput {
  type?: string;
  actorName?: string;
  text: string;
  referencedFactIndexes?: number[];
}
export interface NarrationGuardOpts {
  presentNames?: string[];
  knownNames?: string[];
  playerName?: string;
  currentLocation?: string;
  knownLocations?: string[];
  knownItems?: string[];
}

interface FactNumber { value: number; index: number; len: number }
function factNumbers(fact: string): FactNumber[] {
  const out: FactNumber[] = [];
  for (const m of fact.matchAll(/\d+/g)) out.push({ value: Number(m[0]), index: m.index, len: m[0].length });
  for (const m of fact.matchAll(/[零一二兩三四五六七八九十百千萬]+/g)) {
    const n = parseCnNumber(m[0]);
    if (n !== null) out.push({ value: n, index: m.index, len: m[0].length });
  }
  return out;
}
const UNIT_SYNONYMS: Record<string, string[]> = {
  "丹藥": ["丹藥", "丹"], "療傷丹": ["療傷丹", "丹"], "回氣丹": ["回氣丹", "丹"],
  "聚氣丹": ["聚氣丹", "丹"], "築基丹": ["築基丹", "丹"], "丹": ["丹"],
  "符籙": ["符籙", "符"], "靈符": ["靈符", "符"], "符": ["符"],
  "%": ["%", "％"], "％": ["%", "％"],
};
// 數字+單位必須喺同一條所引用事實入面相鄰出現（歸因對位），
// 而且增減方向要同嗰條事實一致——事實寫不見 13 靈石，
// 敘事唔可以講得到十三靈石；事實寫受 13 傷害，唔可以講少了十三靈石。
function checkNumberClaim(
  cited: string[], value: number, unit: string, narration: string, at: number, span: number,
): string | null {
  const units = UNIT_SYNONYMS[unit] ?? [unit];
  const around = narration.slice(Math.max(0, at - 12), at + span + 8);
  if (/未少|沒少|未失|沒有少|未曾少/.test(around)) return null;
  const gainClaim = /得到|獲得|入手|賺到|賺了|多了|多出|獎勵|送給|贈給|賣出/.test(around);
  const lossClaim = /少了|不見|失去|花了|付了|被搶|被搜|扣了|賠了|消失|被拿走|被奪/.test(around);
  let pairFound = false;
  for (const fact of cited) {
    for (const tok of factNumbers(fact)) {
      if (tok.value !== value) continue;
      const window = fact.slice(Math.max(0, tok.index - 10), tok.index + tok.len + 10);
      if (!units.some((u) => window.includes(u))) continue;
      pairFound = true;
      const factWindow = fact.slice(Math.max(0, tok.index - 16), tok.index + tok.len + 10);
      const gainFact = /得到|獲得|入手|買入|賣出|賺|獎勵|回贈|戰利品|領悟|增加|升|\+/.test(factWindow);
      const lossFact = /不見|唔見|失去|少|花|付|扣|搜走|搶|賠|散落|藥費|酬謝|耗|消耗|減少|-|－/.test(factWindow);
      if (gainClaim && !lossClaim && gainFact) return null;
      if (lossClaim && !gainClaim && lossFact) return null;
      if (!gainClaim && !lossClaim) return null;
      if (gainClaim && lossClaim) return null;
    }
  }
  if (pairFound) return `敘事寫${unit}數字 ${value} 但增減方向與所引用事實相反（歸因錯誤）`;
  return `敘事寫${unit}數字 ${value}，但所引用事實冇呢筆數（其他事實有相同數字都唔算）`;
}

// ── 規則管線：每條具名規則獨立檢查，順序 = 違規輸出順序 ──────────
interface GuardCtx {
  cited: string[]; citedText: string; text: string;
  blockType: string | undefined; opts?: NarrationGuardOpts;
  present: Set<string>; known: string[]; playerName: string;
}
interface GuardRule { id: string; check: (c: GuardCtx) => string[] }

const GUARD_RULES: GuardRule[] = [
  { id: "absent-person", check: (c) => {
    // 已知 NPC 必須在場或喺所引用事實入面，唔准隔空作人出場。
    const out: string[] = [];
    for (const name of c.known) {
      if (name.length >= 2 && c.text.includes(name) && !c.present.has(name) && !c.citedText.includes(name)) {
        out.push(`敘事提及不在場人物「${name}」，所引用事實亦冇提及`);
      }
    }
    return out;
  } },
  { id: "new-person", check: (c) => {
    // 姓氏+稱謂 / 姓氏+名字+互動，唔在場、唔係已知、所引用事實冇提及即幻覺。
    const out: string[] = [];
    const exempt = (name: string): boolean =>
      name === c.playerName || c.present.has(name) || c.citedText.includes(name)
      || c.known.some((k) => k.includes(name) || name.includes(k));
    for (const m of c.text.matchAll(PERSON_TITLE_RE)) {
      const name = `${m[1]}${m[2]}`;
      if (!exempt(name)) out.push(`敘事作新人物「${name}」出場，但所引用事實冇呢個人`);
    }
    for (const m of c.text.matchAll(PERSON_NAME_RE)) {
      const given = m[2] ?? "";
      if (NAME_STOP.test(given)) continue;
      const name = `${m[1]}${given}`;
      if (name.length < 2 || exempt(name)) continue;
      out.push(`敘事作新人物「${name}」出場，但所引用事實冇呢個人`);
    }
    // 無人在場時，泛稱人物同玩家互動（送嘢/叫住/承諾）都係新人物事件。
    if (c.present.size === 0) {
      for (const m of c.text.matchAll(GENERIC_PERSON_RE)) {
        const who = m[1] ?? "";
        if (who && !c.citedText.includes(who)) {
          out.push(`敘事作新人物「${who}」與玩家互動，但所引用事實冇呢個人`);
        }
      }
    }
    return out;
  } },
  { id: "location-arrival", check: (c) => {
    // 抵達/進入其他已知地點，所引用事實要有移動入帳；單提及唔算。
    const out: string[] = [];
    for (const loc of c.opts?.knownLocations ?? []) {
      if (loc.length < 2 || loc === c.opts?.currentLocation || c.citedText.includes(loc)) continue;
      if (new RegExp(`(來到|抵達|進入|回到|走進|闖入)${loc}`).test(c.text)) {
        out.push(`敘事寫抵達「${loc}」，但所引用事實冇移動入帳`);
      }
    }
    return out;
  } },
  { id: "exact-internal", check: (c) => {
    // Exact 內部數值零容忍：真氣/氣血/HP/靈力/靈石 exact/好感/聲望/
    // 概率/傷害點數唔可以變成敘事或 NPC 口中嘅 exact 數字，就算同
    // facts 對得上都唔得——exact 數只喺系統面板/event block 引擎顯示。
    // NPC 知識邊界同理：陌生人唔知玩家身家真氣 exact。
    // 物品件數（三粒丹）係可觀察實物，唔在此限。
    const out: string[] = [];
    for (const [re, label] of EXACT_INTERNAL) {
      if (re.test(c.text)) out.push(`敘事講出${label}——exact 內部數值只能由引擎面板顯示，敘事只可講相對狀態`);
    }
    return out;
  } },
  { id: "observable-quantity", check: (c) => {
    // 可觀察物品數量+單位：逐筆對所引用事實（連中文數字、歸因、方向）。
    const out: string[] = [];
    const numUnitRe = new RegExp(`${NUM}\\s*(?:塊|枚|粒|顆|株|張|把|柄|件|瓶|盒)?\\s*(丹藥|療傷丹|回氣丹|聚氣丹|築基丹|靈草|草藥|符籙|靈符|層|階|丹|符)`, "g");
    for (const m of c.text.matchAll(numUnitRe)) {
      const n = m[1] ? parseCnNumber(m[1]) : null;
      if (n === null || !m[2]) continue;
      if ((m[2] === "層" || m[2] === "階") && !/(練氣|煉氣|築基|金丹|元嬰|化神|境界|修為)/.test(c.text.slice(Math.max(0, m.index - 8), m.index + m[0].length + 4))) continue;
      const v = checkNumberClaim(c.cited, n, m[2], c.text, m.index, m[0].length);
      if (v) out.push(v);
    }
    return out;
  } },
  { id: "item-transfer", check: (c) => {
    // 轉移/憑空出現/數量宣稱，所引用事實必須有嗰件物品；
    // 對白單純提及自己嘅嘢係風味唔擋；場景斷言新物品存在要擋。
    const out: string[] = [];
    const knownItems = c.opts?.knownItems ?? [];
    const seenItems = new Set<string>();
    for (const m of c.text.matchAll(ITEM_RE)) {
      const item = m[0];
      if (seenItems.has(item)) continue;
      const before = c.text.slice(Math.max(0, m.index - 14), m.index);
      const after = c.text.slice(m.index + item.length, m.index + item.length + 10);
      if (/劍氣|劍光|劍意|劍法|劍招|刀光/.test(c.text.slice(m.index, m.index + item.length + 2))) continue;
      const inCited = c.citedText.includes(item);
      const transfer = TRANSFER_CTX.test(before) || TRANSFER_CTX.test(after);
      const quantity = new RegExp(`${NUM}\\s*(把|柄|件|枚|顆|粒|株|張|瓶|盒)\\s*$`).test(before);
      const existence = EXIST_CTX.test(before) && c.blockType !== "dialogue";
      if ((transfer || quantity || existence) && !inCited) {
        seenItems.add(item);
        out.push(`敘事寫物品「${item}」轉移或出現，但所引用事實冇呢件物品入帳`);
      } else if (existence && !inCited && !knownItems.some((k) => k.includes(item))) {
        seenItems.add(item);
        out.push(`敘事斷言新物品「${item}」存在，但所引用事實冇提及`);
      }
    }
    return out;
  } },
  { id: "event-claims", check: (c) => {
    // 事件宣稱逐條對所引用事實，否定句唔係主張。
    const out: string[] = [];
    for (const rule of NARRATION_CLAIMS) {
      const m = c.text.match(rule.claim);
      if (!m || m.index === undefined) continue;
      const before = c.text.slice(Math.max(0, m.index - 4), m.index);
      if (/[未冇唔無不沒]/.test(before)) continue;
      if (!rule.factOk.test(c.citedText)) out.push(rule.label);
    }
    return out;
  } },
  { id: "mechanical-state", check: (c) =>
    /(真氣|氣血|靈力|聲望|好感度?|靈石)\s*([+＋\-－]|增加|減少|升至|降至|回復至|剩)/.test(c.text)
    || /(真氣|氣血|靈力|聲望|好感度?)\s*\d/.test(c.text)
    || /境界(提升|跌落|下降)/.test(c.text)
    || /(檢定|判定)(成功|失敗)/.test(c.text)
      ? ["敘事宣告機械狀態變化，數值只能由引擎卡片顯示"] : [] },
  { id: "player-agency", check: (c) =>
    /你(決定|選擇|同意|答應|承諾|感到|認為|不禁|只好|於是|心想|暗想)/.test(c.text)
      ? ["敘事替玩家做決定或代言情緒"] : [] },
  { id: "written-lint", check: (c) => lintWritten(c.text) },
];
export const GUARD_RULE_IDS = GUARD_RULES.map((r) => r.id);

const EXACT_INTERNAL: [RegExp, string][] = [
  [new RegExp(`${NUM}\\s*(?:塊|枚)?\\s*靈石`), "靈石 exact 數值"],
  [new RegExp(`靈石\\s*(?:只剩|剩下|剩|有|共|為)?\\s*${NUM}(?=[塊枚點，。；：、\\s」』）)]|$)`), "靈石 exact 數值"],
  [new RegExp(`${NUM}\\s*點?\\s*(?:真氣|氣血|靈力|法力|血量)`), "真氣/氣血 exact 數值"],
  [new RegExp(`(?:真氣|氣血|靈力|法力|血量|好感度?|聲望|心性|通緝度?)\\s*(?:只剩|剩下|剩|為|有|是|達|升至|降至)?\\s*${NUM}(?=[點，。；：、\\s」』）)]|$)`), "內部狀態 exact 數值"],
  [new RegExp(`${NUM}\\s*點傷害|傷害\\s*${NUM}`), "傷害 exact 數值"],
  [new RegExp(`${NUM}\\s*(?:%|％)|百分之${NUM}`), "百分比 exact 數值"],
  [new RegExp(`(?:概率|機率|勝率|命中率|成功率)\\s*(?:約|為|有|是)?\\s*${NUM}\\s*(?:%|％|成)?`), "概率 exact 數值"],
  [/(?:HP|hp)\s*(?:只剩|剩下|剩|為|是)?\s*\d|\d\s*(?:HP|hp)/, "HP exact 數值"],
  [/\d+\s*\/\s*\d+/, "狀態分數 exact 數值"],
];

function validateBlockText(cited: string[], text: string, blockType: string | undefined, opts?: NarrationGuardOpts): string[] {
  const ctx: GuardCtx = {
    cited, citedText: cited.join("\n"), text, blockType, opts,
    present: new Set(opts?.presentNames ?? []),
    known: opts?.knownNames ?? [],
    playerName: opts?.playerName ?? "長風",
  };
  return [...new Set(GUARD_RULES.flatMap((r) => r.check(ctx)))];
}


// 舊入口（單段文字對全部 facts）：保留俾既有測試同非 block 路徑。
export function validateNarration(
  facts: string[], narration: string, opts?: NarrationGuardOpts,
): string[] {
  return validateBlockText(facts, narration, undefined, opts);
}

// 逐 block 零容忍入口：每個 block 只可以講佢引用嗰幾條事實入面嘅
// 人物、物品、數字同事件。冇填引用、引用不存在編號、引用錯位，
// 全部係嚴重違規——重試一次帶清單，再唔得降級引擎模板。
export function validateNarrationBlocks(
  facts: string[], blocks: NarrationBlockInput[], opts?: NarrationGuardOpts,
): string[] {
  const violations: string[] = [];
  blocks.forEach((block, i) => {
    const label = `第${i + 1}個block`;
    const indexes = block.referencedFactIndexes;
    if (!indexes || indexes.length === 0) {
      violations.push(`${label}未填 referencedFactIndexes，無法對照事實`);
      return;
    }
    const bad = indexes.filter((idx) => !Number.isInteger(idx) || idx < 0 || idx >= facts.length);
    if (bad.length > 0) {
      violations.push(`${label}引用不存在的事實編號 ${bad.join("、")}`);
      return;
    }
    const cited = indexes.map((idx) => facts[idx] as string);
    for (const v of validateBlockText(cited, block.text, block.type, opts)) {
      violations.push(`${label}（引用事實 ${indexes.join("、")}）：${v}`);
    }
  });
  return violations;
}
