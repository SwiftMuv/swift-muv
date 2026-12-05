import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthContext";
import { PUBLIC_APP_URL } from "@/lib/authRedirect";

const { signUp } = vi.hoisted(() => ({ signUp: vi.fn(async () => ({ error: null })) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {
  signUp,
  getSession: async () => ({ data: { session: null } }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
} } }));

afterEach(cleanup);

function Registration() {
  const auth = useAuth();
  return <button onClick={() => auth.signUp("customer@example.test", "test-password", "customer", "Alex")}>Register</button>;
}

describe("Registration confirmation return navigation", () => {
  it("A registration email returns to the role-aware app entry instead of the marketing homepage", async () => {
    render(<AuthProvider><Registration /></AuthProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Register" }));
    await waitFor(() => expect(signUp).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.objectContaining({ emailRedirectTo: `${PUBLIC_APP_URL}/index` }),
    })));
  });
});