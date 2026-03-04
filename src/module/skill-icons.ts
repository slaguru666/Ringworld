import { normalizeSkillName, RINGWORLD_BASE_SKILLS } from "./data-base-skills";

export const DEFAULT_SKILL_ICON = "systems/ringworld/assets/icons/skill.svg";

function iconSlug(name: string): string {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function skillIconPath(name: string): string {
  return `systems/ringworld/assets/icons/skill/${iconSlug(name)}.svg`;
}

export function baseSkillByName(name: string): (typeof RINGWORLD_BASE_SKILLS)[number] | undefined {
  const key = normalizeSkillName(name);
  return RINGWORLD_BASE_SKILLS.find((skill) => normalizeSkillName(skill.name) === key);
}

export function resolveSkillIcon(name: string, currentImg?: string): string {
  const img = String(currentImg || "").trim();
  if (img && img !== "icons/svg/item-bag.svg") return img;
  if (baseSkillByName(name)) return skillIconPath(name);
  return DEFAULT_SKILL_ICON;
}

