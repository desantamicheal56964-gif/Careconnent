import { useMemo, useState } from 'react';
import { CalendarCheck, Filter, Search, Star, Stethoscope, Video, X } from 'lucide-react';
import { useOperations } from '../context/OperationsContext';
import { useApp } from '../context/AppContext';
import type { OpsDoctor } from '../types';
import { Button, Card, TagBadge } from '../components/ui/Primitives';

interface ProviderSearchFilters {
  doctorQuery: string;
  specialty: string;
  hospitalId: string;
  area: string;
  gender: 'Any' | 'Male' | 'Female';
  language: string;
  maxFee: number;
  minRating: number;
  availability: 'Any' | 'Today' | 'Tomorrow' | 'This week';
  teleconsultOnly: boolean;
  openNowOnly: boolean;
  scheme: string;
}

const DEFAULT_PROVIDER_FILTERS: ProviderSearchFilters = {
  doctorQuery: '',
  specialty: 'All',
  hospitalId: 'All',
  area: 'All',
  gender: 'Any',
  language: 'All',
  maxFee: 1500,
  minRating: 0,
  availability: 'Any',
  teleconsultOnly: false,
  openNowOnly: false,
  scheme: 'All',
};

export function ProviderDirectoryPage({
  onOpenBooking,
}: {
  onOpenBooking: (hospitalId: string, doctorId?: string) => void;
}) {
  const { state } = useOperations();
  const { navigate } = useApp();
  const [filters, setFilters] = useState<ProviderSearchFilters>(DEFAULT_PROVIDER_FILTERS);

  const specialties = useMemo(
    () => Array.from(new Set(state.doctors.map((d) => d.specialty))).sort(),
    [state.doctors]
  );
  const hospitalsList = useMemo(() => {
    const map = new Map<string, string>();
    state.doctors.forEach((d) => map.set(d.hospitalId, d.hospitalName));
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [state.doctors]);
  const areasList = useMemo(
    () => Array.from(new Set(state.doctors.map((d) => d.hospitalArea))).sort(),
    [state.doctors]
  );

  const filteredDoctors = useMemo(() => {
    const q = filters.doctorQuery.trim().toLowerCase();
    return state.doctors.filter((d) => {
      if (q && !`${d.name} ${d.specialty} ${d.hospitalName} ${d.hospitalArea}`.toLowerCase().includes(q)) return false;
      if (filters.specialty !== 'All' && d.specialty !== filters.specialty) return false;
      if (filters.hospitalId !== 'All' && d.hospitalId !== filters.hospitalId) return false;
      if (filters.area !== 'All' && d.hospitalArea !== filters.area) return false;
      if (filters.gender !== 'Any' && d.gender !== filters.gender) return false;
      if (filters.language !== 'All' && !d.languages.includes(filters.language)) return false;
      if (d.consultationFee > filters.maxFee) return false;
      if (d.rating < filters.minRating) return false;
      if (filters.availability === 'Today' && (!d.availableToday || d.availabilityStatus === 'Unavailable')) return false;
      if (filters.availability === 'Tomorrow' && (!d.availableTomorrow || d.availabilityStatus === 'Unavailable')) return false;
      if (filters.availability === 'This week' && d.availabilityStatus === 'Unavailable') return false;
      if (filters.teleconsultOnly && !d.teleconsultEligible) return false;
      if (filters.openNowOnly && !d.isOpenNow) return false;
      if (filters.scheme !== 'All' && !d.acceptedSchemes.some((s) => s.toLowerCase().includes(filters.scheme.toLowerCase()))) return false;
      return true;
    });
  }, [state.doctors, filters]);

  const activeChips: Array<{ key: string; label: string; clear: () => void }> = [];
  if (filters.doctorQuery) activeChips.push({ key: 'q', label: `Search: ${filters.doctorQuery}`, clear: () => setFilters((p) => ({ ...p, doctorQuery: '' })) });
  if (filters.specialty !== 'All') activeChips.push({ key: 'spec', label: filters.specialty, clear: () => setFilters((p) => ({ ...p, specialty: 'All' })) });
  if (filters.hospitalId !== 'All') activeChips.push({ key: 'hosp', label: hospitalsList.find((h) => h.id === filters.hospitalId)?.name || 'Hospital', clear: () => setFilters((p) => ({ ...p, hospitalId: 'All' })) });
  if (filters.area !== 'All') activeChips.push({ key: 'area', label: filters.area, clear: () => setFilters((p) => ({ ...p, area: 'All' })) });
  if (filters.gender !== 'Any') activeChips.push({ key: 'gender', label: filters.gender, clear: () => setFilters((p) => ({ ...p, gender: 'Any' })) });
  if (filters.language !== 'All') activeChips.push({ key: 'lang', label: filters.language, clear: () => setFilters((p) => ({ ...p, language: 'All' })) });
  if (filters.maxFee < 1500) activeChips.push({ key: 'fee', label: `Fee <= ₹${filters.maxFee}`, clear: () => setFilters((p) => ({ ...p, maxFee: 1500 })) });
  if (filters.minRating > 0) activeChips.push({ key: 'rating', label: `${filters.minRating}★+`, clear: () => setFilters((p) => ({ ...p, minRating: 0 })) });
  if (filters.availability !== 'Any') activeChips.push({ key: 'avail', label: filters.availability, clear: () => setFilters((p) => ({ ...p, availability: 'Any' })) });
  if (filters.teleconsultOnly) activeChips.push({ key: 'tele', label: 'Teleconsult', clear: () => setFilters((p) => ({ ...p, teleconsultOnly: false })) });
  if (filters.openNowOnly) activeChips.push({ key: 'open', label: 'Open now', clear: () => setFilters((p) => ({ ...p, openNowOnly: false })) });
  if (filters.scheme !== 'All') activeChips.push({ key: 'scheme', label: filters.scheme, clear: () => setFilters((p) => ({ ...p, scheme: 'All' })) });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-strong tracking-tight">Find Doctors &amp; Book Slots</h1>
          <p className="text-xs text-muted mt-0.5">
            {filteredDoctors.length} of {state.doctors.length} Pune consultants matching live availability · Sample data / Simulated schedule
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => navigate('appointments')}>
          <CalendarCheck className="w-4 h-4 text-care" /> View My Appointments
        </Button>
      </div>

      {/* Comprehensive Real-Time Filter Bar */}
      <Card className="p-4 space-y-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-strong flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-info" /> Provider Search Filters
          </span>
          {activeChips.length > 0 && (
            <button
              type="button"
              onClick={() => setFilters(DEFAULT_PROVIDER_FILTERS)}
              className="text-emergency font-semibold hover:underline cursor-pointer"
            >
              Clear all ({activeChips.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.doctorQuery}
              onChange={(e) => setFilters((p) => ({ ...p, doctorQuery: e.target.value }))}
              placeholder="Doctor name or keyword..."
              className="w-full pl-8 pr-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
            />
          </div>

          <select
            aria-label="Specialty"
            value={filters.specialty}
            onChange={(e) => setFilters((p) => ({ ...p, specialty: e.target.value }))}
            className="px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
          >
            <option value="All">All Specialties</option>
            {specialties.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            aria-label="Hospital or clinic"
            value={filters.hospitalId}
            onChange={(e) => setFilters((p) => ({ ...p, hospitalId: e.target.value }))}
            className="px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
          >
            <option value="All">All Hospitals / Clinics</option>
            {hospitalsList.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>

          <select
            aria-label="Area"
            value={filters.area}
            onChange={(e) => setFilters((p) => ({ ...p, area: e.target.value }))}
            className="px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
          >
            <option value="All">All Pune Areas</option>
            {areasList.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>

          <select
            aria-label="Doctor gender"
            value={filters.gender}
            onChange={(e) => setFilters((p) => ({ ...p, gender: e.target.value as ProviderSearchFilters['gender'] }))}
            className="px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
          >
            <option value="Any">Any Gender</option>
            <option value="Female">Female Doctor</option>
            <option value="Male">Male Doctor</option>
          </select>

          <select
            aria-label="Language"
            value={filters.language}
            onChange={(e) => setFilters((p) => ({ ...p, language: e.target.value }))}
            className="px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
          >
            <option value="All">Any Language</option>
            <option value="Marathi">Marathi</option>
            <option value="Hindi">Hindi</option>
            <option value="English">English</option>
          </select>

          <select
            aria-label="Availability window"
            value={filters.availability}
            onChange={(e) => setFilters((p) => ({ ...p, availability: e.target.value as ProviderSearchFilters['availability'] }))}
            className="px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
          >
            <option value="Any">Any Availability</option>
            <option value="Today">Available Today</option>
            <option value="Tomorrow">Available Tomorrow</option>
            <option value="This week">Available This Week</option>
          </select>

          <select
            aria-label="Accepted scheme"
            value={filters.scheme}
            onChange={(e) => setFilters((p) => ({ ...p, scheme: e.target.value }))}
            className="px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
          >
            <option value="All">All Schemes / Cashless</option>
            <option value="PM-JAY">Ayushman Bharat PM-JAY</option>
            <option value="MJPJAY">MJPJAY</option>
            <option value="CGHS">CGHS</option>
            <option value="ESIS">ESIS</option>
            <option value="Private insurance">Private Insurance Cashless</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-borderSoft">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 font-medium text-strong">
              <span>Max Fee: ₹{filters.maxFee}</span>
              <input
                type="range"
                min={20}
                max={1500}
                step={50}
                value={filters.maxFee}
                onChange={(e) => setFilters((p) => ({ ...p, maxFee: Number(e.target.value) }))}
                className="accent-care"
              />
            </label>
            <label className="inline-flex items-center gap-2 font-medium text-strong">
              <span>Min Rating:</span>
              <select
                value={filters.minRating}
                onChange={(e) => setFilters((p) => ({ ...p, minRating: Number(e.target.value) }))}
                className="px-2 py-1 rounded-lg bg-surfaceSoft border border-borderSoft"
              >
                <option value={0}>Any</option>
                <option value={4.5}>4.5★+</option>
                <option value={4.8}>4.8★+</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-strong">
              <input
                type="checkbox"
                checked={filters.teleconsultOnly}
                onChange={(e) => setFilters((p) => ({ ...p, teleconsultOnly: e.target.checked }))}
                className="accent-info"
              />
              Teleconsultation
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-strong">
              <input
                type="checkbox"
                checked={filters.openNowOnly}
                onChange={(e) => setFilters((p) => ({ ...p, openNowOnly: e.target.checked }))}
                className="accent-care"
              />
              Open Now
            </label>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.clear}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-info-light text-info border border-borderSoft text-[11px] font-semibold cursor-pointer hover:opacity-80"
              >
                <span>{chip.label}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Doctors Grid */}
      {filteredDoctors.length === 0 ? (
        <Card className="p-8 text-center space-y-3">
          <div className="text-base font-bold text-strong">No doctors match your active filters</div>
          <p className="text-xs text-muted">Try clearing one or more filters to view all 44 Pune consultants.</p>
          <Button size="sm" variant="care" onClick={() => setFilters(DEFAULT_PROVIDER_FILTERS)}>
            Clear All Filters
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDoctors.map((doc) => (
            <ProviderDoctorCard
              key={doc.id}
              doc={doc}
              onBook={() => onOpenBooking(doc.hospitalId, doc.id)}
              onHospital={() => navigate('detail', { hospitalId: doc.hospitalId })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ProviderDoctorCard({
  doc,
  onBook,
  onHospital,
}: {
  doc: OpsDoctor;
  onBook: () => void;
  onHospital: () => void;
}) {
  const isUnavail = doc.availabilityStatus === 'Unavailable' || doc.availabilityStatus === 'On Leave';
  const statusTone = isUnavail ? 'warning' : doc.availabilityStatus === 'Busy' ? 'info' : 'care';

  return (
    <Card className={`p-4 flex flex-col justify-between gap-3 ${isUnavail ? 'border-warning/60' : ''}`}>
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-nav text-on-dark font-bold text-sm flex items-center justify-center shrink-0">
              {doc.initials}
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-sm text-strong truncate">{doc.name}</h2>
              <div className="text-xs text-info font-semibold flex items-center gap-1">
                <Stethoscope className="w-3 h-3 shrink-0" />
                <span className="truncate">{doc.specialty}</span>
              </div>
              <button
                type="button"
                onClick={onHospital}
                className="text-[11px] text-muted hover:text-strong hover:underline text-left truncate block cursor-pointer"
              >
                {doc.hospitalName} · {doc.hospitalArea}
              </button>
            </div>
          </div>

          <TagBadge tone={statusTone}>{doc.availabilityStatus}</TagBadge>
        </div>

        <div className="text-xs text-body space-y-1">
          <div className="text-[11px] text-muted">
            {doc.qualifications} · {doc.yearsOfExperience} yrs exp · {doc.gender}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-strong tabular-nums">
              <Star className="w-3.5 h-3.5 text-warning fill-current" /> {doc.rating}
            </span>
            <span className="text-muted">·</span>
            <span className="font-bold text-strong tabular-nums">₹{doc.consultationFee}</span>
            <span className="text-muted">·</span>
            <span className="text-muted">{doc.languages.join(', ')}</span>
          </div>
          {doc.teleconsultEligible && (
            <div className="text-[11px] text-info font-medium flex items-center gap-1">
              <Video className="w-3 h-3" /> Video consult available
            </div>
          )}
          {doc.unavailableRanges.length > 0 && (
            <div className="p-2 rounded-lg bg-warning-light text-warning text-[11px] font-semibold">
              Unavailable {doc.unavailableRanges[0].startDate} ({doc.unavailableRanges[0].windowLabel}) · {doc.unavailableRanges[0].reason}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 pt-2 border-t border-borderSoft">
        <Button size="sm" variant={isUnavail ? 'secondary' : 'care'} className="flex-1" onClick={onBook}>
          {isUnavail ? 'Check Other Dates' : 'Book Slot'}
        </Button>
      </div>
    </Card>
  );
}
