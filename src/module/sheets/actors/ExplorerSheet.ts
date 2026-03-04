import { type HitLocationSlug } from "../../constants";
import {
  BASE_SKILL_CATEGORIES,
  baseSkillNameSet,
  normalizeSkillName,
  RINGWORLD_BASE_SKILLS
} from "../../data-base-skills";
import { baseSkillByName, DEFAULT_SKILL_ICON, resolveSkillIcon, skillIconPath } from "../../skill-icons";
import { getActorHitLocationSchema, listHitLocationSchemas } from "../../hit-location-schemas";
import { PURSUIT_CATALOG } from "../../world-catalog";
import { outcomeLabel, rollPercentile } from "../../utils/percentile";
import { postSkillRollCard } from "../../chat";

const BaseActorSheet = (foundry as any).appv1.sheets.ActorSheet;

const ROOT_KEY_BY_CATEGORY: Record<string, string> = {
  Agility: "agility",
  Communication: "communication",
  Knowledge: "knowledge",
  Perception: "perception",
  Technical: "technical"
};

const ROOT_FORMULA_BY_CATEGORY: Record<string, string> = {
  Agility: "STR + DEX",
  Communication: "INT + APP",
  Knowledge: "INT + EDU",
  Perception: "POW + CON",
  Technical: "DEX + INT"
};

const EXCLUDED_EDUCATION_SKILLS = new Set([
  normalizeSkillName("Archaic Melee Weapon"),
  normalizeSkillName("Archaic Ranged Weapons")
]);

const HYPERDRIVE_KEY = normalizeSkillName("Hyperdrive");

interface BuilderAllocation {
  education: number;
  pursuits: number;
  special: number;
}

interface BuilderPursuitSelection {
  name: string;
  years: number;
}

interface BuilderState {
  pursuits: BuilderPursuitSelection[];
  allocations: Record<string, BuilderAllocation>;
  baseBySkillId: Record<string, number>;
}

interface BuilderPool {
  total: number;
  spent: number;
  remaining: number;
}

interface BuilderSkillMeta {
  allocation: BuilderAllocation;
  totalAllocated: number;
  baseValue: number;
  rootCap: number;
  maxAllocation: number;
  allowsEducation: boolean;
  allowsPursuits: boolean;
  allowsSpecial: boolean;
}

interface BuilderContext {
  state: BuilderState;
  education: BuilderPool;
  pursuits: BuilderPool;
  special: BuilderPool;
  pursuitYears: BuilderPool;
  pursuitOptions: string[];
  pursuitAllowedSkills: Set<string>;
  bySkillId: Map<string, BuilderSkillMeta>;
}

function byName(a: any, b: any): number {
  return a.name.localeCompare(b.name);
}

function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function toInt(value: unknown, fallback = 0): number {
  return Math.max(0, Math.floor(num(value, fallback)));
}

function normalizeAllocation(raw: any): BuilderAllocation {
  return {
    education: toInt(raw?.education, 0),
    pursuits: toInt(raw?.pursuits, 0),
    special: toInt(raw?.special, 0)
  };
}

function normalizePursuitSelection(raw: any): BuilderPursuitSelection | null {
  const name = String(raw?.name || "").trim();
  const years = toInt(raw?.years, 0);
  if (!name || years <= 0) return null;
  return { name, years };
}

function normalizeBuilderState(raw: any): BuilderState {
  const pursuits = Array.isArray(raw?.pursuits)
    ? raw.pursuits.map((entry: any) => normalizePursuitSelection(entry)).filter((entry: any) => Boolean(entry))
    : [];

  const allocations: Record<string, BuilderAllocation> = {};
  if (raw?.allocations && typeof raw.allocations === "object") {
    for (const [skillId, allocation] of Object.entries(raw.allocations)) {
      if (!skillId) continue;
      const normalized = normalizeAllocation(allocation);
      if (normalized.education + normalized.pursuits + normalized.special <= 0) continue;
      allocations[skillId] = normalized;
    }
  }

  const baseBySkillId: Record<string, number> = {};
  if (raw?.baseBySkillId && typeof raw.baseBySkillId === "object") {
    for (const [skillId, value] of Object.entries(raw.baseBySkillId)) {
      if (!skillId) continue;
      baseBySkillId[skillId] = Math.max(0, toInt(value, 0));
    }
  }

  return {
    pursuits,
    allocations,
    baseBySkillId
  };
}

function isEducationEligible(skillName: string): boolean {
  return !EXCLUDED_EDUCATION_SKILLS.has(normalizeSkillName(skillName));
}

function isSpecialEligible(skillName: string): boolean {
  return normalizeSkillName(skillName) !== HYPERDRIVE_KEY;
}

