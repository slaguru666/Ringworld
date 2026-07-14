import "./styles/ringworld.scss";

import { RingworldActor } from "./module/actor/RingworldActor";
import { RingworldItem } from "./module/item/RingworldItem";
import { RingworldExplorerSheet } from "./module/sheets/actors/ExplorerSheet";
import { RingworldCreatureSheet } from "./module/sheets/actors/CreatureSheet";
import { RingworldVehicleSheet } from "./module/sheets/actors/VehicleSheet";
import { RingworldSkillSheet } from "./module/sheets/items/SkillSheet";
import { RingworldWeaponSheet } from "./module/sheets/items/WeaponSheet";
import { RingworldArmorSheet } from "./module/sheets/items/ArmorSheet";
import { RingworldGearSheet } from "./module/sheets/items/GearSheet";
import { RingworldSpeciesSheet } from "./module/sheets/items/SpeciesSheet";
import { RingworldPursuitSheet } from "./module/sheets/items/PursuitSheet";
import { HIT_LOCATION_TABLE } from "./module/constants";
import { createRandomExplorer } from "./module/character-tools";
import { RINGWORLD_CATALOG_VERSION, seedWorldCatalog } from "./module/world-catalog";
import { initializeImpulseTracker } from "./module/impulse-tracker";
import { DEFAULT_SKILL_ICON, baseSkillByName, resolveSkillIcon } from "./module/skill-icons";

const ENCUMBRANCE_DATA_MIGRATION_VERSION = 2;
const HP_DATA_MIGRATION_VERSION = 1;

// Under the pre-0.5 HP logic, any actor whose stored HP value was >= its stale
// stored max displayed as full (the value was healed to max on every prepare).
// Migrate those stored values to null ("never set" = derived full) so the new
// source-authoritative HP logic preserves what tables actually saw.
async function migrateActorHpData(): Promise<number> {
  if (!game.user?.isGM) return 0;
  let touched = 0;

  const buildActorPatch = (sourceSystem: any): Record<string, unknown> | null => {
    const patch: Record<string, unknown> = {};
    const gv = sourceSystem?.generalHp?.value;
    const gm = sourceSystem?.generalHp?.max;
    if (gv !== null && gv !== undefined && Number(gv) >= Number(gm ?? 0)) {
      patch["system.generalHp.value"] = null;
    }
    for (const [slug, loc] of Object.entries<any>(sourceSystem?.hitLocations ?? {})) {
      const lv = loc?.hp?.value;
      const lm = loc?.hp?.max;
      if (lv === null || lv === undefined) continue;
      if (Number(lv) >= Number(lm ?? 0) || (Number(lm ?? 0) <= 1 && Number(lv) <= 1)) {
        patch[`system.hitLocations.${slug}.hp.value`] = null;
      }
    }
    return Object.keys(patch).length ? patch : null;
  };

  for (const actor of game.actors ?? []) {
    if ((actor as any).type !== "explorer" && (actor as any).type !== "creature") continue;
    const patch = buildActorPatch((actor as any)._source?.system ?? {});
    if (patch) {
      await actor.update(patch);
      touched += 1;
    }
  }

  return touched;
}

function normName(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function worldItemWeightMap(): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of game.items ?? []) {
    if (item.type !== "weapon" && item.type !== "armor" && item.type !== "gear") continue;
    const key = `${item.type}:${normName(item.name)}`;
    map.set(key, Number((item as any).system?.weight ?? 0) || 0);
  }
  return map;
}

