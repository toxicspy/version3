import { createFileRoute, Link } from "@tanstack/react-router";
import { type Paper } from "@/lib/papers-data";
import { fetchPublishedPapers } from "@/lib/db";
import { getExamCategory } from "@/lib/exam-config";
import { PageLayout } from "@/components/page-layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState } from "react";
import { Download, BookOpen, ChevronDown, ChevronUp, FileText } from "lucide-react";
import { Link as RouterLink } from "@tanstack/react-router";

export const Route = createFileRoute("/exam/$examSlug")({
  component: ExamPage,
});

function YearSection({ year, papers }: { year: number; papers: Paper[] }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="mb-6">
      <button
        onClick={() => setCollapsed((c) => !c)}
        className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-muted/60 hover:bg-muted transition-colors mb-3 font-semibold text-base"
      >
        <span className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary" />
          {year}
          <span className="text-xs font-normal text-muted-foreground ml-1">
            ({papers.length} paper{papers.length !== 1 ? "s" : ""})
          </span>
        </span>
        {collapsed ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronUp className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      {!collapsed && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {papers.map((paper) => (
            <ExamPaperCard key={paper.id} paper={paper} />
          ))}
        </div>
      )}
    </div>
  );
}

function ExamPaperCard({ paper }: { paper: Paper }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className="text-xs font-medium text-primary uppercase tracking-wide">
          {paper.exam_name} · {paper.year}
        </span>
        {paper.answer_key && (
          <Badge variant="secondary" className="text-[10px] shrink-0">Answer key</Badge>
        )}
      </div>

      <h3 className="font-semibold text-sm leading-snug mb-1">{paper.title}</h3>

      {paper.subject && (
        <p className="text-xs text-muted-foreground mb-1">{paper.subject}</p>
      )}

      <div className="text-xs text-muted-foreground space-y-0.5 mb-4">
        {paper.stage && (
          <p>{paper.stage}{paper.shift ? ` · ${paper.shift}` : ""}</p>
        )}
        <p>{paper.questions.length} questions · {paper.duration_min} min</p>
      </div>

      <div className="mt-auto flex gap-2">
        <Button asChild variant="outline" size="sm" className="flex-1 text-xs">
          <a href={paper.pdf_url} download target="_blank" rel="noreferrer">
            <Download className="mr-1.5 h-3.5 w-3.5" />Download PDF
          </a>
        </Button>
        <Button asChild size="sm" className="flex-1 text-xs">
          <Link to="/test/$paperId" params={{ paperId: paper.id }}>Take Test</Link>
        </Button>
      </div>
    </div>
  );
}

function ExamPage() {
  const { examSlug } = Route.useParams();
  const examCategory = getExamCategory(examSlug);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetchPublishedPapers(examSlug).then((data) => {
      if (alive) { setPapers(data); setLoading(false); }
    });
    return () => { alive = false; };
  }, [examSlug]);

  const papersByYear = papers.reduce<Record<number, Paper[]>>((acc, paper) => {
    if (!acc[paper.year]) acc[paper.year] = [];
    acc[paper.year].push(paper);
    return acc;
  }, {});

  const sortedYears = Object.keys(papersByYear)
    .map(Number)
    .sort((a, b) => b - a);

  const Icon = examCategory?.icon;

  return (
    <PageLayout>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 w-full">
        <nav className="flex items-center gap-1.5 text-xs text-muted-foreground mb-8">
          <RouterLink to="/" className="hover:text-foreground transition-colors">Home</RouterLink>
          <span>/</span>
          <span className="text-foreground font-medium">
            {examCategory?.name ?? examSlug.toUpperCase()}
          </span>
        </nav>

        <div className="flex items-center gap-4 mb-3">
          {Icon && examCategory && (
            <span className={`inline-flex h-12 w-12 items-center justify-center rounded-xl bg-muted ${examCategory.color}`}>
              <Icon className="h-6 w-6" />
            </span>
          )}
          <div>
            <h1 className="text-3xl font-bold">
              {examCategory?.name ?? examSlug.toUpperCase()} Previous Year Question Papers
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Download original PDFs or take the paper as a digital test with instant review.
            </p>
          </div>
        </div>

        <div className="mt-10">
          {loading ? (
            <p className="text-muted-foreground text-sm">Loading papers…</p>
          ) : sortedYears.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-16 text-center">
              <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-4" />
              <h2 className="font-semibold text-lg mb-2">No papers yet</h2>
              <p className="text-muted-foreground text-sm mb-6">
                We haven't added {examCategory?.name ?? examSlug.toUpperCase()} papers yet.
                Check back soon.
              </p>
              <Button asChild variant="outline">
                <RouterLink to="/papers">Browse all papers</RouterLink>
              </Button>
            </div>
          ) : (
            sortedYears.map((year) => (
              <YearSection key={year} year={year} papers={papersByYear[year]} />
            ))
          )}
        </div>
      </div>
    </PageLayout>
  );
}
