import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Use — TradeEdge Toolkit" },
      { name: "description", content: "Terms for using the TradeEdge Toolkit trading journal and calculators." },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <div className="container mx-auto max-w-3xl px-4 py-16 space-y-6">
      <header className="space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold">Terms of Use</h1>
        <p className="text-sm text-muted-foreground">Last updated: today</p>
      </header>

      <section className="space-y-3 text-sm text-muted-foreground">
        <h2 className="font-display text-lg font-semibold text-foreground">Educational use only</h2>
        <p>
          TradeEdge Toolkit is a journaling and analysis aid. Nothing in the app is financial advice,
          and no calculator, level or structure readout is a recommendation to trade.
        </p>

        <h2 className="font-display text-lg font-semibold text-foreground">Your account</h2>
        <p>
          Keep your sign-in credentials secure. You are responsible for activity performed with your
          account, including trades and notes you record.
        </p>

        <h2 className="font-display text-lg font-semibold text-foreground">Market data</h2>
        <p>
          Prices and rates come from third-party sources and may be delayed or inaccurate. Always
          confirm levels with your broker before acting.
        </p>

        <h2 className="font-display text-lg font-semibold text-foreground">Risk</h2>
        <p>
          Trading involves substantial risk of loss. Past performance shown in your journal does not
          predict future results.
        </p>
      </section>
    </div>
  );
}
