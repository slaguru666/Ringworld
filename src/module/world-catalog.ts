import { SYSTEM_ID } from "./constants";
import { normalizeSkillName, RINGWORLD_BASE_SKILLS } from "./data-base-skills";
import { skillIconPath } from "./skill-icons";
import { seedGmReference } from "./gm-reference";

export type GravityType = "light" | "normal" | "heavy";

interface SpeciesCatalogEntry {
  name: string;
  playable: boolean;
  gravity: GravityType;
  homeworld: string;
  modifiers: {
    str: number;
    mas: number;
    con: number;
    int: number;
    pow: number;
    dex: number;
    app: number;
    edu: number;
    age: number;
  };
  notes: string;
}

interface WeaponCatalogEntry {
  name: string;
  equipped?: boolean;
  weight?: number;
  linkedSkill: string;
  attackType: "melee" | "ranged";
  damageFormula: string;
  range: { close: string; medium: string; long: string };
  energyUsedPerAttack: number;
  ammoUsedPerAttack: number;
  powerSource: "actor" | "powerPack";
  notes: string;
}

interface ArmorCatalogEntry {
  name: string;
  equipped: boolean;
  weight?: number;
  value: number;
  coverage: Record<string, boolean>;
  notes: string;
}

interface GearCatalogEntry {
  name: string;
  equipped?: boolean;
  weight: number;
  cost: number;
  energyUse: number;
  powerSupplyNotes: string;
  isPowerPack: boolean;
  energy: { value: number; max: number };
  notes: string;
}

interface PursuitCatalogEntry {
  name: string;
  rollRange: string;
  wealthValue: number;
  occupationPointsPerYear: number;
  fixedSkills: string[];
  optionalSkillGroups?: Array<{
    choose: number;
    skills: string[];
  }>;
  notes: string;
}

interface CatalogSeed {
  key: string;
  data: any;
  folderKey: "species" | "skills" | "pursuits" | "gear" | "armor" | "weaponMelee" | "weaponRanged";
  img: string;
}

export const RINGWORLD_CATALOG_VERSION = 10;

const ICONS = {
  speciesDefault: "systems/ringworld/assets/icons/species.svg",
  skillDefault: "systems/ringworld/assets/icons/skill.svg",
  pursuitDefault: "systems/ringworld/assets/icons/pursuit.svg",
  weaponMelee: "systems/ringworld/assets/icons/weapon-melee.svg",
  weaponRanged: "systems/ringworld/assets/icons/weapon-ranged.svg",
  armor: "systems/ringworld/assets/icons/armor.svg",
  gearDefault: "systems/ringworld/assets/icons/gear.svg",
  powerPackDefault: "systems/ringworld/assets/icons/power-pack.svg"
};

