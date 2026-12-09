import { useMemo, useRef, useState } from 'react';
import {
  Accessibility,
  BarChart3,
  Check,
  Columns,
  Filter,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  PlusCircle,
  Search,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { WEIGHT_PRESETS } from '../lib/ranking';
import { PUNE_AREA_PRESETS } from '../lib/geo';
import type { HospitalType, NeedType, RankedHospital } from '../types';
import { Button, Card, MatchScoreRing, Modal, TagBadge } from '../components/ui/Primitives';
import { PuneHospitalMap } from '../components/map/PuneHospitalMap';
import { buildGoogleMapsDirectionsUrl } from '../components/map/mapTokens';
import { estimateQuickAutoMinutes } from '../services/travel';

const NEED_TABS: NeedType[] = [
  'Emergency',
  'Planned OPD',
  'Surgery',
  'Maternity',
  'Diagnostics',
  'Checkup',
];

const SPECIALTY_OPTIONS = [
  'General Medicine',
  'Cardiology',
  'Pediatrics',
  'Orthopedics',
  'Gynecology and Maternity',
  'Neurology',
  'Emergency and Trauma',
  'Ophthalmology',
  'ENT',
  'Oncology',
  'Psychiatry',
];

export function FinderPage({ onOpenBooking }: { onOpenBooking: (hospitalId: string) => void }) {
  const {
    rankedHospitals,
    filters,
    setFilters,
    setNeedType,
    setWeights,
    compareIds,
    toggleCompare,
    refreshRouteMatrixForTop10,
    navigate,
    openTourModal,
    reportMissingHospital,
    userLocation,
    locateUser,
    locationLoading,
  } = useApp();

  const mapSectionRef = useRef<HTMLDivElement | null>(null);
  const [selectedMapId, setSelectedMapId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [showExcluded, setShowExcluded] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [pageLimit, setPageLimit] = useState(20);
  const [filtersMobileOpen, setFiltersMobileOpen] = useState(false);

  const handleShowPathOnMap = (hospitalId: string) => {
    setSelectedMapId(hospitalId);
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // Missing hospital report form
  const [repName, setRepName] = useState('');
  const [repArea, setRepArea] = useState('Hadapsar');
  const [repAddr, setRepAddr] = useState('');
  const [repPhone, setRepPhone] = useState('');
  const [repType, setRepType] = useState<HospitalType>('Private');

  const eligible = useMemo(() => rankedHospitals.filter((r) => !r.excluded), [rankedHospitals]);
  const excluded = useMemo(() => rankedHospitals.filter((r) => r.excluded), [rankedHospitals]);
  const displayed = eligible.slice(0, pageLimit);

  const compareItems = useMemo(
    () => rankedHospitals.filter((r) => compareIds.includes(r.hospital.id)),
    [rankedHospitals, compareIds]
  );

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repName.trim()) return;
    const areaPreset = PUNE_AREA_PRESETS.find((a) => a.name === repArea) ?? PUNE_AREA_PRESETS[0];
    reportMissingHospital({
      name: repName,
      area: repArea,
      address: repAddr || `${repArea}, Pune, Maharashtra`,
      lat: areaPreset.lat + 0.002,
      lng: areaPreset.lng - 0.002,
      phone: repPhone,
      type: repType,
      specialties: ['General Medicine'],
    });
    setRepName('');
    setRepAddr('');
    setRepPhone('');
    setReportOpen(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Top Header & Care Need Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-strong">Find a Hospital in Pune</h1>
          <p className="text-xs text-muted mt-0.5">
            {eligible.length} hospitals near {userLocation.areaName} · Sample wait times & bed counts shown for planning
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="info" onClick={locateUser}>
            <LocateFixed className={`w-3.5 h-3.5 ${locationLoading ? 'animate-spin' : ''}`} />
            <span>{locationLoading ? 'Finding Location...' : 'Find My Location'}</span>
          </Button>
          <Button size="sm" variant="secondary" onClick={() => refreshRouteMatrixForTop10()}>
            <Navigation className="w-3.5 h-3.5 text-info" /> Update Road Times
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setReportOpen(true)}>
            <PlusCircle className="w-3.5 h-3.5 text-care" /> Add Hospital
          </Button>
        </div>
      </div>

      {/* Care Need & Weight Presets */}
      <Card className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {NEED_TABS.map((need) => (
              <button
                key={need}
                type="button"
                onClick={() => setNeedType(need)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  filters.needType === need
                    ? 'bg-nav text-on-dark'
                    : 'bg-surfaceSoft text-strong border border-borderSoft hover:bg-pageAlt'
                }`}
              >
                {need}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted font-medium flex items-center gap-1">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Presets:
            </span>
            {WEIGHT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                title={preset.description}
                onClick={() => setWeights(preset.weights)}
                className="px-2.5 py-1 rounded-lg bg-surfaceSoft hover:bg-care-light hover:text-care border border-borderSoft font-medium cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Main Split Workspace: Filters + Map + List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Filter Rail */}
        <div className="lg:col-span-3 space-y-3">
          <button
            type="button"
            onClick={() => setFiltersMobileOpen((v) => !v)}
            className="lg:hidden w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-surface border border-borderSoft text-sm font-bold text-strong"
          >
            <span className="flex items-center gap-2"><Filter className="w-4 h-4" /> Filters & Sort</span>
            <span>{filtersMobileOpen ? 'Hide' : 'Show'}</span>
          </button>

          <Card className={`p-4 space-y-4 text-xs ${filtersMobileOpen ? 'block' : 'hidden lg:block'}`}>
            <div>
              <label className="font-bold text-strong block mb-1">Search Hospital or Area</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filters.query}
                  onChange={(e) => setFilters((p) => ({ ...p, query: e.target.value }))}
                  placeholder="Sassoon, Ruby Hall, Hadapsar..."
                  className="w-full pl-8 pr-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-strong block mb-1">Sort Results By</label>
              <select
                value={filters.sortBy}
                onChange={(e) => setFilters((p) => ({ ...p, sortBy: e.target.value as typeof filters.sortBy }))}
                className="w-full px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
              >
                <option value="best">Best Overall Match (Recommended)</option>
                <option value="nearest">Nearest / Fastest ETA</option>
                <option value="rating">Highest Rating</option>
                <option value="wait">Shortest OPD Wait</option>
                <option value="cost">Lowest Consultation Cost</option>
                <option value="beds">Most ICU Beds Free</option>
              </select>
            </div>

            <div>
              <label className="font-bold text-strong block mb-1">Specialty</label>
              <select
                value={filters.specialties[0] ?? ''}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    specialties: e.target.value ? [e.target.value] : [],
                  }))
                }
                className="w-full px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
              >
                <option value="">All Specialties</option>
                {SPECIALTY_OPTIONS.map((sp) => (
                  <option key={sp} value={sp}>{sp}</option>
                ))}
              </select>
            </div>

            <div>
              <div className="font-bold text-strong mb-1.5">Hospital Type</div>
              <div className="space-y-1">
                {(['Government', 'Private', 'Trust/Charitable'] as HospitalType[]).map((type) => {
                  const active = filters.hospitalTypes.includes(type);
                  return (
                    <label key={type} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() =>
                          setFilters((p) => ({
                            ...p,
                            hospitalTypes: active
                              ? p.hospitalTypes.filter((x) => x !== type)
                              : [...p.hospitalTypes, type],
                          }))
                        }
                        className="accent-care"
                      />
                      <span className="text-body">{type}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex justify-between font-bold text-strong mb-1">
                <span>Max Radius</span>
                <span>{filters.maxDistanceKm} km</span>
              </div>
              <input
                type="range"
                min={2}
                max={25}
                value={filters.maxDistanceKm}
                onChange={(e) => setFilters((p) => ({ ...p, maxDistanceKm: Number(e.target.value) }))}
                className="w-full accent-info"
              />
            </div>

            <div>
              <div className="flex justify-between font-bold text-strong mb-1">
                <span>Max OPD Budget</span>
                <span>₹{filters.maxBudget}</span>
              </div>
              <input
                type="range"
                min={100}
                max={3000}
                step={100}
                value={filters.maxBudget}
                onChange={(e) => setFilters((p) => ({ ...p, maxBudget: Number(e.target.value) }))}
                className="w-full accent-care"
              />
            </div>

            <div>
              <label className="font-bold text-strong block mb-1">Govt / Insurance Scheme</label>
              <select
                value={filters.scheme}
                onChange={(e) => setFilters((p) => ({ ...p, scheme: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
              >
                <option value="Any">Any / Self-Pay</option>
                <option value="PM-JAY">Ayushman Bharat PM-JAY</option>
                <option value="MJPJAY">MJPJAY (Maharashtra)</option>
                <option value="CGHS">CGHS</option>
                <option value="ESIS">ESIS</option>
              </select>
            </div>

            <div className="space-y-1.5 pt-1 border-t border-borderSoft">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.icuNeeded}
                  onChange={(e) => setFilters((p) => ({ ...p, icuNeeded: e.target.checked }))}
                  className="accent-emergency"
                />
                <span className="font-medium text-strong">ICU Bed Available (Sim.)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.openNowOnly}
                  onChange={(e) => setFilters((p) => ({ ...p, openNowOnly: e.target.checked }))}
                  className="accent-care"
                />
                <span className="font-medium text-strong">Open Now / 24x7 Only</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.wheelchairRequired}
                  onChange={(e) => setFilters((p) => ({ ...p, wheelchairRequired: e.target.checked }))}
                  className="accent-info"
                />
                <span className="font-medium text-strong">Wheelchair Entrance</span>
              </label>
            </div>

            <Button
              size="sm"
              variant="secondary"
              className="w-full"
              onClick={() =>
                setFilters({
                  query: '',
                  specialties: [],
                  needType: 'Planned OPD',
                  hospitalTypes: [],
                  maxBudget: 2500,
                  maxDistanceKm: 15,
                  minRating: 0,
                  openNowOnly: false,
                  icuNeeded: false,
                  scheme: 'Any',
                  wheelchairRequired: false,
                  language: 'Any',
                  sortBy: 'best',
                })
              }
            >
              Reset All Filters
            </Button>
          </Card>
        </div>

        {/* Map + Ranked Cards */}
        <div className="lg:col-span-9 space-y-5">
          <div ref={mapSectionRef}>
            <PuneHospitalMap
              hospitals={eligible}
              selectedId={selectedMapId}
              hoveredId={hoveredId}
              onSelectHospital={(id) => setSelectedMapId(id || null)}
              onHoverHospital={setHoveredId}
              onBookHospital={onOpenBooking}
            />
          </div>

          {/* Ranked Results List */}
          <div className="space-y-3">
            {displayed.length === 0 ? (
              <Card className="p-8 text-center space-y-3">
                <div className="text-base font-bold text-strong">No hospitals match your current strict filters.</div>
                <p className="text-xs text-muted">
                  Try widening your distance radius to 15–25 km or clearing specialty/budget filters.
                </p>
                <Button
                  size="sm"
                  variant="care"
                  onClick={() => setFilters((p) => ({ ...p, maxDistanceKm: 20, icuNeeded: false, scheme: 'Any', hospitalTypes: [] }))}
                >
                  Widen Search Radius to 20 km
                </Button>
              </Card>
            ) : (
              displayed.map((item) => (
                <HospitalResultCard
                  key={item.hospital.id}
                  item={item}
                  autoMinutes={estimateQuickAutoMinutes(userLocation, item.hospital)}
                  isSelected={selectedMapId === item.hospital.id}
                  isCompared={compareIds.includes(item.hospital.id)}
                  onMouseEnter={() => setHoveredId(item.hospital.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocusMap={() => handleShowPathOnMap(item.hospital.id)}
                  onToggleCompare={() => toggleCompare(item.hospital.id)}
                  onBook={() => onOpenBooking(item.hospital.id)}
                  onDetails={() => navigate('detail', { hospitalId: item.hospital.id })}
                  onTour={() => openTourModal(item.hospital.id)}
                  onExplain={() => navigate('detail', { hospitalId: item.hospital.id })}
                />
              ))
            )}

            {eligible.length > pageLimit && (
              <div className="flex justify-center pt-2">
                <Button variant="secondary" onClick={() => setPageLimit((n) => n + 25)}>
                  Load More ({eligible.length - pageLimit} remaining)
                </Button>
              </div>
            )}

            {/* Excluded Hospitals & Transparency Reasons */}
            {excluded.length > 0 && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowExcluded((v) => !v)}
                  className="text-xs font-semibold text-muted hover:text-strong underline cursor-pointer"
                >
                  {showExcluded
                    ? 'Hide filtered-out hospitals'
                    : `Show ${excluded.length} hospitals excluded by your active filters`}
                </button>
                {showExcluded && (
                  <div className="mt-3 space-y-2">
                    {excluded.slice(0, 12).map((ex) => (
                      <div
                        key={ex.hospital.id}
                        className="p-3 rounded-xl bg-surfaceSoft border border-borderSoft flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-strong">{ex.hospital.name}</span>
                          <span className="text-muted"> ({ex.hospital.area})</span>
                        </div>
                        <span className="text-warning font-medium">
                          Excluded: {ex.exclusionReasons.join(' · ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Compare Tray */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-40 bg-nav text-on-dark px-4 py-2.5 rounded-2xl shadow-2xl border border-nav-border flex items-center gap-3 text-xs">
          <Columns className="w-4 h-4 text-care-bright" />
          <span className="font-semibold">{compareIds.length} Hospital(s) selected to compare</span>
          <Button size="sm" variant="care" onClick={() => setCompareOpen(true)}>
            Compare Side-by-Side
          </Button>
        </div>
      )}

      {/* Compare Modal */}
      {compareOpen && (
        <Modal
          open={compareOpen}
          onClose={() => setCompareOpen(false)}
          title="Side-by-Side Hospital Comparison"
          maxWidth="max-w-4xl"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-borderSoft">
                  <th className="p-2.5 text-muted">Metric</th>
                  {compareItems.map((c) => (
                    <th key={c.hospital.id} className="p-2.5 font-bold text-strong">
                      {c.hospital.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-borderSoft">
                <tr>
                  <td className="p-2.5 font-medium text-muted">Match Score</td>
                  {compareItems.map((c) => (
                    <td key={c.hospital.id} className="p-2.5 font-bold text-care">{c.score}/100</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 font-medium text-muted">Distance & ETA</td>
                  {compareItems.map((c) => (
                    <td key={c.hospital.id} className="p-2.5">{c.hospital.distanceKm} km (~{c.hospital.etaMinutes}m)</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 font-medium text-muted">Type & Schemes</td>
                  {compareItems.map((c) => (
                    <td key={c.hospital.id} className="p-2.5">
                      {c.hospital.type} · {c.hospital.acceptedSchemes.slice(0, 2).join(', ')}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 font-medium text-muted">ICU & Ward Beds (Sim.)</td>
                  {compareItems.map((c) => (
                    <td key={c.hospital.id} className="p-2.5">
                      {c.hospital.beds.icuAvailable} ICU / {c.hospital.beds.generalAvailable} General
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 font-medium text-muted">OPD Fee & Wait (Sim.)</td>
                  {compareItems.map((c) => (
                    <td key={c.hospital.id} className="p-2.5">
                      ₹{c.hospital.consultationFeeRange[0]}–₹{c.hospital.consultationFeeRange[1]} · ~{c.hospital.averageOpdWaitMinutes}m
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2.5 font-medium text-muted">Crowd Comfort</td>
                  {compareItems.map((c) => (
                    <td key={c.hospital.id} className="p-2.5">{c.crowdLevel} ({c.availableSeatsCount} seats free)</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </Modal>
      )}

      {/* Report Missing Hospital Modal */}
      {reportOpen && (
        <Modal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title="Add or Report a Missing Pune Hospital"
          subtitle="Saved locally and clearly marked as User-Reported"
        >
          <form onSubmit={handleReportSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-strong mb-1">Hospital Name *</label>
              <input
                type="text"
                required
                value={repName}
                onChange={(e) => setRepName(e.target.value)}
                placeholder="e.g. Sahyadri Clinic Wanowrie"
                className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-strong mb-1">Pune Area</label>
                <select
                  value={repArea}
                  onChange={(e) => setRepArea(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
                >
                  {PUNE_AREA_PRESETS.map((a) => (
                    <option key={a.name} value={a.name}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-strong mb-1">Type</label>
                <select
                  value={repType}
                  onChange={(e) => setRepType(e.target.value as HospitalType)}
                  className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
                >
                  <option value="Private">Private</option>
                  <option value="Government">Government</option>
                  <option value="Trust/Charitable">Trust/Charitable</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-strong mb-1">Address</label>
              <input
                type="text"
                value={repAddr}
                onChange={(e) => setRepAddr(e.target.value)}
                placeholder="Street / Landmark, Pune"
                className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
              />
            </div>
            <div>
              <label className="block font-semibold text-strong mb-1">Phone (optional)</label>
              <input
                type="text"
                value={repPhone}
                onChange={(e) => setRepPhone(e.target.value)}
                placeholder="020-xxxxxxxx"
                className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setReportOpen(false)}>Cancel</Button>
              <Button type="submit" variant="care">Save Hospital Locally</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function HospitalResultCard({
  item,
  autoMinutes,
  isSelected,
  isCompared,
  onMouseEnter,
  onMouseLeave,
  onFocusMap,
  onToggleCompare,
  onBook,
  onDetails,
  onTour,
}: {
  item: RankedHospital;
  autoMinutes: number;
  isSelected: boolean;
  isCompared: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onFocusMap: () => void;
  onToggleCompare: () => void;
  onBook: () => void;
  onDetails: () => void;
  onTour: () => void;
  onExplain: () => void;
}) {
  const { hospital } = item;
  const isTop1 = item.rank === 1;

  return (
    <Card
      highlighted={isTop1 || isSelected}
      className="p-5 space-y-4"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1 flex-1 min-w-0">
          <div className="text-xs text-muted flex flex-wrap items-center gap-1.5">
            {isTop1 && <span className="font-bold text-care">Best Match</span>}
            {isTop1 && <span aria-hidden="true">·</span>}
            <span className="font-medium text-strong">{hospital.type}</span>
            {hospital.emergencyStatus === 'Confirmed 24x7' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-emergency">Open 24 Hours</span>
              </>
            )}
            {hospital.provenance.source === 'user-reported' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-warning font-medium">User Added</span>
              </>
            )}
          </div>

          <h2 className="text-base sm:text-lg font-bold text-strong leading-snug">
            <button type="button" onClick={onDetails} className="text-left hover:underline cursor-pointer">
              #{item.rank}. {hospital.name}
            </button>
          </h2>

          <div className="text-xs text-muted flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-info" /> {hospital.area}
            </span>
            {hospital.rating && (
              <span className="inline-flex items-center gap-1 text-strong font-semibold">
                <Star className="w-3.5 h-3.5 text-warning fill-current" /> {hospital.rating} ({hospital.reviewCount})
              </span>
            )}
            {hospital.accessibility.wheelchairEntrance && (
              <span className="inline-flex items-center gap-1 text-info font-medium">
                <Accessibility className="w-3.5 h-3.5" /> Wheelchair access
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <MatchScoreRing score={item.score} size={52} />
        </div>
      </div>

      {/* Clean Hairline Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs py-2.5 border-y border-borderSoft">
        <div>
          <div className="text-[11px] text-muted">Distance & Time</div>
          <div className="font-bold text-strong tabular-nums mt-0.5">
            {hospital.distanceKm} km · ~{autoMinutes} min by auto
          </div>
        </div>
        <div>
          <div className="text-[11px] text-muted">Free Beds (Est.)</div>
          <div className="font-bold text-care tabular-nums mt-0.5">
            {hospital.beds.icuAvailable} ICU · {hospital.beds.generalAvailable} Ward
          </div>
        </div>
        <div>
          <div className="text-[11px] text-muted">Fee & Wait (Est.)</div>
          <div className="font-bold text-strong tabular-nums mt-0.5">
            ₹{hospital.consultationFeeRange[0]}–{hospital.consultationFeeRange[1]} · {hospital.averageOpdWaitMinutes}m
          </div>
        </div>
        <div>
          <div className="text-[11px] text-muted">Waiting Hall</div>
          <div className="font-bold text-strong mt-0.5">
            {item.crowdLevel} ({item.availableSeatsCount} seats)
          </div>
        </div>
      </div>

      {/* Why This Fits */}
      <div className="text-xs text-body flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-semibold text-strong">Why it fits:</span>
        {item.reasons.map((r) => (
          <span key={r} className="inline-flex items-center gap-1">
            <Check className="w-3.5 h-3.5 text-care" /> {r}
          </span>
        ))}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-borderSoft">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="care" onClick={onBook}>
            Book Visit
          </Button>
          <Button size="sm" variant="secondary" onClick={onTour}>
            Seats & Beds
          </Button>
          <Button size="sm" variant="secondary" onClick={onDetails}>
            <BarChart3 className="w-3.5 h-3.5" /> Details
          </Button>
          <Button size="sm" variant={isSelected ? 'info' : 'secondary'} onClick={onFocusMap}>
            <Navigation className="w-3.5 h-3.5" /> {isSelected ? 'Path Shown' : 'Show Path'}
          </Button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {hospital.phone && (
            <a
              href={`tel:${hospital.phone}`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-borderSoft text-strong hover:bg-pageAlt"
            >
              <Phone className="w-3.5 h-3.5 text-care" /> Call
            </a>
          )}
          <a
            href={
              hospital.googleMapsUri ||
              buildGoogleMapsDirectionsUrl(hospital.lat, hospital.lng, hospital.name)
            }
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-borderSoft text-info font-semibold hover:bg-pageAlt"
          >
            <Navigation className="w-3.5 h-3.5" /> Directions
          </a>
          <label className="inline-flex items-center gap-1 cursor-pointer px-2 py-1.5 rounded-lg hover:bg-pageAlt">
            <input type="checkbox" checked={isCompared} onChange={onToggleCompare} className="accent-info" />
            <span>Compare</span>
          </label>
        </div>
      </div>
    </Card>
  );
}
