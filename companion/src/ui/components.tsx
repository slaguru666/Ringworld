import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { dismissPopup, onPopup, type RollPopup } from "./roll";

export function Stepper(props: { value: number; onChange: (v: number) => void; min?: number; max?: number; small?: boolean; label?: string }) {
  const { value, onChange, min = -999, max = 999 } = props;
  const set = (v: number) => onChange(Math.max(min, Math.min(max, v)));
  return (
    <span class={`stepper${props.small ? " small" : ""}`}>
      <button type="button" aria-label={`Decrease ${props.label ?? ""}`} onClick={() => set(value - 1)}>
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        value={value}
        aria-label={props.label}
        onChange={(e) => set(Number((e.target as HTMLInputElement).value) || 0)}
      />
      <button type="button" aria-label={`Increase ${props.label ?? ""}`} onClick={() => set(value + 1)}>
        +
      </button>
    </span>
  );
}

export function Meter(props: { value: number; max: number; tone?: "hp" | "energy" | "ammo" }) {
  const pct = props.max > 0 ? Math.max(0, Math.min(100, (props.value / props.max) * 100)) : 0;
  const low = pct <= 25;
  return (
    <span class={`meter ${props.tone ?? "hp"}${low ? " low" : ""}`}>
      <span style={{ width: `${pct}%` }} />
    </span>
  );
}

export function Modal(props: { title: string; onClose: () => void; children: ComponentChildren; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div class="modal-backdrop" onClick={(e) => e.target === e.currentTarget && props.onClose()}>
      <div class={`modal${props.wide ? " wide" : ""}`} role="dialog" aria-label={props.title}>
        <header>
          <h3>{props.title}</h3>
          <button type="button" class="ghost" aria-label="Close" onClick={props.onClose}>
            ✕
          </button>
        </header>
        <div class="modal-body">{props.children}</div>
      </div>
    </div>
  );
}

export function RollOverlay() {
  const [popup, setPopup] = useState<RollPopup | null>(null);
  useEffect(() => {
    const off = onPopup(setPopup);
    return () => {
      off();
    };
  }, []);
  useEffect(() => {
    if (!popup) return;
    const t = setTimeout(() => setPopup(null), popup.lines?.length ? 9000 : 4500);
    return () => clearTimeout(t);
  }, [popup?.id]);
  if (!popup) return null;
  return (
    <div class={`roll-pop ${popup.outcome}`} key={popup.id} onClick={() => dismissPopup()} role="status">
      <div class="roll-who">{popup.who}</div>
      <div class="roll-title">{popup.title}</div>
      <div class="roll-big">{popup.big}</div>
      <div class="roll-sub">{popup.sub}</div>
      {popup.lines?.map((l) => (
        <div class="roll-line">{l}</div>
      ))}
    </div>
  );
}

export function RingMark(props: { size?: number }) {
  const s = props.size ?? 28;
  return (
    <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="32" rx="28" ry="10" fill="none" stroke="var(--accent)" stroke-width="4" transform="rotate(-20 32 32)" />
      <circle cx="32" cy="32" r="6" fill="var(--sun)" />
    </svg>
  );
}

export function Monogram(props: { name: string; portrait?: string; size?: number }) {
  const s = props.size ?? 48;
  if (props.portrait) return <img class="monogram" src={props.portrait} width={s} height={s} alt="" />;
  const letters = props.name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span class="monogram" style={{ width: s, height: s, fontSize: s * 0.38 }}>
      {letters || "?"}
    </span>
  );
}

export function Tabs<T extends string>(props: { value: T; options: Array<{ value: T; label: string }>; onChange: (v: T) => void }) {
  return (
    <div class="tabs" role="tablist">
      {props.options.map((o) => (
        <button type="button" role="tab" aria-selected={props.value === o.value} class={props.value === o.value ? "active" : ""} onClick={() => props.onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------- in-app confirm (browser confirm() is blocked in some embeds) ----------

type Ask = { message: string; okLabel: string; resolve: (ok: boolean) => void };
let askListener: ((a: Ask | null) => void) | null = null;

export function ask(message: string, okLabel = "Yes"): Promise<boolean> {
  return new Promise((resolve) => {
    if (!askListener) return resolve(true);
    askListener({ message, okLabel, resolve });
  });
}

export function ConfirmHost() {
  const [pending, setPending] = useState<Ask | null>(null);
  useEffect(() => {
    askListener = setPending;
    return () => {
      askListener = null;
    };
  }, []);
  if (!pending) return null;
  const done = (ok: boolean) => {
    pending.resolve(ok);
    setPending(null);
  };
  return (
    <Modal title="Confirm" onClose={() => done(false)}>
      <p>{pending.message}</p>
      <div class="row-actions">
        <button type="button" class="primary" onClick={() => done(true)}>
          {pending.okLabel}
        </button>
        <button type="button" class="ghost" onClick={() => done(false)}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}
