export interface BaseSkillDef {
  name: string;
  category: "Agility" | "Communication" | "Knowledge" | "Perception" | "Technical";
  base: number;
  specialization?: string;
}

export const BASE_SKILL_CATEGORIES: Array<BaseSkillDef["category"]> = [
  "Agility",
  "Communication",
  "Knowledge",
  "Perception",
  "Technical"
];

export const RINGWORLD_BASE_SKILLS: BaseSkillDef[] = [
  { name: "Archaic Melee Weapon", category: "Agility", base: 5 },
  { name: "Archaic Ranged Weapons", category: "Agility", base: 3 },
  { name: "Athletics", category: "Agility", base: 15 },
  { name: "Hide", category: "Agility", base: 10 },
  { name: "Sneak", category: "Agility", base: 5 },
  { name: "Unarmed Combat", category: "Agility", base: 0 },
  { name: "V. Sword, F. Laser", category: "Agility", base: 15 },

  { name: "Bargain", category: "Communication", base: 10 },
  { name: "Debate", category: "Communication", base: 5 },
  { name: "Fast Talk", category: "Communication", base: 10 },
  { name: "Fine Arts", category: "Communication", base: 5 },
  { name: "Musicianship", category: "Communication", base: 5 },
  { name: "Orate", category: "Communication", base: 5 },
  { name: "Own Language", category: "Communication", base: 0, specialization: "INTx5 base" },
  { name: "Perform", category: "Communication", base: 5 },
  { name: "Psychology", category: "Communication", base: 0 },

  { name: "Anthropology", category: "Knowledge", base: 0 },
  { name: "Astronomy", category: "Knowledge", base: 0 },
  { name: "Biology", category: "Knowledge", base: 0 },
  { name: "Botany", category: "Knowledge", base: 0 },
  { name: "Chemistry", category: "Knowledge", base: 0 },
  { name: "Computers", category: "Knowledge", base: 0 },
  { name: "Emergency Treatment", category: "Knowledge", base: 1 },
  { name: "Engineering", category: "Knowledge", base: 0 },
  { name: "Farming", category: "Knowledge", base: 0 },
  { name: "History", category: "Knowledge", base: 5 },
  { name: "Law", category: "Knowledge", base: 0 },
  { name: "Mathematics", category: "Knowledge", base: 0 },
  { name: "Physics", category: "Knowledge", base: 0 },
  { name: "Planetology", category: "Knowledge", base: 0 },
  { name: "Second Languages", category: "Knowledge", base: 0 },
  { name: "Strategy", category: "Knowledge", base: 0 },
  { name: "Theology", category: "Knowledge", base: 0 },
  { name: "Zoology", category: "Knowledge", base: 0 },

  { name: "Handgun, Energy", category: "Perception", base: 5 },
  { name: "Handgun, Projectile", category: "Perception", base: 3 },
  { name: "Heavy Weapon, Energy", category: "Perception", base: 5 },
  { name: "Heavy Weapon, Projectile", category: "Perception", base: 3 },
  { name: "Listen", category: "Perception", base: 5 },
  { name: "Observe", category: "Perception", base: 5 },
  { name: "Scent", category: "Perception", base: 0 },
  { name: "Search", category: "Perception", base: 5 },
  { name: "Track", category: "Perception", base: 5 },

  { name: "Aquatic Vehicle", category: "Technical", base: 0 },
  { name: "Atmospheric Craft", category: "Technical", base: 0 },
  { name: "Ground Vehicle", category: "Technical", base: 0 },
  { name: "Hyperdrive", category: "Technical", base: 0 },
  { name: "Personal Flyer", category: "Technical", base: 15 },
  { name: "Reaction Drive", category: "Technical", base: 0 },
  { name: "Reactionless Drive", category: "Technical", base: 0 },
  { name: "Repair", category: "Technical", base: 0 },
  { name: "Ringworld", category: "Technical", base: 0 },
  { name: "Weapons System", category: "Technical", base: 0 }
];

export function normalizeSkillName(name: string): string {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

export function baseSkillNameSet(): Set<string> {
  return new Set(RINGWORLD_BASE_SKILLS.map((skill) => normalizeSkillName(skill.name)));
}
