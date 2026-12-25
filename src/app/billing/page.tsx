"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  CreditCard,
  Infinity as InfinityIcon,
  Info,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { BillingSummaryResponse, PlanId } from "@/lib/billing-types";

export default function BillingPage() {
  const [summary, setSummary] = useState<BillingSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyPlan, setBusyPlan] = useState<PlanId | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refreshBilling() {
    const res = await fetch("/api/billing", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as BillingSummaryResponse;
      setSummary(data);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/billing", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: BillingSummaryResponse | null) => {
        if (active && data) setSummary(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSelectPlan(planId: PlanId) {
    setBusyPlan(planId);
    setFeedback(null);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Unable to update plan.");
        return;
      }
      setFeedback(data.message ?? "Plan updated.");
      await refreshBilling();
    } catch {
      setError("Network error while updating billing plan.");
    } finally {
      setBusyPlan(null);
    }
  }

  const account = summary?.account;

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
          Billing &amp; Unlimited Credits
        </h1>
        <p className="text-sm text-zinc-400">
          Manage your FrameForge credits, switch plans, and connect live
          Razorpay or Stripe payments whenever you launch.
        </p>
      </header>

      {/* Current Account Summary */}
      <section className="surface-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-wider text-zinc-400">
            Current Credit Balance
          </p>
          <div className="flex items-center gap-2.5">
            {account?.isUnlimited ? (
              <span className="inline-flex items-center gap-2 text-2xl sm:text-3xl font-semibold text-purple-300">
                <InfinityIcon className="h-7 w-7" />
                Unlimited Credits
              </span>
            ) : (
              <span className="text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                {loading ? "—" : `${account?.balance ?? 0} Credits`}
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-400">
            Active plan:{" "}
            <strong className="text-zinc-200 uppercase">
              {account?.planId ?? "free"}
            </strong>{" "}
            · Cost per generation:{" "}
            <strong className="text-zinc-200">
              {summary?.creditCostPerGeneration ?? 5} credits
            </strong>
          </p>
        </div>

        <div className="inline-flex items-center gap-2 self-start sm:self-center rounded-full border border-purple-500/35 bg-purple-500/15 px-3.5 py-1.5 text-xs font-medium text-purple-200">
          <CreditCard className="h-3.5 w-3.5 text-purple-400" />
          {summary?.livePaymentsConfigured
            ? `Live ${summary.billingMode.toUpperCase()} Payments`
            : "Sandbox Test Billing (₹0 charged)"}
        </div>
      </section>

      {/* Honest Billing Notice */}
      {summary?.notice && (
        <div className="flex items-start gap-2.5 rounded-xl border border-purple-500/25 bg-purple-500/10 p-4 text-xs text-purple-100 leading-relaxed">
          <Info className="h-4 w-4 text-purple-400 shrink-0 mt-0.5" />
          <p>{summary.notice}</p>
        </div>
      )}

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/12 p-3.5 text-xs text-emerald-200">
          <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/12 p-3.5 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Pricing Plans */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(summary?.plans ?? []).map((plan) => {
          const isCurrent = account?.planId === plan.id;
          return (
            <div
              key={plan.id}
              className={`surface-card p-5 flex flex-col justify-between gap-5 ${
                plan.recommended
                  ? "border-purple-500/50 bg-purple-950/15"
                  : ""
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-white">
                    {plan.name}
                  </h2>
                  {plan.recommended && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-purple-600/25 border border-purple-500/40 px-2.5 py-0.5 text-[10px] font-medium text-purple-200">
                      <Sparkles className="h-2.5 w-2.5" />
                      Best Value
                    </span>
                  )}
                </div>

                <div>
                  <p className="text-2xl font-semibold text-white">
                    ₹{plan.priceMonthlyInr}
                    <span className="text-xs font-normal text-zinc-400">
                      {" "}
                      / mo (${plan.priceMonthlyUsd})
                    </span>
                  </p>
                  <p className="text-xs text-zinc-400 mt-1">{plan.tagline}</p>
                </div>

                <ul className="space-y-2 text-xs text-zinc-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="h-3.5 w-3.5 text-purple-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={busyPlan !== null || isCurrent}
                onClick={() => handleSelectPlan(plan.id)}
                className={`w-full rounded-xl px-4 py-3 text-xs font-semibold min-h-[44px] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  plan.recommended && !isCurrent
                    ? "purple-cta"
                    : "border border-white/15 bg-white/5 text-zinc-100 hover:bg-white/10"
                }`}
              >
                {busyPlan === plan.id
                  ? "Updating..."
                  : isCurrent
                  ? "Current Plan"
                  : summary?.livePaymentsConfigured && plan.priceMonthlyInr > 0
                  ? `Checkout ${plan.name}`
                  : `Activate ${plan.name} (Sandbox)`}
              </button>
            </div>
          );
        })}
      </section>

      {/* Credit Ledger */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-white">
          Credit Transaction History
        </h2>
        <div className="surface-card overflow-hidden">
          {summary && summary.transactions.length > 0 ? (
            <div className="divide-y divide-white/6">
              {summary.transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm text-zinc-100 truncate">
                      {tx.description}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {new Date(tx.createdAt).toLocaleString()} · {tx.mode.toUpperCase()}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-mono font-semibold shrink-0 ${
                      tx.type === "spend"
                        ? "text-red-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {tx.type === "plan_upgrade" && tx.amount === 0
                      ? "∞ Unlimited"
                      : tx.amount > 0
                      ? `+${tx.amount}`
                      : tx.amount}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="p-6 text-center text-xs text-zinc-400">
              No credit transactions recorded yet.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
