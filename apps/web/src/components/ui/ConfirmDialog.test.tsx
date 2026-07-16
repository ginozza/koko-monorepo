import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ConfirmDialog } from "./ConfirmDialog";

describe("ConfirmDialog", () => {
  it("renders when open", () => {
    render(
      <ConfirmDialog
        open={true}
        onOpenChange={() => {}}
        title="¿Eliminar?"
        description="Esta acción no se puede deshacer."
        onConfirm={() => {}}
      />
    );
    expect(screen.getByText("¿Eliminar?")).toBeDefined();
    expect(screen.getByText("Esta acción no se puede deshacer.")).toBeDefined();
  });

  it("calls onConfirm when confirm button clicked", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open={true}
        onOpenChange={() => {}}
        title="Test"
        description="Test description"
        onConfirm={onConfirm}
      />
    );
    fireEvent.click(screen.getByText("Confirmar"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("calls onOpenChange when cancel clicked", () => {
    const onOpenChange = vi.fn();
    render(
      <ConfirmDialog
        open={true}
        onOpenChange={onOpenChange}
        title="Test"
        description="Test"
        onConfirm={() => {}}
      />
    );
    fireEvent.click(screen.getByText("Cancelar"));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("disables confirm button when loading", () => {
    render(
      <ConfirmDialog
        open={true}
        onOpenChange={() => {}}
        title="Test"
        description="Test"
        onConfirm={() => {}}
        loading={true}
      />
    );
    const btn = screen.getByText("Procesando...");
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it("uses custom labels", () => {
    render(
      <ConfirmDialog
        open={true}
        onOpenChange={() => {}}
        title="Test"
        description="Test"
        onConfirm={() => {}}
        confirmLabel="Sí, eliminar"
        cancelLabel="No, volver"
      />
    );
    expect(screen.getByText("Sí, eliminar")).toBeDefined();
    expect(screen.getByText("No, volver")).toBeDefined();
  });

  it("does not render when closed", () => {
    const { container } = render(
      <ConfirmDialog
        open={false}
        onOpenChange={() => {}}
        title="Test"
        description="Test"
        onConfirm={() => {}}
      />
    );
    expect(container.textContent).toBe("");
  });
});
