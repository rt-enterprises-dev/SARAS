"use client";
// Minimalist interactive entrance-exam warm-up quiz covering Nepal's four most
// searched entrance tests: BSc CSIT / BIT, CMAT / BBA, IOE Engineering, and CEE Medical.
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { EASE } from "@/components/motion";

type TrackId = "csit" | "cmat" | "ioe" | "cee";

type Question = {
  id: string;
  subject: string;
  prompt: string;
  options: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  explanation: string;
};

const TRACKS: { id: TrackId; label: string; questions: Question[] }[] = [
  {
    id: "csit",
    label: "CSIT / BIT",
    questions: [
      {
        id: "csit-1",
        subject: "Computer Science",
        prompt: "What is the time complexity of binary search on a sorted array of n elements in the worst case?",
        options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
        answer: 1,
        explanation: "Each comparison cuts the remaining search interval in half, reaching at most ⌊log₂ n⌋ + 1 steps.",
      },
      {
        id: "csit-2",
        subject: "Mathematics",
        prompt: "If f(x) = 3x² − 4x + 5, what is the value of the derivative f′(2)?",
        options: ["4", "6", "8", "12"],
        answer: 2,
        explanation: "Differentiating term by term gives f′(x) = 6x − 4. Evaluating at x = 2 yields 6(2) − 4 = 8.",
      },
      {
        id: "csit-3",
        subject: "Digital Logic",
        prompt: "Which binary value equals the decimal number 42?",
        options: ["101000₂", "101010₂", "110010₂", "100110₂"],
        answer: 1,
        explanation: "42 = 32 + 8 + 2 = 2⁵ + 2³ + 2¹, which writes as 101010₂.",
      },
    ],
  },
  {
    id: "cmat",
    label: "CMAT / BBA",
    questions: [
      {
        id: "cmat-1",
        subject: "Quantitative Ability",
        prompt: "A notebook marked at NPR 500 is sold at a 20% discount. What is the selling price?",
        options: ["NPR 380", "NPR 400", "NPR 420", "NPR 450"],
        answer: 1,
        explanation: "A 20% discount equals 0.20 × 500 = NPR 100, so the selling price is 500 − 100 = NPR 400.",
      },
      {
        id: "cmat-2",
        subject: "Verbal Ability",
        prompt: "Choose the word closest in meaning to “lucid”.",
        options: ["Ambiguous", "Clear", "Hesitant", "Rigid"],
        answer: 1,
        explanation: "“Lucid” describes writing, speech, or thought that is expressed clearly and is easy to understand.",
      },
      {
        id: "cmat-3",
        subject: "Logical Reasoning",
        prompt: "Find the next number in the sequence: 3, 7, 15, 31, …",
        options: ["47", "55", "62", "63"],
        answer: 3,
        explanation: "Each term doubles the previous term and adds 1: (31 × 2) + 1 = 63.",
      },
    ],
  },
  {
    id: "ioe",
    label: "IOE",
    questions: [
      {
        id: "ioe-1",
        subject: "Physics",
        prompt: "Two 6 Ω resistors are connected in parallel. What is their equivalent resistance?",
        options: ["1.5 Ω", "3 Ω", "6 Ω", "12 Ω"],
        answer: 1,
        explanation: "1/R = 1/6 + 1/6 = 2/6 = 1/3, giving an equivalent resistance of R = 3 Ω.",
      },
      {
        id: "ioe-2",
        subject: "Mathematics",
        prompt: "What is the value of lim (x → 0) (sin 5x) / x?",
        options: ["0", "1/5", "1", "5"],
        answer: 3,
        explanation: "Rewrite as 5 · (sin 5x)/(5x). Using lim (u → 0) (sin u)/u = 1 gives 5.",
      },
      {
        id: "ioe-3",
        subject: "Chemistry",
        prompt: "What is the hybridization of the central carbon atom in methane (CH₄)?",
        options: ["sp", "sp²", "sp³", "sp³d"],
        answer: 2,
        explanation: "Carbon forms four equivalent sigma bonds in a tetrahedral geometry, corresponding to sp³ hybridization.",
      },
    ],
  },
  {
    id: "cee",
    label: "CEE",
    questions: [
      {
        id: "cee-1",
        subject: "Biology",
        prompt: "Which cellular organelle is the primary site of ATP synthesis via oxidative phosphorylation?",
        options: ["Golgi apparatus", "Lysosome", "Mitochondrion", "Smooth ER"],
        answer: 2,
        explanation: "The electron transport chain and ATP synthase sit on the inner mitochondrial membrane.",
      },
      {
        id: "cee-2",
        subject: "Human Physiology",
        prompt: "Normal oxygen-rich blood returns from the lungs to which chamber of the human heart?",
        options: ["Right atrium", "Right ventricle", "Left atrium", "Left ventricle"],
        answer: 2,
        explanation: "Pulmonary veins carry oxygenated blood from the lungs directly into the left atrium.",
      },
      {
        id: "cee-3",
        subject: "Chemistry",
        prompt: "What is the pH of a 10⁻³ M aqueous solution of HCl at 25 °C?",
        options: ["1", "3", "7", "11"],
        answer: 1,
        explanation: "HCl dissociates completely, so [H⁺] = 10⁻³ M and pH = −log₁₀(10⁻³) = 3.",
      },
    ],
  },
];

