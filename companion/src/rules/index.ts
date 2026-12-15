// Single source of truth: the Foundry system's rules data. Editing the catalog in
// src/module/world-catalog.ts updates both Foundry and this companion.
export {
  SPECIES_CATALOG,
  WEAPON_CATALOG,
  ARMOR_CATALOG,
  GEAR_CATALOG,
  PURSUIT_CATALOG
} from "../../../src/module/world-catalog";
export { RINGWORLD_BASE_SKILLS, BASE_SKILL_CATEGORIES, normalizeSkillName } from "../../../src/module/data-base-skills";
export type { BaseSkillDef } from "../../../src/module/data-base-skills";
export {
  HIT_LOCATION_SCHEMAS,
  listHitLocationSchemas,
  inferHitLocationSchemaId,
  getHitLocationSchemaById
} from "../../../src/module/hit-location-schemas";
export type { HitLocationSchema, HitLocationSchemaId } from "../../../src/module/hit-location-schemas";
export { HIT_LOCATION_ORDER, type HitLocationSlug } from "../../../src/module/constants";
export * from "./mechanics";
export * from "./dice";
