import type { EmailOtpType, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export const AUTH_REDIRECT_STORAGE_KEY = "tradeedge.auth.redirect";
export const AUTH_CALLBACK_PATH = "/auth/callback";

const DEFAULT_REDIRECT = "/dashboard";

const EMAIL_OTP_TYPES: EmailOtpType[] = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

export function getSafeAuthRedirect(raw: string | null | undefined, fallback = DEFAULT_REDIRECT) {
  if (!raw) return fallback;

  try {
    const decoded = decodeURIComponent(raw).trim();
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

export function readAuthRedirect(fallback = DEFAULT_REDIRECT) {
  if (typeof window === "undefined") return fallback;
  return getSafeAuthRedirect(window.sessionStorage.getItem(AUTH_REDIRECT_STORAGE_KEY), fallback);
}

export function clearAuthRedirect() {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(AUTH_REDIRECT_STORAGE_KEY);
}

/**
 * Absolute URL that Supabase (and the email templates) should send the user back to.
 * `redirect` is validated on the way back in by getSafeAuthRedirect.
 */
export function getAuthCallbackUrl(redirectPath: string = DEFAULT_REDIRECT) {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const target = getSafeAuthRedirect(redirectPath);
  return `${origin}${AUTH_CALLBACK_PATH}?redirect=${encodeURIComponent(target)}`;
}

function decodeParam(value: string | null) {
  if (!value) return null;
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

function friendlyAuthError(error: { message?: string; code?: string } | null | undefined) {
  const message = error?.message ?? "Authentication failed";
  if (/code verifier|both auth code and code verifier/i.test(message)) {
    return "This sign-in link was opened in a different browser. Please start the sign-in again.";
  }
  if (/expired|invalid/i.test(message)) {
    return "This sign-in link is invalid or has expired. Please request a new one.";
  }
  return message;
}

export function hasAuthParamsInUrl(url: string) {
  try {
    const parsed = new URL(url, typeof window === "undefined" ? "http://localhost" : undefined);
    const hash = new URLSearchParams(parsed.hash.replace(/^#/, ""));
    return (
      parsed.searchParams.has("code") ||
      parsed.searchParams.has("token_hash") ||
      parsed.searchParams.has("error") ||
      hash.has("access_token") ||
      hash.has("error")
    );
  } catch {
    return false;
  }
}

/** Removes the one-time auth parameters from the address bar after they were consumed. */
export function clearAuthParamsFromUrl() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const removable = ["code", "token_hash", "type", "error", "error_code", "error_description"];
  let changed = false;
  for (const key of removable) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  if (url.hash) {
    url.hash = "";
    changed = true;
  }
  if (changed) window.history.replaceState({}, "", `${url.pathname}${url.search}`);
}

async function currentSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    console.error("[auth] Session lookup failed", error);
    return null;
  }
  return data.session ?? null;
}

/**
 * Completes a sign-in that came back from Supabase: either an OAuth / email
 * confirmation code (PKCE), a token_hash OTP link, or an implicit hash session.
 */
export async function exchangeOAuthCodeFromUrl(url: string): Promise<Session | null> {
  const parsed = new URL(url, typeof window === "undefined" ? "http://localhost" : undefined);
  const params = parsed.searchParams;
  const hash = new URLSearchParams(parsed.hash.replace(/^#/, ""));

  const providerError = params.get("error") ?? hash.get("error");
  if (providerError) {
    const description =
      decodeParam(params.get("error_description") ?? hash.get("error_description")) ?? providerError;
    console.error("[auth] Provider returned an error", providerError, description);
    throw new Error(description);
  }

  const code = params.get("code");
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error("[auth] OAuth code exchange failed", error);
      throw new Error(friendlyAuthError(error));
    }
    return data.session ?? (await currentSession());
  }

  const tokenHash = params.get("token_hash");
  const type = params.get("type");
  if (tokenHash && type && (EMAIL_OTP_TYPES as string[]).includes(type)) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as EmailOtpType,
    });
    if (error) {
      console.error("[auth] Email link verification failed", error);
      throw new Error(friendlyAuthError(error));
    }
    return data.session ?? (await currentSession());
  }

  const accessToken = hash.get("access_token");
  const refreshToken = hash.get("refresh_token");
  if (accessToken && refreshToken) {
    const { data, error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) {
      console.error("[auth] Implicit session restore failed", error);
      throw new Error(friendlyAuthError(error));
    }
    return data.session ?? (await currentSession());
  }

  return currentSession();
}

/**
 * Used by protected routes. Returns the signed-in user or null, and only treats
 * a genuinely missing/invalid session as signed out.
 */
export async function getValidatedUserAfterSessionRestore() {
  const session = await currentSession();
  if (session) return session.user;

  const { data, error } = await supabase.auth.getUser();
  if (error) {
    const code = (error as { code?: string; status?: number }).code;
    if (code === "session_not_found" || code === "bad_jwt" || error.status === 401) return null;
    console.error("[auth] User validation failed", error);
    return null;
  }
  return data.user ?? null;
}
