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

export const getSelectedBillingPlan = () => readStorage(BILLING_PLAN_KEY) || "guided";

export const clearBillingState = () => {
  writeStorage(BILLING_REQUIRED_KEY, null);
  writeStorage(BILLING_PLAN_KEY, null);
};
