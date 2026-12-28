import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { PageHeader, ProgressBar } from "@/components/ui";
import { usageSummary } from "@/lib/ai/budget";
import { AiStatusBanner } from "@/components/ai-status";
import { aiMode, env } from "@/lib/env";
import { activeSessions } from "@/lib/auth/session";
import { hasRecoveryCode } from "@/lib/auth/credential";
import { LogoutButton } from "./logout-button";
import { OtherDevicesButton } from "./other-devices-button";
import { RecoveryCodeForm } from "./recovery-code-form";
import { ResetProfileButton } from "./reset-profile-button";
import { saveStudyProfileAction } from "./actions";
import { activePlan } from "@/lib/db/queries/plan";
import { DAILY_BUDGET_OPTIONS, DEFAULT_DAILY_MINUTES, weeklyHours } from "@/lib/learning/plan";
import { getRole, ROLES } from "@/lib/learning/readiness";

function deviceLabel(ua: string | null): string {
  if (!ua) return "Unknown device";
  const os = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad/.test(ua)
      ? "iOS"
      : /Mac OS X/.test(ua)
        ? "macOS"
        : /Windows/.test(ua)
          ? "Windows"
          : /Linux/.test(ua)
            ? "Linux"
            : "Other";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Firefox\//.test(ua)
      ? "Firefox"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Browser";
  return `${browser} on ${os}`;
}

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const usage = await usageSummary();
  const mode = aiMode();
  const { current, sessions } = await activeSessions();
  const recovery = await hasRecoveryCode();
  const plan = await activePlan();
  const role = plan ? getRole(plan.role) : null;
  const minutes = plan?.dailyMinutes ?? DEFAULT_DAILY_MINUTES;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Settings" />

      <section className="card" data-testid="study-profile">
        <h2 className="mb-1 flex items-center gap-2 font-semibold">
          <Icon name="target" className="size-5 text-accent" /> Study profile
        </h2>
        <p className="mb-3 text-sm text-muted" data-testid="study-profile-summary">
          {role
            ? `${role.title}, ${minutes} min a day (about ${weeklyHours(minutes)} h a week). Changing the role keeps your progress and start date.`
            : "No plan yet. Saving starts the 90-day plan today with this role and daily time."}
        </p>
        <form key={plan?.id ?? "none"} action={saveStudyProfileAction} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Target role</span>
            <select name="role" defaultValue={role?.slug ?? ROLES[0].slug} className="input min-h-11" data-testid="profile-role">
              {ROLES.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.title}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Daily study time</span>
            <select name="minutes" defaultValue={minutes} className="input min-h-11" data-testid="profile-minutes">
              {DAILY_BUDGET_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m} min a day (about {weeklyHours(m)} h a week)
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn-primary self-start" data-testid="profile-save">
            {plan ? "Save profile" : "Save and start the plan"}
          </button>
        </form>
        {plan && <ResetProfileButton />}
      </section>

      <section className="card">
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <Icon name="sparkles" className="size-5 text-accent" /> AI usage this month
        </h2>
        <AiStatusBanner mode={mode} />
        <div className="mb-2 flex items-baseline justify-between">
          <span className="text-3xl font-bold">${usage.spent.toFixed(2)}</span>
          <span className="text-sm text-muted">of ${usage.budget.toFixed(2)} budget</span>
        </div>
        <ProgressBar value={usage.spent} max={usage.budget} label="AI budget used" />
        <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
          <dt className="text-muted">AI mode</dt>
          <dd className="text-right font-mono text-xs" data-testid="ai-mode">
            {mode}
          </dd>
          <dt className="text-muted">Model</dt>
          <dd className="text-right font-mono text-xs">{env().ANTHROPIC_MODEL}</dd>
        </dl>
        {usage.byFeature.length > 0 && (
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-1 font-medium">Feature</th>
                <th className="py-1 text-right font-medium">Calls</th>
                <th className="py-1 text-right font-medium">Tokens in/out</th>
                <th className="py-1 text-right font-medium">Cost</th>
              </tr>
            </thead>
            <tbody>
              {usage.byFeature.map((f) => (
                <tr key={f.feature} className="border-t border-border">
                  <td className="py-1.5 capitalize">{f.feature}</td>
                  <td className="py-1.5 text-right">{f.calls}</td>
                  <td className="py-1.5 text-right text-xs text-muted">
                    {f.inputTokens.toLocaleString()} / {f.outputTokens.toLocaleString()}
                  </td>
                  <td className="py-1.5 text-right">${f.cost.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card" data-testid="sessions">
        <h2 className="mb-2 font-semibold">Signed-in devices</h2>
        <ul className="divide-y divide-border text-sm">
          {sessions.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-2 py-2">
              <span>
                {deviceLabel(s.userAgent)}
                {s.id === current && <span className="ml-2 rounded bg-accent-soft px-1.5 py-0.5 text-xs text-accent">this device</span>}
              </span>
              <span className="text-xs text-muted">last seen {s.lastSeenAt.toISOString().slice(0, 10)}</span>
            </li>
          ))}
        </ul>
        <OtherDevicesButton others={sessions.length - 1} />
      </section>

      <section className="card" data-testid="password-recovery">
        <h2 className="mb-1 font-semibold">Password recovery</h2>
        <p className="mb-3 text-sm text-muted">
          {recovery
            ? "A recovery code is active. Creating a new one replaces it."
            : "No recovery code yet. Create one so you can reset a forgotten password from the sign-in page."}
        </p>
        <RecoveryCodeForm exists={recovery} />
      </section>

      <section className="card" data-testid="export-data">
        <h2 className="mb-1 flex items-center gap-2 font-semibold">
          <Icon name="download" className="size-5 text-accent" /> Download my data
        </h2>
        <p className="mb-3 text-sm text-muted">
          One JSON file with your progress, notes, flashcards, chats, code, interview practice and plans. It is a copy to keep, not a
          backup: the app cannot restore from it. Work done offline is included once it has synced.
        </p>
        <a href="/api/export" download className="btn-secondary" data-testid="export-link">
          Download JSON
        </a>
      </section>

      <section className="card text-sm text-muted">
        <h2 className="mb-2 font-semibold text-text">About</h2>
        <p>
          Firmware Academy is a private, single-user learning space. Lessons, quizzes and flashcards you generate are stored in your own
          database.
        </p>
      </section>

      <LogoutButton />
    </div>
  );
}
