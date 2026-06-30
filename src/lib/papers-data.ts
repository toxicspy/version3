export type Question = {
  number: number;
  text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct: "a" | "b" | "c" | "d";
  explanation?: string;
};

export type Paper = {
  id: string;
  title: string;
  exam_name: string;
  exam_slug: string;
  year: number;
  subject?: string;
  paper_code?: string;
  stage?: string;
  shift?: string;
  duration_min: number;
  answer_key: boolean;
  pdf_url: string;
  description: string;
  questions: Question[];
  status?: "draft" | "published";
  seeded?: boolean;
  uploaded_at?: number;
};


const seededPapers: Paper[] = [
  {
    id: "ssc-cgl-2023-tier1-s3",
    title: "SSC CGL 2023 Tier I — Shift 3",
    exam_name: "SSC CGL",
    exam_slug: "ssc-cgl",
    year: 2023,
    stage: "Tier I",
    shift: "Shift 3",
    duration_min: 30,
    answer_key: true,
    pdf_url: "https://www.africau.edu/images/default/sample.pdf",
    description:
      "Previous-year SSC CGL Tier I question paper with official answer key. Practice the real paper in digital format and review every mistake afterward.",
    questions: [
      {
        number: 1,
        text: "Select the option that is related to the third term in the same way as the second term is related to the first term. Book : Author :: Painting : ?",
        option_a: "Brush",
        option_b: "Canvas",
        option_c: "Artist",
        option_d: "Gallery",
        correct: "c",
        explanation: "A Book is created by an Author; similarly, a Painting is created by an Artist.",
      },
      {
        number: 2,
        text: "If MONDAY is coded as NPOEBZ, how is FRIDAY coded?",
        option_a: "GSJEBZ",
        option_b: "GSJDAY",
        option_c: "GSKEBZ",
        option_d: "GSJEAZ",
        correct: "a",
        explanation: "Each letter is shifted by +1 in the alphabet: F→G, R→S, I→J, D→E, A→B, Y→Z.",
      },
      {
        number: 3,
        text: "The average of 5 consecutive even numbers is 30. What is the largest number?",
        option_a: "32",
        option_b: "34",
        option_c: "36",
        option_d: "38",
        correct: "b",
        explanation: "Numbers are 26, 28, 30, 32, 34. Largest = 34.",
      },
      {
        number: 4,
        text: "A train 120 m long crosses a pole in 6 seconds. Its speed in km/h is:",
        option_a: "60",
        option_b: "72",
        option_c: "80",
        option_d: "90",
        correct: "b",
        explanation: "Speed = 120/6 = 20 m/s = 20 × 18/5 = 72 km/h.",
      },
      {
        number: 5,
        text: "Choose the synonym of 'Diligent'.",
        option_a: "Lazy",
        option_b: "Hardworking",
        option_c: "Careless",
        option_d: "Honest",
        correct: "b",
        explanation: "Diligent means showing care and effort — Hardworking.",
      },
      {
        number: 6,
        text: "Who is known as the 'Father of the Indian Constitution'?",
        option_a: "Mahatma Gandhi",
        option_b: "Jawaharlal Nehru",
        option_c: "B. R. Ambedkar",
        option_d: "Sardar Patel",
        correct: "c",
        explanation: "Dr. B. R. Ambedkar chaired the Drafting Committee of the Indian Constitution.",
      },
      {
        number: 7,
        text: "The currency of Japan is:",
        option_a: "Won",
        option_b: "Yuan",
        option_c: "Yen",
        option_d: "Ringgit",
        correct: "c",
      },
      {
        number: 8,
        text: "Simple interest on ₹5000 at 4% per annum for 2 years is:",
        option_a: "₹200",
        option_b: "₹400",
        option_c: "₹500",
        option_d: "₹600",
        correct: "b",
        explanation: "SI = (5000 × 4 × 2) / 100 = ₹400.",
      },
      {
        number: 9,
        text: "Find the odd one out: 8, 27, 64, 100, 125",
        option_a: "27",
        option_b: "64",
        option_c: "100",
        option_d: "125",
        correct: "c",
        explanation: "All others are perfect cubes (2³, 3³, 4³, 5³); 100 is not.",
      },
      {
        number: 10,
        text: "Antonym of 'Transparent' is:",
        option_a: "Clear",
        option_b: "Opaque",
        option_c: "Pure",
        option_d: "Visible",
        correct: "b",
      },
    ],
  },
  {
    id: "karnataka-pgcet-mba-2025",
    title: "Karnataka PGCET MBA 2025 with Solutions",
    exam_name: "Karnataka PGCET MBA",
    exam_slug: "karnataka-pgcet-mba",
    subject: "MBA",
    year: 2025,
    duration_min: 30,
    answer_key: true,
    pdf_url: "https://www.africau.edu/images/default/sample.pdf",
    description:
      "Karnataka PGCET MBA practice paper with detailed solutions covering quant, reasoning, and verbal sections.",
    questions: [
      {
        number: 1,
        text: "If the cost price of 12 articles is equal to the selling price of 10 articles, the profit percent is:",
        option_a: "10%",
        option_b: "15%",
        option_c: "20%",
        option_d: "25%",
        correct: "c",
        explanation: "Profit% = ((12−10)/10) × 100 = 20%.",
      },
      {
        number: 2,
        text: "A and B together complete a work in 12 days. A alone in 20 days. B alone takes:",
        option_a: "24 days",
        option_b: "28 days",
        option_c: "30 days",
        option_d: "36 days",
        correct: "c",
        explanation: "1/B = 1/12 − 1/20 = (5−3)/60 = 2/60; B = 30 days.",
      },
      {
        number: 3,
        text: "A bag contains 4 red and 6 blue balls. Probability of drawing a red ball is:",
        option_a: "2/5",
        option_b: "3/5",
        option_c: "1/2",
        option_d: "1/5",
        correct: "a",
        explanation: "P(red) = 4/10 = 2/5.",
      },
      {
        number: 4,
        text: "Pick the correctly spelled word:",
        option_a: "Accomodate",
        option_b: "Accommodate",
        option_c: "Acommodate",
        option_d: "Accommadate",
        correct: "b",
      },
      {
        number: 5,
        text: "Choose the word closest in meaning to 'Lucid':",
        option_a: "Confusing",
        option_b: "Bright",
        option_c: "Clear",
        option_d: "Dark",
        correct: "c",
        explanation: "Lucid = easily understood / clear.",
      },
      {
        number: 6,
        text: "If 5x − 3 = 2x + 12, then x =",
        option_a: "3",
        option_b: "4",
        option_c: "5",
        option_d: "6",
        correct: "c",
        explanation: "3x = 15 → x = 5.",
      },
      {
        number: 7,
        text: "A sum doubles in 8 years at simple interest. Rate per annum is:",
        option_a: "10%",
        option_b: "12%",
        option_c: "12.5%",
        option_d: "15%",
        correct: "c",
        explanation: "SI = Principal; Rate = 100/8 = 12.5%.",
      },
      {
        number: 8,
        text: "The next number in series 2, 6, 12, 20, 30, ? is:",
        option_a: "40",
        option_b: "42",
        option_c: "44",
        option_d: "46",
        correct: "b",
        explanation: "Differences: 4,6,8,10,12 → 30+12 = 42.",
      },
    ],
  },
] as Paper[];
const seededWithMeta: Paper[] = seededPapers.map((p) => ({ ...p, seeded: true, status: "published" }));


