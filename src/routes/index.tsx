import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { getPublishedPapers, type Paper } from "@/lib/papers-data";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { PaperCard } from "@/components/paper-card";
import { FileText, MonitorPlay, ListChecks } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>) => ({
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Paper2Test — Turn previous-year papers into online mock tests" },
      {
        name: "description",
        content:
          "Practice previous-year exam papers as digital MCQ tests. Download original PDFs or attempt them online and review every mistake instantly.",
      },
      { property: "og:title", content: "Paper2Test — Online mock tests from real papers" },
      {
        property: "og:description",
        content: "Practice SSC, PGCET and more previous-year papers as online tests with instant review.",
      },
    ],
  }),
  component: Home,
});

function Home() {
  const { error } = Route.useSearch();
  const navigate = useNavigate();
  const [papers, setPapers] = useState<Paper[]>([]);
  useEffect(() => setPapers(getPublishedPapers()), []);
  useEffect(() => {
    if (error === "admin_only") {
      toast.error("Access denied — admin only area.");
      navigate({ to: "/", search: {}, replace: true });
    }
  }, [error, navigate]);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-6 pt-20 pb-16 text-center">
          <div className="inline-block rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground mb-6">
            Practice. Submit. Review.
          </div>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-6 text-balance">
            Turn previous-year papers into online mock tests
          </h1>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground mb-8">
            We&apos;ve seeded real previous-year question papers. Download the original PDF or
            attempt the same paper as a digital MCQ test — then get instant analysis of where you
            went wrong.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <Link to="/papers">Browse Sample Papers</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/papers/$paperId" params={{ paperId: "ssc-cgl-2023-tier1-s3" }}>
                Try SSC Sample
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/papers/$paperId" params={{ paperId: "karnataka-pgcet-mba-2025" }}>
                Try PGCET Sample
              </Link>
            </Button>
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="text-3xl font-bold text-center mb-12">How it works</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { n: 1, icon: FileText, t: "Open a sample paper", d: "Pick from our seeded library of real previous-year papers." },
              { n: 2, icon: MonitorPlay, t: "Download or take the test", d: "Read the original PDF, or attempt the paper as a digital MCQ test." },
              { n: 3, icon: ListChecks, t: "Submit and review", d: "Instantly see your score and review every wrong or unanswered question." },
            ].map(({ n, icon: Icon, t, d }) => (
              <div key={n} className="rounded-xl border border-border bg-card p-6">
                <div className="flex items-center gap-3 mb-3">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-medium text-muted-foreground">Step {n}</span>
                </div>
                <h3 className="font-semibold text-lg mb-1">{t}</h3>
                <p className="text-sm text-muted-foreground">{d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Sample papers showcase */}
        <section className="mx-auto max-w-6xl px-6 py-16">
          <div className="flex items-end justify-between mb-8">
            <div>
              <h2 className="text-3xl font-bold">Sample papers</h2>
              <p className="text-muted-foreground mt-1">Hand-picked previous-year papers, ready to attempt.</p>
            </div>
            <Button asChild variant="ghost">
              <Link to="/papers">View all →</Link>
            </Button>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            {papers.map((p) => (
              <PaperCard key={p.id} paper={p} />
            ))}
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="text-3xl font-bold text-center mb-12">Built for serious practice</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {[
              ["Original PDF access", "Every paper retains its original downloadable PDF."],
              ["Digital MCQ test mode", "Attempt papers in a focused, exam-style interface."],
              ["Answer review & mistake analysis", "See your selection vs. the correct answer with explanations."],
              ["Multiple paper formats", "Parser supports A./B./C./D., (1)(2)(3)(4), and more."],
              ["Future-ready architecture", "Designed to scale to many more seeded papers."],
              ["Instant scoring", "Get correct, wrong, unanswered counts and percentage."],
            ].map(([t, d]) => (
              <div key={t} className="rounded-xl border border-border bg-card p-5">
                <h3 className="font-semibold mb-1">{t}</h3>
                <p className="text-sm text-muted-foreground">{d}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
