import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  clearAuthParamsFromUrl,
  clearAuthRedirect,
  exchangeOAuthCodeFromUrl,
  getSafeAuthRedirect,
  readAuthRedirect,
} from "@/lib/auth-flow";
import { useAuth } from "@/hooks/use-auth";

// NOTE: the trailing underscore in this file name keeps /auth/callback a
// top-level route instead of nesting it inside /auth (whose page renders no
// <Outlet/>, which previously hid this screen entirely).
export const Route = createFileRoute("/auth_/callback")({
  head: () => ({
    meta: [
      { title: "Completing Sign In — TradeEdge Toolkit" },
      { name: "description", content: "Completing secure sign-in for TradeEdge Toolkit." },
    ],
  }),
  component: AuthCallbackPage,
});

function AuthCallbackPage() {
  const navigate = useNavigate();
  const { refreshSession } = useAuth();
  const [message, setMessage] = useState("Completing sign-in…");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function completeSignIn() {
      const currentUrl = window.location.href;
      const params = new URL(currentUrl).searchParams;
      const redirectTo = getSafeAuthRedirect(params.get("redirect"), readAuthRedirect());

      try {
        const exchangedSession = await exchangeOAuthCodeFromUrl(currentUrl);
        const restoredSession = exchangedSession ?? (await refreshSession());

        if (!restoredSession) {
          throw new Error("This sign-in link is invalid or has expired. Please start again.");
        }

        clearAuthParamsFromUrl();
        clearAuthRedirect();
        if (!cancelled) navigate({ to: redirectTo, replace: true });
      } catch (error) {
        console.error("[auth] OAuth callback failed", error);
        const detail = error instanceof Error ? error.message : "Unknown authentication error";
        clearAuthParamsFromUrl();
        if (!cancelled) {
          setFailed(true);
          setMessage(detail);
          toast.error(detail);
        }
      }
    }

    void completeSignIn();
    return () => {
      cancelled = true;
    };
  }, [navigate, refreshSession]);

  return (
    <div className="container mx-auto flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-16">
      <div className="w-full max-w-md glass-strong rounded-3xl p-8 text-center space-y-4">
        <p className="text-sm text-muted-foreground">{message}</p>
        {failed && (
          <Link
            to="/auth"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Back to sign in
          </Link>
        )}
      </div>
    </div>
  );
}
