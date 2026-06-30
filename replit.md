# Paper2Test

An exam preparation platform that turns previous-year question papers into online mock tests. Students can browse papers, attempt MCQ tests digitally, and get instant result analysis.

## Stack

- **Frontend:** React 19, TanStack Router, TanStack Start (SSR)
- **Styling:** Tailwind CSS v4, shadcn/ui (Radix primitives)
- **Build:** Vite 8, Bun
- **Language:** TypeScript

## How to run

```bash
bun install   # first time only
bun run dev   # starts dev server on port 8080
```

## Project structure

- `src/routes/` — file-based routes (TanStack Router)
- `src/lib/papers-data.ts` — seeded paper/question data
- `src/lib/exam-config.ts` — exam category definitions (NEET, JEE, SSC, etc.)
- `src/components/` — shared UI components
- `src/server.ts` — SSR server entry with error handling

## User preferences

<!-- Add remembered preferences here -->
