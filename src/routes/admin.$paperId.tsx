import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  getPaper,
  upsertAdminPaper,
  type Paper,
  type Question,
} from "@/lib/papers-data";
import { EXAM_CATEGORIES } from "@/lib/exam-config";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Upload,
  FileText,
  Sparkles,
  Loader2,
  CheckCircle2,
  XCircle,
  Circle,
} from "lucide-react";
import { toast } from "sonner";
import { extractQuestionsFromPdf } from "@/lib/pdf-extract.functions";

export const Route = createFileRoute("/admin/$paperId")({
  head: () => ({
    meta: [{ title: "Edit paper — Paper2Test" }, { name: "robots", content: "noindex" }],
  }),
  component: EditPaper,
});

const SUBJECT_MAP: Record<string, string[]> = {
  pgcet: ["Computer Science", "Information Science", "Mechanical", "Civil", "Electronics", "Chemical", "Biotechnology", "MBA", "MCA", "Other"],
  gate: ["Computer Science", "Electronics", "Mechanical", "Civil", "Electrical", "Chemical", "Biotechnology", "Mathematics", "Physics", "Other"],
  neet: ["Biology", "Physics", "Chemistry", "Other"],
  jee: ["Physics", "Chemistry", "Mathematics", "Other"],
  ca: ["Foundation", "Intermediate", "Final", "Other"],
  cuet: ["General", "Domain Subjects", "Languages", "Other"],
  ug: ["Arts", "Science", "Commerce", "Other"],
};

const emptyQuestion = (n: number): Question => ({
  number: n,
  text: "",
  option_a: "",
  option_b: "",
  option_c: "",
  option_d: "",
  correct: "a",
});

type ExtractionStep = {
  label: string;
  status: "pending" | "active" | "done" | "error";
};

function ExtractionProgress({ steps, progress }: { steps: ExtractionStep[]; progress: number }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-5 mt-4">
      <h3 className="font-semibold text-sm mb-4">Extraction Progress</h3>
      <div className="space-y-3">
        {steps.map((step, i) => (
          <div key={i} className="flex items-center gap-3 text-sm">
            {step.status === "done" && <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />}
            {step.status === "active" && <Loader2 className="h-4 w-4 text-primary animate-spin shrink-0" />}
            {step.status === "error" && <XCircle className="h-4 w-4 text-destructive shrink-0" />}
            {step.status === "pending" && <Circle className="h-4 w-4 text-muted-foreground shrink-0" />}
            <span
              className={
                step.status === "done"
                  ? "text-green-700"
                  : step.status === "active"
                  ? "text-foreground font-medium"
                  : step.status === "error"
                  ? "text-destructive"
                  : "text-muted-foreground"
              }
            >
              {step.label}
            </span>
          </div>
        ))}
      </div>
      {steps.some((s) => s.status === "active") && (
        <div className="mt-4">
          <div className="flex justify-between text-xs text-muted-foreground mb-1">
            <span>Processing…</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function EditPaper() {
  const { paperId } = Route.useParams();
  const navigate = useNavigate();
  const [paper, setPaper] = useState<Paper | null | undefined>(undefined);

  useEffect(() => {
    setPaper(getPaper(paperId) ?? null);
  }, [paperId]);

  if (paper === undefined) return null;
  if (paper === null) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <main className="flex-1 mx-auto max-w-xl px-6 py-24 text-center">
          <h1 className="text-2xl font-bold mb-2">Paper not found</h1>
          <Button asChild>
            <Link to="/admin">Back to admin</Link>
          </Button>
        </main>
      </div>
    );
  }
  if (paper.seeded) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <main className="flex-1 mx-auto max-w-xl px-6 py-24 text-center">
          <h1 className="text-2xl font-bold mb-2">Seeded papers are read-only</h1>
          <p className="text-muted-foreground mb-6">
            Create a new paper from the admin to edit content.
          </p>
          <Button asChild>
            <Link to="/admin">Back to admin</Link>
          </Button>
        </main>
      </div>
    );
  }

  return <Editor initial={paper} onExit={() => navigate({ to: "/admin" })} />;
}

