// 控制台模組（全 project DRE 2026-12-24 自 App.tsx monolith 拆出）：
// 交談/戰鬥 action bar 係劇情優先嘅精簡控制台，唔係按鈕牆——預設
// 一行主動作，進階撳咗先展開一層，揀完即收；自由輸入收埋，唔主動
// 彈鍵盤。App 只負責版面同狀態，控制台行為喺呢度獨立維護。
import { useState } from "react";
import type { api, ApiResponse } from "./api";

type Bundle = ApiResponse<typeof api, "getState">;
export type GameState = NonNullable<Bundle["state"]>;

export type PartId = "head" | "torso" | "arm_L" | "arm_R" | "leg_L" | "leg_R" | "dantian" | "meridian" | "artifact" | "mount";
export type ReactionId = "none" | "block" | "dodge" | "interrupt" | "counter" | "brace" | "pursue";
export const PART_LABELS: Record<PartId, string> = {
  head: "頭", torso: "軀幹", arm_L: "左手", arm_R: "右手", leg_L: "左腳",
  leg_R: "右腳", dantian: "丹田", meridian: "經脈", artifact: "法寶", mount: "坐騎",
};
export const PERSONALITY_LABELS: Record<string, string> = {
  arrogant: "狂妄", cautious: "謹慎", cunning: "陰險", berserk: "瘋狂",
};
const REACTION_DEFS: { id: ReactionId; label: string; cost: number }[] = [
  { id: "none", label: "保留", cost: 0 },
  { id: "block", label: "格擋", cost: 10 },
  { id: "dodge", label: "閃避", cost: 20 },
  { id: "interrupt", label: "打斷", cost: 30 },
  { id: "counter", label: "反擊", cost: 15 },
  { id: "brace", label: "穩住", cost: 25 },
  { id: "pursue", label: "追擊", cost: 15 },
];

export function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface2)]">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export type DialogueKindId = "persuade" | "deceive" | "threaten" | "bargain" | "probe"
  | "plead" | "confess" | "negotiate" | "smalltalk" | "leave";
export type DialogueOfferId = "none" | "stones10" | "stones30" | "herb" | "pill" | "promise";
const DIALOGUE_KINDS: { id: DialogueKindId; label: string; hint: string }[] = [
  { id: "smalltalk", label: "寒暄", hint: "拉近距離" },
  { id: "probe", label: "套話", hint: "打探情報" },
  { id: "persuade", label: "說服", hint: "講道理" },
  { id: "bargain", label: "討價", hint: "談條件" },
  { id: "negotiate", label: "談判", hint: "正式交涉" },
  { id: "confess", label: "示好", hint: "表白心意" },
  { id: "plead", label: "求饒", hint: "低聲下氣" },
  { id: "deceive", label: "欺騙", hint: "被識破有代價" },
  { id: "threaten", label: "威脅", hint: "可能翻臉" },
  { id: "leave", label: "告辭", hint: "結束交談" },
];

