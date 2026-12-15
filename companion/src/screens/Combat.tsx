import { useState } from "preact/hooks";
import { Stepper, ask } from "../ui/components";
import { setCombat, useStore, log, type Combatant } from "../store";
import { actionRanking, encumbrance, uid } from "../rules";

const MAJOR = ["Melee attack", "Aim ranged weapon", "Draw / stow weapon", "Stand / recover", "Perception skill", "Unarmed combat", "Other major action"];
const MINOR = ["Fire ranged weapon", "Fall prone", "Rise", "Other minor action"];

const effectiveAr = (c: Combatant) => Math.max(1, actionRanking(c.dex) + c.arPenalty);

export function Combat() {
  const combat = useStore((s) => s.combat);
  const explorers = useStore((s) => s.explorers.filter((e) => e.alive));
  const [name, setName] = useState("");
  const [dex, setDex] = useState(12);

  const add = (c: Omit<Combatant, "id" | "readyAt" | "action">) =>
    setCombat((s) => ({ ...s, combatants: [...s.combatants, { ...c, id: uid(), readyAt: null, action: "" }] }));

  const schedule = (id: string, action: string, major: boolean) =>
    setCombat((s) => {
      const c = s.combatants.find((x) => x.id === id)!;
      c.readyAt = s.impulse + (major ? effectiveAr(c) : 1);
      c.action = action;
      log({ who: c.name, title: "Impulse clock", detail: `${action} → completes at impulse ${c.readyAt}`, outcome: "info" });
      return s;
    });

  const nextCompletion = () =>
    setCombat((s) => {
      const pending = s.combatants.filter((c) => c.readyAt !== null && c.readyAt > s.impulse).map((c) => c.readyAt!) as number[];
      if (pending.length) s.impulse = Math.min(...pending);
      else s.impulse += 1;
      return s;
    });

  const sorted = [...combat.combatants].sort((a, b) => (a.readyAt ?? Infinity) - (b.readyAt ?? Infinity) || effectiveAr(a) - effectiveAr(b));
  const notIn = explorers.filter((e) => !combat.combatants.some((c) => c.explorerId === e.id));

  return (
    <section class="combat">
      <div class="clock panel">
        <div>
          <div class="muted small">IMPULSE</div>
          <div class="impulse-num">{combat.impulse}</div>
        </div>
        <div class="row-actions wrap">
          <button type="button" class="primary big" onClick={nextCompletion}>
            ▶ Next completion
          </button>
          <button type="button" onClick={() => setCombat((s) => ({ ...s, impulse: s.impulse + 1 }))}>
            +1 impulse
          </button>
          <button type="button" class="ghost" onClick={() => ask("Reset the clock and clear actions?").then((ok) => ok && setCombat((s) => ({ impulse: 0, combatants: s.combatants.map((c) => ({ ...c, readyAt: null, action: "" })) })))}>
            Reset
          </button>
          <button type="button" class="ghost danger" onClick={() => ask("Remove everyone from the fight?").then((ok) => ok && setCombat(() => ({ impulse: 0, combatants: [] })))}>
            End combat
          </button>
        </div>
        <p class="muted small">
          Major actions complete after the combatant's Action Ranking in impulses (lower AR is faster; encumbrance adds to it). Minor actions take 1 impulse.
        </p>
      </div>

      <div class="combatants">
        {sorted.length === 0 && <p class="muted">Add explorers and opponents below to start the clock.</p>}
        {sorted.map((c) => {
          const due = c.readyAt !== null && c.readyAt <= combat.impulse;
          const idle = c.readyAt === null || due;
          return (
            <div class={`combatant card${due ? " due" : ""}${c.readyAt === null ? " idle" : ""}`}>
              <div class="grow">
                <div class="card-title">
                  {c.name} <span class="muted small">DEX {c.dex} · AR {effectiveAr(c)}</span>
                </div>
                <div class="small">
                  {c.readyAt === null ? (
                    <span class="muted">Idle — choose an action</span>
                  ) : due ? (
                    <span class="good">✔ {c.action} completes now — resolve it, then pick the next action</span>
                  ) : (
                    <span>
                      {c.action} · completes at impulse <b>{c.readyAt}</b> ({c.readyAt - combat.impulse} to go)
                    </span>
                  )}
                </div>
                {idle && (
                  <div class="action-pick">
                    <select onChange={(ev) => {
                      const v = (ev.target as HTMLSelectElement).value;
                      if (v) schedule(c.id, v, true);
                      (ev.target as HTMLSelectElement).value = "";
                    }}>
                      <option value="">Major action ({effectiveAr(c)} imp)…</option>
                      {MAJOR.map((m) => (
                        <option>{m}</option>
                      ))}
                    </select>
                    <select onChange={(ev) => {
                      const v = (ev.target as HTMLSelectElement).value;
                      if (v) schedule(c.id, v, false);
                      (ev.target as HTMLSelectElement).value = "";
                    }}>
                      <option value="">Minor action (1 imp)…</option>
                      {MINOR.map((m) => (
                        <option>{m}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              <div class="item-actions">
                {c.explorerId && (
                  <a class="btn ghost" href={`#x-${c.explorerId}`}>
                    Sheet
                  </a>
                )}
                <button type="button" class="ghost" onClick={() => setCombat((s) => ({ ...s, combatants: s.combatants.filter((x) => x.id !== c.id) }))}>
                  ✕
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div class="panel">
        <h3>Add to the fight</h3>
        {notIn.length > 0 && (
          <div class="quick">
            {notIn.map((e) => (
              <button type="button" onClick={() => add({ name: e.name, dex: e.characteristics.dex, arPenalty: encumbrance(e).arPenalty, explorerId: e.id })}>
                + {e.name}
              </button>
            ))}
          </div>
        )}
        <form class="inline" onSubmit={(ev) => {
          ev.preventDefault();
          if (!name.trim()) return;
          add({ name: name.trim(), dex, arPenalty: 0 });
          setName("");
        }}>
          <input placeholder="Opponent name" value={name} onInput={(ev) => setName((ev.target as HTMLInputElement).value)} />
          <span class="muted small">DEX</span>
          <Stepper small value={dex} min={1} max={40} label="DEX" onChange={setDex} />
          <button type="submit">Add</button>
        </form>
      </div>
    </section>
  );
}
