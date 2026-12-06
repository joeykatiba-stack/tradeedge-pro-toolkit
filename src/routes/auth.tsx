import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { LineChart } from "lucide-react";
import {
  clearAuthParamsFromUrl,
  clearAuthRedirect,
  exchangeOAuthCodeFromUrl,
  getAuthCallbackUrl,
  getSafeAuthRedirect,
  hasAuthParamsInUrl,
  readAuthRedirect,
  saveAuthRedirect,
} from "@/lib/auth-flow";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign In — TradeEdge Toolkit" }, { name: "description", content: "Sign in or create an account on TradeEdge Toolkit." }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading: authLoading, refreshSession } = useAuth();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [completing, setCompleting] = useState(() =>
    typeof window === "undefined" ? false : hasAuthParamsInUrl(window.location.href),
  );

  // Supabase can land here (instead of /auth/callback) when the project's Site URL
  // is the root, so the same one-time code is completed here as a fallback.
  useEffect(() => {
    let cancelled = false;

    async function finishPendingOAuthCallback() {
      if (!hasAuthParamsInUrl(window.location.href)) {
        setCompleting(false);
        return;
      }

      try {
        const session = await exchangeOAuthCodeFromUrl(window.location.href);
        const restored = session ?? (await refreshSession());
        clearAuthParamsFromUrl();
        const target = readAuthRedirect("/dashboard");
        clearAuthRedirect();
        if (restored && !cancelled) navigate({ to: target, replace: true });
      } catch (error) {
        clearAuthParamsFromUrl();
        console.error("[auth] Inline OAuth callback failed", error);
        toast.error(error instanceof Error ? error.message : "Google sign-in failed");
      } finally {
        if (!cancelled) setCompleting(false);
      }
    }

    void finishPendingOAuthCallback();
    return () => { cancelled = true; };
  }, [navigate, refreshSession]);

  useEffect(() => {
    if (!authLoading && !completing && user) navigate({ to: readAuthRedirect("/dashboard"), replace: true });
  }, [authLoading, completing, user, navigate]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault(); setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return toast.error(error.message);
    await refreshSession();
    const target = readAuthRedirect("/dashboard");
    clearAuthRedirect();
    navigate({ to: target, replace: true });
  }

  async function signUp(e: React.FormEvent) {
    e.preventDefault(); setLoading(true);
    const target = readAuthRedirect("/dashboard");
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: {
        emailRedirectTo: getAuthCallbackUrl(target),
        data: { full_name: name },
      },
    });
    setLoading(false);
    if (error) return toast.error(error.message);

    const session = data.session ?? (await refreshSession());
    if (session) {
      clearAuthRedirect();
      toast.success("Account created. Welcome to TradeEdge!");
      navigate({ to: target, replace: true });
      return;
    }
    toast.success("Account created! Check your email to confirm your address.");
  }

  async function google() {
    setLoading(true);
    const redirectPath = getSafeAuthRedirect(readAuthRedirect("/dashboard"));
    saveAuthRedirect(redirectPath);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: getAuthCallbackUrl(redirectPath),
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) {
        console.error("[auth] Google sign-in failed", error);
        const message = /provider is not enabled|unsupported provider/i.test(error.message)
          ? "Google sign-in is not enabled for this project yet. Enable the Google provider in Supabase → Authentication → Providers."
          : error.message;
        toast.error(message);
        setLoading(false);
        return;
      }
      // On success the browser is redirected to Google; keep the loading state.
    } catch (err) {
      console.error("[auth] Google sign-in threw", err);
      toast.error(err instanceof Error ? err.message : "Google sign-in failed");
      setLoading(false);
    }
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) return toast.error(error.message);
    toast.success("Password reset email sent");
    setForgot(false);
  }

  return (
    <div className="container mx-auto px-4 py-16 min-h-[calc(100vh-4rem)] flex items-center justify-center">
      {authLoading || completing || user ? (
        <div className="text-sm text-muted-foreground">Restoring your session…</div>
      ) : (
      <div className="w-full max-w-md glass-strong rounded-3xl p-8">
        <div className="text-center mb-6">
          <span className="inline-grid h-12 w-12 place-items-center rounded-2xl mb-3" style={{ background: "var(--gradient-primary)" }}><LineChart className="h-6 w-6 text-white" /></span>
          <h1 className="font-display text-2xl font-bold">Welcome to TradeEdge</h1>
          <p className="text-sm text-muted-foreground mt-1">Sign in to access your toolkit</p>
        </div>

        {forgot ? (
          <form onSubmit={reset} className="space-y-3">
            <Label>Email</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Button type="submit" className="w-full">Send reset link</Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => setForgot(false)}>Back</Button>
          </form>
        ) : (
          <>
            <Button onClick={google} disabled={loading} variant="outline" className="w-full mb-4" aria-label="Continue with Google">
              <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
                <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.05l3.66 2.84C6.71 7.29 9.14 5.38 12 5.38Z" />
              </svg>
              Continue with Google
            </Button>
            <div className="flex items-center gap-3 text-xs text-muted-foreground mb-4"><span className="h-px flex-1 bg-border" />OR<span className="h-px flex-1 bg-border" /></div>
            <Tabs defaultValue="signin">
              <TabsList className="grid grid-cols-2 w-full"><TabsTrigger value="signin">Sign In</TabsTrigger><TabsTrigger value="signup">Sign Up</TabsTrigger></TabsList>
              <TabsContent value="signin">
                <form onSubmit={signIn} className="space-y-3 mt-4">
                  <div><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
                  <div><Label>Password</Label><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
                  <Button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-primary to-primary-glow text-primary-foreground">{loading ? "Signing in..." : "Sign In"}</Button>
                  <button type="button" className="text-xs text-muted-foreground hover:text-foreground w-full text-center" onClick={() => setForgot(true)}>Forgot password?</button>
                </form>
              </TabsContent>
              <TabsContent value="signup">
                <form onSubmit={signUp} className="space-y-3 mt-4">
                  <div><Label>Full Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
                  <div><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
                  <div><Label>Password (min 6)</Label><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required /></div>
                  <Button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-primary to-primary-glow text-primary-foreground">{loading ? "Creating..." : "Create Account"}</Button>
                </form>
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
      )}
    </div>
  );
}
