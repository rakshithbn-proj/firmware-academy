import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { dueCards, totalCards } from "@/lib/db/queries/flashcards";
import { AddCardForm } from "./add-card-form";
import { Reviewer } from "./reviewer";

export const metadata: Metadata = { title: "Review" };

export default async function ReviewPage() {
  const [cards, total] = await Promise.all([dueCards(100), totalCards()]);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Review" subtitle={`Spaced repetition · ${total} cards in your deck`} />
      <Reviewer cards={cards} />
      <AddCardForm />
    </div>
  );
}
