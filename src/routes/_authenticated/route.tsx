import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { saveAuthRedirect } from "@/lib/auth-flow";

/**
 * Client-side auth gate for every protected route.
 *
 * The guard deliberately renders a deterministic "checking" state on both the
 * server and the first client render (the Supabase session lives in
 * localStorage, so the server can never know it). That keeps hydration stable
 * and still redirects signed-out visitors to /auth, remembering where they were
 * heading so sign-in can return them there.
 */
export const Route = createFileRoute("/_authenticated")({
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const currentHref = useRouterState({
    select: (state) => `${state.location.pathname}${state.location.searchStr ?? ""}`,
  });

  useEffect(() => {
    if (loading || user) return;
    saveAuthRedirect(currentHref);
    void navigate({ to: "/auth", replace: true });
  }, [loading, user, currentHref, navigate]);

  if (loading || !user) {
    return (
      <div className="container mx-auto flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-16">
        <p className="text-sm text-muted-foreground">Checking your session…</p>
      </div>
    );
  }

  return <Outlet />;
}
