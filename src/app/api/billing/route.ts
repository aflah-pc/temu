import { NextRequest, NextResponse } from "next/server";
import {
  BILLING_PLANS,
  CREDIT_COST_PER_GENERATION,
  getBillingMode,
  getCreditAccount,
  listTransactions,
} from "@/lib/billing";
import type { BillingSummaryResponse } from "@/lib/billing-types";
import { resolveUserId } from "@/lib/store";

export async function GET(request: NextRequest) {
  const userId = resolveUserId(request.headers.get("x-user-id"));
  const billingMode = getBillingMode();
  const [account, transactions] = await Promise.all([
    getCreditAccount(userId),
    listTransactions(userId),
  ]);

  const payload: BillingSummaryResponse = {
    billingMode,
    livePaymentsConfigured: billingMode !== "sandbox",
    account,
    plans: BILLING_PLANS,
    transactions,
    creditCostPerGeneration: CREDIT_COST_PER_GENERATION,
    notice:
      billingMode === "sandbox"
        ? "Sandbox Test Billing is active. Switching plans or activating Unlimited Studio does NOT charge any real card or UPI account. Connect Razorpay or Stripe keys in Vercel to accept real payments. Note: in-app unlimited credits apply to FrameForge only — third-party AI video APIs still bill per clip."
        : `Live ${billingMode.toUpperCase()} payment mode configured server-side.`,
  };

  return NextResponse.json(payload, { status: 200 });
}
