import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const LABELS: Record<string, string> = {
  license: "Licence", insurance: "Insurance", police_check: "Police check",
  vehicle_registration: "Registration", other: "Other",
};

/** Lists a driver's uploaded documents with short-lived links for admin review. */
export default function AdminDriverDocuments({ driverId }: { driverId: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-driver-documents", driverId],
    queryFn: async () => {
      const { data, error } = await supabase.from("driver_documents")
        .select("id, document_type, file_path, status").eq("driver_id", driverId).order("created_at");
      if (error) throw error;
      return Promise.all((data ?? []).map(async (d) => {
        const { data: s } = await supabase.storage.from("driver-documents").createSignedUrl(d.file_path, 600);
        return { ...d, url: s?.signedUrl ?? null };
      }));
    },
  });
  if (isLoading) return <p className="text-xs text-muted-foreground">Loading documents…</p>;
  if (isError) return <p className="text-xs text-destructive">Couldn't load documents</p>;
  if (!data?.length) return <p className="text-xs text-muted-foreground">No documents uploaded</p>;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {data.map((d) => d.url ? (
        <a key={d.id} href={d.url} target="_blank" rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">
          <FileText className="h-3 w-3" /> {LABELS[d.document_type] ?? d.document_type}
        </a>
      ) : null)}
    </div>
  );
}
