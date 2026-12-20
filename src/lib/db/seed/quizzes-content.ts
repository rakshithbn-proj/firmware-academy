// Hand-written "lesson check" quizzes, keyed by lesson slug, one file per track in ./quizzes/.
// Each question has exactly one correct choice and an explanation shown after answering. Editing a
// quiz creates a new quiz row on the next seed (old attempts keep pointing at the version they
// answered). Write the correct answer in any position: the seed shuffles choices deterministically.
// See ADR-010.
import type { QuizQuestion } from "../schema";
import { armSocQuizzes } from "./quizzes/arm-soc";
import { automotiveQuizzes } from "./quizzes/automotive";
import { avionicsQuizzes } from "./quizzes/avionics";
import { embeddedCQuizzes } from "./quizzes/embedded-c";
import { embeddedLinuxQuizzes } from "./quizzes/embedded-linux";
import { gpuSemiconductorQuizzes } from "./quizzes/gpu-semiconductor";
import { interviewPrepQuizzes } from "./quizzes/interview-prep";

export const seedQuizzes: Record<string, QuizQuestion[]> = {
  ...embeddedCQuizzes,
  ...armSocQuizzes,
  ...embeddedLinuxQuizzes,
  ...gpuSemiconductorQuizzes,
  ...automotiveQuizzes,
  ...avionicsQuizzes,
  ...interviewPrepQuizzes,
};
