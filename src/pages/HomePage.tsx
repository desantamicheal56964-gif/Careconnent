import { useState } from 'react';
import { AlertTriangle, ArrowRight, LocateFixed, MapPin, PhoneCall, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useOperations } from '../context/OperationsContext';
import { SAMPLE_PERSONAS } from '../data/sampleOperations';
import { t } from '../lib/i18n';
import { getSnapshotMetadata } from '../lib/hospitalSource';
import { PUNE_AREA_PRESETS } from '../lib/geo';
import { Button, Card, MatchScoreRing } from '../components/ui/Primitives';
import { estimateQuickAutoMinutes } from '../services/travel';

const HEALTH_TIPS = [
  'During Pune monsoon months, clear standing water around your home to stay safe from dengue.',
  'Carry water or ORS during hot afternoon travel in Pune to prevent dehydration.',
  'Save 108 (Ambulance) and 112 (Emergency) on speed dial for urgent situations.',
  'Ask for Jan Aushadhi generic medicines and check PM-JAY or MJPJAY benefits to save on hospital bills.',
];

export function HomePage({ onOpenBooking }: { onOpenBooking: (hospitalId: string) => void }) {
  const {
    language,
    navigate,
    rankedHospitals,
    filters,
    setFilters,
    setNeedType,
    userLocation,
    locateUser,
    locationLoading,
    setManualLocation,
    startGuidedDemo,
    openTourModal,
  } = useApp();

  const { state, setActiveRole } = useOperations();

  const [heroSearch, setHeroSearch] = useState(filters.query);
  const [tipIndex, setTipIndex] = useState(0);
  const [weightKg, setWeightKg] = useState('68');
  const [heightCm, setHeightCm] = useState('170');

  const patientActionVisits = state.appointments.filter(
    (a) =>
      a.status === 'Action Required' &&
      (a.patientId === SAMPLE_PERSONAS.patient.id || a.patientName === SAMPLE_PERSONAS.patient.name)
  );

  const meta = getSnapshotMetadata();
  const top3 = rankedHospitals.filter((r) => !r.excluded).slice(0, 3);
  const bestMatch = top3[0];

  const bmi =
    Number(weightKg) > 0 && Number(heightCm) > 0
      ? (Number(weightKg) / ((Number(heightCm) / 100) ** 2)).toFixed(1)
      : '23.5';

  const handleHeroSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFilters((prev) => ({ ...prev, query: heroSearch }));
    navigate('finder');
  };

  const quickIntents = [
    {
      label: 'Find Doctors (44)',
      action: () => navigate('providers'),
    },
    {
      label: 'Blood & Medical Help',
      action: () => navigate('requests'),
    },
    {
      label: 'Emergency Care',
      action: () => {
        setNeedType('Emergency');
        setFilters((p) => ({ ...p, query: '', specialties: ['Emergency and Trauma'] }));
        navigate('finder');
      },
    },
    {
      label: 'Free / Govt Care',
      action: () => {
        setNeedType('Planned OPD');
        setFilters((p) => ({ ...p, scheme: 'PM-JAY', hospitalTypes: ['Government', 'Trust/Charitable'] }));
        navigate('finder');
      },
    },
  ];

  return (
    <div className="space-y-12 pb-10">
      {patientActionVisits.length > 0 && (
        <div className="bg-warning-light border-b border-warning/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-strong">
              <AlertTriangle className="w-4 h-4 text-warning shrink-0" />
              <span>
                Action Required for <strong>{SAMPLE_PERSONAS.patient.name}</strong>: {patientActionVisits[0].doctorName} is unavailable on{' '}
                {patientActionVisits[0].date} ({patientActionVisits[0].slotTime}).
              </span>
            </div>
            <Button size="sm" variant="warning" onClick={() => navigate('appointments')}>
              Choose Another Slot / Doctor →
            </Button>
          </div>
        </div>
      )}

      {/* Calm Sky-Blue Hero Section */}
      <section className="bg-gradient-to-b from-pageAlt to-page border-b border-borderSoft">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left: Headline, Search, Simple Quick Links */}
          <div className="lg:col-span-7 space-y-6">
            <div className="text-xs font-medium text-muted">
              {meta.count} Pune &amp; Pimpri-Chinchwad hospitals · English, Hindi &amp; Marathi
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-strong leading-[1.12] max-w-xl text-balance">
              {t(language, 'heroTitle')}
            </h1>

            <p className="text-base sm:text-lg text-body max-w-xl leading-relaxed">
              {t(language, 'heroSubtitle')}
            </p>

            {/* Search Bar */}
            <form onSubmit={handleHeroSearchSubmit} className="flex flex-col sm:flex-row gap-2.5 max-w-xl">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder={t(language, 'searchPlaceholder')}
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface border border-borderSoft text-sm text-strong shadow-xs focus:outline-none focus:ring-2 focus:ring-info"
                />
              </div>
              <Button type="submit" variant="care" size="lg" className="whitespace-nowrap shrink-0">
                <span>{t(language, 'ctaFindHospital')}</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>

            {/* Quick Care Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted mr-1">Quick jump:</span>
              {quickIntents.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={q.action}
                  className="px-3 py-1.5 rounded-lg bg-surface hover:bg-surfaceSoft border border-borderSoft text-xs font-medium text-strong transition-colors cursor-pointer whitespace-nowrap"
                >
                  {q.label}
                </button>
              ))}
            </div>

            {/* Secondary Links */}
            <div className="flex flex-wrap items-center gap-4 pt-1 text-sm">
              <Button variant="secondary" onClick={() => navigate('guide')}>
                {t(language, 'ctaAiGuide')}
              </Button>
              <Button variant="emergency" onClick={() => navigate('emergency')}>
                <PhoneCall className="w-4 h-4" />
                <span>{t(language, 'ctaEmergency')}</span>
              </Button>
              <button
                type="button"
                onClick={() => setActiveRole('admin')}
                className="text-sm font-semibold text-emergency hover:underline cursor-pointer"
              >
                Command Center →
              </button>
              <button
                type="button"
                onClick={startGuidedDemo}
                className="text-sm font-semibold text-info hover:underline cursor-pointer"
              >
                {t(language, 'ctaGuidedDemo')} →
              </button>
            </div>
          </div>

          {/* Right: Single Clean White Card (No Nested Card Clutter) */}
          <div className="lg:col-span-5">
            <Card className="p-6 space-y-5">
              {/* Area Selector Row */}
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-borderSoft">
                <div className="min-w-0">
                  <div className="text-xs text-muted">Your current area</div>
                  <div className="text-sm font-bold text-strong flex items-center gap-1.5 mt-0.5 truncate">
                    <MapPin className="w-4 h-4 text-info shrink-0" />
                    <span className="truncate">{userLocation.areaName}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    aria-label="Choose Pune area"
                    value=""
                    onChange={(e) => {
                      const preset = PUNE_AREA_PRESETS.find((p) => p.name === e.target.value);
                      if (preset) setManualLocation(preset.lat, preset.lng, `${preset.name}, Pune`);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-surfaceSoft border border-borderSoft text-xs text-strong cursor-pointer"
                  >
                    <option value="">Change area</option>
                    {PUNE_AREA_PRESETS.map((a) => (
                      <option key={a.name} value={a.name}>{a.name}</option>
                    ))}
                  </select>
                  <Button size="sm" variant="info" onClick={locateUser}>
                    <LocateFixed className={`w-3.5 h-3.5 ${locationLoading ? 'animate-spin' : ''}`} />
                    <span>{locationLoading ? 'Finding...' : 'Find Me'}</span>
                  </Button>
                </div>
              </div>

              {/* Best Nearby Match */}
              {bestMatch && (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-care">Best match near you</div>
                      <h2 className="font-bold text-lg text-strong leading-snug">
                        {bestMatch.hospital.name}
                      </h2>
                      <p className="text-xs text-muted">
                        {bestMatch.hospital.area} · {bestMatch.hospital.type}
                      </p>
                    </div>
                    <MatchScoreRing score={bestMatch.score} size={52} />
                  </div>

                  {/* Clean Hairline Metrics Row (No Nested Box) */}
                  <div className="grid grid-cols-3 divide-x divide-borderSoft py-3 border-y border-borderSoft text-center">
                    <div>
                      <div className="text-[11px] text-muted">Travel time</div>
                      <div className="font-bold text-sm text-strong tabular-nums mt-0.5">
                        ~{estimateQuickAutoMinutes(userLocation, bestMatch.hospital)} min by auto
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-muted">ICU free (est.)</div>
                      <div className="font-bold text-sm text-care tabular-nums mt-0.5">
                        {bestMatch.hospital.beds.icuAvailable} beds
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-muted">OPD wait (est.)</div>
                      <div className="font-bold text-sm text-strong tabular-nums mt-0.5">
                        ~{bestMatch.hospital.averageOpdWaitMinutes} min
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="care" className="flex-1" onClick={() => onOpenBooking(bestMatch.hospital.id)}>
                      Book Visit / Bed
                    </Button>
                    <Button variant="secondary" onClick={() => openTourModal(bestMatch.hospital.id)}>
                      Seats &amp; Beds
                    </Button>
                    <Button variant="ghost" onClick={() => navigate('detail', { hospitalId: bestMatch.hospital.id })}>
                      Details
                    </Button>
                  </div>
                </div>
              )}

              {/* Simple Text Shortcuts */}
              <div className="flex items-center justify-between pt-3 border-t border-borderSoft text-xs">
                <button
                  type="button"
                  onClick={() => navigate('directory')}
                  className="font-semibold text-info hover:underline cursor-pointer"
                >
                  Browse all {meta.count} hospitals →
                </button>
                <button
                  type="button"
                  onClick={() => navigate('welfare')}
                  className="font-semibold text-care hover:underline cursor-pointer"
                >
                  Check PM-JAY / MJPJAY →
                </button>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Clean 4-Column Summary Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { val: `${meta.count}`, lbl: 'Pune & PCMC Hospitals', sub: 'Real map locations' },
          { val: '10 Factors', lbl: 'Clear Hospital Scores', sub: 'Distance, beds, wait & cost' },
          { val: '3 Languages', lbl: 'English, Hindi & Marathi', sub: 'Text & voice symptom help' },
          { val: '2D & 3D', lbl: 'Waiting Seat Maps', sub: 'Pick your seat before visiting' },
        ].map((st) => (
          <Card key={st.lbl} className="p-5 space-y-1">
            <div className="text-xl font-extrabold text-strong tabular-nums">{st.val}</div>
            <div className="text-sm font-semibold text-strong">{st.lbl}</div>
            <div className="text-xs text-muted">{st.sub}</div>
          </Card>
        ))}
      </section>

      {/* Top 3 Hospitals Near You */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-strong">Top Hospitals Near {userLocation.areaName}</h2>
            <p className="text-sm text-muted mt-0.5">
              Sorted by travel time, bed availability, wait time, and overall match
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('finder')}>
            Open Map & All Filters →
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {top3.map((item) => (
            <Card key={item.hospital.id} highlighted={item.rank === 1} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-care">
                      Match #{item.rank} · {item.hospital.type}
                    </div>
                    <h3 className="font-bold text-base text-strong leading-snug">{item.hospital.name}</h3>
                    <p className="text-xs text-muted">
                      {item.hospital.area} · ~{estimateQuickAutoMinutes(userLocation, item.hospital)} min by auto
                    </p>
                  </div>
                  <MatchScoreRing score={item.score} size={48} />
                </div>

                <ul className="text-xs text-body space-y-1.5 pt-2 border-t border-borderSoft">
                  {item.reasons.map((r) => (
                    <li key={r}>• {r}</li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-borderSoft">
                <Button size="sm" variant="care" className="flex-1" onClick={() => onOpenBooking(item.hospital.id)}>
                  Book Visit
                </Button>
                <Button size="sm" variant="secondary" onClick={() => navigate('detail', { hospitalId: item.hospital.id })}>
                  Details
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Simple Wellness Tip & BMI Check */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-strong text-base">Simple Pune Health Tip</h2>
            <Button size="sm" variant="ghost" onClick={() => setTipIndex((i) => (i + 1) % HEALTH_TIPS.length)}>
              Next Tip
            </Button>
          </div>
          <p className="text-sm text-body leading-relaxed">{HEALTH_TIPS[tipIndex]}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" variant="secondary" onClick={() => navigate('wellness')}>
              Medicine Reminders & Vaccines
            </Button>
            <Button size="sm" variant="secondary" onClick={() => navigate('records')}>
              My Health Records
            </Button>
          </div>
        </Card>

        <Card className="lg:col-span-5 p-6 space-y-4">
          <h2 className="font-bold text-strong text-base">Quick BMI Check</h2>
          <div className="grid grid-cols-3 gap-3 text-xs items-end">
            <div>
              <label className="block text-muted mb-1">Weight (kg)</label>
              <input
                type="number"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
              />
            </div>
            <div>
              <label className="block text-muted mb-1">Height (cm)</label>
              <input
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
              />
            </div>
            <div className="py-2 px-3 rounded-lg bg-care-light text-center">
              <div className="text-[11px] text-care font-semibold">BMI</div>
              <div className="text-lg font-extrabold text-strong tabular-nums">{bmi}</div>
            </div>
          </div>
        </Card>
      </section>
    </div>
  );
}