function Editor({ initial, onExit }: { initial: Paper; onExit: () => void }) {
  const [p, setP] = useState<Paper>(initial);
  const [extractionSteps, setExtractionSteps] = useState<ExtractionStep[]>([]);
  const [extractProgress, setExtractProgress] = useState(0);
  const [extracting, setExtracting] = useState(false);
  const lastPdfDataRef = useRef<string | null>(null);

  const update = <K extends keyof Paper>(k: K, v: Paper[K]) => setP((s) => ({ ...s, [k]: v }));

  const setExamCategory = (slug: string) => {
    const cat = EXAM_CATEGORIES.find((c) => c.slug === slug);
    if (!cat) return;
    setP((s) => ({
      ...s,
      exam_slug: slug,
      exam_name: cat.name,
      subject: "",
    }));
  };

  const selectedCatSlug = EXAM_CATEGORIES.find((c) => c.slug === p.exam_slug)?.slug ?? "";
  const subjectOptions = SUBJECT_MAP[selectedCatSlug] ?? [];

  const save = (status?: "draft" | "published") => {
    if (!p.title.trim()) return toast.error("Title is required");
    if (!p.exam_name.trim()) return toast.error("Exam category is required");
    if (status === "published" && p.questions.length === 0)
      return toast.error("Add at least one question before publishing");
    const next = { ...p, status: status ?? p.status ?? "draft" };
    upsertAdminPaper(next);
    setP(next);
    toast.success(status === "published" ? "Published!" : "Saved as draft");
  };

  const addQ = () =>
    setP((s) => ({ ...s, questions: [...s.questions, emptyQuestion(s.questions.length + 1)] }));

  const removeQ = (idx: number) =>
    setP((s) => ({
      ...s,
      questions: s.questions
        .filter((_, i) => i !== idx)
        .map((q, i) => ({ ...q, number: i + 1 })),
    }));

  const updateQ = (idx: number, patch: Partial<Question>) =>
    setP((s) => ({
      ...s,
      questions: s.questions.map((q, i) => (i === idx ? { ...q, ...patch } : q)),
    }));

  const fileToDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });

  const runExtraction = async (dataUrl: string) => {
    setExtracting(true);
    setExtractProgress(10);
    setExtractionSteps([
      { label: "Uploading PDF…", status: "done" },
      { label: "Extracting questions…", status: "active" },
      { label: "Saving questions…", status: "pending" },
    ]);

    const progressTimer = setInterval(() => {
      setExtractProgress((prev) => Math.min(prev + 5, 85));
    }, 1500);

    try {
      const res = await extractQuestionsFromPdf({ data: { pdfBase64: dataUrl } });
      clearInterval(progressTimer);
      setExtractProgress(95);
      setExtractionSteps([
        { label: "Uploading PDF…", status: "done" },
        { label: "Extracting questions…", status: "done" },
        { label: "Saving questions…", status: "active" },
      ]);
      await new Promise((r) => setTimeout(r, 600));
      setP((s) => ({ ...s, questions: res.questions }));
      upsertAdminPaper({ ...p, questions: res.questions });
      setExtractProgress(100);
      setExtractionSteps([
        { label: "Upload Complete", status: "done" },
        { label: `Extracted ${res.questions.length} questions`, status: "done" },
        { label: "Questions saved successfully", status: "done" },
      ]);
      toast.success(`Extracted ${res.questions.length} questions`);
    } catch (e) {
      clearInterval(progressTimer);
      setExtractionSteps((prev) =>
        prev.map((s) => (s.status === "active" ? { ...s, status: "error" } : s))
      );
      toast.error(e instanceof Error ? e.message : "Extraction failed");
    } finally {
      setExtracting(false);
    }
  };

  const onPdfUpload = async (file: File) => {
    setExtractionSteps([
      { label: "Uploading PDF…", status: "active" },
      { label: "Extracting questions…", status: "pending" },
      { label: "Saving questions…", status: "pending" },
    ]);
    setExtractProgress(5);
    try {
      const dataUrl = await fileToDataUrl(file);
      update("pdf_url", dataUrl);
      lastPdfDataRef.current = dataUrl;
      await runExtraction(dataUrl);
    } catch {
      toast.error("Could not read PDF file");
      setExtractionSteps([]);
    }
  };

  const reExtract = async () => {
    const src = lastPdfDataRef.current || (p.pdf_url.startsWith("data:") ? p.pdf_url : null);
    if (src) return runExtraction(src);
    if (!p.pdf_url) return toast.error("Upload a PDF first");
    setExtractionSteps([
      { label: "Fetching PDF…", status: "active" },
      { label: "Extracting questions…", status: "pending" },
      { label: "Saving questions…", status: "pending" },
    ]);
    setExtracting(true);
    try {
      const res = await fetch(p.pdf_url);
      if (!res.ok) throw new Error(`Could not fetch PDF (${res.status})`);
      const blob = await res.blob();
      const dataUrl: string = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => reject(r.error);
        r.readAsDataURL(blob);
      });
      await runExtraction(dataUrl);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not fetch PDF");
      setExtractionSteps((prev) =>
        prev.map((s) => (s.status === "active" ? { ...s, status: "error" } : s))
      );
      setExtracting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto max-w-4xl px-4 sm:px-6 py-10 w-full">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div>
            <button
              onClick={onExit}
              className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-2"
            >
              <ArrowLeft className="h-3 w-3" /> Back to admin
            </button>
            <h1 className="text-2xl font-bold">Edit paper</h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">
              {p.status === "published" ? "Published" : "Draft"}
            </Badge>
            <Button variant="outline" onClick={() => save("draft")}>
              <Save className="h-4 w-4 mr-2" /> Save draft
            </Button>
            <Button onClick={() => save("published")}>Publish</Button>
          </div>
        </div>

        {/* Paper Details */}
        <section className="rounded-xl border border-border bg-card p-6 mb-6">
          <h2 className="font-semibold mb-5">Paper Details</h2>
          <div className="grid md:grid-cols-2 gap-4">

            {/* Exam Category */}
            <Field label="Exam Category *">
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={selectedCatSlug}
                onChange={(e) => setExamCategory(e.target.value)}
              >
                <option value="">Select exam…</option>
                {EXAM_CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </Field>

            {/* Year */}
            <Field label="Year *">
              <Input
                type="number"
                value={p.year}
                min={2000}
                max={2100}
                onChange={(e) => update("year", Number(e.target.value) || 0)}
              />
            </Field>

            {/* Paper Title */}
            <div className="md:col-span-2">
              <Field label="Paper Title *">
                <Input
                  value={p.title}
                  placeholder="e.g. PGCET Computer Science 2025"
                  onChange={(e) => update("title", e.target.value)}
                />
              </Field>
            </div>

            {/* Subject / Branch */}
            <Field label="Subject / Branch">
              {subjectOptions.length > 0 ? (
                <select
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={p.subject ?? ""}
                  onChange={(e) => update("subject", e.target.value)}
                >
                  <option value="">Select subject…</option>
                  {subjectOptions.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              ) : (
                <Input
                  value={p.subject ?? ""}
                  placeholder="e.g. Computer Science"
                  onChange={(e) => update("subject", e.target.value)}
                />
              )}
            </Field>

            {/* Paper Code */}
            <Field label="Paper Code (optional)">
              <Input
                value={p.paper_code ?? ""}
                placeholder="e.g. CS-101"
                onChange={(e) => update("paper_code", e.target.value)}
              />
            </Field>

            {/* Stage */}
            <Field label="Stage (optional)">
              <Input
                value={p.stage ?? ""}
                placeholder="e.g. Tier I"
                onChange={(e) => update("stage", e.target.value)}
              />
            </Field>

            {/* Shift */}
            <Field label="Shift (optional)">
              <Input
                value={p.shift ?? ""}
                placeholder="e.g. Shift 1"
                onChange={(e) => update("shift", e.target.value)}
              />
            </Field>

            {/* Duration */}
            <Field label="Duration (minutes)">
              <Input
                type="number"
                value={p.duration_min}
                min={1}
                onChange={(e) => update("duration_min", Number(e.target.value) || 0)}
              />
            </Field>

            {/* Answer key */}
            <Field label="Answer key available">
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={p.answer_key ? "yes" : "no"}
                onChange={(e) => update("answer_key", e.target.value === "yes")}
              >
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </Field>

            {/* Description */}
            <div className="md:col-span-2">
              <Field label="Description">
                <Textarea
                  rows={3}
                  value={p.description}
                  placeholder="Brief description of this paper…"
                  onChange={(e) => update("description", e.target.value)}
                />
              </Field>
            </div>
          </div>
        </section>

        {/* PDF Upload */}
        <section className="rounded-xl border border-border bg-card p-6 mb-6">
          <h2 className="font-semibold mb-1 flex items-center gap-2">
            <FileText className="h-4 w-4" /> Original PDF
          </h2>
          <p className="text-sm text-muted-foreground mb-4">
            Upload a PDF — questions are automatically extracted using AI. No manual extraction needed.
          </p>

          <div className="grid md:grid-cols-[1fr_auto] gap-3 items-end">
            <Field label="PDF URL (or upload below)">
              <Input
                value={p.pdf_url.startsWith("data:") ? "[PDF uploaded — stored locally]" : p.pdf_url}
                disabled={p.pdf_url.startsWith("data:")}
                onChange={(e) => update("pdf_url", e.target.value)}
                placeholder="https://…"
              />
            </Field>
            <label
              className={`inline-flex items-center gap-2 text-sm cursor-pointer rounded-md border border-input bg-background px-3 h-9 hover:bg-secondary transition-colors ${
                extracting ? "opacity-50 pointer-events-none" : ""
              }`}
            >
              <Upload className="h-4 w-4" />
              {p.pdf_url ? "Replace PDF" : "Upload PDF"}
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                disabled={extracting}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onPdfUpload(f);
                }}
              />
            </label>
          </div>

          {p.pdf_url && p.questions.length > 0 && !extracting && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={reExtract}
              disabled={extracting}
            >
              <Sparkles className="h-4 w-4 mr-2" />
              Re-extract questions
            </Button>
          )}

          {extractionSteps.length > 0 && (
            <ExtractionProgress steps={extractionSteps} progress={extractProgress} />
          )}
        </section>

        {/* Questions */}
        <section className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Questions ({p.questions.length})</h2>
            <Button onClick={addQ} size="sm" disabled={extracting}>
              <Plus className="h-4 w-4 mr-1" /> Add question
            </Button>
          </div>

          {extracting && (
            <div className="rounded-md border border-dashed p-8 text-center text-muted-foreground text-sm">
              <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
              Extracting questions from PDF — this can take 20–60 seconds for long papers.
            </div>
          )}

          {!extracting && p.questions.length === 0 && (
            <div className="rounded-md border border-dashed p-8 text-center text-muted-foreground text-sm">
              No questions yet. Upload a PDF to auto-extract, or add them manually.
            </div>
          )}

          {!extracting && (
            <div className="space-y-5">
              {p.questions.map((q, idx) => (
                <div key={idx} className="rounded-lg border border-border p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-medium text-sm">Question {q.number}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive"
                      onClick={() => removeQ(idx)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <Field label="Question text">
                    <Textarea
                      rows={2}
                      value={q.text}
                      onChange={(e) => updateQ(idx, { text: e.target.value })}
                    />
                  </Field>
                  <div className="grid md:grid-cols-2 gap-3 mt-3">
                    {(["a", "b", "c", "d"] as const).map((c) => (
                      <Field key={c} label={`Option ${c.toUpperCase()}`}>
                        <Input
                          value={q[`option_${c}` as const]}
                          onChange={(e) =>
                            updateQ(idx, { [`option_${c}`]: e.target.value } as Partial<Question>)
                          }
                        />
                      </Field>
                    ))}
                  </div>
                  <div className="grid md:grid-cols-[200px_1fr] gap-3 mt-3">
                    <Field label="Correct option">
                      <select
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                        value={q.correct}
                        onChange={(e) =>
                          updateQ(idx, { correct: e.target.value as Question["correct"] })
                        }
                      >
                        <option value="a">A</option>
                        <option value="b">B</option>
                        <option value="c">C</option>
                        <option value="d">D</option>
                      </select>
                    </Field>
                    <Field label="Explanation (optional)">
                      <Textarea
                        rows={2}
                        value={q.explanation ?? ""}
                        onChange={(e) => updateQ(idx, { explanation: e.target.value })}
                      />
                    </Field>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="mt-8 flex justify-end gap-2">
          <Button variant="outline" onClick={() => save("draft")}>
            Save draft
          </Button>
          <Button onClick={() => save("published")}>Publish paper</Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label className="text-xs uppercase text-muted-foreground mb-1.5 block">{label}</Label>
      {children}
    </div>
  );
}
