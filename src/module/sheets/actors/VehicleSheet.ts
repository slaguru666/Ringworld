const BaseActorSheet = (foundry as any).appv1.sheets.ActorSheet;

export class RingworldVehicleSheet extends BaseActorSheet {
  static get defaultOptions(): any {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["ringworld", "sheet", "actor", "vehicle"],
      width: 680,
      height: 560
    });
  }

  get template(): string {
    return "systems/ringworld/templates/actor/vehicle-sheet.hbs";
  }

  async getData(options?: any): Promise<any> {
    const data = await super.getData(options);
    return {
      ...data,
      system: (this.actor as any).system
    };
  }
}
