import { useState } from "preact/hooks";
import { Tabs } from "../ui/components";
import { ARMOR_CATALOG, GEAR_CATALOG, PURSUIT_CATALOG, RINGWORLD_BASE_SKILLS, SPECIES_CATALOG, WEAPON_CATALOG, BASE_SKILL_CATEGORIES, CATEGORY_ROOTS, CHAR_KEYS } from "../rules";

type Page = "rules" | "combat" | "species" | "pursuits" | "equipment" | "skills";

export function Reference() {
  const [page, setPage] = useState<Page>("rules");
  return (
    <section class="reference">
      <Tabs<Page>
        value={page}
        onChange={setPage}
        options={[
          { value: "rules", label: "Core rules" },
          { value: "combat", label: "Combat" },
          { value: "species", label: "Species" },
          { value: "pursuits", label: "Pursuits" },
          { value: "skills", label: "Skills" },
          { value: "equipment", label: "Equipment" }
        ]}
      />
      <div class="prose">
        {page === "rules" && <CoreRules />}
        {page === "combat" && <CombatRules />}
        {page === "species" && (
          <table class="ref-table">
            <thead>
              <tr>
                <th>Species</th>
                <th>Gravity</th>
                {CHAR_KEYS.map((k) => (
                  <th>{k.toUpperCase()}</th>
                ))}
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {SPECIES_CATALOG.map((s) => (
                <tr>
                  <td>
                    <b>{s.name}</b>
                    {!s.playable && <span class="tag">GM</span>}
                  </td>
                  <td>{s.gravity}</td>
                  {CHAR_KEYS.map((k) => (
                    <td class="mono">{s.modifiers[k] || ""}</td>
                  ))}
                  <td class="small">{s.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {page === "pursuits" && (
          <table class="ref-table">
            <thead>
              <tr>
                <th>d100</th>
                <th>Pursuit</th>
                <th>Wealth</th>
                <th>Skills</th>
              </tr>
            </thead>
            <tbody>
              {PURSUIT_CATALOG.map((p) => (
                <tr>
                  <td class="mono">{p.rollRange}</td>
                  <td>
                    <b>{p.name}</b>
                  </td>
                  <td class="mono">{p.wealthValue}</td>
                  <td class="small">
                    {p.fixedSkills.join(", ") || "—"}
                    {p.optionalSkillGroups?.map((g) => ` · choose ${g.choose} of: ${g.skills.join(", ")}`)}
                    {!p.fixedSkills.length && !p.optionalSkillGroups?.length && "Any skills (15 pts/year)"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {page === "skills" &&
          BASE_SKILL_CATEGORIES.map((cat) => (
            <div>
              <h3>
                {cat} <span class="muted small">cap {CATEGORY_ROOTS[cat].label}</span>
              </h3>
              <div class="skill-chips">
                {RINGWORLD_BASE_SKILLS.filter((s) => s.category === cat).map((s) => (
                  <span class="chip">
                    {s.name} <b class="mono">{s.specialization || `${s.base}%`}</b>
                  </span>
                ))}
              </div>
            </div>
          ))}
        {page === "equipment" && (
          <>
            <h3>Weapons</h3>
            <table class="ref-table">
              <thead>
                <tr>
                  <th>Weapon</th>
                  <th>Skill</th>
                  <th>Damage</th>
                  <th>Range</th>
                  <th>Power / ammo</th>
                  <th>kg</th>
                </tr>
              </thead>
              <tbody>
                {WEAPON_CATALOG.map((w) => (
                  <tr>
                    <td>
                      <b>{w.name}</b>
                    </td>
                    <td class="small">{w.linkedSkill}</td>
                    <td class="mono">{w.damageFormula}</td>
                    <td class="small">{[w.range.close, w.range.medium, w.range.long].filter((x) => x && x !== "-").join(" / ")}</td>
                    <td class="small">{w.energyUsedPerAttack ? `${w.energyUsedPerAttack} charge/attack` : w.ammoUsedPerAttack ? `${w.ammoUsedPerAttack} round/attack` : "—"}</td>
                    <td class="mono">{w.weight}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3>Armor</h3>
            <table class="ref-table">
              <tbody>
                {ARMOR_CATALOG.map((a) => (
                  <tr>
                    <td>
                      <b>{a.name}</b>
                    </td>
                    <td class="mono">AP {a.value}</td>
                    <td class="small">{a.notes}</td>
                    <td class="mono">{a.weight} kg</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3>Gear</h3>
            <table class="ref-table">
              <tbody>
                {GEAR_CATALOG.map((g) => (
                  <tr>
                    <td>
                      <b>{g.name}</b>
                    </td>
                    <td class="small">{g.notes}</td>
                    <td class="mono">{g.cost} cr</td>
                    <td class="mono">{g.weight} kg</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </section>
  );
}

function CoreRules() {
  return (
    <>
      <h3>Percentile outcomes</h3>
      <ul>
        <li>
          <b>Success</b>: roll ≤ target.
        </li>
        <li>
          <b>Special success</b>: roll ≤ one fifth of target (minimum 1). Attacks roll their damage dice twice.
        </li>
        <li>
          <b>Failure</b>: roll &gt; target.
        </li>
        <li>
          <b>Fumble</b>: 96–00 when the target is under 50, otherwise only 00. The GM adjudicates a mishap.
        </li>
      </ul>
      <p>Characteristic checks use characteristic × multiplier (usually ×5). Health = CON×5, Reasoning = INT×5, Luck = POW×5, Dodge = DEX×5.</p>
      <h3>The 1984 quirks</h3>
      <ul>
        <li>
          <b>General HP = CON + MAS.</b> Mass replaces SIZ. Location HP scale from general HP by body plan.
        </li>
        <li>
          <b>Damage modifier</b> from STR + MAS: ≤12 −1d6 · ≤24 −1d4 · ≤32 none · ≤40 +1d4 · ≤56 +1d6 · ≤72 +2d6 · higher +3d6.
        </li>
        <li>
          <b>Skill pools</b>: Education (EDU − 10) × 20 · Pursuits (AGE − EDU − 6) years × 20 · Special INT × 10.
        </li>
        <li>
          <b>Category caps</b>: Agility STR+DEX · Communication INT+APP · Knowledge INT+EDU · Perception POW+CON · Technical DEX+INT.
        </li>
        <li>
          <b>Gravity</b>: carried weight is halved in light gravity and doubled in heavy gravity before comparing with STR. Over the limit: Move 2 and +1 Action
          Ranking per 10 kg over.
        </li>
        <li>
          <b>Energy</b>: most Ringworld tech runs on power packs (R20/R50/R100). Keep spares; fumbles can drain them.
        </li>
      </ul>
      <h3>Characteristic rolls by gravity</h3>
      <table class="ref-table">
        <thead>
          <tr>
            <th>Gravity</th>
            <th>STR</th>
            <th>MAS</th>
            <th>CON</th>
            <th>DEX</th>
            <th>INT / POW / APP</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Light</td>
            <td>2d6+3</td>
            <td>2d6+3</td>
            <td>2d6+6</td>
            <td>2d6+9</td>
            <td>2d6+6</td>
          </tr>
          <tr>
            <td>Normal</td>
            <td>2d6+6</td>
            <td>2d6+6</td>
            <td>2d6+6</td>
            <td>2d6+6</td>
            <td>2d6+6</td>
          </tr>
          <tr>
            <td>Heavy</td>
            <td>2d6+9</td>
            <td>2d6+9</td>
            <td>2d6+3</td>
            <td>2d6+6</td>
            <td>2d6+6</td>
          </tr>
        </tbody>
      </table>
      <p class="muted small">EDU: start at 10, add 1d6 and keep rolling while the die shows 5 or 6. AGE: 1d20+16.</p>
    </>
  );
}

function CombatRules() {
  return (
    <>
      <h3>Impulses and Action Ranking</h3>
      <p>
        Combat runs on impulses. Each combatant's Action Ranking (AR) comes from DEX (lower acts sooner) plus encumbrance. A major action completes after AR
        impulses; a minor action after 1.
      </p>
      <table class="ref-table">
        <thead>
          <tr>
            <th>DEX</th>
            <th>≤4</th>
            <th>5–8</th>
            <th>9–12</th>
            <th>13–16</th>
            <th>17–20</th>
            <th>21–24</th>
            <th>25+</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>AR</td>
            <td>7</td>
            <td>6</td>
            <td>5</td>
            <td>4</td>
            <td>3</td>
            <td>2</td>
            <td>1</td>
          </tr>
        </tbody>
      </table>
      <h3>Attack sequence</h3>
      <ol>
        <li>
          <b>Aim</b> (ranged): unaimed ¼ skill, partially aimed ½, fully aimed full. Cover, movement, range and situational modifiers apply before the aim multiplier.
        </li>
        <li>
          <b>Spend</b> power-pack charge or ammunition. Empty weapons can't fire.
        </li>
        <li>
          <b>Dodge</b> (DEX×5): a success evades a normal hit; only a special dodge evades a special hit.
        </li>
        <li>
          <b>Hit location</b> on d20, using the target's body plan.
        </li>
        <li>
          <b>Damage</b> minus armor at that location reduces both the location's HP and general HP.
        </li>
      </ol>
      <h3>Wounds</h3>
      <ul>
        <li>Head or chest at 0: unconscious and prone.</li>
        <li>Abdomen at 0: prone, both legs unusable.</li>
        <li>Arm at 0: that arm is unusable. Leg at 0: that leg is unusable and the character falls.</li>
        <li>General HP at 0: dying.</li>
        <li>Head, chest or abdomen at negative full value: dying; head at negative full value is death outright. Limbs can't go below their negative maximum.</li>
      </ul>
    </>
  );
}
