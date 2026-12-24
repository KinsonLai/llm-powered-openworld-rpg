# DRE Harvest（2026-12-24）— 全 project 行為規格蒸餾

主人指令：「人物對話個性有大問題，dre+clean review 重新整過，成個 project 都要。」
設計來源：`~/workspace/xiu-xian-rpg-combat/PERSONALITY-DRE.md`（clean review）+ MASTER-DESIGN 等。

## Harvest 證據
- Oracle tests（改前全綠，改後必須唔退步）：engine-fuzz 110、systems、evolution、combat、dialogue、upgrade、deepseek。
- 主人投訴清單（bug 唔入規格，入 regression）：
  1. 敘事幻覺代收靈石「替你收著，問過才知」→ fact guard 逐 block 對引用、代收/欠債/承諾 claim 全擋。
  2. Narrator 講 exact 真氣/身家 → exact 數值零容忍，陌生人唔知玩家身家。
  3. 同行者石頭靜靜雞消失 → relocatePlayer 統一移動、同行跟隨/去向痕跡。
  4. 戰鬥無聊等 LLM → combat engine 即時結算、異步敘事、部位/反應/按鈕優先唔彈鍵盤。
  5. 交談降智（陸青崖寒暄冷笑、示好翻臉、重複身份、雙重拒絕、洩露 agenda）→ 比例化裁決 + 引擎定稿唯一對白。
  6. UI 按鈕牆遮劇情 → 底部精簡 action bar、兩步流程、狀態一行。
  7. 人物個性表徵錯（本輪病根）：標籤 scalar、四儀表情緒、模板主生成、意圖向量無 agenda、LLM 無約束潤色。

## 逐 core 裁決（destruct vs retain-as-oracle）
| Core | 裁決 | 理由 |
|---|---|---|
| 人物個性/對白生成 | **Destruct 重建** | 表徵層錯：形容詞 scalar 唔係行為生成器；模板池係句子類型唔係說話行為；冇 agenda 被玩家牽住走 |
| 交談裁決數值（底線/知識邊界/耐心/信任預算） | Retain | 已係 deterministic oracle，tests 證明擋策反/套話/刷討價；數值退居「關係記帳」，唔再直接驅動對白措辭 |
| 戰鬥 engine | Retain | Monte Carlo 平衡達標、結算 <1ms、自由輸入向量映射 |
| 經濟/動態 tab/交易所 | Retain | 守恆、飽和、order book tests 全過 |
| 世界生成/秘境/錨點 | Retain | seed 區域 + 壓力場 tests 全過 |
| 敘事 fact guard | Retain + 擴 | 逐 block 引用對照已零容忍；本輪加 persona validator 對引擎對白把關 |
| UI 控制台 | Retain | 已按投訴重做，劇情優先 |
| 存檔/揚海私聊/DeepSeek 接口 | Retain，零改動 | 主人存檔唔郁；私聊廣東話獨立 |

盲目重寫已驗證 core 係破壞 oracle，唔係 DRE。DRE 拆嘅係補丁纏身同表徵錯誤嗰層。

## Reconstruct（本輪）
新 `server/src/persona.ts`：個性 = decision policy + faces + voice + values 衝突裁決 + agenda。
- CharacterCard：lifeRole（使者/長老/商人/醫修/散修/同行/村民…由身份推導，具名 NPC 有專卡）、values 排序+衝突規則、drive/agenda、bottomLines、voice（自稱/register/口頭禪/禁區）。
- Face：關係定位（陌生/相識/親近/敵對/居高）決定語氣、披露上限、耐心——取代四儀表直接驅動措辭。
- Decision：policy if-then 定 speech act + stance + agendaMove（推進自己目標/反價/轉移/收線），意圖只係輸入信號。
- Compose：voice 約束下組合生成（開場定位 + act 理由 + agenda 收尾），模板池同 archetype 標籤生成路徑刪除。
- Validate：exact 數、現代詞、權力倒置、情緒升級、長度——違規跌返最小骨架句。
- LLM 敘事 prompt 改收 persona constraint block（values/face/voice），唔再收標籤 scalar。

## Differential
- 舊 tests 全跑唔退步 + 新 `tests/persona-dre.ts` oracle rubric（≥30 情境：speech act、唔降智、唔洩露、唔 exact、唔重複、agenda 推進、face 差異、values 衝突）。
- 主人投訴情境逐項重放（陸青崖五情境 + 威脅兩段 + 寒暄/示好唔翻臉）。

## Differential 數字（2026-12-24 實測）
- 舊套件：engine-fuzz 110/110、dialogue 全過、combat 全過（Monte Carlo：軀幹 73.2%/7.5 回合 vs 砍腳 53.7% vs 砍頭 52.8%，神器全準備打金丹約一成）、systems 全過、evolution 全過（分歧 61–68%）、upgrade 全過、deepseek ALL PASS。零退步。
- 新 oracle：tests/persona-dre.ts 24/24；90 情境 rubric 掃描（5 NPC × 6 意圖 × 3 結果）exact=0、拒絕升級=0、洩露=0、validator 違規=0；69/90 情境有 agendaMove。
- 投訴重放：陸青崖寒暄疏離唔冷笑、示好界線唔翻臉、套勢力動向反問封頂、借靈石交易框架、策反警覺俾台階、凡人威脅先警告再犯先出手；代收幻覺句/示好受死句/使者求饒句被 persona validator 擋。
- 手機 UI：audit mobile 390px 無溢出、交談 action bar 建議說法可見（probe 實測）。
- 未達標老實講：裁決數值（信任/好感記帳）保留做關係帳本同底線 oracle，唔再驅動措辭；face 定位主導語氣/披露/情緒標籤。戰鬥/經濟/世界 core 經 harvest 裁決 retain-as-oracle，冇盲重寫——若主人要連已驗證 core 都拆掉重砌，係另一個大工程，要先定 oracle 再逐 core 換。

