import { Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { Menu, X, ChevronRight, FileText } from "lucide-react";
import { EXAM_CATEGORIES } from "@/lib/exam-config";

function ExamDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [expandedExam, setExpandedExam] = useState<string | null>(null);
  const navigate = useNavigate();
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) setExpandedExam(null);
  }, [open]);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (open) {
      document.addEventListener("keydown", handleKey);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  function handlePapersClick(slug: string) {
    onClose();
    navigate({ to: "/exam/$examSlug", params: { examSlug: slug } });
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className={[
          "fixed inset-0 z-50 bg-black/40 backdrop-blur-sm transition-opacity duration-300",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none",
        ].join(" ")}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer panel */}
      <div
        ref={drawerRef}
        className={[
          "fixed top-0 left-0 z-50 h-full w-72 max-w-[85vw] bg-card border-r border-border shadow-2xl",
          "flex flex-col transition-transform duration-300 ease-in-out",
          open ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        aria-hidden={!open}
      >
        {/* Sticky drawer header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-border bg-card">
          <Link
            to="/"
            className="flex items-center gap-2 font-semibold text-base"
            onClick={onClose}
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
              P
            </span>
            <span>Paper2Test</span>
          </Link>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable nav content */}
        <nav className="flex-1 overflow-y-auto overscroll-contain py-3">
          <div className="px-4 pb-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 px-1">
              Exams
            </p>
          </div>

          {EXAM_CATEGORIES.map((exam) => {
            const Icon = exam.icon;
            const isExpanded = expandedExam === exam.slug;
            return (
              <div key={exam.slug}>
                <button
                  className="w-full flex items-center gap-3 px-5 py-2.5 text-sm font-medium hover:bg-muted transition-colors text-left"
                  onClick={() => setExpandedExam(isExpanded ? null : exam.slug)}
                  aria-expanded={isExpanded}
                >
                  <Icon className={`h-4 w-4 flex-shrink-0 ${exam.color}`} />
                  <span className="flex-1">{exam.name}</span>
                  <ChevronRight
                    className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
                      isExpanded ? "rotate-90" : ""
                    }`}
                  />
                </button>

                {isExpanded && (
                  <div className="bg-muted/50 border-l-2 border-primary/30 ml-5">
                    <button
                      className="w-full flex items-center gap-2 px-5 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors text-left"
                      onClick={() => handlePapersClick(exam.slug)}
                    >
                      <FileText className="h-3.5 w-3.5 flex-shrink-0" />
                      <span>Previous Year Question Papers</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          <div className="px-4 pt-4 pb-2 mt-2 border-t border-border">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 px-1">
              Browse
            </p>
          </div>
          <Link
            to="/"
            className="flex items-center gap-3 px-5 py-2.5 text-sm font-medium hover:bg-muted transition-colors"
            onClick={onClose}
          >
            Home
          </Link>
          <Link
            to="/papers"
            className="flex items-center gap-3 px-5 py-2.5 text-sm font-medium hover:bg-muted transition-colors"
            onClick={onClose}
          >
            All Sample Papers
          </Link>
        </nav>
      </div>
    </>
  );
}

export function SiteHeader() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      <header className="border-b border-border bg-card/80 backdrop-blur sticky top-0 z-40">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setDrawerOpen(true)}
              className="md:hidden rounded-md p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link to="/" className="flex items-center gap-2 font-semibold text-lg">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold">
                P
              </span>
              <span>Paper2Test</span>
            </Link>
          </div>

          <nav className="hidden sm:flex items-center gap-6 text-sm">
            <Link to="/" className="text-muted-foreground hover:text-foreground">
              Home
            </Link>
            <Link to="/papers" className="text-muted-foreground hover:text-foreground">
              Sample Papers
            </Link>
          </nav>
        </div>
      </header>

      <ExamDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border mt-20">
      <div className="mx-auto max-w-6xl px-6 py-8 text-sm text-muted-foreground flex justify-between flex-wrap gap-2">
        <p>© {new Date().getFullYear()} Paper2Test — Practice previous-year papers online.</p>
        <p>Sample papers seeded for demo purposes.</p>
      </div>
    </footer>
  );
}
