import { recomputeHitPointMaximums, reloadWeapon, rollSkillForActor, rollStandaloneHitLocation, useWeaponWorkflow } from "../mechanics";
import { normalizeSkillName, RINGWORLD_BASE_SKILLS } from "../data-base-skills";
import { randomizeExplorerActor, rollCharacteristicsForActor } from "../character-tools";
import { skillIconPath } from "../skill-icons";

type DerivedCheckKey = "health" | "reasoning" | "luck" | "dodge";
type SpeciesModifierKey = "str" | "mas" | "con" | "int" | "pow" | "dex" | "app" | "edu" | "age";
const SPECIES_MODIFIER_KEYS: SpeciesModifierKey[] = ["str", "mas", "con", "int", "pow", "dex", "app", "edu", "age"];

function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clampCharacteristic(value: number): number {
  return Math.max(1, Math.min(99, Math.floor(value)));
}

function computeDamageMod(str: number, mas: number): string {
  const total = str + mas;
  if (total <= 12) return "-1d6";
  if (total <= 24) return "-1d4";
  if (total <= 32) return "0";
  if (total <= 40) return "+1d4";
  if (total <= 56) return "+1d6";
  if (total <= 72) return "+2d6";
  return "+3d6";
}

function computeDerivedRolls(characteristics: any): Record<DerivedCheckKey, number> {
  const con = num(characteristics?.con, 10);
  const int = num(characteristics?.int, 10);
  const pow = num(characteristics?.pow, 10);
  const dex = num(characteristics?.dex, 10);

  return {
    health: Math.max(0, Math.min(99, con * 5)),
    reasoning: Math.max(0, Math.min(99, int * 5)),
    luck: Math.max(0, Math.min(99, pow * 5)),
    dodge: Math.max(0, Math.min(99, dex * 5))
  };
}

function computeRootMaxes(characteristics: any): Record<string, number> {
  const str = num(characteristics?.str, 10);
  const dex = num(characteristics?.dex, 10);
  const app = num(characteristics?.app, 10);
  const edu = num(characteristics?.edu, 10);
  const int = num(characteristics?.int, 10);
  const pow = num(characteristics?.pow, 10);
  const con = num(characteristics?.con, 10);

  return {
    agility: Math.max(0, str + dex),
    communication: Math.max(0, int + app),
    knowledge: Math.max(0, int + edu),
    perception: Math.max(0, pow + con),
    technical: Math.max(0, dex + int)
  };
}

function computeActionRanking(dex: number): number {
  if (dex <= 4) return 7;
  if (dex <= 8) return 6;
  if (dex <= 12) return 5;
  if (dex <= 16) return 4;
  if (dex <= 20) return 3;
  if (dex <= 24) return 2;
  return 1;
}

function gravityLoadMultiplier(gravity: string): number {
  if (gravity === "light") return 0.5;
  if (gravity === "heavy") return 2;
  return 1;
}

function contributesToEncumbrance(item: any): boolean {
  if (item.type !== "weapon" && item.type !== "armor" && item.type !== "gear") return false;
  return item.system?.stowed !== true;
}

function itemWeightKg(item: any): number {
  return Math.max(0, num(item.system?.weight, 0));
}

function computeEncumbrance(system: any, items: any[]): {
  rawLoadKg: number;
  effectiveLoadKg: number;
  limitKg: number;
  overLimitKg: number;
  actionRankingPenalty: number;
  overLimit: boolean;
  currentMove: number;
  currentRun: number;
  gravityMultiplier: number;
} {
  const gravity = String(system?.profile?.gravity || "normal");
  const gravityMultiplier = gravityLoadMultiplier(gravity);
  const equippedLoadKg = items
    .filter((item) => item.type === "weapon" || item.type === "armor" || item.type === "gear")
    .filter(contributesToEncumbrance)
    .reduce((sum, item) => sum + itemWeightKg(item), 0);

  const rawLoadKg = Math.max(0, equippedLoadKg);
  const effectiveLoadKg = rawLoadKg * gravityMultiplier;
  const limitKg = Math.max(0, num(system?.characteristics?.str, 0));
  const overLimitKg = Math.max(0, effectiveLoadKg - limitKg);
  const actionRankingPenalty = overLimitKg > 0 ? Math.ceil(overLimitKg / 10) : 0;
  const overLimit = overLimitKg > 0;

  const baseMove = Math.max(1, num(system?.derived?.move, 3));
  const baseRun = Math.max(1, num(system?.derived?.run, baseMove * 2));
  const currentMove = overLimit ? 2 : baseMove;
  const currentRun = overLimit ? 4 : baseRun;

  return {
    rawLoadKg,
    effectiveLoadKg,
    limitKg,
    overLimitKg,
    actionRankingPenalty,
    overLimit,
    currentMove,
    currentRun,
    gravityMultiplier
  };
}

