import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { PageHeader, ProgressBar } from "@/components/ui";
import { usageSummary } from "@/lib/ai/budget";
import { AiStatusBanner } from "@/components/ai-status";
import { aiMode, env } from "@/lib/env";
import { activeSessions } from "@/lib/auth/session";
import { LogoutButton } from "./logout-button";
import { OtherDevicesButton } from "./other-devices-button";

function deviceLabel(ua: string | null): string {
  if (!ua) return "Unknown device";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Other";
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${browser} on ${os}`;
}

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const usage = await usageSummary();
  const mode = aiMode();
  const { current, sessions } = await activeSessions();
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Settings" />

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

      <section className="card text-sm text-muted">
        <h2 className="mb-2 font-semibold text-text">About</h2>
        <p>Firmware Academy is a private, single-user learning space. Lessons, quizzes and flashcards you generate are stored in your own database.</p>
      </section>

      <LogoutButton />
    </div>
  );
}
