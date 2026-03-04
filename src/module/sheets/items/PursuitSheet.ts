const BaseItemSheet = (foundry as any).appv1.sheets.ItemSheet;

function asArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((entry) => String(entry)) : [];
}

export class RingworldPursuitSheet extends BaseItemSheet {
  static get defaultOptions(): any {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["ringworld", "sheet", "item", "pursuit"],
      width: 680,
      height: 620
    });
  }

  get template(): string {
    return "systems/ringworld/templates/item/pursuit-sheet.hbs";
  }

  async getData(options?: any): Promise<any> {
    const data = await super.getData(options);
    const system = (this.item as any).system ?? {};
    const fixedSkills = asArray(system.fixedSkills);
    const optionalGroups = Array.isArray(system.optionalSkillGroups)
      ? system.optionalSkillGroups.map((group: any) => ({
        choose: Number(group?.choose ?? 1),
        skills: asArray(group?.skills)
      }))
      : [];

    return {
      ...data,
      system,
      fixedSkills,
      optionalGroups
    };
  }
}