export class RingworldActor extends Actor {
  prepareDerivedData(): void {
    super.prepareDerivedData();
    recomputeHitPointMaximums(this as any);

    if (this.type !== "explorer" && this.type !== "creature") return;

    const system = (this as any).system ?? {};
    const characteristics = system.characteristics ?? {};
    const profile = system.profile ?? {};

    profile.chronologicalAge = num(profile.chronologicalAge, num(characteristics.age, 25));
    profile.physiologicalAge = num(profile.physiologicalAge, profile.chronologicalAge);
    system.profile = profile;

    // Damage mod and derived rolls are always recomputed from characteristics so
    // they can never go stale after a characteristic edit.
    system.combat = system.combat ?? {};
    system.combat.damageMod = computeDamageMod(num(characteristics.str, 10), num(characteristics.mas, 10));

    system.derivedRolls = system.derivedRolls ?? {};
    const derivedRollDefaults = computeDerivedRolls(characteristics);
    for (const key of Object.keys(derivedRollDefaults) as DerivedCheckKey[]) {
      system.derivedRolls[key] = derivedRollDefaults[key];
    }

    system.skillRootMax = system.skillRootMax ?? {};
    const rootMaxDefaults = computeRootMaxes(characteristics);
    for (const [key, value] of Object.entries(rootMaxDefaults)) {
      system.skillRootMax[key] = value;
    }

    system.derived = system.derived ?? {};
    system.derived.actionRanking = computeActionRanking(num(characteristics.dex, 10));
    system.derived.move = num(system.derived.move, 3);
    system.derived.run = num(system.derived.run, Math.max(1, num(system.derived.move, 3) * 2));

    system.encumbrance = system.encumbrance ?? {};
    const encumbrance = computeEncumbrance(system, this.items as any[]);
    system.encumbrance.rawLoadKg = encumbrance.rawLoadKg;
    system.encumbrance.effectiveLoadKg = encumbrance.effectiveLoadKg;
    system.encumbrance.limitKg = encumbrance.limitKg;
    system.encumbrance.overLimitKg = encumbrance.overLimitKg;
    system.encumbrance.actionRankingPenalty = encumbrance.actionRankingPenalty;
    system.encumbrance.overLimit = encumbrance.overLimit;
    system.encumbrance.gravityMultiplier = encumbrance.gravityMultiplier;
    system.derived.currentMove = encumbrance.currentMove;
    system.derived.currentRun = encumbrance.currentRun;

    system.finance = system.finance ?? { money: 0, inBank: 0 };
    system.finance.money = num(system.finance.money, 0);
    system.finance.inBank = num(system.finance.inBank, 0);

    system.notes = system.notes ?? { defects: "", habits: "" };
    if (typeof system.sheetToolsUnlocked !== "boolean") {
      system.sheetToolsUnlocked = false;
    }
    system.characterBuilder = system.characterBuilder ?? {
      pursuits: [],
      allocations: {},
      baseBySkillId: {}
    };
    system.unconsciousLevel = num(system.unconsciousLevel, 0);
  }

  get skills(): any[] {
    return this.items.filter((item) => item.type === "skill");
  }

  get weapons(): any[] {
    return this.items.filter((item) => item.type === "weapon");
  }

  get armors(): any[] {
    return this.items.filter((item) => item.type === "armor");
  }

  get gears(): any[] {
    return this.items.filter((item) => item.type === "gear");
  }

  async rollSkillById(skillId: string): Promise<void> {
    const skill = this.items.get(skillId);
    if (!skill || skill.type !== "skill") return;
    await rollSkillForActor(this, skill.name, Number((skill as any).system.value ?? 0));
  }

  async rollHitLocation(): Promise<void> {
    await rollStandaloneHitLocation(this);
  }

