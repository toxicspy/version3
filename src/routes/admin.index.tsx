import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  getAllPapers,
  deleteAdminPaper,
  upsertAdminPaper,
  loadAttempts,
  type Paper,
} from "@/lib/papers-data";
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
  Filter,
  X,
} from "lucide-react";
import { Input } from "@/components/ui/input";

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
            <span>Uploaded {new Date(paper.uploaded_at).toLocaleDateString()}</span>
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
      const catPapers = papers.filter((p) =>
        cat.matchSlugs.some((s) => p.exam_slug.toLowerCase().includes(s))
      );
      if (catPapers.length === 0) continue;
      map[cat.slug] = {};
      for (const p of catPapers) {
        if (!map[cat.slug][p.year]) map[cat.slug][p.year] = [];
        map[cat.slug][p.year].push(p);
      }
    }
    const otherPapers = papers.filter(
      (p) => !EXAM_CATEGORIES.some((cat) =>
        cat.matchSlugs.some((s) => p.exam_slug.toLowerCase().includes(s))
      )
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
              <span className="font-semibold flex-1">
                {cat?.name ?? slug.toUpperCase()}
              </span>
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
  const [papers, setPapers] = useState<Paper[]>([]);
  const [tick, setTick] = useState(0);
  const [search, setSearch] = useState("");
  const [filterExam, setFilterExam] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  const onLogout = async () => {
    await logout({});
    await router.invalidate();
    navigate({ to: "/admin/login" });
  };

  useEffect(() => {
    setPapers(getAllPapers());
  }, [tick]);

  const stats = useMemo(() => {
    const allPapers = papers;
    const totalExams = new Set(allPapers.map((p) => p.exam_slug)).size;
    const totalQuestions = allPapers.reduce((s, p) => s + p.questions.length, 0);
    const attempts = Object.keys(loadAttempts()).length;
    return {
      totalExams,
      totalPapers: allPapers.length,
      totalPdfs: allPapers.filter((p) => p.pdf_url).length,
      totalQuestions,
      published: allPapers.filter((p) => p.status !== "draft").length,
      drafts: allPapers.filter((p) => p.status === "draft").length,
      attempts,
    };
  }, [papers]);

  const availableYears = useMemo(() => {
    const years = [...new Set(papers.map((p) => p.year))].sort((a, b) => b - a);
    return years;
  }, [papers]);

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
      if (filterExam) {
        const cat = EXAM_CATEGORIES.find((c) => c.slug === filterExam);
        if (cat && !cat.matchSlugs.some((s) => p.exam_slug.toLowerCase().includes(s)))
          return false;
      }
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

  const createDraft = () => {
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
    upsertAdminPaper(draft);
    navigate({ to: "/admin/$paperId", params: { paperId: id } });
  };

  const onDelete = (p: Paper) => {
    if (p.seeded) return;
    if (!confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
    deleteAdminPaper(p.id);
    setTick((t) => t + 1);
  };

  const togglePublish = (p: Paper) => {
    if (p.seeded) return;
    upsertAdminPaper({ ...p, status: p.status === "published" ? "draft" : "published" });
    setTick((t) => t + 1);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto max-w-6xl px-4 sm:px-6 py-10 w-full">
        <div className="flex items-end justify-between mb-8 flex-wrap gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-primary font-medium mb-1">Admin Dashboard</div>
            <h1 className="text-3xl font-bold">Manage Papers</h1>
            <p className="text-muted-foreground mt-1">
              Organize, publish, and track all exam papers.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onLogout}>
              <LogOut className="h-4 w-4 mr-2" /> Sign out
            </Button>
            <Button onClick={createDraft}>
              <Plus className="h-4 w-4 mr-2" /> New paper
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mb-10">
          <StatCard icon={BookOpen} label="Total Exams" value={stats.totalExams} color="text-blue-500" />
          <StatCard icon={FileText} label="Total Papers" value={stats.totalPapers} color="text-purple-500" />
          <StatCard icon={HelpCircle} label="Questions Extracted" value={stats.totalQuestions} color="text-green-600" />
          <StatCard icon={BarChart2} label="Test Attempts" value={stats.attempts} color="text-orange-500" />
          <StatCard icon={FileText} label="Published" value={stats.published} color="text-green-600" />
          <StatCard icon={FileText} label="Drafts" value={stats.drafts} color="text-amber-500" />
          <StatCard icon={Download} label="PDFs Uploaded" value={stats.totalPdfs} color="text-sky-500" />
          <StatCard icon={Users} label="Total Users" value="—" color="text-rose-500" />
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap gap-3 mb-6 items-center">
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
              onClick={() => {
                setSearch("");
                setFilterExam("");
                setFilterYear("");
                setFilterStatus("");
              }}
              className="text-muted-foreground"
            >
              <X className="h-4 w-4 mr-1" /> Clear
            </Button>
          )}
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

        <p className="mt-8 text-xs text-muted-foreground">
          Papers created here are stored locally in this browser. Seeded sample papers are read-only.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
