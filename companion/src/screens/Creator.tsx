import { useMemo, useState } from "preact/hooks";
import { go } from "../app";
import { Stepper } from "../ui/components";
import {
  ARMOR_CATALOG,
  BASE_SKILL_CATEGORIES,
  CATEGORY_ROOTS,
  CHAR_KEYS,
  CHAR_LABELS,
  GEAR_CATALOG,
  PURSUIT_CATALOG,
  SPECIES_CATALOG,
  WEAPON_CATALOG,
  actionRanking,
  applySpeciesMods,
  baseSkills,
  damageMod,
  derivedRolls,
  educationEligible,
  formulaFor,
  generalHpMax,
  locationMaxes,
  normalizeSkillName,
  poolTotals,
  pursuitSkillSet,
  randomName,
  recomputeSkill,
  rollCharacteristics,
  rollOne,
  rollPursuit,
  specialEligible,
  uid,
  type CharKey,
  type Characteristics,
  type Explorer,
  type Gravity,
  type Skill
} from "../rules";
import { applyStarterKit, armorFromCatalog, gearFromCatalog, saveExplorer, weaponFromCatalog, STARTER_KIT } from "../store";

const STEPS = ["Species", "Characteristics", "Pursuits", "Skills", "Equipment", "Identity"] as const;

type Pool = "education" | "pursuits" | "special";

function emptyExplorer(): Explorer {
  const characteristics: Characteristics = { str: 10, mas: 10, con: 10, int: 10, pow: 10, dex: 10, app: 10, edu: 10, age: 25 };
  return {
    id: uid(),
    version: 1,
    name: "",
    player: "",
    portrait: "",
    species: "Human",
    gravity: "normal",
    homeworld: "Known Space",
    pursuits: [],
    characteristics,
    hp: 20,
    locations: {} as Explorer["locations"],
    conditions: [],
    skills: [],
    weapons: [],
    armor: [],
    gear: [],
    credits: 1000,
    notes: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    alive: true
  };
}

/** Rebuild skills when characteristics change, keeping allocations by skill name. */
function reseedSkills(e: Explorer): Skill[] {
  const fresh = baseSkills(e.characteristics);
  const prior = new Map(e.skills.map((s) => [s.name, s]));
  return fresh.map((s) => {
    const old = prior.get(s.name);
    return old ? recomputeSkill({ ...s, id: old.id, alloc: old.alloc }) : s;
  });
}

export function allowed(skill: Skill, pool: Pool, e: Explorer): boolean {
  if (pool === "education") return educationEligible(skill.name);
  if (pool === "special") return specialEligible(skill.name);
  const set = pursuitSkillSet(e.pursuits);
  return set === "any" || set.has(normalizeSkillName(skill.name));
}

function spent(skills: Skill[], pool: Pool) {
  return skills.reduce((sum, s) => sum + s.alloc[pool], 0);
}

/** Greedy auto-allocation in 5-point steps: pursuit skills first, respecting caps and eligibility. */
export function autoAllocate(e: Explorer, enforceCaps = true): Skill[] {
  const totals = poolTotals(e.characteristics, e.pursuits);
  const skills = e.skills.map((s) => ({ ...s, alloc: { education: 0, pursuits: 0, special: 0 } }));
  const pset = pursuitSkillSet(e.pursuits);
  const isPursuitSkill = (s: Skill) => pset === "any" || pset.has(normalizeSkillName(s.name));
  const cap = (s: Skill) => (enforceCaps ? CATEGORY_ROOTS[s.category]?.of(e.characteristics) ?? 99 : 99);
  const room = (s: Skill) => Math.max(0, Math.min(99, cap(s)) - s.base - s.alloc.education - s.alloc.pursuits - s.alloc.special);

  const fill = (pool: Pool, total: number, ranked: Skill[]) => {
    let left = total;
    let guard = 0;
    while (left > 0 && guard++ < 500) {
      const open = ranked.filter((s) => allowed(s, pool, e) && room(s) > 0);
      if (!open.length) break;
      for (const s of open) {
        const step = Math.min(5, left, room(s));
        if (step <= 0) continue;
        s.alloc[pool] += step;
        left -= step;
        if (left <= 0) break;
      }
    }
  };

  const pursuitFirst = [...skills].sort((a, b) => Number(isPursuitSkill(b)) - Number(isPursuitSkill(a)) || b.base - a.base);
  fill("pursuits", totals.pursuits, pursuitFirst.filter(isPursuitSkill));
  fill("education", totals.education, pursuitFirst);
  // Special points: concentrate on the most-trained skills so the explorer has a few real strengths.
  const strongest = [...skills].sort((a, b) => b.alloc.pursuits + b.alloc.education - (a.alloc.pursuits + a.alloc.education));
  fill("special", totals.special, strongest);
  return skills.map(recomputeSkill);
}

