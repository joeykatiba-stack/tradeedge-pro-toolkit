import { createServerFn } from "@tanstack/react-start";

export const getAuthRedirectBase = createServerFn({ method: "GET" }).handler(
  async () => process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL || null,
);
