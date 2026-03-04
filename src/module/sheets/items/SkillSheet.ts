const BaseItemSheet = (foundry as any).appv1.sheets.ItemSheet;

export class RingworldSkillSheet extends BaseItemSheet {
  static get defaultOptions(): any {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["ringworld", "sheet", "item", "skill"],
      width: 520,
      height: 420
    });
  }

  get template(): string {
    return "systems/ringworld/templates/item/skill-sheet.hbs";
  }

  async getData(options?: any): Promise<any> {
    const data = await super.getData(options);
    return {
      ...data,
      system: (this.item as any).system
    };
  }

  activateListeners(html: JQuery): void {
    super.activateListeners(html);
    html.find(".roll-skill").on("click", async (event) => {
      event.preventDefault();
      await (this.item as any).rollSkill();
    });
  }
}
