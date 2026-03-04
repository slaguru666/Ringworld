import { speciesCatalogForGeneration, getPlayableSpeciesFromWorld } from "./world-catalog";
import { evaluateRollWithDice } from "./utils/dice";

type GravityType = "light" | "normal" | "heavy";

interface CharacteristicSet {
  str: number;
  mas: number;
  con: number;
  int: number;
  pow: number;
  dex: number;
  app: number;
  edu: number;
  age: number;
}

function clampScore(value: number): number {
  return Math.max(1, Math.min(99, Math.floor(value)));
}

async function rollTotal(formula: string): Promise<number> {
  const roll = await evaluateRollWithDice(formula);
  return Number(roll.total ?? 0);
}

async function rollEdu(): Promise<number> {
  let edu = 10;
  while (true) {
    const die = await rollTotal("1d6");
    edu += die;
    if (die <= 4) break;
  }
  return clampScore(edu);
}

async function rollByGravity(gravity: GravityType): Promise<CharacteristicSet> {
  const gravityFormulas = {
    light: { str: "2d6+3", mas: "2d6+3", con: "2d6+6", dex: "2d6+9" },
    normal: { str: "2d6+6", mas: "2d6+6", con: "2d6+6", dex: "2d6+6" },
    heavy: { str: "2d6+9", mas: "2d6+9", con: "2d6+3", dex: "2d6+6" }
  }[gravity];

  return {
    str: await rollTotal(gravityFormulas.str),
    mas: await rollTotal(gravityFormulas.mas),
    con: await rollTotal(gravityFormulas.con),
    int: await rollTotal("2d6+6"),
    pow: await rollTotal("2d6+6"),
    dex: await rollTotal(gravityFormulas.dex),
    app: await rollTotal("2d6+6"),
    edu: await rollEdu(),
    age: await rollTotal("1d20+16")
  };
}

function randomPick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomExplorerName(speciesName: string): string {
  const starts = ["Ar", "Bel", "Cor", "Den", "Ela", "Far", "Gal", "Hel", "Ira", "Jun", "Kor", "Lys", "Mor", "Nyr", "Or", "Pra", "Qua", "Rin", "Sol", "Tor", "Uri", "Val", "Wen", "Xel", "Yor", "Zen"];
  const ends = ["an", "el", "is", "or", "us", "a", "en", "ion", "eth", "al", "ir", "os"];
  return `${randomPick(starts)}${randomPick(ends)} (${speciesName})`;
}

function applySpeciesModifiers(base: CharacteristicSet, speciesSystem: any): CharacteristicSet {
  const mods = speciesSystem?.modifiers ?? {};
  return {
    str: clampScore(base.str + Number(mods.str || 0)),
    mas: clampScore(base.mas + Number(mods.mas || 0)),
    con: clampScore(base.con + Number(mods.con || 0)),
    int: clampScore(base.int + Number(mods.int || 0)),
    pow: clampScore(base.pow + Number(mods.pow || 0)),
    dex: clampScore(base.dex + Number(mods.dex || 0)),
    app: clampScore(base.app + Number(mods.app || 0)),
    edu: clampScore(base.edu + Number(mods.edu || 0)),
    age: clampScore(base.age + Number(mods.age || 0))
  };
}

export async function rollCharacteristicsForActor(actor: any): Promise<void> {
  const gravity = String(actor.system?.profile?.gravity || "normal") as GravityType;
  const gravityType: GravityType = gravity === "light" || gravity === "heavy" ? gravity : "normal";

  const currentSpeciesName = String(actor.system?.profile?.species || "");
  const worldSpecies = getPlayableSpeciesFromWorld();
  const speciesItem = worldSpecies.find((item: any) => item.name === currentSpeciesName);
  const builtIn = speciesCatalogForGeneration().find((entry) => entry.name === currentSpeciesName);
  const speciesSystem = speciesItem?.system ?? builtIn ?? null;

  const rolled = await rollByGravity(gravityType);
  const finalValues = applySpeciesModifiers(rolled, speciesSystem);

  await actor.update({
    "system.characteristics.str": finalValues.str,
    "system.characteristics.mas": finalValues.mas,
    "system.characteristics.con": finalValues.con,
    "system.characteristics.int": finalValues.int,
    "system.characteristics.pow": finalValues.pow,
    "system.characteristics.dex": finalValues.dex,
    "system.characteristics.app": finalValues.app,
    "system.characteristics.edu": finalValues.edu,
    "system.characteristics.age": finalValues.age,
    "system.profile.chronologicalAge": finalValues.age,
    "system.profile.physiologicalAge": finalValues.age
  });

  const ownLanguage = actor.items.find((item: any) => item.type === "skill" && item.name.toLowerCase() === "own language");
  if (ownLanguage) {
    await actor.updateEmbeddedDocuments("Item", [{
      _id: ownLanguage.id,
      "system.value": Math.min(99, finalValues.int * 5)
    }]);
  }
}

export async function applyStarterKit(actor: any): Promise<void> {
  const starterNames = [
    ["weapon", "Laser Pistol"],
    ["weapon", "Variable Sword"],
    ["armor", "Soft Combat Vest"],
    ["gear", "Power Pack R20"],
    ["gear", "Medkit"],
    ["gear", "Survey Scanner"]
  ];

  const worldItems = game.items;
  const actorExisting = new Set(actor.items.map((item: any) => `${item.type}:${item.name.toLowerCase()}`));
  const createPayload: any[] = [];

  for (const [type, name] of starterNames) {
    if (actorExisting.has(`${type}:${String(name).toLowerCase()}`)) continue;
    const worldItem = worldItems.find((item: any) => item.type === type && item.name === name);
    if (!worldItem) continue;
    createPayload.push(worldItem.toObject());
  }

  if (createPayload.length) {
    await actor.createEmbeddedDocuments("Item", createPayload);
  }
}

export async function randomizeExplorerActor(actor: any): Promise<void> {
  const worldSpecies = getPlayableSpeciesFromWorld();
  const builtInSpecies = speciesCatalogForGeneration();

  const pickedWorldSpecies = worldSpecies.length ? randomPick(worldSpecies) : null;
  const pickedBuiltInSpecies = !pickedWorldSpecies ? randomPick(builtInSpecies) : null;

  const speciesChoice = pickedWorldSpecies?.system ?? pickedBuiltInSpecies;
  const speciesName = pickedWorldSpecies?.name ?? pickedBuiltInSpecies?.name ?? "Human";

  const gravity = String(speciesChoice.gravity || "normal") as GravityType;
  const homeworld = String(speciesChoice.homeworld || "Ringworld");

  await actor.update({
    name: randomExplorerName(speciesName),
    "system.profile.species": speciesName,
    "system.profile.gravity": gravity,
    "system.profile.homeworld": homeworld
  });

  await rollCharacteristicsForActor(actor);
  await actor.ensureBaseSkills?.();
  await applyStarterKit(actor);
}

export async function createRandomExplorer(): Promise<any> {
  const ActorClass = getDocumentClass("Actor");
  const actor = await ActorClass.create({
    name: "Random Explorer",
    type: "explorer"
  });

  await randomizeExplorerActor(actor);
  return actor;
}
