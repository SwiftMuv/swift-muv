import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AuthBootGate from "@/components/AuthBootGate";
import ResetPassword from "./ResetPassword";

const mocks = vi.hoisted(() => ({
  session: null as null | { access_token: string; user: { id: string } },
  updateUser: vi.fn(),
  signInWithPassword: vi.fn(),
  gateSignOut: vi.fn(),
}));
vi.mock("@/contexts/I18nContext", () => ({ useI18n: () => ({ t: (k: string) => k }) }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: mocks.session?.user ?? null, loading: false, signOut: mocks.gateSignOut }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: mocks.session } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
      updateUser: mocks.updateUser,
      signInWithPassword: mocks.signInWithPassword,
      signOut: vi.fn().mockResolvedValue({}),
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { role: "customer" } }) }) }) }),
  },
}));

const sessionFrom = (method: string) => ({
  access_token: `h.${btoa(JSON.stringify({ amr: [{ method, timestamp: 1 }] }))}.s`,
  user: { id: "u1" },
});
const openPage = () =>
  render(
    <MemoryRouter initialEntries={["/reset-password"]}>
      <AuthBootGate>
        <Routes>
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/login" element={<p>login page</p>} />
        </Routes>
      </AuthBootGate>
    </MemoryRouter>,
  );

describe("People can reset a forgotten password without their old one", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mocks.updateUser.mockResolvedValue({ error: null });
  });

  it("A customer who opens the emailed link sets a new password with only the new one typed twice", async () => {
    mocks.session = sessionFrom("otp");
    openPage();
    fireEvent.change(await screen.findByLabelText("auth.resetPassword.newPassword"), { target: { value: "newsecret" } });
    fireEvent.change(screen.getByLabelText("auth.resetPassword.repeatNewPassword"), { target: { value: "newsecret" } });
    expect(document.querySelectorAll("input")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "auth.resetPassword.updatePassword" }));
    await screen.findByText("login page");
    expect(mocks.updateUser).toHaveBeenCalledWith({ password: "newsecret" });
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
  });

  it("A customer opening the link in a browser that never used the app is not signed out before saving", async () => {
    mocks.session = sessionFrom("otp");
    openPage();
    await screen.findByLabelText("auth.resetPassword.newPassword");
    expect(mocks.gateSignOut).not.toHaveBeenCalled();
  });

  it("Someone holding a signed-in phone can't change the password without the emailed link", async () => {
    mocks.session = sessionFrom("password");
    openPage();
    await waitFor(() => expect(screen.getByText("auth.resetPassword.linkInvalidTitle")).toBeInTheDocument());
    expect(screen.queryByLabelText("auth.resetPassword.newPassword")).toBeNull();
  });
});