export function Creator() {
  const [step, setStep] = useState(0);
  const [e, setE] = useState<Explorer>(emptyExplorer);
  const [rolled, setRolled] = useState<Characteristics | null>(null);
  const [kit, setKit] = useState(true);
  const [picks, setPicks] = useState<{ weapons: string[]; armor: string[]; gear: string[] }>({ weapons: [], armor: [], gear: [] });
  const [enforceCaps, setEnforceCaps] = useState(true);

  const patch = (p: Partial<Explorer>) => setE((prev) => ({ ...prev, ...p }));

  const setCharacteristics = (raw: Characteristics, species = e.species) => {
    setRolled(raw);
    setE((prev) => {
      const characteristics = applySpeciesMods(raw, species);
      const next = { ...prev, characteristics };
      const pools = poolTotals(characteristics);
      // keep pursuit years inside the new budget
      let budget = pools.pursuitYears;
      next.pursuits = prev.pursuits.map((p) => {
        const years = Math.min(p.years, budget);
        budget -= years;
        return { ...p, years };
      }).filter((p) => p.years > 0);
      next.skills = reseedSkills(next);
      return next;
    });
  };

  const canNext = [
    Boolean(e.species),
    Boolean(rolled),
    true,
    true,
    true,
    Boolean(e.name.trim())
  ][step];

  const finish = () => {
    let out: Explorer = { ...e, name: e.name.trim(), createdAt: Date.now() };
    out.hp = generalHpMax(out.characteristics);
    out.locations = locationMaxes(out);
    if (kit) out = applyStarterKit(out);
    out.weapons = [...out.weapons, ...picks.weapons.map(weaponFromCatalog).filter(Boolean)] as Explorer["weapons"];
    out.armor = [...out.armor, ...picks.armor.map(armorFromCatalog).filter(Boolean)] as Explorer["armor"];
    out.gear = [...out.gear, ...picks.gear.map(gearFromCatalog).filter(Boolean)] as Explorer["gear"];
    const pack = out.gear.find((g) => g.isPowerPack);
    if (pack) out.weapons = out.weapons.map((w) => (w.energyUsedPerAttack > 0 && !w.powerPackId ? { ...w, powerPackId: pack.id } : w));
    saveExplorer(out);
    go(`#x-${out.id}`);
  };

  return (
    <section class="creator">
      <ol class="stepper-nav">
        {STEPS.map((s, i) => (
          <li class={i === step ? "active" : i < step ? "done" : ""}>
            <button type="button" disabled={i > step && !canNext} onClick={() => i <= step && setStep(i)}>
              <b>{i + 1}</b> {s}
            </button>
          </li>
        ))}
      </ol>

      <div class="step-body">
        {step === 0 && <SpeciesStep e={e} onPick={(name) => {
          const sp = SPECIES_CATALOG.find((s) => s.name === name)!;
          patch({ species: name, gravity: sp.gravity as Gravity, homeworld: sp.homeworld });
          if (rolled) setCharacteristics(rolled, name);
        }} onGravity={(g) => patch({ gravity: g })} />}
        {step === 1 && <CharacteristicsStep e={e} rolled={rolled} onSet={setCharacteristics} />}
        {step === 2 && <PursuitStep e={e} onChange={(pursuits) => setE((prev) => ({ ...prev, pursuits }))} />}
        {step === 3 && <SkillsStep e={e} enforceCaps={enforceCaps} setEnforceCaps={setEnforceCaps} onChange={(skills) => setE((prev) => ({ ...prev, skills }))} />}
        {step === 4 && <EquipmentStep kit={kit} setKit={setKit} picks={picks} setPicks={setPicks} credits={e.credits} setCredits={(credits) => patch({ credits })} />}
        {step === 5 && <IdentityStep e={e} patch={patch} />}
      </div>

      <footer class="step-foot">
        <button type="button" onClick={() => (step === 0 ? go("#crew") : setStep(step - 1))}>
          {step === 0 ? "Cancel" : "← Back"}
        </button>
        {step < STEPS.length - 1 ? (
          <button type="button" class="primary" disabled={!canNext} onClick={() => {
            if (step === 1 && !e.skills.length) setE((prev) => ({ ...prev, skills: reseedSkills(prev) }));
            setStep(step + 1);
          }}>
            Next: {STEPS[step + 1]} →
          </button>
        ) : (
          <button type="button" class="primary" disabled={!canNext} onClick={finish}>
            Launch Explorer ✓
          </button>
        )}
      </footer>
    </section>
  );
}

