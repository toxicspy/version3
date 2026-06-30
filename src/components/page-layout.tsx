import { type ReactNode } from "react";
import { SiteHeader, SiteFooter } from "./site-header";
import { ExamSidebar } from "./exam-sidebar";

interface PageLayoutProps {
  children: ReactNode;
}

/**
 * Standard page shell: sticky header + sticky exam sidebar (desktop/tablet) + main content + footer.
 * On mobile the sidebar is hidden and the hamburger menu in the header is used instead.
 */
export function PageLayout({ children }: PageLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <div className="flex flex-1">
        <ExamSidebar />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
      <SiteFooter />
    </div>
  );
}
