import React, { useCallback, useEffect, useState } from "react";
import { Header } from "./components/Header";
import { MobileBottomNav } from "./components/MobileBottomNav";
import { TimetableGrid } from "./components/TimetableGrid";
import { HomeworkPlanner } from "./components/HomeworkPlanner";
import { GradeCalculator } from "./components/GradeCalculator";
import { SchoolPlanHub } from "./components/SchoolPlanHub";
import { AiPlanAssistant } from "./components/AiPlanAssistant";
import { SettingsView } from "./components/SettingsView";
import { AdminPanel } from "./components/AdminPanel";
import { ImpressumPage } from "./components/ImpressumPage";
import { DatenschutzPage } from "./components/DatenschutzPage";
import { TransitModal } from "./components/TransitModal";
import { HolidayModal } from "./components/HolidayModal";
import { usePlanPulseStore } from "./lib/usePlanPulseStore";
import type { ActiveTab, TimetableEntry } from "./types";

function getInitialTab(): ActiveTab {
  const path = window.location.pathname.toLowerCase();
  if (path === "/impressum") return "impressum";
  if (path === "/datenschutz") return "datenschutz";
  return "timetable";
}

export function App() {
  const store = usePlanPulseStore();
  const [activeTab, setActiveTab] = useState<ActiveTab>(getInitialTab);
  const [transitOpen, setTransitOpen] = useState(false);
  const [holidaysOpen, setHolidaysOpen] = useState(false);

  const navigate = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    const nextPath =
      tab === "impressum" ? "/impressum" : tab === "datenschutz" ? "/datenschutz" : "/";
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, "", nextPath);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const onPopState = () => setActiveTab(getInitialTab());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const handleAdoptTemplate = async (entries: TimetableEntry[], mode: "replace" | "merge") => {
    if (mode === "replace") {
      await store.replaceTimetable(entries, "Vorlage übernommen.");
    } else {
      await store.addManyLessons(entries);
    }
    navigate("timetable");
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Header
        activeTab={activeTab}
        onNavigate={navigate}
        user={store.user}
        onSignIn={store.signInWithGoogle}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-12">
        {activeTab === "timetable" && (
          <TimetableGrid
            entries={store.timetable}
            subjects={store.subjects}
            loading={store.loadingData}
            onSaveEntry={store.saveLesson}
            onDeleteEntry={store.deleteLesson}
            onReplaceAll={store.replaceTimetable}
            onOpenAi={() => navigate("ai")}
            onOpenTransit={() => setTransitOpen(true)}
            onOpenHolidays={() => setHolidaysOpen(true)}
            onNotify={store.notify}
          />
        )}

        {activeTab === "homework" && (
          <HomeworkPlanner
            items={store.homework}
            subjects={store.subjects}
            timetable={store.timetable}
            onSave={store.saveHomework}
            onDelete={store.deleteHomework}
          />
        )}

        {activeTab === "grades" && (
          <GradeCalculator
            grades={store.grades}
            subjects={store.subjects}
            timetable={store.timetable}
            gradeScale={store.config.gradeScale || "1-6"}
            onChangeScale={(scale) => store.updateConfig({ gradeScale: scale })}
            onSaveGrade={store.saveGrade}
            onDeleteGrade={store.deleteGrade}
            onSaveSubject={store.saveSubject}
            onDeleteSubject={store.deleteSubject}
          />
        )}

        {activeTab === "school_hub" && (
          <SchoolPlanHub
            currentUser={store.user}
            currentTimetable={store.timetable}
            onAdopt={handleAdoptTemplate}
            onSignIn={store.signInWithGoogle}
            onNotify={store.notify}
          />
        )}

        {activeTab === "ai" && (
          <AiPlanAssistant
            timetable={store.timetable}
            onImportLessons={store.addManyLessons}
            onImportSubjects={store.addManySubjects}
            onDoneNavigate={() => navigate("timetable")}
          />
        )}

        {activeTab === "settings" && (
          <SettingsView
            user={store.user}
            config={store.config}
            theme={store.theme}
            loadingData={store.loadingData}
            timetable={store.timetable}
            subjects={store.subjects}
            homework={store.homework}
            grades={store.grades}
            onToggleTheme={store.toggleTheme}
            onUpdateConfig={store.updateConfig}
            onSignIn={store.signInWithGoogle}
            onLogout={store.logout}
            onRefreshCloud={store.refreshCloud}
            onNavigate={navigate}
            onOpenTransit={() => setTransitOpen(true)}
            onOpenHolidays={() => setHolidaysOpen(true)}
            onNotify={store.notify}
          />
        )}

        {activeTab === "admin" && (
          <AdminPanel currentUser={store.user} onNotify={store.notify} />
        )}

        {activeTab === "impressum" && (
          <ImpressumPage
            onNavigateBack={() => navigate("timetable")}
            onNavigateDatenschutz={() => navigate("datenschutz")}
          />
        )}

        {activeTab === "datenschutz" && (
          <DatenschutzPage
            onNavigateBack={() => navigate("timetable")}
            onNavigateImpressum={() => navigate("impressum")}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>© {new Date().getFullYear()} PlanPulse</span>
          <div className="flex items-center gap-5">
            <button
              onClick={() => setTransitOpen(true)}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              ÖPNV
            </button>
            <button
              onClick={() => setHolidaysOpen(true)}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              Ferien
            </button>
            <button
              onClick={() => navigate("impressum")}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              Impressum
            </button>
            <button
              onClick={() => navigate("datenschutz")}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              Datenschutz
            </button>
          </div>
        </div>
      </footer>

      <MobileBottomNav activeTab={activeTab} onNavigate={navigate} />

      <TransitModal isOpen={transitOpen} onClose={() => setTransitOpen(false)} />
      <HolidayModal isOpen={holidaysOpen} onClose={() => setHolidaysOpen(false)} />

      {store.toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 max-w-sm px-4 py-3 rounded-xl border shadow-lg text-sm font-medium transition-opacity ${
            store.toast.tone === "error"
              ? "bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200"
              : store.toast.tone === "success"
              ? "bg-emerald-50 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200"
              : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
          }`}
          onClick={store.clearToast}
        >
          {store.toast.text}
        </div>
      )}
    </div>
  );
}

export default App;
