import { getActorHitLocationSchema, listHitLocationSchemas } from "../../hit-location-schemas";
import { promptCharacteristicCheck } from "../../mechanics";

const BaseActorSheet = (foundry as any).appv1.sheets.ActorSheet;

function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function itemArmorAtLocation(item: any, slug: string): number {
  if (item.type !== "armor" || !item.system.equipped || item.system.stowed) return 0;
  if (!item.system.coverage?.[slug]) return 0;
  const specific = num(item.system.perLocation?.[slug]);
  if (specific > 0) return specific;
  return num(item.system.value);
}

export class RingworldCreatureSheet extends BaseActorSheet {
  static get defaultOptions(): any {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["ringworld", "sheet", "actor", "creature"],
      width: 860,
      height: 780
    });
  }

  get template(): string {
    return "systems/ringworld/templates/actor/creature-sheet.hbs";
  }

  async getData(options?: any): Promise<any> {
    const data = await super.getData(options);
    const actor = this.actor as any;
    const schema = getActorHitLocationSchema(actor);

    return {
      ...data,
      system: actor.system,
      skills: actor.items
        .filter((item: any) => item.type === "skill")
        .sort((a: any, b: any) => a.name.localeCompare(b.name)),
      weapons: actor.items.filter((item: any) => item.type === "weapon"),
      armors: actor.items.filter((item: any) => item.type === "armor"),
      hitSchemaId: schema.id,
      hitSchemas: listHitLocationSchemas().map((entry: any) => ({ id: entry.id, label: entry.label })),
      hitLocations: schema.entries.map((entry) => {
        const loc = actor.system.hitLocations?.[entry.slug] ?? {};
        const baseArmor = num(loc.armor);
        const itemArmor = actor.items
          .filter((item: any) => item.type === "armor")
          .reduce((sum: number, item: any) => sum + itemArmorAtLocation(item, entry.slug), 0);
        return {
          slug: entry.slug,
          rollRange: `${entry.min}-${entry.max}`,
          label: entry.label,
          armor: baseArmor,
          apTotal: baseArmor + itemArmor,
          hp: loc.hp ?? { value: 1, max: 1 }
        };
      })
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
      event.preventDefault();
      const li = (event.currentTarget as HTMLElement).closest(".item");
      const item = li ? this.actor.items.get(li.dataset.itemId ?? "") : null;
      item?.sheet?.render(true);
    });

    html.find(".item-delete").on("click", async (event) => {
      event.preventDefault();
      const li = (event.currentTarget as HTMLElement).closest(".item");
      if (!li?.dataset.itemId) return;
      await this.actor.deleteEmbeddedDocuments("Item", [li.dataset.itemId]);
    });

    html.find(".item-roll-skill").on("click", async (event) => {
      event.preventDefault();
      const li = (event.currentTarget as HTMLElement).closest(".item");
      if (!li?.dataset.itemId) return;
      await (this.actor as any).rollSkillById(li.dataset.itemId);
    });

    html.find(".item-use-weapon").on("click", async (event) => {
      event.preventDefault();
      const li = (event.currentTarget as HTMLElement).closest(".item");
      if (!li?.dataset.itemId) return;
      await (this.actor as any).useWeaponById(li.dataset.itemId);
    });

    html.find(".item-reload-weapon").on("click", async (event) => {
      event.preventDefault();
      const li = (event.currentTarget as HTMLElement).closest(".item");
      if (!li?.dataset.itemId) return;
      await (this.actor as any).reloadWeaponById(li.dataset.itemId);
    });

    html.find(".roll-hit-location").on("click", async (event) => {
      event.preventDefault();
      await (this.actor as any).rollHitLocation();
    });

    html.find(".roll-characteristic").on("click", async (event) => {
      event.preventDefault();
      const button = event.currentTarget as HTMLElement;
      const key = String(button.dataset.char || "").trim().toLowerCase();
      const label = String(button.dataset.label || key.toUpperCase());
      if (!key) return;
      await promptCharacteristicCheck(this.actor, key, label);
    });

    html.find(".roll-derived").on("click", async (event) => {
      event.preventDefault();
      const key = String((event.currentTarget as HTMLElement).dataset.check || "");
      if (!key) return;
      await (this.actor as any).rollDerivedCheck(key);
    });

    html.find(".reset-conditions").on("click", async (event) => {
      event.preventDefault();
      await this.actor.update({
        "system.conditions.prone": false,
        "system.conditions.unconscious": false,
        "system.conditions.dead": false,
        "system.conditions.dying": false,
        "system.conditions.unusableLimbs.rArm": false,
        "system.conditions.unusableLimbs.lArm": false,
        "system.conditions.unusableLimbs.rLeg": false,
        "system.conditions.unusableLimbs.lLeg": false
      });
    });

    html.find(".rw-portrait-img").on("click", (event) => {
      event.preventDefault();
      const FilePickerImpl = (foundry as any).applications?.apps?.FilePicker?.implementation ?? (globalThis as any).FilePicker;
      const picker = new FilePickerImpl({
        type: "image",
        current: (this.actor as any).img,
        callback: async (path: string) => {
          await this.actor.update({ img: path });
        }
      });
      picker.render(true);
    });
  }
}
