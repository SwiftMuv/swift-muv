import { Link } from "react-router-dom";
import { Building2, Repeat, Receipt } from "lucide-react";
import retailPhoto from "@/assets/furniture-store-delivery.webp.asset.json";
import officePhoto from "@/assets/office-moving-team.webp.asset.json";
import receiptPhoto from "@/assets/business-delivery-receipt.webp.asset.json";

const items = [
  { icon: Building2, title: "Retail & furniture delivery", text: "Same-day delivery of furniture and large items to your customers.", photo: retailPhoto, alt: "Furniture store owner arranging a delivery with a driver" },
  { icon: Repeat, title: "Office moves", text: "Move desks, equipment and storage with the right size of vehicle.", photo: officePhoto, alt: "Moving team delivering desks and equipment to an office" },
  { icon: Receipt, title: "Clear receipts", text: "Every trip comes with an itemized receipt for your records.", photo: receiptPhoto, alt: "Satisfied business owner reviewing her delivery receipt" },
];

const Business = () => (
  <section className="mx-auto max-w-[1320px] px-6 py-24 lg:px-10">
    <h1 className="font-display text-5xl font-bold">SwiftMuv for Business</h1>
    <p className="mt-4 max-w-2xl text-lg text-slate-400">Reliable moving and delivery capacity for stores, offices and property managers.</p>
    <div className="mt-12 grid gap-6 lg:grid-cols-3">
      {items.map((i) => (
        <div key={i.title} className="overflow-hidden rounded-lg border border-border bg-brand-navy-2">
          <img src={i.photo.url} alt={i.alt} loading="lazy" width={1536} height={1024} className="aspect-[3/2] w-full object-cover" />
          <div className="p-8">
          <i.icon className="h-7 w-7 text-brand-orange" />
          <h2 className="mt-5 font-display text-xl font-semibold">{i.title}</h2>
          <p className="mt-2 text-slate-400">{i.text}</p>
          </div>
        </div>
      ))}
    </div>
    <a href="mailto:admin@swiftmuv.com?subject=SwiftMuv%20Business" className="mt-10 inline-flex rounded-xl bg-brand-orange px-6 py-3 font-semibold">Contact our team</a>
    <Link to="/#quote" className="ml-4 inline-flex rounded-xl border border-white/30 px-6 py-3 font-semibold">Get a quote</Link>
  </section>
);
export default Business;