## 全 project DRE 第二輪（2026-12-24，主人：「成個 project 都要」）

上一輪只重建人物對話層，唔夠。今輪逐 core harvest 後真拆補丁纏身層，
已驗證數值 core 用數字證明保留，唔一句帶過。

### Oracle 基準（開工前實測，改後全套重跑）
| Suite | 斷言 | 關鍵數字 |
|---|---|---|
| engine-fuzz | 110/110 | 作弊 11 項零狀態變化、200 回合長跑零守恆誤觸 |
| systems | 54 ✅ | 交易所操縱淨蝕、價格 ±10% clamp、tab 上限歸檔 |
| evolution | 42 ✅ | 三 bot 300 回合分歧 60–68%、注入 8/8 擋、price-time 撮合 |
| combat | 30 ✅ | 結算 avg 0.71ms p95 1.92ms；凡人打築基 0.0%（n=500）；神器全準備打金丹 10.8%（n=1000）；同境界 8.2 回合；砍腳 53.7%/砍頭 52.8% < 軀幹 73.2% |
| dialogue | 33 ✅ | 底線 score46<floor78 硬擋（好感信任 95 照拒）；欺騙識破 20/20；討價 7 輪截停 |
| persona-dre | 24/24 | 90 情境 rubric exact/升級/洩露/validator 全零 |
| upgrade | 67 ✅ | 多存檔/揚海三檔/遷移備份 |
| deepseek | 11 ✅ | 請求格式/401/加密往返 |

### 逐 core 裁決與執行
| Core | 拆（destruct） | 保留（retain-as-oracle）+ 證據 |
|---|---|---|
| Kernel primitive（全 core 共用） | **真拆重建** `server/src/kernel.ts`：clamp 四份（clamp/clampC/clampD/engine 本地）、FNV hashStr 兩份（dialogue/persona）、RNG 兩套散落、中文數字兩套、round2——全部刪重複統一唯一來源 | 算法逐字保留，golden differential 證明 rngFrom/hash/parseQty/engine 回合序列改前改後逐字一致（存檔 RNG canon 唔受影響） |
| 敘事 guard | **真拆重建** `server/src/guard.ts`：由 6830 行 engine monolith 拆出（書面語層+fact guard），validateBlockText 一舊函數重構成 10 條具名規則管線（absent-person/new-person/location-arrival/exact-internal/observable-quantity/item-transfer/event-claims/mechanical-state/player-agency/written-lint），順序即違規輸出順序 | 規則內容保留：fuzz 110 全過 + 代收原句 3 違規逐字一致；拆嘅係纏身位置同結構，唔係已驗證嘅零容忍語義 |
| UI 控制台 | **真拆** `client/src/controls.tsx`：交談/戰鬥控制台+部位反應定義+Bar 由 App.tsx 2682 行 monolith 拆出 469 行，App 瘦到 2228 行 | 行為保留：預設 3 建議（slice(0,3)）、兩步流程、autoFocus 只剩改存檔名、自由輸入撳開先 focus——differential 源碼證據 + audit 手機截圖 |
| 戰鬥數值 | primitive 改食 kernel（clamp 統一） | 保留公式：MC 數字見上（0.0%/10.8%/8.2 回合/防單一最優），結算 <1ms；盲重寫只會破壞平衡 oracle |
| 交談/個性 | primitive 改食 kernel（clamp/fnv01 統一，刪 dialogue+persona 各自 hashStr） | 保留裁決+persona policy：底線硬擋、識破 20/20、90 情境 rubric 全零 |
| 經濟 recipe/交易所 | hash/rng/clamp/round2 改食 kernel | 保留守恆/飽和/order book：systems 54 + evolution 42 全過，操縱淨蝕、clamp 數字見 suite |
| 世界 seed/秘境 | hash01/rng 改食 kernel | 保留 seed 區域+壓力場：分歧 60–68%、seed 確定性 differential 抽查一致 |
| 存檔/揚海/DeepSeek | 唔拆 | upgrade 67 + deepseek 11 全過；主人存檔零改動、無 schema 變更 |

### Differential（tests/dre-differential.ts，15 項）
- Golden：rngFrom 五值、hash32/hash01、parseQty、engine 五回合序列——改前實測值逐字鎖死。
- 投訴七項逐項重放清零：代收原句 3 違規擋、exact 真氣身家擋、石頭跟隨到鎮、戰鬥同步結算毫秒級唔等 LLM、陸青崖三情境唔降智唔翻臉、交談預設 3 建議、鍵盤唔自動彈。
- 逐 core 抽查：經濟買入扣帳 500→475、世界 seed 兩次生成一致、guard 10 規則齊全、UI 模組行數。

### 未達標老實講
- engine.ts 仍有 6400+ 行（裁決管線/adjudicateCore/動態 tab/worldTick 未再拆）：呢啲係單一 state 入口嘅原子交易，拆散會破壞守恆驗證同回朔一致性；今輪拆嘅係可獨立成層嘅 guard/kernel/UI。下一步若要拆 engine，要先為 adjudicateCore 各 intent 建 per-intent oracle 再逐個搬。
- 戰鬥/經濟/世界數值 core 保留唔係偷懶：MC 同守恆數字證明佢哋達標，DRE 拆表徵錯誤同補丁纏身，唔拆已驗證 oracle。
