import { SYSTEM_ID } from "./constants";
import { DEFAULT_SKILL_ICON } from "./skill-icons";

interface CreateChatOptions {
  actor?: any;
  content: string;
}

async function createChatMessage(options: CreateChatOptions): Promise<void> {
  const speaker = options.actor ? ChatMessage.getSpeaker({ actor: options.actor }) : ChatMessage.getSpeaker();
  await ChatMessage.create({
    user: game.user?.id,
    speaker,
    content: options.content
  });
}

export async function postSkillRollCard(data: {
  actor: any;
  actorName: string;
  actorImg?: string;
  skillName: string;
  skillImg?: string;
  roll: number;
  target: number;
  outcomeLabel: string;
  isSuccess: boolean;
  isSpecial: boolean;
  isFumble: boolean;
}): Promise<void> {
  const payload = {
    ...data,
    actorImg: data.actorImg || data.actor?.img || "icons/svg/mystery-man.svg",
    skillImg: data.skillImg || DEFAULT_SKILL_ICON
  };
  const content = await renderTemplate(`systems/${SYSTEM_ID}/templates/chat/skill-roll-card.hbs`, payload);
  await createChatMessage({ actor: data.actor, content });
}

export async function postAttackCard(data: {
  actor: any;
  actorName: string;
  actorImg?: string;
  targetName: string;
  hasTarget?: boolean;
  weaponName: string;
  weaponImg?: string;
  skillName: string;
  skillImg?: string;
  attackRoll: number;
  attackTarget: number;
  attackOutcomeLabel: string;
  isSuccess: boolean;
  isSpecial: boolean;
  isFumble: boolean;
  hitLocationLabel: string;
  hitLocationRoll: number | null;
  rawDamage: number;
  armor: number;
  finalDamage: number;
  remainingLocationHp: number;
  remainingGeneralHp: number;
  energySourceLabel: string;
  energyCost: number;
  energyRemaining: number;
  ammoUsed?: boolean;
  ammoCost?: number;
  ammoRemaining?: number;
  dodge?: {
    attempted: boolean;
    roll: number;
    target: number;
    success: boolean;
    special: boolean;
    negated: boolean;
  } | null;
  notes: string;
}): Promise<void> {
  const payload = {
    ...data,
    actorImg: data.actorImg || data.actor?.img || "icons/svg/mystery-man.svg",
    weaponImg: data.weaponImg || "icons/svg/sword.svg",
    skillImg: data.skillImg || DEFAULT_SKILL_ICON,
    hasTarget: data.hasTarget ?? true
  };
  const content = await renderTemplate(`systems/${SYSTEM_ID}/templates/chat/attack-card.hbs`, payload);
  await createChatMessage({ actor: data.actor, content });
}
