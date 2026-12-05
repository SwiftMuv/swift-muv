import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ShieldCheck, BadgeDollarSign, Navigation, MapPin, UserCheck, ArrowRight, Truck, Wallet } from "lucide-react";
import hero from "@/assets/moving-day-background.webp.asset.json";
import planningPhoto from "@/assets/planning-a-move.webp.asset.json";
import greetingPhoto from "@/assets/driver-greeting-customer.webp.asset.json";
import deliveryPhoto from "@/assets/furniture-delivered-home.webp.asset.json";
import customersPhoto from "@/assets/happy-moving-customers.jpg.asset.json";
import driversPhoto from "@/assets/friendly-moving-drivers.jpg.asset.json";
import { useI18n } from "@/contexts/I18nContext";
import { useSiteCopy } from "@/lib/siteCopy";
import { QUOTE_TIERS, saveQuotePrefill, tileNameForTier, type QuoteTier } from "@/lib/quotePrefill";
import { VEHICLE_TILES, fleetForTile, priceForTile } from "@/lib/bookingTiles";
import { SUV_VEHICLE } from "@/lib/movingEngine";
import PlayBadge from "@/components/site/PlayBadge";
import { getCurrentPositionSafe } from "@/lib/locationPermission";
import { currentPickupValue } from "@/lib/currentPickup";
import { loadGoogleMaps } from "@/hooks/useGoogleMaps";

const useTierInfo = () => {
  const c = useSiteCopy();
  const uses: Record<QuoteTier, string> = { suv: c.suvUse, pickup: c.pickupUse, van: c.vanUse, box: c.boxUse };
  return QUOTE_TIERS.map((tier) => {
    const tile = VEHICLE_TILES.find((t) => t.name === tileNameForTier(tier.id))!;
    const spec = tile.isSuv ? SUV_VEHICLE : fleetForTile(tile);
    return { ...tier, image: tile.image, use: uses[tier.id], from: priceForTile(tile, 1, "local"),
      cuft: spec?.maxVolumeCuFt ?? 0, lbs: spec?.maxWeightLbs ?? 0 };
  });
};

