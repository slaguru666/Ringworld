import { useEffect, useState } from "preact/hooks";
import { ARMOR_CATALOG, GEAR_CATALOG, WEAPON_CATALOG } from "./rules";
import { uid, locationMaxes, generalHpMax, type Armor, type Explorer, type Gear, type Weapon } from "./rules";

export interface LogEntry {
  id: string;
  at: number;
  who: string;
  title: string;
  detail: string;
  outcome?: "special" | "success" | "failure" | "fumble" | "info" | "damage";
  value?: number;
}

export interface Combatant {
  id: string;
  name: string;
  dex: number;
  arPenalty: number;
  explorerId?: string;
  /** Impulse at which the current action completes, or null when idle. */
  readyAt: number | null;
  action: string;
}

export interface CombatState {
  impulse: number;
  combatants: Combatant[];
}

interface AppState {
  explorers: Explorer[];
  log: LogEntry[];
  combat: CombatState;
}

const KEY = "ringworld-companion.v1";

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        explorers: Array.isArray(parsed.explorers) ? parsed.explorers.map(normalizeExplorer) : [],
        log: Array.isArray(parsed.log) ? parsed.log.slice(0, 200) : [],
        combat: parsed.combat ?? { impulse: 0, combatants: [] }
      };
    }
  } catch {
    /* corrupted storage: start fresh */
  }
  return { explorers: [], log: [], combat: { impulse: 0, combatants: [] } };
}

let state: AppState = load();
const listeners = new Set<() => void>();

function commit(next: AppState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full (large portraits) – keep in memory */
  }
  listeners.forEach((l) => l());
}

export function useStore<T>(select: (s: AppState) => T): T {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return select(state);
}

export const getState = () => state;

// ---------- explorers ----------

export function saveExplorer(e: Explorer) {
  const next = { ...e, updatedAt: Date.now() };
  const exists = state.explorers.some((x) => x.id === e.id);
  commit({
    ...state,
    explorers: exists ? state.explorers.map((x) => (x.id === e.id ? next : x)) : [next, ...state.explorers]
  });
}

export function updateExplorer(id: string, fn: (e: Explorer) => Explorer) {
  const e = state.explorers.find((x) => x.id === id);
  if (e) saveExplorer(fn(structuredClone(e)));
}

export function deleteExplorer(id: string) {
  commit({ ...state, explorers: state.explorers.filter((x) => x.id !== id) });
}

export function normalizeExplorer(raw: any): Explorer {
  const e = raw as Explorer;
  e.id = e.id || uid();
  e.version = 1;
  e.weapons = e.weapons ?? [];
  e.armor = e.armor ?? [];
  e.gear = e.gear ?? [];
  e.skills = e.skills ?? [];
  e.pursuits = e.pursuits ?? [];
  e.conditions = e.conditions ?? [];
  e.alive = e.alive ?? true;
  const maxes = locationMaxes(e);
  e.locations = { ...maxes, ...(e.locations ?? {}) };
  if (typeof e.hp !== "number") e.hp = generalHpMax(e.characteristics);
  return e;
}

export function importExplorers(json: string): number {
  const parsed = JSON.parse(json);
  const list = (Array.isArray(parsed) ? parsed : [parsed]).filter((x) => x && x.characteristics);
  if (!list.length) throw new Error("No explorers found in that file.");
  const incoming = list.map((x) => normalizeExplorer({ ...x, id: state.explorers.some((e) => e.id === x.id) ? uid() : x.id }));
  commit({ ...state, explorers: [...incoming, ...state.explorers] });
  return incoming.length;
}

// ---------- log ----------

export function log(entry: Omit<LogEntry, "id" | "at">) {
  commit({ ...state, log: [{ ...entry, id: uid(), at: Date.now() }, ...state.log].slice(0, 200) });
}

export function clearLog() {
  commit({ ...state, log: [] });
}

// ---------- combat ----------

export function setCombat(fn: (c: CombatState) => CombatState) {
  commit({ ...state, combat: fn(structuredClone(state.combat)) });
}

// ---------- catalog → inventory ----------

export function weaponFromCatalog(name: string): Weapon | null {
  const w = WEAPON_CATALOG.find((x) => x.name === name);
  if (!w) return null;
  const projectile = w.ammoUsedPerAttack > 0;
  return {
    id: uid(),
    name: w.name,
    linkedSkill: w.linkedSkill,
    attackType: w.attackType,
    damageFormula: w.damageFormula,
    range: { ...w.range },
    energyUsedPerAttack: w.energyUsedPerAttack,
    ammoUsedPerAttack: w.ammoUsedPerAttack,
    ammo: projectile ? { value: 12, max: 12 } : { value: 0, max: 0 },
    powerPackId: "",
    weight: w.weight ?? 0,
    carried: true,
    notes: w.notes
  };
}

export function armorFromCatalog(name: string): Armor | null {
  const a = ARMOR_CATALOG.find((x) => x.name === name);
  if (!a) return null;
  return { id: uid(), name: a.name, value: a.value, coverage: { ...a.coverage }, worn: true, weight: a.weight ?? 0, notes: a.notes };
}

export function gearFromCatalog(name: string): Gear | null {
  const g = GEAR_CATALOG.find((x) => x.name === name);
  if (!g) return null;
  return {
    id: uid(),
    name: g.name,
    qty: 1,
    weight: g.weight,
    cost: g.cost,
    isPowerPack: g.isPowerPack,
    energy: { ...g.energy },
    carried: true,
    notes: g.notes
  };
}

export const STARTER_KIT = {
  weapons: ["Laser Pistol", "Variable Sword"],
  armor: ["Soft Combat Vest"],
  gear: ["Power Pack R20", "Medkit", "Survey Scanner"]
};

export function applyStarterKit(e: Explorer): Explorer {
  const gear = STARTER_KIT.gear.map(gearFromCatalog).filter(Boolean) as Gear[];
  const pack = gear.find((g) => g.isPowerPack);
  const weapons = (STARTER_KIT.weapons.map(weaponFromCatalog).filter(Boolean) as Weapon[]).map((w) =>
    w.energyUsedPerAttack > 0 && pack ? { ...w, powerPackId: pack.id } : w
  );
  return {
    ...e,
    weapons: [...e.weapons, ...weapons],
    armor: [...e.armor, ...(STARTER_KIT.armor.map(armorFromCatalog).filter(Boolean) as Armor[])],
    gear: [...e.gear, ...gear]
  };
}

/** Copy JSON to the clipboard: the fallback where downloads are blocked (embedded viewers). */
export async function copyJson(data: unknown): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    return true;
  } catch {
    return false;
  }
}

export function download(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