function buildPursuitAllowedSkillSet(pursuits: BuilderPursuitSelection[]): Set<string> {
  const entriesByName = new Map(
    PURSUIT_CATALOG.map((entry) => [normalizeSkillName(entry.name), entry])
  );
  const allowed = new Set<string>();

  for (const pursuit of pursuits) {
    const entry = entriesByName.get(normalizeSkillName(pursuit.name));
    if (!entry) continue;

    for (const skillName of entry.fixedSkills || []) {
      allowed.add(normalizeSkillName(skillName));
    }

    for (const group of entry.optionalSkillGroups || []) {
      for (const skillName of group.skills || []) {
        allowed.add(normalizeSkillName(skillName));
      }
    }
  }

  return allowed;
}

function computeBuilderPools(characteristics: any): {
  educationTotal: number;
  pursuitsTotal: number;
  specialTotal: number;
  pursuitYearsTotal: number;
} {
  const age = toInt(characteristics?.age, 0);
  const edu = toInt(characteristics?.edu, 0);
  const int = toInt(characteristics?.int, 0);

  const educationTotal = Math.max(0, (edu - 10) * 20);
  const pursuitYearsTotal = Math.max(0, age - edu - 6);
  const pursuitsTotal = pursuitYearsTotal * 20;
  const specialTotal = Math.max(0, int * 10);

  return {
    educationTotal,
    pursuitsTotal,
    specialTotal,
    pursuitYearsTotal
  };
}

function buildBuilderContext(actor: any, skills: any[]): BuilderContext {
  const pools = computeBuilderPools(actor.system?.characteristics ?? {});
  const state = normalizeBuilderState(actor.system?.characterBuilder ?? {});

  const pursuitOptions = PURSUIT_CATALOG.map((entry) => entry.name).sort((a, b) => a.localeCompare(b));
  const pursuitAllowedSkills = buildPursuitAllowedSkillSet(state.pursuits);

  const bySkillId = new Map<string, BuilderSkillMeta>();

  let educationSpent = 0;
  let pursuitsSpent = 0;
  let specialSpent = 0;

  for (const skill of skills) {
    const allocation = normalizeAllocation(state.allocations[skill.id]);
    const totalAllocated = allocation.education + allocation.pursuits + allocation.special;

    const baseFromState = state.baseBySkillId[skill.id];
    const baseFromDefinition = baseSkillByName(skill.name)?.base;
    const inferredBase = Math.max(0, num(skill.system?.value, 0) - totalAllocated);
    const baseValue = Math.max(
      0,
      Number.isFinite(baseFromState)
        ? baseFromState
        : (baseFromDefinition ?? inferredBase)
    );

    const rootKey = ROOT_KEY_BY_CATEGORY[String(skill.system?.category || "")] ?? "";
    const rootCap = rootKey ? Math.max(0, toInt(actor.system?.skillRootMax?.[rootKey], 0)) : 99;
    const maxAllocation = Math.max(0, rootCap - baseValue);

    const normalizedSkillName = normalizeSkillName(skill.name);
    const allowsEducation = isEducationEligible(skill.name);
    const allowsPursuits = pursuitAllowedSkills.has(normalizedSkillName);
    const allowsSpecial = isSpecialEligible(skill.name);

    bySkillId.set(skill.id, {
      allocation,
      totalAllocated,
      baseValue,
      rootCap,
      maxAllocation,
      allowsEducation,
      allowsPursuits,
      allowsSpecial
    });

    educationSpent += allocation.education;
    pursuitsSpent += allocation.pursuits;
    specialSpent += allocation.special;
  }

  const pursuitYearsAllocated = state.pursuits.reduce((sum, row) => sum + row.years, 0);

  return {
    state,
    education: {
      total: pools.educationTotal,
      spent: educationSpent,
      remaining: pools.educationTotal - educationSpent
    },
    pursuits: {
      total: pools.pursuitsTotal,
      spent: pursuitsSpent,
      remaining: pools.pursuitsTotal - pursuitsSpent
    },
    special: {
      total: pools.specialTotal,
      spent: specialSpent,
      remaining: pools.specialTotal - specialSpent
    },
    pursuitYears: {
      total: pools.pursuitYearsTotal,
      spent: pursuitYearsAllocated,
      remaining: pools.pursuitYearsTotal - pursuitYearsAllocated
    },
    pursuitOptions,
    pursuitAllowedSkills,
    bySkillId
  };
}

function getItemArmorAtLocation(item: any, slug: string): number {
  if (item.type !== "armor" || !item.system?.equipped || item.system?.stowed) return 0;
  if (!item.system?.coverage?.[slug]) return 0;

  const specific = num(item.system?.perLocation?.[slug], 0);
  if (specific > 0) return specific;
  return num(item.system?.value, 0);
}

function getTotalArmorAtLocation(actor: any, slug: string): number {
  const base = num(actor.system?.hitLocations?.[slug]?.armor, 0);
  const fromItems = actor.items
    .filter((item: any) => item.type === "armor")
    .reduce((sum: number, item: any) => sum + getItemArmorAtLocation(item, slug), 0);
  return base + fromItems;
}

