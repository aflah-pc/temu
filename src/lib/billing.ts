import crypto from "crypto";
import fs from "fs/promises";
import os from "os";
import path from "path";
import type {
  BillingMode,
  BillingPlan,
  CreditAccount,
  CreditTransaction,
  PlanId,
} from "./billing-types";
import { SERVER_CONFIG, isSupabaseConfigured } from "./config";
import { getSupabaseServerClient } from "./supabase";

export const CREDIT_COST_PER_GENERATION = 5;
export const DEFAULT_FREE_CREDITS = 25;

export const BILLING_PLANS: BillingPlan[] = [
  {
    id: "free",
    name: "Starter Free",
    tagline: "Zero-cost testing & exploration",
    priceMonthlyInr: 0,
    priceMonthlyUsd: 0,
    creditsIncluded: DEFAULT_FREE_CREDITS,
    isUnlimited: false,
    features: [
      "25 starter app credits",
      "Text-to-Video & Image-to-Video studio",
      "5 credits per generation job",
      "DEMO mode sample clips (free)",
    ],
  },
  {
    id: "pro",
    name: "Creator Pro",
    tagline: "For regular video creation",
    priceMonthlyInr: 499,
    priceMonthlyUsd: 6,
    creditsIncluded: 250,
    isUnlimited: false,
    features: [
      "250 monthly app credits (50 clips)",
      "Priority async job queue",
      "Full MP4 download & history",
      "Connect your own cloud AI provider",
    ],
  },
  {
    id: "unlimited",
    name: "Unlimited Studio",
    tagline: "No in-app credit cap (fair-use rate limit)",
    priceMonthlyInr: 1499,
    priceMonthlyUsd: 18,
    creditsIncluded: null,
    isUnlimited: true,
    recommended: true,
    features: [
      "Unlimited in-app credits (no deduction)",
      "No per-job credit limits in FrameForge",
      "Auto-refund protection on failed jobs",
      "Ready for Razorpay / Stripe live billing",
    ],
  },
];

export function getBillingMode(): BillingMode {
  const razorpayConfigured = Boolean(
    process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  );
  if (razorpayConfigured) return "razorpay";

  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
  if (stripeConfigured) return "stripe";

  return "sandbox";
}

export function getPlanById(planId: PlanId): BillingPlan {
  return BILLING_PLANS.find((p) => p.id === planId) ?? BILLING_PLANS[0];
}

interface BillingSnapshot {
  accounts: Record<string, CreditAccount>;
  transactions: CreditTransaction[];
}

const globalBilling = globalThis as typeof globalThis & {
  __frameforgeBilling?: BillingSnapshot;
  __frameforgeBillingDir?: string;
};

const memoryBilling: BillingSnapshot =
  globalBilling.__frameforgeBilling ?? {
    accounts: {},
    transactions: [],
  };
globalBilling.__frameforgeBilling = memoryBilling;

async function getWritableBillingFile(): Promise<string | null> {
  const candidates = [
    globalBilling.__frameforgeBillingDir,
    SERVER_CONFIG.dataDir,
    path.join(os.tmpdir(), "frameforge-data"),
  ].filter((v): v is string => Boolean(v));

  for (const dir of candidates) {
    try {
      await fs.mkdir(dir, { recursive: true });
      const testPath = path.join(dir, ".billing-write-test");
      await fs.writeFile(testPath, "ok", "utf8");
      await fs.unlink(testPath).catch(() => {});
      globalBilling.__frameforgeBillingDir = dir;
      return path.join(dir, "billing.json");
    } catch {
      continue;
    }
  }
  return null;
}

async function readLocalBilling(): Promise<BillingSnapshot> {
  const filePath = await getWritableBillingFile();
  if (!filePath) return memoryBilling;
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<BillingSnapshot>;
    if (parsed && typeof parsed.accounts === "object" && Array.isArray(parsed.transactions)) {
      memoryBilling.accounts = parsed.accounts;
      memoryBilling.transactions = parsed.transactions;
    }
  } catch {
    // Use memoryBilling
  }
  return memoryBilling;
}

async function writeLocalBilling(snapshot: BillingSnapshot): Promise<void> {
  memoryBilling.accounts = snapshot.accounts;
  memoryBilling.transactions = snapshot.transactions.slice(0, 200);
  const filePath = await getWritableBillingFile();
  if (!filePath) return;
  try {
    const tmp = `${filePath}.${Date.now()}.tmp`;
    await fs.writeFile(
      /*turbopackIgnore: true*/ tmp,
      JSON.stringify(memoryBilling, null, 2),
      "utf8"
    );
    await fs.rename(/*turbopackIgnore: true*/ tmp, /*turbopackIgnore: true*/ filePath);
  } catch {
    // Keep in memory
  }
}

