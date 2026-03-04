import { getActorHitLocationSchema } from "../../hit-location-schemas";

const BaseActorSheet = (foundry as any).appv1.sheets.ActorSheet;

export class RingworldCreatureSheet extends BaseActorSheet {
  static get defaultOptions(): any {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["ringworld", "sheet", "actor", "creature"],
      width: 760,
      height: 700
    });
  }

  get template(): string {
    return "systems/ringworld/templates/actor/creature-sheet.hbs";
  }

  async getData(options?: any): Promise<any> {
    const data = await super.getData(options);
    const actor = this.actor as any;

    return {
      ...data,
      system: actor.system,
      skills: actor.items.filter((item: any) => item.type === "skill"),
      weapons: actor.items.filter((item: any) => item.type === "weapon"),
      hitLocations: getActorHitLocationSchema(actor).entries.map((entry) => ({
        slug: entry.slug,
        rollRange: `${entry.min}-${entry.max}`,
        label: entry.label,
        ...(actor.system.hitLocations?.[entry.slug] ?? {})
      }))
    };
  }

  activateListeners(html: JQuery): void {
    super.activateListeners(html);

    html.find(".item-create").on("click", async (event) => {
      event.preventDefault();
      const type = String((event.currentTarget as HTMLElement).dataset.type || "skill");
      await this.actor.createEmbeddedDocuments("Item", [{ name: `New ${type}`, type }]);
    });

    html.find(".item-edit").on("click", (event) => {
      const li = (event.currentTarget as HTMLElement).closest(".item");
      const item = li ? this.actor.items.get(li.dataset.itemId ?? "") : null;
      item?.sheet?.render(true);
    });

    html.find(".item-delete").on("click", async (event) => {
      const li = (event.currentTarget as HTMLElement).closest(".item");
      if (!li?.dataset.itemId) return;
      await this.actor.deleteEmbeddedDocuments("Item", [li.dataset.itemId]);
    });

    html.find(".item-roll-skill").on("click", async (event) => {
      const li = (event.currentTarget as HTMLElement).closest(".item");
      if (!li?.dataset.itemId) return;
      await (this.actor as any).rollSkillById(li.dataset.itemId);
    });

    html.find(".item-use-weapon").on("click", async (event) => {
      const li = (event.currentTarget as HTMLElement).closest(".item");
      if (!li?.dataset.itemId) return;
      await (this.actor as any).useWeaponById(li.dataset.itemId);
    });

    html.find(".roll-hit-location").on("click", async () => {
      await (this.actor as any).rollHitLocation();
    });
  }
}
