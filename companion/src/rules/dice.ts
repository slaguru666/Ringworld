export interface DieTerm {
  sign: 1 | -1;
  count: number;
  sides: number;
  results: number[];
}

export interface DiceResult {
  formula: string;
  total: number;
  terms: DieTerm[];
  flat: number;
  /** Human-readable breakdown, e.g. "[4, 2] + 3". */
  detail: string;
}

export function randomInt(sides: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] % sides) + 1;
}

const TERM_RE = /([+-]?)\s*(\d*)\s*(d\s*(\d+|%))?/gi;

/** Accepts formulas like "1d100", "2d6+6", "1d10+1-1d4", "d20", "+1d6", "3". */
export function parseFormula(formula: string): { dice: Array<Omit<DieTerm, "results">>; flat: number } | null {
  const clean = String(formula || "").replace(/\s+/g, "").toLowerCase();
  if (!clean || !/^[+-]?(\d*d(\d+|%)|\d+)([+-](\d*d(\d+|%)|\d+))*$/.test(clean)) return null;
  const dice: Array<Omit<DieTerm, "results">> = [];
  let flat = 0;
  for (const match of clean.matchAll(TERM_RE)) {
    if (!match[0]) continue;
    const sign: 1 | -1 = match[1] === "-" ? -1 : 1;
    if (match[3]) {
      const count = Math.max(1, Math.min(100, Number(match[2] || 1)));
      const sides = match[4] === "%" ? 100 : Math.max(2, Math.min(1000, Number(match[4])));
      dice.push({ sign, count, sides });
    } else if (match[2]) {
      flat += sign * Number(match[2]);
    }
  }
  return { dice, flat };
}

export function rollFormula(formula: string): DiceResult | null {
  const parsed = parseFormula(formula);
  if (!parsed) return null;
  const terms: DieTerm[] = parsed.dice.map((d) => ({
    ...d,
    results: Array.from({ length: d.count }, () => randomInt(d.sides))
  }));
  const total = terms.reduce((sum, t) => sum + t.sign * t.results.reduce((a, b) => a + b, 0), 0) + parsed.flat;
  const parts = terms.map((t, i) => `${i === 0 && t.sign > 0 ? "" : t.sign > 0 ? "+ " : "− "}[${t.results.join(", ")}]`);
  if (parsed.flat) parts.push(`${parsed.flat > 0 ? "+" : "−"} ${Math.abs(parsed.flat)}`);
  return { formula: formula.replace(/\s+/g, ""), total, terms, flat: parsed.flat, detail: parts.join(" ") };
}

/** Combine a weapon formula with a damage modifier ("0", "+1d4", "-1d6"). */
export function withDamageMod(formula: string, damageMod: string): string {
  const mod = String(damageMod || "").trim();
  if (!mod || mod === "0") return formula;
  return `${formula}${mod.startsWith("-") || mod.startsWith("+") ? mod : `+${mod}`}`;
}
