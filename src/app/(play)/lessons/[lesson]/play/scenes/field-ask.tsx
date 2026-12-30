import { Pick } from "./pick";

const ASKED = [
  { label: "How long must it last?", answer: "2 years", decides: "the power", says: "Nobody wants to change batteries in a field. This is the **hardest** wish, so you calculate it next." },
  { label: "How often is a value needed?", answer: "every 10 minutes", decides: "how long it sleeps", says: "In between, everything can be switched off. Once a second would be a completely different design." },
  { label: "How far is it to the farm?", answer: "2 km", decides: "which radio", says: "Wi-Fi doesn't reach that far. You need a slow radio with a **long range**." },
  { label: "How many sensors?", answer: "10,000", decides: "price and updates", says: "Nobody can visit 10,000 sensors. New programs have to come **by radio**, and every cent counts." },
];

/** Four questions for the interviewer, and what each answer decides. */
export function AskFirst() {
  return (
    <Pick
      id="ask"
      options={ASKED.map(({ label, answer, decides, says }) => ({
        label,
        says,
        rows: [
          { name: "Answer", value: answer },
          { name: "It decides", value: decides },
        ],
      }))}
    />
  );
}
