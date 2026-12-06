import { hasQuotePrefill } from "@/lib/quotePrefill";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RotateCw, X, AlertTriangle, List, Maximize2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import UberBookingScreen from "@/components/customer/UberBookingScreen";
import { usesNativeAndroidMap as isNativeAndroid } from "@/components/customer/NativeBookingMap";
import { CustomerBottomNav } from "@/components/customer/CustomerBottomNav";
import CustomerHomeScreen from "@/components/customer/CustomerHomeScreen";
import CustomerAccountScreen from "@/components/customer/CustomerAccountScreen";
import RatingModal from "@/components/customer/RatingModal";
import DriverReviewsForBooking from "@/components/customer/DriverReviewsForBooking";
import ActiveTripCard from "@/components/customer/ActiveTripCard";
import NotificationBell from "@/components/NotificationBell";
import { usePushNotifications } from "@/hooks/usePushNotifications";

import { useI18n } from "@/contexts/I18nContext";
import TermsAgreementModal from "@/components/TermsAgreementModal";
import logo from "@/assets/swiftmuv-logo.png";

interface Booking {
  id: string;
  pickup_address: string;
  dropoff_address: string;
  pickup_lat: number | null;
  pickup_lng: number | null;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  total_price: number;
  status: string;
  created_at: string;
}

const ACTIVE_STATUSES = ["pending", "assigned", "in_progress"];

