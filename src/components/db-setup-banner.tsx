/**
 * DbSetupBanner — shown in the admin panel when Supabase tables don't exist yet.
 * Provides a copy-to-clipboard schema SQL block and a direct link to the
 * user's own Supabase SQL editor so setup is a single paste + click.
 *
 * Kept in its own file to avoid TanStack Start's tsr-split boundary dropping
 * module-level imports (lucide icons, etc.) from the route file.
 */
import { useState } from "react";
import { AlertTriangle, Copy, Check, Database, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { isDbReady } from "@/lib/db";

// ─── Full schema SQL — matches supabase/schema.sql exactly ───────────────────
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
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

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

// Build a direct link to this project's Supabase SQL editor
function getSqlEditorUrl(): string {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const match = url?.match(/https:\/\/([a-z0-9]+)\.supabase\.co/);
  return match?.[1]
    ? `https://supabase.com/dashboard/project/${match[1]}/sql/new`
    : "https://supabase.com/dashboard/project/_/sql/new";
}

// ─── Component ────────────────────────────────────────────────────────────────

export function DbSetupBanner({ onReady }: { onReady: () => void }) {
  const [showSql, setShowSql] = useState(false);
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  const sqlEditorUrl = getSqlEditorUrl();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SCHEMA_SQL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Clipboard unavailable — select all text in the box and copy manually.");
    }
  };

  const handleCheck = async () => {
    setChecking(true);
    try {
      const ready = await isDbReady();
      if (ready) {
        onReady();
      } else {
        toast.error("Tables still not found — paste and run the SQL first, then try again.");
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 mb-8">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold text-amber-900 mb-1">Database not set up yet</h2>
          <p className="text-sm text-amber-800 mb-4">
            The Supabase tables don't exist yet. Follow these four steps:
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
                {" "}and hit <strong>Copy all</strong>
              </span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-amber-600 shrink-0">2.</span>
              <span>
                Open your{" "}
                <a
                  href={sqlEditorUrl}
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
              <span>Return here and click <strong>Check again</strong> below</span>
            </li>
          </ol>

          {showSql && (
            <div className="mb-4">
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
