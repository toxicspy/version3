/**
 * admin-db.functions.ts — server-side admin CRUD using the service-role client.
 * All functions run on the server (createServerFn); the service-role key is never
 * sent to the browser.
 *
 * Every handler calls requireAdmin() first — direct endpoint invocation without
 * a valid admin session is rejected before any DB access.
 */
import { createServerFn } from "@tanstack/react-start";
import { useSession, getRequestHeader } from "@tanstack/react-start/server";
import { createAdminClient } from "./supabase";
import type { Paper, Question } from "./papers-data";

// ─── Auth guard ──────────────────────────────────────────────────────────────

type AdminSession = { isAdmin?: boolean };

function sessionConfig() {
  const password = process.env.SESSION_SECRET;
  if (!password) throw new Error("SESSION_SECRET is not set");
  const origin = getRequestHeader("origin") ?? "";
  const host = getRequestHeader("x-forwarded-host") ?? getRequestHeader("host") ?? "";
  const isLocalDev =
    origin.startsWith("http://localhost") ||
    origin.startsWith("http://127.0.0.1") ||
    (!origin && (host.startsWith("localhost") || host.startsWith("127.0.0.1")));
  return {
    password,
    name: "p2t-admin",
    maxAge: 60 * 60 * 24 * 7,
    cookie: { httpOnly: true, secure: !isLocalDev, sameSite: isLocalDev ? ("lax" as const) : ("none" as const), path: "/" },
  };
}

/** Throws a 403 if the caller doesn't have an active admin session. */
async function requireAdmin() {
  const session = await useSession<AdminSession>(sessionConfig());
  if (!session.data.isAdmin) {
    throw new Error("Unauthorized — admin session required");
  }
}

// ─── Internal helpers ────────────────────────────────────────────────────────

function paperRowToModel(row: Record<string, unknown>, questions: Question[] = []): Paper {
  const exams = row.exams as { name: string; slug: string } | null;
  const subjects = row.subjects as { name: string } | null;
  return {
    id: String(row.id),
    title: String(row.title),
    exam_name: exams?.name ?? "",
    exam_slug: exams?.slug ?? "",
    year: Number(row.year),
    subject: subjects?.name ?? undefined,
    paper_code: row.paper_code ? String(row.paper_code) : undefined,
    stage: row.stage ? String(row.stage) : undefined,
    shift: row.shift ? String(row.shift) : undefined,
    duration_min: Number(row.duration_min),
    answer_key: Boolean(row.answer_key_available),
    pdf_url: String(row.pdf_url ?? ""),
    description: String(row.description ?? ""),
    questions,
    status: row.published ? "published" : "draft",
    seeded: Boolean(row.seeded),
    uploaded_at: new Date(String(row.created_at)).getTime(),
  };
}

function questionRowToModel(row: Record<string, unknown>): Question {
  return {
    number: Number(row.question_number),
    text: String(row.question_text),
    option_a: String(row.option_a),
    option_b: String(row.option_b),
    option_c: String(row.option_c),
    option_d: String(row.option_d),
    correct: String(row.correct_option) as Question["correct"],
    explanation: row.explanation ? String(row.explanation) : undefined,
  };
}

async function resolveExamId(
  admin: ReturnType<typeof createAdminClient>,
  examSlug: string,
): Promise<string | null> {
  const { data } = await admin.from("exams").select("id").eq("slug", examSlug).maybeSingle();
  return data ? String((data as { id: string }).id) : null;
}

async function getOrCreateSubjectId(
  admin: ReturnType<typeof createAdminClient>,
  examId: string,
  subjectName: string,
): Promise<string | null> {
  if (!subjectName?.trim()) return null;
  const slug = subjectName.trim().toLowerCase().replace(/\s+/g, "-");

  const { data: existing } = await admin
    .from("subjects")
    .select("id")
    .eq("exam_id", examId)
    .eq("slug", slug)
    .maybeSingle();

  if (existing) return String((existing as { id: string }).id);

  const { data: created } = await admin
    .from("subjects")
    .insert({ exam_id: examId, name: subjectName.trim(), slug })
    .select("id")
    .single();

  return created ? String((created as { id: string }).id) : null;
}

