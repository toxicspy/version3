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
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 mb-8">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
              <div className="flex-1">
                <h2 className="font-semibold text-amber-900 mb-1">Database not set up yet</h2>
                <p className="text-sm text-amber-800 mb-3">
                  The Supabase tables don't exist yet. Run the schema SQL in your{" "}
                  <a
                    href="https://supabase.com/dashboard"
                    target="_blank"
                    rel="noreferrer"
                    className="underline font-medium"
                  >
                    Supabase SQL editor
                  </a>{" "}
                  to get started.
                </p>
                <details className="text-xs">
                  <summary className="cursor-pointer font-medium text-amber-800 mb-2">
                    Show schema SQL to run →
                  </summary>
                  <p className="text-amber-700 mb-2">
                    Copy the contents of <code className="bg-amber-100 px-1 rounded">supabase/schema.sql</code>{" "}
                    from this project and paste it into the Supabase SQL editor, then reload this page.
                  </p>
                </details>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-amber-400 text-amber-800 hover:bg-amber-100"
                  onClick={() => isDbReady().then((r) => { if (r) { setDbReady(true); loadPapers(); } else toast.error("Tables still not found — run schema.sql first"); })}
                >
                  <Database className="h-4 w-4 mr-2" /> Check again
                </Button>
              </div>
            </div>
          </div>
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
