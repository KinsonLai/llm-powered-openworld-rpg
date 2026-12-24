import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OneScreen } from "@hatch/space-sdk/client";
import {
  Backpack, BookOpen, ChevronDown, Clock, Coins, Copy, Heart, HeartPulse,
  Lightbulb, Map as MapIcon, Pencil, Plus, RotateCcw, Save, ScrollText,
  Send, Shield, Sparkles, Swords, Trash2, User, X, Zap,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import {
  AGE_BANDS, DIFFICULTIES, FLAWS, GUIDANCES, PACES, PATHS, PERSONALITIES,
  PRESETS, RESOURCES, ROOT_TIERS, STYLES, TALENTS, TEMPLATES, TONES, YANGHAI_MODES,
  defaultPackage, templateOf, validatePackage, yanghaiModeLabel,
  type StartPackage, type YanghaiMode,
} from "../../server/src/catalog";

const FIELDS = actionFields<typeof Actions>();
import heroImg from "./assets/hero.webp";
import { Bar, CombatControls, DialogueControls, PERSONALITY_LABELS, type DialogueKindId, type DialogueOfferId, type PartId, type ReactionId } from "./controls";
import { MapView } from "./MapView";

type Bundle = ApiResponse<typeof api, "getState">;
type GameState = NonNullable<Bundle["state"]>;
type Turn = Bundle["turns"][number];
type Block = NonNullable<Turn["blocks"]>[number];
type SaveMeta = Bundle["saves"][number];
type Tab = "story" | "char" | "bag" | "world" | "systems" | "yanghai";
type View = "game" | "saves" | "newgame";

const TABS: { id: Tab; label: string; Icon: typeof BookOpen }[] = [
  { id: "story", label: "劇情", Icon: BookOpen },
  { id: "char", label: "角色", Icon: User },
  { id: "bag", label: "背包", Icon: Backpack },
  { id: "world", label: "世界", Icon: MapIcon },
  { id: "systems", label: "系統", Icon: Coins },
  { id: "yanghai", label: "揚海", Icon: Heart },
];
const REALM_LABELS = ["凡人", "煉氣一層", "煉氣二層", "煉氣三層"];

function effectiveCompanionLabel(
  template: (typeof TEMPLATES)[number] | undefined,
  companion: StartPackage["companion"], mode: YanghaiMode,
): string {
  if (mode === "companion") return "揚海";
  if (mode === "solo" || companion === "solo") return "獨行";
  if (mode === "private" && template?.id === "sect" && companion === "default") return "獨行";
  return companion === "alternate" ? (template?.companionAlt.name ?? "同行者") : (template?.companionDefault.name ?? "同行者");
}

function relativeTime(ts: number): string {
  if (!ts) return "從未遊玩";
  const diff = Date.now() - ts;
  if (diff < 60_000) return "剛剛";
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)} 分鐘前`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} 小時前`;
  return `${Math.floor(diff / 86400_000)} 日前`;
}


function BlockView({ block }: { block: Block }) {
  if (block.kind === "combat_template") {
    return (
      <div className="rounded-xl border border-[var(--seal)] bg-[var(--surface)] px-3.5 py-2.5">
        <p className="font-scroll text-[17px] font-bold leading-7 text-[var(--seal)]">{block.text}</p>
      </div>
    );
  }
  if (block.kind === "narration_pending") {
    return <p className="text-xs text-[var(--dim)] breathe">{block.text ?? "敘事補寫中，不用等，可以繼續。"}</p>;
  }
  if (block.kind === "dialogue_template") {
    return (
      <div className="max-w-[88%]">
        <p className="mb-0.5 text-[13px] font-semibold leading-5 text-[var(--accent)]">{block.actorName ?? "人物"}</p>
        <div className="rounded-2xl rounded-bl-sm border border-[var(--accent)] bg-[var(--surface)] px-3.5 py-2">
          <p className="font-scroll text-[16px] leading-6">「{block.text}」</p>
        </div>
      </div>
    );
  }
  if (block.type === "scene") {
    return (
      <div className="border-l-2 border-[var(--border)] bg-[var(--surface)] px-3.5 py-3">
        {(block.text ?? "").split(/\n+/).map((para, i) => (
          <p key={i} className="font-scroll text-[16px] leading-8">{para}</p>
        ))}
      </div>
    );
  }
  if (block.type === "dialogue") {
    return (
      <div className="max-w-[88%]">
        <p className="mb-1 text-[13px] font-semibold text-[var(--accent)]">{block.actorName ?? "人物"}</p>
        <div className="rounded-2xl rounded-bl-sm bg-[var(--surface)] px-3.5 py-2.5">
          <p className="font-scroll text-[16px] leading-7">「{block.text}」</p>
        </div>
      </div>
    );
  }
  if (block.type === "action") {
    const long = (block.text ?? "").length > 24;
    return (
      <p className={`text-[15px] leading-7 ${long ? "pl-4 text-[var(--dim)]" : ""}`}>
        <strong className="font-bold">{block.actorName ?? "人物"}</strong>
        <span className={long ? "" : "italic"}> {block.text}</span>
      </p>
    );
  }
  if (block.type === "event") {
    return (
      <section aria-label={block.title ?? "事件"} className="rounded-xl border border-[var(--gold)] bg-[var(--surface)] px-3.5 py-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--gold)]">
          <ScrollText size={14} />事件
        </p>
        {block.title && <p className="mt-0.5 font-scroll text-base font-bold">{block.title}</p>}
        {(block.text ?? "").split(/\n+/).map((line, i) => (
          <p key={i} className="mt-1 text-sm leading-6 text-[var(--dim)]">{line}</p>
        ))}
      </section>
    );
  }
  if (block.kind === "meta") {
    return <p className="text-right text-[11px] tabular-nums text-[var(--dim)]">{block.text}</p>;
  }
  return (
    <section aria-label={block.title ?? "狀態"} className="rounded-xl bg-[var(--surface2)] px-3.5 py-2.5">
      {block.title && <p className="text-xs font-semibold text-[var(--dim)]">{block.title}</p>}
      {block.rows && block.rows.length > 0 ? (
        <dl className="mt-1 space-y-0.5">
          {block.rows.map((row, i) => (
            <div key={i} className="flex items-baseline justify-between gap-2 text-sm">
              <dt className="text-[var(--dim)]">{row.label}</dt>
              <dd className="tabular-nums">
                {row.before && <span className="text-[var(--dim)]">{row.before} → </span>}
                <span className="font-semibold">{row.after}</span>
                {row.delta && (
                  <span className={`ml-1.5 ${row.delta.startsWith("+") ? "text-[var(--accent)]" : "text-[var(--seal)]"}`}>
                    {row.delta}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        (block.text ?? "").split(/\n+/).map((line, i) => (
          <p key={i} className="mt-1 text-sm leading-6">{line}</p>
        ))
      )}
    </section>
  );
}

function StatusStrip({ s, saveName, onSaves }: { s: GameState; saveName: string; onSaves: () => void }) {
  return (
    <header className="shrink-0 border-b border-[var(--border)] bg-[var(--surface)] px-3 pb-1.5 pt-safe">
      <div className="mx-auto w-full max-w-3xl">
        <div className="flex items-baseline justify-between gap-2 pt-1.5">
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="font-scroll text-lg font-black">{s.playerName}</span>
            <span className="shrink-0 rounded bg-[var(--seal)] px-1.5 py-0.5 text-xs font-bold text-white">{s.realm}</span>
            <button type="button" onClick={onSaves} aria-label="存檔管理"
              className="flex min-w-0 items-center gap-1 truncate text-xs text-[var(--dim)]">
              <Save size={13} className="shrink-0" />
              <span className="truncate">{saveName}</span>
              <ChevronDown size={13} className="shrink-0" />
            </button>
          </div>
          <div className="shrink-0 text-xs text-[var(--dim)]">
            {s.locationName} · 第{s.day}日 {s.hour}
          </div>
        </div>
        <div className="mt-1.5 flex items-center gap-3 text-xs text-[var(--dim)]">
          <span className="flex flex-1 items-center gap-1.5">
            <Zap size={13} className="shrink-0 text-[var(--accent)]" />
            <Bar value={s.qi} max={s.maxQi} color="var(--accent)" />
            <span className="tabular-nums">{s.qi}/{s.maxQi}</span>
          </span>
          <span className="flex flex-1 items-center gap-1.5">
            <HeartPulse size={13} className="shrink-0 text-[var(--seal)]" />
            <Bar value={s.hp} max={s.maxHp} color="var(--seal)" />
            <span className="tabular-nums">{s.hp}/{s.maxHp}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1 tabular-nums">
            <Coins size={13} className="text-[var(--gold)]" />{s.stones}
          </span>
        </div>
      </div>
    </header>
  );
}

interface SaveOps {
  onSwitch: (id: number) => void;
  onRename: (id: number, name: string) => void;
  onDuplicate: (id: number) => void;
  onDelete: (id: number) => void;
  onRestore: (id: number) => void;
  onPurge: (id: number) => void;
  busy: boolean;
}

function SaveCard({ meta, ops, trashed }: { meta: SaveMeta; ops: SaveOps; trashed?: boolean }) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(meta.name);
  const [confirm, setConfirm] = useState<"" | "delete" | "purge">("");
  return (
    <li className="rounded-2xl bg-[var(--surface)] px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <button type="button" disabled={ops.busy || trashed} onClick={() => ops.onSwitch(meta.id)}
          aria-label={`開啟存檔 ${meta.name}`} className="min-w-0 flex-1 text-left disabled:opacity-70">
          <p className="truncate font-scroll text-lg font-bold">{meta.name}</p>
          <p className="mt-0.5 text-sm text-[var(--dim)]">
            {meta.playerName} · {meta.realm} · {meta.locationName} · 第{meta.day}日{meta.hour}
          </p>
          <p className="mt-0.5 truncate text-sm text-[var(--dim)]">{meta.summary}</p>
          <p className="mt-0.5 text-xs text-[var(--dim)]">揚海設定：{yanghaiModeLabel(meta.yanghaiMode)}</p>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--dim)]">
            {meta.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-[var(--surface2)] px-2 py-0.5 font-semibold">{tag}</span>
            ))}
            <span>最後遊玩：{relativeTime(meta.lastPlayedAt)}</span>
            {trashed && meta.deletedAt && (
              <span>將於 {new Date(meta.deletedAt + 7 * 86400_000).toLocaleDateString()} 自動清除</span>
            )}
          </p>
        </button>
      </div>
      {renaming ? (
        <form className="mt-2 flex gap-2" onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) { ops.onRename(meta.id, name.trim()); setRenaming(false); }
        }}>
          <input {...FIELDS.renameSave.name} aria-label="存檔名稱" value={name} autoFocus
            onChange={(e) => setName(e.target.value)}
            className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base outline-none focus:border-[var(--accent)]" />
          <button type="submit" className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2 font-semibold text-[var(--on-accent)]">儲存</button>
          <button type="button" onClick={() => setRenaming(false)}
            className="shrink-0 rounded-full border border-[var(--border)] px-3.5 py-2">取消</button>
        </form>
      ) : confirm ? (
        <div className="mt-2 rounded-xl bg-[var(--surface2)] px-3.5 py-2.5 text-sm">
          <p>{confirm === "delete"
            ? `把「${meta.name}」移入回收站？歷史與私聊會一併移入，7 日內可復原。`
            : `永久刪除「${meta.name}」？歷史與私聊將一併刪除，無法復原。`}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={ops.busy}
              onClick={() => { if (confirm === "delete") ops.onDelete(meta.id); else ops.onPurge(meta.id); setConfirm(""); }}
              className="rounded-full bg-[var(--seal)] px-4 py-2 font-semibold text-white disabled:opacity-50">
              {confirm === "delete" ? "移入回收站" : "永久刪除"}
            </button>
            <button type="button" onClick={() => setConfirm("")}
              className="rounded-full border border-[var(--border)] px-4 py-2">取消</button>
          </div>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {!trashed && (
            <>
              <button type="button" onClick={() => { setName(meta.name); setRenaming(true); }}
                className="flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-sm">
                <Pencil size={14} />改名
              </button>
              <button type="button" disabled={ops.busy} onClick={() => ops.onDuplicate(meta.id)}
                className="flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-sm disabled:opacity-50">
                <Copy size={14} />複製
              </button>
              <button type="button" onClick={() => setConfirm("delete")}
                className="flex items-center gap-1 rounded-full border border-[var(--seal)] px-3 py-1.5 text-sm text-[var(--seal)]">
                <Trash2 size={14} />刪除
              </button>
            </>
          )}
          {trashed && (
            <>
              <button type="button" disabled={ops.busy} onClick={() => ops.onRestore(meta.id)}
                className="flex items-center gap-1 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50">
                <RotateCcw size={14} />復原
              </button>
              <button type="button" onClick={() => setConfirm("purge")}
                className="flex items-center gap-1 rounded-full border border-[var(--seal)] px-3 py-1.5 text-sm text-[var(--seal)]">
                <Trash2 size={14} />永久刪除
              </button>
            </>
          )}
        </div>
      )}
    </li>
  );
}

