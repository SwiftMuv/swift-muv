import { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LocationFields, emptyLocation } from "@/components/LocationFields";
import { toast } from "sonner";
import {
  Truck,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  Upload,
  CheckCircle2,
  Camera,
} from "lucide-react";
import type { Database } from "@/integrations/supabase/types";
import swiftmuvLogo from "@/assets/swiftmuv-logo.png";
import { useI18n } from "@/contexts/I18nContext";
import { authRedirectUrl } from "@/lib/authRedirect";
import { DRIVER_SIGNUP_STEPS, missingForStep, type DriverSignupValues } from "@/lib/driverSignupSteps";

const VEHICLE_TYPES: { value: Database["public"]["Enums"]["vehicle_category"]; labelKey: string }[] = [
  { value: "suv", labelKey: "auth.driver.typeSuv" },
  { value: "pickup_truck", labelKey: "auth.driver.typePickup" },
  { value: "cargo_van", labelKey: "auth.driver.typeVan" },
  { value: "box_truck", labelKey: "auth.driver.typeBoxTruck" },
  { value: "moving_truck_16", labelKey: "auth.driver.typeMovingTruck" },
];
const VEHICLE_SIZES = ["small", "medium", "large", "xlarge"] as const;

type PhotoKey = "carFront" | "carRear" | "carSide" | "licenseFront" | "licenseBack" | "insuranceDoc";

