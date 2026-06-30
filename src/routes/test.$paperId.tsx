import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { getPaper, saveAttempt, type Attempt, type Paper } from "@/lib/papers-data";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useState } from "react";
import { Clock, Flag } from "lucide-react";

export const Route = createFileRoute("/test/$paperId")({
  head: () => ({
    meta: [
      { title: "Test — Paper2Test" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: ({ error, reset }) => (
    <div className="p-12 text-center">
      <p>{error.message}</p>
      <Button onClick={reset}>Retry</Button>
    </div>
  ),
  component: TestGate,
});

type Choice = "a" | "b" | "c" | "d";

function TestGate() {
  const { paperId } = Route.useParams();
  const [paper, setPaper] = useState<Paper | null | undefined>(undefined);
  useEffect(() => setPaper(getPaper(paperId) ?? null), [paperId]);
  if (paper === undefined) return null;
  if (paper === null)
    return (
      <div className="p-12 text-center">
        Paper not found. <Link to="/papers" className="underline">Browse papers</Link>
      </div>
    );
  return <TestRunner paper={paper} />;
}

function TestRunner({ paper }: { paper: Paper }) {
  const navigate = useNavigate();
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<number, Choice | null>>({});
  const [marked, setMarked] = useState<Record<number, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(paper.duration_min * 60);
  const [submitting, setSubmitting] = useState(false);


  const q = paper.questions[current];

  const submit = useMemo(
    () => () => {
      if (submitting) return;
      setSubmitting(true);
      const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const attempt: Attempt = {
        id,
        paperId: paper.id,
        answers,
        submittedAt: Date.now(),
      };
      saveAttempt(attempt);
      navigate({ to: "/result/$attemptId", params: { attemptId: id } });
    },
    [answers, navigate, paper.id, submitting],
  );

  useEffect(() => {
    const t = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(t);
          submit();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [submit]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  const select = (c: Choice) => setAnswers((a) => ({ ...a, [q.number]: c }));
  const clear = () => setAnswers((a) => ({ ...a, [q.number]: null }));
  const toggleMark = () => setMarked((m) => ({ ...m, [q.number]: !m[q.number] }));

  const statusOf = (num: number) => {
    const a = answers[num];
    const m = marked[num];
    if (m && a) return "bg-violet-500 text-white";
    if (m) return "bg-amber-400 text-white";
    if (a) return "bg-green-500 text-white";
    return "bg-secondary text-secondary-foreground";
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-30">
        <div className="mx-auto max-w-7xl px-6 py-3 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground truncate">{paper.exam_name}</div>
            <div className="font-semibold truncate">{paper.title}</div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-md bg-secondary px-3 py-1.5 text-sm font-mono">
              <Clock className="h-4 w-4" />
              {mm}:{ss}
            </div>
            <Button onClick={submit} disabled={submitting}>Submit Test</Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl w-full px-6 py-6 grid lg:grid-cols-[1fr_280px] gap-6 flex-1">
        {/* Question panel */}
        <main className="rounded-xl border border-border bg-card p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">
              Question {q.number}{" "}
              <span className="text-muted-foreground font-normal">/ {paper.questions.length}</span>
            </h2>
            <button
              onClick={toggleMark}
              className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded ${
                marked[q.number] ? "bg-amber-100 text-amber-800" : "text-muted-foreground hover:bg-secondary"
              }`}
            >
              <Flag className="h-3 w-3" /> {marked[q.number] ? "Marked" : "Mark for review"}
            </button>
          </div>
          <p className="text-base mb-6 leading-relaxed">{q.text}</p>
          <div className="space-y-2 mb-6">
            {(["a", "b", "c", "d"] as const).map((c) => {
              const label = q[`option_${c}` as const];
              const selected = answers[q.number] === c;
              return (
                <button
                  key={c}
                  onClick={() => select(c)}
                  className={`w-full text-left rounded-lg border px-4 py-3 transition-colors flex items-start gap-3 ${
                    selected
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-secondary/50"
                  }`}
                >
                  <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    selected ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
                  }`}>{c.toUpperCase()}</span>
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-2 justify-between border-t border-border pt-4">
            <div className="flex gap-2">
              <Button variant="outline" onClick={clear} disabled={!answers[q.number]}>
                Clear response
              </Button>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setCurrent((i) => Math.max(0, i - 1))}
                disabled={current === 0}
              >
                Previous
              </Button>
              <Button
                onClick={() => setCurrent((i) => Math.min(paper.questions.length - 1, i + 1))}
                disabled={current === paper.questions.length - 1}
              >
                Next
              </Button>
            </div>
          </div>
        </main>

        {/* Navigator */}
        <aside className="rounded-xl border border-border bg-card p-4 h-fit lg:sticky lg:top-20">
          <div className="text-sm font-semibold mb-3">Questions</div>
          <div className="grid grid-cols-5 gap-2">
            {paper.questions.map((qq: { number: number }, i: number) => (
              <button
                key={qq.number}
                onClick={() => setCurrent(i)}
                className={`h-9 w-9 rounded-md text-sm font-medium ${statusOf(qq.number)} ${
                  i === current ? "ring-2 ring-primary ring-offset-2 ring-offset-card" : ""
                }`}
              >
                {qq.number}
              </button>
            ))}
          </div>
          <div className="mt-4 space-y-1 text-xs text-muted-foreground">
            <Legend color="bg-green-500" label="Answered" />
            <Legend color="bg-amber-400" label="Marked" />
            <Legend color="bg-violet-500" label="Answered + marked" />
            <Legend color="bg-secondary border border-border" label="Not visited / cleared" />
          </div>
          <Button asChild variant="ghost" className="w-full mt-4 text-xs">
            <Link to="/papers/$paperId" params={{ paperId: paper.id }}>Exit test</Link>
          </Button>
        </aside>
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`inline-block h-3 w-3 rounded ${color}`} />
      <span>{label}</span>
    </div>
  );
}
