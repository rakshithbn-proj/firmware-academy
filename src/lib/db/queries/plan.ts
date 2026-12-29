import "server-only";
import { requireSession } from "@/lib/auth/session";
import { and, desc, eq, gte } from "drizzle-orm";
import { drills, getDrill } from "@/lib/learning/drill-bank";
import { getScenario } from "@/lib/learning/design-scenarios";
import { type DailyBudget, DEPTH_START_WEEK, orderDepth, planDay, type PlanItem, schedule, todayPlan, weekOf } from "@/lib/learning/plan";
import { getRole, readinessReport } from "@/lib/learning/readiness";
import { lessonHref } from "@/lib/play";
import { isoDay } from "@/lib/learning/streak";
import { db } from "../client";
import {
  designSessions,
  drillAttempts,
  exerciseSubmissions,
  exercises,
  interviewSimulations,
  lessonProgress,
  lessons,
  studyPlans,
} from "../schema";
import { dueCount } from "./flashcards";
import { answerEvidence, attemptEvidence } from "./interview";

export async function activePlan() {
  await requireSession();
  const [row] = await db().select().from(studyPlans).orderBy(desc(studyPlans.id)).limit(1);
  return row ?? null;
}

export async function startPlan(roleSlug: string, now = new Date(), dailyMinutes?: DailyBudget) {
  await requireSession();
  const role = getRole(roleSlug);
  const [row] = await db()
    .insert(studyPlans)
    .values({ role: role.slug, startedOn: isoDay(now), ...(dailyMinutes ? { dailyMinutes } : {}) })
    .returning({ id: studyPlans.id });
  return row.id;
}

export type ItemView = PlanItem & { title: string; href: string; done: boolean; detail?: string };

/** The active plan with today's position, weeks and completion state of every item. */
export async function planView(now = new Date()) {
  await requireSession();
  const plan = await activePlan();
  if (!plan) return null;
  const role = getRole(plan.role);
  const day = planDay(plan.startedOn, isoDay(now));
  const week = weekOf(day);
  const since = new Date(`${plan.startedOn}T00:00:00Z`);

  const [attempts, answers] = await Promise.all([attemptEvidence(now), answerEvidence(now)]);
  const report = readinessReport(drills, attempts, answers, role, now);

  // Freeze the depth order when phase 2 starts, from readiness at that moment.
  let depthOrder = plan.depthOrder;
  const provisional = !depthOrder;
  if (!depthOrder) {
    const order = orderDepth(role, report.categories);
    if (week >= DEPTH_START_WEEK) {
      await db().update(studyPlans).set({ depthOrder: order }).where(eq(studyPlans.id, plan.id));
      depthOrder = order;
    } else depthOrder = order;
  }

  const [lessonRows, solved, drillRows, designRows, loops] = await Promise.all([
    db()
      .select({ slug: lessons.slug, title: lessons.title, status: lessonProgress.status })
      .from(lessons)
      .leftJoin(lessonProgress, eq(lessonProgress.lessonId, lessons.id)),
    db()
      .selectDistinct({ slug: exercises.slug, title: exercises.title })
      .from(exerciseSubmissions)
      .innerJoin(exercises, eq(exerciseSubmissions.exerciseId, exercises.id))
      .where(eq(exerciseSubmissions.status, "passed")),
    db()
      .select({ slug: drillAttempts.drillSlug, mode: drillAttempts.mode, score: drillAttempts.score })
      .from(drillAttempts)
      .where(gte(drillAttempts.startedAt, since)),
    db()
      .select({ slug: designSessions.scenarioSlug })
      .from(designSessions)
      .where(and(gte(designSessions.startedAt, since), eq(designSessions.status, "submitted"))),
    db().select({ id: interviewSimulations.id }).from(interviewSimulations).where(gte(interviewSimulations.startedAt, since)),
  ]);
  const lessonInfo = new Map(lessonRows.map((r) => [r.slug, r]));
  const exerciseTitles = new Map(
    (await db().select({ slug: exercises.slug, title: exercises.title }).from(exercises)).map((r) => [r.slug, r.title]),
  );
  const solvedSet = new Set(solved.map((r) => r.slug));
  const bestTimed = new Map<string, number>();
  for (const r of drillRows)
    if (r.mode === "timed" && r.score !== null) bestTimed.set(r.slug, Math.max(bestTimed.get(r.slug) ?? 0, r.score));
  const designDone = new Set(designRows.map((r) => r.slug));

  // Weakest: scored drills under 70 %, lowest first (ties broken by bank order).
  const weakest = drills
    .map((d) => ({ d, s: report.stats.get(d.slug)?.score }))
    .filter((x): x is { d: (typeof drills)[number]; s: number } => typeof x.s === "number" && x.s < 0.7)
    .sort((a, b) => a.s - b.s);

  let loopBudget = loops.length; // loops done since start, consumed in week order
  const view = (item: PlanItem): ItemView[] => {
    switch (item.kind) {
      case "lesson": {
        const l = lessonInfo.get(item.slug);
        const done = l?.status === "completed";
        return [{ ...item, title: l?.title ?? item.slug, href: lessonHref(item.slug, done), done }];
      }
      case "exercise":
        return [
          { ...item, title: exerciseTitles.get(item.slug) ?? item.slug, href: `/exercises/${item.slug}`, done: solvedSet.has(item.slug) },
        ];
      case "drill": {
        const d = getDrill(item.slug);
        const best = bestTimed.get(item.slug);
        return [
          {
            ...item,
            title: d?.title ?? item.slug,
            href: `/interview#cat-${d?.category ?? ""}`,
            done: best !== undefined,
            detail: best !== undefined ? `best timed ${Math.round(100 * best)}%` : "timed attempt",
          },
        ];
      }
      case "scenario":
        return [
          {
            ...item,
            title: getScenario(item.slug)?.title ?? item.slug,
            href: "/studio",
            done: designDone.has(item.slug),
            detail: "Design Studio, 45 or 60 min",
          },
        ];
      case "loop": {
        const done = Math.min(item.count, loopBudget);
        loopBudget -= done;
        return [
          {
            ...item,
            title: `${item.count} mock interview loop${item.count > 1 ? "s" : ""}`,
            href: `/interview?role=${role.slug}`,
            done: done >= item.count,
            detail: `${done}/${item.count} started`,
          },
        ];
      }
      case "weakest":
        return [
          {
            ...item,
            title: `Retake your ${item.count} weakest drills`,
            href: "/interview",
            done: false,
            detail: weakest.length
              ? weakest
                  .slice(0, item.count)
                  .map((x) => `${x.d.title} (${Math.round(100 * x.s)}%)`)
                  .join(" · ")
              : "No drill under 70 % yet",
          },
        ];
    }
  };

  const weeks = schedule(depthOrder).map((w, i) => {
    const items = w.items.flatMap(view);
    return { ...w, number: i + 1, items, done: items.filter((x) => x.done).length };
  });
  return { plan, role, day, week, weeks, provisional: provisional && week < DEPTH_START_WEEK, report };
}

