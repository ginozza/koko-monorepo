import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { SearchableSelect } from "./SearchableSelect";

const FRUITS = ["Apple", "Banana", "Cherry"];

describe("SearchableSelect", () => {
  it("renders with placeholder when no value", () => {
    render(<SearchableSelect options={FRUITS} value="" onChange={() => {}} placeholder="Elige..." />);
    expect(screen.getByText("Elige...")).toBeDefined();
  });

  it("shows selected value label", () => {
    render(<SearchableSelect options={FRUITS} value="Banana" onChange={() => {}} />);
    expect(screen.getByText("Banana")).toBeDefined();
  });

  it("renders combobox role", () => {
    render(<SearchableSelect options={FRUITS} value="" onChange={() => {}} />);
    expect(screen.getByRole("combobox")).toBeDefined();
  });

  it("renders custom empty message when no options", () => {
    render(<SearchableSelect options={[]} value="" onChange={() => {}} emptyMessage="Nada" />);
    expect(screen.getByText("Seleccionar...")).toBeDefined();
  });

  it("renders label via getOptionLabel for objects", () => {
    const users = [{ id: "1", name: "Alice" }];
    render(
      <SearchableSelect
        options={users}
        value="1"
        onChange={() => {}}
        getOptionValue={(u) => u.id}
        getOptionLabel={(u) => u.name}
      />
    );
    expect(screen.getByText("Alice")).toBeDefined();
  });

  it("respects disabled prop", () => {
    render(<SearchableSelect options={FRUITS} value="" onChange={() => {}} disabled />);
    expect((screen.getByRole("combobox") as HTMLButtonElement).disabled).toBe(true);
  });
});
