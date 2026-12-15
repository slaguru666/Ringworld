import { classifyPercentile, outcomeLabel, type PercentileOutcome } from "../../../src/module/utils/percentile";
import { SPECIES_CATALOG, PURSUIT_CATALOG } from "../../../src/module/world-catalog";
import { RINGWORLD_BASE_SKILLS, normalizeSkillName } from "../../../src/module/data-base-skills";
import { getHitLocationSchemaById, inferHitLocationSchemaId, type HitLocationSchema } from "../../../src/module/hit-location-schemas";
import type { HitLocationSlug } from "../../../src/module/constants";
import { randomInt, rollFormula } from "./dice";

export { classifyPercentile, outcomeLabel };
export type { PercentileOutcome };

export type Gravity = "light" | "normal" | "heavy";
export type CharKey = "str" | "mas" | "con" | "int" | "pow" | "dex" | "app" | "edu";
export const CHAR_KEYS: CharKey[] = ["str", "mas", "con", "int", "pow", "dex", "app", "edu"];
export const CHAR_LABELS: Record<CharKey, string> = {
  str: "Strength",
  mas: "Mass",
  con: "Constitution",
  int: "Intelligence",
  pow: "Power",
  dex: "Dexterity",
  app: "Appearance",
  edu: "Education"
};

export type Characteristics = Record<CharKey, number> & { age: number };

export interface Skill {
  id: string;
  name: string;
  category: string;
  value: number;
  base: number;
  alloc: { education: number; pursuits: number; special: number };
  check: boolean;
}

export interface Weapon {
  id: string;
  name: string;
  linkedSkill: string;
  attackType: "melee" | "ranged";
  damageFormula: string;
  range: { close: string; medium: string; long: string };
  energyUsedPerAttack: number;
  ammoUsedPerAttack: number;
  ammo: { value: number; max: number };
  powerPackId: string;
  weight: number;
  carried: boolean;
  notes: string;
}

export interface Armor {
  id: string;
  name: string;
  value: number;
  coverage: Record<string, boolean>;
  worn: boolean;
  weight: number;
  notes: string;
}

export interface Gear {
  id: string;
  name: string;
  qty: number;
  weight: number;
  cost: number;
  isPowerPack: boolean;
  energy: { value: number; max: number };
  carried: boolean;
  notes: string;
}