const LETTERS = ["A", "B", "C", "D"] as const;

export function PracticeQuiz() {
  const [trackId, setTrackId] = useState<TrackId>("csit");
  const [qIdx, setQIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(0);

  const track = TRACKS.find((t) => t.id === trackId) ?? TRACKS[0];
  const q = track.questions[qIdx];
  const isCorrect = picked === q.answer;

  const switchTrack = (id: TrackId) => {
    setTrackId(id);
    setQIdx(0);
    setPicked(null);
  };

  const choose = (index: number) => {
    if (picked !== null) return;
    setPicked(index);
    setAnswered((a) => a + 1);
    if (index === q.answer) setScore((s) => s + 1);
  };

  const next = () => {
    setPicked(null);
    setQIdx((i) => (i + 1) % track.questions.length);
  };

  return (
    <div className="rounded-[22px] border border-black/[0.08] bg-white p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="tab-bar" role="tablist" aria-label="Entrance stream">
          {TRACKS.map((t) => {
            const active = t.id === trackId;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchTrack(t.id)}
                className="tab-pill !px-3 !py-1.5 !text-[12px]"
                data-active={active}
              >
                {active && (
                  <motion.span
                    layoutId="practice-track-pill"
                    className="absolute inset-0 -z-10 rounded-[9px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                {t.label}
              </button>
            );
          })}
        </div>
        <span className="text-[12px] font-medium text-[#6e7178] tabular-nums">
          {answered > 0 ? `Score ${score}/${answered}` : `Question ${qIdx + 1} of ${track.questions.length}`}
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={q.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25, ease: EASE }}
          className="mt-6"
        >
          <p className="text-[11.5px] font-medium text-[#86868b]">
            {q.subject} · {qIdx + 1}/{track.questions.length}
          </p>
          <h3 className="mt-2 text-[17px] font-semibold leading-[1.38] tracking-[-0.015em] text-[#16181d]">
            {q.prompt}
          </h3>

          <div className="mt-5 grid gap-2.5">
            {q.options.map((opt, idx) => {
              const selected = picked === idx;
              const right = idx === q.answer;
              let style = "border-black/[0.08] bg-[#fbfbfd] text-[#16181d] hover:border-black/[0.22] hover:bg-white";
              if (picked !== null) {
                if (right) {
                  style = "border-[#1a7a45] bg-[#1a7a45]/[0.07] text-[#135c33]";
                } else if (selected) {
                  style = "border-[#c92a2a] bg-[#c92a2a]/[0.06] text-[#9b1c1c]";
                } else {
                  style = "border-black/[0.05] bg-[#fbfbfd] text-[#86868b]";
                }
              }
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => choose(idx)}
                  disabled={picked !== null}
                  className={`flex items-center gap-3 rounded-[12px] border px-4 py-3 text-left text-[14px] font-medium transition-colors ${style}`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                      picked !== null && right
                        ? "bg-[#1a7a45] text-white"
                        : picked !== null && selected
                          ? "bg-[#c92a2a] text-white"
                          : "bg-black/[0.06] text-[#424245]"
                    }`}
                  >
                    {LETTERS[idx]}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence initial={false}>
            {picked !== null && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25, ease: EASE }}
                className="overflow-hidden"
              >
                <div className="mt-4 flex flex-col justify-between gap-3 rounded-[12px] bg-[#f5f4f0] px-4 py-3.5 sm:flex-row sm:items-center">
                  <p className="text-[13px] leading-relaxed text-[#424245]">
                    <span className="font-semibold text-[#16181d]">{isCorrect ? "Correct. " : "Not quite. "}</span>
                    {q.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={next}
                    className="btn btn-primary shrink-0 !min-h-[36px] !px-4 !text-[13px]"
                  >
                    Next ›
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
