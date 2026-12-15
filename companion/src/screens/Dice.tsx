import { useState } from "preact/hooks";
import { Stepper, ask } from "../ui/components";
import { formulaRoll, percentileCheck } from "../ui/roll";
import { clearLog, log, useStore } from "../store";
import { listHitLocationSchemas, getHitLocationSchemaById, randomInt } from "../rules";
import { showPopup } from "../ui/roll";

const QUICK = ["1d100", "1d20", "1d10", "1d8", "1d6", "2d6", "3d6", "1d4"];

export function Dice() {
  const entries = useStore((s) => s.log);
  const [target, setTarget] = useState(50);
  const [formula, setFormula] = useState("2d6+6");
  const [schema, setSchema] = useState("humanoid");
  const [err, setErr] = useState("");

  return (
    <section class="dice">
      <div class="dice-grid">
        <div class="panel">
          <h2>Percentile check</h2>
          <p class="muted small">Roll under the target. Special ≤ ⅕ target; fumble on 96–00 (00 only when target ≥ 50).</p>
          <div class="target-pick">
            <Stepper value={target} min={0} max={99} label="target" onChange={setTarget} />
            <span class="muted">%</span>
          </div>
          <div class="quick">
            {[25, 40, 50, 60, 75].map((t) => (
              <button type="button" class={t === target ? "on" : ""} onClick={() => setTarget(t)}>
                {t}
              </button>
            ))}
          </div>
          <button type="button" class="primary big" onClick={() => percentileCheck("Table", "d100 check", target)}>
            ⚄ Roll d100 vs {target}%
          </button>
          <h3>Resistance table</h3>
          <Resistance />
        </div>

        <div class="panel">
          <h2>Any dice</h2>
          <div class="quick">
            {QUICK.map((f) => (
              <button type="button" onClick={() => formulaRoll("Table", f, f)}>
                {f}
              </button>
            ))}
          </div>
          <form class="inline" onSubmit={(ev) => {
            ev.preventDefault();
            const r = formulaRoll("Table", formula, formula);
            setErr(r ? "" : "Try a formula like 2d6+3 or 1d10+1d4.");
          }}>
            <input value={formula} onInput={(ev) => setFormula((ev.target as HTMLInputElement).value)} aria-label="Dice formula" />
            <button type="submit" class="primary">
              Roll
            </button>
          </form>
          {err && <p class="bad small">{err}</p>}

          <h3>Hit location</h3>
          <div class="inline">
            <select value={schema} onChange={(ev) => setSchema((ev.target as HTMLSelectElement).value)}>
              {listHitLocationSchemas().map((s) => (
                <option value={s.id}>{s.label}</option>
              ))}
            </select>
            <button type="button" onClick={() => {
              const sc = getHitLocationSchemaById(schema);
              const roll = randomInt(20);
              const entry = sc.entries.find((x) => roll >= x.min && roll <= x.max) ?? sc.entries[0];
              log({ who: "Table", title: `Hit location (${sc.label})`, detail: `d20 = ${roll} → ${entry.label}`, outcome: "info", value: roll });
              showPopup({ who: "Table", title: `Hit location · ${sc.label}`, big: String(roll), sub: entry.label, outcome: "info" });
            }}>
              ⚄ d20
            </button>
          </div>
          <table class="mini-table">
            <tbody>
              {getHitLocationSchemaById(schema).entries.slice().sort((a, b) => a.min - b.min).map((x) => (
                <tr>
                  <td class="mono">{x.min === x.max ? x.min : `${x.min}–${x.max}`}</td>
                  <td>{x.label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div class="panel log-panel">
          <div class="section-head">
            <h2>Roll log</h2>
            {entries.length > 0 && (
              <button type="button" class="ghost" onClick={() => ask("Clear the roll log?").then((ok) => ok && clearLog())}>
                Clear
              </button>
            )}
          </div>
          {entries.length === 0 && <p class="muted">Rolls from every screen land here.</p>}
          <ul class="log">
            {entries.map((l) => (
              <li class={l.outcome}>
                <span class="log-time mono">{new Date(l.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                <span class="grow">
                  <b>{l.who}</b> · {l.title}
                  <span class="muted small"> {l.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** BRP resistance table: 50% + (active − passive) × 5. */
function Resistance() {
  const [active, setActive] = useState(10);
  const [passive, setPassive] = useState(10);
  const chance = Math.max(0, Math.min(100, 50 + (active - passive) * 5));
  return (
    <div class="resist">
      <label>
        Active <Stepper small value={active} min={1} max={99} label="active" onChange={setActive} />
      </label>
      <label>
        Passive <Stepper small value={passive} min={1} max={99} label="passive" onChange={setPassive} />
      </label>
      <button type="button" onClick={() => percentileCheck("Table", `Resistance ${active} vs ${passive}`, Math.min(99, chance))}>
        Roll {chance}%
      </button>
    </div>
  );
}
