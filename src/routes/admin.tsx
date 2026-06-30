import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { checkAdmin } from "@/lib/admin-auth.functions";

export const Route = createFileRoute("/admin")({
  beforeLoad: async ({ location }) => {
    if (location.pathname === "/admin/login") return;
    const { isAdmin } = await checkAdmin();
    if (!isAdmin) {
      throw redirect({ to: "/admin/login" });
    }
  },
  component: () => <Outlet />,
});