const DriverLogin = () => {
  const navigate = useNavigate();
  const { signIn, signUp, user, role } = useAuth();
  const { t } = useI18n();
  const [isSignUp, setIsSignUp] = useState(false);
  const [step, setStep] = useState(0);

  // Auth
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Stage 1 — profile
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dob, setDob] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState(emptyLocation);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const avatarRef = useRef<HTMLInputElement>(null);

  // Stage 2 — car
  const [vehicleCategory, setVehicleCategory] = useState("");
  const [vehicleYear, setVehicleYear] = useState("");
  const [vehicleSize, setVehicleSize] = useState("");
  const [licensePlate, setLicensePlate] = useState("");

  // Stage 3 — licence
  const [licenseNumber, setLicenseNumber] = useState("");
  const [licenseIssued, setLicenseIssued] = useState("");
  const [licenseExpiry, setLicenseExpiry] = useState("");
  const [licenseCountry, setLicenseCountry] = useState("");

  const [photos, setPhotos] = useState<Record<PhotoKey, File | null>>({
    carFront: null, carRear: null, carSide: null, licenseFront: null, licenseBack: null, insuranceDoc: null,
  });

  const [loading, setLoading] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(
    () => localStorage.getItem("keepSignedIn") === "true",
  );

  const handleForgotPassword = async () => {
    if (!email) return toast.error(t("auth.customer.enterEmailFirst"));
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: authRedirectUrl("/reset-password"),
    });
    if (error) toast.error(error.message);
    else toast.success(t("auth.resetLinkSent"));
  };

  useEffect(() => {
    if (!user || !role) return;
    if (role === "driver") {
      navigate("/driver/dashboard", { replace: true });
    } else {
      toast.info(role === "admin" ? "This is an admin account — opening the admin page." : "This is a customer account — opening the customer page.");
      navigate(role === "admin" ? "/admin" : "/dashboard", { replace: true });
    }
  }, [user, role, navigate]);

  const onAvatar = (file: File | null) => {
    setAvatar(file);
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarPreview(file ? URL.createObjectURL(file) : null);
  };

  const values: DriverSignupValues = {
    firstName, lastName, dob, address, ...location, phone, email, password, avatar: !!avatar,
    vehicleCategory, vehicleYear, vehicleSize, licensePlate,
    carFront: !!photos.carFront, carRear: !!photos.carRear, carSide: !!photos.carSide,
    licenseNumber, licenseIssued, licenseExpiry, licenseCountry,
    licenseFront: !!photos.licenseFront, licenseBack: !!photos.licenseBack,
    insuranceDoc: !!photos.insuranceDoc,
  };

  const checkStep = (s: number) => {
    const missing = missingForStep(s, values);
    if (missing.length) {
      toast.error(missing.includes("licenseExpiry") && licenseExpiry && licenseIssued
        ? t("auth.driver.expiryAfterIssue")
        : t("auth.driver.completeRequiredFields"));
      return false;
    }
    return true;
  };

  const uploadPublic = async (userId: string, file: File, name: string) => {
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${userId}/${name}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("driver-avatars").upload(path, file, { upsert: true });
    if (error) return null;
    return supabase.storage.from("driver-avatars").getPublicUrl(path).data.publicUrl;
  };

  const uploadDriverFiles = async (userId: string) => {
    const update: Database["public"]["Tables"]["driver_profiles"]["Update"] = {};
    if (avatar) {
      const url = await uploadPublic(userId, avatar, "avatar");
      if (url) { update.avatar_url = url; update.profile_picture_url = url; }
    }
    const carSlots: [PhotoKey, string, string][] = [
      ["carFront", "vehicle-front", "vehicle_photo_url"],
      ["carRear", "vehicle-rear", "vehicle_rear_photo_url"],
      ["carSide", "vehicle-side", "vehicle_side_photo_url"],
    ];
    for (const [key, name, col] of carSlots) {
      const file = photos[key];
      if (!file) continue;
      const url = await uploadPublic(userId, file, name);
      if (url) (update as Record<string, string>)[col] = url;
    }
    if (Object.keys(update).length) {
      await supabase.from("driver_profiles").update(update).eq("user_id", userId);
    }

    // Insurance document -> private driver-documents, row for admin review
    if (photos.insuranceDoc) {
      const file = photos.insuranceDoc;
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${userId}/insurance-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("driver-documents").upload(path, file);
      if (upErr) toast.error(t("auth.driver.uploadFailed", { label: t("auth.driver.insuranceDoc") }));
      else await supabase.from("driver_documents").insert({ driver_id: userId, document_type: "insurance", file_path: path, status: "pending" });
    }

    // Licence images -> private driver-documents + rows in driver_documents
    for (const key of ["licenseFront", "licenseBack"] as const) {
      const file = photos[key];
      if (!file) continue;
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${userId}/${key === "licenseFront" ? "license_front" : "license_back"}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("driver-documents").upload(path, file);
      if (upErr) {
        toast.error(t("auth.driver.uploadFailed", { label: t(key === "licenseFront" ? "auth.driver.licenseFront" : "auth.driver.licenseBack") }));
        continue;
      }
      await supabase.from("driver_documents").insert({
        driver_id: userId, document_type: "license", file_path: path, status: "pending",
      });
    }
  };

  const photoSlot = (key: PhotoKey, labelKey: string) => {
    const file = photos[key];
    return (
      <label key={key} className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-card/50 px-3 py-2.5 cursor-pointer hover:bg-card transition">
        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          {file ? <CheckCircle2 className="w-4 h-4 text-primary" /> : <Upload className="w-4 h-4 text-primary" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{t(labelKey)}</p>
          <p className="text-[11px] text-muted-foreground truncate">{file ? file.name : t("auth.driver.tapToUpload")}</p>
        </div>
        <input type="file" accept={key === "insuranceDoc" ? "image/*,application/pdf" : "image/*"} className="hidden" aria-label={t(labelKey)}
          onChange={(e) => setPhotos((p) => ({ ...p, [key]: e.target.files?.[0] ?? null }))} />
      </label>
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    localStorage.setItem("keepSignedIn", keepSignedIn ? "true" : "false");

    if (!isSignUp) {
      const { error } = await signIn(email, password);
      if (error) {
        toast.error(error.message);
      } else {
        const { data: sessionData } = await supabase.auth.getSession();
        const driverId = sessionData.session?.user.id;
        if (driverId) {
          await supabase.from("driver_profiles").update({ is_online: true }).eq("user_id", driverId);
        }
      }
      setLoading(false);
      return;
    }

    // Sign up flow — staged
    if (!checkStep(step)) { setLoading(false); return; }
    if (step < DRIVER_SIGNUP_STEPS.length - 1) {
      setStep(step + 1);
      setLoading(false);
      return;
    }
    for (let i = 0; i < DRIVER_SIGNUP_STEPS.length; i++) {
      if (!checkStep(i)) { setStep(i); setLoading(false); return; }
    }

    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
    const { error } = await signUp(email, password, "driver", fullName, {
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      date_of_birth: dob,
      phone,
      address,
      ...location,
      vehicle_category: vehicleCategory,
      vehicle_year: vehicleYear,
      vehicle_size: vehicleSize,
      license_plate: licensePlate,
      license_number: licenseNumber.trim(),
      license_issued_on: licenseIssued,
      license_expires_on: licenseExpiry,
      license_country: licenseCountry.trim(),
    });
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      try {
        await supabase.from("driver_profiles").update({ is_online: true }).eq("user_id", session.user.id);
        await uploadDriverFiles(session.user.id);
      } catch (err) {
        console.error(err);
      }
    }

    toast.success(t("auth.driver.accountCreated"));
    setLoading(false);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4 dark">
      <div className="w-full max-w-sm space-y-6 py-8">
        <div className="text-center space-y-2">
          <img
            src={swiftmuvLogo}
            alt="SwiftMuv logo"
            className="mx-auto h-[7.875rem] max-h-[15vh] w-auto max-w-full object-contain"
          />

          <h1
            className="text-2xl font-bold text-foreground"
            style={{ fontFamily: "'Space Grotesk', sans-serif" }}
          >
            {isSignUp ? t("auth.driver.becomeDriver") : t("auth.driver.driverLogin")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isSignUp ? t("auth.driver.signUpSubtitle") : t("auth.driver.signInSubtitle")}
          </p>
        </div>

        {isSignUp && (
          <ol className="flex items-center gap-2" aria-label={t("auth.driver.stagesLabel")}>
            {DRIVER_SIGNUP_STEPS.map((key, i) => (
              <li key={key} className="flex-1">
                <button
                  type="button"
                  onClick={() => { if (i < step) setStep(i); }}
                  aria-current={i === step ? "step" : undefined}
                  className={`w-full rounded-lg px-2 py-2 text-xs font-semibold transition ${i === step ? "bg-primary text-primary-foreground" : i < step ? "bg-primary/20 text-primary" : "bg-card text-muted-foreground"}`}
                >
                  {i + 1}. {t(`auth.driver.stage.${key}`)}
                </button>
              </li>
            ))}
          </ol>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate={isSignUp}>
          {isSignUp && step === 0 && (
            <>
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => avatarRef.current?.click()}
                  className="relative w-24 h-24 rounded-full bg-primary/10 border-2 border-dashed border-primary/30 flex items-center justify-center overflow-hidden hover:bg-primary/15 transition"
                  aria-label={t("auth.driver.uploadProfilePicture")}
                >
                  {avatarPreview ? <img src={avatarPreview} alt="Preview" className="w-full h-full object-cover" /> : <Camera className="w-7 h-7 text-primary" />}
                </button>
                <input ref={avatarRef} type="file" accept="image/*" className="hidden" data-testid="avatar-input" onChange={(e) => onAvatar(e.target.files?.[0] ?? null)} />
                <p className="text-xs text-muted-foreground">{t("auth.driver.uploadProfilePicture")}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="firstName">{t("auth.driver.firstName")}</Label>
                  <Input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">{t("auth.driver.lastName")}</Label>
                  <Input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="dob">{t("auth.driver.dateOfBirth")}</Label>
                <Input id="dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} max={new Date().toISOString().split("T")[0]} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="address">{t("auth.driver.streetName")}</Label>
                <Input id="address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="123 Main St" autoComplete="street-address" />
              </div>

              <LocationFields values={location} onChange={setLocation} t={t} />

              <div className="space-y-2">
                <Label htmlFor="phone">{t("auth.telephone")}</Label>
                <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t("auth.driver.telephonePlaceholder")} />
              </div>
            </>
          )}

          {isSignUp && step === 1 && (
            <>
              <div className="space-y-2">
                <Label htmlFor="vehicleCategory">{t("auth.driver.carType")}</Label>
                <select id="vehicleCategory" value={vehicleCategory} onChange={(e) => setVehicleCategory(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground">
                  <option value="">{t("auth.driver.selectOption")}</option>
                  {VEHICLE_TYPES.map((v) => <option key={v.value} value={v.value}>{t(v.labelKey)}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="vehicleYear">{t("auth.driver.yearModel")}</Label>
                  <Input id="vehicleYear" type="number" inputMode="numeric" min={1980} max={new Date().getFullYear() + 1} value={vehicleYear} onChange={(e) => setVehicleYear(e.target.value)} placeholder="2020" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="vehicleSize">{t("auth.driver.carSize")}</Label>
                  <select id="vehicleSize" value={vehicleSize} onChange={(e) => setVehicleSize(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground">
                    <option value="">{t("auth.driver.selectOption")}</option>
                    {VEHICLE_SIZES.map((v) => <option key={v} value={v}>{t(`auth.driver.size.${v}`)}</option>)}
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="plate">{t("auth.driver.numberPlate")}</Label>
                <Input id="plate" value={licensePlate} onChange={(e) => setLicensePlate(e.target.value.toUpperCase())} placeholder={t("auth.driver.vehicleRegistrationPlaceholder")} />
              </div>
              <div className="space-y-2">
                <Label>{t("auth.driver.carPhotos")}</Label>
                {photoSlot("carFront", "auth.driver.carFront")}
                {photoSlot("carRear", "auth.driver.carRear")}
                {photoSlot("carSide", "auth.driver.carSide")}
              </div>
            </>
          )}

          {isSignUp && step === 2 && (
            <>
              <div className="space-y-2">
                <Label htmlFor="licenseNumber">{t("auth.driver.licenseNumber")}</Label>
                <Input id="licenseNumber" value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value.toUpperCase())} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="licenseIssued">{t("auth.driver.dateIssued")}</Label>
                  <Input id="licenseIssued" type="date" value={licenseIssued} onChange={(e) => setLicenseIssued(e.target.value)} max={new Date().toISOString().split("T")[0]} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="licenseExpiry">{t("auth.driver.expiryDate")}</Label>
                  <Input id="licenseExpiry" type="date" value={licenseExpiry} onChange={(e) => setLicenseExpiry(e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="licenseCountry">{t("auth.country")}</Label>
                <Input id="licenseCountry" value={licenseCountry} onChange={(e) => setLicenseCountry(e.target.value)} autoComplete="country-name" />
              </div>
              <div className="space-y-2">
                <Label>{t("auth.driver.licenseImages")}</Label>
                {photoSlot("licenseFront", "auth.driver.licenseFront")}
                {photoSlot("licenseBack", "auth.driver.licenseBack")}
              </div>
            </>
          )}

          {isSignUp && step === 3 && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{t("auth.driver.insuranceStageHint")}</p>
              {photoSlot("insuranceDoc", "auth.driver.insuranceDoc")}
            </div>
          )}

          {(!isSignUp || step === 0) && (
          <>
          <div className="space-y-2">
            <Label htmlFor="email" className="text-foreground">{t("auth.email")}</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("auth.emailPlaceholder")} required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-white">{t("auth.password")}</Label>
            <div className="relative">
              <Input id="password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required minLength={6} className="pr-10" />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {!isSignUp && (
              <div className="flex justify-end">
                <button type="button" onClick={handleForgotPassword} className="text-xs font-medium text-primary hover:underline">
                  {t("auth.forgotPassword")}
                </button>
              </div>
            )}
          </div>
          </>
          )}

          {!isSignUp && (
            <label className="flex items-center gap-2 text-sm text-foreground select-none">
              <input type="checkbox" checked={keepSignedIn} onChange={(e) => setKeepSignedIn(e.target.checked)} className="h-4 w-4 rounded border-border accent-primary" />
              {t("auth.keepSignedIn")}
            </label>
          )}

          <div className="flex gap-2">
            {isSignUp && step > 0 && (
              <Button type="button" variant="outline" className="rounded-xl h-11" onClick={() => setStep(step - 1)}>
                <ArrowLeft className="mr-1 h-4 w-4" />{t("auth.driver.back")}
              </Button>
            )}
            <Button type="submit" className="flex-1 rounded-xl h-11 font-semibold" disabled={loading}>
              {loading
                ? t("auth.pleaseWait")
                : !isSignUp
                  ? t("auth.signIn")
                  : step < DRIVER_SIGNUP_STEPS.length - 1
                    ? t("auth.driver.next")
                    : t("auth.customer.createAccountBtn")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          {isSignUp ? t("auth.alreadyHaveAccount") : t("auth.dontHaveAccount")}{" "}
          <button onClick={() => { setIsSignUp(!isSignUp); setStep(0); }} className="font-semibold text-primary hover:underline">
            {isSignUp ? t("auth.signInLink") : t("auth.signUpLink")}
          </button>
        </p>

        <div className="text-center">
          <Link to="/login" className="text-xs text-muted-foreground hover:text-foreground">
            {t("auth.customerLoginLink")}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default DriverLogin;