export async function getCreditAccount(userId: string): Promise<CreditAccount> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("credit_accounts")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (data) {
        return {
          userId: data.user_id,
          planId: data.plan_id as PlanId,
          balance: Number(data.balance ?? 0),
          isUnlimited: Boolean(data.is_unlimited),
          updatedAt: data.updated_at,
        };
      }
    }
  }

  const snapshot = await readLocalBilling();
  if (!snapshot.accounts[userId]) {
    const now = new Date().toISOString();
    snapshot.accounts[userId] = {
      userId,
      planId: "free",
      balance: DEFAULT_FREE_CREDITS,
      isUnlimited: false,
      updatedAt: now,
    };
    snapshot.transactions.unshift({
      id: `tx_${crypto.randomBytes(6).toString("hex")}`,
      userId,
      type: "grant",
      amount: DEFAULT_FREE_CREDITS,
      description: "Starter Free plan initial credits",
      mode: getBillingMode(),
      createdAt: now,
    });
    await writeLocalBilling(snapshot);
  }
  return snapshot.accounts[userId];
}

async function saveAccountAndTx(
  account: CreditAccount,
  tx: CreditTransaction
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServerClient();
    if (supabase) {
      await supabase.from("credit_accounts").upsert({
        user_id: account.userId,
        plan_id: account.planId,
        balance: account.balance,
        is_unlimited: account.isUnlimited,
        updated_at: account.updatedAt,
      });
      await supabase.from("credit_transactions").insert({
        id: tx.id,
        user_id: tx.userId,
        type: tx.type,
        amount: tx.amount,
        description: tx.description,
        mode: tx.mode,
        reference_id: tx.referenceId ?? null,
        created_at: tx.createdAt,
      });
    }
  }

  const snapshot = await readLocalBilling();
  snapshot.accounts[account.userId] = account;
  snapshot.transactions = [tx, ...snapshot.transactions].slice(0, 200);
  await writeLocalBilling(snapshot);
}

export async function listTransactions(userId: string): Promise<CreditTransaction[]> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("credit_transactions")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (!error && data) {
        return data.map((row) => ({
          id: row.id,
          userId: row.user_id,
          type: row.type,
          amount: Number(row.amount),
          description: row.description,
          mode: row.mode as BillingMode,
          referenceId: row.reference_id ?? undefined,
          createdAt: row.created_at,
        }));
      }
    }
  }

  const snapshot = await readLocalBilling();
  return snapshot.transactions
    .filter((t) => t.userId === userId)
    .slice(0, 50);
}

export async function consumeCreditsForJob(
  userId: string,
  jobId: string,
  cost = CREDIT_COST_PER_GENERATION
): Promise<{ ok: boolean; account: CreditAccount; charged: number; error?: string }> {
  const account = await getCreditAccount(userId);
  if (account.isUnlimited) {
    return { ok: true, account, charged: 0 };
  }

  if (account.balance < cost) {
    return {
      ok: false,
      account,
      charged: 0,
      error: `Insufficient credits (${account.balance} left, need ${cost}). Open Billing to switch to Pro or Unlimited Studio.`,
    };
  }

  const now = new Date().toISOString();
  const updated: CreditAccount = {
    ...account,
    balance: account.balance - cost,
    updatedAt: now,
  };
  await saveAccountAndTx(updated, {
    id: `tx_${crypto.randomBytes(6).toString("hex")}`,
    userId,
    type: "spend",
    amount: -cost,
    description: `Video generation job ${jobId}`,
    mode: getBillingMode(),
    referenceId: jobId,
    createdAt: now,
  });

  return { ok: true, account: updated, charged: cost };
}

export async function refundCreditsForJob(
  userId: string,
  jobId: string,
  amount: number
): Promise<void> {
  if (amount <= 0) return;
  const account = await getCreditAccount(userId);
  if (account.isUnlimited) return;

  const now = new Date().toISOString();
  const updated: CreditAccount = {
    ...account,
    balance: account.balance + amount,
    updatedAt: now,
  };
  await saveAccountAndTx(updated, {
    id: `tx_${crypto.randomBytes(6).toString("hex")}`,
    userId,
    type: "refund",
    amount,
    description: `Auto-refund for failed job ${jobId}`,
    mode: getBillingMode(),
    referenceId: jobId,
    createdAt: now,
  });
}

export async function activatePlan(
  userId: string,
  planId: PlanId,
  mode: BillingMode,
  referenceId?: string
): Promise<CreditAccount> {
  const plan = getPlanById(planId);
  const current = await getCreditAccount(userId);
  const now = new Date().toISOString();

  const updated: CreditAccount = {
    userId,
    planId: plan.id,
    balance: plan.isUnlimited
      ? current.balance
      : plan.id === "free"
      ? Math.max(current.balance, DEFAULT_FREE_CREDITS)
      : current.balance + (plan.creditsIncluded ?? 0),
    isUnlimited: plan.isUnlimited,
    updatedAt: now,
  };

  await saveAccountAndTx(updated, {
    id: `tx_${crypto.randomBytes(6).toString("hex")}`,
    userId,
    type: "plan_upgrade",
    amount: plan.isUnlimited ? 0 : plan.creditsIncluded ?? 0,
    description:
      mode === "sandbox"
        ? `Activated ${plan.name} (Sandbox Test Mode — no real charge)`
        : `Activated ${plan.name} via ${mode}`,
    mode,
    referenceId,
    createdAt: now,
  });

  return updated;
}
