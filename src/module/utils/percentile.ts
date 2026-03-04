import { evaluateRollWithDice } from "./dice";

export type PercentileOutcome = "special" | "success" | "failure" | "fumble";

export interface PercentileResult {
  roll: number;
  target: number;
  outcome: PercentileOutcome;
  isSuccess: boolean;
  isSpecial: boolean;
  isFumble: boolean;
}

export async function rollPercentile(target: number): Promise<PercentileResult> {
  const roll = await evaluateRollWithDice("1d100");
  return classifyPercentile(roll.total ?? 0, target);
}

export function classifyPercentile(roll: number, target: number): PercentileResult {
  const cleanTarget = Math.max(0, Math.floor(Number(target) || 0));
  const specialThreshold = Math.max(1, Math.floor(cleanTarget / 5));
  const fumbleThreshold = cleanTarget >= 50 ? 100 : 96;

  const isSuccess = roll <= cleanTarget;
  const isSpecial = isSuccess && roll <= specialThreshold;
  const isFumble = !isSuccess && roll >= fumbleThreshold;

  let outcome: PercentileOutcome = "failure";
  if (isFumble) outcome = "fumble";
  else if (isSpecial) outcome = "special";
  else if (isSuccess) outcome = "success";

  return {
    roll,
    target: cleanTarget,
    outcome,
    isSuccess,
    isSpecial,
    isFumble
  };
}

export function outcomeLabel(outcome: PercentileOutcome): string {
  switch (outcome) {
    case "special":
      return "Special Success";
    case "success":
      return "Success";
    case "fumble":
      return "Fumble";
    default:
      return "Failure";
  }
}
