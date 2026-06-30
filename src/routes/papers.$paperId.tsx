import { createFileRoute, Link } from "@tanstack/react-router";
import { getPaper, type Paper } from "@/lib/papers-data";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, PlayCircle, FileText, CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/papers/$paperId")({
  head: () => ({
    meta: [
      { title: "Paper — Paper2Test" },
      { name: "description", content: "Download the original PDF or attempt this paper as a digital MCQ test with instant review." },
    ],
  }),
  errorComponent: ({ error, reset }) => (
    <div className="p-12 text-center">
      <p className="mb-4">{error.message}</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  ),
  component: PaperDetail,
});

function PaperDetail() {
  const { paperId } = Route.useParams();
  const [paper, setPaper] = useState<Paper | null | undefined>(undefined);
  useEffect(() => setPaper(getPaper(paperId) ?? null), [paperId]);

  if (paper === undefined) return null;
  if (paper === null) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <main className="flex-1 mx-auto max-w-2xl px-6 py-24 text-center">
          <h1 className="text-3xl font-bold mb-2">Paper not found</h1>
          <p className="text-muted-foreground mb-6">This paper isn&apos;t in our library.</p>
          <Button asChild><Link to="/papers">Browse all papers</Link></Button>
        </main>
      </div>
    );
  }



  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto max-w-5xl px-6 py-12 w-full">
        <Link to="/papers" className="text-sm text-muted-foreground hover:text-foreground">
          ← All papers
        </Link>
        <div className="mt-4 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="text-sm font-medium text-primary uppercase tracking-wide mb-2">
              {paper.exam_name} · {paper.year}
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-2">{paper.title}</h1>
            <p className="text-muted-foreground max-w-2xl">{paper.description}</p>
          </div>
          {paper.answer_key && (
            <Badge variant="secondary" className="gap-1">
              <CheckCircle2 className="h-3 w-3" /> Answer key available
            </Badge>
          )}
        </div>

        {/* Metadata grid */}
        <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            ["Exam", paper.exam_name],
            ["Year", String(paper.year)],
            ...(paper.stage ? [["Stage", paper.stage] as [string, string]] : []),
            ...(paper.shift ? [["Shift", paper.shift] as [string, string]] : []),
            ["Questions", String(paper.questions.length)],
            ["Duration", `${paper.duration_min} min`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-border bg-card p-4">
              <div className="text-xs uppercase text-muted-foreground">{k}</div>
              <div className="mt-1 font-semibold">{v}</div>
            </div>
          ))}
        </div>

        {/* PDF + Test sections */}
        <div className="mt-8 grid md:grid-cols-2 gap-6">
          <section className="rounded-xl border border-border bg-card p-6">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="h-5 w-5 text-primary" />
              <h2 className="font-semibold">Original PDF</h2>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Read the original question paper exactly as it was released.
            </p>
            <Button asChild className="w-full">
              <a href={paper.pdf_url} target="_blank" rel="noreferrer">
                <Download className="h-4 w-4 mr-2" /> Download PDF
              </a>
            </Button>
          </section>

          <section className="rounded-xl border border-border bg-card p-6">
            <div className="flex items-center gap-2 mb-2">
              <PlayCircle className="h-5 w-5 text-primary" />
              <h2 className="font-semibold">Digital test</h2>
            </div>
            <p className="text-sm text-muted-foreground mb-1">
              {paper.questions.length} questions extracted. Explanations available.
            </p>
            <p className="text-xs text-muted-foreground mb-4">
              This paper has been converted into a digital test format.
            </p>
            <Button asChild className="w-full">
              <Link to="/test/$paperId" params={{ paperId: paper.id }}>Take Test</Link>
            </Button>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