function fmtMod(n: number) {
  return n > 0 ? `+${n}` : n < 0 ? `${n}` : "—";
}

function SpeciesStep(props: { e: Explorer; onPick: (name: string) => void; onGravity: (g: Gravity) => void }) {
  const [showAll, setShowAll] = useState(false);
  const list = SPECIES_CATALOG.filter((s) => showAll || s.playable);
  return (
    <div>
      <h2>Choose a species</h2>
      <p class="muted">Species set characteristic modifiers, native gravity and the hit-location body plan.</p>
      <div class="species-grid">
        {list.map((s) => (
          <button type="button" class={`card species${props.e.species === s.name ? " selected" : ""}`} onClick={() => props.onPick(s.name)}>
            <div class="card-title">{s.name}{!s.playable && <span class="tag">GM</span>}</div>
            <div class="muted small">
              {s.homeworld} · {s.gravity} gravity
            </div>
            <p class="small">{s.notes}</p>
            <div class="mods">
              {CHAR_KEYS.map((k) => (
                <span class={s.modifiers[k] > 0 ? "up" : s.modifiers[k] < 0 ? "down" : ""}>
                  {k.toUpperCase()} {fmtMod(s.modifiers[k])}
                </span>
              ))}
            </div>
          </button>
        ))}
      </div>
      <label class="check">
        <input type="checkbox" checked={showAll} onChange={(ev) => setShowAll((ev.target as HTMLInputElement).checked)} /> Show GM-only species
      </label>
      <div class="field-row">
        <label>
          Home gravity
          <select value={props.e.gravity} onChange={(ev) => props.onGravity((ev.target as HTMLSelectElement).value as Gravity)}>
            <option value="light">Light (STR/MAS lower, DEX higher)</option>
            <option value="normal">Normal</option>
            <option value="heavy">Heavy (STR/MAS higher, CON lower)</option>
          </select>
        </label>
      </div>
    </div>
  );
}

