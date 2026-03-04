const BaseItemSheet = (foundry as any).appv1.sheets.ItemSheet;

export class RingworldWeaponSheet extends BaseItemSheet {
  static get defaultOptions(): any {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["ringworld", "sheet", "item", "weapon"],
      width: 620,
      height: 620
    });
  }

  get template(): string {
    return "systems/ringworld/templates/item/weapon-sheet.hbs";
  }

  async getData(options?: any): Promise<any> {
    const data = await super.getData(options);
    const actor = this.item.actor as any;

    return {
      ...data,
      system: (this.item as any).system,
      skills: actor ? actor.items.filter((item: any) => item.type === "skill") : [],
      powerPacks: actor ? actor.items.filter((item: any) => item.type === "gear" && item.system.isPowerPack) : []
    };
  }

  activateListeners(html: JQuery): void {
    super.activateListeners(html);
    html.find(".use-weapon").on("click", async (event) => {
      event.preventDefault();
      await (this.item as any).useWeapon();
    });
  }
}