// ─── Server functions ────────────────────────────────────────────────────────

/** Return all papers (including drafts) for the admin panel. */
export const adminGetAllPapers = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("papers")
    .select("*, exams(name, slug), subjects(name)")
    .order("created_at", { ascending: false });

  if (error || !data) return [] as Paper[];
  return (data as unknown as Record<string, unknown>[]).map((r) =>
    paperRowToModel(r),
  ) as Paper[];
});

/** Return a single paper with its questions (admin can see drafts). */
export const adminGetPaper = createServerFn({ method: "GET" })
  .inputValidator((id: string) => id)
  .handler(async ({ data: id }) => {
    await requireAdmin();
    const admin = createAdminClient();
    const [paperRes, questionsRes] = await Promise.all([
      admin
        .from("papers")
        .select("*, exams(name, slug), subjects(name)")
        .eq("id", id)
        .maybeSingle(),
      admin.from("questions").select("*").eq("paper_id", id).order("question_number"),
    ]);

    if (!paperRes.data) return null as Paper | null;

    const questions = ((questionsRes.data ?? []) as unknown as Record<string, unknown>[]).map(
      questionRowToModel,
    );
    return paperRowToModel(paperRes.data as unknown as Record<string, unknown>, questions) as Paper;
  });

/** Permanently delete a paper (questions cascade automatically). */
export const adminDeletePaper = createServerFn({ method: "POST" })
  .inputValidator((id: string) => id)
  .handler(async ({ data: id }) => {
    await requireAdmin();
    const admin = createAdminClient();
    const { error } = await admin.from("papers").delete().eq("id", id);
    if (error) throw new Error(`Delete failed: ${error.message}`);
    return { ok: true };
  });

/** Create or update a paper and replace its questions. */
export const adminUpsertPaper = createServerFn({ method: "POST" })
  .inputValidator((paper: Paper) => paper)
  .handler(async ({ data: paper }) => {
    await requireAdmin();
    const admin = createAdminClient();

    // 1. Resolve exam_id from exam_slug
    const examId = await resolveExamId(admin, paper.exam_slug);
    if (!examId) throw new Error(`Unknown exam slug: "${paper.exam_slug}". Run the DB schema migration first.`);

    // 2. Resolve / create subject_id
    const subjectId =
      paper.subject ? await getOrCreateSubjectId(admin, examId, paper.subject) : null;

    // 3. Handle PDF: upload data-URLs to Supabase Storage, keep external URLs as-is
    let pdfUrl = paper.pdf_url ?? "";
    let pdfStoragePath: string | null = null;

    if (pdfUrl.startsWith("data:")) {
      try {
        // Create bucket if it doesn't exist yet
        await admin.storage.createBucket("papers", { public: true }).catch(() => {});

        const base64 = pdfUrl.split(",")[1] ?? "";
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const fileName = `${paper.id}_${Date.now()}.pdf`;

        const { data: up, error: upErr } = await admin.storage
          .from("papers")
          .upload(fileName, bytes, { contentType: "application/pdf", upsert: true });

        if (!upErr && up) {
          const {
            data: { publicUrl },
          } = admin.storage.from("papers").getPublicUrl(up.path);
          pdfUrl = publicUrl;
          pdfStoragePath = up.path;
        } else {
          pdfUrl = ""; // don't store multi-MB base64 strings in the DB
        }
      } catch {
        pdfUrl = "";
      }
    }

    // 4. Upsert the paper row
    const { error: paperErr } = await admin.from("papers").upsert({
      id: paper.id,
      exam_id: examId,
      subject_id: subjectId,
      title: paper.title,
      year: paper.year,
      stage: paper.stage ?? null,
      shift: paper.shift ?? null,
      paper_code: paper.paper_code ?? null,
      duration_min: paper.duration_min,
      description: paper.description,
      answer_key_available: paper.answer_key,
      pdf_url: pdfUrl,
      pdf_storage_path: pdfStoragePath,
      total_questions: paper.questions.length,
      extraction_status: paper.questions.length > 0 ? "done" : "none",
      published: paper.status === "published",
      seeded: paper.seeded ?? false,
    });

    if (paperErr) throw new Error(`Upsert failed: ${paperErr.message}`);

    // 5. Always replace questions: delete existing rows, then insert the new set.
    //    We do this unconditionally so that saving with 0 questions correctly
    //    removes any previously-stored questions (avoids paper/question divergence).
    await admin.from("questions").delete().eq("paper_id", paper.id);
    if (paper.questions.length > 0) {
      const rows = paper.questions.map((q, i) => ({
        paper_id: paper.id,
        question_number: i + 1,
        question_text: q.text,
        option_a: q.option_a,
        option_b: q.option_b,
        option_c: q.option_c,
        option_d: q.option_d,
        correct_option: q.correct,
        explanation: q.explanation ?? null,
      }));
      const { error: qErr } = await admin.from("questions").insert(rows);
      if (qErr) throw new Error(`Questions insert failed: ${qErr.message}`);
    }

    return { ok: true, id: paper.id };
  });

