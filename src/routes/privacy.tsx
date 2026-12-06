import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — TradeEdge Toolkit" },
      { name: "description", content: "How TradeEdge Toolkit stores and protects your trading data." },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <div className="container mx-auto max-w-3xl px-4 py-16 space-y-6">
      <header className="space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">Last updated: today</p>
      </header>

      <section className="space-y-3 text-sm text-muted-foreground">
        <h2 className="font-display text-lg font-semibold text-foreground">What we store</h2>
        <p>
          Your account is managed by our authentication provider. We store the email address you sign
          up with and the trades, notes and settings you create in the app.
        </p>

        <h2 className="font-display text-lg font-semibold text-foreground">How we use it</h2>
        <p>
          Your data is used only to run the toolkit: showing your journal, analytics and calculators.
          We do not sell your data or share it with advertisers.
        </p>

        <h2 className="font-display text-lg font-semibold text-foreground">Where it lives</h2>
        <p>
          Data is stored in a hosted Postgres database with row-level security, so only your signed-in
          account can read your own rows.
        </p>

        <h2 className="font-display text-lg font-semibold text-foreground">Your control</h2>
        <p>
          You can delete your trades at any time from the journal. To remove your account and all
          associated data, contact us from the contact page.
        </p>
      </section>
    </div>
  );
}