const CustomerDashboard = () => {
  const { user } = useAuth();
  const { t, formatCurrency, formatDate } = useI18n();
  usePushNotifications();
  const [searchParams, setSearchParams] = useSearchParams();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>(() => (hasQuotePrefill() ? "bookings" : "home"));
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [cancelDialog, setCancelDialog] = useState<{ open: boolean; booking: Booking | null }>({ open: false, booking: null });
  const [rating, setRating] = useState<{ jobId: string; driverId: string } | null>(null);
  const ratedRef = useRef<Set<string>>(new Set());

  const loadBookings = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("bookings")
      .select("id, pickup_address, dropoff_address, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, total_price, status, created_at")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false });
    if (!error && data) setBookings(data as Booking[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { loadBookings(); }, [loadBookings]);

  // Recover any paid checkouts whose booking was never created (e.g. the
  // payment webhook was not delivered), then refresh the list.
  useEffect(() => {
    if (!user) return;
    void (async () => {
      try {
        const { data } = await supabase.functions.invoke<{ created?: string[] }>("confirm-checkout", { body: {} });
        if (data?.created?.length) loadBookings();
      } catch { /* best effort */ }
    })();
  }, [user, loadBookings]);

  // Handle Stripe checkout success redirect — the booking row is created
  // asynchronously by the stripe-webhook edge function.
  useEffect(() => {
    if (searchParams.get("checkout") !== "success") return;
    toast.success(t("customer.paymentConfirmed"));
    setActiveTab("activities");
    // Poll briefly while the webhook inserts the row.
    let attempts = 0;
    const id = setInterval(async () => {
      attempts += 1;
      await loadBookings();
      if (attempts >= 6) clearInterval(id);
    }, 1500);
    const next = new URLSearchParams(searchParams);
    next.delete("checkout");
    next.delete("session_id");
    next.delete("booking");
    setSearchParams(next, { replace: true });
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-open rating modal when a booking transitions to completed
  useEffect(() => {
    if (!user) return;
    const completed = bookings.filter((b) => b.status === "completed");
    if (completed.length === 0) return;
    const latest = completed[0];
    if (ratedRef.current.has(latest.id)) return;
    (async () => {
      // Already rated?
      const { data: job } = await supabase
        .from("jobs")
        .select("id, driver_id")
        .eq("booking_id", latest.id)
        .maybeSingle();
      if (!job) return;
      const { data: existing } = await supabase
        .from("ratings")
        .select("id")
        .eq("job_id", job.id)
        .eq("rater_id", user.id)
        .maybeSingle();
      ratedRef.current.add(latest.id);
      if (!existing) setRating({ jobId: job.id, driverId: job.driver_id });
    })();
  }, [bookings, user]);

  // Realtime: refresh on booking status change
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("customer-bookings")
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings", filter: `customer_id=eq.${user.id}` }, () => {
        loadBookings();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, loadBookings]);

  const handleCancelRequest = (b: Booking) => {
    setCancelDialog({ open: true, booking: b });
  };

  const handleConfirmCancel = async () => {
    const b = cancelDialog.booking;
    if (!b) return;
    setCancelDialog({ open: false, booking: null });
    setCancelling(b.id);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      const { data, error } = await supabase.functions.invoke("cancel-booking", {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: { bookingId: b.id },
      });
      if (error) throw error;
      toast.success((data as any)?.fee ? t("customer.cancelledFee", { fee: formatCurrency(Number((data as any).fee)) }) : t("customer.bookingCancelled"));
      loadBookings();
    } catch (e: any) {
      toast.error(e.message ?? t("cust.dashboard.cancelFailed"));
    } finally {
      setCancelling(null);
    }
  };

  const active = bookings.filter((b) => ACTIVE_STATUSES.includes(b.status));
  const completed = bookings.filter((b) => b.status === "completed");
  const trackedBooking = active[0] ?? null;
  const [tripFullScreen, setTripFullScreen] = useState(true);
  const autoOpenedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!trackedBooking || trackedBooking.status === "pending") return;
    const key = `${trackedBooking.id}:${trackedBooking.status}`;
    if (autoOpenedRef.current === key) return;
    autoOpenedRef.current = key;
    setActiveTab("activities");
  }, [trackedBooking?.id, trackedBooking?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // When the live trip finishes, close the map and go back to the booking page.
  const prevTrackedRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevTrackedRef.current;
    prevTrackedRef.current = trackedBooking?.id ?? null;
    if (prev && !trackedBooking) {
      const b = bookings.find((x) => x.id === prev);
      if (b?.status === "completed") setActiveTab("bookings");
    }
  }, [trackedBooking?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new active booking should open in full live-trip view again.
  useEffect(() => {
    setTripFullScreen(true);
  }, [trackedBooking?.id]);

  const tripOpen = activeTab === "activities" && !!trackedBooking && tripFullScreen;

  const titles: Record<string, string> = {
    home: t("dashboard.customer.title.home"),
    bookings: t("dashboard.customer.title.bookings"),
    activities: t("dashboard.customer.title.activities"),
    account: t("dashboard.customer.title.account"),
  };

  return (
    <div className={`min-h-screen pb-20 lg:pb-0 lg:pl-24 ${(activeTab === "bookings" && isNativeAndroid()) || tripOpen ? "bg-transparent" : "bg-background"}`}>
      <TermsAgreementModal role="customer" />
      {!tripOpen && activeTab !== "bookings" && <header className="sticky top-0 z-40 bg-card/90 backdrop-blur-xl border-b">
        <div className="mx-auto max-w-3xl lg:max-w-6xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="w-11 h-11 overflow-visible shrink-0">
            <img src={logo} alt="SwiftMuv" className="w-full h-full object-contain" />
          </div>
          <div className="flex flex-col items-center gap-1 min-w-0">
            <h1 className="text-lg font-bold text-foreground truncate">{titles[activeTab]}</h1>
          </div>

          <div className="shrink-0">
            <NotificationBell />
          </div>
        </div>
      </header>}

      <main className={tripOpen ? "" : "mx-auto max-w-3xl lg:max-w-6xl px-4 pt-4"}>
        {activeTab === "home" && <CustomerHomeScreen />}

        {activeTab === "bookings" && (
          <UberBookingScreen onBooked={loadBookings} onClose={() => setActiveTab("home")} />
        )}

        {activeTab === "activities" && (
          trackedBooking && tripFullScreen ? (
            <>
              <ActiveTripCard
                bookingId={trackedBooking.id}
                bookingStatus={trackedBooking.status}
                pickupAddress={trackedBooking.pickup_address}
                pickupLat={trackedBooking.pickup_lat}
                pickupLng={trackedBooking.pickup_lng}
                dropoffLat={trackedBooking.dropoff_lat}
                dropoffLng={trackedBooking.dropoff_lng}
                fullScreen
              />
              <button
                type="button"
                onClick={() => setTripFullScreen(false)}
                className="fixed top-3 right-3 z-40 flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-3 py-2 text-xs font-medium text-foreground shadow-lg backdrop-blur"
              >
                <List className="w-3.5 h-3.5" />
                {t("customer.viewBookings")}
              </button>
            </>
          ) : <div className="space-y-3 pb-4">
            {trackedBooking && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{t("customer.liveTrip")}</span>
                  <Button size="sm" variant="outline" onClick={() => setTripFullScreen(true)}>
                    <Maximize2 className="w-3.5 h-3.5 mr-1.5" />
                    {t("customer.openFullMap")}
                  </Button>
                </div>
                <ActiveTripCard
                  bookingId={trackedBooking.id}
                  bookingStatus={trackedBooking.status}
                  pickupAddress={trackedBooking.pickup_address}
                  pickupLat={trackedBooking.pickup_lat}
                  pickupLng={trackedBooking.pickup_lng}
                  dropoffLat={trackedBooking.dropoff_lat}
                  dropoffLng={trackedBooking.dropoff_lng}
                />
              </div>
            )}
            {loading && <p className="text-muted-foreground text-sm">{t("common.loading")}</p>}
            {!loading && bookings.length === 0 && (
              <Card>
                <CardContent className="p-6 text-center text-muted-foreground text-sm">
                  {t("common.noBookings")}
                </CardContent>
              </Card>
            )}
            {bookings.map((b) => {
              const isActive = ACTIVE_STATUSES.includes(b.status);
              const isCompleted = b.status === "completed";
              const canCancel = isActive && b.status !== "in_progress";
              const fee = b.status === "pending" ? 0 : 10;
              return (
                <Card key={b.id} className={isActive ? "border-primary/40" : ""}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-base">{formatCurrency(Number(b.total_price))}</CardTitle>
                    <Badge variant={isActive ? "default" : "secondary"}>
                      {t(`status.${b.status}`)}
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p><span className="text-muted-foreground">{t("common.from")}</span> {b.pickup_address}</p>
                    <p><span className="text-muted-foreground">{t("common.to")}</span> {b.dropoff_address}</p>
                    {isActive && b.status !== "pending" && <DriverReviewsForBooking bookingId={b.id} />}
                    {b.status === "completed" && (
                      <Button size="sm" variant="outline" className="mt-2" onClick={() => { window.location.href = `/receipt/${b.id}`; }}>
                        Receipt (PDF)
                      </Button>
                    )}
                    {canCancel && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        disabled={cancelling === b.id}
                        onClick={() => handleCancelRequest(b)}
                      >
                        <X className="w-3.5 h-3.5 mr-1.5" />
                        {cancelling === b.id ? t("common.cancelling") : fee > 0 ? `${t("common.cancel")} (${formatCurrency(fee)} fee)` : t("common.cancel")}
                      </Button>
                    )}
                    {isActive && b.status === "in_progress" && (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {t("customer.cancelProgress")}
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-1">
                      <p className="text-xs text-muted-foreground">
                        {formatDate(b.created_at)}
                      </p>
                      {isCompleted && (
                        <Button
                          size="sm"
                          onClick={() => setActiveTab("bookings")}
                          className="bg-primary/15 text-primary hover:bg-primary/25"
                        >
                          <RotateCw className="w-3.5 h-3.5 mr-1.5" />
                          {t("common.rebook")}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {activeTab === "account" && <CustomerAccountScreen />}
      </main>

      <CustomerBottomNav activeTab={activeTab} onTabChange={setActiveTab} />

      <RatingModal
        open={!!rating}
        jobId={rating?.jobId ?? null}
        driverId={rating?.driverId ?? null}
        onClose={() => setRating(null)}
      />

      {/* Cancel confirmation dialog */}
      <Dialog open={cancelDialog.open} onOpenChange={(open) => setCancelDialog({ open, booking: open ? cancelDialog.booking : null })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("customer.cancelBookingTitle")}</DialogTitle>
            <DialogDescription>
              {cancelDialog.booking && cancelDialog.booking.status !== "pending" ? (
                t("customer.cancelWithFee", { fee: formatCurrency(10) })
              ) : (
                t("customer.cancelNoFee")
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelDialog({ open: false, booking: null })}>
              {t("customer.keepBooking")}
            </Button>
            <Button variant="destructive" onClick={handleConfirmCancel} disabled={cancelling === cancelDialog.booking?.id}>
              {cancelling === cancelDialog.booking?.id ? t("common.cancelling") : t("customer.confirmCancellation")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CustomerDashboard;
