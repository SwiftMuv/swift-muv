import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DriverLogin from "./DriverLogin";

const signUp = vi.fn().mockResolvedValue({ error: null });
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ signIn: vi.fn(), signUp, user: null, role: null }) }));
vi.mock("@/contexts/I18nContext", () => ({ useI18n: () => ({ t: (k: string) => k }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), resetPasswordForEmail: vi.fn() } },
}));

URL.createObjectURL = vi.fn(() => "blob:x");
URL.revokeObjectURL = vi.fn();
const img = () => new File(["x"], "p.jpg", { type: "image/jpeg" });
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const next = () => fireEvent.click(screen.getByRole("button", { name: /auth.driver.next/ }));
const openSignUp = () => {
  render(<MemoryRouter><DriverLogin /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "auth.signUpLink" }));
};
const fillProfile = () => {
  fireEvent.change(screen.getByTestId("avatar-input"), { target: { files: [img()] } });
  type("auth.driver.firstName", "Alex"); type("auth.driver.lastName", "Driver");
  type("auth.driver.dateOfBirth", "1990-01-01"); type("auth.driver.streetName", "1 Main St");
  type("auth.city", "Toronto"); type("auth.province", "ON"); type("auth.country", "Canada"); type("auth.postalCode", "M1M1M1");
  type("auth.telephone", "5551234567"); type("auth.email", "a@b.co"); type("auth.password", "secret1");
};

describe("Driver registration happens in Profile, Car, License and Insurance stages", () => {
  it("A new driver can't reach the Car stage until the profile is complete", async () => {
    openSignUp();
    type("auth.driver.firstName", "Alex");
    next();
    expect(screen.getByLabelText("auth.driver.firstName")).toBeInTheDocument();
    expect(screen.queryByLabelText("auth.driver.carType")).toBeNull();
  });

  it("A new driver who completes all four stages creates an account with car and license details", async () => {
    openSignUp();
    fillProfile(); next();
    await screen.findByLabelText("auth.driver.carType");
    type("auth.driver.carType", "suv"); type("auth.driver.yearModel", "2020"); type("auth.driver.carSize", "medium");
    type("auth.driver.numberPlate", "ABC123");
    for (const l of ["auth.driver.carFront", "auth.driver.carRear", "auth.driver.carSide"])
      fireEvent.change(screen.getByLabelText(l), { target: { files: [img()] } });
    next();
    await screen.findByLabelText("auth.driver.licenseNumber");
    type("auth.driver.licenseNumber", "D1234"); type("auth.driver.dateIssued", "2020-01-01");
    type("auth.driver.expiryDate", "2030-01-01"); type("auth.country", "Canada");
    for (const l of ["auth.driver.licenseFront", "auth.driver.licenseBack"])
      fireEvent.change(screen.getByLabelText(l), { target: { files: [img()] } });
    next();
    const ins = await screen.findByLabelText("auth.driver.insuranceDoc");
    fireEvent.click(screen.getByRole("button", { name: /auth.customer.createAccountBtn/ }));
    expect(signUp).not.toHaveBeenCalled();
    fireEvent.change(ins, { target: { files: [img()] } });
    fireEvent.click(screen.getByRole("button", { name: /auth.customer.createAccountBtn/ }));
    await vi.waitFor(() => expect(signUp).toHaveBeenCalled());
    expect(signUp.mock.calls[0][3]).toBe("Alex Driver");
    expect(signUp.mock.calls[0][4]).toMatchObject({ vehicle_category: "suv", license_number: "D1234", license_expires_on: "2030-01-01", license_plate: "ABC123" });
  });
});
