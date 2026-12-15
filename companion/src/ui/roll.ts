import { classifyPercentile, outcomeLabel, rollFormula, randomInt, type DiceResult } from "../rules";
import { log, type LogEntry } from "../store";

export interface RollPopup {
  id: number;
  title: string;
  who: string;
  big: string;
  sub: string;
  outcome: NonNullable<LogEntry["outcome"]>;
  lines?: string[];
}

type Listener = (p: RollPopup | null) => void;
const listeners = new Set<Listener>();
let seq = 0;

export function onPopup(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function showPopup(p: Omit<RollPopup, "id">) {
  const popup = { ...p, id: ++seq };
  listeners.forEach((l) => l(popup));
}

export function dismissPopup() {
  listeners.forEach((l) => l(null));
}

export interface CheckResult {
  roll: number;
  target: number;
  outcome: "special" | "success" | "failure" | "fumble";
  isSuccess: boolean;
  isSpecial: boolean;
  isFumble: boolean;
}

/** d100 roll-under check: special at ≤ 1/5 target, fumble 96–00 (or 00 when target ≥ 50). */
export function percentileCheck(who: string, title: string, target: number, opts: { quiet?: boolean; extra?: string[] } = {}): CheckResult {
  const roll = randomInt(100);
  const r = classifyPercentile(roll, target) as CheckResult;
  const label = outcomeLabel(r.outcome);
  const sub = `${label} · target ${r.target}% · special ≤ ${Math.max(1, Math.floor(r.target / 5))}`;
  log({ who, title, detail: `${String(roll).padStart(2, "0")} vs ${r.target}% → ${label}`, outcome: r.outcome, value: roll });
  if (!opts.quiet) showPopup({ who, title, big: roll === 100 ? "00" : String(roll).padStart(2, "0"), sub, outcome: r.outcome, lines: opts.extra });
  return r;
}

export function formulaRoll(who: string, title: string, formula: string, opts: { quiet?: boolean; outcome?: LogEntry["outcome"] } = {}): DiceResult | null {
  const result = rollFormula(formula);
  if (!result) return null;
  log({ who, title, detail: `${result.formula}: ${result.detail} = ${result.total}`, outcome: opts.outcome ?? "info", value: result.total });
  if (!opts.quiet) showPopup({ who, title, big: String(result.total), sub: `${result.formula} · ${result.detail}`, outcome: opts.outcome ?? "info" });
  return result;
}
