import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getValidatedUserAfterSessionRestore, saveAuthRedirect } from "@/lib/auth-flow";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const user = await getValidatedUserAfterSessionRestore();
    if (!user) {
      // Remember where the user was heading so sign-in can return them there.
      saveAuthRedirect(`${location.pathname}${location.searchStr ?? ""}`);
      throw redirect({ to: "/auth" });
    }
    return { user };
  },
  component: () => <Outlet />,
});
