import type { Metadata } from "next";
import { AiStatusBanner } from "@/components/ai-status";
import { PageHeader } from "@/components/ui";
import { aiMode } from "@/lib/env";
import { DebugForm } from "./debug-form";

export const metadata: Metadata = { title: "Debugging assistant" };

export default function DebugPage() {
  const mode = aiMode();
  return (
    <>
      <PageHeader
        title="Debugging assistant"
        subtitle="Paste a HardFault register dump, a kernel oops or a log. The app decodes it, links the lessons that explain it, and can ask the AI for causes and next steps."
        back={{ href: "/more", label: "More" }}
      />
      <AiStatusBanner mode={mode} />
      <DebugForm aiEnabled={mode !== "off"} mock={mode === "mock"} />
    </>
  );
}
