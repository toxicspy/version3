import { Link, useLocation } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { ChevronRight, ChevronLeft, FileText } from "lucide-react";
import { EXAM_CATEGORIES } from "@/lib/exam-config";
import { cn } from "@/lib/utils";

export function ExamSidebar() {
  const location = useLocation();

  // Detect active exam from /exam/:slug
  const activeExamSlug = location.pathname.startsWith("/exam/")
    ? (location.pathname.split("/")[2] ?? null)
    : null;

  // On tablet the sidebar starts collapsed (icon-only); desktop always expanded via CSS
  const [collapsed, setCollapsed] = useState(true);
  const [expandedExam, setExpandedExam] = useState<string | null>(activeExamSlug);

  // Auto-expand the active exam when navigating
  useEffect(() => {
    if (activeExamSlug) setExpandedExam(activeExamSlug);
  }, [activeExamSlug]);

  function handleExamClick(slug: string) {
    if (collapsed) {
      // First click on a collapsed tablet sidebar: expand + open submenu
      setCollapsed(false);
      setExpandedExam(slug);
    } else {
      setExpandedExam((prev) => (prev === slug ? null : slug));
    }
  }

  return (
    <aside
      className={cn(
        // Hidden on mobile; shown from md upward
        "hidden md:flex flex-col shrink-0",
        // Sticky below the header (~4rem / 64px)
        "sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto overscroll-contain",
        "border-r border-border bg-background",
        "transition-[width] duration-300 ease-in-out",
        // Desktop: always full width. Tablet: depends on collapsed state.
        "lg:w-56",
        collapsed ? "md:w-14" : "md:w-56",
      )}
    >
      {/* Tablet-only toggle button */}
      <div className="lg:hidden flex items-center justify-end px-2 py-2 border-b border-border shrink-0">
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="rounded-md p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* "EXAMS" heading */}
      <div className="px-3 pt-4 pb-1 shrink-0">
        <p
          className={cn(
            "text-[10px] font-semibold uppercase tracking-widest text-muted-foreground select-none",
            collapsed ? "hidden lg:block" : "block",
          )}
        >
          Exams
        </p>
      </div>

      {/* Exam list */}
      <nav className="flex-1 py-1">
        {EXAM_CATEGORIES.map((exam) => {
          const Icon = exam.icon;
          const isExpanded = expandedExam === exam.slug;
          const isActive = activeExamSlug === exam.slug;

          return (
            <div key={exam.slug}>
              {/* Exam row */}
              <button
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors text-left",
                  "hover:bg-muted",
                  isActive ? "bg-primary/10 text-primary" : "text-foreground",
                )}
                onClick={() => handleExamClick(exam.slug)}
                aria-expanded={isExpanded}
                aria-label={exam.name}
              >
                <Icon className={cn("h-4 w-4 shrink-0", exam.color)} aria-hidden="true" />
                {/* sr-only keeps label readable by screen readers even when visually hidden on tablet */}
                <span
                  className={cn(
                    "flex-1 truncate",
                    collapsed ? "sr-only lg:not-sr-only" : "",
                  )}
                >
                  {exam.name}
                </span>
                <ChevronRight
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200",
                    collapsed ? "hidden lg:block" : "block",
                    isExpanded && "rotate-90",
                  )}
                  aria-hidden="true"
                />
              </button>

              {/* Submenu — hidden while sidebar is collapsed on tablet */}
              <div
                className={cn(
                  "overflow-hidden transition-[max-height] duration-200 ease-in-out",
                  isExpanded ? "max-h-20" : "max-h-0",
                  collapsed ? "hidden lg:block" : "block",
                )}
              >
                <Link
                  to="/exam/$examSlug"
                  params={{ examSlug: exam.slug }}
                  className={cn(
                    "flex items-center gap-2 pl-10 pr-3 py-2 text-xs transition-colors rounded-r-md",
                    "text-muted-foreground hover:text-foreground hover:bg-muted/60",
                    isActive && "text-primary font-medium",
                  )}
                >
                  <FileText className="h-3 w-3 shrink-0" />
                  <span>Previous Year Question Papers</span>
                </Link>
              </div>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