// 交談控制台：劇情優先。預設只出 3 個情境建議 + 更多/自由發言/告辭；
// 進階走兩步（先意圖、後話題），語氣/讓步收埋做可選修飾，揀完即收。
export function DialogueControls({ s, busy, onDialogue, onFreeInput }: {
  s: GameState; busy: boolean; onFreeInput: () => void;
  onDialogue: (args: {
    text: string; dialogueKind: DialogueKindId; dialogueTopic?: string;
    dialogueRisk: 0 | 1 | 2; dialogueOffer: DialogueOfferId; dialogueTarget: string;
  }) => void;
}) {
  const d = s.dialogue;
  const [layer, setLayer] = useState<"main" | "intent" | "topic" | "modifier">("main");
  const [kind, setKind] = useState<DialogueKindId>("probe");
  const [risk, setRisk] = useState<0 | 1 | 2>(1);
  const [offer, setOffer] = useState<DialogueOfferId>("none");
  if (!d) return null;
  const qty = (name: string) => s.inventory.find((i) => i.name === name)?.qty ?? 0;
  const offers: { id: DialogueOfferId; label: string; disabled: boolean }[] = [
    { id: "none", label: "無讓步", disabled: false },
    { id: "stones10", label: "靈石 10", disabled: s.stones < 10 },
    { id: "stones30", label: "靈石 30", disabled: s.stones < 30 },
    { id: "herb", label: "靈草 x3", disabled: qty("靈草") < 3 },
    { id: "pill", label: "丹藥一粒", disabled: qty("聚氣丹") + qty("療傷丹") < 1 },
    { id: "promise", label: "承諾幫忙", disabled: false },
  ];
  const kindLabel = (id: DialogueKindId) => DIALOGUE_KINDS.find((k) => k.id === id)?.label ?? id;
  const send = (k: DialogueKindId, topicId?: string) => {
    const t = d.topics.find((x) => x.id === topicId);
    setLayer("main");
    onDialogue({
      text: k === "leave" ? `向${d.npcName}告辭`
        : `與${d.npcName}${kindLabel(k)}${t ? `（${t.label}）` : ""}`,
      dialogueKind: k,
      dialogueTopic: topicId || undefined,
      dialogueRisk: risk,
      dialogueOffer: offer,
      dialogueTarget: d.npcId,
    });
  };
  // 情境建議：按耐心/未聊話題/可求助與否推薦，唔攤晒全部選項。
  const fresh = d.topics.filter((t) => !t.locked && !t.revealed)
    .sort((a, b) => a.tier - b.tier);
  const help = d.topics.find((t) => t.id === "help" && !t.locked && !t.revealed);
  const deal = d.topics.find((t) => t.id === "deal" && !t.locked && !t.revealed);
  type Rec = { label: string; run: () => void };
  const recs: Rec[] = [];
  if (d.patience <= 2) {
    recs.push({ label: "寒暄幾句，先緩和氣氛", run: () => send("smalltalk") });
  }
  if (fresh[0]) {
    const t = fresh[0];
    recs.push({ label: `打探「${t.label}」`, run: () => send("probe", t.id) });
  }
  if (help) recs.push({ label: "請他出手相助", run: () => send("persuade", help.id) });
  else if (deal) recs.push({ label: "談談交易優惠", run: () => send("bargain", deal.id) });
  if (d.customLines[0]) {
    const line = d.customLines[0];
    recs.push({
      label: line,
      run: () => onDialogue({
        text: line, dialogueKind: "smalltalk", dialogueRisk: risk,
        dialogueOffer: "none", dialogueTarget: d.npcId,
      }),
    });
  }
  if (recs.length < 3 && d.patience > 2) {
    recs.push({ label: "寒暄幾句，拉近距離", run: () => send("smalltalk") });
  }
  if (recs.length < 3 && fresh[1]) {
    const t = fresh[1];
    recs.push({ label: `問起「${t.label}」`, run: () => send("probe", t.id) });
  }
  const shownRecs = recs.slice(0, 3);
  const modifierLabel = [
    risk === 0 ? "溫和" : risk === 2 ? "強硬" : "",
    offer !== "none" ? offers.find((o) => o.id === offer)?.label ?? "" : "",
  ].filter(Boolean).join(" · ");

  return (
    <div className="mb-1.5" aria-label={`與${d.npcName}交談`}>
      {/* NPC 狀態一行：名字、身份、情緒、耐心條；內部數值唔攤出嚟 */}
      <div className="flex items-center gap-2 px-0.5 pb-1">
        <strong className="font-scroll text-[15px]">{d.npcName}</strong>
        <span className="truncate text-xs text-[var(--dim)]">{d.role}</span>
        {d.discount > 0 && <span className="shrink-0 text-xs text-[var(--gold)]">交易折扣 {d.discount}%</span>}
        {d.debt > 0 && <span className="shrink-0 text-xs text-[var(--seal)]">欠他 {d.debt} 靈石</span>}
        <span className="ml-auto flex shrink-0 items-center gap-2">
          <span className="text-xs font-semibold text-[var(--accent)]">{d.mood}</span>
          <span className="flex items-center gap-1 text-[11px] text-[var(--dim)]">
            耐心
            <span className="inline-block w-14"><Bar value={d.patience} max={d.patienceMax} color="var(--accent)" /></span>
          </span>
        </span>
      </div>

      {layer === "main" && (
        <>
          <div className="grid gap-1.5" role="group" aria-label="建議說法">
            {shownRecs.map((r, i) => (
              <button key={r.label} type="button" disabled={busy} onClick={r.run}
                className={`flex h-9 items-center rounded-xl border px-3.5 text-left text-[15px] font-medium disabled:opacity-50 ${i === 0
                  ? "border-[var(--accent)] bg-[var(--bg)]"
                  : "border-[var(--border)] bg-[var(--bg)]"}`}>
                {r.label}
              </button>
            ))}
          </div>
          <div className="mt-0.5 flex items-center" role="group" aria-label="其他交談方式">
            <button type="button" disabled={busy} onClick={() => setLayer("intent")}
              className="h-8 rounded-full px-3 text-sm font-medium text-[var(--dim)] disabled:opacity-50">
              更多說法
            </button>
            <button type="button" disabled={busy} onClick={onFreeInput}
              className="h-8 rounded-full px-3 text-sm font-medium text-[var(--dim)] disabled:opacity-50">
              自由發言
            </button>
            <button type="button" disabled={busy} onClick={() => send("leave")}
              className="ml-auto h-8 rounded-full px-3 text-sm font-medium text-[var(--dim)] disabled:opacity-50">
              告辭
            </button>
          </div>
        </>
      )}

      {layer === "intent" && (
        <>
          <div className="flex items-center pb-1.5">
            <button type="button" onClick={() => setLayer("main")}
              className="h-8 rounded-full px-2 text-sm text-[var(--dim)]">← 返回</button>
            <span className="text-sm font-semibold">想怎樣開口？</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="說法">
            {DIALOGUE_KINDS.map((k) => (
              <button key={k.id} type="button" disabled={busy}
                onClick={() => {
                  if (k.id === "leave") send("leave");
                  else { setKind(k.id); setLayer("topic"); }
                }}
                className={`h-11 rounded-xl border text-sm font-semibold disabled:opacity-50 ${k.id === "threaten" || k.id === "deceive"
                  ? "border-[var(--border)] bg-[var(--bg)] text-[var(--seal)]"
                  : "border-[var(--border)] bg-[var(--bg)]"}`}>
                {k.label}
              </button>
            ))}
          </div>
        </>
      )}

      {layer === "topic" && (
        <>
          <div className="flex items-center pb-1.5">
            <button type="button" onClick={() => setLayer("intent")}
              className="h-8 rounded-full px-2 text-sm text-[var(--dim)]">← 返回</button>
            <span className="text-sm font-semibold">{kindLabel(kind)}——談什麼？</span>
            <button type="button" onClick={() => setLayer("modifier")} aria-expanded={false}
              className="ml-auto h-8 rounded-full border border-[var(--border)] px-3 text-xs text-[var(--dim)]">
              語氣與讓步{modifierLabel ? `：${modifierLabel}` : ""}
            </button>
          </div>
          <div className="grid max-h-44 gap-1 overflow-y-auto pr-0.5" role="group" aria-label="話題">
            <button type="button" disabled={busy} onClick={() => send(kind)}
              className="flex h-10 shrink-0 items-center rounded-lg border border-[var(--accent)] bg-[var(--bg)] px-3 text-left text-sm font-semibold disabled:opacity-50">
              不指定話題，直接{kindLabel(kind)}
            </button>
            {d.topics.map((t) => (
              <button key={t.id} type="button" disabled={busy || t.locked}
                aria-label={`${t.label}：${t.hint}`}
                onClick={() => send(kind, t.id)}
                className="flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-left text-sm disabled:opacity-45">
                <span className="shrink-0 font-medium">{t.label}</span>
                <span className="truncate text-xs text-[var(--dim)]">
                  {t.locked ? "他不願再談這個" : t.revealed ? "聊過了" : t.hint}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {layer === "modifier" && (
        <>
          <div className="flex items-center pb-1.5">
            <button type="button" onClick={() => setLayer("topic")}
              className="h-8 rounded-full px-2 text-sm text-[var(--dim)]">← 返回話題</button>
            <span className="text-sm font-semibold">語氣與讓步（可選）</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="語氣">
            {([0, 1, 2] as const).map((r) => (
              <button key={r} type="button" aria-pressed={risk === r} disabled={busy}
                onClick={() => setRisk(r)}
                className={`h-9 rounded-full border px-3.5 text-sm font-medium disabled:opacity-50 ${risk === r
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                  : "border-[var(--border)] bg-[var(--bg)]"}`}>
                {r === 0 ? "溫和" : r === 1 ? "正常" : "強硬"}
              </button>
            ))}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5" role="group" aria-label="讓步">
            {offers.map((o) => (
              <button key={o.id} type="button" aria-pressed={offer === o.id}
                disabled={busy || o.disabled}
                onClick={() => setOffer(o.id)}
                className={`h-9 rounded-full border px-3.5 text-sm font-medium disabled:opacity-40 ${offer === o.id
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                  : "border-[var(--border)] bg-[var(--bg)]"}`}>
                {o.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// 戰鬥控制台：主動作一行；部位/反應/進階撳咗先展開一層，揀完即收；
// 反應窗口開咗先彈提示條，唔常駐按鈕牆。
export function CombatControls({ s, busy, selectedPart, onSelectPart, selectedReaction, onSelectReaction, onAct, onFreeInput }: {
  s: GameState; busy: boolean; onFreeInput: () => void;
  selectedPart: PartId; onSelectPart: (p: PartId) => void;
  selectedReaction: ReactionId; onSelectReaction: (r: ReactionId) => void;
  onAct: (text: string) => void;
}) {
  const c = s.combat;
  const [layer, setLayer] = useState<"main" | "more" | "parts" | "reaction">("main");
  if (!c) return null;
  const gauge = c.gauge ?? 0;
  const gaugeMax = c.gaugeMax ?? 100;
  const partIds = (Object.keys(PART_LABELS) as PartId[]).filter((id) => c.parts?.[id]);
  const windowOpen = (id: ReactionId): boolean => {
    if (id === "interrupt") return Boolean(c.enemyTelegraph);
    if (id === "pursue") return (c.combo ?? 0) >= 2;
    if (id === "brace") return (c.charge ?? 0) >= 2;
    if (id === "counter") return (c.enemyCombo ?? 0) >= 2 || Boolean(c.enemyTelegraph);
    return id === "block" || id === "dodge";
  };
  const stageLabel = (hp: number, maxHp: number) =>
    hp <= 0 ? "殘廢" : hp < maxHp * 0.2 ? "重創" : hp < maxHp * 0.5 ? "受損" : "完好";
  const partDetail = (id: PartId) => {
    const pt = c.parts?.[id];
    const knowledge = pt?.knowledge ?? 0;
    if (knowledge === 0) return "未知";
    if (knowledge === 1) return `疑似弱點 · ${stageLabel(pt?.hp ?? 1, pt?.max ?? 1)}`;
    return `${stageLabel(pt?.hp ?? 1, pt?.max ?? 1)}${pt?.oldWound ? " · 舊傷" : ""}`;
  };
  const act = (text: string) => { setLayer("main"); onAct(text); };
  const reactionLabel = REACTION_DEFS.find((r) => r.id === selectedReaction)?.label ?? "保留";
  // 窗口開咗先彈：推薦反應一撳即用，唔使開層。
  const windowRec: { id: ReactionId; text: string } | null =
    c.enemyTelegraph ? { id: "interrupt", text: "敵人正在蓄勢——打斷他" }
    : (c.combo ?? 0) >= 2 ? { id: "pursue", text: "連招已成——追擊" }
    : (c.charge ?? 0) >= 2 ? { id: "brace", text: "蓄勢已滿——穩住陣腳" }
    : null;
  const secondary: { label: string; text: string }[] = [
    { label: "心理戰", text: "嘲諷激怒他" },
    { label: "觀察弱點", text: "觀察弱點" },
    { label: "法寶", text: "催動法寶" },
    { label: "丹藥", text: "服用丹藥" },
    { label: "假裝投降偷襲", text: "假裝投降偷襲" },
    { label: "引他入陣", text: "引他入陣" },
    { label: "勸降", text: "勸他投降" },
    { label: "逃跑", text: "逃跑" },
    { label: "投降", text: "投降" },
  ];

  return (
    <div className="mb-1.5" aria-label="戰鬥操作">
      {layer === "main" && (
        <>
          {windowRec && selectedReaction !== windowRec.id && (
            <button type="button" disabled={busy || gauge < (REACTION_DEFS.find((r) => r.id === windowRec.id)?.cost ?? 0)}
              onClick={() => onSelectReaction(windowRec.id)}
              className="mb-1.5 flex h-10 w-full items-center justify-between rounded-xl border border-[var(--gold)] bg-[var(--surface2)] px-3.5 text-sm font-semibold disabled:opacity-50">
              <span>{windowRec.text}</span>
              <span className="text-xs text-[var(--gold)]">反應窗口</span>
            </button>
          )}
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="主動作">
            <button type="button" disabled={busy}
              onClick={() => act((c.brokenTurns ?? 0) > 0 ? "破防追擊" : "攻擊")}
              className="h-12 rounded-xl bg-[var(--seal)] text-[15px] font-bold text-white disabled:opacity-50">
              {(c.brokenTurns ?? 0) > 0 ? "破防追擊" : `攻擊${selectedPart !== "torso" ? `·${PART_LABELS[selectedPart]}` : ""}`}
            </button>
            <button type="button" disabled={busy} onClick={() => act("蓄勢")}
              className="h-12 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[15px] font-semibold disabled:opacity-50">
              蓄勢{(c.charge ?? 0) > 0 ? ` ${c.charge}` : ""}
            </button>
            <button type="button" disabled={busy} onClick={() => act("防禦回氣")}
              className="h-12 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[15px] font-semibold disabled:opacity-50">
              防守
            </button>
            <button type="button" disabled={busy} onClick={() => setLayer("more")}
              className="h-12 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[15px] font-semibold disabled:opacity-50">
              更多
            </button>
          </div>
          <div className="mt-1 flex items-center" role="group" aria-label="戰鬥設定">
            <button type="button" disabled={busy} onClick={() => setLayer("parts")} aria-expanded={false}
              className="h-9 rounded-full px-3 text-sm text-[var(--dim)] disabled:opacity-50">
              部位 · <span className="font-semibold text-[var(--text)]">{PART_LABELS[selectedPart]}</span>
            </button>
            <button type="button" disabled={busy} onClick={() => setLayer("reaction")} aria-expanded={false}
              className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm text-[var(--dim)] disabled:opacity-50">
              反應 · <span className="font-semibold text-[var(--text)]">{reactionLabel}</span>
              <span className="inline-block w-10"><Bar value={gauge} max={gaugeMax} color="var(--gold)" /></span>
            </button>
            <button type="button" disabled={busy} onClick={onFreeInput}
              className="ml-auto h-9 rounded-full px-3 text-sm text-[var(--dim)] disabled:opacity-50">
              自創招式
            </button>
          </div>
        </>
      )}

      {layer === "parts" && (
        <>
          <div className="flex items-center pb-1.5">
            <button type="button" onClick={() => setLayer("main")}
              className="h-8 rounded-full px-2 text-sm text-[var(--dim)]">← 返回</button>
            <span className="text-sm font-semibold">攻擊哪個部位？</span>
          </div>
          <div className="grid max-h-44 gap-1 overflow-y-auto pr-0.5" role="group" aria-label="目標部位">
            {partIds.map((id) => (
              <button key={id} type="button" aria-pressed={selectedPart === id} disabled={busy}
                onClick={() => { onSelectPart(id); setLayer("main"); }}
                className={`flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3 text-left text-sm disabled:opacity-50 ${selectedPart === id
                  ? "border-[var(--seal)] bg-[var(--bg)] font-bold"
                  : "border-[var(--border)] bg-[var(--bg)]"}`}>
                <span className="font-medium">{PART_LABELS[id]}</span>
                <span className="text-xs text-[var(--dim)]">{partDetail(id)}</span>
                {selectedPart === id && <span className="ml-auto text-xs text-[var(--seal)]">已選</span>}
              </button>
            ))}
          </div>
        </>
      )}

      {layer === "reaction" && (
        <>
          <div className="flex items-center pb-1.5">
            <button type="button" onClick={() => setLayer("main")}
              className="h-8 rounded-full px-2 text-sm text-[var(--dim)]">← 返回</button>
            <span className="text-sm font-semibold">出招時怎樣反應？</span>
            <span className="ml-auto flex items-center gap-1.5 text-[11px] text-[var(--dim)]">
              反應槽
              <span className="inline-block w-14"><Bar value={gauge} max={gaugeMax} color="var(--gold)" /></span>
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="反應窗口">
            {REACTION_DEFS.map((r) => {
              const open = windowOpen(r.id);
              const afford = gauge >= r.cost;
              return (
                <button key={r.id} type="button" aria-pressed={selectedReaction === r.id}
                  disabled={busy || !afford}
                  onClick={() => { onSelectReaction(r.id); setLayer("main"); }}
                  className={`h-12 rounded-xl border text-sm font-semibold disabled:opacity-40 ${selectedReaction === r.id
                    ? "border-[var(--gold)] bg-[var(--gold)] text-white"
                    : open && r.id !== "none"
                      ? "border-[var(--gold)] bg-[var(--surface2)]"
                      : "border-[var(--border)] bg-[var(--bg)]"}`}>
                  {r.label}
                  <span className="block text-[10px] font-normal opacity-75">
                    {r.cost > 0 ? `槽 ${r.cost}${open ? " · 時機到" : ""}` : "不用槽"}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {layer === "more" && (
        <>
          <div className="flex items-center pb-1.5">
            <button type="button" onClick={() => setLayer("main")}
              className="h-8 rounded-full px-2 text-sm text-[var(--dim)]">← 返回</button>
            <span className="text-sm font-semibold">其他手段</span>
          </div>
          <div className="grid max-h-48 grid-cols-3 gap-1.5 overflow-y-auto pr-0.5" role="group" aria-label="其他戰鬥手段">
            {s.skills.filter((sk) => sk.power > 0).map((sk) => {
              const cd = c.cooldowns?.[sk.id] ?? 0;
              return (
                <button key={sk.id} type="button" disabled={busy || cd > 0 || s.lingli < sk.cost}
                  onClick={() => act(`施展${sk.name}`)}
                  className="h-11 rounded-xl bg-[var(--accent)] px-1 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-40">
                  {sk.name}
                  <span className="block text-[10px] font-normal opacity-80">{cd > 0 ? `冷卻 ${cd}` : `靈力 ${sk.cost}`}</span>
                </button>
              );
            })}
            {(s.customMoves ?? []).map((m) => (
              <button key={m} type="button" disabled={busy} onClick={() => act(m)}
                className="h-11 truncate rounded-xl border border-[var(--gold)] bg-[var(--bg)] px-2 text-sm font-semibold text-[var(--gold)] disabled:opacity-50">
                {m}
              </button>
            ))}
            {secondary.map((a) => (
              <button key={a.label} type="button" disabled={busy} onClick={() => act(a.text)}
                className="h-11 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-1 text-sm font-medium disabled:opacity-50">
                {a.label}
              </button>
            ))}
            <button type="button" disabled={busy || Boolean(c.trumpUsed)}
              onClick={() => act("揭底牌全力一擊")}
              className="h-11 rounded-xl border border-[var(--seal)] bg-[var(--bg)] px-1 text-sm font-bold text-[var(--seal)] disabled:opacity-40">
              {c.trumpUsed ? "底牌已揭" : "揭底牌"}
              <span className="block text-[10px] font-normal opacity-75">一戰一次</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
