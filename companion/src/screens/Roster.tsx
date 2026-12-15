import { useRef } from "preact/hooks";
import { go } from "../app";
import { Meter, Monogram } from "../ui/components";
import { showPopup } from "../ui/roll";
import { copyJson, download, getState, importExplorers, saveExplorer, useStore, applyStarterKit } from "../store";
import { generalHpMax, rollCharacteristics, applySpeciesMods, baseSkills, locationMaxes, randomName, rollPursuit, SPECIES_CATALOG, poolTotals, uid, type Explorer, type Gravity } from "../rules";
import { autoAllocate } from "./Creator";

export function quickExplorer(): Explorer {
  const playable = SPECIES_CATALOG.filter((s) => s.playable);
  const species = playable[Math.floor(Math.random() * playable.length)];
  const gravity = species.gravity as Gravity;
  const characteristics = applySpeciesMods(rollCharacteristics(gravity), species.name);
  const pools = poolTotals(characteristics);
  const pursuit = rollPursuit().entry;
  const base: Explorer = {
    id: uid(),
    version: 1,
    name: randomName(species.name),
    player: "",
    portrait: "",
    species: species.name,
    gravity,
    homeworld: species.homeworld,
    pursuits: pools.pursuitYears > 0 ? [{ name: pursuit.name, years: pools.pursuitYears }] : [],
    characteristics,
    hp: generalHpMax(characteristics),
    locations: {} as Explorer["locations"],
    conditions: [],
    skills: baseSkills(characteristics),
    weapons: [],
    armor: [],
    gear: [],
    credits: 1000 * (pursuit.wealthValue + 1),
    notes: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    alive: true
  };
  base.locations = locationMaxes(base);
  base.skills = autoAllocate(base);
  return applyStarterKit(base);
}

export function Roster() {
  const explorers = useStore((s) => s.explorers);
  const fileRef = useRef<HTMLInputElement>(null);

  const onImport = async (e: Event) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const n = importExplorers(await file.text());
      showPopup({ who: "Crew", title: "Import", big: String(n), sub: `explorer${n === 1 ? "" : "s"} imported`, outcome: "success" });
    } catch (err) {
      showPopup({ who: "Crew", title: "Import failed", big: "✕", sub: (err as Error).message, outcome: "fumble" });
    }
    (e.target as HTMLInputElement).value = "";
  };

  const living = explorers.filter((x) => x.alive);
  const fallen = explorers.filter((x) => !x.alive);

  return (
    <section class="roster">
      <div class="hero">
        <h1>Crew Manifest</h1>
        <p>Explorers bound for the Ringworld. Everything is saved in this browser.</p>
        <div class="actions">
          <button class="primary" onClick={() => go("#new")}>
            + New Explorer
          </button>
          <button
            onClick={() => {
              const e = quickExplorer();
              saveExplorer(e);
              go(`#x-${e.id}`);
            }}
          >
            ⚄ One-tap Random
          </button>
          <button onClick={() => fileRef.current?.click()}>Import JSON</button>
          {explorers.length > 0 && <button onClick={() => download("ringworld-crew.json", getState().explorers)}>Export All</button>}
          {explorers.length > 0 && (
            <button class="ghost" onClick={async () => {
              const ok = await copyJson(getState().explorers);
              showPopup({ who: "Crew", title: "Copy JSON", big: ok ? "✓" : "✕", sub: ok ? "Crew copied to the clipboard" : "Clipboard unavailable here", outcome: ok ? "success" : "fumble" });
            }}>
              Copy JSON
            </button>
          )}
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} />
        </div>
      </div>

      {explorers.length === 0 && (
        <div class="empty">
          <p>No explorers yet. Build one step by step, or roll a complete random explorer in one tap.</p>
        </div>
      )}

      <div class="cards">
        {living.map((e) => (
          <ExplorerCard e={e} />
        ))}
      </div>
      {fallen.length > 0 && (
        <>
          <h2 class="section-title">Lost on the Ring</h2>
          <div class="cards fallen">
            {fallen.map((e) => (
              <ExplorerCard e={e} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function ExplorerCard({ e }: { e: Explorer }) {
  const max = generalHpMax(e.characteristics);
  return (
    <a class="card explorer-card" href={`#x-${e.id}`}>
      <Monogram name={e.name} portrait={e.portrait} />
      <div class="grow">
        <div class="card-title">{e.name || "Unnamed"}</div>
        <div class="muted">
          {e.species} · {e.pursuits.map((p) => p.name).join(" / ") || "No pursuit"}
        </div>
        <div class="hp-row">
          <Meter value={e.hp} max={max} />
          <span class="mono">
            {e.hp}/{max} HP
          </span>
        </div>
      </div>
    </a>
  );
}
