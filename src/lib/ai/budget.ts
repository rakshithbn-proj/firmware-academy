import "server-only";
import { desc, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { aiUsage } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { costUsd, type UsageTokens } from "./pricing";

export class BudgetExceededError extends Error {
  constructor(
    public spent: number,
    public budget: number,
  ) {
    super(`Monthly AI budget reached ($${spent.toFixed(2)} of $${budget.toFixed(2)}).`);
    this.name = "BudgetExceededError";
  }
}

export function monthStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export async function monthToDateSpend(now = new Date()): Promise<number> {
  const [row] = await db()
    .select({ total: sql<string>`COALESCE(SUM(${aiUsage.costUsd}), 0)` })
    .from(aiUsage)
    .where(gte(aiUsage.createdAt, monthStart(now)));
  return Number(row?.total ?? 0);
}

export async function assertWithinBudget(now = new Date()) {
  const budget = env().AI_MONTHLY_BUDGET_USD;
  const spent = await monthToDateSpend(now);
  if (spent >= budget) throw new BudgetExceededError(spent, budget);
}

export async function recordUsage(entry: {
  feature: string;
  model: string;
  usage: UsageTokens;
  mocked: boolean;
  stopReason?: string | null;
}) {
  const cost = entry.mocked ? 0 : costUsd(entry.model, entry.usage);
  await db()
    .insert(aiUsage)
    .values({
      feature: entry.feature,
      model: entry.model,
      inputTokens: entry.usage.inputTokens,
      outputTokens: entry.usage.outputTokens,
      cacheReadTokens: entry.usage.cacheReadTokens ?? 0,
      cacheWriteTokens: entry.usage.cacheWriteTokens ?? 0,
      costUsd: cost,
      mocked: entry.mocked,
      stopReason: entry.stopReason ?? null,
    });
  return cost;
}

export async function usageSummary(now = new Date()) {
  const since = monthStart(now);
  const byFeature = await db()
    .select({
      feature: aiUsage.feature,
      calls: sql<number>`COUNT(*)::int`,
      cost: sql<string>`COALESCE(SUM(${aiUsage.costUsd}), 0)`,
      inputTokens: sql<number>`COALESCE(SUM(${aiUsage.inputTokens}), 0)::int`,
      outputTokens: sql<number>`COALESCE(SUM(${aiUsage.outputTokens}), 0)::int`,
    })
    .from(aiUsage)
    .where(gte(aiUsage.createdAt, since))
    .groupBy(aiUsage.feature);
  const recent = await db().select().from(aiUsage).orderBy(desc(aiUsage.id)).limit(10);
  const spent = byFeature.reduce((s, r) => s + Number(r.cost), 0);
  return {
    spent,
    budget: env().AI_MONTHLY_BUDGET_USD,
    byFeature: byFeature.map((r) => ({ ...r, cost: Number(r.cost) })),
    recent,
  };
}
