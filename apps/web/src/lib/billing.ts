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
  amountInCents: number;
  signature: string;
  publicKey: string;
};

export const createCheckout = async (plan: string, mode?: string): Promise<CheckoutResponse> => {
  const res = await fetch("/api/billing/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...csrfHeaders(), "Idempotency-Key": checkoutKey(`${plan}:${mode || "monthly"}`) },
    credentials: "include",
    body: JSON.stringify({ plan, mode: mode || "monthly", accepted: true }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "No fue posible iniciar el pago.");
  }
  return res.json();
};

export function checkoutKey(scope: string): string {
 const key = 'koko:checkout:' + scope;
 try { const prior = sessionStorage.getItem(key); if (prior) return prior;
 const value = crypto.randomUUID(); sessionStorage.setItem(key, value); return value;
 } catch { return crypto.randomUUID(); }
}
export function clearCheckoutKey(scope: string) { try { sessionStorage.removeItem('koko:checkout:' + scope); } catch { /* storage unavailable */ } }
export type VerifiedTransaction = {status:string; fulfillmentStatus:string; reference:string; paymentType:string};
export async function syncPayment(reference:string,id:string):Promise<VerifiedTransaction> {
 const response = await fetch('/api/billing/transactions/'+encodeURIComponent(reference)+'/sync', {
 method:'POST',credentials:'include',headers:{'Content-Type':'application/json',...csrfHeaders()},body:JSON.stringify({id})});
 const result=await response.json();if(!response.ok)throw new Error(result.error||'No se pudo verificar el pago. No repitas la compra.');return result;
}
