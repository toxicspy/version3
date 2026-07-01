import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  adminGetAllPapers,
  adminDeletePaper,
  adminUpsertPaper,
  adminTogglePublish,
  adminSeedDemoPapers,
} from "@/lib/admin-db.functions";
import { isDbReady } from "@/lib/db";
import { type Paper } from "@/lib/papers-data";
import { adminLogout } from "@/lib/admin-auth.functions";
import { EXAM_CATEGORIES } from "@/lib/exam-config";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState, useMemo } from "react";
import {
  Pencil,
  Trash2,
  Plus,
  ExternalLink,
  LogOut,
  ChevronDown,
  ChevronRight,
  Download,
  BookOpen,
  FileText,
  HelpCircle,
  BarChart2,
  Users,
  Search,
  X,
  AlertTriangle,
  Loader2,
  Sparkles,
  Database,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Copy, Check } from "lucide-react";

// ─── Full schema SQL embedded so admins can copy it without leaving the page ──
const SCHEMA_SQL = `-- Paper2Test — Complete Supabase Schema
-- Run this once in your Supabase project SQL editor.
-- Safe to re-run: all statements use IF NOT EXISTS / ON CONFLICT DO NOTHING.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS exams (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT        NOT NULL,
  slug        TEXT        UNIQUE NOT NULL,
  icon        TEXT,
  description TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subjects (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id     UUID        NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  name        TEXT        NOT NULL,
  slug        TEXT        NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (exam_id, slug)
);

CREATE TABLE IF NOT EXISTS papers (
  id                  TEXT        PRIMARY KEY,
  exam_id             UUID        NOT NULL REFERENCES exams(id) ON DELETE RESTRICT,
  subject_id          UUID        REFERENCES subjects(id) ON DELETE SET NULL,
  title               TEXT        NOT NULL,
  slug                TEXT,
  year                INT         NOT NULL,
  stage               TEXT,
  shift               TEXT,
  paper_code          TEXT,
  duration_min        INT         NOT NULL DEFAULT 30,
  description         TEXT        NOT NULL DEFAULT '',
  answer_key_available BOOLEAN    NOT NULL DEFAULT FALSE,
  pdf_url             TEXT        NOT NULL DEFAULT '',
  pdf_storage_path    TEXT,
  pdf_file_name       TEXT,
  total_questions     INT         NOT NULL DEFAULT 0,
  extraction_status   TEXT        NOT NULL DEFAULT 'none',
  published           BOOLEAN     NOT NULL DEFAULT FALSE,
  seeded              BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS questions (
  id              UUID  PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id        TEXT  NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  question_number INT   NOT NULL,
  question_text   TEXT  NOT NULL,
  option_a        TEXT  NOT NULL,
  option_b        TEXT  NOT NULL,
  option_c        TEXT  NOT NULL,
  option_d        TEXT  NOT NULL,
  option_e        TEXT,
  correct_option  TEXT  NOT NULL,
  explanation     TEXT,
  marks           NUMERIC DEFAULT 1,
  negative_marks  NUMERIC DEFAULT 0,
  source          TEXT,
  UNIQUE (paper_id, question_number)
);

CREATE TABLE IF NOT EXISTS user_attempts (
  id              TEXT        PRIMARY KEY,
  paper_id        TEXT        REFERENCES papers(id) ON DELETE SET NULL,
  score           INT         NOT NULL DEFAULT 0,
  percentage      NUMERIC     NOT NULL DEFAULT 0,
  total_questions INT         NOT NULL DEFAULT 0,
  correct_answers INT         NOT NULL DEFAULT 0,
  wrong_answers   INT         NOT NULL DEFAULT 0,
  unanswered      INT         NOT NULL DEFAULT 0,
  started_at      TIMESTAMPTZ DEFAULT NOW(),
  submitted_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_answers (
  id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id      TEXT    NOT NULL REFERENCES user_attempts(id) ON DELETE CASCADE,
  question_number INT     NOT NULL,
  selected_option TEXT,
  is_correct      BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (attempt_id, question_number)
);

CREATE INDEX IF NOT EXISTS idx_papers_exam_id    ON papers(exam_id);
CREATE INDEX IF NOT EXISTS idx_papers_published  ON papers(published);
CREATE INDEX IF NOT EXISTS idx_papers_year       ON papers(year DESC);
CREATE INDEX IF NOT EXISTS idx_questions_paper   ON questions(paper_id, question_number);
CREATE INDEX IF NOT EXISTS idx_subjects_exam     ON subjects(exam_id);
CREATE INDEX IF NOT EXISTS idx_answers_attempt   ON user_answers(attempt_id);

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS \$\$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
\$\$;

DROP TRIGGER IF EXISTS papers_updated_at ON papers;
CREATE TRIGGER papers_updated_at
  BEFORE UPDATE ON papers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE exams           ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects        ENABLE ROW LEVEL SECURITY;
ALTER TABLE papers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions       ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_attempts   ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_answers    ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read exams"  ON exams;
CREATE POLICY "Public read exams"  ON exams FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin all exams"    ON exams;
CREATE POLICY "Admin all exams"    ON exams USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Public read subjects"  ON subjects;
CREATE POLICY "Public read subjects"  ON subjects FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin all subjects"    ON subjects;
CREATE POLICY "Admin all subjects"    ON subjects USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Public read published papers" ON papers;
CREATE POLICY "Public read published papers" ON papers FOR SELECT USING (published = true);
DROP POLICY IF EXISTS "Admin all papers"     ON papers;
CREATE POLICY "Admin all papers"     ON papers USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Public read questions"  ON questions;
CREATE POLICY "Public read questions"  ON questions FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin all questions"    ON questions;
CREATE POLICY "Admin all questions"    ON questions USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Public insert attempts" ON user_attempts;
CREATE POLICY "Public insert attempts" ON user_attempts FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Public read attempts"   ON user_attempts;
CREATE POLICY "Public read attempts"   ON user_attempts FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public insert answers"  ON user_answers;
CREATE POLICY "Public insert answers"  ON user_answers FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Public read answers"    ON user_answers;
CREATE POLICY "Public read answers"    ON user_answers FOR SELECT USING (true);

INSERT INTO exams (name, slug, description) VALUES
  ('NEET',  'neet',  'National Eligibility cum Entrance Test'),
  ('JEE',   'jee',   'Joint Entrance Examination'),
  ('CUET',  'cuet',  'Common University Entrance Test'),
  ('CAT',   'cat',   'Common Admission Test for MBA'),
  ('NDA',   'nda',   'National Defence Academy Examination'),
  ('CLAT',  'clat',  'Common Law Admission Test'),
  ('UG',    'ug',    'Undergraduate entrance examinations'),
  ('CA',    'ca',    'Chartered Accountancy examinations'),
  ('GATE',  'gate',  'Graduate Aptitude Test in Engineering'),
  ('PGCET', 'pgcet', 'Post Graduate Common Entrance Test'),
  ('SSC',   'ssc',   'Staff Selection Commission examinations')
ON CONFLICT (slug) DO NOTHING;`;