function ChipRow({ label, options, value, onPick }: {
  label: string; options: { id: string; label: string }[]; value: string;
  onPick: (id: string) => void;
}) {
  return (
    <div className="mt-3">
      <p className="text-sm font-semibold">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onPick(o.id)}
            className={`rounded-full px-3.5 py-2 text-sm ${value === o.id
              ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]"
              : "border border-[var(--border)] bg-[var(--bg)]"}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ToggleChips({ label, options, values, onToggle, locked }: {
  label: string;
  options: { id: string; label: string; desc: string }[];
  values: string[];
  onToggle: (id: string) => void;
  locked?: string[];
}) {
  return (
    <div className="mt-3">
      <p className="text-sm font-semibold">{label}</p>
      <div className="mt-1.5 grid gap-1.5">
        {options.map((o) => {
          const active = values.includes(o.id);
          const isLocked = locked?.includes(o.id) ?? false;
          return (
            <button key={o.id} type="button" aria-pressed={active} disabled={isLocked}
              onClick={() => onToggle(o.id)}
              className={`rounded-xl px-3.5 py-2.5 text-left text-sm ${active
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "border border-[var(--border)] bg-[var(--bg)]"} disabled:opacity-70`}>
              <span className="font-semibold">{o.label}{isLocked ? "（強制）" : ""}</span>
              <span className={`ml-2 ${active ? "" : "text-[var(--dim)]"}`}>{o.desc}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface NewGameProps {
  onStartPreset: (presetId: string, yanghaiMode: YanghaiMode) => void;
  onStartCustom: (pkg: StartPackage) => void;
  onParse: (text: string) => Promise<{ appliedLabels: string[]; rejected: string[]; suggestionsJson: string }>;
  busy: boolean;
  notice: string;
}

function NewGameView({ onStartPreset, onStartCustom, onParse, busy, notice }: NewGameProps) {
  const [mode, setMode] = useState<"preset" | "advanced">("preset");
  const [selectedPreset, setSelectedPreset] = useState("classic");
  const [presetYanghaiMode, setPresetYanghaiMode] = useState<YanghaiMode>(
    () => PRESETS.find((p) => p.id === "classic")?.pkg.yanghaiMode ?? "companion");
  const [pkg, setPkg] = useState<StartPackage>(() => defaultPackage("sect"));
  const [confirming, setConfirming] = useState(false);
  const [background, setBackground] = useState("");
  const [parseResult, setParseResult] = useState<{ appliedLabels: string[]; rejected: string[]; suggestionsJson: string } | null>(null);
  const [parsing, setParsing] = useState(false);
  const template = templateOf(pkg.templateId) ?? TEMPLATES[0] as (typeof TEMPLATES)[number];
  const verdict = useMemo(() => validatePackage(pkg), [pkg]);

  const forcedFlaws = useMemo(() => {
    const forced = [...template.forcedFlaws];
    if (pkg.rootTier === "heaven") forced.push("heavenwatch");
    if (pkg.realmIdx > template.baselineRealm) forced.push("unstable");
    return forced;
  }, [template, pkg.rootTier, pkg.realmIdx]);

  const patch = (partial: Partial<StartPackage>) => {
    setPkg((prev) => {
      const next = { ...prev, ...partial };
      const t = templateOf(next.templateId) ?? template;
      const forced = [...t.forcedFlaws];
      if (next.rootTier === "heaven") forced.push("heavenwatch");
      if (next.realmIdx > t.baselineRealm) forced.push("unstable");
      const optional = next.flaws.filter((f) => !forced.includes(f)
        && f !== "heavenwatch" && f !== "unstable" && !(f === "family" && t.id !== "clan"));
      next.flaws = [...forced, ...optional].slice(0, 2);
      return next;
    });
  };
  const switchTemplate = (templateId: string) => {
    const base = defaultPackage(templateId);
    setPkg((prev) => ({
      ...base, playerName: prev.playerName, style: prev.style, guidance: prev.guidance,
      yanghaiMode: prev.yanghaiMode,
      ageBand: templateId === "sect" || templateId === "village" ? prev.ageBand : base.ageBand,
    }));
  };
  const toggleIn = (key: "talents" | "flaws" | "resources", id: string) => {
    const list = pkg[key];
    patch({ [key]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] } as Partial<StartPackage>);
  };
  const applySuggestions = () => {
    if (!parseResult) return;
    const suggestions = JSON.parse(parseResult.suggestionsJson) as Partial<StartPackage>;
    if (suggestions.templateId && suggestions.templateId !== pkg.templateId) {
      const base = defaultPackage(suggestions.templateId);
      setPkg((prev) => {
        const next = {
          ...base, playerName: prev.playerName, style: prev.style, guidance: prev.guidance,
          ...suggestions, yanghaiMode: suggestions.yanghaiMode ?? prev.yanghaiMode,
        };
        const t = templateOf(next.templateId) ?? template;
        const forced = [...t.forcedFlaws];
        if (next.rootTier === "heaven") forced.push("heavenwatch");
        if (next.realmIdx > t.baselineRealm) forced.push("unstable");
        next.flaws = [...new Set([...forced, ...next.flaws])].slice(0, 2);
        if (!t.identities.some((i) => i.id === next.identityId)) next.identityId = t.identities[0]?.id ?? "";
        if (!t.stanceOptions.includes(next.stance)) next.stance = t.defaultStance;
        if (t.id === "sect") { next.rootTier = "untested"; next.realmIdx = 0; next.overlay = false; }
        return next;
      });
    } else {
      patch(suggestions);
    }
  };

  if (mode === "preset") {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <h2 className="font-scroll text-2xl font-black">選擇開局</h2>
          <p className="mt-1 text-sm leading-6 text-[var(--dim)]">
            七種預設開局，起點、身份、同行者與第一個事件各不相同。選好後按下方按鈕即可開始；也可進階自訂。
          </p>
          <ul className="mt-4 space-y-2.5">
            {PRESETS.map((preset) => {
              const t = templateOf(preset.pkg.templateId);
              const v = validatePackage(preset.pkg);
              const active = selectedPreset === preset.id;
              return (
                <li key={preset.id}>
                  <button type="button" aria-pressed={active}
                    onClick={() => { setSelectedPreset(preset.id); setPresetYanghaiMode(preset.pkg.yanghaiMode); }}
                    className={`w-full rounded-2xl px-4 py-3.5 text-left ${active
                      ? "border-2 border-[var(--accent)] bg-[var(--surface)]"
                      : "border border-[var(--border)] bg-[var(--surface)]"}`}>
                    <p className="flex items-baseline justify-between gap-2">
                      <span className="font-scroll text-lg font-bold">{preset.name}</span>
                      <span className="shrink-0 text-xs tabular-nums text-[var(--dim)]">命格 {v.netUsed}/8</span>
                    </p>
                    <p className="mt-0.5 text-sm leading-6">{preset.desc}</p>
                    <p className="mt-1 text-xs leading-5 text-[var(--dim)]">
                      {t?.name} · {t?.timeLabel} · {REALM_LABELS[preset.pkg.realmIdx]} ·
                      靈根{preset.pkg.rootTier === "untested" ? "未測" : ROOT_TIERS.find((r) => r.id === preset.pkg.rootTier)?.name} ·
                      同行者{effectiveCompanionLabel(t, preset.pkg.companion, active ? presetYanghaiMode : preset.pkg.yanghaiMode)} ·
                      揚海預設：{yanghaiModeLabel(preset.pkg.yanghaiMode)}
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-[var(--dim)]">
                      風險：{t?.risk}。機會：{t?.opportunity}。
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
          <section aria-label="揚海設定" className="mt-4 rounded-2xl bg-[var(--surface)] px-4 py-3.5">
            <h3 className="font-scroll text-lg font-bold">揚海設定</h3>
            <p className="mt-0.5 text-xs leading-5 text-[var(--dim)]">
              所選開局預設為「{yanghaiModeLabel(PRESETS.find((p) => p.id === selectedPreset)?.pkg.yanghaiMode ?? "private")}」，
              可在此改選。此設定不耗命格點，開局後亦可在角色設定隨時更改。
            </p>
            <div className="mt-2.5 grid gap-1.5">
              {YANGHAI_MODES.map((m) => (
                <button key={m.id} type="button" aria-pressed={presetYanghaiMode === m.id}
                  onClick={() => setPresetYanghaiMode(m.id)}
                  className={`rounded-xl px-3.5 py-2.5 text-left text-sm ${presetYanghaiMode === m.id
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "border border-[var(--border)] bg-[var(--bg)]"}`}>
                  <span className="font-semibold">{m.label}</span>
                  <span className={`ml-2 ${presetYanghaiMode === m.id ? "" : "text-[var(--dim)]"}`}>{m.desc}</span>
                </button>
              ))}
            </div>
          </section>
          {notice && <p role="status" className="mt-3 text-sm text-[var(--seal)]">{notice}</p>}
        </div>
        <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 pb-safe">
          <div className="mx-auto flex w-full max-w-3xl gap-2">
            <button type="button" onClick={() => setMode("advanced")}
              className="shrink-0 rounded-full border border-[var(--border)] px-5 py-3 font-semibold">
              進階自訂
            </button>
            <button type="button" disabled={busy} onClick={() => onStartPreset(selectedPreset, presetYanghaiMode)}
              className="flex-1 rounded-full bg-[var(--accent)] px-5 py-3 font-scroll text-lg font-bold text-[var(--on-accent)] disabled:opacity-50">
              以所選開局開始
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <h2 className="font-scroll text-2xl font-black">進階自訂</h2>
        <p className="mt-1 text-sm leading-6 text-[var(--dim)]">
          命格點共 8 點：模板基線、身份、靈根、起始境界、天賦、資源與其他同行者都要付點，
          缺陷可換點。所有效果由引擎落地，開局後不可修改。
        </p>

        <details open className="mt-4 rounded-2xl bg-[var(--surface)] px-4 py-3">
          <summary className="cursor-pointer font-scroll text-lg font-bold">開局起點</summary>
          <div className="mt-2 grid gap-1.5">
            {TEMPLATES.map((t) => (
              <button key={t.id} type="button" aria-pressed={pkg.templateId === t.id}
                onClick={() => switchTemplate(t.id)}
                className={`rounded-xl px-3.5 py-2.5 text-left text-sm ${pkg.templateId === t.id
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "border border-[var(--border)] bg-[var(--bg)]"}`}>
                <span className="font-semibold">{t.name}</span>
                <span className={`ml-2 ${pkg.templateId === t.id ? "" : "text-[var(--dim)]"}`}>
                  {t.timeLabel} · 第一個事件：{t.firstEvent.title}
                </span>
              </button>
            ))}
          </div>
          <ChipRow label="身份" value={pkg.identityId} onPick={(id) => patch({ identityId: id })}
            options={template.identities.map((i) => ({ id: i.id, label: `${i.name}${i.cost ? `（${i.cost}點）` : ""}` }))} />
          <p className="mt-1.5 text-xs leading-5 text-[var(--dim)]">
            {template.identities.find((i) => i.id === pkg.identityId)?.desc}
          </p>
          <ChipRow label="同行者" value={pkg.companion} onPick={(id) => patch({ companion: id as StartPackage["companion"] })}
            options={[
              { id: "default", label: `${template.companionDefault.name}（預設）` },
              { id: "alternate", label: `${template.companionAlt.name}（2點）` },
              { id: "solo", label: "獨行" },
            ]} />
          <p className="mt-1.5 text-xs leading-5 text-[var(--dim)]">
            {pkg.companion === "alternate" ? template.companionAlt.desc
              : pkg.companion === "solo" ? "無同行者，無牽連亦無援手。"
              : template.companionDefault.desc}
            實際同行者：{effectiveCompanionLabel(template, pkg.companion, pkg.yanghaiMode)}。
          </p>
          <div className="mt-3">
            <p className="text-sm font-semibold">揚海設定（不耗命格點）</p>
            <div className="mt-1.5 grid gap-1.5">
              {YANGHAI_MODES.map((m) => (
                <button key={m.id} type="button" aria-pressed={pkg.yanghaiMode === m.id}
                  onClick={() => patch({ yanghaiMode: m.id })}
                  className={`rounded-xl px-3.5 py-2.5 text-left text-sm ${pkg.yanghaiMode === m.id
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "border border-[var(--border)] bg-[var(--bg)]"}`}>
                  <span className="font-semibold">{m.label}</span>
                  <span className={`ml-2 ${pkg.yanghaiMode === m.id ? "" : "text-[var(--dim)]"}`}>{m.desc}</span>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs leading-5 text-[var(--dim)]">
              完全獨行不返還命格點，亦無額外獎勵，純粹是玩法選擇；開局後可在角色設定隨時更改。
            </p>
          </div>
        </details>

        <details className="mt-2.5 rounded-2xl bg-[var(--surface)] px-4 py-3">
          <summary className="cursor-pointer font-scroll text-lg font-bold">身份與性格</summary>
          <label className="mt-3 block text-sm font-semibold" htmlFor="player-name">角色姓名</label>
          <input {...FIELDS.createGame.pkg.playerName} id="player-name" value={pkg.playerName}
            onChange={(e) => patch({ playerName: e.target.value })}
            className="mt-1.5 w-full rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-base outline-none focus:border-[var(--accent)]" />
          <ChipRow label="年齡段" value={pkg.ageBand} onPick={(id) => patch({ ageBand: id })}
            options={AGE_BANDS.map((a) => ({ id: a, label: a }))} />
          <ChipRow label="性格傾向" value={pkg.personality} onPick={(id) => patch({ personality: id })}
            options={PERSONALITIES.map((a) => ({ id: a, label: a }))} />
          <ChipRow label="修煉路線" value={pkg.path} onPick={(id) => patch({ path: id })}
            options={PATHS.map((a) => ({ id: a, label: a }))} />
          <ChipRow label="立場" value={pkg.stance} onPick={(id) => patch({ stance: id })}
            options={template.stanceOptions.map((a) => ({ id: a, label: a }))} />
          {template.id !== "sect" && (
            <ToggleChips label="異世記憶（2點）" values={pkg.overlay ? ["overlay"] : []}
              onToggle={() => patch({ overlay: !pkg.overlay })}
              options={[{ id: "overlay", label: "異世記憶", desc: "零碎的前世味道，悟性+1；不給修為、神器或系統" }]} />
          )}
        </details>

        <details className="mt-2.5 rounded-2xl bg-[var(--surface)] px-4 py-3">
          <summary className="cursor-pointer font-scroll text-lg font-bold">命格</summary>
          {template.id === "sect" ? (
            <p className="mt-2 text-sm leading-6 text-[var(--dim)]">
              棲雲院靈根未測鎖定，由測靈根事件裁定；起始境界為凡人，不可預購。
            </p>
          ) : (
            <>
              <ChipRow label="靈根" value={pkg.rootTier} onPick={(id) => patch({ rootTier: id })}
                options={ROOT_TIERS
                  .filter((r) => r.cost >= (ROOT_TIERS.find((x) => x.id === template.baselineRoot)?.cost ?? 0))
                  .map((r) => ({ id: r.id, label: `${r.name}（${r.cost}點）` }))} />
              <ChipRow label="起始境界" value={String(pkg.realmIdx)}
                onPick={(id) => patch({ realmIdx: Number(id) })}
                options={Array.from({ length: template.realmCap - template.baselineRealm + 1 }, (_, i) => {
                  const idx = template.baselineRealm + i;
                  return { id: String(idx), label: REALM_LABELS[idx] ?? "" };
                })} />
              <p className="mt-1.5 text-xs leading-5 text-[var(--dim)]">
                起始境界高於模板基線須承擔「根基不穩」；最高煉氣三層，築基不可購買。
              </p>
            </>
          )}
          <ToggleChips label="天賦（最多兩項）" values={pkg.talents}
            onToggle={(id) => toggleIn("talents", id)}
            options={TALENTS.map((t) => ({ id: t.id, label: `${t.name}（${t.cost}點）`, desc: t.desc }))} />
          <ToggleChips label="缺陷（最多兩項，換點）" values={pkg.flaws} locked={forcedFlaws}
            onToggle={(id) => toggleIn("flaws", id)}
            options={FLAWS
              .filter((f) => f.id !== "family" || template.id === "clan")
              .filter((f) => f.id !== "heavenwatch" || pkg.rootTier === "heaven")
              .filter((f) => f.id !== "unstable" || pkg.realmIdx > template.baselineRealm)
              .map((f) => ({ id: f.id, label: `${f.name}（+${f.refund}點）`, desc: f.desc }))} />
          <ToggleChips label="起始資源" values={pkg.resources}
            onToggle={(id) => toggleIn("resources", id)}
            options={RESOURCES.map((r) => ({ id: r.id, label: `${r.name}（${r.cost}點）`, desc: r.desc }))} />
        </details>

        <details className="mt-2.5 rounded-2xl bg-[var(--surface)] px-4 py-3">
          <summary className="cursor-pointer font-scroll text-lg font-bold">世界與文風</summary>
          <ChipRow label="世界基調" value={pkg.tone} onPick={(id) => patch({ tone: id })}
            options={TONES.map((t) => ({ id: t.id, label: t.name }))} />
          <p className="mt-1.5 text-xs leading-5 text-[var(--dim)]">
            {TONES.find((t) => t.id === pkg.tone)?.desc}
          </p>
          <ChipRow label="難度" value={pkg.difficulty} onPick={(id) => patch({ difficulty: id })}
            options={DIFFICULTIES.map((a) => ({ id: a, label: a }))} />
          <ChipRow label="節奏" value={pkg.pace} onPick={(id) => patch({ pace: id })}
            options={PACES.map((a) => ({ id: a, label: a }))} />
          <ChipRow label="文風" value={pkg.style} onPick={(id) => patch({ style: id })}
            options={STYLES.map((a) => ({ id: a, label: a }))} />
          <ChipRow label="引導程度" value={pkg.guidance} onPick={(id) => patch({ guidance: id })}
            options={GUIDANCES.map((a) => ({ id: a, label: a }))} />
        </details>

        <details className="mt-2.5 rounded-2xl bg-[var(--surface)] px-4 py-3">
          <summary className="cursor-pointer font-scroll text-lg font-bold">自由描述（可選）</summary>
          <p className="mt-2 text-sm leading-6 text-[var(--dim)]">
            用一句話描述想要的身份或開局。只會對應目錄內已有的選項，
            不會生成新世界、物品、境界或血統；作弊要求會被拒絕。
          </p>
          <div className="mt-2 flex gap-2">
            <input {...FIELDS.parseBackground.text} aria-label="自由描述" value={background}
              onChange={(e) => setBackground(e.target.value)}
              placeholder="例如：山村獵戶，穿越而來，想練劍"
              className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-base outline-none focus:border-[var(--accent)]" />
            <button type="button" disabled={parsing || !background.trim()}
              onClick={async () => {
                setParsing(true);
                try { setParseResult(await onParse(background.trim())); }
                finally { setParsing(false); }
              }}
              className="shrink-0 rounded-full border border-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--accent)] disabled:opacity-50">
              解析成選項
            </button>
          </div>
          {parseResult && (
            <div className="mt-2 text-sm leading-6">
              {parseResult.appliedLabels.length > 0 && (
                <p>可套用：{parseResult.appliedLabels.join("、")}</p>
              )}
              {parseResult.rejected.map((r) => (
                <p key={r} className="text-[var(--seal)]">拒絕：{r}</p>
              ))}
              {parseResult.appliedLabels.length === 0 && parseResult.rejected.length === 0 && (
                <p className="text-[var(--dim)]">未解析出目錄內選項，可直接用上方選項開局。</p>
              )}
              {parseResult.appliedLabels.length > 0 && (
                <button type="button" onClick={applySuggestions}
                  className="mt-2 rounded-full bg-[var(--accent)] px-4 py-2 font-semibold text-[var(--on-accent)]">
                  套用到選項
                </button>
              )}
            </div>
          )}
        </details>

        {confirming && verdict.ok && (
          <section aria-label="確認開局" className="mt-4 rounded-2xl border border-[var(--gold)] bg-[var(--surface)] px-4 py-3.5">
            <p className="font-scroll text-lg font-bold">確認開局</p>
            <ul className="mt-2 space-y-1 text-sm leading-6">
              <li>{pkg.playerName} · {template.name} · {template.identities.find((i) => i.id === pkg.identityId)?.name}</li>
              <li>境界{REALM_LABELS[pkg.realmIdx]} · 靈根{pkg.rootTier === "untested" ? "未測（由測靈根事件裁定）" : ROOT_TIERS.find((r) => r.id === pkg.rootTier)?.name}
                {pkg.overlay ? " · 異世記憶" : ""}</li>
              <li>天賦：{pkg.talents.length ? pkg.talents.map((id) => TALENTS.find((t) => t.id === id)?.name).join("、") : "無"}</li>
              <li>缺陷：{pkg.flaws.length ? pkg.flaws.map((id) => FLAWS.find((f) => f.id === id)?.name).join("、") : "無"}</li>
              <li>資源：{pkg.resources.length ? pkg.resources.map((id) => RESOURCES.find((r) => r.id === id)?.name).join("、") : "標準行囊"}</li>
              <li>同行者{effectiveCompanionLabel(template, pkg.companion, pkg.yanghaiMode)} · 揚海設定：{yanghaiModeLabel(pkg.yanghaiMode)}</li>
              <li>基調{TONES.find((t) => t.id === pkg.tone)?.name} · 難度{pkg.difficulty} · 節奏{pkg.pace} · 文風{pkg.style}</li>
              <li className="tabular-nums">命格點淨用 {verdict.netUsed}/8，剩餘 {verdict.remaining}（未用點數作廢）</li>
            </ul>
            <p className="mt-2 text-xs leading-5 text-[var(--dim)]">
              以上命格與物品由引擎裁決；開局後不可修改。
            </p>
          </section>
        )}
        {notice && <p role="status" className="mt-3 text-sm text-[var(--seal)]">{notice}</p>}
      </div>
      <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 pb-safe">
        <div className="mx-auto w-full max-w-3xl">
          <p className={`text-sm tabular-nums ${verdict.ok ? "text-[var(--dim)]" : "font-semibold text-[var(--seal)]"}`}>
            命格點淨用 {verdict.netUsed}/8（基線與選項 {verdict.gross}，缺陷返還 {verdict.refund}）
            {verdict.errors.length > 0 && `：${verdict.errors.join("；")}`}
          </p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => { setMode("preset"); setConfirming(false); }}
              className="shrink-0 rounded-full border border-[var(--border)] px-5 py-3 font-semibold">
              返回預設
            </button>
            {!confirming ? (
              <button type="button" disabled={!verdict.ok} onClick={() => setConfirming(true)}
                className="flex-1 rounded-full bg-[var(--accent)] px-5 py-3 font-scroll text-lg font-bold text-[var(--on-accent)] disabled:opacity-50">
                下一步：確認
              </button>
            ) : (
              <button type="button" disabled={busy || !verdict.ok} onClick={() => onStartCustom(pkg)}
                className="flex-1 rounded-full bg-[var(--accent)] px-5 py-3 font-scroll text-lg font-bold text-[var(--on-accent)] disabled:opacity-50">
                確認開局
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}


type SystemTab = GameState["systems"][number];
type Section = SystemTab["sections"][number];

function LineChartView({ label, series }: { label: string; series: number[] }) {
  if (series.length < 2) return null;
  const min = Math.min(...series); const max = Math.max(...series);
  const range = max - min || 1;
  const pts = series.map((v, i) =>
    `${(i / (series.length - 1)) * 100},${36 - ((v - min) / range) * 30}`).join(" ");
  return (
    <div className="rounded-xl bg-[var(--surface)] px-3.5 py-3">
      <p className="text-xs text-[var(--dim)]">{label}（{series[series.length - 1]?.toFixed(2)}）</p>
      <svg viewBox="0 0 100 40" className="mt-1 h-16 w-full" role="img" aria-label={label}>
        <polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="1.6" />
      </svg>
    </div>
  );
}

function SystemSection({ section, sysId, busy, onCommand }: {
  section: Section; sysId: string; busy: boolean;
  onCommand: (args: { systemId: string; command: string; item?: string; qty?: number; price?: number; amount?: number }) => void;
}) {
  const [qty, setQty] = useState("10");
  const [price, setPrice] = useState("10");
  const [amount, setAmount] = useState("50");
  const [item, setItem] = useState("");
  const comp = section.component as string;
  if (comp === "MetricStrip") {
    const metrics = (section.metrics ?? []) as { key: string; label: string; value: string }[];
    return (
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {metrics.map((m) => (
          <div key={m.key} className="rounded-xl bg-[var(--surface)] px-3 py-2.5">
            <p className="text-xs text-[var(--dim)]">{m.label}</p>
            <p className="mt-0.5 font-semibold tabular-nums">{m.value}</p>
          </div>
        ))}
      </div>
    );
  }
  if (comp === "DataTable") {
    const columns = (section.columns ?? []) as string[];
    const rows = (section.rows ?? []) as string[][];
    return (
      <div className="overflow-x-auto rounded-xl bg-[var(--surface)] px-3.5 py-3">
        <table className="w-full text-sm">
          <thead>
            <tr>{columns.map((c) => <th key={c} className="pb-1.5 text-left text-xs font-normal text-[var(--dim)]">{c}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-[var(--border)]">
                {r.map((cell, j) => <td key={j} className="py-1.5 pr-2 tabular-nums">{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (comp === "LineChart") {
    return <LineChartView label={section.label as string} series={(section.series ?? []) as number[]} />;
  }
  if (comp === "CandleChart") {
    const candles = (section.candles ?? []) as {
      day: number; open: number; high: number; low: number; close: number; volume: number;
    }[];
    if (candles.length === 0) return null;
    const min = Math.min(...candles.map((c) => c.low));
    const max = Math.max(...candles.map((c) => c.high));
    const range = max - min || 1;
    const y = (v: number) => 38 - ((v - min) / range) * 34;
    const w = 100 / Math.max(candles.length, 1);
    return (
      <div className="rounded-xl bg-[var(--surface)] px-3.5 py-3">
        <p className="text-xs text-[var(--dim)]">{section.label as string}（{candles.length} 日）</p>
        <svg viewBox="0 0 100 42" className="mt-1 h-20 w-full" role="img" aria-label={section.label as string}>
          {candles.map((c, i) => {
            const x = i * w + w / 2;
            const up = c.close >= c.open;
            const color = up ? "var(--accent)" : "var(--seal)";
            return (
              <g key={c.day}>
                <line x1={x} x2={x} y1={y(c.high)} y2={y(c.low)} stroke={color} strokeWidth="0.7" />
                <rect x={x - Math.max(w * 0.32, 0.8)} width={Math.max(w * 0.64, 1.6)}
                  y={y(Math.max(c.open, c.close))}
                  height={Math.max(1, Math.abs(y(c.open) - y(c.close)))}
                  fill={color} />
              </g>
            );
          })}
        </svg>
      </div>
    );
  }
  if (comp === "OrderBook") {
    const bids = (section.bids ?? []) as [number, number][];
    const asks = (section.asks ?? []) as [number, number][];
    const maxQty = Math.max(1, ...bids.map((b) => b[1]), ...asks.map((a) => a[1]));
    const Row = ({ price, qty, side }: { price: number; qty: number; side: "bid" | "ask" }) => (
      <div className="relative flex items-center justify-between py-1 text-sm tabular-nums">
        <span className="absolute inset-y-0 right-0 rounded"
          style={{
            width: `${(qty / maxQty) * 55}%`,
            background: side === "bid" ? "var(--accent)" : "var(--seal)", opacity: 0.14,
          }} />
        <span className={side === "bid" ? "text-[var(--accent)]" : "text-[var(--seal)]"}>{price.toFixed(2)}</span>
        <span className="relative">{qty} 股</span>
      </div>
    );
    return (
      <div className="rounded-xl bg-[var(--surface)] px-3.5 py-3">
        <p className="text-xs text-[var(--dim)]">{section.label as string}（賣盤上、買盤下）</p>
        <div className="mt-1">
          {[...asks].reverse().map(([p, q], i) => <Row key={`a${i}`} price={p} qty={q} side="ask" />)}
          <div className="my-1 border-t border-dashed border-[var(--border)]" />
          {bids.map(([p, q], i) => <Row key={`b${i}`} price={p} qty={q} side="bid" />)}
        </div>
      </div>
    );
  }
  if (comp === "AgentRoster") {
    const rows = (section.rows ?? []) as string[][];
    return (
      <div className="rounded-xl bg-[var(--surface)] px-3.5 py-3 text-sm">
        <p className="text-xs text-[var(--dim)]">夥計</p>
        {rows.map((r, i) => <p key={i} className="mt-1">{r[0]}（{r[1]}）</p>)}
      </div>
    );
  }
  if (comp === "EventLog") {
    const events = (section.events ?? []) as string[];
    return (
      <div className="rounded-xl bg-[var(--surface)] px-3.5 py-3">
        <p className="text-xs text-[var(--dim)]">事件記錄</p>
        {events.length === 0
          ? <p className="mt-1 text-sm text-[var(--dim)]">暫無事件</p>
          : events.map((e, i) => <p key={i} className="mt-1 text-sm leading-6">{e}</p>)}
      </div>
    );
  }
  if (comp === "ActionBar") {
    const actions = (section.actions ?? []) as {
      command: string; label: string; needsQty?: boolean; needsPrice?: boolean;
      needsAmount?: boolean; options?: string[];
    }[];
    const options = actions.find((a) => a.options)?.options ?? [];
    const selected = item || options[0] || "";
    return (
      <div className="rounded-xl bg-[var(--surface)] px-3.5 py-3">
        <div className="flex flex-wrap items-end gap-2">
          {options.length > 0 && (
            <label className="text-xs text-[var(--dim)]">項目
              <select aria-label="選擇項目" value={selected} onChange={(e) => setItem(e.target.value)}
                className="mt-1 block rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm text-[var(--text)]">
                {options.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
          )}
          <label className="text-xs text-[var(--dim)]">數量
            <input aria-label="數量" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)}
              className="mt-1 block w-20 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm" />
          </label>
          <label className="text-xs text-[var(--dim)]">定價
            <input aria-label="定價" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)}
              className="mt-1 block w-20 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm" />
          </label>
          <label className="text-xs text-[var(--dim)]">注資額
            <input aria-label="注資額" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)}
              className="mt-1 block w-20 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm" />
          </label>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {actions.map((a) => (
            <button key={a.command} type="button" disabled={busy}
              onClick={() => onCommand({
                systemId: sysId, command: a.command,
                item: a.options ? selected : undefined,
                qty: a.needsQty ? Math.max(1, parseInt(qty, 10) || 1) : undefined,
                price: a.needsPrice ? Math.max(0, parseFloat(price) || 0) : undefined,
                amount: a.needsAmount ? Math.max(0, parseInt(amount, 10) || 0) : undefined,
              })}
              className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50">
              {a.label}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return null;
}



export function App() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>("game");
  const [tab, setTab] = useState<Tab>("story");
  const [activeSystem, setActiveSystem] = useState<string>("");
  const [input, setInput] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [threadsOpen, setThreadsOpen] = useState(false);
  const [advanceOpen, setAdvanceOpen] = useState(false);
  const [hintDismissedAt, setHintDismissedAt] = useState(-1);
  const [recapOpen, setRecapOpen] = useState(false);
  const [justSwitched, setJustSwitched] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  const [hasNew, setHasNew] = useState(false);
  const [freeInputOpen, setFreeInputOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState<PartId>("torso");
  // 2D 地圖係主玩法，文字模式保留做 fallback（舊存檔/閱讀劇情）
  const [playMode, setPlayMode] = useState<"map" | "text">(
    () => (localStorage.getItem("xiu-play-mode") === "text" ? "text" : "map"));
  const [selectedReaction, setSelectedReaction] = useState<ReactionId>("none");
  const narrationRequested = useRef<Set<number>>(new Set());
  const storyRef = useRef<HTMLDivElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const game = useQuery({ queryKey: ["game"], queryFn: () => api.getState({}) });
  const data = game.data;
  const setBundle = (b: Bundle) => queryClient.setQueryData(["game"], b);
  const fail = (fallback: string) => (e: unknown) =>
    setNotice(e instanceof Error ? e.message : fallback);

  type Delta = ApiResponse<typeof api, "act">;
  const mergeDelta = (d: Delta) => {
    queryClient.setQueryData<Bundle>(["game"], (old) => {
      if (!old) return old;
      const known = new Set(old.turns.map((t) => t.id));
      return {
        ...old,
        currentSaveId: d.currentSaveId, state: d.state,
        saves: d.saves, trash: d.trash,
        turns: [...old.turns, ...d.newTurns.filter((t) => !known.has(t.id))],
      };
    });
  };
  const narrateTurn = useMutation({
    mutationFn: (turnId: number) => api.narrateTurn({ turnId }),
    onSuccess: (r) => {
      queryClient.setQueryData<Bundle>(["game"], (old) => (old
        ? { ...old, turns: old.turns.map((t) => (t.id === r.turn.id ? r.turn : t)) }
        : old));
    },
    onError: () => { /* 敘事補寫失敗唔阻塞戰鬥，模板爽句同數值已即時顯示 */ },
  });
  const requestNarration = (turnId: number | null | undefined) => {
    if (!turnId || narrationRequested.current.has(turnId)) return;
    narrationRequested.current.add(turnId);
    narrateTurn.mutate(turnId);
  };
  const act = useMutation({
    mutationFn: (args: {
      text: string; choiceId?: string;
      reaction?: ReactionId; targetPart?: PartId; source?: "button" | "free";
      dialogueKind?: DialogueKindId; dialogueTopic?: string;
      dialogueRisk?: 0 | 1 | 2; dialogueOffer?: DialogueOfferId;
      dialogueTarget?: string;
    }) => api.act(args),
    onSuccess: (d) => { mergeDelta(d); setNotice(""); requestNarration(d.narrationPendingTurnId); },
    onError: fail("天道一時無聲，行動未送出，請再試一次。"),
  });
  // 載入/切換存檔後，補寫未完成嘅戰鬥敘事（唔阻塞操作）
  useEffect(() => {
    for (const t of data?.turns ?? []) {
      if (t.blocks?.some((b) => b.kind === "narration_pending")) requestNarration(t.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.currentSaveId, data?.turns.length]);
  // 只有玩家主動撳「自創招式/自由行動」先 focus 輸入框彈鍵盤
  useEffect(() => {
    if (freeInputOpen) inputRef.current?.focus();
  }, [freeInputOpen]);
  const mapMove = useMutation({
    mutationFn: (args: { x: number; y: number }) => api.mapMove(args),
    onSuccess: (d) => {
      mergeDelta(d);
      if (d.facts[0]) setNotice(d.facts[0]);
      requestNarration(d.narrationPendingTurnId);
    },
    onError: fail("移動未送出，請再試一次。"),
  });
  const mapInterior = useMutation({
    mutationFn: (args: { op: "enter" | "exit"; poiId?: string; bx?: number; by?: number }) =>
      api.mapInterior(args),
    onSuccess: (d) => { mergeDelta(d); if (d.facts[0]) setNotice(d.facts[0]); },
    onError: fail("進出建築未送出，請再試一次。"),
  });
  const mapBuild = useMutation({
    mutationFn: (args: { kind: "plant" | "build" | "stall" | "shop" | "exchange"; x: number; y: number }) =>
      api.mapBuild(args),
    onSuccess: (d) => { mergeDelta(d); if (d.facts[0]) setNotice(d.facts[0]); },
    onError: fail("建造未送出，請再試一次。"),
  });
  const systemCmd = useMutation({
    mutationFn: (args: { systemId: string; command: string; item?: string; qty?: number; price?: number; amount?: number }) =>
      api.systemCommand(args),
    onSuccess: (d) => { mergeDelta(d); setNotice(""); },
    onError: fail("系統操作失敗，請再試一次。"),
  });
  const advance = useMutation({
    mutationFn: (hours: number) => api.advanceTime({ hours }),
    onSuccess: (d) => { mergeDelta(d); setAdvanceOpen(false); setNotice(""); },
    onError: fail("推進時辰失敗，請再試一次。"),
  });
  const [chatMeta, setChatMeta] = useState("");
  const chat = useMutation({
    mutationFn: (text: string) => api.chatYanghai({ text }),
    onSuccess: (r) => {
      queryClient.setQueryData<Bundle>(["game"], (old) => {
        if (!old) return old;
        const known = new Set(old.privateMessages.map((m) => m.id));
        return {
          ...old,
          privateMessages: [...old.privateMessages, ...r.newMessages.filter((m) => !known.has(m.id))],
        };
      });
      setChatMeta(`${r.meta.provider} · ${(r.meta.ms / 1000).toFixed(1)} 秒 · 重試 ${r.meta.retries}${r.meta.note ? ` · ${r.meta.note}` : ""}`);
      setNotice("");
    },
    onError: fail("揚海未收到，請再講多次。"),
  });
  const [dsKeyInput, setDsKeyInput] = useState("");
  const [dsMessage, setDsMessage] = useState("");
  const [dsConfirmClear, setDsConfirmClear] = useState(false);
  const applyDsStatus = (status: Bundle["deepseek"], message: string) => {
    queryClient.setQueryData<Bundle>(["game"], (old) => (old ? { ...old, deepseek: status } : old));
    setDsMessage(message);
  };
  const setDsKey = useMutation({
    mutationFn: (key: string) => api.setDeepSeekKey({ key }),
    onSuccess: (r) => { applyDsStatus(r.deepseek, r.message); setDsKeyInput(""); },
    onError: (e) => setDsMessage(e instanceof Error ? e.message : "設定失敗，請再試一次。"),
  });
  const clearDsKey = useMutation({
    mutationFn: () => api.clearDeepSeekKey({}),
    onSuccess: (r) => { applyDsStatus(r.deepseek, r.message); setDsConfirmClear(false); },
    onError: (e) => setDsMessage(e instanceof Error ? e.message : "清除失敗。"),
  });
  const testDs = useMutation({
    mutationFn: () => api.testDeepSeek({}),
    onSuccess: (r) => applyDsStatus(r.deepseek, `${r.message}（${(r.ms / 1000).toFixed(1)} 秒）`),
    onError: (e) => setDsMessage(e instanceof Error ? e.message : "測試失敗。"),
  });
  const rollback = useMutation({
    mutationFn: () => api.rollback({}),
    onSuccess: (b) => { setBundle(b); setNotice("已回溯上一回合。"); },
    onError: fail("回溯失敗。"),
  });
  const bundleMutation = (fn: () => Promise<Bundle>, after?: () => void) => ({
    mutationFn: fn,
    onSuccess: (b: Bundle) => { setBundle(b); setNotice(""); after?.(); },
    onError: fail("操作失敗，請再試一次。"),
  });
  const switchSave = useMutation(bundleMutation(
    () => api.switchSave({ saveId: switchTarget.current }),
    () => { setView("game"); setTab("story"); setJustSwitched(true); },
  ));
  const switchTarget = useRef(0);
  const createGame = useMutation({
    mutationFn: async (args: { presetId?: string; yanghaiMode?: YanghaiMode; pkg?: StartPackage }) =>
      api.createGame(args),
    onSuccess: (b) => { setBundle(b); setView("game"); setTab("story"); setNotice(""); setJustSwitched(false); },
    onError: fail("開局失敗，請檢查選項後再試。"),
  });
  const renameSave = useMutation({
    mutationFn: (args: { saveId: number; name: string }) => api.renameSave(args),
    onSuccess: setBundle, onError: fail("改名失敗。"),
  });
  const duplicateSave = useMutation({
    mutationFn: (saveId: number) => api.duplicateSave({ saveId }),
    onSuccess: (b) => { setBundle(b); setNotice("已複製存檔，副本與原檔完全獨立。"); },
    onError: fail("複製失敗。"),
  });
  const deleteSave = useMutation({
    mutationFn: (saveId: number) => api.deleteSave({ saveId }),
    onSuccess: (b) => { setBundle(b); setNotice("存檔已移入回收站，7 日內可復原。"); },
    onError: fail("刪除失敗。"),
  });
  const restoreSave = useMutation({
    mutationFn: (saveId: number) => api.restoreSave({ saveId }),
    onSuccess: (b) => { setBundle(b); setNotice("存檔已復原。"); },
    onError: fail("復原失敗。"),
  });
  const purgeSave = useMutation({
    mutationFn: (saveId: number) => api.purgeSave({ saveId }),
    onSuccess: (b) => { setBundle(b); setNotice("存檔已永久刪除。"); },
    onError: fail("永久刪除失敗。"),
  });
  const updateSettings = useMutation({
    mutationFn: (args: {
      style?: "清簡" | "典雅"; guidance?: "標準" | "更多提示" | "更少提示";
      yanghaiMode?: YanghaiMode;
    }) => api.updateSettings(args),
    onSuccess: (b, args) => {
      setBundle(b);
      if (args.yanghaiMode) {
        setNotice(args.yanghaiMode === "solo"
          ? "已改為完全獨行：揚海入口已收起，舊私聊仍保留，改回開啟可再查看。"
          : `揚海設定已改為「${yanghaiModeLabel(args.yanghaiMode)}」。`);
      }
    },
    onError: fail("設定更新失敗。"),
  });
  const reset = useMutation({
    mutationFn: () => api.resetGame({}),
    onSuccess: (b) => { setBundle(b); setConfirmReset(false); setTab("story"); setNotice("目前存檔已重開為經典開局。"); },
    onError: fail("重新開局失敗，請再試一次。"),
  });

  const currentSaveId = data?.currentSaveId ?? null;
  // 草稿按存檔保存，切換不遺失
  useEffect(() => {
    if (currentSaveId === null) return;
    setInput(localStorage.getItem(`xiu-draft-${currentSaveId}`) ?? "");
  }, [currentSaveId]);
  useEffect(() => {
    if (currentSaveId === null) return;
    if (input) localStorage.setItem(`xiu-draft-${currentSaveId}`, input);
    else localStorage.removeItem(`xiu-draft-${currentSaveId}`);
  }, [input, currentSaveId]);

  const turnCount = data?.turns.length ?? 0;
  const prevTurns = useRef(0);
  const prevSave = useRef<number | null>(null);
  useEffect(() => {
    const el = storyRef.current;
    if (!el) return;
    if (prevSave.current !== currentSaveId) {
      el.scrollTo({ top: el.scrollHeight });
      setAtBottom(true); setHasNew(false);
    } else if (turnCount > prevTurns.current) {
      if (atBottom) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      else setHasNew(true);
    }
    prevTurns.current = turnCount;
    prevSave.current = currentSaveId;
  }, [turnCount, currentSaveId, atBottom, view, tab]);
  useEffect(() => {
    if (act.isPending && atBottom) {
      storyRef.current?.scrollTo({ top: storyRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [act.isPending, atBottom]);
  const chatCount = data?.privateMessages.length ?? 0;
  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: "smooth" });
  }, [chatCount, tab, chat.isPending]);
  const yanghaiMode = data?.state?.yanghaiMode;
  useEffect(() => {
    if (yanghaiMode === "solo" && tab === "yanghai") setTab("story");
  }, [yanghaiMode, tab]);

  // 前情提要：切換存檔或隔逾 24 小時重開時出現一次
  useEffect(() => {
    if (!data?.recap || currentSaveId === null) return;
    const key = `xiu-recap-${currentSaveId}-${data.recap.lastPlayedAt}`;
    const stale = Date.now() - data.recap.lastPlayedAt > 24 * 3600_000;
    if ((justSwitched || stale) && sessionStorage.getItem(key) !== "shown") {
      setRecapOpen(true);
      sessionStorage.setItem(key, "shown");
    }
    if (justSwitched) setJustSwitched(false);
  }, [data?.recap, currentSaveId, justSwitched]);

  if (game.isPending) {
    return (
      <div className="flex h-full min-h-96 items-center justify-center bg-[var(--bg)]">
        <p className="font-scroll text-lg text-[var(--dim)] breathe">雲海翻湧，天道開啟中…</p>
      </div>
    );
  }
  if (game.error || !data) {
    return (
      <div className="flex h-full min-h-96 flex-col items-center justify-center gap-3 bg-[var(--bg)] px-6 text-center">
        <p className="text-[var(--text)]">存檔載入失敗。</p>
        <button type="button" onClick={() => game.refetch()}
          className="rounded-full bg-[var(--accent)] px-5 py-2 font-semibold text-[var(--on-accent)]">
          再試一次
        </button>
      </div>
    );
  }

  const saveOps: SaveOps = {
    busy: switchSave.isPending || duplicateSave.isPending || deleteSave.isPending
      || restoreSave.isPending || purgeSave.isPending,
    onSwitch: (id) => { switchTarget.current = id; switchSave.mutate(); },
    onRename: (id, name) => renameSave.mutate({ saveId: id, name }),
    onDuplicate: (id) => duplicateSave.mutate(id),
    onDelete: (id) => deleteSave.mutate(id),
    onRestore: (id) => restoreSave.mutate(id),
    onPurge: (id) => purgeSave.mutate(id),
  };

  if (view === "newgame") {
    return (
      <OneScreen maxWidth="48rem" className="bg-[var(--bg)] text-[var(--text)]">
        <div className="shrink-0 border-b border-[var(--border)] bg-[var(--surface)] px-4 pb-2 pt-safe">
          <div className="mx-auto flex w-full max-w-3xl items-center justify-between pt-2">
            <span className="font-scroll text-lg font-black">開始新遊戲</span>
            <button type="button" aria-label="返回" onClick={() => setView(data.state ? "game" : "saves")}
              className="flex items-center gap-1 rounded-full border border-[var(--border)] px-3.5 py-1.5 text-sm">
              <X size={15} />返回
            </button>
          </div>
        </div>
        <OneScreen.Fill className="flex min-h-0 flex-col">
          <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
            <NewGameView
              busy={createGame.isPending}
              notice={notice}
              onStartPreset={(presetId, mode) => createGame.mutate({ presetId, yanghaiMode: mode })}
              onStartCustom={(pkg) => createGame.mutate({ pkg })}
              onParse={(text) => api.parseBackground({ text })}
            />
          </main>
        </OneScreen.Fill>
      </OneScreen>
    );
  }

  if (view === "saves" || !data.state) {
    return (
      <OneScreen maxWidth="48rem" className="bg-[var(--bg)] text-[var(--text)]">
        <div className="shrink-0 border-b border-[var(--border)] bg-[var(--surface)] px-4 pb-2 pt-safe">
          <div className="mx-auto flex w-full max-w-3xl items-center justify-between pt-2">
            <span className="font-scroll text-lg font-black">存檔</span>
            {data.state && (
              <button type="button" aria-label="返回遊戲" onClick={() => setView("game")}
                className="flex items-center gap-1 rounded-full border border-[var(--border)] px-3.5 py-1.5 text-sm">
                <X size={15} />返回遊戲
              </button>
            )}
          </div>
        </div>
        <OneScreen.Fill className="flex min-h-0 flex-col" scroll>
          <main className="mx-auto w-full max-w-3xl px-4 py-4">
            <button type="button" onClick={() => { setNotice(""); setView("newgame"); }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-4 py-3.5 font-scroll text-lg font-bold text-[var(--on-accent)]">
              <Plus size={19} />開始新遊戲
            </button>
            {notice && <p role="status" className="mt-3 text-sm text-[var(--seal)]">{notice}</p>}
            {data.saves.length === 0 ? (
              <p className="mt-6 text-center text-sm leading-6 text-[var(--dim)]">
                尚無存檔。開始新遊戲，選擇一種開局。
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {data.saves.map((meta) => <SaveCard key={meta.id} meta={meta} ops={saveOps} />)}
              </ul>
            )}
            {data.trash.length > 0 && (
              <>
                <h3 className="mt-7 font-scroll text-lg font-bold">回收站</h3>
                <p className="mt-0.5 text-xs text-[var(--dim)]">刪除的存檔保留 7 日，期滿自動清除。</p>
                <ul className="mt-2.5 space-y-2.5 pb-4">
                  {data.trash.map((meta) => <SaveCard key={meta.id} meta={meta} ops={saveOps} trashed />)}
                </ul>
              </>
            )}
          </main>
        </OneScreen.Fill>
      </OneScreen>
    );
  }

  const s = data.state;
  const busy = act.isPending || advance.isPending || mapBuild.isPending;
  const currentSaveName = data.saves.find((x) => x.id === currentSaveId)?.name ?? "存檔";
  const firstLegacyIdx = data.turns.findIndex((t) => t.legacy);
  const stallThreshold = s.guidance === "更多提示" ? 2 : 4;
  // 卡關提示只在連續無進展後低調出現，不常駐入口打擾閱讀。
  const showHint = s.guidance !== "更少提示"
    && s.stallTurns >= stallThreshold && hintDismissedAt !== s.stallTurns;
  const lastTurn = data.turns[data.turns.length - 1];
  const pendingAlreadyShown = Boolean(s.pending && lastTurn?.blocks?.some((block) =>
    block.type === "event" && block.title === s.pending?.title && block.text === s.pending?.desc));

  const submitAct = (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) { setNotice(`寫下你想做什麼，${s.playerName}。`); return; }
    setInput("");
    setFreeInputOpen(false);
    inputRef.current?.blur();
    act.mutate({
      text, source: "free",
      ...(s.combat ? { reaction: selectedReaction, targetPart: selectedPart } : {}),
    });
  };
  const combatAct = (text: string) => {
    act.mutate({ text, source: "button", reaction: selectedReaction, targetPart: selectedPart });
  };
  const submitChat = (e: FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setChatInput("");
    chat.mutate(text);
  };

  return (
    <OneScreen maxWidth="48rem" className="bg-[var(--bg)] text-[var(--text)]">
      <StatusStrip s={s} saveName={currentSaveName} onSaves={() => setView("saves")} />
      <OneScreen.Fill className="flex min-h-0 flex-col">
      <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
        {tab === "story" && (
          <>
            <div className="flex shrink-0 items-center gap-1.5 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-1">
              <button type="button" onClick={() => setThreadsOpen((v) => !v)} aria-expanded={threadsOpen}
                className="flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-sm">
                <ScrollText size={14} />線索
                <span className="tabular-nums text-[var(--dim)]">
                  {s.quests.filter((q) => q.status === "進行中").length}
                </span>
              </button>
              <div className="ml-1 flex rounded-full border border-[var(--border)] p-0.5" role="group" aria-label="玩法模式">
                {([["map", "地圖"], ["text", "文字"]] as const).map(([mode, label]) => (
                  <button key={mode} type="button" aria-pressed={playMode === mode}
                    onClick={() => { setPlayMode(mode); localStorage.setItem("xiu-play-mode", mode); }}
                    className={`rounded-full px-3.5 py-1 text-sm font-semibold ${playMode === mode
                      ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"}`}>
                    {label}
                  </button>
                ))}
              </div>
              <button type="button" disabled={!s.canAdvanceTime || busy}
                onClick={() => setAdvanceOpen((v) => !v)} aria-expanded={advanceOpen}
                className="ml-auto flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-sm disabled:opacity-40">
                <Clock size={14} />推進時辰
              </button>
            </div>
            {advanceOpen && s.canAdvanceTime && (
              <div className="shrink-0 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                <p className="text-sm text-[var(--dim)]">主動推進時間；遇上事件會即時停下，由你決定。</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[{ h: 1, label: "一個時辰" }, { h: 3, label: "三個時辰" }, { h: 6, label: "半日" }, { h: 12, label: "一日" }].map((o) => (
                    <button key={o.h} type="button" disabled={busy} onClick={() => advance.mutate(o.h)}
                      className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50">
                      {o.label}
                    </button>
                  ))}
                  <button type="button" onClick={() => setAdvanceOpen(false)}
                    className="rounded-full border border-[var(--border)] px-4 py-2 text-sm">取消</button>
                </div>
              </div>
            )}
            {threadsOpen && (
              <section aria-label="劇情線索" className="max-h-64 shrink-0 overflow-y-auto border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <h3 className="font-scroll text-base font-bold">劇情線索</h3>
                <ul className="mt-2 space-y-2">
                  {s.quests.map((q) => (
                    <li key={q.id} className="text-sm leading-6">
                      <span className="font-semibold">{q.title}</span>
                      <span className="ml-2 text-xs text-[var(--accent)]">{q.status}</span>
                      <p className="text-[var(--dim)]">{q.desc}</p>
                    </li>
                  ))}
                </ul>
                {s.knownFacts.length > 0 && (
                  <>
                    <h4 className="mt-3 text-sm font-bold">已知事實</h4>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm leading-6 text-[var(--dim)]">
                      {s.knownFacts.map((f) => <li key={f}>{f}</li>)}
                    </ul>
                  </>
                )}
              </section>
            )}
            {recapOpen && data.recap && (
              <section aria-label="前情提要" className="shrink-0 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-scroll text-base font-bold">前情提要</h3>
                  <button type="button" aria-label="關閉前情提要" onClick={() => setRecapOpen(false)}
                    className="rounded-full border border-[var(--border)] p-1.5"><X size={14} /></button>
                </div>
                <p className="mt-1 text-sm leading-6 text-[var(--dim)]">
                  {data.recap.saveName} · {data.recap.realm} · {data.recap.locationName} ·
                  第{data.recap.day}日{data.recap.hour} · 最後遊玩{relativeTime(data.recap.lastPlayedAt)}
                </p>
                {data.recap.lastEvent && (
                  <p className="mt-1 text-sm leading-6">最近：{data.recap.lastEvent}</p>
                )}
                {data.recap.quests.length > 0 && (
                  <p className="mt-1 text-sm leading-6 text-[var(--dim)]">
                    進行中：{data.recap.quests.join("、")}
                  </p>
                )}
              </section>
            )}
            {playMode === "map" && (
              <>
                <MapView
                  s={s} busy={busy}
                  selectedPart={selectedPart} onSelectPart={setSelectedPart}
                  onAct={(args) => act.mutate({
                    ...args,
                    ...(s.combat ? { reaction: selectedReaction, targetPart: selectedPart } : {}),
                  })}
                  onMapMove={(x, y) => mapMove.mutate({ x, y })}
                  onMapBuild={(kind, x, y) => mapBuild.mutate({ kind, x, y })}
                  onMapInterior={(args) => mapInterior.mutate(args)}
                  onOpenSystems={() => setTab("systems")}
                />
                {s.pending && (
                  <section aria-label={s.pending.title} className="shrink-0 border-t border-[var(--gold)] bg-[var(--surface)] px-3.5 py-2.5">
                    <p className="font-scroll text-[15px] font-bold text-[var(--gold)]">{s.pending.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm leading-6 text-[var(--dim)]">{s.pending.desc}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {s.pending.options.map((o) => (
                        <button key={o.id} type="button" disabled={busy || rollback.isPending}
                          onClick={() => {
                            if (o.id === "rollback") rollback.mutate();
                            else if (o.id === "restart") setView("newgame");
                            else act.mutate({ text: o.label, choiceId: o.id });
                          }}
                          className="rounded-full bg-[var(--accent)] px-3.5 py-2 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50">
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </section>
                )}
                {lastTurn?.blocks && lastTurn.blocks.length > 0 && (() => {
                  // 交談/戰鬥優先顯示模板泡泡；冇模板（降級/純敘事）跌返最後一塊，
                  // 唔好空白。高度俾足「姓名＋兩行對白」，再長就喺泡泡內捲動。
                  const templates = lastTurn.blocks.filter((b) =>
                    b.kind === "dialogue_template" || b.kind === "combat_template");
                  const fallback = lastTurn.blocks.filter((b) =>
                    b.kind !== "meta" && b.kind !== "narration_pending");
                  const shown = (s.dialogue || s.combat) && templates.length > 0
                    ? templates.slice(-1) : fallback.slice(-1);
                  if (shown.length === 0) return null;
                  return (
                    <div aria-label="最新劇情"
                      className="max-h-[124px] shrink-0 space-y-2 overflow-y-auto border-t border-[var(--border)] bg-[var(--bg)] px-3.5 py-1.5">
                      {shown.map((block, i) => <BlockView key={i} block={block} />)}
                    </div>
                  );
                })()}
              </>
            )}
            {playMode === "text" && (
            <div ref={storyRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
                setAtBottom(bottom);
                if (bottom) setHasNew(false);
              }}
              className="relative min-h-0 flex-1 overflow-y-auto px-4 py-3">
              <img src={heroImg} alt="雲海之上的宗門與山下小鎮，水墨插圖"
                className="mb-4 h-32 w-full rounded-2xl object-cover sm:h-44" />
              {data.turns.map((t, idx) => (
                <article key={t.id} className="mb-6">
                  {idx === firstLegacyIdx && (
                    <p className="mb-3 border-y border-[var(--border)] py-2 text-center text-xs text-[var(--dim)]">
                      以下為升級前的舊紀錄，原文保留。
                    </p>
                  )}
                  {t.playerText && (
                    <div className="mb-2.5 flex justify-end">
                      <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-[var(--accent)] px-3.5 py-2 text-sm font-medium text-[var(--on-accent)]">
                        {t.playerText}
                      </p>
                    </div>
                  )}
                  {t.legacy || !t.blocks ? (
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3">
                      {t.narration.split(/\n+/).map((para, i) => (
                        <p key={i} className="mb-2 font-scroll text-[16px] leading-8 last:mb-0">{para}</p>
                      ))}
                      {t.facts.length > 0 && (
                        <ul className="mt-2 space-y-1 border-l-2 border-[var(--gold)] pl-3">
                          {t.facts.map((f, i) => (
                            <li key={i} className="text-xs leading-5 text-[var(--dim)]">{f}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {t.blocks.map((block, i) => <BlockView key={i} block={block} />)}
                    </div>
                  )}
                </article>
              ))}

              {s.combat && (
                <section aria-label="戰鬥" className="mb-4 rounded-2xl border border-[var(--seal)] bg-[var(--surface)] px-3.5 py-3">
                  <div className="flex items-baseline gap-2">
                    <Swords size={15} className="translate-y-0.5 shrink-0 text-[var(--seal)]" />
                    <p className="font-scroll text-base font-bold">{s.combat.enemyName}</p>
                    <span className="text-xs text-[var(--dim)]">
                      {s.combat.enemyRealm}
                      {s.combat.personality ? ` · ${PERSONALITY_LABELS[s.combat.personality]}` : ""}
                      {` · 第 ${s.combat.round ?? 1} 回合`}
                    </span>
                    <span className="ml-auto shrink-0 text-xs tabular-nums text-[var(--dim)]">
                      氣血 {Math.max(0, s.combat.enemyHp)}/{s.combat.enemyMaxHp}
                    </span>
                  </div>
                  <div className="mt-2">
                    <Bar value={Math.max(0, s.combat.enemyHp)} max={s.combat.enemyMaxHp} color="var(--seal)" />
                  </div>
                  {(() => {
                    const flags = [
                      (s.combat.brokenTurns ?? 0) > 0 ? "破防中" : "",
                      (s.combat.charge ?? 0) > 0 ? `蓄勢 ${s.combat.charge} 層` : "",
                      (s.combat.combo ?? 0) > 0 ? `連招 ${s.combat.combo} 層` : "",
                      (s.combat.defiance ?? 0) > 0 ? `逆勢 ${s.combat.defiance} 層` : "",
                      (s.combat.pressureNullifiedTurns ?? 0) > 0 ? "威壓抵銷中" : "",
                      (s.combat.morale ?? 100) < 70 ? "敵士氣低落" : "",
                      s.combat.enemyTrumpUsed ? "敵底牌已揭" : "",
                      (s.combat.trapTurns ?? 0) > 0 ? "陷阱就緒" : "",
                      (s.combat.enragedTurns ?? 0) > 0 ? "敵被激怒" : "",
                      (s.combat.spectators ?? 0) > 0 ? `${s.combat.spectators} 人圍觀` : "",
                      ...(s.combat.statuses ?? []).filter((st) => st.turns > 0)
                        .map((st) => (st.id === "poison" ? `中毒 ${st.turns} 回合` : st.id)),
                      ...Object.entries(s.combat.prep ?? {}).filter(([, v]) => v === true)
                        .map(([k]) => ({ formation: "陣法已布", ambush: "埋伏先手", ally: "盟友助拳", info: "已知弱點", poison: "毒已備", burnLifespan: "燃燒壽元", terrain: "地利" }[k] ?? k)),
                    ].filter(Boolean);
                    return flags.length > 0 ? (
                      <p className="mt-1.5 text-xs leading-5 text-[var(--dim)]">{flags.join(" · ")}</p>
                    ) : null;
                  })()}
                  {s.combat.enemyTelegraph && (
                    <p className="mt-1.5 text-sm font-semibold text-[var(--seal)]">
                      敵人正在蓄勢——反應選「打斷」可破其勢。
                    </p>
                  )}
                  {s.combat.backupIn !== null && s.combat.backupIn !== undefined && (
                    <p className="mt-1.5 text-xs font-semibold text-[var(--seal)]">
                      敵人已搖人，援手約 {s.combat.backupIn} 回合後到。速戰或撤退。
                    </p>
                  )}
                  {s.combat.enemyBegging && (
                    <p className="mt-1.5 text-sm font-semibold text-[var(--gold)]">敵人已求饒，放、搜身、還是殺，由你決定。</p>
                  )}
                  {(s.combat.enemyRealmIdx ?? 0) - s.realmIdx >= 3 && (
                    <p className="mt-1.5 text-xs leading-5 text-[var(--seal)]">
                      境界差距懸殊：威壓之下命中與傷害大減，護體真氣幾乎打不穿。逃跑、投降，或先準備陣法盟友再戰。
                    </p>
                  )}
                </section>
              )}

              {s.pending && (
                <section aria-label={s.pending.title} className="mb-4 rounded-2xl border border-[var(--gold)] bg-[var(--surface)] p-3.5">
                  {pendingAlreadyShown ? (
                    <p className="text-sm font-semibold text-[var(--gold)]">請作出抉擇</p>
                  ) : (
                    <>
                      <p className="font-scroll text-base font-bold text-[var(--gold)]">{s.pending.title}</p>
                      <p className="mt-1 text-sm leading-6 text-[var(--dim)]">{s.pending.desc}</p>
                    </>
                  )}
                  <div className="mt-3 grid gap-2">
                    {s.pending.options.map((o) => (
                      <button key={o.id} type="button" disabled={busy || rollback.isPending}
                        onClick={() => {
                          if (o.id === "rollback") rollback.mutate();
                          else if (o.id === "restart") setView("newgame");
                          else act.mutate({ text: o.label, choiceId: o.id });
                        }}
                        className="rounded-xl bg-[var(--accent)] px-4 py-2.5 text-left font-semibold text-[var(--on-accent)] disabled:opacity-50">
                        {o.label}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {busy && (
                <p className="font-scroll text-[var(--dim)] breathe">
                  {s.combat ? "戰鬥引擎結算中…" : "天道裁決中，命運的齒輪轉動著…"}
                </p>
              )}
              {hasNew && (
                <button type="button"
                  onClick={() => {
                    storyRef.current?.scrollTo({ top: storyRef.current.scrollHeight, behavior: "smooth" });
                    setHasNew(false);
                  }}
                  className="sticky bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] shadow">
                  有新內容
                </button>
              )}
            </div>

            )}
            <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-3 py-1.5">
              {showHint && (
                <div className="mb-2 flex items-start gap-2 rounded-xl bg-[var(--surface2)] px-3.5 py-2.5 text-sm leading-6">
                  <Lightbulb size={16} className="mt-0.5 shrink-0 text-[var(--gold)]" />
                  <p className="flex-1">{s.hint}</p>
                  <button type="button" aria-label="暫時不再提示"
                    onClick={() => setHintDismissedAt(s.stallTurns)}
                    className="shrink-0 rounded-full border border-[var(--border)] p-1"><X size={13} /></button>
                </div>
              )}
              {s.world.pendingClarify && (
                <div className="mb-2 rounded-xl bg-[var(--surface2)] px-3.5 py-2.5 text-sm leading-6">
                  <p>{s.world.pendingClarify.question}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {s.world.pendingClarify.options.map((label) => (
                      <button key={label} type="button" disabled={busy}
                        onClick={() => act.mutate({ text: label })}
                        className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50">
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {s.dialogue && !s.combat && !s.pending && !freeInputOpen && (
                <DialogueControls
                  key={s.dialogue.npcId}
                  s={s} busy={busy}
                  onFreeInput={() => setFreeInputOpen(true)}
                  onDialogue={(args) => act.mutate({ ...args, source: "button" })}
                />
              )}
              {s.combat && !s.pending && !freeInputOpen && (
                <CombatControls
                  s={s} busy={busy}
                  selectedPart={selectedPart} onSelectPart={setSelectedPart}
                  selectedReaction={selectedReaction} onSelectReaction={setSelectedReaction}
                  onAct={combatAct}
                  onFreeInput={() => setFreeInputOpen(true)}
                />
              )}
              {!s.pending && !s.combat && !s.dialogue && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {s.suggestions.map((sg) => (
                    <button key={sg.label} type="button" disabled={busy}
                      onClick={() => act.mutate({ text: sg.label, choiceId: sg.choiceId, source: "button" })}
                      className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm font-medium disabled:opacity-50">
                      {sg.label}
                    </button>
                  ))}
                </div>
              )}
              {freeInputOpen ? (
                <form onSubmit={submitAct} className="flex gap-2">
                  <input {...FIELDS.act.text} ref={inputRef} aria-label="你的行動" value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={s.combat ? "自創招式：燒他頭髮、假裝投降偷襲、引他入陣、砍左腳…" : s.dialogue ? "自由發言：打探消息、威脅他、求他幫忙、表白心意…" : "想做什麼就寫什麼，自由行動"}
                    className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-base outline-none focus:border-[var(--accent)]" />
                  <button type="submit" disabled={busy} aria-label="行動"
                    className="flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)] disabled:opacity-50">
                    <Send size={16} />行動
                  </button>
                  <button type="button" aria-label="收起輸入框"
                    onClick={() => { setFreeInputOpen(false); inputRef.current?.blur(); }}
                    className="shrink-0 rounded-full border border-[var(--border)] px-3 py-2.5 text-sm">
                    收起
                  </button>
                </form>
              ) : !s.combat && !s.dialogue ? (
                <button type="button" disabled={busy}
                  onClick={() => setFreeInputOpen(true)}
                  className="w-full rounded-full border border-dashed border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm font-medium text-[var(--dim)] disabled:opacity-50">
                  自由行動（自己寫）
                </button>
              ) : null}
              {notice && <p role="status" className="pt-1.5 text-xs text-[var(--seal)]">{notice}</p>}
            </div>
          </>
        )}

        {tab === "char" && (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-scroll text-2xl font-black">{s.playerName}</h2>
                <p className="mt-0.5 text-sm text-[var(--dim)]">{s.title} · {s.sect}</p>
              </div>
              <span className="rounded-lg bg-[var(--seal)] px-2.5 py-1 font-scroll text-sm font-bold text-white">{s.realm}</span>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
              {[
                ["靈根", s.root], ["同行者", s.companionName || "獨行"],
                ["揚海設定", yanghaiModeLabel(s.yanghaiMode)],
                ["真氣", `${s.qi}/${s.maxQi}`], ["氣血", `${s.hp}/${s.maxHp}`],
                ["靈力", `${s.lingli}/${s.maxLingli}`], ["靈石", `${s.stones}`],
                ["聲望", `${s.fame}`],
                ["心性", s.heart >= 20 ? `正道（${s.heart}）` : s.heart <= -20 ? `魔道（${s.heart}）` : `中立（${s.heart}）`],
                ["前世記憶碎片", `${s.memoryFragments}`],
                ["煉丹熟練度", `${s.alchemyProf}`], ["鍛器熟練度", `${s.forgeProf}`],
                ["已知丹方", s.knownRecipes.length ? s.knownRecipes.join("、") : "未學"],
                ["根骨", `${s.rootBone}`], ["悟性", `${s.wit}`],
                ["神識", `${s.spirit}`], ["機緣", `${s.luck}`],
                ["天賦", s.talents.length ? s.talents.map((id) => TALENTS.find((t) => t.id === id)?.name ?? id).join("、") : "無"],
                ["缺陷", s.flaws.length ? s.flaws.map((id) => FLAWS.find((f) => f.id === id)?.name ?? id).join("、") : "無"],
                ["世界基調", TONES.find((t) => t.id === s.tone)?.name ?? s.tone],
                ["難度 / 節奏", `${s.difficulty} / ${s.pace}`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-[var(--surface)] px-3 py-2.5">
                  <dt className="text-xs text-[var(--dim)]">{k}</dt>
                  <dd className="mt-0.5 font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            {s.qi >= s.maxQi && s.realmIdx > 0 && (
              <button type="button" disabled={busy}
                onClick={() => { setTab("story"); act.mutate({ text: "突破境界" }); }}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--seal)] px-4 py-3 font-scroll text-lg font-black text-white disabled:opacity-50">
                <Sparkles size={19} />真氣已滿，突破境界
              </button>
            )}

            <h3 className="mt-6 font-scroll text-lg font-bold">裝備</h3>
            <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
              <p className="flex items-center gap-2 rounded-xl bg-[var(--surface)] px-3 py-2.5">
                <Swords size={15} className="text-[var(--gold)]" />{s.weaponName}（威力 {s.weaponPower}）
              </p>
              <p className="flex items-center gap-2 rounded-xl bg-[var(--surface)] px-3 py-2.5">
                <Shield size={15} className="text-[var(--accent)]" />{s.armorName}（防禦 {s.armorPower}）
              </p>
            </div>

            <h3 className="mt-6 font-scroll text-lg font-bold">功法</h3>
            <ul className="mt-2 space-y-1.5 text-sm">
              {s.techniques.map((t) => (
                <li key={t} className="rounded-xl bg-[var(--surface)] px-3 py-2.5">{t}</li>
              ))}
            </ul>

            <h3 className="mt-6 font-scroll text-lg font-bold">神通</h3>
            <ul className="mt-2 space-y-1.5 text-sm">
              {s.skills.map((sk) => (
                <li key={sk.id} className="rounded-xl bg-[var(--surface)] px-3 py-2.5">
                  <span className="font-semibold">{sk.name}</span>
                  <span className="ml-2 text-xs text-[var(--gold)]">{sk.grade}{sk.custom ? " · 自創" : ""}</span>
                  <span className="ml-2 text-xs tabular-nums text-[var(--dim)]">威力 {sk.power} · 耗靈力 {sk.cost}</span>
                  <p className="mt-0.5 text-xs leading-5 text-[var(--dim)]">{sk.desc}</p>
                </li>
              ))}
            </ul>

            <h3 className="mt-6 font-scroll text-lg font-bold">任務</h3>
            <ul className="mt-2 space-y-1.5 text-sm">
              {s.quests.map((q) => (
                <li key={q.id} className="rounded-xl bg-[var(--surface)] px-3 py-2.5">
                  <span className="font-semibold">{q.title}</span>
                  <span className="ml-2 text-xs text-[var(--accent)]">{q.status}</span>
                  <p className="mt-0.5 text-xs leading-5 text-[var(--dim)]">{q.desc}</p>
                </li>
              ))}
            </ul>

            <h3 className="mt-6 font-scroll text-lg font-bold">設定</h3>
            <ChipRow label="文風（只影響之後的敘事）" value={s.style}
              onPick={(id) => updateSettings.mutate({ style: id as "清簡" | "典雅" })}
              options={STYLES.map((a) => ({ id: a, label: a }))} />
            <ChipRow label="引導程度" value={s.guidance}
              onPick={(id) => updateSettings.mutate({ guidance: id as "標準" | "更多提示" | "更少提示" })}
              options={GUIDANCES.map((a) => ({ id: a, label: a }))} />
            <section aria-label="DeepSeek 設定" className="mt-4 rounded-2xl bg-[var(--surface)] px-4 py-3.5">
              <h4 className="font-scroll text-base font-bold">DeepSeek 敘事引擎</h4>
              <p className="mt-1 text-sm leading-6">
                {data.deepseek.configured
                  ? <>已設定（尾碼 …{data.deepseek.tail}）· 模型 {data.deepseek.model}，敘事與私聊由 DeepSeek 主力，失敗自動跌返平台敘事。</>
                  : <>未設定 · 目前用平台敘事。設定 DeepSeek 官方 API key 後，敘事與私聊會改用 {data.deepseek.model} 主力，失敗自動跌返平台。</>}
              </p>
              <p className="mt-1 text-xs leading-5 text-[var(--dim)]">
                key 唔會傳返瀏覽器，亦唔好貼入對話。平台未提供專用密鑰保險箱：key 會以加密形式存喺呢個空間嘅資料庫，
                只能防明文外洩，抵禦唔到資料庫本身外洩。請用專用 key，並喺 DeepSeek 後台為佢設用量上限。
              </p>
              <form className="mt-2.5 flex gap-2" onSubmit={(e) => {
                e.preventDefault();
                if (!dsKeyInput.trim()) { setDsMessage("請先貼上 DeepSeek key（sk- 開頭）。"); return; }
                setDsKey.mutate(dsKeyInput.trim());
              }}>
                <input {...FIELDS.setDeepSeekKey.key} type="password" autoComplete="off"
                  aria-label="DeepSeek API key" value={dsKeyInput}
                  onChange={(e) => setDsKeyInput(e.target.value)}
                  placeholder="sk-…（貼上後儲存並測試）"
                  className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-base outline-none focus:border-[var(--accent)]" />
                <button type="submit" disabled={setDsKey.isPending}
                  className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)] disabled:opacity-50">
                  {setDsKey.isPending ? "測試中…" : "儲存並測試"}
                </button>
              </form>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button type="button" disabled={testDs.isPending} onClick={() => testDs.mutate()}
                  className="rounded-full border border-[var(--border)] px-3.5 py-1.5 text-sm disabled:opacity-50">
                  {testDs.isPending ? "測試中…" : "測試連線"}
                </button>
                {data.deepseek.configured && !dsConfirmClear && (
                  <button type="button" onClick={() => setDsConfirmClear(true)}
                    className="rounded-full border border-[var(--seal)] px-3.5 py-1.5 text-sm text-[var(--seal)]">
                    清除 key
                  </button>
                )}
                {dsConfirmClear && (
                  <>
                    <button type="button" disabled={clearDsKey.isPending} onClick={() => clearDsKey.mutate()}
                      className="rounded-full bg-[var(--seal)] px-3.5 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
                      確認清除
                    </button>
                    <button type="button" onClick={() => setDsConfirmClear(false)}
                      className="rounded-full border border-[var(--border)] px-3.5 py-1.5 text-sm">取消</button>
                  </>
                )}
              </div>
              {dsMessage && <p role="status" className="mt-2 text-sm leading-6 text-[var(--dim)]">{dsMessage}</p>}
            </section>
            <div className="mt-3">
              <p className="text-sm font-semibold">揚海設定（只影響此存檔）</p>
              <div className="mt-1.5 grid gap-1.5">
                {YANGHAI_MODES.map((m) => (
                  <button key={m.id} type="button" aria-pressed={s.yanghaiMode === m.id}
                    disabled={updateSettings.isPending}
                    onClick={() => updateSettings.mutate({ yanghaiMode: m.id })}
                    className={`rounded-xl px-3.5 py-2.5 text-left text-sm ${s.yanghaiMode === m.id
                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                      : "border border-[var(--border)] bg-[var(--surface)]"} disabled:opacity-60`}>
                    <span className="font-semibold">{m.label}</span>
                    <span className={`ml-2 ${s.yanghaiMode === m.id ? "" : "text-[var(--dim)]"}`}>{m.desc}</span>
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs leading-5 text-[var(--dim)]">
                改為完全獨行不會刪除已有私聊歷史；改回「只私聊」或「揚海同行＋私聊」即可再查看。
              </p>
            </div>

            <div className="mt-8 flex flex-wrap gap-2 pb-2">
              <button type="button" onClick={() => setView("saves")}
                className="flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm">
                <Save size={15} />存檔管理
              </button>
              <button type="button" disabled={rollback.isPending || busy}
                onClick={() => rollback.mutate()}
                className="flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm disabled:opacity-50">
                <RotateCcw size={15} />回溯上一回合
              </button>
              {!confirmReset ? (
                <button type="button" onClick={() => setConfirmReset(true)}
                  className="rounded-full border border-[var(--seal)] px-4 py-2 text-sm text-[var(--seal)]">
                  重開目前存檔
                </button>
              ) : (
                <>
                  <button type="button" disabled={reset.isPending} onClick={() => reset.mutate()}
                    className="rounded-full bg-[var(--seal)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                    確認清除目前存檔，重新開始
                  </button>
                  <button type="button" onClick={() => setConfirmReset(false)}
                    className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm">
                    取消
                  </button>
                </>
              )}
            </div>
            {notice && <p role="status" className="pb-2 text-xs text-[var(--seal)]">{notice}</p>}
          </div>
        )}

        {tab === "bag" && (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <h2 className="flex items-center gap-2 font-scroll text-xl font-black">
              背包
              <span className="flex items-center gap-1 text-sm font-normal text-[var(--gold)]">
                <Coins size={15} />{s.stones} 靈石
              </span>
            </h2>
            {s.inventory.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--dim)]">背包空空如也。去探索、煉丹、坊市入貨吧。</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {s.inventory.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 rounded-xl bg-[var(--surface)] px-3.5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {item.name}
                        <span className="ml-2 text-xs tabular-nums text-[var(--dim)]">x{item.qty}</span>
                        <span className="ml-2 text-xs text-[var(--gold)]">{item.kind}</span>
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-[var(--dim)]">{item.desc}</p>
                    </div>
                    {item.kind === "丹藥" && (
                      <button type="button" disabled={busy}
                        onClick={() => { setTab("story"); act.mutate({ text: `服用${item.name}` }); }}
                        className="shrink-0 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50">
                        服用
                      </button>
                    )}
                    {item.name === "上古功法殘頁" && (
                      <button type="button" disabled={busy}
                        onClick={() => { setTab("story"); act.mutate({ text: "參悟上古功法殘頁" }); }}
                        className="shrink-0 rounded-full bg-[var(--gold)] px-3.5 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
                        參悟
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-5 grid grid-cols-3 gap-2">
              {[
                { label: "煉回氣丹", text: "煉丹回氣丹" },
                { label: "煉療傷丹", text: "煉丹療傷丹" },
                { label: "煉聚氣丹", text: "煉丹聚氣丹" },
                { label: "鍛武器", text: "鍛器鑄劍" },
                { label: "鍛護甲", text: "鍛器護甲" },
                { label: "自創神通", text: "自創神通" },
              ].map((b) => (
                <button key={b.label} type="button" disabled={busy}
                  onClick={() => { setTab("story"); act.mutate({ text: b.text }); }}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-2.5 text-sm font-medium disabled:opacity-50">
                  {b.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs leading-5 text-[var(--dim)]">
              煉丹需要煉氣一層、丹方、丹爐、材料與靈力，失敗炸爐傷身：回氣丹（靈草x2）、療傷丹（靈草x3）、聚氣丹（靈草x2＋妖獸內丹x1）。鍛器需要煉氣一層、鍛錘或鍛造台與玄鐵礦：武器x3、護甲x2。丹爐、鍛錘、丹方坊市有售，拜入青嵐宗有丹爐與基礎丹方配給。
            </p>
          </div>
        )}

        {tab === "world" && (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <h2 className="font-scroll text-xl font-black">世界</h2>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
              {[
                ["所在區域", `${s.world.regionName}（${s.world.coord}）`],
                ["開發度", `${Math.round(s.world.development * 100)}%`],
                ["年齡 / 壽元", `${s.world.age} / ${s.world.lifespan} 年`],
                ["暴露度", `${s.world.exposure}`],
                ["已知情報", `${s.world.knownCount} 條`],
                ["物品圖鑑", `${s.world.registryCount} 種`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-[var(--surface)] px-3 py-2.5">
                  <p className="text-xs text-[var(--dim)]">{k}</p>
                  <p className="mt-0.5 font-semibold">{v}</p>
                </div>
              ))}
            </div>
            {s.world.factionsHere.length > 0 && (
              <p className="mt-2 text-xs text-[var(--dim)]">此地勢力：{s.world.factionsHere.join("、")}</p>
            )}
            {s.world.prep.length > 0 && (
              <p className="mt-1 text-xs text-[var(--dim)]">戰前準備：{s.world.prep.join("、")}</p>
            )}
            {s.world.goals.length > 0 && (
              <>
                <h3 className="mt-5 font-scroll text-base font-bold text-[var(--accent)]">長期目標</h3>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {s.world.goals.map((g) => <li key={g} className="rounded-xl bg-[var(--surface)] px-3.5 py-2.5">{g}</li>)}
                </ul>
              </>
            )}
            {s.world.plots.length > 0 && (
              <>
                <h3 className="mt-5 font-scroll text-base font-bold text-[var(--accent)]">田地</h3>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {s.world.plots.map((p, i) => (
                    <li key={i} className="rounded-xl bg-[var(--surface)] px-3.5 py-2.5">
                      {p.locationName}：{p.status === "planted" ? `${p.crop}生長中，第 ${p.readyDay} 日成熟` : "空地，可種植"}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {s.world.businesses.length > 0 && (
              <>
                <h3 className="mt-5 font-scroll text-base font-bold text-[var(--accent)]">生意</h3>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {s.world.businesses.map((b) => (
                    <li key={b.kind} className="rounded-xl bg-[var(--surface)] px-3.5 py-2.5">
                      {b.kind}：待收盈利 {b.pendingProfit} 靈石
                    </li>
                  ))}
                </ul>
              </>
            )}
            {s.world.anchors.length > 0 && (
              <>
                <h3 className="mt-5 font-scroll text-base font-bold text-[var(--accent)]">天下大勢</h3>
                <ul className="mt-2 space-y-1.5 text-sm text-[var(--dim)]">
                  {s.world.anchors.map((a) => (
                    <li key={a.title} className="rounded-xl bg-[var(--surface)] px-3.5 py-2.5">
                      {a.title}（約第 {a.day} 日，不論你參與與否都會發生）
                    </li>
                  ))}
                </ul>
              </>
            )}
            {s.world.agendas.length > 0 && (
              <>
                <h3 className="mt-6 font-scroll text-base font-bold text-[var(--accent)]">勢力動向</h3>
                <ul className="mt-2 space-y-2">
                  {s.world.agendas.map((a) => (
                    <li key={a.faction} className="rounded-xl bg-[var(--surface)] px-3.5 py-3 text-sm">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold">{a.faction}</span>
                        <span className="text-xs text-[var(--dim)]">{a.goal} · {a.progress}%</span>
                      </div>
                      <div className="mt-1.5"><Bar value={a.progress} max={100} color="var(--accent)" /></div>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {s.world.priceIndex.length > 0 && (
              <>
                <h3 className="mt-6 font-scroll text-base font-bold text-[var(--accent)]">坊市物價</h3>
                <div className="mt-2 grid grid-cols-3 gap-2 text-sm sm:grid-cols-5">
                  {s.world.priceIndex.map((p) => (
                    <p key={p.cat} className="rounded-xl bg-[var(--surface)] px-3 py-2.5 text-center">
                      <span className="block text-xs text-[var(--dim)]">{p.cat}</span>
                      <span className={`font-semibold tabular-nums ${p.idx > 1.05 ? "text-[var(--seal)]" : p.idx < 0.95 ? "text-[var(--accent)]" : ""}`}>
                        x{p.idx.toFixed(2)}
                      </span>
                    </p>
                  ))}
                </div>
              </>
            )}
            {s.world.npcMemory.length > 0 && (
              <>
                <h3 className="mt-6 font-scroll text-base font-bold text-[var(--accent)]">他們記得你</h3>
                <ul className="mt-2 space-y-1.5 text-sm leading-6">
                  {s.world.npcMemory.map((m, i) => (
                    <li key={i} className="rounded-xl bg-[var(--surface)] px-3.5 py-2.5">
                      <span className="font-semibold">{m.npcName}</span>
                      <span className="ml-2 text-xs text-[var(--dim)]">
                        {{ grudge: "記仇", gratitude: "記恩", witness: "目擊", rumor: "聽聞" }[m.kind] ?? m.kind} · {m.weight}
                      </span>
                      <span className="block text-[var(--dim)]">{m.detail}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {s.world.traces.length > 0 && (
              <>
                <h3 className="mt-6 font-scroll text-base font-bold text-[var(--accent)]">世界痕跡</h3>
                <ul className="mt-2 space-y-1.5 text-sm leading-6 text-[var(--dim)]">
                  {s.world.traces.map((t, i) => (
                    <li key={i} className="rounded-xl bg-[var(--surface)] px-3.5 py-2.5">{t}</li>
                  ))}
                </ul>
              </>
            )}
            {s.world.plugins.length > 0 && (
              <>
                <h3 className="mt-6 font-scroll text-base font-bold text-[var(--accent)]">自動化插件</h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {s.world.plugins.map((p) => (
                    <li key={p.id} className="rounded-xl bg-[var(--surface)] px-3.5 py-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold">{p.name}</span>
                        <span className="text-xs text-[var(--dim)]">
                          {{ candidate: "候選", active: "運行中", expired: "已到期", revoked: "已封印", promoted: "已轉正" }[p.status] ?? p.status}
                          {" "}· 用 {p.uses} 次 · 到第 {p.expiresDay} 日
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-[var(--dim)]">{p.testReport}</p>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs leading-5 text-[var(--dim)]">
                  在劇情說「啟用插件」「封印插件」「續期插件」管理。插件只可提議轉帳，守恆帳本批准才入帳。
                </p>
              </>
            )}

            <h3 className="mt-6 font-scroll text-base font-bold text-[var(--accent)]">地點</h3>
            <ul className="mt-2 space-y-2">
              {s.locations.map((l) => (
                <li key={l.id} className="flex items-center gap-3 rounded-xl bg-[var(--surface)] px-3.5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {l.name}
                      {l.id === s.locationId && <span className="ml-2 text-xs text-[var(--seal)]">身處此地</span>}
                      <span className="ml-2 text-xs text-[var(--dim)]">靈氣 x{l.aura} · 危險 {l.danger}</span>
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-[var(--dim)]">{l.desc}</p>
                  </div>
                  {l.id !== s.locationId && (
                    <button type="button" disabled={busy}
                      onClick={() => { setTab("story"); act.mutate({ text: `前往${l.name}` }); }}
                      className="shrink-0 rounded-full border border-[var(--accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--accent)] disabled:opacity-50">
                      前往
                    </button>
                  )}
                </li>
              ))}
            </ul>

            <h3 className="mt-6 font-scroll text-base font-bold text-[var(--accent)]">人物</h3>
            <ul className="mt-2 space-y-2">
              {s.npcs.map((n) => (
                <li key={n.id} className="rounded-xl bg-[var(--surface)] px-3.5 py-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-semibold">
                      {n.name}
                      <span className="ml-2 text-xs font-normal text-[var(--dim)]">{n.role} · {n.realm} · 在{n.locationName}</span>
                    </p>
                    <span className="shrink-0 text-xs tabular-nums text-[var(--dim)]">好感 {n.affinity} · 信任 {n.trustTier} · {n.mood}</span>
                  </div>
                  <div className="mt-1.5"><Bar value={n.affinity} max={100} color="var(--gold)" /></div>
                  <p className="mt-1.5 text-xs leading-5 text-[var(--dim)]">
                    {n.traitPhrase} · 正忙於{n.busyWith}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-1">
                    {n.skills.map((sk) => (
                      <span key={sk.name} className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[11px] text-[var(--dim)]">
                        {sk.name}·{sk.levelLabel}
                      </span>
                    ))}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[var(--dim)]">對你的記憶：{n.memoryOfYou}</p>
                </li>
              ))}
            </ul>

            <h3 className="mt-6 font-scroll text-base font-bold text-[var(--accent)]">勢力</h3>
            <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
              {s.factions.map((f) => (
                <p key={f.name} className="flex items-center justify-between rounded-xl bg-[var(--surface)] px-3 py-2.5">
                  <span>{f.name}</span>
                  <span className={`tabular-nums ${f.rel > 0 ? "text-[var(--accent)]" : f.rel < 0 ? "text-[var(--seal)]" : "text-[var(--dim)]"}`}>
                    {f.rel > 0 ? `+${f.rel}` : f.rel}
                  </span>
                </p>
              ))}
            </div>

            {s.rumors.length > 0 && (
              <>
                <h3 className="mt-6 flex items-center gap-1.5 font-scroll text-base font-bold text-[var(--accent)]">
                  <ScrollText size={16} />修仙界傳聞
                </h3>
                <ul className="mt-2 space-y-1.5 text-sm leading-6 text-[var(--dim)]">
                  {s.rumors.map((r, i) => <li key={i} className="rounded-xl bg-[var(--surface)] px-3.5 py-2.5">{r}</li>)}
                </ul>
              </>
            )}

            <h3 className="mt-6 font-scroll text-base font-bold text-[var(--accent)]">世界生長記錄</h3>
            <ul className="mt-2 space-y-1.5 pb-2 text-xs leading-5 text-[var(--dim)]">
              {s.growthLog.map((g, i) => <li key={i}>{g}</li>)}
            </ul>
          </div>
        )}

        {tab === "systems" && (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <h2 className="font-scroll text-xl font-black">我的系統</h2>
            <p className="mt-1 text-sm leading-6 text-[var(--dim)]">
              在劇情中說「開一間舖，長期經營」或「建立交易所」，確認並投入本金後，這裡會生成獨立管理頁。數字與世界同步，操作經天道裁決。
            </p>
            {s.systems.length === 0 && (
              <p className="mt-4 rounded-xl bg-[var(--surface)] px-3.5 py-3 text-sm text-[var(--dim)]">
                暫未有自創系統。試下在劇情輸入「我想開一間舖」。
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {s.systems.map((sys) => (
                <button key={sys.id} type="button"
                  onClick={() => setActiveSystem(sys.id)}
                  aria-pressed={(activeSystem || s.systems[0]?.id) === sys.id}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
                    (activeSystem || s.systems[0]?.id) === sys.id
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                      : "border-[var(--border)] bg-[var(--surface)]"}`}>
                  {sys.pinned ? "📌 " : ""}{sys.title}
                </button>
              ))}
            </div>
            {s.systems.filter((sys) => sys.id === (activeSystem || s.systems[0]?.id)).map((sys) => (
              <div key={sys.id} className="mt-4 space-y-3 pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-scroll text-lg font-bold">{sys.title}</h3>
                    <p className="text-xs text-[var(--dim)]">{sys.subtitle}</p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button type="button" disabled={busy}
                      onClick={() => systemCmd.mutate({ systemId: sys.id, command: "system.pin" })}
                      className="rounded-full border border-[var(--border)] px-3 py-1 text-xs disabled:opacity-50">
                      {sys.pinned ? "取消釘選" : "釘選"}
                    </button>
                    <button type="button" disabled={busy}
                      onClick={() => systemCmd.mutate({ systemId: sys.id, command: "system.archive" })}
                      className="rounded-full border border-[var(--border)] px-3 py-1 text-xs disabled:opacity-50">
                      收納
                    </button>
                  </div>
                </div>
                {sys.sections.map((section, i) => (
                  <SystemSection key={i} section={section} sysId={sys.id} busy={busy || systemCmd.isPending}
                    onCommand={(args) => systemCmd.mutate(args)} />
                ))}
              </div>
            ))}
            {s.archivedSystems.length > 0 && (
              <div className="mt-5">
                <h3 className="font-scroll text-base font-bold text-[var(--accent)]">已收納</h3>
                {s.archivedSystems.map((a) => (
                  <div key={a.id} className="mt-2 flex items-center justify-between rounded-xl bg-[var(--surface)] px-3.5 py-2.5 text-sm">
                    <span>{a.title}</span>
                    <button type="button" disabled={busy}
                      onClick={() => systemCmd.mutate({ systemId: a.id, command: "system.reopen" })}
                      className="rounded-full border border-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--accent)] disabled:opacity-50">
                      恢復
                    </button>
                  </div>
                ))}
              </div>
            )}
            {notice && <p role="status" className="pt-2 text-xs text-[var(--seal)]">{notice}</p>}
          </div>
        )}

        {tab === "yanghai" && s.yanghaiMode !== "solo" && (
          <>
            <div className="shrink-0 px-4 pt-3">
              <h2 className="font-scroll text-xl font-black">揚海</h2>
              <p className="mt-0.5 text-xs text-[var(--dim)]">
                {s.yanghaiMode === "companion"
                  ? `揚海與${s.playerName}同行；私下主人同三花傾偈，唔影響劇情，不改變世界狀態。`
                  : "此存檔只保留私聊，揚海不在世界內同行；私下主人同三花傾偈，不改變世界狀態。"}
              </p>
            </div>
            <div ref={chatRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
              {data.privateMessages.length === 0 && (
                <p className="text-sm leading-6 text-[var(--dim)]">
                  揚海挨過嚟，細聲講：「主人，呢度得我哋兩個，唔使扮{ s.playerName }啦。你想同三花講咩呀？」
                </p>
              )}
              {data.privateMessages.map((m) => (
                <div key={m.id} className={`mb-2.5 flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <p className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[15px] leading-6 ${
                    m.role === "user"
                      ? "rounded-br-sm bg-[var(--accent)] text-[var(--on-accent)]"
                      : "rounded-bl-sm bg-[var(--surface)]"
                  }`}>
                    {m.text}
                  </p>
                </div>
              ))}
              {chat.isPending && <p className="text-sm text-[var(--dim)] breathe">三花打字中…</p>}
            </div>
            {chatMeta && (
              <p className="shrink-0 px-4 pb-1 text-right text-[11px] tabular-nums text-[var(--dim)]">{chatMeta}</p>
            )}
            <form onSubmit={submitChat}
              className="flex shrink-0 gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-3 py-2">
              <input {...FIELDS.chatYanghai.text} aria-label="同揚海講嘢" value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="同三花講句嘢…"
                className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-base outline-none focus:border-[var(--accent)]" />
              <button type="submit" disabled={chat.isPending} aria-label="傳送"
                className="flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--seal)] px-4 py-2.5 font-semibold text-white disabled:opacity-50">
                <Send size={16} />傳送
              </button>
            </form>
            {notice && <p role="status" className="bg-[var(--surface)] px-4 pb-1.5 text-xs text-[var(--seal)]">{notice}</p>}
          </>
        )}
      </main>
      </OneScreen.Fill>

      <nav aria-label="主導航" className="relative shrink-0 border-t border-[var(--border)] bg-[var(--surface)] pb-safe">
        <div className="mx-auto grid w-full max-w-3xl"
          style={{ gridTemplateColumns: `repeat(${s.yanghaiMode === "solo" ? 5 : 6}, minmax(0, 1fr))` }}>
          {TABS.filter((t) => s.yanghaiMode !== "solo" || t.id !== "yanghai").map(({ id, label, Icon }) => (
            <button key={id} type="button" onClick={() => setTab(id)}
              aria-label={label} aria-current={tab === id ? "page" : undefined}
              className={`relative flex flex-col items-center gap-0.5 py-2 text-xs ${
                tab === id ? "font-bold text-[var(--accent)]" : "text-[var(--dim)]"
              }`}>
              <Icon size={21} />
              {label}
              {id === "systems" && s.systems.length > 0 && (
                <span className="absolute right-1/2 top-1 translate-x-5 rounded-full bg-[var(--seal)] px-1 text-[10px] font-bold text-white">{s.systems.length}</span>
              )}
              {id === "story" && s.pending && tab !== "story" && (
                <span className="absolute right-1/2 top-1.5 h-2 w-2 translate-x-4 rounded-full bg-[var(--seal)]" />
              )}
            </button>
          ))}
        </div>
      </nav>
    </OneScreen>
  );
}
