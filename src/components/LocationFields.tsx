import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type LocationValues = { city: string; province: string; country: string; postal_code: string };
export const emptyLocation: LocationValues = { city: "", province: "", country: "", postal_code: "" };

export function LocationFields({ values, onChange, t }: { values: LocationValues; onChange: (v: LocationValues) => void; t: (k: string) => string }) {
  const field = (id: keyof LocationValues, key: string, auto: string) => (
    <div className="space-y-2">
      <Label htmlFor={id}>{t(key)}</Label>
      <Input id={id} value={values[id]} autoComplete={auto} onChange={(e) => onChange({ ...values, [id]: e.target.value })} required />
    </div>
  );
  return (
    <div className="grid grid-cols-2 gap-3">
      {field("city", "auth.city", "address-level2")}
      {field("province", "auth.province", "address-level1")}
      {field("country", "auth.country", "country-name")}
      {field("postal_code", "auth.postalCode", "postal-code")}
    </div>
  );
}
