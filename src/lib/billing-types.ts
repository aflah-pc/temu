export type PlanId = "free" | "pro" | "unlimited";

export type BillingMode = "sandbox" | "razorpay" | "stripe";

export interface BillingPlan {
  id: PlanId;
  name: string;
  tagline: string;
  priceMonthlyInr: number;
  priceMonthlyUsd: number;
  creditsIncluded: number | null; // null = unlimited in-app credits
  isUnlimited: boolean;
  features: string[];
  recommended?: boolean;
}

export interface CreditAccount {
  userId: string;
  planId: PlanId;
  balance: number; // ignored when isUnlimited is true
  isUnlimited: boolean;
  updatedAt: string;
}

export interface CreditTransaction {
  id: string;
  userId: string;
  type: "grant" | "spend" | "refund" | "plan_upgrade";
  amount: number; // positive for grant/refund, negative for spend, 0 for unlimited upgrade
  description: string;
  mode: BillingMode;
  referenceId?: string;
  createdAt: string;
}

export interface BillingSummaryResponse {
  billingMode: BillingMode;
  livePaymentsConfigured: boolean;
  account: CreditAccount;
  plans: BillingPlan[];
  transactions: CreditTransaction[];
  creditCostPerGeneration: number;
  notice: string;
}