/** Toggle a paper's published state. */
export const adminTogglePublish = createServerFn({ method: "POST" })
  .inputValidator((input: { id: string; publish: boolean }) => input)
  .handler(async ({ data: { id, publish } }) => {
    await requireAdmin();
    const admin = createAdminClient();
    const { error } = await admin.from("papers").update({ published: publish }).eq("id", id);
    if (error) throw new Error(`Toggle publish failed: ${error.message}`);
    return { ok: true };
  });

/** Seed the two demo papers (called once from admin setup). */
export const adminSeedDemoPapers = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  const admin = createAdminClient();

  // Look up exam ids
  const { data: exams } = await admin.from("exams").select("id, slug");
  const examMap = Object.fromEntries(
    ((exams ?? []) as { id: string; slug: string }[]).map((e) => [e.slug, e.id]),
  );

  const sscId = examMap["ssc"];
  const pgcetId = examMap["pgcet"];

  if (!sscId || !pgcetId) throw new Error("Exam rows not found — run schema.sql first");

  // Create PGCET MBA subject
  const { data: mbaSub } = await admin
    .from("subjects")
    .upsert({ exam_id: pgcetId, name: "MBA", slug: "mba" }, { onConflict: "exam_id,slug" })
    .select("id")
    .single();
  const mbaSubjectId = (mbaSub as { id: string } | null)?.id ?? null;

  // SSC CGL paper
  await admin.from("papers").upsert(
    {
      id: "ssc-cgl-2023-tier1-s3",
      exam_id: sscId,
      subject_id: null,
      title: "SSC CGL 2023 Tier I — Shift 3",
      year: 2023,
      stage: "Tier I",
      shift: "Shift 3",
      duration_min: 30,
      description:
        "Previous-year SSC CGL Tier I question paper with official answer key. Practice the real paper in digital format and review every mistake afterward.",
      answer_key_available: true,
      pdf_url: "https://www.africau.edu/images/default/sample.pdf",
      total_questions: 10,
      extraction_status: "done",
      published: true,
      seeded: true,
    },
    { onConflict: "id" },
  );

  const sscQuestions = [
    { number: 1, text: "Select the option related to the third term as the second is to the first. Book : Author :: Painting : ?", option_a: "Brush", option_b: "Canvas", option_c: "Artist", option_d: "Gallery", correct: "c", explanation: "A Book is created by an Author; a Painting is created by an Artist." },
    { number: 2, text: "If MONDAY is coded as NPOEBZ, how is FRIDAY coded?", option_a: "GSJEBZ", option_b: "GSJDAY", option_c: "GSKEBZ", option_d: "GSJEAZ", correct: "a", explanation: "Each letter shifts +1: F→G, R→S, I→J, D→E, A→B, Y→Z." },
    { number: 3, text: "The average of 5 consecutive even numbers is 30. What is the largest number?", option_a: "32", option_b: "34", option_c: "36", option_d: "38", correct: "b", explanation: "Numbers: 26,28,30,32,34. Largest = 34." },
    { number: 4, text: "A train 120 m long crosses a pole in 6 s. Speed in km/h is:", option_a: "60", option_b: "72", option_c: "80", option_d: "90", correct: "b", explanation: "Speed = 120/6 = 20 m/s = 72 km/h." },
    { number: 5, text: "Synonym of 'Diligent':", option_a: "Lazy", option_b: "Hardworking", option_c: "Careless", option_d: "Honest", correct: "b" },
    { number: 6, text: "Who is the 'Father of the Indian Constitution'?", option_a: "Mahatma Gandhi", option_b: "Jawaharlal Nehru", option_c: "B. R. Ambedkar", option_d: "Sardar Patel", correct: "c" },
    { number: 7, text: "The currency of Japan is:", option_a: "Won", option_b: "Yuan", option_c: "Yen", option_d: "Ringgit", correct: "c" },
    { number: 8, text: "Simple interest on ₹5000 at 4% p.a. for 2 years:", option_a: "₹200", option_b: "₹400", option_c: "₹500", option_d: "₹600", correct: "b" },
    { number: 9, text: "Odd one out: 8, 27, 64, 100, 125", option_a: "27", option_b: "64", option_c: "100", option_d: "125", correct: "c", explanation: "All others are perfect cubes; 100 is not." },
    { number: 10, text: "Antonym of 'Transparent':", option_a: "Clear", option_b: "Opaque", option_c: "Pure", option_d: "Visible", correct: "b" },
  ] as const;

  await admin.from("questions").delete().eq("paper_id", "ssc-cgl-2023-tier1-s3");
  await admin.from("questions").insert(
    sscQuestions.map((q) => ({
      paper_id: "ssc-cgl-2023-tier1-s3",
      question_number: q.number,
      question_text: q.text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      correct_option: q.correct,
      explanation: "explanation" in q ? q.explanation : null,
    })),
  );

  // PGCET MBA paper
  await admin.from("papers").upsert(
    {
      id: "karnataka-pgcet-mba-2025",
      exam_id: pgcetId,
      subject_id: mbaSubjectId,
      title: "Karnataka PGCET MBA 2025 with Solutions",
      year: 2025,
      duration_min: 30,
      description:
        "Karnataka PGCET MBA practice paper with detailed solutions covering quant, reasoning, and verbal sections.",
      answer_key_available: true,
      pdf_url: "https://www.africau.edu/images/default/sample.pdf",
      total_questions: 8,
      extraction_status: "done",
      published: true,
      seeded: true,
    },
    { onConflict: "id" },
  );

  const pgcetQuestions = [
    { number: 1, text: "Cost price of 12 articles = selling price of 10. Profit percent:", option_a: "10%", option_b: "15%", option_c: "20%", option_d: "25%", correct: "c" },
    { number: 2, text: "A & B finish work in 12 days. A alone in 20. B alone:", option_a: "24 days", option_b: "28 days", option_c: "30 days", option_d: "36 days", correct: "c" },
    { number: 3, text: "Bag: 4 red, 6 blue. P(red):", option_a: "2/5", option_b: "3/5", option_c: "1/2", option_d: "1/5", correct: "a" },
    { number: 4, text: "Correctly spelled:", option_a: "Accomodate", option_b: "Accommodate", option_c: "Acommodate", option_d: "Accommadate", correct: "b" },
    { number: 5, text: "Closest to 'Lucid':", option_a: "Confusing", option_b: "Bright", option_c: "Clear", option_d: "Dark", correct: "c" },
    { number: 6, text: "5x − 3 = 2x + 12, x =", option_a: "3", option_b: "4", option_c: "5", option_d: "6", correct: "c" },
    { number: 7, text: "Sum doubles in 8 years at SI. Rate per annum:", option_a: "10%", option_b: "12%", option_c: "12.5%", option_d: "15%", correct: "c" },
    { number: 8, text: "Next in 2,6,12,20,30,?", option_a: "40", option_b: "42", option_c: "44", option_d: "46", correct: "b" },
  ] as const;

  await admin.from("questions").delete().eq("paper_id", "karnataka-pgcet-mba-2025");
  await admin.from("questions").insert(
    pgcetQuestions.map((q) => ({
      paper_id: "karnataka-pgcet-mba-2025",
      question_number: q.number,
      question_text: q.text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      correct_option: q.correct,
      explanation: null,
    })),
  );

  return { ok: true };
});
