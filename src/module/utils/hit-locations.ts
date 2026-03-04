import { HIT_LOCATION_TABLE, type HitLocationEntry, type HitLocationSlug } from "../constants";
import { evaluateRollWithDice } from "./dice";
import { getActorHitLocationSchema, getHitLocationSchemaById } from "../hit-location-schemas";

export interface HitLocationRollResult {
  roll: number;
  location: HitLocationEntry;
}

export function getHitLocationFromRoll(roll: number): HitLocationEntry {
  const found = HIT_LOCATION_TABLE.find((entry) => roll >= entry.min && roll <= entry.max);
  return found ?? HIT_LOCATION_TABLE[HIT_LOCATION_TABLE.length - 1];
}

function getTableForActor(actor?: any): HitLocationEntry[] {
  if (!actor) return HIT_LOCATION_TABLE;
  const schema = getActorHitLocationSchema(actor);
  return schema.entries;
}

function getHitLocationFromRollForTable(roll: number, table: HitLocationEntry[]): HitLocationEntry {
  const found = table.find((entry) => roll >= entry.min && roll <= entry.max);
  return found ?? table[table.length - 1];
}

export async function rollHitLocation(actor?: any): Promise<HitLocationRollResult> {
  const roll = await evaluateRollWithDice("1d20");
  const total = roll.total ?? 20;
  const table = getTableForActor(actor);
  return {
    roll: total,
    location: getHitLocationFromRollForTable(total, table)
  };
}

export async function chooseOrRollHitLocation(actor?: any): Promise<{
  slug: HitLocationSlug;
  label: string;
  rolled: number | null;
} | null> {
  const schema = actor ? getActorHitLocationSchema(actor) : getHitLocationSchemaById("humanoid");
  const table = schema.entries;
  const entriesBySlug = new Map(table.map((entry) => [entry.slug, entry]));
  const labelFor = (slug: HitLocationSlug, fallback: string) => entriesBySlug.get(slug)?.label ?? fallback;

  const html = `
    <form class="ringworld-hit-picker schema-${schema.id}">
      <input type="hidden" name="location" value="random" />
      <div class="rw-hit-picker-top">
        <button type="button" class="rw-hit-picker-choice active" data-location="random">
          Roll Random (1d20)
        </button>
      </div>
      <div class="rw-hit-picker-body">
        <button type="button" class="rw-hit-picker-choice rw-loc-head" data-location="head">${labelFor("head", "Head")}</button>
        <button type="button" class="rw-hit-picker-choice rw-loc-l-arm" data-location="lArm">${labelFor("lArm", "Left Arm")}</button>
        <button type="button" class="rw-hit-picker-choice rw-loc-chest" data-location="chest">${labelFor("chest", "Chest")}</button>
        <button type="button" class="rw-hit-picker-choice rw-loc-r-arm" data-location="rArm">${labelFor("rArm", "Right Arm")}</button>
        <button type="button" class="rw-hit-picker-choice rw-loc-abdomen" data-location="abdomen">${labelFor("abdomen", "Abdomen")}</button>
        <button type="button" class="rw-hit-picker-choice rw-loc-l-leg" data-location="lLeg">${labelFor("lLeg", "Left Leg")}</button>
        <button type="button" class="rw-hit-picker-choice rw-loc-r-leg" data-location="rLeg">${labelFor("rLeg", "Right Leg")}</button>
      </div>
    </form>
  `;

  const result = await new Promise<string | null>((resolve) => {
    let settled = false;
    const done = (value: string | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const dialog = new Dialog({
      title: "Choose Hit Location",
      content: html,
      buttons: {
        apply: {
          label: "Apply",
          callback: (dlgHtml: JQuery) => {
            const value = String(dlgHtml.find("input[name='location']").val() || "random");
            done(value);
          }
        },
        cancel: {
          label: "Cancel",
          callback: () => done(null)
        }
      },
      default: "apply",
      render: (dlgHtml: JQuery) => {
        const picker = dlgHtml.find(".ringworld-hit-picker");
        picker.find(".rw-hit-picker-choice").on("click", (event) => {
          event.preventDefault();
          const button = event.currentTarget as HTMLElement;
          const location = String(button.dataset.location || "random");
          picker.find(".rw-hit-picker-choice").removeClass("active");
          $(button).addClass("active");
          picker.find("input[name='location']").val(location);
        });
      },
      close: () => done(null)
    }, {
      classes: ["ringworld-hit-location-dialog"],
      width: 500,
      resizable: false
    });
    dialog.render(true);
  });

  if (!result) return null;

  if (result === "random") {
    const rolled = await rollHitLocation(actor);
    return {
      slug: rolled.location.slug,
      label: rolled.location.label,
      rolled: rolled.roll
    };
  }

  const entry = table.find((loc) => loc.slug === result);
  if (!entry) return null;

  return {
    slug: entry.slug,
    label: entry.label,
    rolled: null
  };
}
