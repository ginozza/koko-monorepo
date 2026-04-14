const BILLING_REQUIRED_KEY = "bn_billing_required";
const BILLING_PLAN_KEY = "bn_billing_plan";

export const setBillingRequired = (required: boolean) => {
  if (required) {
    localStorage.setItem(BILLING_REQUIRED_KEY, "1");
    return;
  }
  localStorage.removeItem(BILLING_REQUIRED_KEY);
};

export const isBillingRequired = () => localStorage.getItem(BILLING_REQUIRED_KEY) === "1";

export const setSelectedBillingPlan = (plan: string) => {
  localStorage.setItem(BILLING_PLAN_KEY, plan);
};

export const getSelectedBillingPlan = () => localStorage.getItem(BILLING_PLAN_KEY) || "guided";

export const clearBillingState = () => {
  localStorage.removeItem(BILLING_REQUIRED_KEY);
  localStorage.removeItem(BILLING_PLAN_KEY);
};
