import { HIT_LOCATION_ORDER, HIT_LOCATION_TABLE, type HitLocationEntry, type HitLocationSlug } from "./constants";

export type HitLocationSchemaId = "humanoid" | "dolphin" | "puppeteer" | "trinoc" | "bandersnatchi" | "kzinti";

export interface HitLocationSchemaEntry extends HitLocationEntry {
  hpFactor: number;
}

export interface HitLocationSchema {
  id: HitLocationSchemaId;
  label: string;
  bodyOrder: HitLocationSlug[];
  entries: HitLocationSchemaEntry[];
}

function normalize(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function withFactors(entries: HitLocationEntry[], hpFactors?: Partial<Record<HitLocationSlug, number>>): HitLocationSchemaEntry[] {
  return entries.map((entry) => ({
    ...entry,
    hpFactor: hpFactors?.[entry.slug] ?? (entry.slug === "chest" ? 0.35 : (entry.slug === "rArm" || entry.slug === "lArm") ? 0.25 : 0.3)
  }));
}

const HUMANOID_SCHEMA: HitLocationSchema = {
  id: "humanoid",
  label: "Humanoid",
  bodyOrder: ["head", "lArm", "chest", "rArm", "abdomen", "lLeg", "rLeg"],
  entries: withFactors(HIT_LOCATION_TABLE)
};

const DOLPHIN_SCHEMA: HitLocationSchema = {
  id: "dolphin",
  label: "Dolphin",
  bodyOrder: ["head", "lArm", "chest", "rArm", "abdomen", "lLeg", "rLeg"],
  entries: withFactors([
    { slug: "rLeg", label: "Right Fluke", min: 1, max: 3 },
    { slug: "lLeg", label: "Left Fluke", min: 4, max: 6 },
    { slug: "abdomen", label: "Lower Body", min: 7, max: 9 },
    { slug: "chest", label: "Main Body", min: 10, max: 15 },
    { slug: "rArm", label: "Right Fin", min: 16, max: 17 },
    { slug: "lArm", label: "Left Fin", min: 18, max: 19 },
    { slug: "head", label: "Head", min: 20, max: 20 }
  ], {
    head: 0.3,
    rArm: 0.2,
    lArm: 0.2,
    chest: 0.4,
    abdomen: 0.35,
    rLeg: 0.25,
    lLeg: 0.25
  })
};

const PUPPETEER_SCHEMA: HitLocationSchema = {
  id: "puppeteer",
  label: "Puppeteer",
  bodyOrder: ["head", "lArm", "chest", "rArm", "abdomen", "lLeg", "rLeg"],
  entries: withFactors([
    { slug: "rLeg", label: "Right Rear Leg", min: 1, max: 3 },
    { slug: "lLeg", label: "Left Rear Leg", min: 4, max: 6 },
    { slug: "rArm", label: "Right Foreleg", min: 7, max: 9 },
    { slug: "lArm", label: "Left Foreleg", min: 10, max: 12 },
    { slug: "chest", label: "Fore Body", min: 13, max: 15 },
    { slug: "abdomen", label: "Hind Body", min: 16, max: 18 },
    { slug: "head", label: "Twin Heads", min: 19, max: 20 }
  ], {
    head: 0.32,
    chest: 0.35,
    abdomen: 0.35,
    rArm: 0.28,
    lArm: 0.28,
    rLeg: 0.28,
    lLeg: 0.28
  })
};

const TRINOC_SCHEMA: HitLocationSchema = {
  id: "trinoc",
  label: "Trinoc",
  bodyOrder: ["head", "lArm", "chest", "rArm", "abdomen", "lLeg", "rLeg"],
  entries: withFactors([
    { slug: "rArm", label: "Right Wing/Arm", min: 1, max: 3 },
    { slug: "lArm", label: "Left Wing/Arm", min: 4, max: 6 },
    { slug: "chest", label: "Upper Torso", min: 7, max: 11 },
    { slug: "abdomen", label: "Lower Torso", min: 12, max: 14 },
    { slug: "rLeg", label: "Right Leg", min: 15, max: 17 },
    { slug: "lLeg", label: "Left Leg", min: 18, max: 19 },
    { slug: "head", label: "Head", min: 20, max: 20 }
  ], {
    head: 0.3,
    rArm: 0.27,
    lArm: 0.27,
    chest: 0.36,
    abdomen: 0.3,
    rLeg: 0.27,
    lLeg: 0.27
  })
};

const BANDERSNATCHI_SCHEMA: HitLocationSchema = {
  id: "bandersnatchi",
  label: "Bandersnatchi",
  bodyOrder: ["head", "lArm", "chest", "rArm", "abdomen", "lLeg", "rLeg"],
  entries: withFactors([
    { slug: "rLeg", label: "Right Rear Mass", min: 1, max: 2 },
    { slug: "lLeg", label: "Left Rear Mass", min: 3, max: 4 },
    { slug: "abdomen", label: "Lower Body Mass", min: 5, max: 11 },
    { slug: "chest", label: "Upper Body Mass", min: 12, max: 17 },
    { slug: "rArm", label: "Right Manipulator", min: 18, max: 18 },
    { slug: "lArm", label: "Left Manipulator", min: 19, max: 19 },
    { slug: "head", label: "Head Cluster", min: 20, max: 20 }
  ], {
    head: 0.28,
    chest: 0.42,
    abdomen: 0.42,
    rArm: 0.2,
    lArm: 0.2,
    rLeg: 0.24,
    lLeg: 0.24
  })
};

const KZINTI_SCHEMA: HitLocationSchema = {
  id: "kzinti",
  label: "Kzinti",
  bodyOrder: ["head", "lArm", "chest", "rArm", "abdomen", "lLeg", "rLeg"],
  entries: withFactors([
    { slug: "rLeg", label: "Right Hind Leg", min: 1, max: 3 },
    { slug: "lLeg", label: "Left Hind Leg", min: 4, max: 6 },
    { slug: "abdomen", label: "Abdomen", min: 7, max: 10 },
    { slug: "chest", label: "Chest", min: 11, max: 15 },
    { slug: "rArm", label: "Right Foreleg", min: 16, max: 17 },
    { slug: "lArm", label: "Left Foreleg", min: 18, max: 19 },
    { slug: "head", label: "Head", min: 20, max: 20 }
  ])
};

export const HIT_LOCATION_SCHEMAS: Record<HitLocationSchemaId, HitLocationSchema> = {
  humanoid: HUMANOID_SCHEMA,
  dolphin: DOLPHIN_SCHEMA,
  puppeteer: PUPPETEER_SCHEMA,
  trinoc: TRINOC_SCHEMA,
  bandersnatchi: BANDERSNATCHI_SCHEMA,
  kzinti: KZINTI_SCHEMA
};

export function listHitLocationSchemas(): HitLocationSchema[] {
  return Object.values(HIT_LOCATION_SCHEMAS);
}

export function inferHitLocationSchemaId(speciesValue: unknown): HitLocationSchemaId {
  const species = normalize(speciesValue);
  if (!species) return "humanoid";
  if (species.includes("dolphin")) return "dolphin";
  if (species.includes("puppeteer")) return "puppeteer";
  if (species.includes("trinoc")) return "trinoc";
  if (species.includes("bandersnatch")) return "bandersnatchi";
  if (species.includes("kzinti")) return "kzinti";
  return "humanoid";
}

export function getHitLocationSchemaById(schemaId: unknown): HitLocationSchema {
  const key = normalize(schemaId) as HitLocationSchemaId;
  return HIT_LOCATION_SCHEMAS[key] ?? HUMANOID_SCHEMA;
}

export function getActorHitLocationSchema(actor: any): HitLocationSchema {
  const mode = String(actor?.system?.hitLocationSchema || "auto").trim().toLowerCase();
  if (mode && mode !== "auto") {
    return getHitLocationSchemaById(mode);
  }
  const species = actor?.system?.profile?.species ?? "";
  return getHitLocationSchemaById(inferHitLocationSchemaId(species));
}

export function getSchemaLocationEntry(schema: HitLocationSchema, slug: HitLocationSlug): HitLocationSchemaEntry {
  return schema.entries.find((entry) => entry.slug === slug) ?? withFactors(HIT_LOCATION_TABLE).find((entry) => entry.slug === slug)!;
}

export function getSchemaOrder(schema: HitLocationSchema): HitLocationSlug[] {
  const set = new Set(schema.entries.map((entry) => entry.slug));
  const ordered = schema.bodyOrder.filter((slug) => set.has(slug));
  if (ordered.length === schema.entries.length) return ordered;
  return [...HIT_LOCATION_ORDER];
}

