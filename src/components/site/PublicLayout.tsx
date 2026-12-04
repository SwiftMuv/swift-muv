import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Menu, X, Mail } from "lucide-react";
import logo from "@/assets/swiftmuv-logo.png";
import { useAuth } from "@/contexts/AuthContext";
import { CURRENCIES, LANGUAGES, useI18n } from "@/contexts/I18nContext";
import { useSiteCopy } from "@/lib/siteCopy";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PlayBadge from "./PlayBadge";

const SITE_LANGS = LANGUAGES.filter((l) => ["en", "fr", "es"].includes(l.code));

export const dashboardPath = (role?: string | null) =>
  role === "driver" ? "/driver/dashboard" : role === "admin" ? "/admin" : "/dashboard";

const orangeBtn = "inline-flex items-center justify-center rounded-xl bg-brand-orange px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-orange/25 transition hover:brightness-110";

const Switchers = () => {
  const { lang, currency, setLang, setCurrency } = useI18n();
  return (
    <div className="flex items-center gap-2">
      <Select value={SITE_LANGS.some((l) => l.code === lang) ? lang : "en"} onValueChange={setLang}>
        <SelectTrigger className="h-9 w-[76px] border-white/15 bg-transparent text-xs" aria-label="Language"><SelectValue /></SelectTrigger>
        <SelectContent className="z-[70]">{SITE_LANGS.map((l) => <SelectItem key={l.code} value={l.code}>{l.code.toUpperCase()}</SelectItem>)}</SelectContent>
      </Select>
      <Select value={currency} onValueChange={setCurrency}>
        <SelectTrigger className="h-9 w-[92px] border-white/15 bg-transparent text-xs" aria-label="Currency"><SelectValue /></SelectTrigger>
        <SelectContent className="z-[70]">{CURRENCIES.map((cur) => <SelectItem key={cur.code} value={cur.code}>{cur.label}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
};

const PublicLayout = () => {
  const { user, role } = useAuth();
  const c = useSiteCopy();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname, location.hash]);

  const nav = [
    { to: "/how-it-works", label: c.navHow },
    { to: "/#fleet", label: c.navFleet },
    { to: "/drivers", label: c.navDrive },
    { to: "/business", label: c.navBusiness },
  ];
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `transition-colors ${isActive ? "text-white" : "text-slate-300 hover:text-white"}`;

  return (
    <div className="min-h-screen bg-brand-navy text-white flex flex-col">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-brand-navy/85 backdrop-blur-xl">
        <div className="mx-auto flex h-20 max-w-[1320px] items-center justify-between gap-6 px-6 lg:px-10">
          <Link to="/" className="flex shrink-0 items-center gap-2.5">
            <img src={logo} alt="" className="h-10 w-10 object-contain" />
            <span className="font-display text-2xl font-bold tracking-tight">SwiftMuv</span>
          </Link>
          <nav className="hidden items-center gap-8 text-[15px] font-medium xl:flex">
            {nav.map((l) => l.to.includes("#")
              ? <Link key={l.to} to={l.to} className="text-slate-300 hover:text-white transition-colors">{l.label}</Link>
              : <NavLink key={l.to} to={l.to} className={linkCls}>{l.label}</NavLink>)}
          </nav>
          <div className="hidden items-center gap-3 xl:flex">
            <Switchers />
            {user ? (
              <Link to={dashboardPath(role)} className="px-3 text-sm font-semibold text-slate-200 hover:text-white">{c.myAccount}</Link>
            ) : (
              <Link to="/login" className="px-3 text-sm font-semibold text-slate-200 hover:text-white">{c.signIn}</Link>
            )}
            <Link to="/#quote" className={orangeBtn}>{c.getQuote}</Link>
          </div>
          <button className="rounded-lg p-2 xl:hidden" onClick={() => setOpen((v) => !v)} aria-label={c.menu} aria-expanded={open}>
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
        {open && (
          <div className="border-t border-white/10 bg-brand-navy px-6 pb-6 pt-4 xl:hidden">
            <nav className="flex flex-col gap-4 text-base font-medium">
              {nav.map((l) => <Link key={l.to} to={l.to} className="text-slate-200">{l.label}</Link>)}
              <Link to={user ? dashboardPath(role) : "/login"} className="text-slate-200">{user ? c.myAccount : c.signIn}</Link>
            </nav>
            <div className="mt-5 flex flex-wrap items-center gap-3"><Switchers /><Link to="/#quote" className={orangeBtn}>{c.getQuote}</Link></div>
          </div>
        )}
      </header>

      <main className="flex-1"><Outlet /></main>

      <footer className="border-t border-white/10 bg-brand-navy-2/60">
        <div className="mx-auto grid max-w-[1320px] gap-12 px-6 py-16 md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.3fr] lg:px-10">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <img src={logo} alt="" className="h-9 w-9 object-contain" />
              <span className="font-display text-xl font-bold">SwiftMuv</span>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-slate-400">{c.footBrand}</p>
          </div>
          <div className="space-y-3 text-sm">
            <p className="font-semibold">{c.quick}</p>
            <Link to="/how-it-works" className="block text-slate-400 hover:text-white">{c.services}</Link>
            <Link to="/drivers" className="block text-slate-400 hover:text-white">{c.drivers}</Link>
            <Link to="/business" className="block text-slate-400 hover:text-white">{c.business}</Link>
            <Link to="/faq" className="block text-slate-400 hover:text-white">{c.faq}</Link>
          </div>
          <div className="space-y-3 text-sm">
            <p className="font-semibold">{c.legal}</p>
            <Link to="/privacy-policy" className="block text-slate-400 hover:text-white">{c.privacy}</Link>
            <Link to="/terms-of-service" className="block text-slate-400 hover:text-white">{c.terms}</Link>
          </div>
          <div className="space-y-4 text-sm">
            <p className="font-semibold">{c.support}</p>
            <a href="mailto:admin@swiftmuv.com" className="flex items-center gap-2 text-slate-400 hover:text-white"><Mail className="h-4 w-4" />admin@swiftmuv.com</a>
            <PlayBadge />
          </div>
        </div>
        <p className="border-t border-white/10 py-6 text-center text-xs text-slate-500">© {new Date().getFullYear()} SwiftMuv. {c.rights}</p>
      </footer>
    </div>
  );
};

export default PublicLayout;
