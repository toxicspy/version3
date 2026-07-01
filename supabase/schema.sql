-- Paper2Test — Complete Supabase Schema
-- Run this once in your Supabase project SQL editor.
-- Safe to re-run: all statements use IF NOT EXISTS / ON CONFLICT DO NOTHING.

-- ─── Extensions ──────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── Tables ──────────────────────────────────────────────────────────────────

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
  extraction_status   TEXT        NOT NULL DEFAULT 'none',  -- none | pending | done | failed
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
  correct_option  TEXT  NOT NULL,   -- 'a' | 'b' | 'c' | 'd'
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
  selected_option TEXT,           -- 'a' | 'b' | 'c' | 'd' | null
  is_correct      BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (attempt_id, question_number)
);

-- ─── Indexes ─────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_papers_exam_id   ON papers(exam_id);
CREATE INDEX IF NOT EXISTS idx_papers_published  ON papers(published);
CREATE INDEX IF NOT EXISTS idx_papers_year       ON papers(year DESC);
CREATE INDEX IF NOT EXISTS idx_questions_paper   ON questions(paper_id, question_number);
CREATE INDEX IF NOT EXISTS idx_subjects_exam     ON subjects(exam_id);
CREATE INDEX IF NOT EXISTS idx_answers_attempt   ON user_answers(attempt_id);

-- ─── Auto-update updated_at ───────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS papers_updated_at ON papers;
CREATE TRIGGER papers_updated_at
  BEFORE UPDATE ON papers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── Row-Level Security ───────────────────────────────────────────────────────
ALTER TABLE exams           ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects        ENABLE ROW LEVEL SECURITY;
ALTER TABLE papers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions       ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_attempts   ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_answers    ENABLE ROW LEVEL SECURITY;

-- exams: public read
DROP POLICY IF EXISTS "Public read exams"       ON exams;
CREATE POLICY "Public read exams"       ON exams FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin all exams"         ON exams;
CREATE POLICY "Admin all exams"         ON exams USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- subjects: public read
DROP POLICY IF EXISTS "Public read subjects"    ON subjects;
CREATE POLICY "Public read subjects"    ON subjects FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin all subjects"      ON subjects;
CREATE POLICY "Admin all subjects"      ON subjects USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- papers: published papers public, all for admin
DROP POLICY IF EXISTS "Public read published papers" ON papers;
CREATE POLICY "Public read published papers" ON papers FOR SELECT USING (published = true);
DROP POLICY IF EXISTS "Admin all papers"        ON papers;
CREATE POLICY "Admin all papers"        ON papers USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- questions: public read
DROP POLICY IF EXISTS "Public read questions"   ON questions;
CREATE POLICY "Public read questions"   ON questions FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin all questions"     ON questions;
CREATE POLICY "Admin all questions"     ON questions USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- user_attempts: public insert + read
DROP POLICY IF EXISTS "Public insert attempts"  ON user_attempts;
CREATE POLICY "Public insert attempts"  ON user_attempts FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Public read attempts"    ON user_attempts;
CREATE POLICY "Public read attempts"    ON user_attempts FOR SELECT USING (true);

-- user_answers: public insert + read
DROP POLICY IF EXISTS "Public insert answers"   ON user_answers;
CREATE POLICY "Public insert answers"   ON user_answers FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Public read answers"     ON user_answers;
CREATE POLICY "Public read answers"     ON user_answers FOR SELECT USING (true);

-- ─── Seed Exams ──────────────────────────────────────────────────────────────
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
ON CONFLICT (slug) DO NOTHING;

-- ─── Storage Bucket (run separately if needed) ────────────────────────────────
-- INSERT INTO storage.buckets (id, name, public) VALUES ('papers', 'papers', false)
-- ON CONFLICT (id) DO NOTHING;
