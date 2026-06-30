import { Link } from "@tanstack/react-router";
import type { Paper } from "@/lib/papers-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download } from "lucide-react";

export function PaperCard({ paper }: { paper: Paper }) {
  return (
    <div className="group rounded-xl border border-border bg-card p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="text-xs font-medium text-primary uppercase tracking-wide">
          {paper.exam_name} · {paper.year}
        </div>
        {paper.answer_key && (
          <Badge variant="secondary" className="text-[10px]">Answer key</Badge>
        )}
      </div>
      <h3 className="font-semibold text-lg leading-snug mb-2">{paper.title}</h3>
      <div className="text-sm text-muted-foreground space-y-1 mb-5">
        {paper.stage && <p>Stage: {paper.stage}{paper.shift ? ` · ${paper.shift}` : ""}</p>}
        <p>{paper.questions.length} questions · {paper.duration_min} min</p>
      </div>
      <div className="mt-auto flex gap-2">
        <Button asChild variant="outline" size="sm" className="flex-1">
          <a href={paper.pdf_url} download target="_blank" rel="noreferrer">
            <Download className="mr-2 h-4 w-4" /> Download
          </a>
        </Button>
        <Button asChild size="sm" className="flex-1">
          <Link to="/test/$paperId" params={{ paperId: paper.id }}>Take Test</Link>
        </Button>
      </div>
    </div>
  );
}