const Home = () => {
  const c = useSiteCopy();
  const { formatCurrency } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const tiers = useTierInfo();
  const [pickup, setPickup] = useState("");
  const [dropoff, setDropoff] = useState("");
  const [tier, setTier] = useState<QuoteTier>("van");
  const pickupEdited = useRef(false);

  useEffect(() => {
    let active = true;
    const fillCurrentPickup = async () => {
      try {
        const position = await getCurrentPositionSafe();
        if (!active || !position || pickupEdited.current) return;
        setPickup(currentPickupValue(position));
        // Public visitors do not have an auth session: use the website's
        // referrer-restricted Maps loader, not the signed-in address endpoint.
        const maps = await loadGoogleMaps();
        if (!active || pickupEdited.current) return;
        const result = await new maps.maps.Geocoder().geocode({ location: position });
        if (!active || pickupEdited.current) return;
        setPickup(currentPickupValue(position, result.results[0]?.formatted_address));
      } catch {
        // Keep a valid GPS pickup if address lookup fails; manual entry also
        // remains available when the visitor declines location permission.
      }
    };
    void fillCurrentPickup();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!location.hash) return;
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [location.hash]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    saveQuotePrefill({ pickup: pickup.trim(), dropoff: dropoff.trim(), tier });
    navigate("/book");
  };

  const selectTier = (id: QuoteTier) => {
    setTier(id);
    document.getElementById("quote")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const field = "h-12 w-full rounded-xl border border-white/10 bg-brand-navy px-4 text-[15px] text-white placeholder:text-slate-500 focus:border-brand-orange focus:outline-none focus:ring-2 focus:ring-brand-orange/30";
  const badges = [
    { icon: ShieldCheck, label: c.badgeInsured },
    { icon: BadgeDollarSign, label: c.badgeUpfront },
    { icon: Navigation, label: c.badgeGps },
  ];
  const steps = [
    { icon: MapPin, title: c.step1, text: c.step1d, photo: planningPhoto, alt: "Customer planning a move from home" },
    { icon: UserCheck, title: c.step2, text: c.step2d, photo: greetingPhoto, alt: "Friendly driver greeting a customer at pickup" },
    { icon: Navigation, title: c.step3, text: c.step3d, photo: deliveryPhoto, alt: "Happy customers receiving furniture at their new home" },
  ];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <img src={hero.url} alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-brand-navy/75" />
        <div className="relative mx-auto grid max-w-[1320px] items-center gap-14 px-6 py-20 lg:grid-cols-[1.15fr_1fr] lg:px-10 lg:py-28">
          <div className="space-y-8">
            <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight xl:text-[64px]">{c.heroTitle}</h1>
            <p className="max-w-xl text-lg leading-relaxed text-slate-300 xl:text-xl">{c.heroSub}</p>
            <ul className="flex flex-wrap gap-3">
              {badges.map((b) => (
                <li key={b.label} className="flex items-center gap-2 rounded-full border border-white/10 bg-brand-navy-2 px-4 py-2 text-sm font-medium">
                  <b.icon className="h-4 w-4 text-brand-orange" />{b.label}
                </li>
              ))}
            </ul>
            <PlayBadge />
          </div>

          <form id="quote" onSubmit={submit} className="scroll-mt-28 rounded-3xl border border-white/10 bg-brand-navy-2/95 p-8 shadow-2xl shadow-black/40">
            <h2 className="font-display text-2xl font-semibold">{c.quoteTitle}</h2>
            <div className="mt-6 space-y-4">
              <label className="block space-y-1.5"><span className="text-sm text-slate-400">{c.quotePickup}</span>
                <input className={field} value={pickup} onChange={(e) => { pickupEdited.current = true; setPickup(e.target.value); }} placeholder="123 King St W, Toronto" maxLength={300} /></label>
              <label className="block space-y-1.5"><span className="text-sm text-slate-400">{c.quoteDropoff}</span>
                <input className={field} value={dropoff} onChange={(e) => setDropoff(e.target.value)} placeholder="456 Queen St E, Toronto" maxLength={300} /></label>
              <fieldset>
                <legend className="mb-1.5 text-sm text-slate-400">{c.quoteVehicle}</legend>
                <div className="grid grid-cols-4 gap-2">
                  {tiers.map((t) => (
                    <button type="button" key={t.id} onClick={() => setTier(t.id)} aria-pressed={tier === t.id}
                      className={`rounded-xl border px-2 py-3 text-center text-xs font-semibold transition ${tier === t.id ? "border-brand-orange bg-brand-orange/10 text-white" : "border-white/10 text-slate-300 hover:border-white/30"}`}>
                      <img src={t.image} alt="" className="mx-auto mb-1.5 h-8 object-contain" />{t.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
            <button type="submit" className="mt-6 flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-brand-orange py-3.5 text-base font-semibold text-white shadow-lg shadow-brand-orange/30 transition hover:brightness-110">
              {c.quoteSee}<ArrowRight className="h-5 w-5" />
            </button>
            <p className="mt-3 text-center text-xs text-slate-500">{c.quoteNote}</p>
          </form>
        </div>
      </section>

      {/* Fleet */}
      <section id="fleet" className="scroll-mt-20 bg-brand-navy-2/40 py-24">
        <div className="mx-auto max-w-[1320px] px-6 lg:px-10">
          <h2 className="font-display text-4xl font-bold">{c.fleetTitle}</h2>
          <p className="mt-3 max-w-2xl text-lg text-slate-400">{c.fleetSub}</p>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {tiers.map((t) => (
              <article key={t.id} className="flex flex-col rounded-3xl border border-white/10 bg-brand-navy p-7 transition hover:-translate-y-1 hover:border-brand-orange/50">
                <img src={t.image} alt={t.label} className="mx-auto h-28 object-contain" />
                <h3 className="mt-6 font-display text-xl font-semibold">{t.label}</h3>
                <p className="mt-1 text-sm text-slate-400"><span className="text-slate-300">{c.idealFor}:</span> {t.use}</p>
                <dl className="mt-5 space-y-1 border-t border-white/10 pt-5 text-sm">
                  <div className="flex justify-between"><dt className="text-slate-400">{c.capacity}</dt><dd>{t.cuft} ft³ · {t.lbs.toLocaleString()} lb</dd></div>
                </dl>
                <p className="mt-5 text-sm text-slate-400">{c.from} <span className="font-display text-3xl font-bold text-white">{formatCurrency(t.from, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span></p>
                <button onClick={() => selectTier(t.id)} className="mt-6 rounded-xl border border-brand-orange/60 py-2.5 text-sm font-semibold text-brand-orange transition hover:bg-brand-orange hover:text-white">{c.select}</button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-[1320px] px-6 py-24 lg:px-10">
        <h2 className="font-display text-4xl font-bold">{c.howTitle}</h2>
        <ol className="mt-12 grid gap-8 lg:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="relative">
              <img src={s.photo.url} alt={s.alt} loading="lazy" width={1536} height={1024} className="mb-6 aspect-[3/2] w-full rounded-lg object-cover" />
              <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-orange font-display text-2xl font-bold">{i + 1}</span>
                {i < steps.length - 1 && <span className="hidden h-px flex-1 bg-gradient-to-r from-brand-orange/60 to-transparent lg:block" />}
              </div>
              <s.icon className="mt-6 h-6 w-6 text-brand-orange" />
              <h3 className="mt-3 font-display text-xl font-semibold">{s.title}</h3>
              <p className="mt-2 text-slate-400">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Dual conversion */}
      <section className="mx-auto grid max-w-[1320px] gap-6 px-6 pb-28 lg:grid-cols-2 lg:px-10">
        <div className="overflow-hidden rounded-3xl bg-brand-orange">
          <img src={customersPhoto.url} alt="Happy customers holding a moving box outside their new home" loading="lazy" width={1536} height={1024} className="aspect-[3/2] w-full object-cover" />
          <div className="p-10 lg:p-12">
          <Truck className="h-9 w-9" />
          <h2 className="mt-6 font-display text-3xl font-bold">{c.custTitle}</h2>
          <p className="mt-3 max-w-md text-white/90">{c.custText}</p>
          <Link to="/#quote" className="mt-8 inline-flex rounded-xl bg-white px-6 py-3 font-semibold text-brand-navy hover:bg-white/90">{c.custCta}</Link>
          </div>
        </div>
        <div className="overflow-hidden rounded-3xl border border-border bg-brand-navy-2">
          <img src={driversPhoto.url} alt="Smiling professional moving drivers beside their cargo van" loading="lazy" width={1536} height={1024} className="aspect-[3/2] w-full object-cover" />
          <div className="p-10 lg:p-12">
          <Wallet className="h-9 w-9 text-brand-orange" />
          <h2 className="mt-6 font-display text-3xl font-bold">{c.drvTitle}</h2>
          <p className="mt-3 max-w-md text-slate-300">{c.drvText}</p>
          <Link to="/drivers" className="mt-8 inline-flex rounded-xl border border-white/30 px-6 py-3 font-semibold hover:bg-white/10">{c.drvCta}</Link>
          </div>
        </div>
      </section>
    </>
  );
};

export default Home;
