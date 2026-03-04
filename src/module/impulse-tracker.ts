import { SYSTEM_ID } from "./constants";

type MajorActionKind = "draw" | "aim" | "melee" | "stand" | "perception" | "unarmed";
type MinorActionKind = "fire" | "fall" | "rise" | "minorCustom";
type ActionKind = MajorActionKind | MinorActionKind;

interface ActionEvent {
  id: string;
  actorId: string | null;
  combatantId: string;
  kind: ActionKind;
  major: boolean;
  startImpulse: number;
  completeImpulse: number;
  itemId?: string;
  skillId?: string;
  targetTokenId?: string;
}

interface ImpulseState {
  currentImpulse: number;
  queue: ActionEvent[];
}

const IMPULSE_FLAG = "impulseState";
const IMPULSE_HUD_POS_KEY = `${SYSTEM_ID}.impulseHudPos`;
const MAJOR_ACTION_OPTIONS: { value: MajorActionKind; label: string }[] = [
  { value: "draw", label: "Draw / Stow Weapon" },
  { value: "aim", label: "Aim Ranged Weapon" },
  { value: "melee", label: "Melee Attack" },
  { value: "stand", label: "Stand / Recover" },
  { value: "perception", label: "Perception Skill" },
  { value: "unarmed", label: "Unarmed Combat" }
];
const MINOR_ACTION_OPTIONS: { value: MinorActionKind; label: string }[] = [
  { value: "fire", label: "Fire Ranged Weapon" },
  { value: "fall", label: "Fall" },
  { value: "rise", label: "Rise (Kneeling to Stand/Run)" },
  { value: "minorCustom", label: "Other Minor Action" }
];

function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function esc(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;");
}

export function actionRankingFromDex(dex: number): number {
  if (dex <= 4) return 7;
  if (dex <= 8) return 6;
  if (dex <= 12) return 5;
  if (dex <= 16) return 4;
  if (dex <= 20) return 3;
  if (dex <= 24) return 2;
  return 1;
}

function actionKindLabel(kind: ActionKind): string {
  switch (kind) {
    case "draw":
      return "Draw / Stow";
    case "aim":
      return "Aim";
    case "melee":
      return "Melee Attack";
    case "stand":
      return "Stand / Recover";
    case "perception":
      return "Perception";
    case "unarmed":
      return "Unarmed Combat";
    case "fire":
      return "Fire Ranged Weapon";
    case "fall":
      return "Fall";
    case "rise":
      return "Rise";
    case "minorCustom":
      return "Minor Action";
    default:
      return String(kind);
  }
}

function getDexForCombatant(combatant: any): number {
  return Math.max(1, num(combatant?.actor?.system?.characteristics?.dex, 10));
}

function getCombatantActionRanking(combatant: any): number {
  const fromFlag = num(combatant?.flags?.[SYSTEM_ID]?.actionRanking, 0);
  if (fromFlag > 0) return fromFlag;
  return actionRankingFromDex(getDexForCombatant(combatant));
}

function getEncumbranceArPenalty(combatant: any): number {
  const fromActor = num(combatant?.actor?.system?.encumbrance?.actionRankingPenalty, 0);
  return Math.max(0, Math.trunc(fromActor));
}

async function syncCombatantActionRanking(combatant: any): Promise<number> {
  const ranking = actionRankingFromDex(getDexForCombatant(combatant));
  const existing = num(combatant?.flags?.[SYSTEM_ID]?.actionRanking, 0);
  if (existing !== ranking) {
    await combatant.update({ [`flags.${SYSTEM_ID}.actionRanking`]: ranking });
  }
  return ranking;
}

function getImpulseState(combat: any): ImpulseState {
  const raw = foundry.utils.deepClone(combat.getFlag(SYSTEM_ID, IMPULSE_FLAG) ?? {});
  const queue = Array.isArray(raw.queue) ? raw.queue : [];
  return {
    currentImpulse: Math.max(1, num(raw.currentImpulse, 1)),
    queue
  };
}

