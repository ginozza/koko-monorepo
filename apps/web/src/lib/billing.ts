import { csrfHeaders } from "@/lib/csrf";

const BILLING_REQUIRED_KEY = "bn_billing_required";
const BILLING_PLAN_KEY = "bn_billing_plan";

const readStorage = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStorage = (key: string, value: string | null) => {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures on restricted mobile browsers or private mode.
  }
};

export const setBillingRequired = (required: boolean) => {
  writeStorage(BILLING_REQUIRED_KEY, required ? "1" : null);
};

export const isBillingRequired = () => readStorage(BILLING_REQUIRED_KEY) === "1";

export const setSelectedBillingPlan = (plan: string) => {
  writeStorage(BILLING_PLAN_KEY, plan);
};

export const getSelectedBillingPlan = () => readStorage(BILLING_PLAN_KEY) || "pro";

export const clearBillingState = () => {
  writeStorage(BILLING_REQUIRED_KEY, null);
  writeStorage(BILLING_PLAN_KEY, null);
};

export type CheckoutResponse = {
  reference: string;
  amountCop: number;
  signature: string;
  publicKey: string;
};

export const createCheckout = async (plan: string, mode?: string): Promise<CheckoutResponse> => {
  const res = await fetch("/api/billing/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...csrfHeaders() },
    credentials: "include",
    body: JSON.stringify({ plan, mode: mode || "monthly" }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "No fue posible iniciar el pago.");
  }
  return res.json();
};
