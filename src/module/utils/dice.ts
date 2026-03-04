export async function showDiceSoNice(roll: Roll): Promise<void> {
  const dice3d = (game as any)?.dice3d;
  if (!dice3d?.showForRoll) return;

  try {
    await dice3d.showForRoll(roll, game.user, true, null, false);
  } catch (_error) {
    // Ignore Dice So Nice integration failures and continue normal flow.
  }
}

export async function evaluateRollWithDice(formula: string): Promise<Roll> {
  const roll = await new Roll(formula).evaluate();
  await showDiceSoNice(roll as any);
  return roll as any;
}
