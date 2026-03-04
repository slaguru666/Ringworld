const BaseItemSheet = (foundry as any).appv1.sheets.ItemSheet;

export class RingworldSpeciesSheet extends BaseItemSheet {
  static get defaultOptions(): any {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["ringworld", "sheet", "item", "species"],
      width: 620,
      height: 560
    });
  }

  get template(): string {
    return "systems/ringworld/templates/item/species-sheet.hbs";
  }

  async getData(options?: any): Promise<any> {
    const data = await super.getData(options);
    return {
      ...data,
      system: (this.item as any).system
    };
  }
}