function iconSlug(name: string): string {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function speciesIconPath(name: string): string {
  return `systems/ringworld/assets/icons/species/${iconSlug(name)}.svg`;
}

function weaponIconPath(name: string): string {
  return `systems/ringworld/assets/icons/weapon/${iconSlug(name)}.svg`;
}

function armorIconPath(name: string): string {
  return `systems/ringworld/assets/icons/armor/${iconSlug(name)}.svg`;
}

function gearIconPath(name: string): string {
  return `systems/ringworld/assets/icons/gear/${iconSlug(name)}.svg`;
}

function pursuitIconPath(name: string): string {
  return `systems/ringworld/assets/icons/pursuit/${iconSlug(name)}.svg`;
}

const allCoverage = {
  rLeg: true,
  lLeg: true,
  abdomen: true,
  chest: true,
  rArm: true,
  lArm: true,
  head: true
};

const torsoCoverage = {
  rLeg: false,
  lLeg: false,
  abdomen: true,
  chest: true,
  rArm: false,
  lArm: false,
  head: false
};

const headCoverage = {
  rLeg: false,
  lLeg: false,
  abdomen: false,
  chest: false,
  rArm: false,
  lArm: false,
  head: true
};

const armCoverage = {
  rLeg: false,
  lLeg: false,
  abdomen: false,
  chest: false,
  rArm: true,
  lArm: true,
  head: false
};

const legCoverage = {
  rLeg: true,
  lLeg: true,
  abdomen: false,
  chest: false,
  rArm: false,
  lArm: false,
  head: false
};

export const SPECIES_CATALOG: SpeciesCatalogEntry[] = [
  {
    name: "Human",
    playable: true,
    gravity: "normal",
    homeworld: "Known Space",
    modifiers: { str: 0, mas: 0, con: 0, int: 0, pow: 0, dex: 0, app: 0, edu: 0, age: 0 },
    notes: "Baseline human explorer profile."
  },
  {
    name: "Earth Human",
    playable: true,
    gravity: "normal",
    homeworld: "Earth",
    modifiers: { str: 0, mas: 0, con: 0, int: 0, pow: 1, dex: 0, app: 0, edu: 0, age: 0 },
    notes: "Earth-line humans with stronger latent psionic potential."
  },
  {
    name: "Kzinti",
    playable: true,
    gravity: "heavy",
    homeworld: "Kzin",
    modifiers: { str: 2, mas: 2, con: 1, int: -1, pow: 0, dex: 0, app: -2, edu: 0, age: 0 },
    notes: "Predatory felinoids with high physical strength."
  },
  {
    name: "Pierson's Puppeteer",
    playable: true,
    gravity: "light",
    homeworld: "Fleet of Worlds",
    modifiers: { str: -2, mas: -2, con: -1, int: 2, pow: 1, dex: 1, app: 0, edu: 1, age: 0 },
    notes: "Highly intelligent, cautious engineers."
  },
  {
    name: "Dolphin",
    playable: true,
    gravity: "normal",
    homeworld: "Human Space Oceans",
    modifiers: { str: -2, mas: 1, con: 1, int: 0, pow: 0, dex: 0, app: 0, edu: 0, age: 0 },
    notes: "Aquatic specialists with enhanced endurance."
  },
  {
    name: "Trinoc",
    playable: true,
    gravity: "light",
    homeworld: "Trinoc Worlds",
    modifiers: { str: -1, mas: -1, con: 0, int: 1, pow: 0, dex: 1, app: 0, edu: 0, age: 0 },
    notes: "Three-eyed flyers with excellent perception."
  },
  {
    name: "Martian",
    playable: true,
    gravity: "light",
    homeworld: "Mars",
    modifiers: { str: -1, mas: -1, con: -1, int: 1, pow: 0, dex: 1, app: 0, edu: 0, age: 0 },
    notes: "Light-gravity adapted intellect-focused profile."
  },
  {
    name: "Pierin",
    playable: true,
    gravity: "normal",
    homeworld: "Pierin Space",
    modifiers: { str: 0, mas: 0, con: 0, int: 1, pow: 0, dex: 0, app: 1, edu: 0, age: 0 },
    notes: "Socially adept, technically curious explorers."
  },
  {
    name: "Boat People",
    playable: true,
    gravity: "normal",
    homeworld: "Ringworld",
    modifiers: { str: 0, mas: 0, con: 1, int: 0, pow: 0, dex: 0, app: 0, edu: -1, age: 0 },
    notes: "Ringworld hominids adapted to river and sea cultures."
  },
  {
    name: "Builder",
    playable: true,
    gravity: "normal",
    homeworld: "Ringworld",
    modifiers: { str: 1, mas: 1, con: 0, int: 0, pow: 0, dex: 0, app: -1, edu: 0, age: 0 },
    notes: "Ringworld labor stock with robust build."
  },
  {
    name: "Ghoul",
    playable: true,
    gravity: "normal",
    homeworld: "Ringworld",
    modifiers: { str: 0, mas: 0, con: 1, int: -1, pow: 0, dex: 1, app: -2, edu: -1, age: 0 },
    notes: "Scavenger subspecies with strong survival instincts."
  },
  {
    name: "Bandersnatchi",
    playable: false,
    gravity: "heavy",
    homeworld: "Known Space",
    modifiers: { str: 4, mas: 4, con: 3, int: 0, pow: 0, dex: -2, app: -3, edu: 0, age: 10 },
    notes: "Massive engineered beings; typically GM creature profile."
  }
];

export const WEAPON_CATALOG: WeaponCatalogEntry[] = [
  {
    name: "Variable Sword",
    equipped: true,
    weight: 1.5,
    linkedSkill: "V. Sword, F. Laser",
    attackType: "melee",
    damageFormula: "1d10+1",
    range: { close: "Melee", medium: "-", long: "-" },
    energyUsedPerAttack: 1,
    ammoUsedPerAttack: 0,
    powerSource: "powerPack",
    notes: "High-energy blade weapon."
  },
  {
    name: "Monofilament Knife",
    equipped: true,
    weight: 0.2,
    linkedSkill: "Archaic Melee Weapon",
    attackType: "melee",
    damageFormula: "1d6+1",
    range: { close: "Melee", medium: "-", long: "-" },
    energyUsedPerAttack: 0,
    ammoUsedPerAttack: 0,
    powerSource: "actor",
    notes: "Fine-edge close combat blade."
  },
  {
    name: "Shock Baton",
    equipped: true,
    weight: 1.2,
    linkedSkill: "Unarmed Combat",
    attackType: "melee",
    damageFormula: "1d8+1",
    range: { close: "Melee", medium: "-", long: "-" },
    energyUsedPerAttack: 1,
    ammoUsedPerAttack: 0,
    powerSource: "powerPack",
    notes: "Close-quarters stun baton."
  },
  {
    name: "Flashlight Laser",
    equipped: true,
    weight: 0.8,
    linkedSkill: "V. Sword, F. Laser",
    attackType: "ranged",
    damageFormula: "1d10",
    range: { close: "Short", medium: "Medium", long: "Long" },
    energyUsedPerAttack: 2,
    ammoUsedPerAttack: 0,
    powerSource: "powerPack",
    notes: "Compact laser unit."
  },
  {
    name: "Laser Pistol",
    equipped: true,
    weight: 1.4,
    linkedSkill: "Handgun, Energy",
    attackType: "ranged",
    damageFormula: "1d10+1",
    range: { close: "Short", medium: "Medium", long: "Long" },
    energyUsedPerAttack: 2,
    ammoUsedPerAttack: 0,
    powerSource: "powerPack",
    notes: "Common energy sidearm."
  },
  {
    name: "Laser Rifle",
    equipped: true,
    weight: 4.5,
    linkedSkill: "Heavy Weapon, Energy",
    attackType: "ranged",
    damageFormula: "2d6+2",
    range: { close: "Short", medium: "Long", long: "Extreme" },
    energyUsedPerAttack: 3,
    ammoUsedPerAttack: 0,
    powerSource: "powerPack",
    notes: "Standard long-arm laser weapon."
  },
  {
    name: "Stunner",
    equipped: true,
    weight: 1.0,
    linkedSkill: "Handgun, Energy",
    attackType: "ranged",
    damageFormula: "1d6",
    range: { close: "Short", medium: "Medium", long: "Long" },
    energyUsedPerAttack: 1,
    ammoUsedPerAttack: 0,
    powerSource: "powerPack",
    notes: "Low-lethality disruption sidearm."
  },
  {
    name: "Handgun (Projectile)",
    equipped: true,
    weight: 1.2,
    linkedSkill: "Handgun, Projectile",
    attackType: "ranged",
    damageFormula: "1d10",
    range: { close: "Short", medium: "Medium", long: "Long" },
    energyUsedPerAttack: 0,
    ammoUsedPerAttack: 1,
    powerSource: "actor",
    notes: "Conventional projectile sidearm."
  },
  {
    name: "Rifle (Projectile)",
    equipped: true,
    weight: 5.0,
    linkedSkill: "Heavy Weapon, Projectile",
    attackType: "ranged",
    damageFormula: "2d6",
    range: { close: "Short", medium: "Long", long: "Extreme" },
    energyUsedPerAttack: 0,
    ammoUsedPerAttack: 1,
    powerSource: "actor",
    notes: "Conventional projectile rifle."
  },
  {
    name: "Slug Thrower Carbine",
    equipped: true,
    weight: 3.8,
    linkedSkill: "Heavy Weapon, Projectile",
    attackType: "ranged",
    damageFormula: "2d6+1",
    range: { close: "Short", medium: "Long", long: "Extreme" },
    energyUsedPerAttack: 0,
    ammoUsedPerAttack: 1,
    powerSource: "actor",
    notes: "Compact projectile carbine."
  }
];

export const ARMOR_CATALOG: ArmorCatalogEntry[] = [
  { name: "Cloth Vest", equipped: true, weight: 2, value: 1, coverage: torsoCoverage, notes: "Basic torso protection." },
  { name: "Soft Combat Vest", equipped: true, weight: 4, value: 2, coverage: torsoCoverage, notes: "Flexible tactical vest." },
  { name: "Combat Harness", equipped: true, weight: 5, value: 2, coverage: { ...torsoCoverage, rArm: true, lArm: true }, notes: "Torso + upper arms." },
  { name: "Armored Coat", equipped: true, weight: 7, value: 3, coverage: { ...torsoCoverage, rArm: true, lArm: true }, notes: "Heavy coat with arm plating." },
  { name: "Leg Guards", equipped: true, weight: 4, value: 2, coverage: legCoverage, notes: "Lower-body armor." },
  { name: "Arm Bracers", equipped: true, weight: 2, value: 2, coverage: armCoverage, notes: "Forearm and upper arm guards." },
  { name: "Combat Helmet", equipped: true, weight: 1.5, value: 2, coverage: headCoverage, notes: "Cranial protection." },
  { name: "Full Combat Suit", equipped: true, weight: 12, value: 3, coverage: allCoverage, notes: "Full-body armored suit." },
  { name: "Impact Suit", equipped: true, weight: 16, value: 4, coverage: allCoverage, notes: "High-end impact and hazard suit." }
];

export const GEAR_CATALOG: GearCatalogEntry[] = [
  {
    name: "Power Pack R20",
    weight: 1,
    cost: 100,
    energyUse: 0,
    powerSupplyNotes: "Rechargeable power pack",
    isPowerPack: true,
    energy: { value: 20, max: 20 },
    notes: "Standard personal battery pack."
  },
  {
    name: "Power Pack R50",
    weight: 2,
    cost: 220,
    energyUse: 0,
    powerSupplyNotes: "Rechargeable power pack",
    isPowerPack: true,
    energy: { value: 50, max: 50 },
    notes: "Extended personal battery pack."
  },
  {
    name: "Power Pack R100",
    weight: 4,
    cost: 400,
    energyUse: 0,
    powerSupplyNotes: "Rechargeable power pack",
    isPowerPack: true,
    energy: { value: 100, max: 100 },
    notes: "High-capacity field battery."
  },
  { name: "Portable Generator", weight: 8, cost: 700, energyUse: 0, powerSupplyNotes: "Provides charging capacity", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Portable recharge generator." },
  { name: "MicroMind Unit", weight: 0.5, cost: 900, energyUse: 1, powerSupplyNotes: "Requires external power", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Portable advanced computation module." },
  { name: "Memory Bubble Reader", weight: 0.5, cost: 450, energyUse: 1, powerSupplyNotes: "Standard battery compatible", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Reads and writes memory bubbles." },
  { name: "Autodoc (Portable)", weight: 18, cost: 3500, energyUse: 6, powerSupplyNotes: "High draw medical station", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Field medical support unit." },
  { name: "Medkit", weight: 1, cost: 120, energyUse: 0, powerSupplyNotes: "None", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Manual emergency treatment supplies." },
  { name: "Bioscanner", weight: 1, cost: 300, energyUse: 1, powerSupplyNotes: "Battery or generator", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Vitals and hazard scanning tool." },
  { name: "Survey Scanner", weight: 2, cost: 500, energyUse: 2, powerSupplyNotes: "Battery or generator", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Terrain and structure analysis scanner." },
  { name: "Translator Module", weight: 0.5, cost: 650, energyUse: 1, powerSupplyNotes: "Battery compatible", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Linguistic conversion and support." },
  { name: "Holo Projector", weight: 1.5, cost: 800, energyUse: 2, powerSupplyNotes: "Battery compatible", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Short-range holographic projection." },
  { name: "Stasis Box", weight: 12, cost: 2600, energyUse: 5, powerSupplyNotes: "Continuous power required", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Suspended animation container." },
  { name: "Reactionless Flycycle", weight: 35, cost: 4200, energyUse: 4, powerSupplyNotes: "Vehicle power core", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Single-rider reactionless vehicle." },
  { name: "Field Toolkit", weight: 2, cost: 180, energyUse: 0, powerSupplyNotes: "None", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Mechanical and electronics repair kit." },
  { name: "Vac Suit", weight: 7, cost: 1400, energyUse: 1, powerSupplyNotes: "Suit battery required", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Pressure and vacuum survival suit." },
  { name: "Air Reprocessor", weight: 3, cost: 950, energyUse: 2, powerSupplyNotes: "Continuous power", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Atmosphere recycling support unit." },
  { name: "Signal Beacon", weight: 1, cost: 140, energyUse: 1, powerSupplyNotes: "Battery compatible", isPowerPack: false, energy: { value: 0, max: 0 }, notes: "Emergency and navigation beacon." }
];

export const PURSUIT_CATALOG: PursuitCatalogEntry[] = [
  {
    name: "Artist",
    rollRange: "01-07",
    wealthValue: 0,
    occupationPointsPerYear: 20,
    fixedSkills: ["Athletics", "Computers", "Fast Talk", "Fine Arts", "Hide", "Musicianship", "Observe", "Perform", "Psychology", "Scent", "Theology"],
    notes: "Creative specialist pursuit."
  },
  {
    name: "Colonist",
    rollRange: "08-27",
    wealthValue: 1,
    occupationPointsPerYear: 20,
    fixedSkills: ["Atmospheric Craft", "Bargain", "Ground Vehicle", "Farming", "Handgun, Energy", "Personal Flyer", "Listen", "Heavy Weapon, Energy", "Observe", "Planetology", "Search", "Track"],
    notes: "Settlement and frontier operations pursuit."
  },
  {
    name: "Criminal",
    rollRange: "28-29",
    wealthValue: 1,
    occupationPointsPerYear: 20,
    fixedSkills: ["Bargain", "Computers", "Fast Talk", "Hide", "Personal Flyer", "Handgun, Energy", "Handgun, Projectile", "Sneak", "Unarmed Combat"],
    notes: "Underground survival pursuit."
  },
  {
    name: "Dilettante",
    rollRange: "30",
    wealthValue: 5,
    occupationPointsPerYear: 15,
    fixedSkills: [],
    notes: "Any skills allowed; uses 15 occupation points per year."
  },
  {
    name: "Engineer",
    rollRange: "31-36",
    wealthValue: 2,
    occupationPointsPerYear: 20,
    fixedSkills: ["Astronomy", "Chemistry", "Computers", "Engineering", "Ground Vehicle", "Mathematics", "Personal Flyer", "Physics", "Planetology", "Reaction Drive", "Reactionless Drive", "Repair"],
    notes: "Technical design and maintenance pursuit."
  },
  {
    name: "Entertainer",
    rollRange: "37-38",
    wealthValue: 2,
    occupationPointsPerYear: 20,
    fixedSkills: ["Athletics", "Bargain", "Own Language", "Musicianship", "Observe", "Orate", "Perform", "Psychology", "Search", "Sneak"],
    notes: "Performance and social influence pursuit."
  },
  {
    name: "Explorer",
    rollRange: "39-52",
    wealthValue: 1,
    occupationPointsPerYear: 20,
    fixedSkills: ["Athletics", "Atmospheric Craft", "Bargain", "Biology", "Botany", "Emergency Treatment", "Engineering", "Ground Vehicle", "Handgun, Energy", "Heavy Weapon, Energy", "Hyperdrive", "Observe", "Planetology", "Reactionless Drive", "Repair", "Search", "Track", "Zoology"],
    notes: "Survey and expedition pursuit."
  },
  {
    name: "Functionary",
    rollRange: "53-56",
    wealthValue: 3,
    occupationPointsPerYear: 20,
    fixedSkills: ["Bargain", "Debate", "Fast Talk", "History", "Law", "Observe", "Orate", "Psychology", "Strategy", "Theology"],
    notes: "Administrative and governance pursuit."
  },
  {
    name: "Journalist/Writer",
    rollRange: "57-59",
    wealthValue: 1,
    occupationPointsPerYear: 20,
    fixedSkills: ["Anthropology", "Bargain", "Computers", "Debate", "History", "Fine Arts", "Own Language", "Law", "Observe", "Psychology", "Search", "Sneak", "Unarmed Combat", "Weapons System"],
    notes: "Investigation and reporting pursuit."
  },
  {
    name: "Miner",
    rollRange: "60-65",
    wealthValue: 1,
    occupationPointsPerYear: 20,
    fixedSkills: ["Atmospheric Craft", "Aquatic Vehicle", "Bargain", "Climb (Custom)", "Computers", "Emergency Treatment", "Engineering", "Handgun, Energy", "Heavy Weapon, Energy", "Observe", "Personal Flyer", "Planetology", "Reaction Drive", "Reactionless Drive", "Repair", "Search"],
    notes: "Resource extraction frontier pursuit."
  },
  {
    name: "Pilot",
    rollRange: "66-68",
    wealthValue: 3,
    occupationPointsPerYear: 20,
    fixedSkills: ["Astronomy", "Atmospheric Craft", "Computers", "Engineering", "Hyperdrive", "History", "Law", "Mathematics", "Physics", "Reaction Drive", "Reactionless Drive", "Repair", "Strategy", "Weapons System"],
    notes: "Flight and spacecraft operations pursuit."
  },
  {
    name: "Police Officer",
    rollRange: "69-76",
    wealthValue: 1,
    occupationPointsPerYear: 20,
    fixedSkills: ["Atmospheric Craft", "Bargain", "Computers", "Fast Talk", "Emergency Treatment", "Handgun, Energy", "Handgun, Projectile", "Heavy Weapon, Energy", "Heavy Weapon, Projectile", "Law", "Observe", "Personal Flyer", "Psychology", "Search", "Unarmed Combat"],
    notes: "Law enforcement and response pursuit."
  },
  {
    name: "Politician",
    rollRange: "77-78",
    wealthValue: 3,
    occupationPointsPerYear: 20,
    fixedSkills: ["Bargain", "Computers", "Debate", "Fast Talk", "History", "Orate", "Own Language", "Perform", "Psychology"],
    optionalSkillGroups: [
      {
        choose: 1,
        skills: ["Engineering", "Farming", "Second Languages", "Strategy", "Theology"]
      }
    ],
    notes: "Public office and influence pursuit."
  },
  {
    name: "Prisoner",
    rollRange: "79-80",
    wealthValue: 0,
    occupationPointsPerYear: 20,
    fixedSkills: ["Bargain", "Fast Talk", "Hide", "Observe", "Psychology", "Search", "Sneak", "Unarmed Combat"],
    notes: "Carceral survival pursuit."
  },
  {
    name: "Scholar",
    rollRange: "81-84",
    wealthValue: 1,
    occupationPointsPerYear: 20,
    fixedSkills: [],
    optionalSkillGroups: [
      {
        choose: 2,
        skills: ["Anthropology", "Astronomy", "Biology", "Botany", "Chemistry", "Computers", "Engineering", "Fine Arts", "History", "Law", "Mathematics", "Own Language", "Physics", "Planetology", "Second Languages", "Theology", "Zoology"]
      }
    ],
    notes: "Academic pursuit; pick up to two listed skills."
  },
  {
    name: "Scientific Researcher",
    rollRange: "85-94",
    wealthValue: 1,
    occupationPointsPerYear: 20,
    fixedSkills: [],
    optionalSkillGroups: [
      {
        choose: 3,
        skills: ["Anthropology", "Astronomy", "Bargain", "Biology", "Botany", "Chemistry", "Computers", "Engineering", "History", "Mathematics", "Observe", "Personal Flyer", "Physics", "Planetology", "Psychology", "Repair", "Search", "Zoology"]
      }
    ],
    notes: "Research pursuit; pick up to three listed skills."
  },
  {
    name: "Soldier",
    rollRange: "95-98",
    wealthValue: 1,
    occupationPointsPerYear: 20,
    fixedSkills: ["Athletics", "Atmospheric Craft", "Aquatic Vehicle", "Computers", "Emergency Treatment", "Fast Talk", "Ground Vehicle", "Handgun, Energy", "Handgun, Projectile", "Heavy Weapon, Energy", "Heavy Weapon, Projectile"],
    notes: "Military operations pursuit."
  },
  {
    name: "Zealot",
    rollRange: "99-00",
    wealthValue: 0,
    occupationPointsPerYear: 20,
    fixedSkills: ["Bargain", "Debate", "Fast Talk", "Fine Arts", "Handgun, Energy", "Handgun, Projectile", "Hide", "Own Language", "Law", "Strategy", "Orate", "Psychology", "Theology"],
    notes: "Ideological dedication pursuit."
  }
];

export function speciesCatalogForGeneration(): SpeciesCatalogEntry[] {
  return SPECIES_CATALOG.filter((entry) => entry.playable);
}

function itemKey(type: string, name: string): string {
  return `${type}:${normalizeSkillName(name)}`;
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

  const gameModels = (game as any)?.model?.Item;
  if (gameModels && typeof gameModels === "object" && Object.prototype.hasOwnProperty.call(gameModels, type)) {
    return true;
  }

  return false;
}

function toSkillItem(entry: (typeof RINGWORLD_BASE_SKILLS)[number]): CatalogSeed {
  return {
    key: itemKey("skill", entry.name),
    folderKey: "skills",
    img: skillIconPath(entry.name) || ICONS.skillDefault,
    data: {
      name: entry.name,
      type: "skill",
      system: {
        value: entry.base,
        category: entry.category,
        specialization: entry.specialization ?? ""
      }
    }
  };
}

function toSpeciesItem(entry: SpeciesCatalogEntry): CatalogSeed {
  const img = speciesIconPath(entry.name) || ICONS.speciesDefault;
  return {
    key: itemKey("species", entry.name),
    folderKey: "species",
    img,
    data: {
      name: entry.name,
      type: "species",
      system: {
        playable: entry.playable,
        gravity: entry.gravity,
        homeworld: entry.homeworld,
        modifiers: entry.modifiers,
        notes: entry.notes
      }
    }
  };
}

function toWeaponItem(entry: WeaponCatalogEntry): CatalogSeed {
  const folderKey = entry.attackType === "melee" ? "weaponMelee" : "weaponRanged";
  const img = weaponIconPath(entry.name) || (entry.attackType === "melee" ? ICONS.weaponMelee : ICONS.weaponRanged);
  return {
    key: itemKey("weapon", entry.name),
    folderKey,
    img,
    data: {
      name: entry.name,
      type: "weapon",
      system: {
        equipped: entry.equipped ?? true,
        stowed: false,
        weight: entry.weight ?? 0,
        linkedSkill: entry.linkedSkill,
        linkedSkillId: "",
        attackType: entry.attackType,
        damageFormula: entry.damageFormula,
        range: entry.range,
        energyUsedPerAttack: entry.energyUsedPerAttack,
        ammoUsedPerAttack: entry.ammoUsedPerAttack,
        powerSource: entry.powerSource,
        powerPackId: "",
        notes: entry.notes
      }
    }
  };
}

function toArmorItem(entry: ArmorCatalogEntry): CatalogSeed {
  const img = armorIconPath(entry.name) || ICONS.armor;
  return {
    key: itemKey("armor", entry.name),
    folderKey: "armor",
    img,
    data: {
      name: entry.name,
      type: "armor",
      system: {
        equipped: entry.equipped,
        stowed: false,
        weight: entry.weight ?? 0,
        value: entry.value,
        coverage: entry.coverage,
        perLocation: {
          rLeg: 0,
          lLeg: 0,
          abdomen: 0,
          chest: 0,
          rArm: 0,
          lArm: 0,
          head: 0
        },
        notes: entry.notes
      }
    }
  };
}

function toGearItem(entry: GearCatalogEntry): CatalogSeed {
  const img = gearIconPath(entry.name) || (entry.isPowerPack ? ICONS.powerPackDefault : ICONS.gearDefault);
  return {
    key: itemKey("gear", entry.name),
    folderKey: "gear",
    img,
    data: {
      name: entry.name,
      type: "gear",
      system: {
        equipped: entry.equipped ?? true,
        stowed: false,
        weight: entry.weight,
        cost: entry.cost,
        energyUse: entry.energyUse,
        powerSupplyNotes: entry.powerSupplyNotes,
        isPowerPack: entry.isPowerPack,
        energy: entry.energy,
        notes: entry.notes
      }
    }
  };
}

function toPursuitItem(entry: PursuitCatalogEntry): CatalogSeed {
  const img = pursuitIconPath(entry.name) || ICONS.pursuitDefault;
  return {
    key: itemKey("pursuit", entry.name),
    folderKey: "pursuits",
    img,
    data: {
      name: entry.name,
      type: "pursuit",
      system: {
        wealthValue: entry.wealthValue,
        occupationPointsPerYear: entry.occupationPointsPerYear,
        rollRange: entry.rollRange,
        fixedSkills: entry.fixedSkills,
        optionalSkillGroups: entry.optionalSkillGroups ?? [],
        notes: entry.notes
      }
    }
  };
}

function pursuitAsGearNotes(entry: PursuitCatalogEntry): string {
  const fixed = entry.fixedSkills.length ? `Fixed skills: ${entry.fixedSkills.join(", ")}` : "Fixed skills: (none)";
  const optional = (entry.optionalSkillGroups ?? []).map((group) => `Choose ${group.choose}: ${group.skills.join(", ")}`).join(" | ");
  const optionalText = optional ? ` Optional: ${optional}.` : "";
  return `${entry.notes} ${fixed}.${optionalText} Wealth ${entry.wealthValue}. Occupation points/year ${entry.occupationPointsPerYear}.`;
}

function toPursuitFallbackGearItem(entry: PursuitCatalogEntry): CatalogSeed {
  const img = pursuitIconPath(entry.name) || ICONS.pursuitDefault;
  const itemName = `Pursuit: ${entry.name}`;
  return {
    key: itemKey("gear", itemName),
    folderKey: "pursuits",
    img,
    data: {
      name: itemName,
      type: "gear",
      system: {
        equipped: false,
        stowed: true,
        weight: 0,
        cost: 0,
        energyUse: 0,
        powerSupplyNotes: "Pursuit reference",
        isPowerPack: false,
        energy: { value: 0, max: 0 },
        notes: pursuitAsGearNotes(entry)
      },
      flags: {
        ringworld: {
          pursuitData: {
            pursuitName: entry.name,
            rollRange: entry.rollRange,
            wealthValue: entry.wealthValue,
            occupationPointsPerYear: entry.occupationPointsPerYear,
            fixedSkills: entry.fixedSkills,
            optionalSkillGroups: entry.optionalSkillGroups ?? []
          }
        }
      }
    }
  };
}

async function getOrCreateItemFolder(name: string, parentId: string | null): Promise<any> {
  const existing = game.folders.find(
    (folder: any) => folder.type === "Item" && folder.name === name && (folder.folder?.id ?? null) === parentId
  );
  if (existing) return existing;

  return Folder.create({
    name,
    type: "Item",
    folder: parentId,
    sorting: "a"
  });
}

async function ensureCatalogFolders(): Promise<Record<CatalogSeed["folderKey"], string>> {
  const root = await getOrCreateItemFolder("Ringworld Catalog", null);
  const species = await getOrCreateItemFolder("Species", root.id);
  const skills = await getOrCreateItemFolder("Skills", root.id);
  const pursuits = await getOrCreateItemFolder("Pursuits", root.id);
  const gear = await getOrCreateItemFolder("Gear", root.id);
  const armor = await getOrCreateItemFolder("Armor", gear.id);
  const weapons = await getOrCreateItemFolder("Weapons", root.id);
  const weaponMelee = await getOrCreateItemFolder("Melee Weapons", weapons.id);
  const weaponRanged = await getOrCreateItemFolder("Ranged Weapons", weapons.id);

  return {
    species: species.id,
    skills: skills.id,
    pursuits: pursuits.id,
    gear: gear.id,
    armor: armor.id,
    weaponMelee: weaponMelee.id,
    weaponRanged: weaponRanged.id
  };
}

function buildAllSeeds(): CatalogSeed[] {
  const canUsePursuitType = itemTypeAvailable("pursuit");
  return [
    ...SPECIES_CATALOG.map(toSpeciesItem),
    ...RINGWORLD_BASE_SKILLS.map(toSkillItem),
    ...(canUsePursuitType ? PURSUIT_CATALOG.map(toPursuitItem) : PURSUIT_CATALOG.map(toPursuitFallbackGearItem)),
    ...WEAPON_CATALOG.map(toWeaponItem),
    ...ARMOR_CATALOG.map(toArmorItem),
    ...GEAR_CATALOG.map(toGearItem)
  ];
}

export async function seedWorldCatalog(options?: { notify?: boolean }): Promise<{ added: number; updated: number }> {
  if (!game.user?.isGM) return { added: 0, updated: 0 };

  const folderIds = await ensureCatalogFolders();
  const seeds = buildAllSeeds();

  const existing = new Map(
    game.items.map((item: any) => [itemKey(item.type, item.name), item])
  );

  const createPayload: any[] = [];
  const updatePayload: any[] = [];

  for (const seed of seeds) {
    const folderId = folderIds[seed.folderKey];
    const existingItem = existing.get(seed.key);

    if (!existingItem) {
      createPayload.push({
        ...seed.data,
        img: seed.img,
        folder: folderId,
        flags: {
          ringworld: {
            catalog: true,
            catalogKey: seed.key
          }
        }
      });
      continue;
    }

    const update: Record<string, unknown> = { _id: existingItem.id };

    if ((existingItem.folder?.id ?? null) !== folderId) {
      update.folder = folderId;
    }

    if (String(existingItem.img || "") !== seed.img) {
      update.img = seed.img;
    }

    if (existingItem.flags?.ringworld?.catalog !== true) {
      update["flags.ringworld.catalog"] = true;
    }

    if (existingItem.flags?.ringworld?.catalogKey !== seed.key) {
      update["flags.ringworld.catalogKey"] = seed.key;
    }

    const existingSystem = foundry.utils.deepClone(existingItem.system ?? {});
    const mergedSystem = foundry.utils.mergeObject(existingSystem, seed.data.system ?? {}, {
      inplace: false,
      insertKeys: true,
      insertValues: true,
      overwrite: false
    });
    const systemDiff = foundry.utils.diffObject(existingSystem, mergedSystem);
    if (Object.keys(systemDiff).length > 0) {
      update.system = mergedSystem;
    }

    if (Object.keys(update).length > 1) {
      updatePayload.push(update);
    }
  }

  if (createPayload.length) {
    await Item.createDocuments(createPayload as any[]);
  }

  if (updatePayload.length) {
    await Item.updateDocuments(updatePayload as any[]);
  }

  const addedReference = await seedGmReference();

  if (options?.notify) {
    const referenceNote = addedReference ? " GM Reference journal added." : "";
    ui.notifications?.info(`Ringworld catalog synced: +${createPayload.length} new, ${updatePayload.length} updated.${referenceNote}`);
  }

  return { added: createPayload.length, updated: updatePayload.length };
}

export function getPlayableSpeciesFromWorld(): any[] {
  return game.items.filter((item: any) => item.type === "species" && item.system.playable);
}

export function ringworldSystemSettingKey(key: string): string {
  return `${SYSTEM_ID}.${key}`;
}
