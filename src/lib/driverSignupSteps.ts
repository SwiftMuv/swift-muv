export type DriverSignupValues = {
  firstName: string; lastName: string; dob: string; address: string; city: string; province: string;
  country: string; postal_code: string; phone: string; email: string; password: string; avatar: boolean;
  vehicleCategory: string; vehicleYear: string; vehicleSize: string; licensePlate: string;
  carFront: boolean; carRear: boolean; carSide: boolean;
  licenseNumber: string; licenseIssued: string; licenseExpiry: string; licenseCountry: string;
  licenseFront: boolean; licenseBack: boolean;
  insuranceDoc: boolean;
};

export const DRIVER_SIGNUP_STEPS = ["profile", "car", "license", "insurance"] as const;

const REQUIRED: Record<number, (keyof DriverSignupValues)[]> = {
  0: ["firstName", "lastName", "dob", "address", "city", "province", "country", "postal_code", "phone", "email", "password", "avatar"],
  1: ["vehicleCategory", "vehicleYear", "vehicleSize", "licensePlate", "carFront", "carRear", "carSide"],
  2: ["licenseNumber", "licenseIssued", "licenseExpiry", "licenseCountry", "licenseFront", "licenseBack"],
  3: ["insuranceDoc"],
};

/** Returns the fields still missing (or invalid) for the given stage. */
export function missingForStep(step: number, v: DriverSignupValues): string[] {
  const missing: string[] = REQUIRED[step].filter((k) => {
    const val = v[k];
    return typeof val === "boolean" ? !val : !String(val ?? "").trim();
  });
  if (step === 0 && v.password && v.password.length < 6) missing.push("password");
  if (step === 2 && v.licenseIssued && v.licenseExpiry && v.licenseExpiry <= v.licenseIssued) missing.push("licenseExpiry");
  return missing;
}
