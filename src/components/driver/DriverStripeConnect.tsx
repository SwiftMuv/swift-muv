import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { ArrowRight, Clock, Landmark, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/contexts/I18nContext";
import { closeReservedCheckoutWindow, reserveStripeCheckoutWindow } from "@/lib/checkoutRedirect";
import type { PayoutAccount } from "@/hooks/useDriverPayoutAccount";

// Phones open Stripe in the browser, where the driver is not signed in, so they come back to a public page.
const returnUrl = () => Capacitor.isNativePlatform()
  ? "https://swift-muv.lovable.app/payout-setup"
  : `${window.location.origin}/driver/dashboard?tab=wallet`;

const MESSAGE: Record<PayoutAccount["state"], string> = {
  not_started: "drv.stripe.description",
  incomplete: "drv.payout.incomplete",
  action_required: "drv.payout.actionRequired",
  verifying: "drv.payout.verifying",
  ready: "drv.payout.ready",
};

interface DriverStripeConnectProps {
  account: PayoutAccount;
}

const DriverStripeConnect = ({ account }: DriverStripeConnectProps) => {
  const { t } = useI18n();
  const [opening, setOpening] = useState(false);

  // The phone app stays open behind the browser, so clear the spinner on return.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") setOpening(false); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const openStripe = async () => {
    setOpening(true);
    const reserved = reserveStripeCheckoutWindow();
    const { data, error } = await supabase.functions.invoke<{ url?: string }>("stripe-connect", {
      body: { action: "link", returnUrl: returnUrl(), refreshUrl: returnUrl() },
    });
    if (error || !data?.url) {
      closeReservedCheckoutWindow(reserved);
      setOpening(false);
      toast.error(t("drv.stripe.failedDefault"));
      return;
    }
    if (reserved) {
      reserved.location.href = data.url;
      setOpening(false);
    } else {
      window.location.href = data.url;
    }
  };

  if (account.state === "ready") {
    return (
      <Card className="flex items-center gap-3 p-4">
        <Landmark className="h-5 w-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1 text-sm font-medium">
          <p className="truncate">{account.bank?.name || t("drv.payout.ready")}</p>
          {account.bank && <p className="text-xs text-muted-foreground">••{account.bank.last4}</p>}
        </div>
        <Button variant="ghost" size="sm" className="shrink-0 px-2" onClick={openStripe} disabled={opening}>
          {opening && <Loader2 className="h-4 w-4 animate-spin" />}{t("drv.payout.manage")}
        </Button>
      </Card>
    );
  }

  const waiting = account.state === "verifying";
  return (
    <Card className="space-y-4 p-4">
      <div className="flex items-start gap-3">
        {waiting
          ? <Clock className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
          : <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />}
        <div className="space-y-1">
          <h2 className="font-display text-base font-semibold">{t("drv.stripe.setupPayouts")}</h2>
          <p className="text-sm text-muted-foreground">{t(MESSAGE[account.state])}</p>
          {account.state === "not_started" && <p className="text-xs text-muted-foreground">{t("drv.stripe.secureNote")}</p>}
        </div>
      </div>
      <Button onClick={openStripe} disabled={opening} variant={waiting ? "outline" : "default"} className="h-11 w-full rounded-xl font-semibold">
        {opening ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {t(opening ? "drv.stripe.redirecting" : account.state === "not_started" ? "drv.stripe.connect" : waiting ? "drv.payout.manage" : "drv.payout.continue")}
        {!opening && !waiting && <ArrowRight className="h-4 w-4" />}
      </Button>
    </Card>
  );
};

export default DriverStripeConnect;
