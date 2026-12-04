import { Mail, Globe } from "lucide-react";

const Contact = () => (
  <section className="mx-auto max-w-3xl px-6 py-20">
    <h1 className="font-display text-4xl font-bold">Get in touch</h1>
    <p className="mt-4 text-lg text-muted-foreground">Questions about a move, a booking or driving with us? We're here to help.</p>
    <div className="mt-10 grid gap-4 sm:grid-cols-2">
      <a href="mailto:support@swiftmuv.com" className="rounded-2xl border border-border bg-card p-6 hover:border-primary-glow">
        <Mail className="h-6 w-6 text-primary-glow" />
        <p className="mt-4 font-semibold">Email</p>
        <p className="text-sm text-muted-foreground">support@swiftmuv.com</p>
      </a>
      <div className="rounded-2xl border border-border bg-card p-6">
        <Globe className="h-6 w-6 text-primary-glow" />
        <p className="mt-4 font-semibold">Service area</p>
        <p className="text-sm text-muted-foreground">Local, intercity and inter-province moves across Canada.</p>
      </div>
    </div>
  </section>
);
export default Contact;