async function migrateActorItemEncumbranceData(): Promise<number> {
  if (!game.user?.isGM) return 0;
  const weightMap = worldItemWeightMap();
  let touched = 0;

  for (const actor of game.actors ?? []) {
    const updates: any[] = [];

    for (const item of actor.items ?? []) {
      if (item.type !== "weapon" && item.type !== "armor" && item.type !== "gear") continue;
      const patch: Record<string, unknown> = { _id: item.id };
      let changed = false;

      if ((item as any).system?.equipped === undefined) {
        patch["system.equipped"] = true;
        changed = true;
      }

      if ((item as any).system?.weight === undefined) {
        const key = `${item.type}:${normName(item.name)}`;
        patch["system.weight"] = Number(weightMap.get(key) ?? 0);
        changed = true;
      }

      if ((item as any).system?.stowed === undefined) {
        patch["system.stowed"] = false;
        changed = true;
      }

      if (changed) {
        updates.push(patch);
      }
    }

    if (updates.length) {
      await actor.updateEmbeddedDocuments("Item", updates);
      touched += updates.length;
    }
  }

  return touched;
}

function injectDirectoryButton(htmlLike: JQuery | HTMLElement | null | undefined, className: string, label: string, onClick: () => Promise<void> | void): void {
  if (!htmlLike) return;
  const html = "find" in (htmlLike as any) ? (htmlLike as JQuery) : $(htmlLike);
  if (!html.length || html.find(`.${className}`).length) return;

  const button = $(`<button type=\"button\" class=\"ringworld-directory-button ${className}\">${label}</button>`);
  button.on("click", async () => {
    await onClick();
  });

  const containers = [
    html.find(".directory-footer"),
    html.find("footer.directory-footer"),
    html.find("footer"),
    html.find(".footer-actions"),
    html.find(".header-actions"),
    html.find(".action-buttons")
  ];

  const container = containers.find((candidate) => candidate.length);
  if (container) {
    container.first().append(button);
    return;
  }

  let fallback = html.find(".ringworld-directory-controls");
  if (!fallback.length) {
    fallback = $('<div class="ringworld-directory-controls"></div>');
    html.append(fallback);
  }
  fallback.first().append(button);
}

async function handleSeedCatalogClick(): Promise<void> {
  await seedWorldCatalog({ notify: true });
}

async function handleCreateRandomExplorerClick(): Promise<void> {
  const actor = await createRandomExplorer();
  actor?.sheet?.render(true);
}

function ensureSidebarDirectoryButtons(): void {
  if (!game.user?.isGM) return;

  const itemElement = (ui as any).items?.element;
  injectDirectoryButton(itemElement, "ringworld-seed-items", "Seed Ringworld Items", handleSeedCatalogClick);

  const actorElement = (ui as any).actors?.element;
  injectDirectoryButton(actorElement, "ringworld-random-actor", "Create Random Explorer", handleCreateRandomExplorerClick);
}

function itemTypeAvailable(type: string): boolean {
  const directTypes = (getDocumentClass("Item") as any)?.TYPES;
  if (Array.isArray(directTypes)) return directTypes.includes(type);

  const docTypes = (game as any)?.system?.documentTypes?.Item;
  if (Array.isArray(docTypes)) return docTypes.includes(type);
  if (docTypes && typeof docTypes === "object") return Object.prototype.hasOwnProperty.call(docTypes, type);

  const configModels = (CONFIG as any)?.Item?.dataModels;
  if (configModels && typeof configModels === "object" && Object.prototype.hasOwnProperty.call(configModels, type)) {
    return true;
  }
  return false;
}

