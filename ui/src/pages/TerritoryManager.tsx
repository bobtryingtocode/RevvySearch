import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { territoryApi } from "../api/billing";
import { useCompany } from "../context/CompanyContext";

interface TerritoryRule {
  id: string;
  name: string;
  isActive: boolean;
  filters: Record<string, unknown>;
  type: string;
  createdAt: string;
}

function CreateTerritoryForm({
  companyId,
  onClose,
}: {
  companyId: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [type, setType] = useState("inclusion");
  const [industries, setIndustries] = useState("");
  const [states, setStates] = useState("");
  const [excludedDomains, setExcludedDomains] = useState("");

  const createMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => territoryApi.create(companyId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["territories", companyId] });
      onClose();
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      name,
      type,
      filters: {
        ...(industries && { industries: industries.split(",").map((s) => s.trim()) }),
        ...(states && { states: states.split(",").map((s) => s.trim()) }),
        ...(excludedDomains && { excludedDomains: excludedDomains.split(",").map((s) => s.trim()) }),
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border border-border bg-card p-4 space-y-3">
      <h3 className="font-semibold">Create Territory</h3>
      <input
        type="text"
        placeholder="Territory name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="w-full rounded-md border border-input px-3 py-2 text-sm"
        required
      />
      <div className="flex gap-3">
        <label className="flex items-center gap-1 text-sm">
          <input type="radio" value="inclusion" checked={type === "inclusion"} onChange={() => setType("inclusion")} />
          Inclusion
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="radio" value="exclusion" checked={type === "exclusion"} onChange={() => setType("exclusion")} />
          Exclusion
        </label>
      </div>
      <input
        type="text"
        placeholder="Industries (comma-separated)"
        value={industries}
        onChange={(e) => setIndustries(e.target.value)}
        className="w-full rounded-md border border-input px-3 py-2 text-sm"
      />
      <input
        type="text"
        placeholder="States/Regions (comma-separated)"
        value={states}
        onChange={(e) => setStates(e.target.value)}
        className="w-full rounded-md border border-input px-3 py-2 text-sm"
      />
      <input
        type="text"
        placeholder="Excluded domains (comma-separated)"
        value={excludedDomains}
        onChange={(e) => setExcludedDomains(e.target.value)}
        className="w-full rounded-md border border-input px-3 py-2 text-sm"
      />
      <div className="flex gap-2">
        <button type="submit" className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">
          Create
        </button>
        <button type="button" onClick={onClose} className="rounded-md border border-input px-3 py-1.5 text-sm">
          Cancel
        </button>
      </div>
    </form>
  );
}

export function TerritoryManager() {
  const { selectedCompany } = useCompany();
  const companyId = selectedCompany?.id ?? "";
  const [showCreate, setShowCreate] = useState(false);
  const queryClient = useQueryClient();

  const territoriesQuery = useQuery({
    queryKey: ["territories", companyId],
    queryFn: () => territoryApi.list(companyId),
    enabled: Boolean(companyId),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => territoryApi.delete(companyId, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["territories", companyId] }),
  });

  const territories = (territoriesQuery.data ?? []) as TerritoryRule[];

  return (
    <div className="mx-auto max-w-6xl p-6">
      <header className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold">Territory Manager</h1>
          <p className="text-sm text-muted-foreground">
            Define where your agents are allowed to hunt leads.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          + Create Territory
        </button>
      </header>

      {showCreate && (
        <div className="mb-6">
          <CreateTerritoryForm companyId={companyId} onClose={() => setShowCreate(false)} />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-3">
          {territories.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
              No territories defined. Agents can search all accounts.
            </div>
          ) : (
            territories.map((t) => (
              <div key={t.id} className="rounded-lg border border-border bg-card p-4">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-semibold text-sm">{t.name}</h3>
                  <span
                    className={`text-xs px-2 py-0.5 rounded ${
                      t.isActive
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {t.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mb-2">
                  Type: {t.type} | Created: {new Date(t.createdAt).toLocaleDateString()}
                </p>
                {t.filters && (
                  <div className="text-xs text-muted-foreground space-y-0.5">
                    {(t.filters as Record<string, unknown>).industries && (
                      <p>Industries: {((t.filters as Record<string, string[]>).industries ?? []).join(", ")}</p>
                    )}
                    {(t.filters as Record<string, unknown>).states && (
                      <p>States: {((t.filters as Record<string, string[]>).states ?? []).join(", ")}</p>
                    )}
                    {(t.filters as Record<string, unknown>).excludedDomains && (
                      <p>Excluded: {((t.filters as Record<string, string[]>).excludedDomains ?? []).join(", ")}</p>
                    )}
                  </div>
                )}
                <button
                  onClick={() => deleteMutation.mutate(t.id)}
                  className="mt-2 text-xs text-destructive hover:underline"
                >
                  Delete
                </button>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-2 rounded-lg border border-dashed border-border bg-muted/20 flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <p className="text-muted-foreground text-sm">Territory Reach Visualization</p>
            <p className="text-xs text-muted-foreground mt-1">
              {territories.length > 0
                ? `${territories.filter((t) => t.isActive).length} active rule(s) constraining agent search scope`
                : "No territories defined — agents can search all CRM accounts"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
