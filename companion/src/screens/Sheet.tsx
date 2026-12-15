import { useState } from "preact/hooks";
import { go } from "../app";
import { Meter, Modal, Monogram, Stepper, Tabs, ask } from "../ui/components";
import { formulaRoll, percentileCheck } from "../ui/roll";
import { Stat, resizePortrait } from "./Creator";
import {
  ARMOR_CATALOG,
  BASE_SKILL_CATEGORIES,
  CHAR_KEYS,
  CHAR_LABELS,
  GEAR_CATALOG,
  WEAPON_CATALOG,
  actionRanking,
  armorAt,
  damageMod,
  derivedRolls,
  encumbrance,
  generalHpMax,
  listHitLocationSchemas,
  locationMaxes,
  rollFormula,
  rollHitLocation,
  schemaFor,
  uid,
  withDamageMod,
  getHitLocationSchemaById,
  randomInt,
  type CharKey,
  type Explorer,
  type HitLocationSlug,
  type Weapon
} from "../rules";
import { armorFromCatalog, copyJson, deleteExplorer, download, gearFromCatalog, log, updateExplorer, useStore, weaponFromCatalog } from "../store";
import { showPopup } from "../ui/roll";

type Tab = "status" | "skills" | "gear" | "notes";

export function Sheet({ id }: { id: string }) {
  const e = useStore((s) => s.explorers.find((x) => x.id === id));
  const [tab, setTab] = useState<Tab>("status");
  if (!e) {
    return (
      <div class="empty">
        <p>That explorer isn't in this browser.</p>
        <a href="#crew">Back to crew</a>
      </div>
    );
  }
  const up = (fn: (x: Explorer) => Explorer | void) =>
    updateExplorer(e.id, (x) => {
      const r = fn(x);
      return r ?? x;
    });

  const max = generalHpMax(e.characteristics);
  return (
    <section class="sheet">
      <header class="sheet-head">
        <Monogram name={e.name} portrait={e.portrait} size={64} />
        <div class="grow">
          <h1>{e.name}</h1>
          <div class="muted">
            {e.species} · {e.gravity} gravity · age {e.characteristics.age} · {e.pursuits.map((p) => `${p.name} (${p.years}y)`).join(", ") || "no pursuit"}
          </div>
          <div class="hp-big">
            <span class="label">HP</span>
            <Stepper value={e.hp} min={-max} max={max} label="hit points" onChange={(v) => up((x) => void (x.hp = v))} />
            <span class="mono muted">/ {max}</span>
            <Meter value={e.hp} max={max} />
          </div>
        </div>
      </header>
      {!e.alive && <div class="banner bad">Deceased. Restore from the Notes tab.</div>}

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: "status", label: "Status" },
          { value: "skills", label: "Skills" },
          { value: "gear", label: "Gear" },
          { value: "notes", label: "Notes" }
        ]}
      />

      {tab === "status" && <StatusTab e={e} up={up} />}
      {tab === "skills" && <SkillsTab e={e} up={up} />}
      {tab === "gear" && <GearTab e={e} up={up} />}
      {tab === "notes" && <NotesTab e={e} up={up} />}
    </section>
  );
}

type Up = (fn: (x: Explorer) => Explorer | void) => void;

// ------------------------------------------------------------------ status

const WOUND_RULES: Record<HitLocationSlug, string> = {
  head: "unconscious & prone",
  chest: "unconscious & prone",
  abdomen: "prone, both legs unusable",
  rArm: "arm unusable",
  lArm: "arm unusable",
  rLeg: "leg unusable, falls prone",
  lLeg: "leg unusable, falls prone"
};

export function woundNotes(e: Explorer): string[] {
  const out: string[] = [];
  const maxes = locationMaxes(e);
  for (const entry of schemaFor(e.species).entries) {
    const v = e.locations[entry.slug] ?? maxes[entry.slug];
    if (v <= -maxes[entry.slug] && (entry.slug === "head")) out.push(`${entry.label} at −${maxes[entry.slug]}: death`);
    else if (v <= -maxes[entry.slug] && (entry.slug === "chest" || entry.slug === "abdomen")) out.push(`${entry.label} at −${maxes[entry.slug]}: dying`);
    else if (v <= 0) out.push(`${entry.label} at ${v}: ${WOUND_RULES[entry.slug]}`);
  }
  if (e.hp <= 0) out.push("General HP at 0 or less: dying");
  return out;
}

const CONDITIONS = ["Prone", "Unconscious", "Dying", "Stunned", "Bleeding", "Exhausted", "Hungry", "Sunburnt"];

