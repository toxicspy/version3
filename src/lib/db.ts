/**
 * db.ts — async data-access layer for all Supabase queries.
 * Public functions use the anon client (browser-safe).
 * Admin functions live in admin-db.functions.ts (service-role, server-only).
 */
import { supabase } from "./supabase";
import { scoreAttempt, type Paper, type Question, type Attempt } from "./papers-data";

// ─── Internal DB row types ───────────────────────────────────────────────────

interface PaperRow {
  id: string;
  exam_id: string;
  subject_id: string | null;
  title: string;
  year: number;
  stage: string | null;
  shift: string | null;
  paper_code: string | null;
  duration_min: number;
  description: string;
  answer_key_available: boolean;
  pdf_url: string;
  pdf_storage_path: string | null;
  total_questions: number;
  extraction_status: string;
  published: boolean;
  seeded: boolean;
  created_at: string;
  // joined
  exams: { name: string; slug: string } | null;
  subjects: { name: string } | null;
}

interface QuestionRow {
  id: string;
  paper_id: string;
  question_number: number;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: string;
  explanation: string | null;
}

// ─── Mapping helpers ─────────────────────────────────────────────────────────

function paperRowToModel(row: PaperRow, questions: Question[] = []): Paper {
  return {
    id: row.id,
    title: row.title,
    exam_name: row.exams?.name ?? "",
    exam_slug: row.exams?.slug ?? "",
    year: row.year,
    subject: row.subjects?.name ?? undefined,
    paper_code: row.paper_code ?? undefined,
    stage: row.stage ?? undefined,
    shift: row.shift ?? undefined,
    duration_min: row.duration_min,
    answer_key: row.answer_key_available,
    pdf_url: row.pdf_url,
    description: row.description,
    questions,
    status: row.published ? "published" : "draft",
    seeded: row.seeded,
    uploaded_at: new Date(row.created_at).getTime(),
  };
}

function questionRowToModel(row: QuestionRow): Question {
  return {
    number: row.question_number,
    text: row.question_text,
    option_a: row.option_a,
    option_b: row.option_b,
    option_c: row.option_c,
    option_d: row.option_d,
    correct: row.correct_option as Question["correct"],
    explanation: row.explanation ?? undefined,
  };
}

// ─── Health check ────────────────────────────────────────────────────────────

/** Returns true if the required DB tables exist and are reachable. */
export async function isDbReady(): Promise<boolean> {
  const { error } = await supabase.from("exams").select("id").limit(1);
  return !error;
}

// ─── Public queries ──────────────────────────────────────────────────────────

/**
 * Fetch all published papers.
 * When examSlug is provided, returns only papers belonging to that exam.
 */
export async function fetchPublishedPapers(examSlug?: string): Promise<Paper[]> {
  let examId: string | undefined;

  if (examSlug) {
    const { data: exam } = await supabase
      .from("exams")
      .select("id")
      .eq("slug", examSlug)
      .maybeSingle();
    if (!exam) return [];
    examId = exam.id as string;
  }

  let query = supabase
    .from("papers")
    .select("*, exams(name, slug), subjects(name)")
    .eq("published", true)
    .order("year", { ascending: false });

  if (examId) {
    query = query.eq("exam_id", examId);
  }

  const { data, error } = await query;
  if (error || !data) return [];
  return (data as unknown as PaperRow[]).map((r) => paperRowToModel(r));
}

/**
 * Fetch a single paper by ID, including all its questions.
 * Returns null if not found or DB is not set up.
 */
export async function fetchPaper(id: string): Promise<Paper | null> {
  const [paperResult, questionsResult] = await Promise.all([
    supabase
      .from("papers")
      .select("*, exams(name, slug), subjects(name)")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("questions")
      .select("*")
      .eq("paper_id", id)
      .order("question_number", { ascending: true }),
  ]);

  if (paperResult.error || !paperResult.data) return null;
  const questions = ((questionsResult.data ?? []) as unknown as QuestionRow[]).map(questionRowToModel);

  return paperRowToModel(paperResult.data as unknown as PaperRow, questions);
}

// ─── Attempts (public — anon insert is allowed via RLS) ──────────────────────

/**
 * Persist an attempt and its per-question answers to Supabase.
 * Scores are computed from the in-memory paper so no extra round-trip is needed.
 * Failures are swallowed — localStorage is the authoritative fallback.
 */
export async function saveAttemptToDb(attempt: Attempt, paper: Paper): Promise<void> {
  try {
    const score = scoreAttempt(attempt, paper);

    const { error: attemptErr } = await supabase.from("user_attempts").upsert({
      id: attempt.id,
      paper_id: attempt.paperId,
      score: score.correct,
      percentage: score.percentage,
      total_questions: score.total,
      correct_answers: score.correct,
      wrong_answers: score.wrong,
      unanswered: score.unanswered,
      submitted_at: new Date(attempt.submittedAt).toISOString(),
    });

    if (attemptErr) return;

    const answers = paper.questions.map((q) => ({
      attempt_id: attempt.id,
      question_number: q.number,
      selected_option: attempt.answers[q.number] ?? null,
      is_correct: attempt.answers[q.number] === q.correct,
    }));

    if (answers.length > 0) {
      await supabase
        .from("user_answers")
        .upsert(answers, { onConflict: "attempt_id,question_number" });
    }
  } catch {
    // Non-fatal — localStorage backup is always saved first
  }
}

/**
 * Load an attempt result from Supabase.
 * Returns null if not found (caller should fall back to localStorage).
 */
export async function fetchAttemptFromDb(
  attemptId: string,
): Promise<{ attempt: Attempt; paper: Paper; score: ReturnType<typeof scoreAttempt> } | null> {
  const { data: attemptRow, error } = await supabase
    .from("user_attempts")
    .select("*")
    .eq("id", attemptId)
    .maybeSingle();

  if (error || !attemptRow) return null;

  const [answersResult, paper] = await Promise.all([
    supabase.from("user_answers").select("*").eq("attempt_id", attemptId),
    fetchPaper(String(attemptRow.paper_id)),
  ]);

  if (!paper) return null;

  const answers: Record<number, "a" | "b" | "c" | "d" | null> = {};
  for (const ans of answersResult.data ?? []) {
    answers[(ans as { question_number: number; selected_option: string | null }).question_number] =
      (ans as { selected_option: string | null }).selected_option as
        | "a"
        | "b"
        | "c"
        | "d"
        | null;
  }

  const attempt: Attempt = {
    id: attemptId,
    paperId: String(attemptRow.paper_id),
    answers,
    submittedAt: new Date(String(attemptRow.submitted_at)).getTime(),
  };

  const score = scoreAttempt(attempt, paper);
  return { attempt, paper, score };
}
