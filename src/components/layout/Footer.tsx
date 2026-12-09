import { PhoneCall, HelpCircle, Info } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { t } from '../../lib/i18n';
import { FooterSupabaseDiagnostics } from '../auth/SupabaseDiagnosticsWidget';

export function Footer() {
  const { language, navigate, setAboutModalOpen, setMapsHelpOpen } = useApp();

  return (
    <footer className="bg-nav text-nav-text border-t border-nav-border mt-14 pb-20 md:pb-8 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="space-y-3">
          <div className="font-display font-bold text-lg text-on-dark">{t(language, 'brandName')}</div>
          <p className="text-xs text-nav-muted max-w-sm leading-relaxed">
            {t(language, 'tagline')}
          </p>
          <p className="text-xs text-nav-text/80 max-w-sm leading-relaxed">
            {t(language, 'disclaimerMedical')}
          </p>
        </div>

        <div className="space-y-2 text-xs">
          <div className="font-bold text-on-dark">Quick Links</div>
          <ul className="space-y-1.5 text-nav-muted">
            <li><button type="button" onClick={() => navigate('finder')} className="hover:text-on-dark cursor-pointer">Find a Hospital</button></li>
            <li><button type="button" onClick={() => navigate('directory')} className="hover:text-on-dark cursor-pointer">All Pune Hospitals (A–Z)</button></li>
            <li><button type="button" onClick={() => navigate('guide')} className="hover:text-on-dark cursor-pointer">Check Symptoms</button></li>
            <li><button type="button" onClick={() => navigate('welfare')} className="hover:text-on-dark cursor-pointer">Govt Schemes & Costs</button></li>
            <li><button type="button" onClick={() => navigate('donors')} className="hover:text-on-dark cursor-pointer">Blood Donors</button></li>
          </ul>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="font-bold text-on-dark">Emergency Helplines</div>
          <div className="space-y-1.5 text-nav-muted">
            <a href="tel:108" className="flex items-center gap-1.5 text-on-dark font-semibold hover:underline">
              <PhoneCall className="w-3.5 h-3.5 text-emergency" /> Ambulance 108 · Emergency 112
            </a>
            <div>Mental Health (Tele-MANAS): 14416</div>
            <div>Women Helpline: 181 · Childline: 1098</div>
          </div>
          <div className="pt-2 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={() => setAboutModalOpen(true)}
              className="inline-flex items-center gap-1 text-care-bright hover:underline cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" /> About Data Sources
            </button>
            <button
              type="button"
              onClick={() => setMapsHelpOpen(true)}
              className="inline-flex items-center gap-1 text-nav-muted hover:text-on-dark cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" /> How Maps Work
            </button>
          </div>
        </div>
      </div>

      <FooterSupabaseDiagnostics />
    </footer>
  );
}
