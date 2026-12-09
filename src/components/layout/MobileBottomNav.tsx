import { Activity, CalendarCheck, MapPin, PhoneCall, Sparkles } from 'lucide-react';
import { useApp, type AppPage } from '../../context/AppContext';

export function MobileBottomNav() {
  const { page, navigate } = useApp();

  const items: Array<{ id: AppPage; label: string; icon: React.ReactNode; isEmergency?: boolean }> = [
    { id: 'home', label: 'Home', icon: <Activity className="w-4 h-4" /> },
    { id: 'finder', label: 'Find', icon: <MapPin className="w-4 h-4" /> },
    { id: 'guide', label: 'AI Guide', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'appointments', label: 'Visits', icon: <CalendarCheck className="w-4 h-4" /> },
    { id: 'emergency', label: 'SOS', icon: <PhoneCall className="w-4 h-4" />, isEmergency: true },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-nav border-t border-nav-border px-2 py-1.5 flex items-center justify-around no-print"
      aria-label="Mobile quick navigation"
    >
      {items.map((item) => {
        const active = page === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => navigate(item.id)}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-medium cursor-pointer ${
              item.isEmergency
                ? 'bg-emergency text-on-dark font-bold'
                : active
                ? 'text-care-bright font-bold'
                : 'text-nav-muted'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
