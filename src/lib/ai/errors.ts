import { BudgetExceededError } from "./budget";
import { AiRefusalError, AiUnavailableError } from "./client";

/** Map AI failures to a message safe to show the user; rethrow anything unexpected. */
export function aiErrorMessage(err: unknown): string {
  if (err instanceof BudgetExceededError) return `${err.message} Raise AI_MONTHLY_BUDGET_USD to continue.`;
  if (err instanceof AiRefusalError) return err.message;
  if (err instanceof AiUnavailableError) return err.message;
  console.error("[ai] unexpected error", err);
  return "Something went wrong while contacting the AI. Please try again.";
}
