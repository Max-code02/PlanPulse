import React from "react";
import { ArrowLeft, Mail, Printer, Scale } from "lucide-react";

interface DatenschutzPageProps {
  onNavigateBack: () => void;
  onNavigateImpressum: () => void;
}

const CONTACT_EMAIL = "blockcom130@gmail.com";

export const DatenschutzPage: React.FC<DatenschutzPageProps> = ({
  onNavigateBack,
  onNavigateImpressum,
}) => {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onNavigateBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Zurück</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Drucken</span>
          </button>
          <button
            onClick={onNavigateImpressum}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Impressum</span>
          </button>
        </div>
      </div>

      <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-10 space-y-8 text-slate-700 dark:text-slate-300">
        <header className="space-y-1.5 pb-6 border-b border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Datenschutz-Grundverordnung (DSGVO)
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Datenschutzerklärung
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Verarbeitung personenbezogener Daten bei der Nutzung von PlanPulse
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            1. Verantwortliche Stelle
          </h2>
          <p className="text-sm leading-relaxed">
            PlanPulse · https://plan-pulse-five.vercel.app
          </p>
          <p className="inline-flex items-center gap-2 text-sm">
            <Mail className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-blue-700 dark:text-blue-400 hover:underline font-medium"
            >
              {CONTACT_EMAIL}
            </a>
          </p>
        </section>

        <section className="space-y-2 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            2. Lokale Nutzung &amp; Browser-Speicher
          </h2>
          <p className="text-sm leading-relaxed">
            PlanPulse kann ohne Anmeldung genutzt werden. Stundenpläne, Hausaufgaben, Noten,
            Klassenfilter und das gewählte Farbschema werden im lokalen Speicher deines Browsers
            (localStorage) gesichert. Diese Daten verlassen dein Gerät nicht, solange du dich nicht
            anmeldest oder freiwillig den KI-Scan bzw. den Schul-Hub nutzt.
          </p>
        </section>

        <section className="space-y-2 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            3. Anmeldung &amp; Cloud-Synchronisation (Google Firebase)
          </h2>
          <p className="text-sm leading-relaxed">
            Bei freiwilliger Anmeldung über Google nutzen wir Firebase Authentication und Cloud
            Firestore (Google Ireland Limited, Dublin, Irland). Dabei werden deine verifizierte
            E-Mail-Adresse, eine eindeutige Nutzer-ID sowie deine gespeicherten Schuldaten
            verschlüsselt übertragen und gespeichert. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b
            DSGVO.
          </p>
        </section>

        <section className="space-y-2 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            4. KI-Stundenplan-Scan (Google Gemini API)
          </h2>
          <p className="text-sm leading-relaxed">
            Wenn du den KI-Scan oder die Planungsfragen aktiv nutzt, werden die übermittelten Text-
            oder Bildausschnitte serverseitig an die Google Gemini API zur einmaligen Strukturierung
            gesendet. Eine Speicherung von Inhalten im KI-Verlauf erfolgt nicht. Alternativ steht
            für Texteingaben ein lokaler Offline-Parser zur Verfügung.
          </p>
        </section>

        <section className="space-y-2 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            5. ÖPNV-Verbindungssuche (DB Vendo &amp; Transitous)
          </h2>
          <p className="text-sm leading-relaxed">
            Bei Nutzung der Schulweg-Abfrage werden die eingegebenen Haltestellen über unseren
            Server an öffentliche Fahrplandienste (Deutsche Bahn Vendo / db-stations sowie als
            Ausweichdienst Transitous) übermittelt, um aktuelle Verbindungen anzuzeigen. Es erfolgt
            keine dauerhafte Speicherung deiner Suchanfragen.
          </p>
        </section>

        <section className="space-y-2 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            6. Deine Rechte nach der DSGVO
          </h2>
          <ul className="list-disc pl-5 space-y-1 text-sm leading-relaxed">
            <li>Auskunft über gespeicherte personenbezogene Daten (Art. 15 DSGVO)</li>
            <li>Berichtigung unrichtiger Daten (Art. 16 DSGVO)</li>
            <li>Löschung deiner Daten (Art. 17 DSGVO)</li>
            <li>Einschränkung der Verarbeitung &amp; Datenübertragbarkeit (Art. 18, 20 DSGVO)</li>
            <li>Beschwerde bei einer Datenschutz-Aufsichtsbehörde (Art. 77 DSGVO)</li>
          </ul>
          <p className="text-sm pt-2">
            Anfragen bitte per E-Mail an{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-blue-700 dark:text-blue-400 hover:underline font-medium"
            >
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </section>

        <section className="space-y-2 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            7. Transportverschlüsselung
          </h2>
          <p className="text-sm leading-relaxed">
            Alle Verbindungen zu PlanPulse erfolgen verschlüsselt über HTTPS (TLS).
          </p>
        </section>

        <p className="text-xs text-slate-500 dark:text-slate-400 pt-4 border-t border-slate-100 dark:border-slate-800">
          Stand: Dezember 2026
        </p>
      </article>
    </div>
  );
};
