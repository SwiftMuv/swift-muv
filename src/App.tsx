import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { I18nProvider } from "@/contexts/I18nContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import AuthBootGate from "@/components/AuthBootGate";
import IdleLogout from "@/components/IdleLogout";
import EntryRedirect from "@/components/EntryRedirect";
import AppBootstrap from "@/components/AppBootstrap";
import CustomerLogin from "./pages/CustomerLogin.tsx";
import DriverLogin from "./pages/DriverLogin.tsx";
import ResetPassword from "./pages/ResetPassword.tsx";
import DriverDashboard from "./pages/DriverDashboard.tsx";
import BookingConfirmation from "./pages/BookingConfirmation.tsx";
import CustomerDashboard from "./pages/CustomerDashboard.tsx";
import AdminDashboard from "./pages/AdminDashboard.tsx";
import NotFound from "./pages/NotFound.tsx";
import Receipt from "./pages/Receipt.tsx";
import TripCompleteListener from "@/components/TripCompleteListener";
import About from "./pages/About.tsx";
import Terms from "./pages/Terms.tsx";
import TermsOfService from "./pages/TermsOfService.tsx";
import PrivacyPolicy from "./pages/PrivacyPolicy.tsx";
import PayoutSetup from "./pages/PayoutSetup.tsx";
import AccountDeletion from "./pages/AccountDeletion.tsx";
import { Capacitor } from "@capacitor/core";
import PublicLayout from "@/components/site/PublicLayout";
import Business from "./pages/site/Business.tsx";
import Faq from "./pages/site/Faq.tsx";
import Home from "./pages/site/Home.tsx";
import HowItWorks from "./pages/site/HowItWorks.tsx";
import Drivers from "./pages/site/Drivers.tsx";
import Contact from "./pages/site/Contact.tsx";

const isNativeApp = Capacitor.isNativePlatform();

// Component showcase for the editor preview; left out of published builds and phone apps.
const DesignSystem = import.meta.env.DEV ? lazy(() => import("./pages/DesignSystem.tsx")) : null;

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <I18nProvider>
          <AuthBootGate>
          <AppBootstrap />
          <IdleLogout />
          <TripCompleteListener />
          <Routes>
            {isNativeApp ? (
              <Route path="/" element={<EntryRedirect />} />
            ) : (
              <Route element={<PublicLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/how-it-works" element={<HowItWorks />} />
                <Route path="/drivers" element={<Drivers />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/business" element={<Business />} />
                <Route path="/faq" element={<Faq />} />
              </Route>
            )}
            <Route path="/about" element={<About />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/terms-of-service" element={<TermsOfService />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/payout-setup" element={<PayoutSetup />} />
            <Route path="/account-deletion" element={<AccountDeletion />} />
            <Route path="/index" element={<EntryRedirect />} />
            <Route path="/login" element={<CustomerLogin />} />
            <Route path="/driver/login" element={<DriverLogin />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/driver" element={<DriverLogin />} />
            <Route
              path="/driver/dashboard"
              element={
                <ProtectedRoute requiredRole="driver">
                  <DriverDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/book"
              element={
                <ProtectedRoute requiredRole="customer">
                  <CustomerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute requiredRole="customer">
                  <CustomerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer"
              element={
                <ProtectedRoute requiredRole="customer">
                  <CustomerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tracking"
              element={
                <ProtectedRoute requiredRole="customer">
                  <BookingConfirmation />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route path="/receipt/:bookingId" element={<ProtectedRoute requiredRole="customer"><Receipt /></ProtectedRoute>} />
            {DesignSystem && <Route path="/design-system" element={<Suspense fallback={null}><DesignSystem /></Suspense>} />}
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </AuthBootGate>
          </I18nProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