function StatusTab({ e, up }: { e: Explorer; up: Up }) {
  const c = e.characteristics;
  const dr = derivedRolls(c);
  const enc = encumbrance(e);
  const [charRoll, setCharRoll] = useState<CharKey | null>(null);
  const [hurt, setHurt] = useState(false);
  const wounds = woundNotes(e);

  return (
    <div class="tab-body">
      <h2 class="section-title">Characteristics</h2>
      <div class="char-grid">
        {CHAR_KEYS.map((k) => (
          <button type="button" class="char" onClick={() => setCharRoll(k)} title={`Roll ${CHAR_LABELS[k]}`}>
            <span class="k">{k.toUpperCase()}</span>
            <span class="v">{c[k]}</span>
            <span class="x">×5 {Math.min(99, c[k] * 5)}%</span>
          </button>
        ))}
      </div>

      <h2 class="section-title">Derived</h2>
      <div class="derived-grid">
        <Stat label="Health" value={`${dr.health}%`} hint="tap to roll" onClick={() => percentileCheck(e.name, "Health roll", dr.health)} />
        <Stat label="Reasoning" value={`${dr.reasoning}%`} hint="tap to roll" onClick={() => percentileCheck(e.name, "Reasoning roll", dr.reasoning)} />
        <Stat label="Luck" value={`${dr.luck}%`} hint="tap to roll" onClick={() => percentileCheck(e.name, "Luck roll", dr.luck)} />
        <Stat label="Dodge" value={`${dr.dodge}%`} hint="tap to roll" onClick={() => percentileCheck(e.name, "Dodge", dr.dodge)} />
        <Stat label="Damage Mod" value={damageMod(c.str, c.mas)} hint="STR + MAS" />
        <Stat label="Action Rank" value={actionRanking(c.dex) + enc.arPenalty} hint={enc.arPenalty ? `DEX ${actionRanking(c.dex)} + enc ${enc.arPenalty}` : "lower acts sooner"} />
        <Stat label="Move / Run" value={`${enc.move} / ${enc.run}`} hint={enc.over ? "over-encumbered" : "m per impulse"} />
      </div>

      <div class="section-head">
        <h2 class="section-title">Hit Locations</h2>
        <div class="row-actions">
          <button type="button" onClick={() => {
            const r = rollHitLocation(e.species);
            log({ who: e.name, title: "Hit location", detail: `d20 = ${r.roll} → ${r.entry.label}`, outcome: "info", value: r.roll });
            showPopup({ who: e.name, title: "Hit location (d20)", big: String(r.roll), sub: r.entry.label, outcome: "info" });
          }}>
            ⚄ d20 location
          </button>
          <button type="button" class="danger" onClick={() => setHurt(true)}>
            Take damage
          </button>
          <button type="button" class="ghost" onClick={() => up((x) => {
            x.hp = generalHpMax(x.characteristics);
            x.locations = locationMaxes(x);
            x.conditions = [];
          })}>
            Full heal
          </button>
        </div>
      </div>
      <BodyMap e={e} up={up} />
      {wounds.length > 0 && (
        <ul class="wounds">
          {wounds.map((w) => (
            <li>{w}</li>
          ))}
        </ul>
      )}

      <h2 class="section-title">Conditions</h2>
      <div class="chip-toggle">
        {CONDITIONS.map((cond) => {
          const on = e.conditions.includes(cond);
          return (
            <button type="button" class={on ? "on" : ""} onClick={() => up((x) => void (x.conditions = on ? x.conditions.filter((y) => y !== cond) : [...x.conditions, cond]))}>
              {cond}
            </button>
          );
        })}
      </div>

      {charRoll && <CharRollModal e={e} k={charRoll} onClose={() => setCharRoll(null)} />}
      {hurt && <DamageModal e={e} up={up} onClose={() => setHurt(false)} />}
    </div>
  );
}

