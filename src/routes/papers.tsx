import { createFileRoute } from "@tanstack/react-router";
import { type Paper } from "@/lib/papers-data";
import { fetchPublishedPapers } from "@/lib/db";
import { PageLayout } from "@/components/page-layout";
import { PaperCard } from "@/components/paper-card";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/papers")({
  head: () => ({
    meta: [
      { title: "Sample Papers — Paper2Test" },
      { name: "description", content: "Browse all previous-year sample papers available as PDF and as digital online tests." },
      { property: "og:title", content: "Sample Papers — Paper2Test" },
    ],
  }),
  component: PapersList,
});

function PapersList() {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetchPublishedPapers().then((data) => {
      if (alive) { setPapers(data); setLoading(false); }
    });
    return () => { alive = false; };
  }, []);

  return (
    <PageLayout>
      <div className="mx-auto max-w-6xl px-6 py-12 w-full">
        <h1 className="text-3xl font-bold mb-2">Sample papers</h1>
        <p className="text-muted-foreground mb-8">
          Real previous-year papers, digitized into online tests with instant review.
        </p>
        {loading ? (
          <p className="text-muted-foreground text-sm">Loading papers…</p>
        ) : papers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
            No sample papers available yet. Please check back soon.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {papers.map((p) => (
              <PaperCard key={p.id} paper={p} />
            ))}
          </div>
        )}
      </div>
    </PageLayout>
  );
}