const ADMIN_KEY = "p2t_admin_papers";

export function loadAdminPapers(): Paper[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(ADMIN_KEY) || "[]");
  } catch {
    return [];
  }
}

export function saveAdminPapers(list: Paper[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(ADMIN_KEY, JSON.stringify(list));
}

export function upsertAdminPaper(p: Paper) {
  const list = loadAdminPapers();
  const i = list.findIndex((x) => x.id === p.id);
  if (i >= 0) list[i] = p;
  else list.unshift(p);
  saveAdminPapers(list);
}

export function deleteAdminPaper(id: string) {
  saveAdminPapers(loadAdminPapers().filter((p) => p.id !== id));
}

export function getAllPapers(): Paper[] {
  return [...loadAdminPapers(), ...seededWithMeta];
}

export function getPublishedPapers(): Paper[] {
  return getAllPapers().filter((p) => p.status !== "draft");
}

export function getPaper(id: string): Paper | undefined {
  return getAllPapers().find((p) => p.id === id);
}


export type Attempt = {
  id: string;
  paperId: string;
  answers: Record<number, "a" | "b" | "c" | "d" | null>;
  submittedAt: number;
};

const STORAGE_KEY = "p2t_attempts";

export function saveAttempt(a: Attempt) {
  if (typeof window === "undefined") return;
  const all = loadAttempts();
  all[a.id] = a;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

export function loadAttempts(): Record<string, Attempt> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

export function getAttempt(id: string): Attempt | undefined {
  return loadAttempts()[id];
}

export function scoreAttempt(attempt: Attempt, paper: Paper) {
  let correct = 0,
    wrong = 0,
    unanswered = 0;
  for (const q of paper.questions) {
    const a = attempt.answers[q.number];
    if (!a) unanswered++;
    else if (a === q.correct) correct++;
    else wrong++;
  }
  const total = paper.questions.length;
  return {
    correct,
    wrong,
    unanswered,
    total,
    percentage: total ? Math.round((correct / total) * 10000) / 100 : 0,
  };
}
