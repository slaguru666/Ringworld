# Ringworld Explorer Companion (web app)

A phone-friendly companion for the 1984 Chaosium **Ringworld** percentile (BRP) game, in the spirit of the Mothership Companion app: build explorers in a few taps, then play from the sheet with live HP, hit locations, power packs, ammo and a dice roller.

It runs entirely in the browser. Explorers, the roll log and the impulse clock are saved in the browser's local storage; use **Export** to back them up or move them to another device.

## Features

- **Crew roster**: every explorer at a glance with HP bars; fallen explorers kept in a separate list. Import and export JSON.
- **Explorer creator** (6 steps): species, gravity-based characteristic rolls with species modifiers, pursuits (pick or roll d100), the three skill pools (Education, Pursuits, Special) with eligibility rules and category caps, equipment, identity and portrait.
- **One-tap random explorer**: species, characteristics, a rolled pursuit, auto-allocated skills and the standard kit.
- **Explorer sheet**:
  - Characteristic checks at ×1 to ×5, derived Health / Reasoning / Luck / Dodge rolls, damage modifier, Action Ranking, move.
  - Body map with HP per hit location for each species' body plan (humanoid, kzinti, puppeteer, dolphin, trinoc, bandersnatchi), stacked worn armor per location, a damage dialog that subtracts armor and hits location and general HP, automatic wound notes, conditions.
  - Skills grouped by category: tap to roll, tick for experience, then roll improvements (BRP: d100 over the skill gains 1d6).
  - Weapons with an attack dialog: aim state (¼ / ½ / full), cover/movement/range/situational modifiers, power-pack or ammo spend, special-success double damage dice, hit location for the target's body plan.
  - Power packs with charge meters and recharge, gear with carried/stowed, encumbrance with the gravity multiplier.
- **Dice**: d100 checks, any formula (`2d6+6`, `1d10+1d4`), hit location tables, the resistance table, and a shared roll log.
- **Impulse clock**: add explorers and opponents, schedule major (AR impulses) or minor (1 impulse) actions, jump to the next completion.
- **Rules reference**: percentile outcomes, the 1984 quirks, combat sequence, wounds, and tables for species, pursuits, skills and equipment.

## Rules data

The companion imports its rules data straight from the Foundry system source in `../src/module/` (species, pursuits, skills, weapons, armor, gear, hit-location schemas, percentile classification). Change the catalog there and both Foundry and the companion pick it up on the next build.

## Develop

```bash
cd companion
npm install
npm run dev        # local dev server
npm run typecheck
npm run build      # static site in companion/dist
npm run build:single  # one self-contained HTML file in companion/dist-single
```

## Deploy

`.github/workflows/companion-pages.yml` builds and publishes `companion/dist` to GitHub Pages on every push to `main` that touches the companion or the rules source. Turn it on once under **Settings → Pages → Build and deployment → Source: GitHub Actions**. The app will then be at `https://<owner>.github.io/<repo>/`.

`companion/dist` is a plain static site, so any static host (Netlify, Cloudflare Pages, an S3 bucket) works too.