function CharacteristicsStep(props: { e: Explorer; rolled: Characteristics | null; onSet: (c: Characteristics) => void }) {
  const { e, rolled } = props;
  const sp = SPECIES_CATALOG.find((s) => s.name === e.species);
  const c = e.characteristics;
  const pools = poolTotals(c);
  const dr = derivedRolls(c);
  const keys: Array<CharKey | "age"> = [...CHAR_KEYS, "age"];
  return (
    <div>
      <h2>Roll characteristics</h2>
      <p class="muted">
        Rolled for {e.gravity} gravity, then {e.species} modifiers are applied. Re-roll any line or type your own table's results.
      </p>
      <button type="button" class="primary big" onClick={() => props.onSet(rollCharacteristics(e.gravity))}>
        ⚄ {rolled ? "Re-roll all" : "Roll all characteristics"}
      </button>
      {rolled && (
        <>
          <table class="char-table">
            <thead>
              <tr>
                <th>Characteristic</th>
                <th>Roll</th>
                <th>Species</th>
                <th>Final</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => {
                const mod = Number(sp?.modifiers[k] ?? 0);
                return (
                  <tr>
                    <td>
                      <b>{k === "age" ? "AGE" : k.toUpperCase()}</b> <span class="muted small">{k === "age" ? "Age" : CHAR_LABELS[k]}</span>
                      <div class="muted tiny">{formulaFor(k, e.gravity)}</div>
                    </td>
                    <td>
                      <Stepper small value={rolled[k]} min={1} max={99} label={k} onChange={(v) => props.onSet({ ...rolled, [k]: v })} />
                    </td>
                    <td class="mono">{fmtMod(mod)}</td>
                    <td class="mono big-num">{c[k]}</td>
                    <td>
                      <button type="button" class="ghost" title="Re-roll" onClick={() => props.onSet({ ...rolled, [k]: rollOne(k, e.gravity) })}>
                        ⟳
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div class="derived-grid">
            <Stat label="Hit Points" value={generalHpMax(c)} hint="CON + MAS" />
            <Stat label="Damage Mod" value={damageMod(c.str, c.mas)} hint="STR + MAS" />
            <Stat label="Action Rank" value={actionRanking(c.dex)} hint="from DEX" />
            <Stat label="Health" value={`${dr.health}%`} hint="CON×5" />
            <Stat label="Reasoning" value={`${dr.reasoning}%`} hint="INT×5" />
            <Stat label="Luck" value={`${dr.luck}%`} hint="POW×5" />
            <Stat label="Dodge" value={`${dr.dodge}%`} hint="DEX×5" />
          </div>
          <div class="pools">
            <Stat label="Education pts" value={pools.education} hint="(EDU − 10) × 20" />
            <Stat label="Pursuit years" value={pools.pursuitYears} hint="AGE − EDU − 6" />
            <Stat label="Pursuit pts" value={pools.pursuits} hint="years × 20" />
            <Stat label="Special pts" value={pools.special} hint="INT × 10" />
          </div>
        </>
      )}
    </div>
  );
}

export function Stat(props: { label: string; value: string | number; hint?: string; onClick?: () => void }) {
  const Tag = props.onClick ? "button" : "div";
  return (
    <Tag type={props.onClick ? "button" : undefined} class={`stat${props.onClick ? " rollable" : ""}`} onClick={props.onClick}>
      <span class="stat-label">{props.label}</span>
      <span class="stat-value">{props.value}</span>
      {props.hint && <span class="stat-hint">{props.hint}</span>}
    </Tag>
  );
}

function PursuitStep(props: { e: Explorer; onChange: (p: Explorer["pursuits"]) => void }) {
  const { e } = props;
  const pools = poolTotals(e.characteristics);
  const used = e.pursuits.reduce((s, p) => s + p.years, 0);
  const left = pools.pursuitYears - used;
  const [lastRoll, setLastRoll] = useState<string>("");

  const add = (name: string) => {
    if (left <= 0) return;
    const existing = e.pursuits.find((p) => p.name === name);
    if (existing) props.onChange(e.pursuits.map((p) => (p.name === name ? { ...p, years: p.years + left } : p)));
    else props.onChange([...e.pursuits, { name, years: left }]);
  };

  return (
    <div>
      <h2>Pursuits</h2>
      <p class="muted">
        {e.name || "Your explorer"} has <b>{pools.pursuitYears}</b> years of pursuits (AGE − EDU − 6), worth 20 skill points per year. Split them across one or more
        pursuits; pursuit points may only go into that pursuit's skills.
      </p>
      {pools.pursuitYears === 0 && (
        <div class="banner bad">
          AGE {e.characteristics.age} leaves no pursuit years (EDU {e.characteristics.edu} + 6). Go back and raise AGE if your table allows it: every year above
          EDU + 6 is a pursuit year.
        </div>
      )}
      <div class="pursuit-summary">
        <span>
          Years left: <b class={left < 0 ? "bad" : ""}>{left}</b>
        </span>
        <button type="button" onClick={() => {
          const r = rollPursuit();
          setLastRoll(`d100 = ${r.roll} → ${r.entry.name}`);
          add(r.entry.name);
        }} disabled={left <= 0}>
          ⚄ Roll a pursuit (d100)
        </button>
        {lastRoll && <span class="muted">{lastRoll}</span>}
      </div>
      {e.pursuits.length > 0 && (
        <div class="chosen">
          {e.pursuits.map((p) => (
            <div class="chosen-row">
              <b>{p.name}</b>
              <Stepper small value={p.years} min={0} max={p.years + left} label="years" onChange={(v) => props.onChange(e.pursuits.map((x) => (x.name === p.name ? { ...x, years: v } : x)).filter((x) => x.years > 0))} />
              <span class="muted small">years</span>
              <button type="button" class="ghost" onClick={() => props.onChange(e.pursuits.filter((x) => x.name !== p.name))}>
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
      <div class="pursuit-list">
        {PURSUIT_CATALOG.map((p) => (
          <div class={`card pursuit${e.pursuits.some((x) => x.name === p.name) ? " selected" : ""}`}>
            <div class="card-title">
              {p.name} <span class="muted small mono">d100 {p.rollRange}</span>
            </div>
            <div class="muted small">{p.notes} Wealth {p.wealthValue}.</div>
            <div class="skill-chips">
              {p.fixedSkills.map((s) => (
                <span class="chip">{s}</span>
              ))}
              {p.optionalSkillGroups?.map((g) => (
                <span class="chip alt">choose {g.choose}: {g.skills.join(", ")}</span>
              ))}
              {!p.fixedSkills.length && !p.optionalSkillGroups?.length && <span class="chip alt">any skills</span>}
            </div>
            <button type="button" disabled={left <= 0} onClick={() => add(p.name)}>
              Add {left > 0 ? `(${left} yrs)` : ""}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function SkillsStep(props: { e: Explorer; enforceCaps: boolean; setEnforceCaps: (v: boolean) => void; onChange: (s: Skill[]) => void }) {
  const { e } = props;
  const totals = poolTotals(e.characteristics, e.pursuits);
  const remaining = {
    education: totals.education - spent(e.skills, "education"),
    pursuits: totals.pursuits - spent(e.skills, "pursuits"),
    special: totals.special - spent(e.skills, "special")
  };
  const pset = useMemo(() => pursuitSkillSet(e.pursuits), [e.pursuits]);
  const [filter, setFilter] = useState<"all" | "pursuit" | "trained">("all");

  const setAlloc = (skill: Skill, pool: Pool, value: number) => {
    const cap = props.enforceCaps ? Math.min(99, CATEGORY_ROOTS[skill.category]?.of(e.characteristics) ?? 99) : 99;
    const others = skill.alloc.education + skill.alloc.pursuits + skill.alloc.special - skill.alloc[pool];
    const maxForSkill = Math.max(0, cap - skill.base - others);
    const v = Math.max(0, Math.min(value, maxForSkill, skill.alloc[pool] + remaining[pool]));
    props.onChange(e.skills.map((s) => (s.id === skill.id ? recomputeSkill({ ...s, alloc: { ...s.alloc, [pool]: v } }) : s)));
  };

  return (
    <div>
      <h2>Allocate skill points</h2>
      <div class="pool-bar sticky">
        <PoolChip label="Education" left={remaining.education} total={totals.education} />
        <PoolChip label="Pursuits" left={remaining.pursuits} total={totals.pursuits} />
        <PoolChip label="Special" left={remaining.special} total={totals.special} />
        <button type="button" onClick={() => props.onChange(autoAllocate(e, props.enforceCaps))}>
          ✦ Auto-allocate
        </button>
        <button type="button" class="ghost" onClick={() => props.onChange(e.skills.map((s) => recomputeSkill({ ...s, alloc: { education: 0, pursuits: 0, special: 0 } })))}>
          Reset
        </button>
      </div>
      <div class="field-row">
        <label class="check">
          <input type="checkbox" checked={props.enforceCaps} onChange={(ev) => props.setEnforceCaps((ev.target as HTMLInputElement).checked)} /> Cap skills at their category root (as the Foundry builder does)
        </label>
        <select value={filter} onChange={(ev) => setFilter((ev.target as HTMLSelectElement).value as typeof filter)}>
          <option value="all">All skills</option>
          <option value="pursuit">Pursuit skills</option>
          <option value="trained">Trained only</option>
        </select>
      </div>
      <p class="muted small">
        Education points can't buy Archaic weapon skills; Special points can't buy Hyperdrive; Pursuit points only buy the chosen pursuits' skills.
      </p>
      {BASE_SKILL_CATEGORIES.map((cat) => {
        const rows = e.skills
          .filter((s) => s.category === cat)
          .filter((s) => (filter === "pursuit" ? pset === "any" || pset.has(normalizeSkillName(s.name)) : filter === "trained" ? s.value > s.base : true));
        if (!rows.length) return null;
        const root = CATEGORY_ROOTS[cat];
        return (
          <div class="skill-block">
            <h3>
              {cat} <span class="muted small">cap {root.of(e.characteristics)} ({root.label})</span>
            </h3>
            <div class="alloc-table">
              <div class="alloc-head">
                <span>Skill</span>
                <span>Base</span>
                <span>Edu</span>
                <span>Pursuit</span>
                <span>Special</span>
                <span>Total</span>
              </div>
              {rows.map((s) => (
                <div class={`alloc-row${s.value > s.base ? " trained" : ""}`}>
                  <span class="skill-name">{s.name}</span>
                  <span class="mono">{s.base}</span>
                  {(["education", "pursuits", "special"] as Pool[]).map((pool) => (
                    <span class="alloc-cell" data-pool={pool === "education" ? "Edu" : pool === "pursuits" ? "Pur" : "Spe"}>
                      {allowed(s, pool, e) ? (
                        <Stepper small value={s.alloc[pool]} min={0} label={`${s.name} ${pool}`} onChange={(v) => setAlloc(s, pool, v)} />
                      ) : (
                        <span class="muted">—</span>
                      )}
                    </span>
                  ))}
                  <span class="mono big-num">{s.value}%</span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PoolChip(props: { label: string; left: number; total: number }) {
  return (
    <span class={`pool-chip${props.left === 0 ? " done" : props.left < 0 ? " bad" : ""}`}>
      {props.label} <b>{props.left}</b>
      <small>/{props.total}</small>
    </span>
  );
}

function EquipmentStep(props: {
  kit: boolean;
  setKit: (v: boolean) => void;
  picks: { weapons: string[]; armor: string[]; gear: string[] };
  setPicks: (p: { weapons: string[]; armor: string[]; gear: string[] }) => void;
  credits: number;
  setCredits: (n: number) => void;
}) {
  const toggle = (kind: "weapons" | "armor" | "gear", name: string) => {
    const list = props.picks[kind];
    props.setPicks({ ...props.picks, [kind]: list.includes(name) ? list.filter((x) => x !== name) : [...list, name] });
  };
  return (
    <div>
      <h2>Equipment</h2>
      <label class="check card">
        <input type="checkbox" checked={props.kit} onChange={(ev) => props.setKit((ev.target as HTMLInputElement).checked)} />
        <span>
          <b>Standard explorer kit</b>
          <span class="muted small"> — {[...STARTER_KIT.weapons, ...STARTER_KIT.armor, ...STARTER_KIT.gear].join(", ")}</span>
        </span>
      </label>
      <div class="field-row">
        <label>
          Credits <Stepper value={props.credits} min={0} max={10000000} label="credits" onChange={props.setCredits} />
        </label>
      </div>
      <div class="catalog-cols">
        <CatalogPick title="Weapons" items={WEAPON_CATALOG.map((w) => ({ name: w.name, info: `${w.damageFormula} · ${w.attackType} · ${w.linkedSkill}` }))} chosen={props.picks.weapons} onToggle={(n) => toggle("weapons", n)} />
        <CatalogPick title="Armor" items={ARMOR_CATALOG.map((a) => ({ name: a.name, info: `AP ${a.value} · ${Object.entries(a.coverage).filter(([, v]) => v).length} locations` }))} chosen={props.picks.armor} onToggle={(n) => toggle("armor", n)} />
        <CatalogPick title="Gear" items={GEAR_CATALOG.map((g) => ({ name: g.name, info: `${g.cost} cr · ${g.weight} kg${g.isPowerPack ? ` · ${g.energy.max} charges` : ""}` }))} chosen={props.picks.gear} onToggle={(n) => toggle("gear", n)} />
      </div>
    </div>
  );
}

function CatalogPick(props: { title: string; items: Array<{ name: string; info: string }>; chosen: string[]; onToggle: (n: string) => void }) {
  return (
    <div class="catalog-pick">
      <h3>{props.title}</h3>
      {props.items.map((i) => (
        <label class="check pick-row">
          <input type="checkbox" checked={props.chosen.includes(i.name)} onChange={() => props.onToggle(i.name)} />
          <span>
            {i.name}
            <span class="muted tiny"> {i.info}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

export async function resizePortrait(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  await img.decode();
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const s = Math.min(img.width, img.height);
  ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
  URL.revokeObjectURL(url);
  return canvas.toDataURL("image/jpeg", 0.85);
}

function IdentityStep(props: { e: Explorer; patch: (p: Partial<Explorer>) => void }) {
  const { e, patch } = props;
  return (
    <div>
      <h2>Identity</h2>
      <div class="identity">
        <label class="portrait-pick">
          {e.portrait ? <img src={e.portrait} alt="Portrait" /> : <span>Add portrait</span>}
          <input type="file" accept="image/*" hidden onChange={async (ev) => {
            const f = (ev.target as HTMLInputElement).files?.[0];
            if (f) patch({ portrait: await resizePortrait(f) });
          }} />
        </label>
        <div class="grow form">
          <label>
            Name
            <span class="inline">
              <input value={e.name} placeholder="Explorer name" onInput={(ev) => patch({ name: (ev.target as HTMLInputElement).value })} />
              <button type="button" onClick={() => patch({ name: randomName(e.species) })}>
                ⚄
              </button>
            </span>
          </label>
          <label>
            Player
            <input value={e.player} onInput={(ev) => patch({ player: (ev.target as HTMLInputElement).value })} />
          </label>
          <label>
            Homeworld
            <input value={e.homeworld} onInput={(ev) => patch({ homeworld: (ev.target as HTMLInputElement).value })} />
          </label>
          <label>
            Notes
            <textarea rows={4} value={e.notes} onInput={(ev) => patch({ notes: (ev.target as HTMLTextAreaElement).value })} />
          </label>
        </div>
      </div>
    </div>
  );
}
