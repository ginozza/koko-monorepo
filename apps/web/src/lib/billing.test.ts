import { beforeEach, describe, expect, it } from "vitest";

import {
  clearBillingState,
  getSelectedBillingPlan,
  isBillingRequired,
  setBillingRequired,
  setSelectedBillingPlan,
} from "@/lib/billing";

describe("billing local state", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("toggles billing required state", () => {
    setBillingRequired(true);
    expect(isBillingRequired()).toBe(true);

    setBillingRequired(false);
    expect(isBillingRequired()).toBe(false);
  });

  it("stores and reads selected plan", () => {
    expect(getSelectedBillingPlan()).toBe("guided");

    setSelectedBillingPlan("base");
    expect(getSelectedBillingPlan()).toBe("base");
  });

  it("clears all persisted billing state", () => {
    setBillingRequired(true);
    setSelectedBillingPlan("guided");

    clearBillingState();

    expect(isBillingRequired()).toBe(false);
    expect(getSelectedBillingPlan()).toBe("guided");
  });
});
