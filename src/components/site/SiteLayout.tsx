import { Link, NavLink, Outlet } from "react-router-dom";
import logo from "@/assets/swiftmuv-logo.png";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";

const links = [
  { to: "/how-it-works", label: "How it works" },
  { to: "/drivers", label: "Drive with us" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

export const dashboardPath = (role?: string | null) =>
  role === "driver" ? "/driver/dashboard" : role === "admin" ? "/admin" : "/dashboard";

const SiteLayout = () => {
  const { user, role } = useAuth();
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <img src={logo} alt="" className="h-9 w-9 object-contain" />
            <span className="font-display text-xl font-bold tracking-tight">SwiftMuv</span>
          </Link>
          <nav className="hidden items-center gap-8 text-sm font-medium md:flex">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => (isActive ? "text-primary-glow" : "text-muted-foreground hover:text-foreground transition-colors")}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Button asChild><Link to={dashboardPath(role)}>My account</Link></Button>
            ) : (
              <>
                <Button asChild variant="ghost" className="hidden sm:inline-flex"><Link to="/login">Sign in</Link></Button>
                <Button asChild><Link to="/login">Book a move</Link></Button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-border bg-card/40">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-4">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <img src={logo} alt="" className="h-8 w-8 object-contain" />
              <span className="font-display text-lg font-bold">SwiftMuv</span>
            </div>
            <p className="max-w-sm text-sm text-muted-foreground">On-demand moving across Canada. Upfront prices, verified drivers and live tracking from pickup to drop-off.</p>
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-semibold">Company</p>
            {links.map((l) => <Link key={l.to} to={l.to} className="block text-muted-foreground hover:text-foreground">{l.label}</Link>)}
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-semibold">Legal</p>
            <Link to="/terms-of-service" className="block text-muted-foreground hover:text-foreground">Terms of service</Link>
            <Link to="/privacy-policy" className="block text-muted-foreground hover:text-foreground">Privacy policy</Link>
            <Link to="/account-deletion" className="block text-muted-foreground hover:text-foreground">Account deletion</Link>
          </div>
        </div>
        <p className="border-t border-border py-6 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} SwiftMuv. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default SiteLayout;