function DbSetupBanner({ onReady }: { onReady: () => void }) {
  const [showSql, setShowSql] = useState(false);
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SCHEMA_SQL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Clipboard unavailable — select all text in the box and copy manually.");
    }
  };

  const handleCheck = async () => {
    setChecking(true);
    const ready = await isDbReady();
    setChecking(false);
    if (ready) {
      onReady();
    } else {
      toast.error("Tables still not found — paste and run the SQL first, then try again.");
    }
  };

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 mb-8">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold text-amber-900 mb-1">Database not set up yet</h2>
          <p className="text-sm text-amber-800 mb-4">
            The Supabase tables don't exist yet. Follow these steps to get started:
          </p>

          <ol className="text-sm text-amber-800 space-y-2 mb-4 list-none">
            <li className="flex gap-2">
              <span className="font-bold text-amber-600 shrink-0">1.</span>
              <span>
                Click{" "}
                <button
                  onClick={() => setShowSql((s) => !s)}
                  className="font-semibold underline underline-offset-2"
                >
                  {showSql ? "Hide SQL ↑" : "Show SQL to copy →"}
                </button>
              </span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-amber-600 shrink-0">2.</span>
              <span>
                Open your{" "}
                <a
                  href="https://supabase.com/dashboard/project/_/sql/new"
                  target="_blank"
                  rel="noreferrer"
                  className="underline font-medium"
                >
                  Supabase SQL Editor ↗
                </a>
              </span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-amber-600 shrink-0">3.</span>
              <span>Paste the SQL and click <strong>Run</strong></span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-amber-600 shrink-0">4.</span>
              <span>Come back and click <strong>Check again</strong> below</span>
            </li>
          </ol>

          {showSql && (
            <div className="mb-4 relative">
              <div className="flex items-center justify-between bg-amber-900 text-amber-100 text-xs px-3 py-1.5 rounded-t-lg">
                <span className="font-mono">supabase/schema.sql</span>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-2 py-1 rounded hover:bg-amber-700 transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy all
                    </>
                  )}
                </button>
              </div>
              <pre className="bg-amber-950 text-amber-100 text-[11px] leading-relaxed p-4 rounded-b-lg overflow-x-auto max-h-72 overflow-y-auto font-mono whitespace-pre">
                {SCHEMA_SQL}
              </pre>
            </div>
          )}

          <Button
            size="sm"
            variant="outline"
            className="border-amber-400 text-amber-800 hover:bg-amber-100"
            onClick={handleCheck}
            disabled={checking}
          >
            {checking ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Database className="h-4 w-4 mr-2" />
            )}
            Check again
          </Button>
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Admin — Paper2Test" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminHome,
});

