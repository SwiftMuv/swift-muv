import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const items = [
  ["Tell us where", "Your pickup is filled in from your current location, and you can change it any time. Add your drop-off and the route, distance and travel time appear right away."],
  ["Choose your vehicle", "Pick from pickup trucks to full moving trucks. Each option shows its upfront price, worked out from your route and your items."],
  ["Pay securely", "Pay by debit card. Promo and referral codes are applied at checkout."],
  ["A driver accepts", "Nearby verified drivers get your request. Once one accepts you see their name, vehicle, phone and arrival time."],
  ["Track every kilometre", "Watch your driver head to the pickup on a live map, with alerts as they get close. After pickup the map follows the route to your drop-off."],
  ["Done, with a receipt", "The trip completes automatically when the driver reaches your drop-off. Download your itemized receipt and rate your driver."],
];

const HowItWorks = () => (
  <section className="mx-auto max-w-5xl px-6 py-20">
    <h1 className="font-display text-4xl font-bold lg:text-5xl">How SwiftMuv works</h1>
    <p className="mt-4 max-w-2xl text-lg text-muted-foreground">From your first tap to the last box, here's what happens.</p>
    <ol className="mt-12 space-y-4">
      {items.map(([t, d], i) => (
        <li key={t} className="flex gap-6 rounded-2xl border border-border bg-card p-6">
          <span className="font-display text-3xl font-bold text-primary-glow">{i + 1}</span>
          <div><h2 className="font-display text-xl font-semibold">{t}</h2><p className="mt-1 text-muted-foreground">{d}</p></div>
        </li>
      ))}
    </ol>
    <Button asChild size="lg" className="mt-10"><Link to="/login">Start a booking</Link></Button>
  </section>
);
export default HowItWorks;
