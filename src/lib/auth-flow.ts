import type { AuthError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getAuthRedirectBase } from "@/lib/auth.functions";

export const AUTH_REDIRECT_STORAGE_KEY = "tradeedge.auth.redirect";

export function getSafeAuthRedirect(raw: string | null | undefined, fallback = "/dashboard") {
  if (!raw) return fallback;

  try {
    const decoded = decodeURIComponent(raw);
    if (!decoded.startsWith("/") || decoded.startsWith("//")) return fallback;
    if (decoded.startsWith("/auth")) return fallback;
    return decoded;
  } catch {
    return fallback;
  }
}

export function saveAuthRedirect(path: string) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(AUTH_REDIRECT_STORAGE_KEY, getSafeAuthRedirect(path));
}

export function readAuthRedirect(fallback = "/dashboard") {
  if (typeof window === "undefined") return fallback;
  return getSafeAuthRedirect(window.sessionStorage.getItem(AUTH_REDIRECT_STORAGE_KEY), fallback);
}

export function clearAuthRedirect() {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(AUTH_REDIRECT_STORAGE_KEY);
}

// The redirect path travels in sessionStorage (see saveAuthRedirect), so the callback URL stays
// exactly the configured one: Supabase only accepts redirect targets that match its allow-list.
export async function getAuthCallbackUrl() {
  let configuredUrl: string | null = null;
  try {
    configuredUrl = await getAuthRedirectBase();
  } catch (error) {
    console.error("[auth] Could not load the configured redirect URL", error);
  }
  return configuredUrl ?? `${window.location.origin}/auth/callback`;
}

export function getAuthErrorMessage(error: AuthError) {
  switch (error.code) {
    case "invalid_credentials":
      return "Invalid email or password.";
    case "email_not_confirmed":
      return "Confirm your email first. Check your inbox for the confirmation link.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Too many attempts. Wait a moment and try again.";
    case "weak_password":
      return error.message;
    case "email_exists":
    case "user_already_exists":
      return "An account with this email may already exist. Try signing in instead.";
    default:
      console.error("[auth] Unexpected authentication failure", error);
      return "Something went wrong. Please try again.";
  }
}

export async function getValidatedUserAfterSessionRestore() {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    console.error("[auth] Session restore failed", sessionError);
    return null;
  }
  if (!sessionData.session) return null;

  const { data, error } = await supabase.auth.getUser();
  if (error) {
    console.error("[auth] User validation failed", error);
    return null;
  }

  return data.user ?? null;
}

// supabase-js reads tokens from the URL hash (implicit flow) on client init. Awaiting getSession()
// waits for that work to finish, so the callback never exchanges the same code twice.
export async function exchangeOAuthCodeFromUrl(url: string) {
  const parsed = new URL(url);
  const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
  const providerError = parsed.searchParams.get("error") ?? hashParams.get("error");

  if (providerError) {
    const description =
      parsed.searchParams.get("error_description") ?? hashParams.get("error_description");
    throw new Error(description ?? providerError);
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) {
    console.error("[auth] OAuth session restore failed", error);
    throw error;
  }
  return data.session ?? null;
}
