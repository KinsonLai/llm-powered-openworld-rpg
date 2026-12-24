# LLM-Powered Openworld RPG

修仙開放世界 RPG：2D 俯視地圖親身探索、動態生成世界、每個 NPC 有完整獨立記憶，
戰鬥同交談保留極高自由度（自定招式、自由發言）。

Repo：<https://github.com/KinsonLai/llm-powered-openworld-rpg>

## 架構：engine-first

鐵律：**所有規則裁決留喺 deterministic engine，LLM 只係敘事同翻譯層。**

```
┌──────────────────────────────────────────────┐
│ Presentation（client/）                       │
│  2D 地圖（Canvas chunk 烘焙 + sprite pool）    │
│  交談/戰鬥控制台、文字模式 fallback             │
└──────────────────┬───────────────────────────┘
                   │ typed actions（Command）
┌──────────────────▼───────────────────────────┐
│ Engine（server/src/）                         │
│  engine.ts    裁決管線（唯一改 state 入口）    │
│  combat.ts    戰鬥：部位/破防/連招/反應槽      │
│  dialogue.ts  交談：意圖/底線/知識邊界         │
│  persona.ts   人物：decision policy/faces/voice│
│  npc.ts       NPC 獨立記憶/技能/agenda         │
│  world2d.ts   chunk seed 生成/壓力場/日程/尋路 │
│  systems.ts   經濟守恆/recipe/市場            │
│  evolution.ts 交易所 order book/DSL 沙盒       │
│  guard.ts     fact guard（敘事唔准作事實）     │
│  deepseek.ts  DeepSeek 敘事接口（可選）        │
└──────────────────┬───────────────────────────┘
                   │
              SQLite（存檔，只存 delta）
```

- 玩家講乜都唔會直接變事實：宣稱、注入、作數字全部俾 parser + guard 擋。
- 世界由 seed 確定性生成（chunk 懶展開、壓力場合理性），存檔只存改動 delta。
- NPC 親歷/聽聞/推測三層記憶嚴格隔離；新 NPC 即時建完整 mind。
- LLM（DeepSeek 或平台 inference）只寫敘事，fact guard 逐 block 驗證，
  違規重試一次，再唔得降級引擎模板——幻覺唔出街。

## 本地跑（PC）

需要 [Bun](https://bun.sh) 1.3+。

```bash
git clone https://github.com/KinsonLai/llm-powered-openworld-rpg.git
cd llm-powered-openworld-rpg
bun install
cp .env.example .env   # 本地自架 server 層讀 DEEPSEEK_API_KEY（可選）
bun run test           # 全部 engine tests
bun run typecheck
```

### 關於 Muse Space 依賴

呢個 project 原生係 Muse web artifact（TypeScript Space）：
`@hatch/space-sdk` 提供 actions runtime、DB、client bundling，
喺 Muse 入面直接 build/audit/ship。`package.json` 入面兩個 `file:` 依賴
（`@hatch/space-sdk`、`lucide-react`）係 Muse 環境嘅本地路徑；
喺 PC 上：

- **Engine + tests 完全獨立**：`server/src/`（除 `actions.ts`）同 `tests/`
  唔依賴 SDK，`bun run test` 即跑，呢個係遊戲核心。
- **完整 UI** 要 Muse Space runtime；或者將 `lucide-react` 換返 npm 版
  （`bun add lucide-react`）再自己接一個薄 server 層行 `actions.ts` 嘅
  handler（actions 本身係純函數 + zod schema，DB 係 drizzle + SQLite）。

## Tests

```bash
bun run test              # 全部 suite
bun tests/world2d.ts      # 2D 世界：chunk 確定性/壓力場/尋路/日程/建築內部
bun tests/engine-fuzz.ts  # 對抗回歸：作弊/注入/fact guard
bun tests/combat.ts       # 戰鬥 Monte Carlo 平衡
bun tests/dialogue.ts     # 交談底線/知識邊界
bun tests/npc-memory.ts   # NPC 記憶隔離
```

每個 suite 逐項輸出證據數字，失敗 exit 1。

## 環境變數

見 `.env.example`。DeepSeek key 只經環境變數或 Muse 空間入面嘅
加密儲存，**永遠唔入 repo**。存檔（`app.db`）含私人遊戲數據，
已列入 `.gitignore`，唔好 commit。

## 玩法

- **地圖模式**（預設）：點撳地面/搖桿/WASD 行走，雙指 pinch 縮放，行近 NPC 互動，
  行近建築門口可入室內（堂屋/舖頭/講堂/小屋，互動點+在場 NPC），
  建築開舖/交易所，野外種植建造狩獵；戰鬥撳敵人部位選目標。
- **文字模式**：完整劇情閱讀 + 自由輸入，同一引擎同一存檔。
- 開局可自訂（模板/命格/同行者），多存檔獨立。