function BodyMap({ e, up }: { e: Explorer; up: Up }) {
  const schema = schemaFor(e.species);
  const maxes = locationMaxes(e);
  const bySlug = Object.fromEntries(schema.entries.map((x) => [x.slug, x]));
  const cell = (slug: HitLocationSlug) => {
    const entry = bySlug[slug];
    if (!entry) return <div />;
    const v = e.locations[slug] ?? maxes[slug];
    const ap = armorAt(e, slug);
    return (
      <div class={`loc loc-${slug}${v <= 0 ? " down" : v < maxes[slug] ? " hurt" : ""}`}>
        <div class="loc-name">
          {entry.label} <span class="muted tiny mono">{entry.min === entry.max ? entry.min : `${entry.min}–${entry.max}`}</span>
        </div>
        <Stepper small value={v} min={-maxes[slug] * 2} max={maxes[slug]} label={entry.label} onChange={(nv) => up((x) => void (x.locations = { ...x.locations, [slug]: nv }))} />
        <div class="loc-meta">
          <span class="mono">/{maxes[slug]}</span>
          <span class="ap" title="Armor points">AP {ap}</span>
        </div>
      </div>
    );
  };
  return (
    <div class="bodymap">
      <div class="r1">{cell("head")}</div>
      <div class="r2">
        {cell("rArm")}
        {cell("chest")}
        {cell("lArm")}
      </div>
      <div class="r3">{cell("abdomen")}</div>
      <div class="r4">
        {cell("rLeg")}
        {cell("lLeg")}
      </div>
      <div class="muted tiny center">{schema.label} body plan</div>
    </div>
  );
}

function CharRollModal({ e, k, onClose }: { e: Explorer; k: CharKey; onClose: () => void }) {
  const v = e.characteristics[k];
  return (
    <Modal title={`${CHAR_LABELS[k]} roll`} onClose={onClose}>
      <p class="muted">Pick the multiplier the GM calls for (×5 is the usual easy check).</p>
      <div class="mult-grid">
        {[5, 4, 3, 2, 1].map((m) => (
          <button type="button" class={m === 5 ? "primary" : ""} onClick={() => {
            percentileCheck(e.name, `${k.toUpperCase()} ×${m}`, Math.min(99, v * m));
            onClose();
          }}>
            ×{m}
            <small>{Math.min(99, v * m)}%</small>
          </button>
        ))}
      </div>
    </Modal>
  );
}