async function setImpulseState(combat: any, state: ImpulseState): Promise<void> {
  await combat.setFlag(SYSTEM_ID, IMPULSE_FLAG, {
    currentImpulse: Math.max(1, num(state.currentImpulse, 1)),
    queue: Array.isArray(state.queue) ? state.queue : []
  });
}

function sortQueueByCompletion(queue: ActionEvent[], combat: any): ActionEvent[] {
  return [...queue].sort((a, b) => {
    if (a.completeImpulse !== b.completeImpulse) return a.completeImpulse - b.completeImpulse;
    const aDex = getDexForCombatant(combat.combatants.get(a.combatantId));
    const bDex = getDexForCombatant(combat.combatants.get(b.combatantId));
    return bDex - aDex;
  });
}

function pruneQueueToCombatants(queue: ActionEvent[], combat: any): ActionEvent[] {
  const validIds = new Set(combat.combatants.map((c: any) => c.id));
  return queue.filter((entry) => validIds.has(entry.combatantId));
}

function loadHudPosition(): { left: number; top: number } | null {
  try {
    const raw = localStorage.getItem(IMPULSE_HUD_POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const left = num(parsed?.left, NaN);
    const top = num(parsed?.top, NaN);
    if (!Number.isFinite(left) || !Number.isFinite(top)) return null;
    return { left, top };
  } catch (_err) {
    return null;
  }
}

function saveHudPosition(position: { left: number; top: number }): void {
  try {
    localStorage.setItem(
      IMPULSE_HUD_POS_KEY,
      JSON.stringify({ left: Math.round(position.left), top: Math.round(position.top) })
    );
  } catch (_err) {
    // Ignore storage issues.
  }
}

function clearHudPosition(): void {
  try {
    localStorage.removeItem(IMPULSE_HUD_POS_KEY);
  } catch (_err) {
    // Ignore storage issues.
  }
}

function clampHudPosition(position: { left: number; top: number }, element: HTMLElement): { left: number; top: number } {
  const margin = 8;
  const width = element.offsetWidth || 300;
  const height = element.offsetHeight || 220;
  const maxLeft = Math.max(margin, window.innerWidth - width - margin);
  const maxTop = Math.max(margin, window.innerHeight - height - margin);
  return {
    left: Math.min(Math.max(margin, position.left), maxLeft),
    top: Math.min(Math.max(margin, position.top), maxTop)
  };
}

function applyHudAbsolutePosition(hud: JQuery, position: { left: number; top: number }): void {
  const el = hud.get(0) as HTMLElement | undefined;
  if (!el) return;
  const clamped = clampHudPosition(position, el);
  hud.css({
    left: `${clamped.left}px`,
    top: `${clamped.top}px`,
    right: "auto",
    bottom: "auto"
  });
}

function makeHudDraggable(hud: JQuery): void {
  const el = hud.get(0) as HTMLElement | undefined;
  if (!el) return;

  const handle = hud.find(".rw-imp-mini-head");
  if (!handle.length) return;

  const saved = loadHudPosition();
  if (saved) {
    applyHudAbsolutePosition(hud, saved);
  }

  let dragging = false;
  let startX = 0;
  let startY = 0;
  let startLeft = 0;
  let startTop = 0;

  handle.on("mousedown", (event) => {
    const mouseEvent = event as JQuery.MouseDownEvent;
    if (mouseEvent.button !== 0) return;
    if ((mouseEvent.target as HTMLElement)?.closest("button")) return;
    mouseEvent.preventDefault();

    const rect = el.getBoundingClientRect();
    startX = mouseEvent.clientX;
    startY = mouseEvent.clientY;
    startLeft = rect.left;
    startTop = rect.top;
    dragging = true;

    hud.addClass("dragging");
    hud.css({ left: `${startLeft}px`, top: `${startTop}px`, right: "auto", bottom: "auto" });

    $(document).on("mousemove.ringworldImpulseHudDrag", (moveEvent) => {
      if (!dragging) return;
      const evt = moveEvent as JQuery.MouseMoveEvent;
      const deltaX = evt.clientX - startX;
      const deltaY = evt.clientY - startY;
      applyHudAbsolutePosition(hud, { left: startLeft + deltaX, top: startTop + deltaY });
    });

    $(document).one("mouseup.ringworldImpulseHudDrag", () => {
      dragging = false;
      hud.removeClass("dragging");
      $(document).off("mousemove.ringworldImpulseHudDrag");
      const latestRect = el.getBoundingClientRect();
      saveHudPosition({ left: latestRect.left, top: latestRect.top });
    });
  });

  handle.on("dblclick", () => {
    clearHudPosition();
    hud.css({ left: "", top: "", right: "", bottom: "" });
  });
}

function getQueueWithNames(combat: any, queue: ActionEvent[]): Array<{
  combatantId: string;
  name: string;
  label: string;
  completeImpulse: number;
  dex: number;
}> {
  return sortQueueByCompletion(pruneQueueToCombatants(queue, combat), combat).map((entry) => {
    const combatant = combat.combatants.get(entry.combatantId);
    return {
      combatantId: entry.combatantId,
      name: String(combatant?.name || "Unknown"),
      label: actionKindLabel(entry.kind),
      completeImpulse: entry.completeImpulse,
      dex: getDexForCombatant(combatant)
    };
  });
}

function renderQueueRowsMarkup(rows: ReturnType<typeof getQueueWithNames>, limit = 8): string {
  if (!rows.length) return `<div class="rw-imp-mini-empty">No actions queued.</div>`;
  return rows.slice(0, limit).map((row) => `
    <div class="rw-imp-mini-row" data-combatant-id="${esc(row.combatantId)}">
      <span class="rw-imp-mini-name">${esc(row.name)}</span>
      <span class="rw-imp-mini-action">${esc(row.label)} @ ${row.completeImpulse}</span>
    </div>
  `).join("");
}

function attachOverlayControls(root: JQuery, combat: any): void {
  const disabled = game.user?.isGM ? false : true;
  root.find(".rw-mini-next").prop("disabled", disabled).on("click", async (event) => {
    event.preventDefault();
    await advanceImpulse(combat, "next");
  });
  root.find(".rw-mini-step").prop("disabled", disabled).on("click", async (event) => {
    event.preventDefault();
    await advanceImpulse(combat, "step");
  });
  root.find(".rw-mini-reset").prop("disabled", disabled).on("click", async (event) => {
    event.preventDefault();
    await resetImpulseSequence(combat);
  });
}

function renderChatImpulseMarker(combat: any | null): void {
  const chatEl = (ui as any)?.chat?.element as JQuery | undefined;
  if (!chatEl?.length) return;
  chatEl.find(".ringworld-impulse-chat-marker").remove();
  if (!combat) return;

  const state = getImpulseState(combat);
  const rows = getQueueWithNames(combat, state.queue);
  const marker = $(`
    <section class="ringworld-impulse-chat-marker">
      <div class="rw-imp-mini-head">
        <strong>Impulse ${state.currentImpulse}</strong>
        <span>Queued ${rows.length}</span>
      </div>
      <div class="rw-imp-mini-list">${renderQueueRowsMarkup(rows, 5)}</div>
      <div class="rw-imp-mini-controls">
        <button type="button" class="rw-mini-next">Next</button>
        <button type="button" class="rw-mini-step">+1</button>
        <button type="button" class="rw-mini-reset">Reset</button>
      </div>
    </section>
  `);
  attachOverlayControls(marker, combat);
  chatEl.prepend(marker);
}

function renderFloatingImpulseHud(combat: any | null): void {
  const existing = $("#ringworld-impulse-hud");
  existing.remove();
  if (!combat) return;

  const state = getImpulseState(combat);
  const rows = getQueueWithNames(combat, state.queue);
  const hud = $(`
    <section id="ringworld-impulse-hud" class="ringworld-impulse-hud">
      <div class="rw-imp-mini-head">
        <strong>Impulse ${state.currentImpulse}</strong>
        <span>Queued ${rows.length}</span>
      </div>
      <div class="rw-imp-mini-list">${renderQueueRowsMarkup(rows, 8)}</div>
      <div class="rw-imp-mini-controls">
        <button type="button" class="rw-mini-next">Next Completion</button>
        <button type="button" class="rw-mini-step">+1 Impulse</button>
        <button type="button" class="rw-mini-reset">Break / Reset</button>
      </div>
    </section>
  `);
  attachOverlayControls(hud, combat);
  $("body").append(hud);
  makeHudDraggable(hud);
}

function refreshImpulseOverlays(combat: any | null): void {
  renderChatImpulseMarker(combat);
  renderFloatingImpulseHud(combat);
}

async function ensureGmControl(): Promise<boolean> {
  if (game.user?.isGM) return true;
  ui.notifications?.warn("Only the GM can modify Ringworld impulse sequencing.");
  return false;
}

async function scheduleAction(
  combat: any,
  combatantId: string,
  kind: ActionKind,
  major: boolean
): Promise<void> {
  if (!(await ensureGmControl())) return;

  const combatant = combat.combatants.get(combatantId);
  if (!combatant) return;

  const state = getImpulseState(combat);
  const currentImpulse = state.currentImpulse;
  const actionRanking = await syncCombatantActionRanking(combatant);
  const encPenalty = getEncumbranceArPenalty(combatant);
  const impulseMod = num(combatant.flags?.[SYSTEM_ID]?.impulseModifier, 0);
  const effectiveAr = Math.max(1, actionRanking + encPenalty);
  const baseDuration = major ? effectiveAr : 1;
  const duration = Math.max(1, baseDuration + impulseMod);
  const completeImpulse = currentImpulse + duration;

  const event: ActionEvent = {
    id: foundry.utils.randomID(),
    actorId: combatant.actor?.id ?? null,
    combatantId,
    kind,
    major,
    startImpulse: currentImpulse,
    completeImpulse
  };

  const queueWithoutCombatant = pruneQueueToCombatants(
    state.queue.filter((entry) => entry.combatantId !== combatantId),
    combat
  );
  queueWithoutCombatant.push(event);

  await setImpulseState(combat, {
    currentImpulse,
    queue: sortQueueByCompletion(queueWithoutCombatant, combat)
  });

  await combatant.update({
    [`flags.${SYSTEM_ID}.pendingEventId`]: event.id,
    [`flags.${SYSTEM_ID}.pendingKind`]: kind,
    [`flags.${SYSTEM_ID}.actionRanking`]: actionRanking,
    [`flags.${SYSTEM_ID}.effectiveActionRanking`]: effectiveAr
  });

  const timingLabel = major
    ? `AR ${actionRanking} + Enc ${encPenalty}${impulseMod ? ` ${impulseMod > 0 ? "+" : ""} Imp ${impulseMod}` : ""}`
    : `Minor 1${impulseMod ? ` ${impulseMod > 0 ? "+" : ""} Imp ${impulseMod}` : ""}`;
  ui.notifications?.info(
    `${combatant.name}: ${actionKindLabel(kind)} completes on impulse ${completeImpulse} (${timingLabel} => ${duration}).`
  );
  refreshImpulseOverlays(combat);
}

async function cancelAction(combat: any, combatantId: string): Promise<void> {
  if (!(await ensureGmControl())) return;

  const combatant = combat.combatants.get(combatantId);
  if (!combatant) return;

  const state = getImpulseState(combat);
  const nextQueue = pruneQueueToCombatants(
    state.queue.filter((entry) => entry.combatantId !== combatantId),
    combat
  );

  await setImpulseState(combat, {
    currentImpulse: state.currentImpulse,
    queue: sortQueueByCompletion(nextQueue, combat)
  });

  await combatant.update({
    [`flags.${SYSTEM_ID}.pendingEventId`]: null,
    [`flags.${SYSTEM_ID}.pendingKind`]: "",
    [`flags.${SYSTEM_ID}.aimState`]: {
      active: false,
      targetId: null,
      sinceImpulse: null
    }
  });
  refreshImpulseOverlays(combat);
}

async function resolveActionEvent(combat: any, event: ActionEvent, impulse: number): Promise<void> {
  const combatant = combat.combatants.get(event.combatantId);
  if (!combatant) return;

  const updates: Record<string, unknown> = {
    [`flags.${SYSTEM_ID}.pendingEventId`]: null,
    [`flags.${SYSTEM_ID}.pendingKind`]: ""
  };

  if (event.kind === "aim") {
    updates[`flags.${SYSTEM_ID}.aimState`] = {
      active: true,
      targetId: event.targetTokenId ?? null,
      sinceImpulse: impulse
    };
  }

  await combatant.update(updates);

  const content = `
    <div class="ringworld-chat-card">
      <h3>Impulse ${impulse} Completion</h3>
      <p><strong>${esc(combatant.name)}</strong> completes <strong>${esc(actionKindLabel(event.kind))}</strong>.</p>
      <p><small>DEX ${getDexForCombatant(combatant)} | AR ${getCombatantActionRanking(combatant)}</small></p>
    </div>
  `;
  await ChatMessage.create({
    user: game.user?.id,
    speaker: ChatMessage.getSpeaker({ actor: combatant.actor ?? undefined }),
    content
  });
}

async function advanceImpulse(combat: any, mode: "next" | "step"): Promise<void> {
  if (!(await ensureGmControl())) return;

  const state = getImpulseState(combat);
  const queue = sortQueueByCompletion(pruneQueueToCombatants(state.queue, combat), combat);
  const current = state.currentImpulse;

  let targetImpulse = current + 1;
  if (mode === "next") {
    const next = queue
      .map((event) => event.completeImpulse)
      .filter((impulse) => impulse >= current)
      .sort((a, b) => a - b)[0];
    if (Number.isFinite(next)) {
      targetImpulse = next;
    }
  }

  const completing = queue.filter((event) => event.completeImpulse === targetImpulse);
  const remaining = queue.filter((event) => event.completeImpulse !== targetImpulse);

  await setImpulseState(combat, {
    currentImpulse: targetImpulse,
    queue: remaining
  });

  const ordered = sortQueueByCompletion(completing, combat);
  for (const event of ordered) {
    await resolveActionEvent(combat, event, targetImpulse);
  }

  if (!ordered.length) {
    ui.notifications?.info(`Impulse advanced to ${targetImpulse}.`);
  }
  refreshImpulseOverlays(combat);
}

async function resetImpulseSequence(combat: any): Promise<void> {
  if (!(await ensureGmControl())) return;

  await setImpulseState(combat, { currentImpulse: 1, queue: [] });

  for (const combatant of combat.combatants) {
    await combatant.update({
      [`flags.${SYSTEM_ID}.pendingEventId`]: null,
      [`flags.${SYSTEM_ID}.pendingKind`]: "",
      [`flags.${SYSTEM_ID}.aimState`]: {
        active: false,
        targetId: null,
        sinceImpulse: null
      },
      [`flags.${SYSTEM_ID}.actionRanking`]: actionRankingFromDex(getDexForCombatant(combatant)),
      [`flags.${SYSTEM_ID}.effectiveActionRanking`]: null,
      [`flags.${SYSTEM_ID}.impulseModifier`]: 0
    });
  }
  refreshImpulseOverlays(combat);
}

function renderImpulsePanel(app: any, htmlLike: JQuery | HTMLElement): void {
  const html = "find" in (htmlLike as any) ? (htmlLike as JQuery) : $(htmlLike);
  if (!html?.length) return;
  html.addClass("ringworld-impulse-mode ringworld-impulse-only");

  const combat = app?.viewed ?? game.combat;
  if (!combat) return;

  const state = getImpulseState(combat);
  const queue = sortQueueByCompletion(pruneQueueToCombatants(state.queue, combat), combat);
  if (queue.length !== state.queue.length) {
    void setImpulseState(combat, { currentImpulse: state.currentImpulse, queue });
  }

  html
    .find(
      ".token-initiative, .combatant-initiative, .initiative, [data-action='rollInitiative'], [data-control='rollInitiative'], .combatant .fa-dice-d20"
    )
    .addClass("rw-hide-initiative");

  html.find(".ringworld-impulse-panel").remove();

  const disabled = game.user?.isGM ? "" : "disabled";
  const rows = combat.combatants.map((combatant: any) => {
    const ar = getCombatantActionRanking(combatant);
    const encPenalty = getEncumbranceArPenalty(combatant);
    const impMod = num(combatant.flags?.[SYSTEM_ID]?.impulseModifier, 0);
    const effAr = Math.max(1, ar + encPenalty);
    const dex = getDexForCombatant(combatant);
    const pending = queue.find((event) => event.combatantId === combatant.id);
    const pendingLabel = pending
      ? `${actionKindLabel(pending.kind)} @ ${pending.completeImpulse}`
      : "Ready";
    const aimState = combatant.flags?.[SYSTEM_ID]?.aimState;
    const aimLabel = aimState?.active ? `Aiming since ${aimState.sinceImpulse}` : "Not aiming";

    const options = MAJOR_ACTION_OPTIONS.map((opt) => {
      const selected = pending?.major && pending?.kind === opt.value ? "selected" : "";
      return `<option value="${opt.value}" ${selected}>${opt.label}</option>`;
    }).join("");
    const minorOptions = MINOR_ACTION_OPTIONS.map((opt) => {
      const selected = !pending?.major && pending?.kind === opt.value ? "selected" : "";
      return `<option value="${opt.value}" ${selected}>${opt.label}</option>`;
    }).join("");

    return `
      <div class="rw-imp-row" data-combatant-id="${combatant.id}">
        <div class="rw-imp-row-head">
          <span class="rw-imp-name">${esc(combatant.name)}</span>
          <span class="rw-imp-meta">DEX ${dex} | AR ${ar} + Enc ${encPenalty} = ${effAr} | Imp Mod ${impMod >= 0 ? `+${impMod}` : impMod} | ${esc(pendingLabel)} | ${esc(aimLabel)}</span>
        </div>
        <div class="rw-imp-row-controls">
          <select class="rw-major-kind" ${disabled}>${options}</select>
          <select class="rw-minor-kind" ${disabled}>${minorOptions}</select>
          <button type="button" class="rw-major-start" ${disabled}>Major</button>
          <button type="button" class="rw-minor-start" ${disabled}>Minor</button>
          <button type="button" class="rw-cancel-start" ${disabled}>Cancel</button>
          <label>Imp Mod <input type="number" class="rw-imp-mod" value="${impMod}" ${disabled} /></label>
          <button type="button" class="rw-save-mods" ${disabled}>Save Mods</button>
        </div>
      </div>
    `;
  }).join("");

  const panel = $(`
    <section class="ringworld-impulse-panel">
      <div class="rw-impulse-top">
        <div class="rw-impulse-clock">Impulse <strong>${state.currentImpulse}</strong></div>
        <div class="rw-impulse-queue">Queued: ${queue.length}</div>
        <div class="rw-impulse-controls">
          <button type="button" class="rw-advance-next" ${disabled}>Next Completion</button>
          <button type="button" class="rw-advance-step" ${disabled}>+1 Impulse</button>
          <button type="button" class="rw-reset-sequence" ${disabled}>Break / Reset</button>
        </div>
      </div>
      <div class="rw-imp-list">${rows}</div>
    </section>
  `);

  html.prepend(panel);

  // Hide all native combat tracker blocks so only Ringworld impulse UI is shown.
  const root = html.get(0);
  if (root) {
    for (const child of Array.from(root.children)) {
      if (!(child as HTMLElement).classList.contains("ringworld-impulse-panel")) {
        (child as HTMLElement).classList.add("rw-hide-core-tracker");
      }
    }
  }

  panel.find(".rw-advance-next").on("click", async (event) => {
    event.preventDefault();
    await advanceImpulse(combat, "next");
  });

  panel.find(".rw-advance-step").on("click", async (event) => {
    event.preventDefault();
    await advanceImpulse(combat, "step");
  });

  panel.find(".rw-reset-sequence").on("click", async (event) => {
    event.preventDefault();
    await resetImpulseSequence(combat);
  });

  panel.find(".rw-major-start").on("click", async (event) => {
    event.preventDefault();
    const row = (event.currentTarget as HTMLElement).closest(".rw-imp-row");
    if (!row) return;
    const combatantId = String(row.getAttribute("data-combatant-id") || "");
    const select = row.querySelector(".rw-major-kind") as HTMLSelectElement | null;
    const kind = String(select?.value || "draw") as MajorActionKind;
    await scheduleAction(combat, combatantId, kind, true);
  });

  panel.find(".rw-minor-start").on("click", async (event) => {
    event.preventDefault();
    const row = (event.currentTarget as HTMLElement).closest(".rw-imp-row");
    if (!row) return;
    const combatantId = String(row.getAttribute("data-combatant-id") || "");
    const select = row.querySelector(".rw-minor-kind") as HTMLSelectElement | null;
    const kind = String(select?.value || "minorCustom") as MinorActionKind;
    await scheduleAction(combat, combatantId, kind, false);
  });

  panel.find(".rw-cancel-start").on("click", async (event) => {
    event.preventDefault();
    const row = (event.currentTarget as HTMLElement).closest(".rw-imp-row");
    if (!row) return;
    const combatantId = String(row.getAttribute("data-combatant-id") || "");
    await cancelAction(combat, combatantId);
  });

  panel.find(".rw-save-mods").on("click", async (event) => {
    event.preventDefault();
    if (!(await ensureGmControl())) return;
    const row = (event.currentTarget as HTMLElement).closest(".rw-imp-row");
    if (!row) return;
    const combatantId = String(row.getAttribute("data-combatant-id") || "");
    const combatant = combat.combatants.get(combatantId);
    if (!combatant) return;

    const impModInput = row.querySelector(".rw-imp-mod") as HTMLInputElement | null;
    const impMod = Math.trunc(num(impModInput?.value, 0));
    await combatant.update({
      [`flags.${SYSTEM_ID}.impulseModifier`]: impMod
    });
  });

  refreshImpulseOverlays(combat);
}

export function initializeImpulseTracker(): void {
  Hooks.on("renderCombatTracker", (app: any, htmlLike: JQuery | HTMLElement) => {
    renderImpulsePanel(app, htmlLike);
  });

  Hooks.on("createCombat", async (combat: any) => {
    await setImpulseState(combat, { currentImpulse: 1, queue: [] });
    refreshImpulseOverlays(combat);
  });

  Hooks.on("createCombatant", async (combatant: any) => {
    await syncCombatantActionRanking(combatant);
    refreshImpulseOverlays(game.combat ?? null);
  });

  Hooks.on("deleteCombatant", async () => {
    refreshImpulseOverlays(game.combat ?? null);
  });

  Hooks.on("updateCombat", (combat: any) => {
    refreshImpulseOverlays(combat ?? game.combat ?? null);
  });

  Hooks.on("deleteCombat", () => {
    refreshImpulseOverlays(null);
  });

  Hooks.on("renderChatLog", () => {
    refreshImpulseOverlays(game.combat ?? null);
  });

  Hooks.on("canvasReady", () => {
    refreshImpulseOverlays(game.combat ?? null);
  });

  Hooks.on("updateActor", (actor: any) => {
    const combat = game.combat;
    if (!combat) return;
    const inCombat = combat.combatants.some((c: any) => c.actor?.id === actor.id);
    if (inCombat) {
      ui.combat?.render(true);
      refreshImpulseOverlays(combat);
    }
  });

  Hooks.on("updateItem", (item: any) => {
    const actor = item?.parent;
    if (!actor) return;
    const combat = game.combat;
    if (!combat) return;
    const inCombat = combat.combatants.some((c: any) => c.actor?.id === actor.id);
    if (inCombat) {
      ui.combat?.render(true);
      refreshImpulseOverlays(combat);
    }
  });
}
