import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "The next question: \"Tell me about a **mistake** you made.\" You don't need a new story. There's a mistake in this one too.",
  "\"I work too much.\" That isn't a mistake, and they've heard it a hundred times. \"The hardware team chose the wrong memory.\" That's somebody **else's**.",
  "\"**I** had planned the cold test for the very end. That's why we found the problem so late.\" That's real, and it's yours.",
  "\"Today, the cold test comes first in all my projects.\" For this question, take the most time for the end: what you've **changed** since then.",
  "They often ask about **colleagues** too: \"Somebody saw it differently. What did you do?\" Then the sheet asks: did they talk to the other person **first**, before anybody else? With numbers? Without blaming anybody?",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".ask", ON);
  tl.addLabel("s1").to(".no", { ...ON, stagger: 0.5 });
  tl.addLabel("s2").to(".no", OFF).to(".mine", ON);
  tl.addLabel("s3").to(".now", ON);
  tl.addLabel("s4").to(".ask, .mine, .now", OFF).to(".sheet", { ...ON, stagger: 0.3 });
};

/** Lesson film: three answers to the question about a mistake, and what counts when it's about colleagues. */
export function AboutAMistake({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 176" label="The question at the top, and below it first two bad answers, then a good one in two parts.">
      <Box x={40} y={8} w={260} name="ask opacity-0">
        A mistake you made?
      </Box>
      <Box x={8} y={62} w={156} tone="danger" name="no opacity-0">
        I work too much
      </Box>
      <Box x={176} y={62} w={156} tone="danger" name="no opacity-0">
        It was hardware
      </Box>
      <Box x={40} y={62} w={260} tone="soft" name="mine opacity-0">
        I planned the cold test last
      </Box>
      <Box x={40} y={112} w={260} tone="accent" name="now opacity-0">
        Today I do it first
      </Box>
      <Txt x={170} y={168} mid bold name="now fill-accent opacity-0">
        Most of the time belongs here
      </Txt>
      <Box x={40} y={8} w={260} name="sheet opacity-0">
        And with colleagues?
      </Box>
      {["Talked to them first?", "With numbers?", "Without blaming?"].map((q, i) => (
        <Txt key={q} x={56} y={72 + i * 34} bold size={15} name="sheet opacity-0">
          {q}
        </Txt>
      ))}
    </Film>
  );
}
