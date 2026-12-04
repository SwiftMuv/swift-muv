import { Link } from "react-router-dom";
import { MapPin, Truck, Navigation, ShieldCheck, Clock, CreditCard, Star, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import hero from "@/assets/home-hero-wallpaper.jpg";
import { VEHICLE_IMAGES } from "@/lib/vehicleImages";

const vehicles = [
  { code: "pickup_truck", name: "Pickup truck", use: "A few boxes or one big item" },
  { code: "cargo_van", name: "Cargo van", use: "Studio or small apartment" },
  { code: "box_truck", name: "Box truck", use: "One to two bedroom home" },
  { code: "moving_truck_16", name: "Moving truck", use: "Full house moves" },
];

const steps = [
  { icon: MapPin, title: "Enter your addresses", text: "Pickup fills in from your location. Add the drop-off and see the route instantly." },
  { icon: Truck, title: "Pick a vehicle", text: "Choose the right size for your load and get an upfront price before you pay." },
  { icon: Navigation, title: "Track it live", text: "Follow your driver on the map, with a countdown to pickup and arrival alerts." },
];

const perks = [
  { icon: ShieldCheck, title: "Verified drivers", text: "Every driver and vehicle is reviewed before they can accept jobs." },
  { icon: CreditCard, title: "Upfront pricing", text: "The price you see is the price you pay. No surprises at the door." },
  { icon: Clock, title: "On your schedule", text: "Move now or book ahead for the day and time that suits you." },
  { icon: Star, title: "Rated every trip", text: "Two-way ratings keep quality high on every single move." },
];

const Home = () => (
  <>
    <section className="relative overflow-hidden">
      <img src={hero} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/90 to-background/30" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-24 lg:grid-cols-2 lg:py-32">
        <div className="space-y-7">
          <span className="inline-flex rounded-full border border-border bg-card/60 px-4 py-1.5 text-xs font-medium text-primary-glow">Moving made simple, across Canada</span>
          <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight lg:text-6xl">Your move, <span className="text-primary-glow">on the road</span> in minutes.</h1>
          <p className="max-w-lg text-lg text-muted-foreground">Book a truck and a verified driver, see your price upfront, and watch every kilometre live from pickup to drop-off.</p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/login">Get a price <ArrowRight className="ml-1 h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link to="/drivers">Become a driver</Link></Button>
          </div>
        </div>
        <div className="hidden lg:block">
          <div className="rounded-3xl border border-border bg-card/80 p-6 shadow-2xl backdrop-blur">
            <p className="mb-4 font-display text-lg font-semibold">Where are you moving?</p>
            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground"><span className="h-2.5 w-2.5 rounded-full bg-primary-glow" />Pickup address</div>
              <div className="flex items-center gap-3 rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground"><span className="h-2.5 w-2.5 rounded-sm bg-primary" />Drop-off address</div>
            </div>
            <Button asChild className="mt-5 w-full" size="lg"><Link to="/login">See vehicles and prices</Link></Button>
          </div>
        </div>
      </div>
    </section>

    <section className="mx-auto max-w-7xl px-6 py-20">
      <h2 className="font-display text-3xl font-bold lg:text-4xl">Three steps to moved</h2>
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {steps.map((s, i) => (
          <div key={s.title} className="rounded-2xl border border-border bg-card p-7">
            <div className="mb-5 flex items-center justify-between">
              <s.icon className="h-7 w-7 text-primary-glow" />
              <span className="font-display text-4xl font-bold text-muted-foreground/30">0{i + 1}</span>
            </div>
            <h3 className="font-display text-xl font-semibold">{s.title}</h3>
            <p className="mt-2 text-muted-foreground">{s.text}</p>
          </div>
        ))}
      </div>
    </section>

    <section className="bg-card/40 py-20">
      <div className="mx-auto max-w-7xl px-6">
        <h2 className="font-display text-3xl font-bold lg:text-4xl">The right vehicle for every load</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {vehicles.map((v) => (
            <div key={v.code} className="rounded-2xl border border-border bg-background p-6 transition-transform hover:-translate-y-1">
              <img src={VEHICLE_IMAGES[v.code]} alt={v.name} className="mx-auto h-28 object-contain" />
              <h3 className="mt-5 font-display text-lg font-semibold">{v.name}</h3>
              <p className="text-sm text-muted-foreground">{v.use}</p>
            </div>
          ))}
        </div>
      </div>
    </section>

    <section className="mx-auto max-w-7xl px-6 py-20">
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {perks.map((p) => (
          <div key={p.title}>
            <p.icon className="h-6 w-6 text-primary-glow" />
            <h3 className="mt-4 font-display text-lg font-semibold">{p.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{p.text}</p>
          </div>
        ))}
      </div>
    </section>

    <section className="mx-auto max-w-7xl px-6 pb-24">
      <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-gradient-to-r from-primary to-primary-glow p-10 text-primary-foreground lg:flex-row lg:items-center lg:p-14">
        <div>
          <h2 className="font-display text-3xl font-bold">Ready when you are.</h2>
          <p className="mt-2 opacity-90">Book on the web, or take SwiftMuv with you on your phone.</p>
        </div>
        <Button asChild size="lg" variant="secondary"><Link to="/login">Book your move</Link></Button>
      </div>
    </section>
  </>
);

export default Home;
