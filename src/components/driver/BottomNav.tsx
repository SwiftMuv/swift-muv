import { Home, Wallet, Clock, User } from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";

interface BottomNavProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const tabs = [
  { id: "home", labelKey: "nav.home", icon: Home },
  { id: "wallet", labelKey: "nav.wallet", icon: Wallet },
  { id: "history", labelKey: "nav.activity", icon: Clock },
  { id: "profile", labelKey: "nav.account", icon: User },
];

export const BottomNav = ({ activeTab, onTabChange }: BottomNavProps) => {
  const { t } = useI18n();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/90 backdrop-blur-xl border-t safe-bottom lg:top-0 lg:right-auto lg:w-24 lg:border-t-0 lg:border-r">
      <div className="flex items-center justify-around px-2 pt-1 pb-0.5 lg:h-full lg:flex-col lg:justify-center lg:gap-6">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex flex-col items-center gap-0 py-0.5 px-2 rounded-lg transition-colors lg:gap-1 lg:py-3 lg:w-20 lg:hover:bg-secondary ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <tab.icon className={`w-[18px] h-[18px] lg:w-6 lg:h-6 ${isActive ? "stroke-[2.5]" : ""}`} />
              <span className="text-[9px] font-medium leading-tight lg:text-xs">{(tab as any).fallback ? t(tab.labelKey) || (tab as any).fallback : t(tab.labelKey)}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
