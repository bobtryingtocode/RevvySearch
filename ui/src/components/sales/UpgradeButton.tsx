import { useMutation } from "@tanstack/react-query";
import { billingApi } from "../../api/billing";

export function UpgradeButton({ plan = "pro" }: { plan?: string }) {
  const mutation = useMutation({
    mutationFn: () => billingApi.createCheckout(plan),
    onSuccess: (data) => {
      if (data.url) window.location.href = data.url;
    },
  });

  return (
    <button
      onClick={() => mutation.mutate()}
      disabled={mutation.isPending}
      className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
    >
      {mutation.isPending ? "Loading..." : `Upgrade to ${plan.charAt(0).toUpperCase() + plan.slice(1)}`}
    </button>
  );
}