function getPreparedHitLocation(actor: any, slug: string, rollRange: string): any {
  const locationConfig = getActorHitLocationSchema(actor).entries.find((entry) => entry.slug === slug);
  const source = actor.system?.hitLocations?.[slug] ?? {};
  const hp = source.hp ?? {};
  const rawLabel = String(source.label ?? "").trim();
  return {
    slug,
    rollRange,
    label: rawLabel || String(locationConfig?.label || slug),
    armor: num(source.armor, 0),
    totalArmor: getTotalArmorAtLocation(actor, slug),
    hp: {
      value: num(hp.value, 0),
      max: num(hp.max, 0)
    }
  };
}

function chooseRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(99, Math.floor(value)));
}

export class RingworldExplorerSheet extends BaseActorSheet {
  private isToolsUnlocked(): boolean {
    return Boolean((this.actor as any)?.system?.sheetToolsUnlocked);
  }

  static get defaultOptions(): any {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["ringworld", "sheet", "actor", "explorer"],
      width: 930,
      height: 1460,
      tabs: [{ navSelector: ".tabs", contentSelector: ".sheet-body", initial: "overview" }]
    });
  }

  get template(): string {
    return "systems/ringworld/templates/actor/explorer-sheet.hbs";
  }

  async getData(options?: any): Promise<any> {
    const data = await super.getData(options);
    const actor = this.actor as any;

    if (game.user?.isGM && actor.isOwner) {
      await actor.ensureBaseSkills?.();
    }

    const skills = actor.items.filter((item: any) => item.type === "skill").sort(byName);
    const builderContext = buildBuilderContext(actor, skills);

    const weapons = actor.items.filter((item: any) => item.type === "weapon").sort(byName);
    const armors = actor.items.filter((item: any) => item.type === "armor").sort(byName);
    const gear = actor.items.filter((item: any) => item.type === "gear").sort(byName);
    const speciesOptions = game.items
      .filter((item: any) => item.type === "species" && item.system.playable)
      .map((item: any) => item.name)
      .sort();
    const baseSet = baseSkillNameSet();

    const skillByNormalized = new Map<string, any>();
    for (const skill of skills) {
      const key = normalizeSkillName(skill.name);
      if (!skillByNormalized.has(key)) {
        skillByNormalized.set(key, skill);
      }
    }

    const skillRootMax = actor.system.skillRootMax ?? {};
    const skillsByCategory = BASE_SKILL_CATEGORIES.map((category) => {
      const rootKey = ROOT_KEY_BY_CATEGORY[category] ?? category.toLowerCase();
      const rows = RINGWORLD_BASE_SKILLS
        .filter((skill) => skill.category === category)
        .map((skill) => {
          const existing = skillByNormalized.get(normalizeSkillName(skill.name));
          const meta = existing ? builderContext.bySkillId.get(existing.id) : null;
          return {
            name: skill.name,
            base: skill.base,
            category: skill.category,
            specialization: skill.specialization ?? "",
            itemId: existing?.id ?? null,
            icon: existing?.img || skillIconPath(skill.name),
            value: existing?.system?.value ?? skill.base,
            missing: !existing,
            allocationTotal: meta?.totalAllocated ?? 0,
            allocation: meta?.allocation ?? { education: 0, pursuits: 0, special: 0 }
          };
        });

      return {
        category,
        rootKey,
        rootFormula: ROOT_FORMULA_BY_CATEGORY[category] ?? "",
        rootValue: num(skillRootMax[rootKey], 0),
        rows
      };
    });

    const customSkills = skills
      .filter((item: any) => !baseSet.has(normalizeSkillName(item.name)))
      .map((item: any) => {
        const meta = builderContext.bySkillId.get(item.id);
        return {
          id: item.id,
          name: item.name,
          system: item.system,
          img: resolveSkillIcon(item.name, item.img || DEFAULT_SKILL_ICON),
          allocationTotal: meta?.totalAllocated ?? 0,
          allocation: meta?.allocation ?? { education: 0, pursuits: 0, special: 0 }
        };
      });

    const missingBaseSkillsCount = skillsByCategory.reduce(
      (total, group) => total + group.rows.filter((row) => row.missing).length,
      0
    );

    const schema = getActorHitLocationSchema(actor);
    const rangesFromSchema = new Map(schema.entries.map((entry) => [entry.slug, `${entry.min}-${entry.max}`]));
    const order = schema.entries.map((entry) => entry.slug as HitLocationSlug);
    const hitLocations = order.map((slug) =>
      getPreparedHitLocation(actor, slug, rangesFromSchema.get(slug) ?? "")
    );

    const bodyLayoutOrder = schema.bodyOrder;
    const bodyLocations = bodyLayoutOrder.map((slug) =>
      getPreparedHitLocation(actor, slug, rangesFromSchema.get(slug) ?? "")
    );

    const enc = actor.system?.encumbrance ?? {};
    const encRaw = num(enc.rawLoadKg, 0);
    const encEffective = num(enc.effectiveLoadKg, encRaw);
    const encLimit = num(enc.limitKg, num(actor.system?.characteristics?.str, 0));
    const encPenalty = num(enc.actionRankingPenalty, 0);
    const baseActionRanking = num(actor.system?.derived?.actionRanking, 0);
    const effectiveActionRanking = Math.max(1, baseActionRanking + encPenalty);
    const encumbranceSummary = `${encRaw.toFixed(1)}kg on-person | ${encEffective.toFixed(1)}kg effective / ${encLimit.toFixed(1)}kg limit | AR +${encPenalty} (stowed ignored)`;
    const movementSummary = `${num(actor.system?.derived?.currentMove, num(actor.system?.derived?.move, 3))}m / ${num(actor.system?.derived?.currentRun, num(actor.system?.derived?.run, 6))}m`;

    return {
      ...data,
      system: actor.system,
      skills,
      skillsByCategory,
      customSkills,
      missingBaseSkillsCount,
      weapons,
      armors,
      gear,
      speciesOptions,
      hitLocations,
      bodyLocations,
      hitLocationSchemaOptions: listHitLocationSchemas(),
      currentHitLocationSchema: String(actor.system.hitLocationSchema || "auto"),
      activeHitLocationSchemaId: schema.id,
      activeHitLocationSchemaLabel: schema.label,
      sheetToolsUnlocked: Boolean(actor.system?.sheetToolsUnlocked),
      baseActionRanking,
      effectiveActionRanking,
      encumbranceSummary,
      movementSummary,
      builder: {
        education: builderContext.education,
        pursuits: builderContext.pursuits,
        special: builderContext.special,
        pursuitYears: builderContext.pursuitYears,
        pursuitsList: builderContext.state.pursuits,
        pursuitOptions: builderContext.pursuitOptions
      }
    };
  }

  private async updateBuilderState(state: BuilderState): Promise<void> {
    await this.actor.update({
      "system.characterBuilder": {
        pursuits: state.pursuits,
        allocations: state.allocations,
        baseBySkillId: state.baseBySkillId
      }
    });
  }

  private async syncSkillsFromBuilderState(state: BuilderState): Promise<void> {
    const skills = this.actor.items.filter((item: any) => item.type === "skill");
    const updates: any[] = [];

    for (const skill of skills) {
      const allocation = normalizeAllocation(state.allocations[skill.id]);
      const total = allocation.education + allocation.pursuits + allocation.special;

      const rootKey = ROOT_KEY_BY_CATEGORY[String(skill.system?.category || "")] ?? "";
      const rootCap = rootKey ? Math.max(0, toInt(this.actor.system?.skillRootMax?.[rootKey], 0)) : 99;

      let base = state.baseBySkillId[skill.id];
      if (!Number.isFinite(base)) {
        const fromBase = baseSkillByName(skill.name)?.base;
        base = Math.max(0, fromBase ?? (num(skill.system?.value, 0) - total));
        state.baseBySkillId[skill.id] = base;
      }

      const value = Math.max(0, Math.min(99, Math.min(rootCap, base + total)));
      if (num(skill.system?.value, 0) !== value) {
        updates.push({ _id: skill.id, "system.value": value });
      }
    }

    if (updates.length) {
      await this.actor.updateEmbeddedDocuments("Item", updates);
    }
  }

  private async addOrUpdatePursuit(name: string, years: number): Promise<void> {
    if (!this.isToolsUnlocked()) return;
    const trimmed = String(name || "").trim();
    const cleanYears = Math.max(0, Math.floor(Number(years) || 0));
    if (!trimmed || cleanYears <= 0) {
      ui.notifications?.warn("Choose a pursuit and set years above 0.");
      return;
    }

    const skills = this.actor.items.filter((item: any) => item.type === "skill");
    const context = buildBuilderContext(this.actor, skills);
    const nextState = foundry.utils.deepClone(context.state) as BuilderState;

    const existingIndex = nextState.pursuits.findIndex((entry) => normalizeSkillName(entry.name) === normalizeSkillName(trimmed));
    if (existingIndex >= 0) {
      nextState.pursuits[existingIndex].years = cleanYears;
    } else {
      nextState.pursuits.push({ name: trimmed, years: cleanYears });
    }

    await this.updateBuilderState(nextState);
  }

  private async removePursuit(index: number): Promise<void> {
    if (!this.isToolsUnlocked()) return;
    const skills = this.actor.items.filter((item: any) => item.type === "skill");
    const context = buildBuilderContext(this.actor, skills);
    const nextState = foundry.utils.deepClone(context.state) as BuilderState;
    if (index < 0 || index >= nextState.pursuits.length) return;

    nextState.pursuits.splice(index, 1);
    await this.updateBuilderState(nextState);
  }

  private async resetBuilderAllocations(): Promise<void> {
    if (!this.isToolsUnlocked()) return;
    const skills = this.actor.items.filter((item: any) => item.type === "skill");
    const context = buildBuilderContext(this.actor, skills);
    const nextState = foundry.utils.deepClone(context.state) as BuilderState;

    nextState.allocations = {};
    await this.updateBuilderState(nextState);
    await this.syncSkillsFromBuilderState(nextState);
  }

  private async randomizeBuilderAllocations(): Promise<void> {
    if (!this.isToolsUnlocked()) return;
    await (this.actor as any).ensureBaseSkills?.();

    const skills = this.actor.items.filter((item: any) => item.type === "skill").sort(byName);
    const context = buildBuilderContext(this.actor, skills);
    const nextState = foundry.utils.deepClone(context.state) as BuilderState;

    const totalYears = Math.max(0, context.pursuitYears.total);
    const pursuits = PURSUIT_CATALOG.map((entry) => entry.name);
    nextState.pursuits = [];

    if (totalYears > 0 && pursuits.length > 0) {
      const desiredCount = Math.min(
        pursuits.length,
        Math.max(1, Math.min(3, Math.floor(totalYears / 2) || 1))
      );

      const available = [...pursuits];
      for (let i = 0; i < desiredCount && available.length; i += 1) {
        const idx = Math.floor(Math.random() * available.length);
        nextState.pursuits.push({ name: available[idx], years: 1 });
        available.splice(idx, 1);
      }

      let remainingYears = totalYears - nextState.pursuits.length;
      while (remainingYears > 0 && nextState.pursuits.length) {
        const row = chooseRandom(nextState.pursuits);
        row.years += 1;
        remainingYears -= 1;
      }
    }

    const seededState = normalizeBuilderState(nextState);
    seededState.allocations = {};

    const freshContext = buildBuilderContext(
      { ...this.actor, system: { ...this.actor.system, characterBuilder: seededState } },
      skills
    );

    for (const skill of skills) {
      const meta = freshContext.bySkillId.get(skill.id);
      if (!meta) continue;
      seededState.baseBySkillId[skill.id] = meta.baseValue;
      seededState.allocations[skill.id] = { education: 0, pursuits: 0, special: 0 };
    }

    const totalBySkill = new Map<string, number>();
    for (const skill of skills) {
      totalBySkill.set(skill.id, 0);
    }

    const maxForSkill = (skillId: string): number => {
      const meta = freshContext.bySkillId.get(skillId);
      return meta ? Math.max(0, meta.maxAllocation) : 0;
    };

    const allocatePool = (
      points: number,
      poolKey: keyof BuilderAllocation,
      eligible: (skill: any, meta: BuilderSkillMeta) => boolean
    ): number => {
      let remaining = Math.max(0, points);
      let guard = 0;

      while (remaining > 0 && guard < 300000) {
        guard += 1;
        const candidates = skills.filter((skill) => {
          const meta = freshContext.bySkillId.get(skill.id);
          if (!meta || !eligible(skill, meta)) return false;
          const allocated = totalBySkill.get(skill.id) ?? 0;
          return allocated < maxForSkill(skill.id);
        });

        if (!candidates.length) break;
        const picked = chooseRandom(candidates);
        const current = seededState.allocations[picked.id] ?? { education: 0, pursuits: 0, special: 0 };
        current[poolKey] += 1;
        seededState.allocations[picked.id] = current;
        totalBySkill.set(picked.id, (totalBySkill.get(picked.id) ?? 0) + 1);
        remaining -= 1;
      }

      return remaining;
    };

    const educationUnspent = allocatePool(
      Math.max(0, freshContext.education.total),
      "education",
      (skill, meta) => meta.allowsEducation
    );

    const pursuitsUnspent = allocatePool(
      Math.max(0, freshContext.pursuits.total),
      "pursuits",
      (skill, meta) => meta.allowsPursuits
    );

    const specialUnspent = allocatePool(
      Math.max(0, freshContext.special.total),
      "special",
      (skill, meta) => meta.allowsSpecial
    );

    for (const skill of skills) {
      const allocation = normalizeAllocation(seededState.allocations[skill.id]);
      if (allocation.education + allocation.pursuits + allocation.special <= 0) {
        delete seededState.allocations[skill.id];
      }
    }

    await this.updateBuilderState(seededState);
    await this.syncSkillsFromBuilderState(seededState);

    if (educationUnspent > 0 || pursuitsUnspent > 0 || specialUnspent > 0) {
      ui.notifications?.info(
        `Random build complete. Unspent points: EDU ${educationUnspent}, Pursuits ${pursuitsUnspent}, Special ${specialUnspent}.`
      );
    } else {
      ui.notifications?.info("Random build complete. All available points allocated.");
    }
  }

  private async promptSkillAllocation(skillId: string): Promise<void> {
    if (!this.isToolsUnlocked()) return;
    const skill = this.actor.items.get(skillId);
    if (!skill || skill.type !== "skill") return;

    const skills = this.actor.items.filter((item: any) => item.type === "skill");
    const context = buildBuilderContext(this.actor, skills);
    const meta = context.bySkillId.get(skillId);
    if (!meta) return;

    const current = meta.allocation;
    const maxEducation = Math.max(0, context.education.remaining + current.education);
    const maxPursuits = Math.max(0, context.pursuits.remaining + current.pursuits);
    const maxSpecial = Math.max(0, context.special.remaining + current.special);

    const maxByCap = Math.max(0, meta.maxAllocation);

    const content = `
      <form class="rw-builder-alloc-form">
        <header class="rw-builder-alloc-head">
          <img src="${skill.img || DEFAULT_SKILL_ICON}" alt="" />
          <div>
            <h3>${skill.name}</h3>
            <p>Base ${meta.baseValue}% | Root cap ${meta.rootCap}% | Current ${num(skill.system?.value, 0)}%</p>
          </div>
        </header>

        <label>Education ${(meta.allowsEducation ? "" : "(Not eligible)")}
          <input name="education" type="number" min="0" max="${maxEducation}" value="${current.education}" ${meta.allowsEducation ? "" : "disabled"} />
        </label>

        <label>Pursuits ${(meta.allowsPursuits ? "" : "(Not in selected pursuits)")}
          <input name="pursuits" type="number" min="0" max="${maxPursuits}" value="${current.pursuits}" ${meta.allowsPursuits ? "" : "disabled"} />
        </label>

        <label>Special Interests ${(meta.allowsSpecial ? "" : "(Hyperdrive excluded)")}
          <input name="special" type="number" min="0" max="${maxSpecial}" value="${current.special}" ${meta.allowsSpecial ? "" : "disabled"} />
        </label>

        <p class="hint">Max additional from root cap: ${maxByCap}. Pools: EDU ${context.education.remaining}, Pursuits ${context.pursuits.remaining}, Special ${context.special.remaining}.</p>
      </form>
    `;

    const result = await new Promise<BuilderAllocation | null>((resolve) => {
      new Dialog({
        title: `${skill.name} - Allocate Character Points`,
        content,
        buttons: {
          save: {
            label: "Apply",
            callback: (html: JQuery) => {
              const form = html.find("form")[0] as HTMLFormElement | undefined;
              if (!form) {
                resolve(null);
                return;
              }
              const data = new FormData(form);
              resolve({
                education: meta.allowsEducation ? toInt(data.get("education"), current.education) : current.education,
                pursuits: meta.allowsPursuits ? toInt(data.get("pursuits"), current.pursuits) : current.pursuits,
                special: meta.allowsSpecial ? toInt(data.get("special"), current.special) : current.special
              });
            }
          },
          cancel: {
            label: "Cancel",
            callback: () => resolve(null)
          }
        },
        default: "save",
        close: () => resolve(null)
      }).render(true);
    });

    if (!result) return;

    const requestedTotal = result.education + result.pursuits + result.special;
    if (requestedTotal > maxByCap) {
      ui.notifications?.warn(`Allocation exceeds this skill's root-cap allowance (${maxByCap}).`);
      return;
    }

    if (result.education > maxEducation || result.pursuits > maxPursuits || result.special > maxSpecial) {
      ui.notifications?.warn("Allocation exceeds remaining pool points.");
      return;
    }

    const nextState = foundry.utils.deepClone(context.state) as BuilderState;
    nextState.baseBySkillId[skill.id] = meta.baseValue;
    if (requestedTotal <= 0) {
      delete nextState.allocations[skill.id];
    } else {
      nextState.allocations[skill.id] = result;
    }

    await this.updateBuilderState(nextState);
    await this.syncSkillsFromBuilderState(nextState);
  }

  private async rollCharacteristicCheck(characterKey: string, label: string): Promise<void> {
    const validKeys = new Set(["str", "mas", "con", "int", "pow", "dex", "app", "edu", "age"]);
    if (!validKeys.has(characterKey)) return;

    const base = Math.max(0, toInt((this.actor as any).system?.characteristics?.[characterKey], 0));
    const content = `
      <form class="rw-stat-roll-form">
        <div class="form-group">
          <label>Characteristic</label>
          <input type="text" value="${foundry.utils.escapeHTML(label)}" disabled />
        </div>
        <div class="form-group">
          <label>Base Value</label>
          <input type="number" value="${base}" disabled />
        </div>
        <div class="form-group">
          <label>Multiplier</label>
          <select name="multiplier">
            <option value="1">x1</option>
            <option value="2">x2</option>
            <option value="3">x3</option>
            <option value="4">x4</option>
            <option value="5">x5</option>
            <option value="6">x6</option>
            <option value="7">x7</option>
          </select>
        </div>
        <p class="hint">Roll d100 against Characteristic x Multiplier.</p>
      </form>
    `;

    const multiplier = await new Promise<number | null>((resolve) => {
      let settled = false;
      const done = (value: number | null) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };

      new Dialog({
        title: `${label} Check`,
        content,
        buttons: {
          roll: {
            label: "Roll",
            callback: (dlgHtml: JQuery) => {
              const selected = Number((dlgHtml[0]?.querySelector("select[name='multiplier']") as HTMLSelectElement | null)?.value || 1);
              const safeMultiplier = Math.max(1, Math.min(7, Math.floor(selected || 1)));
              done(safeMultiplier);
            }
          },
          cancel: {
            label: "Cancel",
            callback: () => done(null)
          }
        },
        default: "roll",
        close: () => done(null)
      }).render(true);
    });

    if (!multiplier) return;
    const target = clampPercent(base * multiplier);
    const result = await rollPercentile(target);

    await postSkillRollCard({
      actor: this.actor,
      actorName: this.actor.name,
      actorImg: this.actor.img,
      skillName: `${label} x${multiplier}`,
      skillImg: DEFAULT_SKILL_ICON,
      roll: result.roll,
      target: result.target,
      outcomeLabel: outcomeLabel(result.outcome),
      isSuccess: result.isSuccess,
      isSpecial: result.isSpecial,
      isFumble: result.isFumble
    });
  }

  activateListeners(html: JQuery): void {
    super.activateListeners(html);

    html.find(".toggle-sheet-lock").on("click", async (event) => {
      event.preventDefault();
      const next = !this.isToolsUnlocked();
      await this.actor.update({ "system.sheetToolsUnlocked": next });
      ui.notifications?.info(next ? "Sheet tools unlocked." : "Sheet tools locked.");
    });

    html.find(".roll-characteristic").on("click", async (event) => {
      event.preventDefault();
      const button = event.currentTarget as HTMLElement;
      const key = String(button.dataset.char || "").trim().toLowerCase();
      const label = String(button.dataset.label || key.toUpperCase());
      if (!key) return;
      await this.rollCharacteristicCheck(key, label);
    });

    html.find(".item-create").on("click", async (event) => {
      event.preventDefault();
      const type = String((event.currentTarget as HTMLElement).dataset.type || "gear");
      const doc: any = { name: `New ${type}`, type };
      if (type === "skill") {
        doc.img = DEFAULT_SKILL_ICON;
        doc.system = { value: 0, category: "Technical", specialization: "" };
      }
      await this.actor.createEmbeddedDocuments("Item", [doc]);
    });

    html.find(".item-edit").on("click", (event) => {
      event.preventDefault();
      const li = (event.currentTarget as HTMLElement).closest(".item");
      const item = li ? this.actor.items.get(li.dataset.itemId ?? "") : null;
      item?.sheet?.render(true);
    });

    html.find(".item-delete").on("click", async (event) => {
      event.preventDefault();
      const li = (event.currentTarget as HTMLElement).closest(".item");
      if (!li?.dataset.itemId) return;
      await this.actor.deleteEmbeddedDocuments("Item", [li.dataset.itemId]);
    });

    html.find(".item-roll-skill").on("click", async (event) => {
      event.preventDefault();
      const li = (event.currentTarget as HTMLElement).closest(".item");
      if (!li?.dataset.itemId) return;
      await (this.actor as any).rollSkillById(li.dataset.itemId);
    });

    html.find(".roll-derived").on("click", async (event) => {
      event.preventDefault();
      const key = String((event.currentTarget as HTMLElement).dataset.check || "");
      if (!key) return;
      await (this.actor as any).rollDerivedCheck(key);
    });

    html.find(".item-use-weapon").on("click", async (event) => {
      event.preventDefault();
      const li = (event.currentTarget as HTMLElement).closest(".item");
      if (!li?.dataset.itemId) return;
      await (this.actor as any).useWeaponById(li.dataset.itemId);
    });

    html.find(".item-toggle-equipped").on("click", async (event) => {
      event.preventDefault();
      const li = (event.currentTarget as HTMLElement).closest(".item");
      if (!li?.dataset.itemId) return;
      const item = this.actor.items.get(li.dataset.itemId);
      if (!item) return;

      const nextEquipped = !Boolean(item.system?.equipped);
      const update: Record<string, unknown> = {
        _id: item.id,
        "system.equipped": nextEquipped
      };
      if (nextEquipped) {
        update["system.stowed"] = false;
      }
      await this.actor.updateEmbeddedDocuments("Item", [update]);
    });

    html.find(".item-toggle-stowed").on("click", async (event) => {
      event.preventDefault();
      const li = (event.currentTarget as HTMLElement).closest(".item");
      if (!li?.dataset.itemId) return;
      const item = this.actor.items.get(li.dataset.itemId);
      if (!item) return;

      const nextStowed = !Boolean(item.system?.stowed);
      const update: Record<string, unknown> = {
        _id: item.id,
        "system.stowed": nextStowed
      };
      if (nextStowed) {
        update["system.equipped"] = false;
      }
      await this.actor.updateEmbeddedDocuments("Item", [update]);
    });

    html.find(".roll-hit-location").on("click", async (event) => {
      event.preventDefault();
      await (this.actor as any).rollHitLocation();
    });

    html.find(".reset-conditions").on("click", async (event) => {
      event.preventDefault();
      await this.actor.update({
        "system.conditions.prone": false,
        "system.conditions.unconscious": false,
        "system.conditions.dead": false,
        "system.conditions.dying": false,
        "system.conditions.unusableLimbs.rArm": false,
        "system.conditions.unusableLimbs.lArm": false,
        "system.conditions.unusableLimbs.rLeg": false,
        "system.conditions.unusableLimbs.lLeg": false
      });
    });

    html.find(".populate-base-skills").on("click", async (event) => {
      event.preventDefault();
      const added = await (this.actor as any).ensureBaseSkills();
      if (added > 0) ui.notifications?.info(`Added ${added} Ringworld base skills.`);
      else ui.notifications?.info("All Ringworld base skills are already present.");
    });

    html.find(".add-base-skill").on("click", async (event) => {
      event.preventDefault();
      const button = event.currentTarget as HTMLElement;
      const name = String(button.dataset.skillName || "");
      const category = String(button.dataset.skillCategory || "");
      const base = Number(button.dataset.skillBase || 0);
      const specialization = String(button.dataset.skillSpecialization || "");
      if (!name) return;

      await this.actor.createEmbeddedDocuments("Item", [{
        name,
        type: "skill",
        img: skillIconPath(name),
        system: { value: base, category, specialization }
      }]);
    });

    html.find(".builder-add-pursuit").on("click", async (event) => {
      event.preventDefault();
      const root = (event.currentTarget as HTMLElement).closest(".rw-builder-pursuits");
      if (!root) return;
      const name = String((root.querySelector(".builder-new-pursuit") as HTMLSelectElement | null)?.value || "");
      const years = Number((root.querySelector(".builder-new-years") as HTMLInputElement | null)?.value || 0);
      await this.addOrUpdatePursuit(name, years);
    });

    html.find(".builder-update-pursuit").on("click", async (event) => {
      event.preventDefault();
      const row = (event.currentTarget as HTMLElement).closest(".builder-pursuit-row");
      if (!row) return;
      const name = String((row.querySelector(".builder-pursuit-name") as HTMLSelectElement | null)?.value || "");
      const years = Number((row.querySelector(".builder-pursuit-years") as HTMLInputElement | null)?.value || 0);
      await this.addOrUpdatePursuit(name, years);
    });

    html.find(".builder-remove-pursuit").on("click", async (event) => {
      event.preventDefault();
      const index = Number((event.currentTarget as HTMLElement).dataset.index ?? -1);
      if (!Number.isFinite(index) || index < 0) return;
      await this.removePursuit(index);
    });

    html.find(".builder-reset-points").on("click", async (event) => {
      event.preventDefault();
      await this.resetBuilderAllocations();
      ui.notifications?.info("Character-builder allocations reset.");
    });

    html.find(".roll-characteristics").on("click", async (event) => {
      event.preventDefault();
      if (!this.isToolsUnlocked()) return;
      await (this.actor as any).rollCharacteristics?.();
      ui.notifications?.info("Characteristics rolled.");
    });

    html.find(".builder-auto-allocate").on("click", async (event) => {
      event.preventDefault();
      if (!this.isToolsUnlocked()) return;
      await (this.actor as any).ensureBaseSkills?.();
      await this.randomizeBuilderAllocations();
    });

    html.find(".builder-skill-allocate").on("click", async (event) => {
      event.preventDefault();
      const li = (event.currentTarget as HTMLElement).closest(".item");
      const skillId = String(li?.dataset.itemId || "");
      if (!skillId) return;
      await this.promptSkillAllocation(skillId);
    });
  }

  protected async _onDropItemCreate(itemData: any): Promise<any> {
    const items = Array.isArray(itemData) ? itemData : [itemData];
    const speciesItems = items.filter((entry: any) => entry?.type === "species");
    const createItems = items.filter((entry: any) => entry?.type !== "species");

    for (const species of speciesItems) {
      await (this.actor as any).applySpeciesItem?.(species);
    }
    if (speciesItems.length > 0) {
      const names = speciesItems.map((entry: any) => String(entry?.name || "Species")).join(", ");
      ui.notifications?.info(`Applied species to actor: ${names}`);
    }

    if (createItems.length === 0) return [];

    const patched = createItems.map((entry: any) => {
      if (entry?.type !== "skill") return entry;
      return {
        ...entry,
        img: resolveSkillIcon(String(entry?.name || "Skill"), String(entry?.img || ""))
      };
    });
    return super._onDropItemCreate(Array.isArray(itemData) ? patched : patched[0]);
  }
}
