import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  clearAuthParamsFromUrl,
  exchangeOAuthCodeFromUrl,
  hasAuthParamsInUrl,
} from "@/lib/auth-flow";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Reset Password — TradeEdge" }] }),
  component: ResetPage,
});

type Status = "checking" | "ready" | "invalid";

function ResetPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<Status>("checking");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  // The recovery email returns here with a PKCE code (or token_hash). The
  // session has to be established before updateUser can change the password.
  useEffect(() => {
    let cancelled = false;

    async function establishRecoverySession() {
      try {
        if (hasAuthParamsInUrl(window.location.href)) {
          await exchangeOAuthCodeFromUrl(window.location.href);
          clearAuthParamsFromUrl();
        }

        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;

        if (cancelled) return;
        if (data.session) {
          setStatus("ready");
        } else {
          setStatus("invalid");
          setError("This reset link is missing or has expired. Request a new password reset email.");
        }
      } catch (err) {
        console.error("[auth] Password recovery link failed", err);
        if (cancelled) return;
        setStatus("invalid");
        setError(err instanceof Error ? err.message : "This reset link is invalid or has expired.");
      }
    }

    void establishRecoverySession();
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      toast.error("Passwords do not match");
      return;
    }
    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (updateError) return toast.error(updateError.message);
    toast.success("Password updated. You are signed in.");
    navigate({ to: "/dashboard", replace: true });
  }

  return (
    <div className="container mx-auto px-4 py-16 flex items-center justify-center">
      <div className="w-full max-w-md glass-strong rounded-3xl p-8 space-y-4">
        <h1 className="font-display text-2xl font-bold">Set new password</h1>
        {status === "checking" && <p className="text-sm text-muted-foreground">Verifying your reset link…</p>}
        {status === "invalid" && (
          <div className="space-y-3">
            <p className="text-sm text-destructive">{error}</p>
            <Link to="/auth" className="inline-flex text-sm font-medium text-primary underline">
              Back to sign in and request a new link
            </Link>
          </div>
        )}
        {status === "ready" && (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label>New password</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required autoComplete="new-password" />
            </div>
            <div>
              <Label>Confirm new password</Label>
              <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={6} required autoComplete="new-password" />
            </div>
            <Button type="submit" disabled={saving} className="w-full bg-gradient-to-r from-primary to-primary-glow text-primary-foreground">
              {saving ? "Updating…" : "Update password"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
