import React from "react";
import { ArrowLeft, ExternalLink, Mail, Printer, ShieldCheck } from "lucide-react";

interface ImpressumPageProps {
  onNavigateBack: () => void;
  onNavigateDatenschutz: () => void;
}

const CONTACT_EMAIL = "blockcom130@gmail.com";

export const ImpressumPage: React.FC<ImpressumPageProps> = ({
  onNavigateBack,
  onNavigateDatenschutz,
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
            onClick={onNavigateDatenschutz}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Datenschutz</span>
          </button>
        </div>
      </div>

      <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-10 space-y-8 text-slate-700 dark:text-slate-300">
        <header className="space-y-1.5 pb-6 border-b border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Angaben gemäß § 5 DDG
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Impressum
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Webanwendung PlanPulse · https://plan-pulse-five.vercel.app
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Betreiber &amp; Kontakt
          </h2>
          <p className="text-sm leading-relaxed">
            PlanPulse (Digitaler Schul- und Stundenplaner)
            <br />
            Postanschrift auf Anfrage gemäß gesetzlicher Vorgaben.
          </p>
          <p className="inline-flex items-center gap-2 text-sm pt-1">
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
            Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV
          </h2>
          <p className="text-sm leading-relaxed">
            Betreiber von PlanPulse
            <br />
            Kontakt:{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-blue-700 dark:text-blue-400 hover:underline"
            >
              {CONTACT_EMAIL}
            </a>
          </p>
        </section>

        <section className="space-y-2 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Haftung für Inhalte &amp; Links
          </h2>
          <p className="text-sm leading-relaxed">
            Als Diensteanbieter sind wir gemäß § 7 Abs. 1 DDG für eigene Inhalte auf diesen Seiten
            nach den allgemeinen Gesetzen verantwortlich. Für Inhalte externer Websites, auf die
            verlinkt wird, übernehmen wir keine Gewähr; verantwortlich ist stets der jeweilige
            Anbieter oder Betreiber.
          </p>
        </section>

        <section className="space-y-2 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Verbraucherstreitbeilegung
          </h2>
          <p className="text-sm leading-relaxed">
            Informationen zur Online-Streitbeilegung der Europäischen Kommission:{" "}
            <a
              href="https://ec.europa.eu/consumers/odr"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              <span>ec.europa.eu/consumers/odr</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            . Wir sind weder bereit noch verpflichtet, an Streitbeilegungsverfahren vor einer
            Verbraucherschlichtungsstelle teilzunehmen.
          </p>
        </section>

        <section className="space-y-2 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Urheberrecht
          </h2>
          <p className="text-sm leading-relaxed">
            Die durch den Seitenbetreiber erstellten Inhalte und Werke auf diesen Seiten unterliegen
            dem deutschen Urheberrecht. Eine Vervielfältigung oder Verwertung außerhalb der Grenzen
            des Urheberrechts bedarf der schriftlichen Zustimmung.
          </p>
        </section>
      </article>
    </div>
  );
};
