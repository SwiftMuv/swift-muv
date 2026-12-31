import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type PayoutSetupState = "not_started" | "incomplete" | "action_required" | "verifying" | "ready";

export interface PayoutAccount {
  state: PayoutSetupState;
  bank: { name: string; last4: string } | null;
  /** CAD the driver's Stripe account can send to the bank right now. */
  withdrawable: number;
}

/** The driver's Stripe payout account. Checking it also brings recent withdrawals up to date. */
export const useDriverPayoutAccount = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["driver-payout-account", user?.id],
    enabled: Boolean(user),
    retry: 1,
    // Setup happens on Stripe's site, so check again when the driver comes back.
    refetchOnWindowFocus: "always",
    queryFn: async (): Promise<PayoutAccount> => {
      const { data, error } = await supabase.functions.invoke("stripe-connect", { body: { action: "status" } });
      if (error) throw error;
      return data as PayoutAccount;
    },
  });
};
