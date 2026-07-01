---
name: Supabase integration architecture
description: How Paper2Test connects to Supabase — clients, data access, admin server functions, setup flow
---

## Client setup
- `src/lib/supabase.ts` exports `supabase` (anon browser client) and `createAdminClient()` (service-role, server-only).
- Secrets: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (browser-safe), `SUPABASE_SERVICE_ROLE_KEY` (server only).

## Data access
- `src/lib/db.ts` — async public functions using anon client: `fetchPublishedPapers(examSlug?)`, `fetchPaper(id)`, `isDbReady()`, `saveAttemptToDb(attempt, paper)`, `fetchAttemptFromDb(attemptId)`.
- `src/lib/admin-db.functions.ts` — TanStack `createServerFn` handlers using `createAdminClient()`. Every handler calls `requireAdmin()` first (reads the same `p2t-admin` cookie as admin-auth.functions.ts).

## Admin auth guard
`requireAdmin()` is duplicated in `admin-db.functions.ts` (same session config as `admin-auth.functions.ts`) because you cannot call another server function from within a server function handler.

**Why:** Route-level `beforeLoad` guard only protects UI navigation; it does not block direct API calls to server function endpoints. Calling `requireAdmin()` inside every handler ensures unauthorized direct invocations are rejected at the DB level.

## DB setup flow
1. User runs `supabase/schema.sql` in Supabase SQL editor (creates tables, RLS policies, seeds exam rows).
2. Admin panel auto-detects readiness via `isDbReady()` — shows a banner with instructions if tables are missing.
3. Once ready, admin clicks "Seed demo papers" button → calls `adminSeedDemoPapers` server fn → inserts SSC CGL + PGCET MBA papers.

## Attempt persistence
- `test.$paperId.tsx` saves attempt to **localStorage first** (synchronous, always works), then calls `saveAttemptToDb` async (non-blocking, best-effort).
- `result.$attemptId.tsx` tries localStorage first (fast path for same-device), falls back to `fetchAttemptFromDb` (cross-device support).

## Key constraints
- `exam_slug` in papers must exactly match `exams.slug` in DB (no fuzzy matching). Admin ExamTree grouping uses `p.exam_slug === cat.slug`.
- Question replace is always delete-then-insert, even when saving 0 questions, to prevent paper/question count divergence.
- Admin functions use service-role key → never exposed to browser → must stay in `createServerFn` handlers only.
