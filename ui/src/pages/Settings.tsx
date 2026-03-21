import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { billingApi, oauthApi, type SubscriptionInfo, type OAuthProvider } from "../api/billing";
import { useCompany } from "../context/CompanyContext";

const PLAN_FEATURES: Record<string, { name: string; price: string; features: string[] }> = {
  free: {
    name: "Free",
    price: "$0/mo",
    features: ["5 agent runs/month", "1 MCP connector", "Basic dashboard"],
  },
  pro: {
    name: "Pro",
    price: "$49/mo",
    features: [
      "500 agent runs/month",
      "Unlimited MCP connectors",
      "Lead scoring engine",
      "Territory management",
      "Whitespace & Change agents",
    ],
  },
  enterprise: {
    name: "Enterprise",
    price: "$199/mo",
    features: [
      "Unlimited agent runs",
      "All connectors + custom",
      "Admin dashboard",
      "Priority support",
      "Custom vertical packages",
    ],
  },
};

function SubscriptionCard({ subscription }: { subscription: SubscriptionInfo | undefined }) {
  const currentPlan = subscription?.plan ?? "free";
  const checkoutMutation = useMutation({
    mutationFn: (plan: string) => billingApi.createCheckout(plan),
    onSuccess: (data) => {
      if (data.url) window.location.href = data.url;
    },
  });
  const portalMutation = useMutation({
    mutationFn: () => billingApi.createPortal(),
    onSuccess: (data) => {
      if (data.url) window.location.href = data.url;
    },
  });

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4">Subscription</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Object.entries(PLAN_FEATURES).map(([planId, plan]) => (
          <div
            key={planId}
            className={`rounded-lg border p-4 ${
              currentPlan === planId ? "border-primary bg-primary/5" : "border-border"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold">{plan.name}</h3>
              <span className="text-lg font-bold">{plan.price}</span>
            </div>
            <ul className="space-y-1 mb-4">
              {plan.features.map((f) => (
                <li key={f} className="text-sm text-muted-foreground">
                  {f}
                </li>
              ))}
            </ul>
            {currentPlan === planId ? (
              <span className="inline-block text-xs font-medium bg-primary/10 text-primary px-2 py-1 rounded">
                Current Plan
              </span>
            ) : planId !== "free" ? (
              <button
                onClick={() => checkoutMutation.mutate(planId)}
                disabled={checkoutMutation.isPending}
                className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {checkoutMutation.isPending ? "Loading..." : `Upgrade to ${plan.name}`}
              </button>
            ) : null}
          </div>
        ))}
      </div>
      {currentPlan !== "free" && (
        <button
          onClick={() => portalMutation.mutate()}
          className="mt-4 text-sm text-muted-foreground underline hover:text-foreground"
        >
          Manage billing in Stripe
        </button>
      )}
    </div>
  );
}

function ConnectionsCard({ providers }: { providers: OAuthProvider[] | undefined }) {
  const queryClient = useQueryClient();
  const disconnectMutation = useMutation({
    mutationFn: (provider: string) => oauthApi.disconnect(provider),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["oauth-providers"] }),
  });

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4">Connected Tools</h2>
      <p className="text-sm text-muted-foreground mb-4">
        Connect your CRM, email, and enrichment tools so agents can act on your behalf.
      </p>
      <div className="space-y-3">
        {(providers ?? []).map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-lg border border-border p-3">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded bg-muted flex items-center justify-center text-xs font-bold uppercase">
                {p.id.slice(0, 2)}
              </div>
              <div>
                <p className="text-sm font-medium">{p.name}</p>
                <p className="text-xs text-muted-foreground">
                  {p.connected ? "Connected" : p.configured ? "Ready to connect" : "Not configured"}
                </p>
              </div>
            </div>
            {p.connected ? (
              <button
                onClick={() => disconnectMutation.mutate(p.id)}
                className="text-xs text-destructive hover:underline"
              >
                Disconnect
              </button>
            ) : p.configured ? (
              <a
                href={`/api/oauth/connect/${p.id}`}
                className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                Connect
              </a>
            ) : (
              <span className="text-xs text-muted-foreground">Setup required</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Settings() {
  const subscriptionQuery = useQuery({
    queryKey: ["subscription"],
    queryFn: () => billingApi.getSubscription(),
  });

  const providersQuery = useQuery({
    queryKey: ["oauth-providers"],
    queryFn: () => oauthApi.getProviders(),
  });

  return (
    <div className="mx-auto max-w-4xl space-y-8 p-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground">Manage your subscription, connected tools, and account.</p>
      </div>

      <SubscriptionCard subscription={subscriptionQuery.data} />
      <ConnectionsCard providers={providersQuery.data} />
    </div>
  );
}
