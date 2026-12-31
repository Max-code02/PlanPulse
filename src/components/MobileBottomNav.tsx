import React from "react";
import { CalendarDays, CheckSquare, GraduationCap, Sparkles, User } from "lucide-react";
import type { ActiveTab } from "../types";

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
}

const ITEMS: Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "timetable", label: "Plan", icon: CalendarDays },
  { id: "homework", label: "Aufgaben", icon: CheckSquare },
  { id: "grades", label: "Noten", icon: GraduationCap },
  { id: "ai", label: "KI-Scan", icon: Sparkles },
  { id: "settings", label: "Mehr", icon: User },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ activeTab, onNavigate }) => {
  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 flex items-center justify-around px-1"
    >
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active =
          activeTab === item.id ||
          (item.id === "settings" &&
            (activeTab === "school_hub" ||
              activeTab === "admin" ||
              activeTab === "impressum" ||
              activeTab === "datenschutz"));
        return (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] gap-1 text-xs font-medium whitespace-nowrap transition-colors ${
              active
                ? "text-blue-700 dark:text-blue-400"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
