import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { activatePlan, getBillingMode, getPlanById } from "@/lib/billing";
import { checkRateLimit } from "@/lib/rate-limit";
import { resolveUserId } from "@/lib/store";

const checkoutSchema = z.object({
  planId: z.enum(["free", "pro", "unlimited"]),
});

export async function POST(request: NextRequest) {
  const rate = checkRateLimit(request, "billing-checkout");
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many billing requests. Please wait a moment." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please select a valid plan: free, pro, or unlimited." },
      { status: 400 }
    );
  }

  const userId = resolveUserId(request.headers.get("x-user-id"));
  const billingMode = getBillingMode();
  const plan = getPlanById(parsed.data.planId);

  // If live Razorpay/Stripe is configured and the plan is paid, return real checkout stub
  if (billingMode !== "sandbox" && plan.priceMonthlyInr > 0) {
    const orderId = `ord_${crypto.randomBytes(6).toString("hex")}`;
    return NextResponse.json(
      {
        status: "requires_payment_verification",
        billingMode,
        orderId,
        amountInr: plan.priceMonthlyInr,
        amountUsd: plan.priceMonthlyUsd,
        plan,
        message: `Live ${billingMode.toUpperCase()} keys detected. Complete payment verification via your gateway webhook before activating paid plans.`,
      },
      { status: 202 }
    );
  }

  // Sandbox / free plan activation (explicitly flagged as sandbox test, zero real charge)
  const referenceId = `sandbox_${crypto.randomBytes(6).toString("hex")}`;
  const account = await activatePlan(userId, plan.id, billingMode, referenceId);

  return NextResponse.json(
    {
      status: "activated",
      billingMode,
      isSandbox: billingMode === "sandbox",
      plan,
      account,
      message:
        billingMode === "sandbox"
          ? `${plan.name} activated in Sandbox Test Mode (no real money charged).`
          : `${plan.name} activated.`,
    },
    { status: 200 }
  );
}