Hooks.once("init", async () => {
  console.log("ringworld | Initializing Ringworld system");
  initializeImpulseTracker();

  const ActorRegistry = (foundry as any)?.documents?.collections?.Actors;
  const ItemRegistry = (foundry as any)?.documents?.collections?.Items;
  const BaseActorSheet = (foundry as any)?.appv1?.sheets?.ActorSheet;
  const BaseItemSheet = (foundry as any)?.appv1?.sheets?.ItemSheet;

  (CONFIG as any).ringworld = {
    hitLocations: HIT_LOCATION_TABLE
  };
  CONFIG.Combat.initiative = foundry.utils.mergeObject(CONFIG.Combat.initiative ?? {}, {
    formula: "1d100",
    decimals: 0
  }, { inplace: false });

  CONFIG.Actor.documentClass = RingworldActor as any;
  CONFIG.Item.documentClass = RingworldItem as any;

  if (!ActorRegistry || !ItemRegistry || !BaseActorSheet || !BaseItemSheet) {
    console.error("ringworld | Foundry sheet registries were not available during init.");
    return;
  }

  ActorRegistry.unregisterSheet("core", BaseActorSheet);
  ActorRegistry.registerSheet("ringworld", RingworldExplorerSheet as any, {
    types: ["explorer"],
    makeDefault: true
  });
  ActorRegistry.registerSheet("ringworld", RingworldCreatureSheet as any, {
    types: ["creature"],
    makeDefault: true
  });
  ActorRegistry.registerSheet("ringworld", RingworldVehicleSheet as any, {
    types: ["vehicle"],
    makeDefault: true
  });

  ItemRegistry.unregisterSheet("core", BaseItemSheet);
  ItemRegistry.registerSheet("ringworld", RingworldSkillSheet as any, {
    types: ["skill"],
    makeDefault: true
  });
  ItemRegistry.registerSheet("ringworld", RingworldWeaponSheet as any, {
    types: ["weapon"],
    makeDefault: true
  });
  ItemRegistry.registerSheet("ringworld", RingworldArmorSheet as any, {
    types: ["armor"],
    makeDefault: true
  });
  ItemRegistry.registerSheet("ringworld", RingworldGearSheet as any, {
    types: ["gear"],
    makeDefault: true
  });
  ItemRegistry.registerSheet("ringworld", RingworldSpeciesSheet as any, {
    types: ["species"],
    makeDefault: true
  });
  if (itemTypeAvailable("pursuit")) {
    ItemRegistry.registerSheet("ringworld", RingworldPursuitSheet as any, {
      types: ["pursuit"],
      makeDefault: true
    });
  }

  game.settings.register("ringworld", "catalogSeedVersion", {
    scope: "world",
    config: false,
    type: Number,
    default: 0
  });
  game.settings.register("ringworld", "encumbranceDataMigrationVersion", {
    scope: "world",
    config: false,
    type: Number,
    default: 0
  });
  game.settings.register("ringworld", "hpDataMigrationVersion", {
    scope: "world",
    config: false,
    type: Number,
    default: 0
  });
  game.settings.register("ringworld", "automateSpecialDamage", {
    name: "Automate Special Success Damage",
    hint: "When an attack is a Special Success, roll the weapon damage dice twice and sum them.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });
  game.settings.register("ringworld", "promptDefenderDodge", {
    name: "Prompt Defender Dodge",
    hint: "After a successful attack on a target, offer a Dodge roll before damage is applied. A successful dodge evades a normal hit; only a special dodge evades a special hit.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  Handlebars.registerHelper("eq", (a: unknown, b: unknown) => a === b);
  Handlebars.registerHelper("or", (a: unknown, b: unknown) => Boolean(a || b));
});

Hooks.once("ready", async () => {
  const path = "systems/ringworld/resources/hit-locations/humanoid.json";
  try {
    const response = await fetch(path);
    if (response.ok) {
      const table = await response.json();
      (CONFIG as any).ringworld.hitLocations = table.entries ?? HIT_LOCATION_TABLE;
    }
  } catch (_error) {
    console.warn(`ringworld | Could not load ${path}, using built-in table`);
  }

  if (game.user?.isGM) {
    for (const combat of game.combats ?? []) {
      const formula = String(combat?.settings?.initiative?.formula ?? "").trim();
      if (!formula || formula.toLowerCase() === "undefined") {
        await combat.update({
          "settings.initiative.formula": "1d100",
          "settings.initiative.decimals": 0
        });
      }
    }

    const seededVersion = Number(game.settings.get("ringworld", "catalogSeedVersion") ?? 0);
    if (seededVersion < RINGWORLD_CATALOG_VERSION) {
      const result = await seedWorldCatalog({ notify: true });
      if (result.added >= 0) {
        await game.settings.set("ringworld", "catalogSeedVersion", RINGWORLD_CATALOG_VERSION);
      }
    }

    const migratedVersion = Number(game.settings.get("ringworld", "encumbranceDataMigrationVersion") ?? 0);
    if (migratedVersion < ENCUMBRANCE_DATA_MIGRATION_VERSION) {
      const touched = await migrateActorItemEncumbranceData();
      await game.settings.set("ringworld", "encumbranceDataMigrationVersion", ENCUMBRANCE_DATA_MIGRATION_VERSION);
      if (touched > 0) {
        ui.notifications?.info(`Ringworld encumbrance migration updated ${touched} actor items.`);
      }
    }

    const hpMigratedVersion = Number(game.settings.get("ringworld", "hpDataMigrationVersion") ?? 0);
    if (hpMigratedVersion < HP_DATA_MIGRATION_VERSION) {
      const touched = await migrateActorHpData();
      await game.settings.set("ringworld", "hpDataMigrationVersion", HP_DATA_MIGRATION_VERSION);
      if (touched > 0) {
        ui.notifications?.info(`Ringworld HP migration updated ${touched} actors.`);
      }
    }
  }

  ensureSidebarDirectoryButtons();
  window.setTimeout(() => ensureSidebarDirectoryButtons(), 300);

  (game as any).ringworld = {
    ...((game as any).ringworld ?? {}),
    seedWorldCatalog: async (options?: { notify?: boolean }) => seedWorldCatalog(options),
    createRandomExplorer: async () => createRandomExplorer(),
    catalogVersion: RINGWORLD_CATALOG_VERSION,
    systemId: "ringworld",
    systemVersion: String(game.system?.version ?? "0.0.0")
  };
  Hooks.callAll("ringworldReady", (game as any).ringworld);
});

Hooks.on("createActor", async (actor: any, _options: any, userId: string) => {
  if (!game.user?.isGM) return;
  if (userId !== game.user.id) return;
  if (!actor || (actor.type !== "explorer" && actor.type !== "creature")) return;

  try {
    const added = await actor.ensureBaseSkills?.();
    if (Number(added) > 0) {
      console.log(`ringworld | Added ${added} base skills to ${actor.name}`);
    }
  } catch (error) {
    console.error("ringworld | Failed to auto-populate base skills", error);
  }
});

Hooks.on("preCreateItem", (item: any) => {
  if (item.type !== "skill") return;

  const updates: Record<string, unknown> = {};
  const name = String(item.name || "Skill");
  const currentImg = String(item.img || "");
  updates.img = resolveSkillIcon(name, currentImg);

  const base = baseSkillByName(name);
  const currentSystem = (item as any).system ?? {};
  const currentValue = Number(currentSystem?.value ?? NaN);
  const currentCategory = String(currentSystem?.category ?? "").trim();

  updates.system = {
    value: Number.isFinite(currentValue) ? currentValue : (base?.base ?? 0),
    category: currentCategory || (base?.category ?? "Technical"),
    specialization: String(currentSystem?.specialization ?? base?.specialization ?? "")
  };

  if (!updates.img) updates.img = DEFAULT_SKILL_ICON;
  item.updateSource(updates);
});

Hooks.on("renderItemDirectory", (_app: any, html: JQuery) => {
  if (!game.user?.isGM) return;
  injectDirectoryButton(html, "ringworld-seed-items", "Seed Ringworld Items", handleSeedCatalogClick);
  ensureSidebarDirectoryButtons();
});

Hooks.on("renderActorDirectory", (_app: any, html: JQuery) => {
  if (!game.user?.isGM) return;
  injectDirectoryButton(html, "ringworld-random-actor", "Create Random Explorer", handleCreateRandomExplorerClick);
  ensureSidebarDirectoryButtons();
});

Hooks.on("renderSidebar", () => {
  ensureSidebarDirectoryButtons();
});

Hooks.on("changeSidebarTab", (app: any) => {
  const tabName = String(app?.tabName ?? app?.id ?? app?.options?.id ?? "");
  if (tabName === "items" || tabName === "actors") {
    ensureSidebarDirectoryButtons();
  }
});