/** Set the active plan's daily time budget (minutes). No-op without a plan. */
export async function setDailyMinutes(minutes: DailyBudget) {
  await requireSession();
  const plan = await activePlan();
  if (!plan) return false;
  await db().update(studyPlans).set({ dailyMinutes: minutes }).where(eq(studyPlans.id, plan.id));
  return true;
}

/** Today's list from the active plan and the due cards, within the plan's daily budget (PW-14). */
export async function todayView(now = new Date()) {
  await requireSession();
  const [v, due] = await Promise.all([planView(now), dueCount(now)]);
  if (!v) return null;
  const today = todayPlan({ weeks: v.weeks, day: v.day, dueCards: due, budgetMinutes: v.plan.dailyMinutes });
  return { ...today, day: v.day, week: v.week, role: v.role };
}

/**
 * The study profile (PW-37): target role and daily budget of the active plan. Changing the role keeps
 * the start date and progress; a depth order already frozen at week 5 stays frozen (ADR-028).
 * Without a plan, saving the profile starts one.
 */
export async function saveStudyProfile(roleSlug: string, dailyMinutes: DailyBudget, now = new Date()) {
  await requireSession();
  const role = getRole(roleSlug);
  const plan = await activePlan();
  if (!plan) {
    await startPlan(role.slug, now, dailyMinutes);
    return "started" as const;
  }
  await db().update(studyPlans).set({ role: role.slug, dailyMinutes }).where(eq(studyPlans.id, plan.id));
  return "updated" as const;
}

/**
 * Remove the study profile: role, daily time, start date and depth order. Every plan row goes, not only the
 * active one, or an older plan would become active again. Learning progress lives elsewhere and stays.
 */
export async function resetStudyProfile() {
  await requireSession();
  await db().delete(studyPlans);
}
