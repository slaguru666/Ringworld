const BaseItemSheet = (foundry as any).appv1.sheets.ItemSheet;

export class RingworldGearSheet extends BaseItemSheet {
  static get defaultOptions(): any {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["ringworld", "sheet", "item", "gear"],
      width: 620,
      height: 520
    });
  }

  get template(): string {
    return "systems/ringworld/templates/item/gear-sheet.hbs";
  }

  async getData(options?: any): Promise<any> {
    const data = await super.getData(options);
    return {
      ...data,
      system: (this.item as any).system
    };
  }
}
