import { createFileRoute, Link } from "@tanstack/react-router";
import { getAttempt, scoreAttempt, type Attempt, type Paper } from "@/lib/papers-data";
import { fetchPaper, fetchAttemptFromDb } from "@/lib/db";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, MinusCircle } from "lucide-react";

export const Route = createFileRoute("/result/$attemptId")({
  head: () => ({
    meta: [
      { title: "Test Result — Paper2Test" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Result,
});

type Filter = "all" | "wrong" | "unanswered" | "correct";
type ResultData = { attempt: Attempt; paper: Paper; score: ReturnType<typeof scoreAttempt> };

function Result() {
  const { attemptId } = Route.useParams();
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<ResultData | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    let alive = true;

    async function load() {
      // 1. Try localStorage first (fast, supports older attempts)
      const storedAttempt = getAttempt(attemptId);
      if (storedAttempt) {
        const paper = await fetchPaper(storedAttempt.paperId);
        if (paper && alive) {
          setData({ attempt: storedAttempt, paper, score: scoreAttempt(storedAttempt, paper) });
          setReady(true);
          return;
        }
      }

      // 2. Fall back to Supabase (for attempts made on other devices / after clearing storage)
      const fromDb = await fetchAttemptFromDb(attemptId);
      if (alive) {
        setData(fromDb);
        setReady(true);
      }
    }

    load();
    return () => { alive = false; };
  }, [attemptId]);

  if (!ready) return null;

  if (!data) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <main className="flex-1 mx-auto max-w-xl px-6 py-24 text-center">
          <h1 className="text-2xl font-bold mb-2">Attempt not found</h1>
          <p className="text-muted-foreground mb-6">
            We couldn&apos;t find this attempt. It may have expired or been taken on a different device.
          </p>
          <Button asChild><Link to="/papers">Browse papers</Link></Button>
        </main>
      </div>
    );
  }

  const { paper, attempt, score } = data;

  const filtered = paper.questions.filter((q) => {
    const a = attempt.answers[q.number];
    if (filter === "all") return true;
    if (filter === "unanswered") return !a;
    if (filter === "correct") return a === q.correct;
    if (filter === "wrong") return a && a !== q.correct;
    return true;
  });

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto max-w-4xl px-6 py-12 w-full">
        {/* Summary */}
        <div className="rounded-2xl border border-border bg-card p-8 mb-8">
          <div className="text-sm text-primary font-medium uppercase tracking-wide">Result</div>
          <h1 className="text-2xl md:text-3xl font-bold mt-1 mb-2">{paper.title}</h1>
          <p className="text-muted-foreground mb-6">Review the wrong and unanswered questions below.</p>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <Stat label="Score" value={`${score.correct} / ${score.total}`} accent />
            <Stat label="Correct" value={String(score.correct)} />
            <Stat label="Wrong" value={String(score.wrong)} />
            <Stat label="Unanswered" value={String(score.unanswered)} />
            <Stat label="Percentage" value={`${score.percentage}%`} />
          </div>

          <div className="mt-6 flex gap-2 flex-wrap">
            <Button asChild variant="outline">
              <Link to="/papers/$paperId" params={{ paperId: paper.id }}>Back to paper</Link>
            </Button>
            <Button asChild>
              <Link to="/test/$paperId" params={{ paperId: paper.id }}>Retake test</Link>
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 mb-6 flex-wrap">
          {(["all", "wrong", "unanswered", "correct"] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-sm px-3 py-1.5 rounded-md border transition-colors ${
                filter === f
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border hover:bg-secondary"
              }`}
            >
              {f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        {/* Question review */}
        <div className="space-y-4">
          {filtered.map((q) => {
            const userAns = attempt.answers[q.number];
            const isCorrect = userAns === q.correct;
            const isUnanswered = !userAns;
            const tone = isUnanswered ? "border-amber-300" : isCorrect ? "border-green-300" : "border-red-300";
            return (
              <article key={q.number} className={`rounded-xl border-2 bg-card p-6 ${tone}`}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm text-muted-foreground">Question {q.number}</span>
                  <StatusBadge kind={isUnanswered ? "unanswered" : isCorrect ? "correct" : "wrong"} />
                </div>
                <p className="font-medium mb-4">{q.text}</p>
                <div className="space-y-2 mb-4">
                  {(["a", "b", "c", "d"] as const).map((c) => {
                    const label = q[`option_${c}` as const];
                    const isUser = userAns === c;
                    const isRight = q.correct === c;
                    let cls = "border-border";
                    if (isRight) cls = "border-green-500 bg-green-50";
                    else if (isUser && !isRight) cls = "border-red-500 bg-red-50";
                    return (
                      <div key={c} className={`rounded-md border px-3 py-2 text-sm flex items-center gap-3 ${cls}`}>
                        <span className="font-semibold w-5">{c.toUpperCase()}.</span>
                        <span className="flex-1">{label}</span>
                        {isRight && <span className="text-xs font-medium text-green-700">Correct</span>}
                        {isUser && !isRight && <span className="text-xs font-medium text-red-700">Your answer</span>}
                      </div>
                    );
                  })}
                </div>
                {q.explanation && (
                  <details className="rounded-md bg-secondary/60 p-3 text-sm">
                    <summary className="cursor-pointer font-medium">Explanation</summary>
                    <p className="mt-2 text-muted-foreground">{q.explanation}</p>
                  </details>
                )}
              </article>
            );
          })}
          {filtered.length === 0 && (
            <div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground">
              No questions match this filter.
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-lg p-4 ${accent ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
      <div className={`text-xs uppercase ${accent ? "opacity-80" : "text-muted-foreground"}`}>{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </div>
  );
}

function StatusBadge({ kind }: { kind: "correct" | "wrong" | "unanswered" }) {
  const map = {
    correct: { Icon: CheckCircle2, text: "Correct", cls: "bg-green-100 text-green-800" },
    wrong: { Icon: XCircle, text: "Wrong", cls: "bg-red-100 text-red-800" },
    unanswered: { Icon: MinusCircle, text: "Unanswered", cls: "bg-amber-100 text-amber-800" },
  } as const;
  const { Icon, text, cls } = map[kind];
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded ${cls}`}>
      <Icon className="h-3 w-3" /> {text}
    </span>
  );
}