function DamageModal({ e, up, onClose }: { e: Explorer; up: Up; onClose: () => void }) {
  const schema = schemaFor(e.species);
  const [slug, setSlug] = useState<HitLocationSlug>("chest");
  const [amount, setAmount] = useState(0);
  const [useArmor, setUseArmor] = useState(true);
  const ap = useArmor ? armorAt(e, slug) : 0;
  const final = Math.max(0, amount - ap);
  return (
    <Modal title="Take damage" onClose={onClose}>
      <div class="form">
        <label>
          Location
          <span class="inline">
            <select value={slug} onChange={(ev) => setSlug((ev.target as HTMLSelectElement).value as HitLocationSlug)}>
              {schema.entries.map((x) => (
                <option value={x.slug}>
                  {x.label} ({x.min === x.max ? x.min : `${x.min}–${x.max}`})
                </option>
              ))}
            </select>
            <button type="button" onClick={() => setSlug(rollHitLocation(e.species).entry.slug)}>
              ⚄ d20
            </button>
          </span>
        </label>
        <label>
          Damage rolled
          <Stepper value={amount} min={0} max={200} label="damage" onChange={setAmount} />
        </label>
        <label class="check">
          <input type="checkbox" checked={useArmor} onChange={(ev) => setUseArmor((ev.target as HTMLInputElement).checked)} /> Subtract worn armor at this location (AP {armorAt(e, slug)})
        </label>
        <p>
          Final damage <b class="big-num">{final}</b> to {schema.entries.find((x) => x.slug === slug)?.label} <i>and</i> general HP.
        </p>
        <button type="button" class="danger" onClick={() => {
          const maxes = locationMaxes(e);
          up((x) => {
            const cur = x.locations[slug] ?? maxes[slug];
            const limbFloor = ["rArm", "lArm", "rLeg", "lLeg"].includes(slug) ? -maxes[slug] : -maxes[slug] * 2;
            x.locations = { ...x.locations, [slug]: Math.max(limbFloor, cur - final) };
            x.hp = x.hp - final;
          });
          log({ who: e.name, title: "Took damage", detail: `${amount} − AP ${ap} = ${final} to ${slug}`, outcome: "damage", value: final });
          onClose();
        }}>
          Apply {final} damage
        </button>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ skills

function SkillsTab({ e, up }: { e: Explorer; up: Up }) {
  const [edit, setEdit] = useState(false);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const checks = e.skills.filter((s) => s.check);

  const improve = () => {
    const lines: string[] = [];
    up((x) => {
      x.skills = x.skills.map((s) => {
        if (!s.check) return s;
        const roll = randomInt(100);
        if (roll > s.value) {
          const gain = randomInt(6);
          lines.push(`${s.name}: ${roll} > ${s.value} → +${gain} (${Math.min(99, s.value + gain)}%)`);
          return { ...s, check: false, base: s.base + gain, value: Math.min(99, s.value + gain) };
        }
        lines.push(`${s.name}: ${roll} ≤ ${s.value} → no gain`);
        return { ...s, check: false };
      });
    });
    lines.forEach((l) => log({ who: e.name, title: "Experience", detail: l, outcome: "info" }));
    showPopup({ who: e.name, title: "Experience rolls", big: `${lines.filter((l) => l.includes("+")).length}/${lines.length}`, sub: "skills improved", outcome: "success", lines });
  };

  return (
    <div class="tab-body">
      <div class="section-head">
        <input class="search" placeholder="Filter skills…" value={q} onInput={(ev) => setQ((ev.target as HTMLInputElement).value)} />
        <div class="row-actions">
          {checks.length > 0 && (
            <button type="button" class="primary" onClick={improve} title="BRP experience: roll d100 for each ticked skill; over the skill gains 1d6">
              Improve {checks.length} ticked
            </button>
          )}
          <button type="button" onClick={() => setAdding(true)}>
            + Skill
          </button>
          <button type="button" class={edit ? "on" : "ghost"} onClick={() => setEdit(!edit)}>
            {edit ? "Done" : "Edit values"}
          </button>
        </div>
      </div>
      <p class="muted small">Tap a skill to roll. Tick the box after a success in play to mark it for an experience roll.</p>
      {BASE_SKILL_CATEGORIES.concat(["Other"] as any).map((cat) => {
        const rows = e.skills
          .filter((s) => ((cat as string) === "Other" ? !BASE_SKILL_CATEGORIES.includes(s.category as any) : s.category === cat))
          .filter((s) => !q || s.name.toLowerCase().includes(q.toLowerCase()));
        if (!rows.length) return null;
        return (
          <div class="skill-block">
            <h3>{cat}</h3>
            <div class="skill-list">
              {rows.map((s) => (
                <div class={`skill-row${s.value > 0 ? "" : " zero"}`}>
                  <input type="checkbox" title="Experience check" checked={s.check} onChange={() => up((x) => void (x.skills = x.skills.map((y) => (y.id === s.id ? { ...y, check: !y.check } : y))))} />
                  <button type="button" class="skill-roll" onClick={() => percentileCheck(e.name, s.name, s.value)}>
                    <span>{s.name}</span>
                    {edit ? null : <b class="mono">{s.value}%</b>}
                  </button>
                  {edit && (
                    <Stepper small value={s.value} min={0} max={99} label={s.name} onChange={(v) => up((x) => void (x.skills = x.skills.map((y) => (y.id === s.id ? { ...y, value: v, base: v - (y.alloc.education + y.alloc.pursuits + y.alloc.special) } : y))))} />
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
      {adding && (
        <AddSkillModal onClose={() => setAdding(false)} onAdd={(name, category, value) => up((x) => void x.skills.push({ id: uid(), name, category, value, base: value, alloc: { education: 0, pursuits: 0, special: 0 }, check: false }))} />
      )}
    </div>
  );
}

function AddSkillModal(props: { onClose: () => void; onAdd: (name: string, category: string, value: number) => void }) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Knowledge");
  const [value, setValue] = useState(0);
  return (
    <Modal title="Add a skill or specialty" onClose={props.onClose}>
      <div class="form">
        <label>
          Name
          <input value={name} placeholder="e.g. Second Language (Interworld)" onInput={(ev) => setName((ev.target as HTMLInputElement).value)} />
        </label>
        <label>
          Category
          <select value={category} onChange={(ev) => setCategory((ev.target as HTMLSelectElement).value)}>
            {BASE_SKILL_CATEGORIES.map((c) => (
              <option>{c}</option>
            ))}
            <option>Other</option>
          </select>
        </label>
        <label>
          Value <Stepper value={value} min={0} max={99} label="value" onChange={setValue} />
        </label>
        <button type="button" class="primary" disabled={!name.trim()} onClick={() => {
          props.onAdd(name.trim(), category, value);
          props.onClose();
        }}>
          Add
        </button>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ gear

function GearTab({ e, up }: { e: Explorer; up: Up }) {
  const enc = encumbrance(e);
  const [attack, setAttack] = useState<Weapon | null>(null);
  const [shop, setShop] = useState(false);
  const packs = e.gear.filter((g) => g.isPowerPack);

  return (
    <div class="tab-body">
      <div class={`enc-bar${enc.over ? " over" : ""}`}>
        <span>
          Load <b>{enc.raw} kg</b>
          {e.gravity !== "normal" && <> × {e.gravity} gravity = <b>{enc.effective} kg</b></>}
        </span>
        <span>
          Limit (STR) <b>{enc.limit} kg</b>
        </span>
        {enc.over > 0 ? <span class="bad">Over by {enc.over} kg → Move 2, AR +{enc.arPenalty}</span> : <span class="good">Unencumbered</span>}
      </div>

      <div class="section-head">
        <h2 class="section-title">Weapons</h2>
        <div class="row-actions">
          <button type="button" onClick={() => setShop(true)}>
            + Add from catalog
          </button>
          <span class="muted small">Credits</span>
          <Stepper small value={e.credits} min={0} max={100000000} label="credits" onChange={(v) => up((x) => void (x.credits = v))} />
        </div>
      </div>
      {e.weapons.length === 0 && <p class="muted">No weapons.</p>}
      {e.weapons.map((w) => {
        const skill = e.skills.find((s) => s.name.toLowerCase() === w.linkedSkill.toLowerCase());
        const pack = packs.find((p) => p.id === w.powerPackId);
        return (
          <div class="item-row weapon">
            <div class="grow">
              <div class="item-title">
                {w.name} <span class="muted small">{w.attackType}</span>
              </div>
              <div class="muted small">
                {w.linkedSkill} {skill ? `${skill.value}%` : "(no skill)"} · dmg {w.damageFormula} · {w.range.close}/{w.range.medium}/{w.range.long}
              </div>
              {w.energyUsedPerAttack > 0 && (
                <div class="small inline">
                  ⚡ {w.energyUsedPerAttack}/shot from
                  <select value={w.powerPackId} onChange={(ev) => up((x) => void (x.weapons = x.weapons.map((y) => (y.id === w.id ? { ...y, powerPackId: (ev.target as HTMLSelectElement).value } : y))))}>
                    <option value="">— no pack —</option>
                    {packs.map((p) => (
                      <option value={p.id}>
                        {p.name} ({p.energy.value}/{p.energy.max})
                      </option>
                    ))}
                  </select>
                  {pack && <Meter value={pack.energy.value} max={pack.energy.max} tone="energy" />}
                </div>
              )}
              {w.ammoUsedPerAttack > 0 && (
                <div class="small inline">
                  Ammo
                  <Stepper small value={w.ammo.value} min={0} max={w.ammo.max} label="ammo" onChange={(v) => up((x) => void (x.weapons = x.weapons.map((y) => (y.id === w.id ? { ...y, ammo: { ...y.ammo, value: v } } : y))))} />
                  / {w.ammo.max}
                  <button type="button" class="ghost" onClick={() => up((x) => void (x.weapons = x.weapons.map((y) => (y.id === w.id ? { ...y, ammo: { ...y.ammo, value: y.ammo.max } } : y))))}>
                    Reload
                  </button>
                </div>
              )}
            </div>
            <div class="item-actions">
              <button type="button" class="primary" onClick={() => setAttack(w)}>
                Attack
              </button>
              <button type="button" class="ghost" onClick={() => formulaRoll(e.name, `${w.name} damage`, w.damageFormula, { outcome: "damage" })}>
                Dmg
              </button>
              <button type="button" class="ghost" title="Remove" onClick={() => ask(`Remove ${w.name}?`).then((ok) => ok && up((x) => void (x.weapons = x.weapons.filter((y) => y.id !== w.id))))}>
                ✕
              </button>
            </div>
          </div>
        );
      })}

      <h2 class="section-title">Armor</h2>
      {e.armor.length === 0 && <p class="muted">No armor.</p>}
      {e.armor.map((a) => (
        <div class="item-row">
          <label class="check">
            <input type="checkbox" checked={a.worn} onChange={() => up((x) => void (x.armor = x.armor.map((y) => (y.id === a.id ? { ...y, worn: !y.worn } : y))))} /> worn
          </label>
          <div class="grow">
            <div class="item-title">
              {a.name} <span class="ap">AP {a.value}</span>
            </div>
            <div class="muted small">
              {Object.entries(a.coverage)
                .filter(([, v]) => v)
                .map(([k]) => schemaFor(e.species).entries.find((x) => x.slug === k)?.label ?? k)
                .join(", ")}{" "}
              · {a.weight} kg
            </div>
          </div>
          <button type="button" class="ghost" onClick={() => ask(`Remove ${a.name}?`).then((ok) => ok && up((x) => void (x.armor = x.armor.filter((y) => y.id !== a.id))))}>
            ✕
          </button>
        </div>
      ))}

      <h2 class="section-title">Equipment & Power</h2>
      {e.gear.length === 0 && <p class="muted">No gear.</p>}
      {e.gear.map((g) => (
        <div class="item-row">
          <label class="check">
            <input type="checkbox" checked={g.carried} onChange={() => up((x) => void (x.gear = x.gear.map((y) => (y.id === g.id ? { ...y, carried: !y.carried } : y))))} /> carried
          </label>
          <div class="grow">
            <div class="item-title">{g.name}</div>
            <div class="muted small">
              {g.notes} · {g.weight} kg{g.energy && !g.isPowerPack && (GEAR_CATALOG.find((c) => c.name === g.name)?.energyUse ?? 0) > 0 ? ` · draws ${GEAR_CATALOG.find((c) => c.name === g.name)?.energyUse}/use` : ""}
            </div>
            {g.isPowerPack && (
              <div class="small inline">
                ⚡
                <Stepper small value={g.energy.value} min={0} max={g.energy.max} label="charge" onChange={(v) => up((x) => void (x.gear = x.gear.map((y) => (y.id === g.id ? { ...y, energy: { ...y.energy, value: v } } : y))))} />
                / {g.energy.max}
                <Meter value={g.energy.value} max={g.energy.max} tone="energy" />
                <button type="button" class="ghost" onClick={() => up((x) => void (x.gear = x.gear.map((y) => (y.id === g.id ? { ...y, energy: { ...y.energy, value: y.energy.max } } : y))))}>
                  Recharge
                </button>
              </div>
            )}
          </div>
          <Stepper small value={g.qty} min={1} max={999} label="quantity" onChange={(v) => up((x) => void (x.gear = x.gear.map((y) => (y.id === g.id ? { ...y, qty: v } : y))))} />
          <button type="button" class="ghost" onClick={() => ask(`Remove ${g.name}?`).then((ok) => ok && up((x) => void (x.gear = x.gear.filter((y) => y.id !== g.id))))}>
            ✕
          </button>
        </div>
      ))}

      {attack && <AttackModal e={e} w={attack} up={up} onClose={() => setAttack(null)} />}
      {shop && <ShopModal e={e} up={up} onClose={() => setShop(false)} />}
    </div>
  );
}

function ShopModal({ e, up, onClose }: { e: Explorer; up: Up; onClose: () => void }) {
  const [custom, setCustom] = useState("");
  return (
    <Modal title="Add equipment" onClose={onClose} wide>
      <div class="catalog-cols">
        <div class="catalog-pick">
          <h3>Weapons</h3>
          {WEAPON_CATALOG.map((w) => (
            <button type="button" class="pick-btn" onClick={() => {
              const item = weaponFromCatalog(w.name)!;
              const pack = e.gear.find((g) => g.isPowerPack);
              if (item.energyUsedPerAttack > 0 && pack) item.powerPackId = pack.id;
              up((x) => void x.weapons.push(item));
            }}>
              + {w.name} <span class="muted tiny">{w.damageFormula}</span>
            </button>
          ))}
        </div>
        <div class="catalog-pick">
          <h3>Armor</h3>
          {ARMOR_CATALOG.map((a) => (
            <button type="button" class="pick-btn" onClick={() => up((x) => void x.armor.push(armorFromCatalog(a.name)!))}>
              + {a.name} <span class="muted tiny">AP {a.value}</span>
            </button>
          ))}
        </div>
        <div class="catalog-pick">
          <h3>Gear</h3>
          {GEAR_CATALOG.map((g) => (
            <button type="button" class="pick-btn" onClick={() => up((x) => {
              const ex = x.gear.find((y) => y.name === g.name && !y.isPowerPack);
              if (ex) ex.qty += 1;
              else x.gear.push(gearFromCatalog(g.name)!);
            })}>
              + {g.name} <span class="muted tiny">{g.cost} cr</span>
            </button>
          ))}
          <div class="inline">
            <input placeholder="Custom item" value={custom} onInput={(ev) => setCustom((ev.target as HTMLInputElement).value)} />
            <button type="button" disabled={!custom.trim()} onClick={() => {
              up((x) => void x.gear.push({ id: uid(), name: custom.trim(), qty: 1, weight: 0, cost: 0, isPowerPack: false, energy: { value: 0, max: 0 }, carried: true, notes: "" }));
              setCustom("");
            }}>
              Add
            </button>
          </div>
        </div>
      </div>
      <p class="muted small">Items are added straight to the sheet; adjust credits on the Gear tab if your table pays for them.</p>
    </Modal>
  );
}

type Aim = "unaimed" | "partial" | "full";
const AIM_MULT: Record<Aim, number> = { unaimed: 0.25, partial: 0.5, full: 1 };

function AttackModal({ e, w, up, onClose }: { e: Explorer; w: Weapon; up: Up; onClose: () => void }) {
  const skill = e.skills.find((s) => s.name.toLowerCase() === w.linkedSkill.toLowerCase());
  const base = skill?.value ?? 0;
  const ranged = w.attackType === "ranged";
  const [aim, setAim] = useState<Aim>("full");
  const [mods, setMods] = useState({ cover: 0, movement: 0, range: 0, situational: 0 });
  const [useDm, setUseDm] = useState(!ranged);
  const [targetSchema, setTargetSchema] = useState("humanoid");
  const flat = mods.cover + mods.movement + mods.range + mods.situational;
  const target = Math.max(0, Math.min(99, Math.floor((base + flat) * (ranged ? AIM_MULT[aim] : 1))));
  const pack = e.gear.find((g) => g.id === w.powerPackId);
  const dm = damageMod(e.characteristics.str, e.characteristics.mas);

  let blocked = "";
  if (w.energyUsedPerAttack > 0 && (!pack || pack.energy.value < w.energyUsedPerAttack)) blocked = pack ? `${pack.name} is drained.` : "Link a power pack first.";
  if (w.ammoUsedPerAttack > 0 && w.ammo.value < w.ammoUsedPerAttack) blocked = "Out of ammo — reload.";

  const fire = () => {
    up((x) => {
      if (w.energyUsedPerAttack > 0) x.gear = x.gear.map((g) => (g.id === w.powerPackId ? { ...g, energy: { ...g.energy, value: g.energy.value - w.energyUsedPerAttack } } : g));
      if (w.ammoUsedPerAttack > 0) x.weapons = x.weapons.map((y) => (y.id === w.id ? { ...y, ammo: { ...y.ammo, value: y.ammo.value - w.ammoUsedPerAttack } } : y));
    });
    const lines: string[] = [];
    // Logged through the shared percentile check; the popup below carries the full attack result.
    const r = percentileCheck(e.name, `${w.name} attack`, target, { quiet: true });
    if (r.isSuccess) {
      const formula = useDm ? withDamageMod(w.damageFormula, dm) : w.damageFormula;
      const first = rollFormula(formula)!;
      let total = first.total;
      lines.push(`Damage ${first.formula}: ${first.detail} = ${first.total}`);
      if (r.isSpecial) {
        const second = rollFormula(w.damageFormula)!;
        total += second.total;
        lines.push(`Special — weapon dice again: ${second.detail} = ${second.total}`);
      }
      total = Math.max(0, total);
      const schema = getHitLocationSchemaById(targetSchema);
      const lr = randomInt(20);
      const loc = schema.entries.find((x) => lr >= x.min && lr <= x.max) ?? schema.entries[0];
      lines.push(`Location d20 ${lr}: ${loc.label}`);
      lines.push(`Total ${total} before the target's armor. Target may Dodge${r.isSpecial ? " (needs a special to evade)" : ""}.`);
      log({ who: e.name, title: `${w.name} damage`, detail: `${total} to ${loc.label}`, outcome: "damage", value: total });
    } else if (r.isFumble) {
      lines.push("Fumble! GM adjudicates: dropped/damaged weapon, hit an ally, drained power pack…");
    }
    if (w.energyUsedPerAttack > 0) lines.push(`Power: −${w.energyUsedPerAttack} charge`);
    if (w.ammoUsedPerAttack > 0) lines.push(`Ammo: −${w.ammoUsedPerAttack}`);
    showPopup({
      who: e.name,
      title: `${w.name}${ranged ? ` · ${aim} aim` : ""}`,
      big: r.roll === 100 ? "00" : String(r.roll).padStart(2, "0"),
      sub: `${r.outcome === "special" ? "Special Success" : r.outcome === "success" ? "Hit" : r.outcome === "fumble" ? "Fumble" : "Miss"} · target ${target}%`,
      outcome: r.outcome,
      lines
    });
    onClose();
  };

  const modField = (key: keyof typeof mods, label: string) => (
    <label>
      {label}
      <Stepper small value={mods[key]} min={-99} max={99} label={label} onChange={(v) => setMods({ ...mods, [key]: v })} />
    </label>
  );

  return (
    <Modal title={`Attack: ${w.name}`} onClose={onClose}>
      <div class="form">
        <p class="muted">
          {w.linkedSkill}: <b>{base}%</b>
          {!skill && " (skill not found on sheet)"}
        </p>
        {ranged && (
          <div class="seg">
            {(["unaimed", "partial", "full"] as Aim[]).map((a) => (
              <button type="button" class={aim === a ? "on" : ""} onClick={() => setAim(a)}>
                {a === "unaimed" ? "Unaimed ¼" : a === "partial" ? "Partial ½" : "Full aim"}
              </button>
            ))}
          </div>
        )}
        <div class="mod-grid">
          {modField("cover", "Cover")}
          {modField("movement", "Movement")}
          {modField("range", "Range")}
          {modField("situational", "Situational")}
        </div>
        <label class="check">
          <input type="checkbox" checked={useDm} onChange={(ev) => setUseDm((ev.target as HTMLInputElement).checked)} /> Add damage modifier ({dm})
        </label>
        <label>
          Target body plan
          <select value={targetSchema} onChange={(ev) => setTargetSchema((ev.target as HTMLSelectElement).value)}>
            {listHitLocationSchemas().map((s) => (
              <option value={s.id}>{s.label}</option>
            ))}
          </select>
        </label>
        <div class="target-line">
          Roll under <b class="big-num">{target}%</b>
          <span class="muted small">special ≤ {Math.max(1, Math.floor(target / 5))}</span>
        </div>
        {blocked && <div class="banner bad">{blocked}</div>}
        <button type="button" class="primary big" disabled={Boolean(blocked)} onClick={fire}>
          ⚄ Roll attack
        </button>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ notes

function NotesTab({ e, up }: { e: Explorer; up: Up }) {
  return (
    <div class="tab-body form">
      <label class="portrait-pick small">
        {e.portrait ? <img src={e.portrait} alt="Portrait" /> : <span>Add portrait</span>}
        <input type="file" accept="image/*" hidden onChange={async (ev) => {
          const f = (ev.target as HTMLInputElement).files?.[0];
          if (f) {
            const p = await resizePortrait(f);
            up((x) => void (x.portrait = p));
          }
        }} />
      </label>
      <label>
        Name
        <input value={e.name} onChange={(ev) => up((x) => void (x.name = (ev.target as HTMLInputElement).value))} />
      </label>
      <label>
        Player
        <input value={e.player} onChange={(ev) => up((x) => void (x.player = (ev.target as HTMLInputElement).value))} />
      </label>
      <label>
        Homeworld
        <input value={e.homeworld} onChange={(ev) => up((x) => void (x.homeworld = (ev.target as HTMLInputElement).value))} />
      </label>
      <h2 class="section-title">Characteristics (edit)</h2>
      <div class="mod-grid">
        {[...CHAR_KEYS, "age" as const].map((k) => (
          <label>
            {k.toUpperCase()}
            <Stepper small value={e.characteristics[k]} min={1} max={99} label={k} onChange={(v) => up((x) => void (x.characteristics = { ...x.characteristics, [k]: v }))} />
          </label>
        ))}
      </div>
      <label>
        Notes, contacts, discoveries
        <textarea rows={10} value={e.notes} onChange={(ev) => up((x) => void (x.notes = (ev.target as HTMLTextAreaElement).value))} />
      </label>
      <div class="row-actions wrap">
        <button type="button" onClick={() => download(`${e.name.replace(/[^\w-]+/g, "_") || "explorer"}.json`, e)}>
          Export JSON
        </button>
        <button type="button" onClick={async () => {
          const ok = await copyJson(e);
          showPopup({ who: e.name, title: "Copy JSON", big: ok ? "✓" : "✕", sub: ok ? "Explorer copied to the clipboard" : "Clipboard unavailable here", outcome: ok ? "success" : "fumble" });
        }}>
          Copy JSON
        </button>
        <button type="button" onClick={() => window.print()}>
          Print sheet
        </button>
        <button type="button" class={e.alive ? "danger" : ""} onClick={() => up((x) => void (x.alive = !x.alive))}>
          {e.alive ? "Mark as dead" : "Restore to the living"}
        </button>
        <button type="button" class="danger ghost" onClick={() => {
          ask(`Delete ${e.name} permanently?`, "Delete").then((ok) => {
            if (!ok) return;
            deleteExplorer(e.id);
            go("#crew");
          });
        }}>
          Delete
        </button>
      </div>
      <p class="muted tiny">
        Created {new Date(e.createdAt).toLocaleDateString()} · body plan {schemaFor(e.species).label} · general HP {generalHpMax(e.characteristics)} = CON + MAS
      </p>
    </div>
  );
}
