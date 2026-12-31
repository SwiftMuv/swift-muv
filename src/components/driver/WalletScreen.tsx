import { useCallback, useEffect, useState } from "react";
import { DollarSign, ArrowUpRight, TrendingUp, Clock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import DriverStripeConnect from "@/components/driver/DriverStripeConnect";
import { useDriverPayoutAccount } from "@/hooks/useDriverPayoutAccount";
import { useI18n } from "@/contexts/I18nContext";

interface JobRow { id: string; driver_earnings: number; earnings_status: string; completed_at: string | null; }
interface PayoutRow { id: string; amount: number; status: string; created_at: string; }
interface EntryRow { amount: number; }

const WalletScreen = () => {
  const { user } = useAuth();
  const { t, formatCurrency, formatDate } = useI18n();
  const [loading, setLoading] = useState(true);
  const { data: account, dataUpdatedAt, isError, isFetching, refetch } = useDriverPayoutAccount();
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [entries, setEntries] = useState<EntryRow[]>([]);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [amount, setAmount] = useState("");
  const [withdrawing, setWithdrawing] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    const [{ data: jobsData }, { data: payoutsData }, { data: entriesData }] = await Promise.all([
      supabase.from("jobs").select("id, driver_earnings, earnings_status, completed_at").eq("driver_id", user.id),
      supabase.from("driver_payouts").select("id, amount, status, created_at").eq("driver_id", user.id).order("created_at", { ascending: false }),
      supabase.from("driver_earning_entries").select("amount").eq("driver_id", user.id),
    ]);
    setJobs((jobsData ?? []) as JobRow[]);
    setPayouts((payoutsData ?? []) as PayoutRow[]);
    setEntries((entriesData ?? []) as EntryRow[]);
    setLoading(false);
  }, [user]);

  // Checking the payout account can release earnings and settle withdrawals, so reload after it.
  useEffect(() => { load(); }, [load, dataUpdatedAt]);

  const pendingEarnings = jobs.filter((j) => j.earnings_status === "pending").reduce((s, j) => s + Number(j.driver_earnings ?? 0), 0);
  // Job shares and tips. Keep in step with reserve_driver_payout in the database.
  const releasedEarnings = entries.reduce((s, e) => s + Number(e.amount), 0);
  const reservedPayouts = payouts.filter((p) => ["pending", "processing", "paid"].includes(p.status)).reduce((s, p) => s + Number(p.amount ?? 0), 0);
  const available = Math.max(0, Math.round((releasedEarnings - reservedPayouts) * 100) / 100);

  const bank = account?.bank ?? null;
  const bankLabel = bank ? `${bank.name} ••${bank.last4}` : "";
  const readyNow = account?.state === "ready" ? Math.min(available, account.withdrawable) : 0;
  const clearing = account?.state === "ready" ? Math.round((available - readyNow) * 100) / 100 : 0;

  const thisWeek = jobs.filter((j) => {
    if (!j.completed_at) return false;
    const dt = new Date(j.completed_at);
    const start = new Date(); start.setDate(start.getDate() - start.getDay()); start.setHours(0, 0, 0, 0);
    return dt >= start;
  }).reduce((s, j) => s + Number(j.driver_earnings ?? 0), 0);

  const thisMonth = jobs.filter((j) => {
    if (!j.completed_at) return false;
    const dt = new Date(j.completed_at);
    return dt.getMonth() === new Date().getMonth() && dt.getFullYear() === new Date().getFullYear();
  }).reduce((s, j) => s + Number(j.driver_earnings ?? 0), 0);

  const handleWithdraw = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return toast.error(t("wallet.enterValidAmount"));
    if (amt > readyNow) return toast.error(t("wallet.onlyAvailable", { amount: formatCurrency(readyNow) }));
    setWithdrawing(true);
    const { data, error } = await supabase.functions.invoke<{ ok?: boolean; error?: string }>("driver-withdraw", {
      body: { amount: amt },
    });
    setWithdrawing(false);
    if (error || data?.error) {
      void refetch();
      return toast.error(data?.error ?? t("wallet.withdrawFailed"));
    }
    toast.success(t("wallet.withdrawRequested", { amount: formatCurrency(amt) }));
    setShowWithdraw(false);
    setAmount("");
    void refetch();
    load();
  };

  if (loading) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-gradient-to-br from-primary/90 to-primary p-5 text-primary-foreground relative overflow-hidden">
        <p className="text-xs font-medium uppercase tracking-wider opacity-80">{t("wallet.availableBalance")}</p>
        <p className="text-4xl font-bold mt-1" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{formatCurrency(available)}</p>
        {pendingEarnings > 0 && (
          <p className="text-xs mt-1 opacity-70 flex items-center gap-1">
            <Clock className="w-3 h-3" /> {t("wallet.pending", { amount: formatCurrency(pendingEarnings) })}
          </p>
        )}
        {clearing > 0 && (
          <p className="mt-1 flex items-center gap-1 text-xs opacity-80">
            <Clock className="h-3 w-3" /> {t("drv.payout.clearing", { amount: formatCurrency(clearing) })}
          </p>
        )}
        {account?.state === "ready" && (
          <Button
            onClick={() => { setAmount(readyNow.toFixed(2)); setShowWithdraw(true); }}
            variant="secondary"
            disabled={readyNow <= 0}
            className="mt-4 h-10 rounded-xl px-5 text-sm font-semibold"
          >
            <ArrowUpRight className="mr-1.5 h-4 w-4" /> {t("wallet.withdraw")}
          </Button>
        )}
      </div>

      {account ? <DriverStripeConnect account={account} /> : isError ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">{t("drv.payout.statusError")}</p>
          <Button variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()}>{t("drv.payout.retry")}</Button>
        </div>
      ) : (
        <div className="flex justify-center rounded-xl border bg-card p-4"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
      )}

      {showWithdraw && (
        <div className="rounded-xl bg-card border p-4 space-y-3">
          <p className="text-sm font-medium">{t("wallet.requestWithdrawal", { bank: bankLabel })}</p>
          <Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label={`${t("wallet.amount")} (CAD)`} placeholder={`${t("wallet.amount")} (CAD)`} />
          <p className="text-xs text-muted-foreground">{t("wallet.pendingProcessing")}</p>
          <div className="flex gap-2">
            <Button onClick={handleWithdraw} disabled={withdrawing} className="flex-1 rounded-xl h-11 font-semibold">
              {withdrawing && <Loader2 className="h-4 w-4 animate-spin mr-1" />}{t("wallet.requestPayout")}
            </Button>
            <Button variant="outline" className="rounded-xl h-11" onClick={() => setShowWithdraw(false)}>{t("common.cancel")}</Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-card border p-3 text-center">
          <DollarSign className="w-4 h-4 mx-auto text-primary mb-1" />
          <p className="text-lg font-bold" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{formatCurrency(thisWeek, { maximumFractionDigits: 0, minimumFractionDigits: 0 })}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">{t("driver.thisWeek")}</p>
        </div>
        <div className="rounded-xl bg-card border p-3 text-center">
          <TrendingUp className="w-4 h-4 mx-auto text-[hsl(var(--swift-success))] mb-1" />
          <p className="text-lg font-bold" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{formatCurrency(thisMonth, { maximumFractionDigits: 0, minimumFractionDigits: 0 })}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">{t("wallet.thisMonth")}</p>
        </div>
      </div>

      <section>
        <h2 className="text-lg font-semibold mb-3" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{t("wallet.withdrawals")}</h2>
        {payouts.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">{t("wallet.noWithdrawals")}</p>
        ) : (
          <div className="rounded-xl bg-card border divide-y divide-border overflow-hidden">
            {payouts.map((p) => (
              <div key={p.id} className="flex items-center gap-3 p-3">
                <div className="w-9 h-9 rounded-full bg-[hsl(var(--swift-info))]/15 flex items-center justify-center">
                  <ArrowUpRight className="w-4 h-4 text-[hsl(var(--swift-info))]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{t("wallet.withdrawal")}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(p.created_at)} · {t(`drv.payout.status.${p.status}`)}</p>
                </div>
                <p className="text-sm font-semibold tabular-nums" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                  −{formatCurrency(Number(p.amount))}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default WalletScreen;
