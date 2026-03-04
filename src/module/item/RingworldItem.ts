import { rollSkillForActor, useWeaponWorkflow } from "../mechanics";

export class RingworldItem extends Item {
  async rollSkill(): Promise<void> {
    if (this.type !== "skill") return;

    const actor = this.actor;
    if (!actor) {
      ui.notifications?.warn("Skill must be owned by an Actor to roll.");
      return;
    }

    await rollSkillForActor(actor, this.name, Number((this as any).system.value ?? 0));
  }

  async useWeapon(): Promise<void> {
    if (this.type !== "weapon") return;

    const actor = this.actor;
    if (!actor) {
      ui.notifications?.warn("Weapon must be owned by an Actor to use.");
      return;
    }

    await useWeaponWorkflow(actor, this);
  }
}