export interface Explorer {
  id: string;
  version: 1;
  name: string;
  player: string;
  portrait: string;
  species: string;
  gravity: Gravity;
  homeworld: string;
  pursuits: Array<{ name: string; years: number }>;
  characteristics: Characteristics;
  hp: number;
  locations: Record<HitLocationSlug, number>;
  conditions: string[];
  skills: Skill[];
  weapons: Weapon[];
  armor: Armor[];
  gear: Gear[];
  credits: number;
  notes: string;
  createdAt: number;
  updatedAt: number;
  alive: boolean;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const clampChar = (v: number) => Math.max(1, Math.min(99, Math.floor(Number(v) || 0)));

// ---------- characteristic generation (mirrors src/module/character-tools.ts) ----------

export const GRAVITY_FORMULAS: Record<Gravity, Record<"str" | "mas" | "con" | "dex", string>> = {
  light: { str: "2d6+3", mas: "2d6+3", con: "2d6+6", dex: "2d6+9" },
  normal: { str: "2d6+6", mas: "2d6+6", con: "2d6+6", dex: "2d6+6" },
  heavy: { str: "2d6+9", mas: "2d6+9", con: "2d6+3", dex: "2d6+6" }
};

export function formulaFor(key: CharKey | "age", gravity: Gravity): string {
  if (key === "str" || key === "mas" || key === "con" || key === "dex") return GRAVITY_FORMULAS[gravity][key];
  if (key === "edu") return "10 + 1d6 per die, rolling on while the die shows 5–6";
  if (key === "age") return "1d20+16";
  return "2d6+6";
}

function rollEdu(): number {
  let edu = 10;
  for (;;) {
    const die = randomInt(6);
    edu += die;
    if (die <= 4) break;
  }
  return clampChar(edu);
}

export function rollOne(key: CharKey | "age", gravity: Gravity): number {
  if (key === "edu") return rollEdu();
  return rollFormula(formulaFor(key, gravity))!.total;
}

export function speciesByName(name: string) {
  return SPECIES_CATALOG.find((s) => s.name === name);
}

export function applySpeciesMods(base: Characteristics, speciesName: string): Characteristics {
  const mods = speciesByName(speciesName)?.modifiers;
  if (!mods) return base;
  const out = { ...base };
  for (const key of CHAR_KEYS) out[key] = clampChar(base[key] + Number(mods[key] || 0));
  out.age = clampChar(base.age + Number(mods.age || 0));
  return out;
}

export function rollCharacteristics(gravity: Gravity): Characteristics {
  const out = {} as Characteristics;
  for (const key of CHAR_KEYS) out[key] = rollOne(key, gravity);
  out.age = rollOne("age", gravity);
  return out;
}

// ---------- derived values (mirrors src/module/actor/RingworldActor.ts) ----------

export function damageMod(str: number, mas: number): string {
  const total = str + mas;
  if (total <= 12) return "-1d6";
  if (total <= 24) return "-1d4";
  if (total <= 32) return "0";
  if (total <= 40) return "+1d4";
  if (total <= 56) return "+1d6";
  if (total <= 72) return "+2d6";
  return "+3d6";
}

export function actionRanking(dex: number): number {
  if (dex <= 4) return 7;
  if (dex <= 8) return 6;
  if (dex <= 12) return 5;
  if (dex <= 16) return 4;
  if (dex <= 20) return 3;
  if (dex <= 24) return 2;
  return 1;
}

const pct = (v: number) => Math.max(0, Math.min(99, v));

export function derivedRolls(c: Characteristics) {
  return {
    health: pct(c.con * 5),
    reasoning: pct(c.int * 5),
    luck: pct(c.pow * 5),
    dodge: pct(c.dex * 5)
  };
}

export const CATEGORY_ROOTS: Record<string, { key: string; label: string; of: (c: Characteristics) => number }> = {
  Agility: { key: "agility", label: "STR + DEX", of: (c) => c.str + c.dex },
  Communication: { key: "communication", label: "INT + APP", of: (c) => c.int + c.app },
  Knowledge: { key: "knowledge", label: "INT + EDU", of: (c) => c.int + c.edu },
  Perception: { key: "perception", label: "POW + CON", of: (c) => c.pow + c.con },
  Technical: { key: "technical", label: "DEX + INT", of: (c) => c.dex + c.int }
};

export function generalHpMax(c: Characteristics): number {
  return Math.max(1, Math.floor(c.con + c.mas));
}

export function schemaFor(species: string): HitLocationSchema {
  return getHitLocationSchemaById(inferHitLocationSchemaId(species));
}

export function locationMaxes(e: Pick<Explorer, "species" | "characteristics">): Record<HitLocationSlug, number> {
  const general = generalHpMax(e.characteristics);
  const out = {} as Record<HitLocationSlug, number>;
  for (const entry of schemaFor(e.species).entries) {
    out[entry.slug] = Math.max(1, Math.ceil(general * Math.max(0.05, entry.hpFactor)));
  }
  return out;
}

export function rollHitLocation(species: string) {
  const roll = randomInt(20);
  const schema = schemaFor(species);
  const entry = schema.entries.find((e) => roll >= e.min && roll <= e.max) ?? schema.entries[0];
  return { roll, entry };
}

export function armorAt(e: Explorer, slug: HitLocationSlug): number {
  return e.armor.filter((a) => a.worn && a.coverage?.[slug]).reduce((sum, a) => sum + Number(a.value || 0), 0);
}

export function gravityMultiplier(g: Gravity): number {
  return g === "light" ? 0.5 : g === "heavy" ? 2 : 1;
}

export function encumbrance(e: Explorer) {
  const raw =
    e.weapons.filter((w) => w.carried).reduce((s, w) => s + w.weight, 0) +
    e.armor.filter((a) => a.worn).reduce((s, a) => s + a.weight, 0) +
    e.gear.filter((g) => g.carried).reduce((s, g) => s + g.weight * Math.max(1, g.qty), 0);
  const effective = raw * gravityMultiplier(e.gravity);
  const limit = e.characteristics.str;
  const over = Math.max(0, effective - limit);
  return {
    raw: Math.round(raw * 10) / 10,
    effective: Math.round(effective * 10) / 10,
    limit,
    over: Math.round(over * 10) / 10,
    arPenalty: over > 0 ? Math.ceil(over / 10) : 0,
    move: over > 0 ? 2 : 3,
    run: over > 0 ? 4 : 6
  };
}

// ---------- skill pools (mirrors src/module/sheets/actors/ExplorerSheet.ts) ----------

/** Pursuit points: 20 per year, or the pursuit's own rate (Dilettante earns 15) once years are assigned. */
export function poolTotals(c: Characteristics, pursuits?: Array<{ name: string; years: number }>) {
  const pursuitYears = Math.max(0, c.age - c.edu - 6);
  let pursuitPts = pursuitYears * 20;
  if (pursuits?.length) {
    const assigned = pursuits.reduce((sum, p) => sum + p.years, 0);
    pursuitPts =
      pursuits.reduce((sum, p) => sum + p.years * (PURSUIT_CATALOG.find((x) => x.name === p.name)?.occupationPointsPerYear ?? 20), 0) +
      Math.max(0, pursuitYears - assigned) * 20;
  }
  return {
    education: Math.max(0, (c.edu - 10) * 20),
    pursuits: pursuitPts,
    special: Math.max(0, c.int * 10),
    pursuitYears
  };
}

const EXCLUDED_EDUCATION = new Set([normalizeSkillName("Archaic Melee Weapon"), normalizeSkillName("Archaic Ranged Weapons")]);
export const educationEligible = (name: string) => !EXCLUDED_EDUCATION.has(normalizeSkillName(name));
export const specialEligible = (name: string) => normalizeSkillName(name) !== normalizeSkillName("Hyperdrive");

export function pursuitSkillSet(pursuits: Explorer["pursuits"]): Set<string> | "any" {
  const set = new Set<string>();
  for (const p of pursuits) {
    const entry = PURSUIT_CATALOG.find((x) => x.name === p.name);
    if (!entry) continue;
    if (!entry.fixedSkills.length && !entry.optionalSkillGroups?.length) return "any"; // Dilettante
    entry.fixedSkills.forEach((s) => set.add(normalizeSkillName(s)));
    entry.optionalSkillGroups?.forEach((g) => g.skills.forEach((s) => set.add(normalizeSkillName(s))));
  }
  return set;
}

export function skillCap(skill: Skill, c: Characteristics): number {
  const root = CATEGORY_ROOTS[skill.category];
  return root ? root.of(c) : 99;
}

export function rollPursuit() {
  const roll = randomInt(100);
  const entry = PURSUIT_CATALOG.find((p) => {
    const [lo, hi] = p.rollRange.split("-").map((x) => (x === "00" ? 100 : Number(x)));
    return roll >= lo && roll <= (hi ?? lo);
  });
  return { roll, entry: entry ?? PURSUIT_CATALOG[0] };
}

export function baseSkills(c: Characteristics): Skill[] {
  return RINGWORLD_BASE_SKILLS.map((s) => {
    const base = s.name === "Own Language" ? Math.min(99, c.int * 5) : s.base;
    return {
      id: uid(),
      name: s.name,
      category: s.category,
      base,
      value: base,
      alloc: { education: 0, pursuits: 0, special: 0 },
      check: false
    };
  });
}

export function recomputeSkill(skill: Skill): Skill {
  const total = skill.alloc.education + skill.alloc.pursuits + skill.alloc.special;
  return { ...skill, value: Math.min(99, skill.base + total) };
}

// ---------- names ----------

const STARTS = ["Ar", "Bel", "Cor", "Den", "Ela", "Far", "Gal", "Hel", "Ira", "Jun", "Kor", "Lys", "Mor", "Nyr", "Or", "Pra", "Qua", "Rin", "Sol", "Tor", "Uri", "Val", "Wen", "Xel", "Yor", "Zen"];
const ENDS = ["an", "el", "is", "or", "us", "a", "en", "ion", "eth", "al", "ir", "os"];
const KZIN = ["Hrr", "Rrar", "Ftz", "Grah", "Shrr", "Kzrr", "Rowl", "Thrr"];
const KZIN_TITLE = ["Captain", "Officer", "Technician", "Scout", "Steward", "Pilot", "Hunter"];
const PUPPET = ["Lyre", "Cantor", "Thimble", "Meadow", "Quill", "Harbor", "Clement", "Tamsin"];

export function randomName(species: string): string {
  const pick = <T,>(a: T[]) => a[randomInt(a.length) - 1];
  if (/kzin/i.test(species)) return `${pick(KZIN)}${pick(ENDS)}-${pick(KZIN_TITLE)}`;
  if (/puppeteer/i.test(species)) return pick(PUPPET);
  return `${pick(STARTS)}${pick(ENDS)}`;
}
