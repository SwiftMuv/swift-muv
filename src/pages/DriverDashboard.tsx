import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { DriverHeader } from "@/components/driver/DriverHeader";
import { DriverStats } from "@/components/driver/DriverStats";
import { DriverJobsTabs } from "@/components/driver/DriverJobsTabs";
import { BottomNav } from "@/components/driver/BottomNav";
import NotificationBell from "@/components/NotificationBell";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { ActiveJobSheet } from "@/components/driver/ActiveJobSheet";
import IncomingJobModal from "@/components/driver/IncomingJobModal";
import WalletScreen from "@/components/driver/WalletScreen";
import ProfileScreen from "@/components/driver/ProfileScreen";
import HistoryScreen from "@/components/driver/HistoryScreen";
import { useDriverGeolocation } from "@/hooks/useDriverGeolocation";
import { useI18n } from "@/contexts/I18nContext";
import TermsAgreementModal from "@/components/TermsAgreementModal";

export type JobStatus = "assigned" | "arrived" | "in_transit" | "completed";

export interface Job {
  id: string; // jobs.id (or booking.id when not yet accepted)
  bookingId: string;
  jobId?: string;
  customerName: string;
  pickupAddress: string;
  dropoffAddress: string;
  moveSize: "Small" | "Medium" | "Large";
  price: number;
  status: JobStatus | "available";
  distanceKm?: number | null;
  etaMinutes?: number | null;
  vehicleCategory?: string | null;
  vehicleLabel?: string | null;
  dropoffLat?: number | null;
  pickupLat?: number | null;
  pickupLng?: number | null;
  dropoffLng?: number | null;
}


const sizeLabel = (s: string): Job["moveSize"] =>
  s === "small" ? "Small" : s === "large" ? "Large" : "Medium";

const VEHICLE_LABELS: Record<string, string> = {
  pickup_truck: "Pickup Truck",
  cargo_van: "Cargo Van",
  box_truck: "Box Truck",
  moving_truck_16: "16ft Moving Truck",
  suv: "SUV",
};

const vehicleLabel = (code?: string | null) => (code ? VEHICLE_LABELS[code] ?? code : null);

// Haversine distance in km
const haversineKm = (lat1: number, lng1: number, lat2: number, lng2: number) => {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};


