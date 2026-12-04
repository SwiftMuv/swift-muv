import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const faqs = [
  ["How is my price calculated?", "Your price is based on your route distance and the vehicle you choose. You see it before you pay."],
  ["Can I track my driver?", "Yes. Once a driver accepts, you can follow them live on the map until they reach your drop-off."],
  ["How do I pay?", "You pay securely by debit card when you confirm your booking."],
  ["How are drivers vetted?", "Drivers submit their details and vehicle for review and are approved before they can accept jobs."],
  ["Can I book ahead?", "Yes. Choose 'later' when booking and pick the date and time that suits you."],
];

const Faq = () => (
  <section className="mx-auto max-w-3xl px-6 py-24">
    <h1 className="font-display text-5xl font-bold">Frequently asked questions</h1>
    <Accordion type="single" collapsible className="mt-10">
      {faqs.map(([q, a]) => (
        <AccordionItem key={q} value={q} className="border-white/10">
          <AccordionTrigger className="text-left text-lg">{q}</AccordionTrigger>
          <AccordionContent className="text-slate-400">{a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  </section>
);
export default Faq;
