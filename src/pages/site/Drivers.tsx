import { Link } from "react-router-dom";
import { Wallet, Clock, MapPin, BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import hero from "@/assets/customer-vehicle-3.jpg";

const perks = [
  { icon: Clock, title: "Drive when you want", text: "Go online and offline whenever it suits you." },
  { icon: MapPin, title: "Jobs near you", text: "Get move requests close to where you are." },
  { icon: Wallet, title: "Fast payouts", text: "Earnings land in your wallet as soon as a trip completes, with instant withdrawals." },
  { icon: BadgeCheck, title: "Pro Verified badge", text: "Get approved and stand out to customers." },
];

const Drivers = () => (
  <>
    <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 lg:grid-cols-2">
      <div className="space-y-6">
        <h1 className="font-display text-5xl font-bold leading-tight">Earn with your truck.</h1>
        <p className="text-lg text-muted-foreground">Join SwiftMuv as a driver and turn your vehicle into steady income on your own schedule.</p>
        <div className="flex gap-3">
          <Button asChild size="lg"><Link to="/driver/login">Apply to drive</Link></Button>
          <Button asChild size="lg" variant="outline"><Link to="/driver/login">Driver sign in</Link></Button>
        </div>
      </div>
      <img src={hero} alt="SwiftMuv moving vehicle" className="h-[420px] w-full rounded-3xl object-cover" />
    </section>
    <section className="mx-auto grid max-w-7xl gap-6 px-6 pb-24 sm:grid-cols-2 lg:grid-cols-4">
      {perks.map((p) => (
        <div key={p.title} className="rounded-2xl border border-border bg-card p-6">
          <p.icon className="h-6 w-6 text-primary-glow" />
          <h2 className="mt-4 font-display text-lg font-semibold">{p.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{p.text}</p>
        </div>
      ))}
    </section>
  </>
);
export default Drivers;