const DriverDashboard = () => {
  const { user } = useAuth();
  usePushNotifications();
  const { t, formatCurrency } = useI18n();
  const [isOnline, setIsOnline] = useState(true);

  // Persist online/offline so RLS sees current state
  const toggleOnline = async () => {
    const next = !isOnline;
    setIsOnline(next);
    if (user) {
      await supabase.from("driver_profiles").update({ is_online: next }).eq("user_id", user.id);
    }
  };

  // Stripe returns drivers to ?tab=wallet after payout setup.
  const [activeTab, setActiveTab] = useState(() =>
    new URLSearchParams(window.location.search).get("tab") === "wallet" ? "wallet" : "home");
  const [available, setAvailable] = useState<Job[]>([]);
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [driverName, setDriverName] = useState<string | null>(null);
  const [driverRating, setDriverRating] = useState<number | null>(null);
  const [isVerified, setIsVerified] = useState<boolean | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<string | null>(null);
  const [driverVehicle, setDriverVehicle] = useState<string | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const isApproved = profileLoaded && isVerified === true && verificationStatus === "approved";

  // Stream GPS only for approved, online drivers so the 20km RLS filter works.
  // Held off until the persisted online flag loads, so an offline driver who
  // reopens the app never streams location.
  useDriverGeolocation(user?.id, isApproved && isOnline);
  const [stats, setStats] = useState({ today: 0, week: 0, completed: 0, pending: 0 });
  const [loading, setLoading] = useState(true);
  const [rejected, setRejected] = useState<string[]>([]);
  const [incoming, setIncoming] = useState<Job | null>(null);
  const loadAvailableRef = useRef<(() => Promise<void>) | null>(null);


  // Hydrate online/offline from the persisted profile so "Go offline"
  // survives app restarts — never force the driver back online here.
  useEffect(() => {
    if (!user) return;
    supabase
      .from("driver_profiles")
      .select("full_name,rating,is_verified,verification_status,vehicle_category,is_online")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setDriverName(data?.full_name ?? null);
        setDriverRating((data?.rating as number | null) ?? null);
        setIsVerified(Boolean((data as any)?.is_verified));
        setVerificationStatus(((data as any)?.verification_status as string | null) ?? null);
        setDriverVehicle(((data as any)?.vehicle_category as string | null) ?? null);
        setIsOnline(((data as any)?.is_online as boolean | null) ?? true);
        setProfileLoaded(true);
      });
  }, [user]);

  const loadAvailable = useCallback(async () => {
    if (!profileLoaded) return;
    if (!isApproved) {
      setAvailable([]);
      return;
    }
    const { data, error } = await supabase
      .from("bookings")
      .select("id, pickup_address, dropoff_address, move_size, total_price, status, pickup_lat, pickup_lng, vehicle_category")
      .eq("status", "pending" as never)
      .order("created_at", { ascending: false });
    if (error) return;

    // Try to load driver's live location for proximity sorting/ETA
    let driverLat: number | null = null;
    let driverLng: number | null = null;
    if (user) {
      const { data: dp } = await supabase
        .from("driver_profiles")
        .select("current_lat, current_lng")
        .eq("user_id", user.id)
        .maybeSingle();
      driverLat = (dp as any)?.current_lat ?? null;
      driverLng = (dp as any)?.current_lng ?? null;
    }

    const jobs: Job[] = (data ?? [])
      // Category matching: only broadcast orders whose requested vehicle
      // category matches the driver's registered vehicle category.
      .filter((b: any) => !driverVehicle || !b.vehicle_category || b.vehicle_category === driverVehicle)
      .map((b: any) => {
        let distanceKm: number | null = null;
        let etaMinutes: number | null = null;
        if (driverLat != null && driverLng != null && b.pickup_lat != null && b.pickup_lng != null) {
          distanceKm = haversineKm(driverLat, driverLng, b.pickup_lat, b.pickup_lng);
          // Assume ~35 km/h avg urban speed
          etaMinutes = Math.max(1, Math.round((distanceKm / 35) * 60));
        }
        return {
          id: b.id,
          bookingId: b.id,
          customerName: "Customer",
          pickupAddress: b.pickup_address,
          dropoffAddress: b.dropoff_address,
          moveSize: sizeLabel(b.move_size as string),
          price: Number(b.total_price),
          status: "available" as const,
          distanceKm,
          etaMinutes,
          vehicleCategory: b.vehicle_category ?? null,
          vehicleLabel: vehicleLabel(b.vehicle_category),
        };
      });

    // Sort by proximity when we have geo data, else keep insertion order (recency)
    jobs.sort((a, b) => {
      if (a.distanceKm == null && b.distanceKm == null) return 0;
      if (a.distanceKm == null) return 1;
      if (b.distanceKm == null) return -1;
      return a.distanceKm - b.distanceKm;
    });

    setAvailable(jobs);
  }, [user, driverVehicle, profileLoaded, isApproved]);
  loadAvailableRef.current = loadAvailable;



  const loadActiveJob = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("jobs")
      .select("id, booking_id, status, bookings:booking_id(pickup_address,dropoff_address,move_size,total_price,dropoff_lat,dropoff_lng,pickup_lat,pickup_lng)")
      .eq("driver_id", user.id)
      .neq("status", "completed")
      .maybeSingle();
    if (!data || !data.bookings) {
      setActiveJob(null);
      return;
    }
    const b: any = data.bookings;
    setActiveJob({
      id: data.id,
      jobId: data.id,
      bookingId: data.booking_id,
      customerName: "Customer",
      pickupAddress: b.pickup_address,
      dropoffAddress: b.dropoff_address,
      moveSize: sizeLabel(b.move_size),
      price: Number(b.total_price),
      status: data.status as JobStatus,
      dropoffLat: b.dropoff_lat ?? null,
      dropoffLng: b.dropoff_lng ?? null,
      pickupLat: b.pickup_lat ?? null,
      pickupLng: b.pickup_lng ?? null,
    });
  }, [user]);

  const loadStats = useCallback(async () => {
    if (!user) return;
    const [{ data: completedRows }, { data: pendingRows }] = await Promise.all([
      supabase
        .from("jobs")
        .select("id, completed_at, bookings:booking_id(total_price,status)")
        .eq("driver_id", user.id)
        .eq("status", "completed"),
      supabase
        .from("jobs")
        .select("driver_earnings")
        .eq("driver_id", user.id)
        .eq("earnings_status", "pending"),
    ]);
    // Exclude jobs whose booking was cancelled — the driver earns nothing on those.
    const rows = (completedRows ?? []).filter((r: any) => r.bookings?.status !== "cancelled");
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfDay);
    startOfWeek.setDate(startOfDay.getDate() - startOfDay.getDay());
    let today = 0;
    let week = 0;
    rows.forEach((r: any) => {
      const price = Number(r.bookings?.total_price ?? 0);
      const dt = r.completed_at ? new Date(r.completed_at) : null;
      if (dt && dt >= startOfDay) today += price;
      if (dt && dt >= startOfWeek) week += price;
    });
    const pending = (pendingRows ?? []).reduce((s: number, r: any) => s + Number(r.driver_earnings ?? 0), 0);
    setStats({ today, week, completed: rows.length, pending });

  }, [user]);

  useEffect(() => {
    setLoading(true);
    Promise.all([loadAvailable(), loadActiveJob(), loadStats()]).finally(() => setLoading(false));
  }, [loadAvailable, loadActiveJob, loadStats]);

  // Realtime: refresh available jobs when bookings change
  useEffect(() => {
    const channel = supabase
      .channel("driver-bookings")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        (payload) => {
          loadAvailable();
          const newRow: any = payload.new;
          if (payload.eventType === "INSERT" && newRow?.status === "available") {
            toast.success(t("driver.newJob"));
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadAvailable, t]);

  // Offers show how far the driver is from each pick-up and only cover nearby
  // ones, so refresh them while the driver is moving, not just on new bookings.
  useEffect(() => {
    if (!isApproved || !isOnline || activeJob) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadAvailable();
    }, 15_000);
    return () => window.clearInterval(id);
  }, [isApproved, isOnline, activeJob, loadAvailable]);

  // Queue the next matching request into the high-priority popup
  useEffect(() => {
    if (!isApproved || !isOnline || activeJob) {
      setIncoming(null);
      return;
    }
    setIncoming((cur) => {
      const same = cur && available.find((j) => j.id === cur.id);
      if (same && !rejected.includes(same.id)) return same;
      return available.find((j) => !rejected.includes(j.id)) ?? null;
    });
  }, [available, rejected, isOnline, isApproved, activeJob]);

  const handleRejectJob = (jobId: string) => {
    setRejected((r) => (r.includes(jobId) ? r : [...r, jobId]));
    setIncoming(null);
  };


  const handleAcceptJob = async (jobId: string) => {
    if (!user || !isApproved) return;
    if (activeJob) {
      toast.error(t("driver.finishCurrent"));
      return;
    }
    const booking = available.find((j) => j.id === jobId);
    if (!booking) return;
    const { data, error } = await supabase
      .from("jobs")
      .insert({
        booking_id: booking.bookingId,
        driver_id: user.id,
        status: "assigned",
      })
      .select("id")
      .single();
    if (error) {
      setIncoming(null);
      return toast.error(error.message);
    }
    await supabase.from("bookings").update({ status: "assigned" }).eq("id", booking.bookingId);
    toast.success(t("driver.jobAccepted"));
    setIncoming(null);
    setActiveTab("home");
    setActiveJob({ ...booking, jobId: data.id, id: data.id, status: "assigned" });
    void loadActiveJob();
    loadAvailable();
  };


  const handleUpdateJobStatus = async (nextStatus: JobStatus, coords?: { lat: number; lng: number }) => {
    if (!activeJob?.jobId) return;

    if (nextStatus === "completed") {
      if (!coords) return;
      const { data: ok, error } = await supabase.rpc("complete_job_by_geofence" as never, {
        _job_id: activeJob.jobId,
        _lat: coords.lat,
        _lng: coords.lng,
      } as never);
      if (error) return toast.error(error.message);
      if (!ok) return toast.error(t("drv.geofence.notYet"));

      const done = activeJob;
      setActiveJob(null);
      setActiveTab("home");
      loadAvailable();
      try {
        await supabase.functions.invoke("release-earnings", { body: { jobId: activeJob.jobId } });
      } catch (e) {
        console.warn("release-earnings failed", e);
      }
      await loadStats();
      toast.success(t("drv.geofence.completed", { amount: formatCurrency(done.price) }));
      return;
    }

    const patch: { status: JobStatus; started_at?: string } = { status: nextStatus };
    if (nextStatus === "in_transit") patch.started_at = new Date().toISOString();

    const { error } = await supabase.from("jobs").update(patch).eq("id", activeJob.jobId);
    if (error) return toast.error(error.message);

    await supabase.from("bookings").update({ status: "in_progress" }).eq("id", activeJob.bookingId);

    setActiveJob({ ...activeJob, status: nextStatus });
  };

  const handleDriverCancelJob = async (): Promise<void> => {
    if (!activeJob?.jobId) return;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        toast.error(t("common.error") || "Not signed in");
        return;
      }
      const { data, error } = await supabase.functions.invoke("driver-cancel-job", {
        headers: { Authorization: `Bearer ${token}` },
        body: { jobId: activeJob.jobId },
      });
      if (error || (data as any)?.error) {
        toast.error((data as any)?.error ?? error?.message ?? "Could not cancel job");
        return;
      }
      toast.success(
        t("drv.activeJob.cancelJobDone") || "Job cancelled. The customer has been fully refunded.",
      );
      setActiveJob(null);
      await Promise.all([loadAvailable(), loadStats()]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not cancel job");
    }
  };


  return (
    <div className="min-h-screen bg-background flex flex-col dark lg:pl-24">
      <TermsAgreementModal role="driver" />
      <DriverHeader isOnline={isOnline} onToggleOnline={toggleOnline} rating={driverRating} driverName={driverName} />

      <main className="flex-1 overflow-y-auto px-4 pb-24 pt-2 space-y-5 lg:mx-auto lg:w-full lg:max-w-6xl lg:px-8 lg:pb-10">
        {activeTab === "home" && (
          <>
            <DriverStats
              todayEarnings={stats.today}
              weekEarnings={stats.week}
              completedJobs={stats.completed}
              rating={driverRating}
              pendingEarnings={stats.pending}
            />

            {!isOnline && (
              <div className="rounded-xl bg-muted p-4 text-center">
                <p className="text-muted-foreground text-sm font-medium">{t("driver.offlineTitle")}</p>
                <p className="text-muted-foreground text-xs mt-1">{t("driver.offlineSubtitle")}</p>
              </div>
            )}

            {isOnline && profileLoaded && !isApproved && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 text-center">
                <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                  {t("driver.pendingApprovalTitle") || "Account pending admin approval"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {verificationStatus === "rejected"
                    ? (t("driver.verificationRejected") || "Your verification was rejected. Please contact support.")
                    : (t("driver.pendingApprovalSubtitle") || "You'll be able to view and accept jobs once an admin approves your account.")}
                </p>
              </div>
            )}

            {isOnline && isApproved && (
              <DriverJobsTabs
                loading={loading}
                available={available}
                activeJob={activeJob}
                onAccept={handleAcceptJob}
                onUpdateStatus={handleUpdateJobStatus}
              />
            )}
          </>
        )}

        {activeTab === "wallet" && <WalletScreen />}
        {activeTab === "history" && <HistoryScreen onRebook={() => setActiveTab("search")} />}
        {activeTab === "profile" && <ProfileScreen />}
      </main>

      <ActiveJobSheet job={activeJob} onUpdateStatus={handleUpdateJobStatus} onCancelJob={handleDriverCancelJob} />

      <IncomingJobModal job={incoming} onAccept={handleAcceptJob} onReject={handleRejectJob} />

      {/* Floating notification button */}
      <div className="fixed right-4 bottom-24 z-40">
        <div className="rounded-full shadow-lg shadow-black/30">
          <NotificationBell />
        </div>
      </div>

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
    </div>
  );
};

export default DriverDashboard;
