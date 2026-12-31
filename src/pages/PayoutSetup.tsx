import { CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/contexts/I18nContext";

/** Where Stripe sends drivers who started payout setup in the phone app. */
const PayoutSetup = () => {
  const { t } = useI18n();
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="max-w-sm space-y-4 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-primary" aria-hidden />
        <h1 className="font-display text-2xl font-bold">{t("drv.payout.returnTitle")}</h1>
        <p className="text-muted-foreground">{t("drv.payout.returnBody")}</p>
        <Button asChild variant="outline"><Link to="/driver/dashboard?tab=wallet">{t("drv.payout.returnWeb")}</Link></Button>
      </div>
    </main>
  );
};

export default PayoutSetup;
