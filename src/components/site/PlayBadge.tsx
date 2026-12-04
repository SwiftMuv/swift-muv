import { useSiteCopy } from "@/lib/siteCopy";

export const PLAY_URL = "https://play.google.com/store/apps/details?id=com.swiftmuv.app";

const PlayBadge = () => {
  const c = useSiteCopy();
  return (
    <a href={PLAY_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-3 rounded-xl border border-white/20 bg-black px-4 py-2 text-white transition hover:border-white/50">
      <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
        <path fill="#34A853" d="M3.6 1.8 13.4 12 3.6 22.2c-.4-.2-.6-.7-.6-1.2V3c0-.5.2-1 .6-1.2Z" />
        <path fill="#FBBC04" d="m16.8 8.6-3.4 3.4 3.4 3.4 3.9-2.2c.9-.5.9-1.9 0-2.4Z" />
        <path fill="#4285F4" d="M13.4 12 3.6 22.2c.4.2.9.2 1.4-.1l11.8-6.7Z" />
        <path fill="#EA4335" d="M3.6 1.8 13.4 12l3.4-3.4L5 1.9c-.5-.3-1-.3-1.4-.1Z" />
      </svg>
      <span className="text-left leading-tight">
        <span className="block text-[10px] tracking-wide">{c.playGet}</span>
        <span className="block font-display text-lg font-semibold">{c.playStore}</span>
      </span>
    </a>
  );
};
export default PlayBadge;