  async useWeaponById(weaponId: string): Promise<void> {
    const weapon = this.items.get(weaponId);
    if (!weapon || weapon.type !== "weapon") return;
    await useWeaponWorkflow(this, weapon);
  }

  async reloadWeaponById(weaponId: string): Promise<void> {
    const weapon = this.items.get(weaponId);
    if (!weapon || weapon.type !== "weapon") return;
    await reloadWeapon(this, weapon);
  }

  async ensureBaseSkills(): Promise<number> {
    if (this.type !== "explorer" && this.type !== "creature") return 0;

    const existing = new Set(
      this.items
        .filter((item) => item.type === "skill")
        .map((item) => normalizeSkillName(item.name))
    );

    const toCreate = RINGWORLD_BASE_SKILLS
      .filter((skill) => !existing.has(normalizeSkillName(skill.name)))
      .map((skill) => ({
        name: skill.name,
        type: "skill",
        img: skillIconPath(skill.name),
        system: {
          value: skill.base,
          category: skill.category,
          specialization: skill.specialization ?? ""
        }
      }));

    if (!toCreate.length) return 0;
    await this.createEmbeddedDocuments("Item", toCreate as any[]);
    return toCreate.length;
  }

  async rollCharacteristics(): Promise<void> {
    if (this.type !== "explorer") return;
    await rollCharacteristicsForActor(this as any);
  }

  async randomizeCharacter(): Promise<void> {
    if (this.type !== "explorer") return;
    await randomizeExplorerActor(this as any);
  }

  async applySpeciesItem(speciesData: any): Promise<void> {
    if (this.type !== "explorer" && this.type !== "creature") return;

    const speciesName = String(speciesData?.name || "").trim();
    const speciesSystem = speciesData?.system ?? {};
    const incomingMods = speciesSystem?.modifiers ?? {};
    const appliedState = (this as any).system?.speciesApplied ?? {};
    const previousMods = appliedState?.modifiers ?? {};

    const currentCharacteristics = (this as any).system?.characteristics ?? {};
    const currentProfile = (this as any).system?.profile ?? {};
    const update: Record<string, unknown> = {};
    const normalizedMods: Record<SpeciesModifierKey, number> = {
      str: 0,
      mas: 0,
      con: 0,
      int: 0,
      pow: 0,
      dex: 0,
      app: 0,
      edu: 0,
      age: 0
    };

    for (const key of SPECIES_MODIFIER_KEYS) {
      const prev = num(previousMods?.[key], 0);
      const next = num(incomingMods?.[key], 0);
      normalizedMods[key] = next;

      const current = num(currentCharacteristics?.[key], key === "age" ? 25 : 10);
      const base = current - prev;
      update[`system.characteristics.${key}`] = clampCharacteristic(base + next);
    }

    const agePrev = num(previousMods?.age, 0);
    const ageNext = normalizedMods.age;
    const chronoCurrent = num(currentProfile?.chronologicalAge, num(currentCharacteristics?.age, 25));
    const physCurrent = num(currentProfile?.physiologicalAge, chronoCurrent);
    update["system.profile.chronologicalAge"] = clampCharacteristic((chronoCurrent - agePrev) + ageNext);
    update["system.profile.physiologicalAge"] = clampCharacteristic((physCurrent - agePrev) + ageNext);

    if (speciesName) update["system.profile.species"] = speciesName;
    if (speciesSystem?.gravity) update["system.profile.gravity"] = String(speciesSystem.gravity);
    if (speciesSystem?.homeworld !== undefined) update["system.profile.homeworld"] = String(speciesSystem.homeworld || "");

    update["system.speciesApplied"] = {
      name: speciesName,
      modifiers: normalizedMods
    };

    await this.update(update);
  }

  async rollDerivedCheck(key: DerivedCheckKey): Promise<void> {
    if (this.type !== "explorer" && this.type !== "creature") return;

    const labels: Record<DerivedCheckKey, string> = {
      health: "Health Roll",
      reasoning: "Reasoning Roll",
      luck: "Luck Roll",
      dodge: "Dodge Roll"
    };

    const defaults = computeDerivedRolls((this as any).system?.characteristics ?? {});
    const target = num((this as any).system?.derivedRolls?.[key], defaults[key]);
    await rollSkillForActor(this, labels[key], target);
  }
}