function StatCard({
  icon: Icon,
  label,
  value,
  color = "text-primary",
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  color?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 flex items-center gap-4">
      <span className={`inline-flex h-10 w-10 items-center justify-center rounded-lg bg-muted ${color}`}>
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-2xl font-bold leading-none">{value}</p>
        <p className="text-xs text-muted-foreground mt-1">{label}</p>
      </div>
    </div>
  );
}

function PaperRow({
  paper,
  onDelete,
  onTogglePublish,
}: {
  paper: Paper;
  onDelete: (p: Paper) => void;
  onTogglePublish: (p: Paper) => void;
}) {
  const isPublished = paper.status !== "draft";
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-sm truncate">{paper.title}</span>
          {paper.seeded && (
            <Badge variant="secondary" className="text-[10px] shrink-0">Seeded</Badge>
          )}
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0 ${
              isPublished ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"
            }`}
          >
            {isPublished ? "Published" : "Draft"}
          </span>
        </div>
        <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground flex-wrap">
          {paper.subject && <span>{paper.subject}</span>}
          {paper.paper_code && <span>Code: {paper.paper_code}</span>}
          {paper.stage && <span>{paper.stage}</span>}
          {paper.shift && <span>{paper.shift}</span>}
          <span>{paper.questions.length} questions · {paper.duration_min} min</span>
          {paper.uploaded_at && (
            <span>Added {new Date(paper.uploaded_at).toLocaleDateString()}</span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <Button asChild variant="ghost" size="sm" title="Preview paper">
          <Link to="/papers/$paperId" params={{ paperId: paper.id }} target="_blank">
            <ExternalLink className="h-4 w-4" />
          </Link>
        </Button>
        {paper.pdf_url && !paper.pdf_url.startsWith("data:") && (
          <Button asChild variant="ghost" size="sm" title="Download PDF">
            <a href={paper.pdf_url} download target="_blank" rel="noreferrer">
              <Download className="h-4 w-4" />
            </a>
          </Button>
        )}
        {!paper.seeded && (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onTogglePublish(paper)}
              className="text-xs px-2"
              title={isPublished ? "Unpublish" : "Publish"}
            >
              {isPublished ? "Unpublish" : "Publish"}
            </Button>
            <Button asChild variant="ghost" size="sm" title="Edit paper">
              <Link to="/admin/$paperId" params={{ paperId: paper.id }}>
                <Pencil className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDelete(paper)}
              className="text-destructive"
              title="Delete paper"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function ExamTree({
  papers,
  onDelete,
  onTogglePublish,
}: {
  papers: Paper[];
  onDelete: (p: Paper) => void;
  onTogglePublish: (p: Paper) => void;
}) {
  const [openExams, setOpenExams] = useState<Record<string, boolean>>({});
  const [openYears, setOpenYears] = useState<Record<string, boolean>>({});

  const grouped = useMemo(() => {
    const map: Record<string, Record<number, Paper[]>> = {};
    for (const cat of EXAM_CATEGORIES) {
      // With Supabase, exam_slug exactly matches the exam's slug in the DB
      const catPapers = papers.filter((p) => p.exam_slug === cat.slug);
      if (catPapers.length === 0) continue;
      map[cat.slug] = {};
      for (const p of catPapers) {
        if (!map[cat.slug][p.year]) map[cat.slug][p.year] = [];
        map[cat.slug][p.year].push(p);
      }
    }
    // Papers whose exam_slug doesn't match any known category
    const otherPapers = papers.filter(
      (p) => !EXAM_CATEGORIES.some((cat) => p.exam_slug === cat.slug),
    );
    if (otherPapers.length > 0) {
      map["other"] = {};
      for (const p of otherPapers) {
        if (!map["other"][p.year]) map["other"][p.year] = [];
        map["other"][p.year].push(p);
      }
    }
    return map;
  }, [papers]);

  if (Object.keys(grouped).length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
        <FileText className="h-8 w-8 mx-auto mb-3 opacity-40" />
        <p className="font-medium mb-1">No papers yet</p>
        <p className="text-sm">Click <strong>New paper</strong> to add the first one.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {Object.entries(grouped).map(([slug, yearMap]) => {
        const cat = EXAM_CATEGORIES.find((c) => c.slug === slug);
        const Icon = cat?.icon ?? BookOpen;
        const totalPapers = Object.values(yearMap).flat().length;
        const examOpen = openExams[slug] ?? true;
        const sortedYears = Object.keys(yearMap).map(Number).sort((a, b) => b - a);

        return (
          <div key={slug} className="rounded-xl border border-border overflow-hidden">
            <button
              className="w-full flex items-center gap-3 px-4 py-3 bg-muted/40 hover:bg-muted/70 transition-colors text-left"
              onClick={() => setOpenExams((e) => ({ ...e, [slug]: !examOpen }))}
            >
              <Icon className={`h-4 w-4 shrink-0 ${cat?.color ?? "text-primary"}`} />
              <span className="font-semibold flex-1">{cat?.name ?? slug.toUpperCase()}</span>
              <span className="text-xs text-muted-foreground mr-2">
                {totalPapers} paper{totalPapers !== 1 ? "s" : ""}
              </span>
              {examOpen ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              )}
            </button>

            {examOpen && (
              <div className="divide-y divide-border">
                {sortedYears.map((year) => {
                  const yearKey = `${slug}-${year}`;
                  const yearOpen = openYears[yearKey] ?? true;
                  const yPapers = yearMap[year];
                  return (
                    <div key={year}>
                      <button
                        className="w-full flex items-center gap-2 px-6 py-2 hover:bg-muted/30 transition-colors text-left text-sm"
                        onClick={() => setOpenYears((y) => ({ ...y, [yearKey]: !yearOpen }))}
                      >
                        <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="font-medium flex-1">{year}</span>
                        <span className="text-xs text-muted-foreground mr-2">
                          {yPapers.length} paper{yPapers.length !== 1 ? "s" : ""}
                        </span>
                        {yearOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                      </button>

                      {yearOpen && (
                        <div className="px-6 pb-3 space-y-2">
                          {yPapers.map((p) => (
                            <PaperRow
                              key={p.id}
                              paper={p}
                              onDelete={onDelete}
                              onTogglePublish={onTogglePublish}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function AdminHome() {
  const navigate = useNavigate();
  const router = useRouter();
  const logout = useServerFn(adminLogout);
  const getAllPapers = useServerFn(adminGetAllPapers);
  const deletePaper = useServerFn(adminDeletePaper);
  const upsertPaper = useServerFn(adminUpsertPaper);
  const togglePublishFn = useServerFn(adminTogglePublish);
  const seedDemos = useServerFn(adminSeedDemoPapers);

  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbReady, setDbReady] = useState<boolean | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [search, setSearch] = useState("");
  const [filterExam, setFilterExam] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  const loadPapers = async () => {
    setLoading(true);
    try {
      const data = await getAllPapers({});
      setPapers(data);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load papers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    isDbReady().then((ready) => {
      setDbReady(ready);
      if (ready) loadPapers();
      else setLoading(false);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onLogout = async () => {
    await logout({});
    await router.invalidate();
    navigate({ to: "/admin/login" });
  };

  const stats = useMemo(() => {
    const totalExams = new Set(papers.map((p) => p.exam_slug)).size;
    const totalQuestions = papers.reduce((s, p) => s + p.questions.length, 0);
    return {
      totalExams,
      totalPapers: papers.length,
      totalPdfs: papers.filter((p) => p.pdf_url && !p.pdf_url.startsWith("data:")).length,
      totalQuestions,
      published: papers.filter((p) => p.status !== "draft").length,
      drafts: papers.filter((p) => p.status === "draft").length,
    };
  }, [papers]);

  const availableYears = useMemo(
    () => [...new Set(papers.map((p) => p.year))].sort((a, b) => b - a),
    [papers],
  );

  const filteredPapers = useMemo(() => {
    return papers.filter((p) => {
      if (search) {
        const q = search.toLowerCase();
        if (
          !p.title.toLowerCase().includes(q) &&
          !p.exam_name.toLowerCase().includes(q) &&
          !(p.subject?.toLowerCase().includes(q)) &&
          !(p.paper_code?.toLowerCase().includes(q))
        )
          return false;
      }
      if (filterExam && p.exam_slug !== filterExam) return false;
      if (filterYear && p.year !== Number(filterYear)) return false;
      if (filterStatus) {
        const isPublished = p.status !== "draft";
        if (filterStatus === "published" && !isPublished) return false;
        if (filterStatus === "draft" && isPublished) return false;
      }
      return true;
    });
  }, [papers, search, filterExam, filterYear, filterStatus]);

  const hasFilters = search || filterExam || filterYear || filterStatus;

  const createDraft = async () => {
    const id = `paper_${Date.now().toString(36)}`;
    const draft: Paper = {
      id,
      title: "Untitled paper",
      exam_name: "",
      exam_slug: "",
      year: new Date().getFullYear(),
      duration_min: 60,
      answer_key: true,
      pdf_url: "",
      description: "",
      questions: [],
      status: "draft",
      uploaded_at: Date.now(),
    };
    try {
      await upsertPaper({ data: draft });
      navigate({ to: "/admin/$paperId", params: { paperId: id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create paper");
    }
  };

  const onDelete = async (p: Paper) => {
    if (p.seeded) return;
    if (!confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
    try {
      await deletePaper({ data: p.id });
      setPapers((prev) => prev.filter((x) => x.id !== p.id));
      toast.success("Paper deleted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    }
  };

  const togglePublish = async (p: Paper) => {
    if (p.seeded) return;
    const publish = p.status !== "published";
    try {
      await togglePublishFn({ data: { id: p.id, publish } });
      setPapers((prev) =>
        prev.map((x) => (x.id === p.id ? { ...x, status: publish ? "published" : "draft" } : x)),
      );
      toast.success(publish ? "Paper published" : "Paper unpublished");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Toggle failed");
    }
  };

  const handleSeedDemos = async () => {
    if (!confirm("Seed the two demo papers (SSC CGL + PGCET MBA) into Supabase? This is safe to run multiple times.")) return;
    setSeeding(true);
    try {
      await seedDemos({});
      toast.success("Demo papers seeded! Reloading…");
      await loadPapers();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Seeding failed");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto max-w-6xl px-4 sm:px-6 py-10 w-full">
        <div className="flex items-end justify-between mb-8 flex-wrap gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-primary font-medium mb-1">Admin Dashboard</div>
            <h1 className="text-3xl font-bold">Manage Papers</h1>
            <p className="text-muted-foreground mt-1">Organize, publish, and track all exam papers.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onLogout}>
              <LogOut className="h-4 w-4 mr-2" /> Sign out
            </Button>
            <Button onClick={createDraft} disabled={!dbReady}>
              <Plus className="h-4 w-4 mr-2" /> New paper
            </Button>
          </div>
        </div>

        {/* DB not ready banner */}
        {dbReady === false && (
          <DbSetupBanner onReady={() => { setDbReady(true); loadPapers(); }} />
        )}

        {/* DB ready — seed demo banner (shown when DB is ready but no papers exist) */}
        {dbReady === true && papers.length === 0 && !loading && (
          <div className="rounded-xl border border-border bg-muted/30 p-6 mb-8">
            <div className="flex items-start gap-3">
              <Sparkles className="h-5 w-5 text-primary mt-0.5 shrink-0" />
              <div>
                <h2 className="font-semibold mb-1">No papers yet</h2>
                <p className="text-sm text-muted-foreground mb-3">
                  Seed the two built-in demo papers (SSC CGL 2023 + PGCET MBA 2025) to get started,
                  or click <strong>New paper</strong> to add your own.
                </p>
                <Button size="sm" onClick={handleSeedDemos} disabled={seeding}>
                  {seeding ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
                  Seed demo papers
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Stats */}
        {dbReady && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mb-10">
            <StatCard icon={BookOpen} label="Total Exams" value={stats.totalExams} color="text-blue-500" />
            <StatCard icon={FileText} label="Total Papers" value={stats.totalPapers} color="text-purple-500" />
            <StatCard icon={HelpCircle} label="Questions Extracted" value={stats.totalQuestions} color="text-green-600" />
            <StatCard icon={FileText} label="Published" value={stats.published} color="text-green-600" />
            <StatCard icon={FileText} label="Drafts" value={stats.drafts} color="text-amber-500" />
            <StatCard icon={Download} label="PDFs Linked" value={stats.totalPdfs} color="text-sky-500" />
            <StatCard icon={BarChart2} label="Attempts" value="—" color="text-orange-500" />
            <StatCard icon={Users} label="Total Users" value="—" color="text-rose-500" />
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-3 text-muted-foreground py-12 justify-center">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading papers from Supabase…
          </div>
        )}

        {!loading && dbReady && papers.length > 0 && (
          <>
            {/* Seed demo button (always available at top when papers exist) */}
            <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
              {/* Search & Filters */}
              <div className="flex flex-wrap gap-3 flex-1 items-center">
                <div className="relative flex-1 min-w-48">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by title, code, subject…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  value={filterExam}
                  onChange={(e) => setFilterExam(e.target.value)}
                >
                  <option value="">All Exams</option>
                  {EXAM_CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>{c.name}</option>
                  ))}
                </select>
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  value={filterYear}
                  onChange={(e) => setFilterYear(e.target.value)}
                >
                  <option value="">All Years</option>
                  {availableYears.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                >
                  <option value="">All Status</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
                {hasFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => { setSearch(""); setFilterExam(""); setFilterYear(""); setFilterStatus(""); }}
                    className="text-muted-foreground"
                  >
                    <X className="h-4 w-4 mr-1" /> Clear
                  </Button>
                )}
              </div>
              <Button size="sm" variant="outline" onClick={handleSeedDemos} disabled={seeding}>
                {seeding ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
                Seed demos
              </Button>
            </div>

            {/* Paper tree / filtered list */}
            {hasFilters ? (
              <div>
                <p className="text-sm text-muted-foreground mb-3">
                  {filteredPapers.length} result{filteredPapers.length !== 1 ? "s" : ""}
                </p>
                {filteredPapers.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
                    No papers match your filters.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredPapers.map((p) => (
                      <PaperRow key={p.id} paper={p} onDelete={onDelete} onTogglePublish={togglePublish} />
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <ExamTree papers={papers} onDelete={onDelete} onTogglePublish={togglePublish} />
            )}
          </>
        )}

        <p className="mt-8 text-xs text-muted-foreground">
          Papers are stored in Supabase. Seeded sample papers are read-only.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
