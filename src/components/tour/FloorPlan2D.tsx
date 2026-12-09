import { useMemo, useState } from 'react';
import {
  Accessibility,
  ArrowRight,
  BedDouble,
  Check,
  Clock,
  Lock,
  Mic,
  Navigation,
  Sparkles,
  Users,
  VolumeX,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';
import type {
  FacilityFloor,
  FacilityLayout,
  FacilityResource,
  FacilityZone,
  PriorityCategory,
  ResourceStatus,
} from '../../types';
import {
  computeBedMetrics,
  computeCrowdMetrics,
  findBestBeds,
  findBestSeats,
  getBedCategoryLabel,
  isBedResource,
  parseVoiceSeatCommand,
  type BedTypePreference,
} from '../../lib/layout/reservation';
import { Button, TagBadge } from '../ui/Primitives';

interface FloorPlan2DProps {
  layout: FacilityLayout;
  selectedSeatIds: string[];
  onToggleSelectResource: (resource: FacilityResource) => void;
  onAutoAssignSeats: (seats: FacilityResource[], priority: PriorityCategory, partySize: number) => void;
  onAutoAssignBed?: (res: { bed: FacilityResource; floorLevel: number; floorName: string; zoneName: string }) => void;
  socialDistancing: boolean;
  onToggleSocialDistancing: (val: boolean) => void;
  accessibleRouteOnly: boolean;
  onToggleAccessibleRoute: (val: boolean) => void;
  activeFloorLevel: number;
  onChangeFloorLevel: (level: number) => void;
  selectionMode?: 'seat-only' | 'bed-only' | 'explore';
}

function getResourceFill(status: ResourceStatus, isPriority: boolean): string {
  switch (status) {
    case 'selected':
      return 'var(--care-bright)';
    case 'available':
      return isPriority ? 'var(--info)' : 'var(--care)';
    case 'reserved':
      return 'var(--warning)';
    case 'occupied':
      return 'var(--slate-muted)';
    case 'cleaning':
      return 'var(--info-light)';
    case 'maintenance':
    default:
      return 'url(#hatchPattern)';
  }
}

function getStatusText(status: ResourceStatus): string {
  switch (status) {
    case 'available':
      return 'Available';
    case 'selected':
      return 'Selected by you';
    case 'occupied':
      return 'Occupied';
    case 'reserved':
      return 'Reserved';
    case 'cleaning':
      return 'Cleaning';
    case 'maintenance':
      return 'Blocked / Spacing';
  }
}

export function FloorPlan2D({
  layout,
  selectedSeatIds,
  onToggleSelectResource,
  onAutoAssignSeats,
  onAutoAssignBed,
  socialDistancing,
  onToggleSocialDistancing,
  accessibleRouteOnly,
  onToggleAccessibleRoute,
  activeFloorLevel,
  onChangeFloorLevel,
  selectionMode = 'explore',
}: FloorPlan2DProps) {
  const [zoom, setZoom] = useState(1);
  const [hoveredResource, setHoveredResource] = useState<FacilityResource | null>(null);
  const [hoveredZone, setHoveredZone] = useState<FacilityZone | null>(null);
  const [wayfindZoneId, setWayfindZoneId] = useState<string>('z-consult');

  // Smart auto-assign controls (Seats)
  const [priority, setPriority] = useState<PriorityCategory>('general');
  const [partySize, setPartySize] = useState<number>(1);
  const [nearWashroom, setNearWashroom] = useState(false);
  const [awayFromNoise, setAwayFromNoise] = useState(false);
  const [needWheelchair, setNeedWheelchair] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);

  // Smart bed finder controls
  const [bedTypePref, setBedTypePref] = useState<BedTypePreference>('BedGeneral');
  const [finderFocus, setFinderFocus] = useState<'seats' | 'beds'>(
    selectionMode === 'bed-only' ? 'beds' : 'seats'
  );

  const floor: FacilityFloor =
    layout.floors.find((f) => f.level === activeFloorLevel) ?? layout.floors[0];

  const crowd = useMemo(() => computeCrowdMetrics(layout), [layout]);
  const bedStats = useMemo(() => computeBedMetrics(layout), [layout]);

  const wayfindTarget = floor.zones.find((z) => z.id === wayfindZoneId) ?? floor.zones[0];

  const wayfindPath = useMemo(() => {
    if (!wayfindTarget) return '';
    const start = accessibleRouteOnly
      ? floor.level === 0
        ? floor.rampPoint
        : floor.liftPoint
      : floor.entrancePoint;
    const midX = start.x;
    const midY = wayfindTarget.doorPoint.y;
    return `M ${start.x} ${start.y} L ${midX} ${midY} L ${wayfindTarget.doorPoint.x} ${wayfindTarget.doorPoint.y}`;
  }, [floor, wayfindTarget, accessibleRouteOnly]);

  const handleAutoAssign = () => {
    const seats = findBestSeats(layout, {
      priorityCategory: priority,
      partySize,
      nearWashroom,
      awayFromNoise,
      needWheelchair: needWheelchair || priority === 'disabled',
    });
    if (seats.length > 0) {
      onAutoAssignSeats(seats, priority, partySize);
    }
  };

  const handleAutoAssignBedClick = () => {
    const best = findBestBeds(layout, {
      bedType: bedTypePref,
      nearWashroom,
      needAccessible: accessibleRouteOnly,
    });
    if (best) {
      onChangeFloorLevel(best.floorLevel);
      if (onAutoAssignBed) {
        onAutoAssignBed(best);
      } else {
        onToggleSelectResource(best.bed);
      }
    }
  };

  const handleVoiceSeatCommand = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      onAutoAssignSeats(
        findBestSeats(layout, { priorityCategory: 'senior citizen', nearWashroom: true, partySize: 1 }),
        'senior citizen',
        1
      );
      return;
    }

    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setVoiceListening(true);
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript || '';
      const parsed = parseVoiceSeatCommand(text);
      if (parsed.priorityCategory) setPriority(parsed.priorityCategory);
      if (parsed.partySize) setPartySize(parsed.partySize);
      if (parsed.nearWashroom) setNearWashroom(true);
      if (parsed.needWheelchair) setNeedWheelchair(true);
      if (parsed.awayFromNoise) setAwayFromNoise(true);
      const seats = findBestSeats(layout, parsed);
      if (seats.length > 0) {
        onAutoAssignSeats(seats, parsed.priorityCategory ?? priority, parsed.partySize ?? partySize);
      }
    };
    rec.onerror = () => setVoiceListening(false);
    rec.onend = () => setVoiceListening(false);
    rec.start();
  };

  const showBedControls = selectionMode === 'bed-only' || (selectionMode === 'explore' && finderFocus === 'beds');

  return (
    <div className="space-y-4">
      {/* Top Crowd + Floor + Bed Summary Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Floor Tabs */}
        <div className="lg:col-span-6 flex flex-wrap items-center gap-2">
          {layout.floors.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onChangeFloorLevel(f.level)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                floor.level === f.level
                  ? 'bg-nav text-on-dark border-nav-border'
                  : 'bg-surfaceSoft text-strong border-borderSoft hover:bg-pageAlt'
              }`}
            >
              {f.name}
            </button>
          ))}
        </div>

        {/* Live Seat & Bed Free Counters */}
        <div className="lg:col-span-6 flex flex-wrap items-center lg:justify-end gap-2 text-xs">
          <TagBadge
            tone={crowd.crowdLevel === 'High' ? 'emergency' : crowd.crowdLevel === 'Medium' ? 'warning' : 'care'}
          >
            Crowd: {crowd.crowdLevel} ({crowd.occupancyPct}%)
          </TagBadge>
          <TagBadge tone="info">
            {crowd.availableSeats}/{crowd.totalSeats} seats free
          </TagBadge>
          <TagBadge tone="care">
            {bedStats.availableBeds}/{bedStats.totalBeds} beds free ({bedStats.icuAvailable} ICU)
          </TagBadge>
        </div>
      </div>

      {/* Smart Seat & Bed Finder Controls Bar */}
      <div className="p-3.5 rounded-2xl bg-surfaceSoft border border-borderSoft space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-xs font-bold text-strong flex items-center gap-1.5">
              {showBedControls ? (
                <>
                  <BedDouble className="w-4 h-4 text-info" /> Find & Reserve a Hospital Bed
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-care" /> Smart Waiting Seat Finder
                </>
              )}
            </div>

            {selectionMode === 'explore' && (
              <div className="inline-flex items-center bg-surface border border-borderSoft rounded-lg p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setFinderFocus('seats');
                    onChangeFloorLevel(0);
                  }}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${
                    finderFocus === 'seats' ? 'bg-care text-on-dark' : 'text-body hover:bg-pageAlt'
                  }`}
                >
                  Waiting Seats
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFinderFocus('beds');
                    if (activeFloorLevel === 0) onChangeFloorLevel(1);
                  }}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${
                    finderFocus === 'beds' ? 'bg-info text-on-dark' : 'text-body hover:bg-pageAlt'
                  }`}
                >
                  Hospital Beds
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!showBedControls && (
              <label className="inline-flex items-center gap-1.5 text-xs text-body cursor-pointer">
                <input
                  type="checkbox"
                  checked={socialDistancing}
                  onChange={(e) => onToggleSocialDistancing(e.target.checked)}
                  className="accent-care"
                />
                <span>Extra Spacing</span>
              </label>
            )}
            <label className="inline-flex items-center gap-1.5 text-xs text-body cursor-pointer">
              <input
                type="checkbox"
                checked={accessibleRouteOnly}
                onChange={(e) => onToggleAccessibleRoute(e.target.checked)}
                className="accent-info"
              />
              <span>Lift / Ramp Path</span>
            </label>
          </div>
        </div>

        {showBedControls ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={bedTypePref}
              onChange={(e) => {
                const next = e.target.value as BedTypePreference;
                setBedTypePref(next);
                if (next === 'BedICU' || next === 'BedPediatric') onChangeFloorLevel(2);
                else if (next === 'BedGeneral' || next === 'BedMaternity') onChangeFloorLevel(1);
                else if (next === 'StretcherBay') onChangeFloorLevel(0);
              }}
              aria-label="Choose bed ward type"
              className="px-2.5 py-1.5 rounded-lg bg-surface border border-borderSoft text-strong font-medium"
            >
              <option value="Any">Any Available Bed ({bedStats.availableBeds} free)</option>
              <option value="BedGeneral">General / Oxygen Ward Bed ({bedStats.wardAvailable} free)</option>
              <option value="BedMaternity">Maternity & Child Bed ({bedStats.maternityAvailable} free)</option>
              <option value="BedICU">ICU Critical Care Bed ({bedStats.icuAvailable} free)</option>
              <option value="BedPediatric">NICU / PICU Bed</option>
              <option value="StretcherBay">Emergency Stretcher ({bedStats.erAvailable} free)</option>
            </select>

            <button
              type="button"
              onClick={() => setNearWashroom((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                nearWashroom ? 'bg-info-light text-info border-info font-semibold' : 'bg-surface text-body border-borderSoft'
              }`}
            >
              Near Washroom
            </button>

            <Button size="sm" variant="info" onClick={handleAutoAssignBedClick}>
              <BedDouble className="w-3.5 h-3.5" /> Assign Best Bed
            </Button>

            <span className="text-muted">
              Or tap any green hospital bed with a pillow below to select it.
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityCategory)}
              aria-label="Patient priority category"
              className="px-2.5 py-1.5 rounded-lg bg-surface border border-borderSoft text-strong"
            >
              <option value="general">General Patient</option>
              <option value="senior citizen">Senior Citizen (60+)</option>
              <option value="pregnant">Pregnant / Maternity</option>
              <option value="disabled">Wheelchair / Disabled</option>
              <option value="child with parent">Child with Parent</option>
            </select>

            <div className="flex items-center gap-1 bg-surface border border-borderSoft rounded-lg px-2 py-1">
              <Users className="w-3.5 h-3.5 text-muted" />
              <span className="text-muted">People:</span>
              {[1, 2, 3, 4].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPartySize(sz)}
                  className={`px-1.5 py-0.5 rounded font-semibold cursor-pointer ${
                    partySize === sz ? 'bg-info text-on-dark' : 'text-body hover:bg-pageAlt'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setNearWashroom((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                nearWashroom ? 'bg-info-light text-info border-info font-semibold' : 'bg-surface text-body border-borderSoft'
              }`}
            >
              Near Washroom
            </button>
            <button
              type="button"
              onClick={() => setAwayFromNoise((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                awayFromNoise ? 'bg-info-light text-info border-info font-semibold' : 'bg-surface text-body border-borderSoft'
              }`}
            >
              <VolumeX className="w-3.5 h-3.5" /> Quiet Area
            </button>
            <button
              type="button"
              onClick={() => setNeedWheelchair((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                needWheelchair ? 'bg-info-light text-info border-info font-semibold' : 'bg-surface text-body border-borderSoft'
              }`}
            >
              <Accessibility className="w-3.5 h-3.5" /> Wheelchair Spot
            </button>

            <Button size="sm" variant="care" onClick={handleAutoAssign}>
              Assign Best Seat
            </Button>
            <Button size="sm" variant="secondary" onClick={handleVoiceSeatCommand}>
              <Mic className={`w-3.5 h-3.5 ${voiceListening ? 'text-emergency' : 'text-info'}`} />
              <span>{voiceListening ? 'Listening...' : 'Voice Pick'}</span>
            </Button>
          </div>
        )}
      </div>

      {/* Interactive SVG Floor Plan + Wayfinding Bar */}
      <div className="bg-surface rounded-2xl border border-borderSoft overflow-hidden">
        <div className="px-3.5 py-2.5 bg-surfaceSoft border-b border-borderSoft flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <Navigation className="w-4 h-4 text-info" />
            <span className="font-semibold text-strong">Indoor Path:</span>
            <select
              value={wayfindZoneId}
              onChange={(e) => setWayfindZoneId(e.target.value)}
              aria-label="Guide me to hospital zone"
              className="px-2.5 py-1 rounded-lg bg-surface border border-borderSoft text-strong font-medium"
            >
              {floor.zones.map((z) => (
                <option key={z.id} value={z.id}>
                  Entrance / Lift → {z.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out floor plan"
              className="p-1.5 rounded-lg bg-surface border border-borderSoft hover:bg-pageAlt cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-mono text-[11px] text-strong">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in floor plan"
              className="p-1.5 rounded-lg bg-surface border border-borderSoft hover:bg-pageAlt cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Reset zoom"
              className="p-1.5 rounded-lg bg-surface border border-borderSoft hover:bg-pageAlt cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-auto bg-page p-3">
          <svg
            viewBox={`0 0 ${floor.width} ${floor.height}`}
            style={{ width: `${zoom * 100}%`, minWidth: '640px' }}
            className="mx-auto block rounded-xl border border-borderSoft bg-surface shadow-inner"
            role="img"
            aria-label={`${layout.hospitalName} ${floor.name} interactive floor plan`}
          >
            <defs>
              <pattern id="hatchPattern" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                <line x1="0" y1="0" x2="0" y2="8" stroke="var(--slate-muted)" strokeWidth="2.5" />
              </pattern>
            </defs>

            {/* Zones */}
            {floor.zones.map((zone) => {
              const isEr = zone.type === 'Emergency/Triage' || zone.type === 'ICU';
              return (
                <g
                  key={zone.id}
                  onMouseEnter={() => setHoveredZone(zone)}
                  onMouseLeave={() => setHoveredZone(null)}
                >
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.width}
                    height={zone.height}
                    rx={12}
                    fill={isEr ? 'var(--emergency-light)' : 'var(--bg-surface-soft)'}
                    stroke={isEr ? 'var(--emergency-border)' : 'var(--border-soft)'}
                    strokeWidth={1.5}
                  />
                  <text
                    x={zone.x + 12}
                    y={zone.y + 20}
                    fill="var(--text-strong)"
                    fontSize={11}
                    fontWeight={700}
                  >
                    {zone.name}
                  </text>

                  {/* Distinct Seats vs Hospital Beds vs Reception Counters */}
                  {zone.resources.map((res) => {
                    const isSelected = selectedSeatIds.includes(res.id) || res.status === 'selected';
                    const isBed = isBedResource(res);
                    const isCounter = res.type === 'CounterWindow';
                    const isRecliner = res.type === 'ChairRecliner';
                    const isWheelchair = res.type === 'WheelchairSpot';

                    const isSelectable = res.status === 'available' || isSelected;
                    const disabledByMode =
                      (selectionMode === 'seat-only' &&
                        (isBed || isCounter || zone.type !== 'OPD Waiting Hall')) ||
                      (selectionMode === 'bed-only' && !isBed);

                    const fill = getResourceFill(
                      isSelected ? 'selected' : res.status,
                      res.type === 'PrioritySeat' || isWheelchair
                    );

                    const w = isBed ? 42 : isCounter ? 44 : isRecliner ? 24 : 22;
                    const h = isBed ? 26 : isCounter ? 18 : isRecliner ? 26 : 22;

                    const statusSymbol = isSelected
                      ? '✓'
                      : res.status === 'reserved'
                      ? 'L'
                      : res.status === 'occupied'
                      ? '•'
                      : res.status === 'maintenance'
                      ? '×'
                      : '';

                    return (
                      <g
                        key={res.id}
                        transform={`translate(${res.x - w / 2}, ${res.y - h / 2})`}
                        role="button"
                        tabIndex={isSelectable && !disabledByMode ? 0 : -1}
                        aria-label={`${res.label}, ${isBed ? getBedCategoryLabel(res.type) : res.type}, ${getStatusText(res.status)}${
                          res.priorityCategory !== 'general' ? `, priority for ${res.priorityCategory}` : ''
                        }`}
                        style={{
                          cursor: isSelectable && !disabledByMode ? 'pointer' : 'not-allowed',
                          opacity: disabledByMode ? 0.45 : 1,
                        }}
                        onMouseEnter={() => setHoveredResource(res)}
                        onMouseLeave={() => setHoveredResource(null)}
                        onClick={() => {
                          if (!disabledByMode && isSelectable) {
                            onToggleSelectResource(res);
                          }
                        }}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && !disabledByMode && isSelectable) {
                            e.preventDefault();
                            onToggleSelectResource(res);
                          }
                        }}
                      >
                        {isBed ? (
                          <>
                            {/* Stretcher corner wheels for ER bays */}
                            {res.type === 'StretcherBay' && (
                              <>
                                <circle cx={3} cy={2} r={2} fill="var(--nav-bg)" />
                                <circle cx={39} cy={2} r={2} fill="var(--nav-bg)" />
                                <circle cx={3} cy={24} r={2} fill="var(--nav-bg)" />
                                <circle cx={39} cy={24} r={2} fill="var(--nav-bg)" />
                              </>
                            )}
                            {/* Side safety rails */}
                            <rect x={8} y={0.5} width={25} height={2} rx={1} fill="var(--nav-bg)" opacity={0.7} />
                            <rect x={8} y={23.5} width={25} height={2} rx={1} fill="var(--nav-bg)" opacity={0.7} />
                            {/* Headboard (left) & Footboard (right) */}
                            <rect x={0} y={1.5} width={4.5} height={23} rx={2} fill="var(--nav-bg)" />
                            <rect x={38} y={2.5} width={3} height={21} rx={1.5} fill="var(--nav-bg)" />
                            {/* Bed Mattress / Blanket */}
                            <rect
                              x={4.5}
                              y={2.5}
                              width={33.5}
                              height={21}
                              rx={3}
                              fill={fill}
                              stroke={isSelected ? 'var(--text-strong)' : 'var(--bg-surface)'}
                              strokeWidth={isSelected ? 2.2 : 1.2}
                            />
                            {/* White Head Pillow */}
                            <rect
                              x={6.5}
                              y={5.5}
                              width={8}
                              height={15}
                              rx={2.5}
                              fill="var(--bg-surface)"
                              stroke="var(--border-soft)"
                              strokeWidth={1}
                            />
                            {/* Blanket Fold Line */}
                            <line
                              x1={16.5}
                              y1={3.5}
                              x2={16.5}
                              y2={22.5}
                              stroke="var(--bg-surface)"
                              strokeWidth={1.6}
                              strokeOpacity={0.8}
                            />
                            {/* ICU / Pediatric / ER corner medical dot */}
                            {(res.type === 'BedICU' || res.type === 'BedPediatric') && (
                              <circle cx={34} cy={6} r={3} fill="var(--emergency)" stroke="var(--bg-surface)" strokeWidth={1} />
                            )}
                            <text
                              x={27}
                              y={16}
                              textAnchor="middle"
                              fontSize={9}
                              fontWeight={800}
                              fill={res.status === 'cleaning' ? 'var(--text-strong)' : 'var(--text-on-dark)'}
                            >
                              {statusSymbol || (res.type === 'BedICU' ? 'ICU' : res.type === 'StretcherBay' ? 'ER' : '')}
                            </text>
                          </>
                        ) : isCounter ? (
                          <>
                            <rect
                              width={w}
                              height={h}
                              rx={4}
                              fill={fill}
                              stroke="var(--bg-surface)"
                              strokeWidth={1.5}
                            />
                            <text
                              x={w / 2}
                              y={h / 2 + 3.5}
                              textAnchor="middle"
                              fontSize={9}
                              fontWeight={700}
                              fill="var(--text-on-dark)"
                            >
                              DESK
                            </text>
                          </>
                        ) : isRecliner ? (
                          <>
                            {/* Recliner Headrest + Lounge Cushion + Footrest + Armrests */}
                            <rect x={0} y={5} width={3} height={14} rx={1.5} fill="var(--nav-bg)" />
                            <rect x={21} y={5} width={3} height={14} rx={1.5} fill="var(--nav-bg)" />
                            <rect
                              x={3}
                              y={1}
                              width={18}
                              height={24}
                              rx={5}
                              fill={fill}
                              stroke={isSelected ? 'var(--text-strong)' : 'var(--bg-surface)'}
                              strokeWidth={isSelected ? 2 : 1.2}
                            />
                            <rect x={5} y={2} width={14} height={4} rx={2} fill="var(--bg-surface)" fillOpacity={0.85} />
                            <line x1={4} y1={18} x2={20} y2={18} stroke="var(--bg-surface)" strokeWidth={1.2} strokeOpacity={0.7} />
                            <text
                              x={w / 2}
                              y={14}
                              textAnchor="middle"
                              fontSize={8.5}
                              fontWeight={700}
                              fill={res.status === 'cleaning' ? 'var(--text-strong)' : 'var(--text-on-dark)'}
                            >
                              {statusSymbol}
                            </text>
                          </>
                        ) : (
                          <>
                            {/* Waiting Chair Silhouette: Backrest + Left/Right Armrests + Seat Cushion */}
                            <rect x={3} y={0.5} width={16} height={5} rx={2.5} fill="var(--nav-bg)" />
                            <rect x={0.5} y={6} width={3} height={12} rx={1.5} fill="var(--nav-bg)" />
                            <rect x={18.5} y={6} width={3} height={12} rx={1.5} fill="var(--nav-bg)" />
                            <rect
                              x={3}
                              y={5.5}
                              width={16}
                              height={15}
                              rx={4}
                              fill={fill}
                              stroke={isSelected ? 'var(--text-strong)' : 'var(--bg-surface)'}
                              strokeWidth={isSelected ? 2.2 : 1.3}
                            />
                            <text
                              x={w / 2}
                              y={16}
                              textAnchor="middle"
                              fontSize={9}
                              fontWeight={800}
                              fill={res.status === 'cleaning' ? 'var(--text-strong)' : 'var(--text-on-dark)'}
                            >
                              {statusSymbol || (isWheelchair ? '♿' : '')}
                            </text>
                          </>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Entrance / Lift / Ramp Markers */}
            <g transform={`translate(${floor.entrancePoint.x}, ${floor.entrancePoint.y})`}>
              <circle r={9} fill="var(--nav-bg)" />
              <text y={3} textAnchor="middle" fontSize={8} fill="var(--text-on-dark)" fontWeight={700}>
                IN
              </text>
            </g>
            <g transform={`translate(${floor.liftPoint.x}, ${floor.liftPoint.y})`}>
              <rect x={-11} y={-9} width={22} height={18} rx={4} fill="var(--info)" />
              <text y={3} textAnchor="middle" fontSize={8} fill="var(--text-on-dark)" fontWeight={700}>
                LIFT
              </text>
            </g>
            {floor.level === 0 && (
              <g transform={`translate(${floor.rampPoint.x}, ${floor.rampPoint.y})`}>
                <rect x={-14} y={-9} width={28} height={18} rx={4} fill="var(--care)" />
                <text y={3} textAnchor="middle" fontSize={8} fill="var(--text-on-dark)" fontWeight={700}>
                  RAMP
                </text>
              </g>
            )}

            {/* Animated Indoor Path */}
            {wayfindPath && (
              <path
                d={wayfindPath}
                fill="none"
                stroke="var(--info)"
                strokeWidth={3.5}
                strokeDasharray="8 6"
                strokeLinecap="round"
              />
            )}
          </svg>
        </div>

        {/* Visual Shape & Status Legend */}
        <div className="px-4 py-3 bg-surfaceSoft border-t border-borderSoft flex flex-wrap items-center justify-between gap-3 text-[11px] text-body">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-semibold text-strong">
              <svg width="18" height="18" viewBox="0 0 22 22" aria-hidden="true">
                <rect x="3" y="1" width="16" height="4.5" rx="2" fill="var(--nav-bg)" />
                <rect x="0.5" y="6" width="3" height="11" rx="1.5" fill="var(--nav-bg)" />
                <rect x="18.5" y="6" width="3" height="11" rx="1.5" fill="var(--nav-bg)" />
                <rect x="3" y="5.5" width="16" height="14" rx="4" fill="var(--care)" />
              </svg>
              Waiting Seat (Chair)
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-strong">
              <svg width="28" height="18" viewBox="0 0 42 26" aria-hidden="true">
                <rect x="0" y="1.5" width="4.5" height="23" rx="2" fill="var(--nav-bg)" />
                <rect x="38" y="2.5" width="3" height="21" rx="1.5" fill="var(--nav-bg)" />
                <rect x="4.5" y="2.5" width="33.5" height="21" rx="3" fill="var(--care)" />
                <rect x="6.5" y="5.5" width="8" height="15" rx="2" fill="var(--bg-surface)" />
                <line x1="16.5" y1="3.5" x2="16.5" y2="22.5" stroke="var(--bg-surface)" strokeWidth="1.5" />
              </svg>
              Hospital Bed (Headboard &amp; Pillow)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-care text-on-dark inline-flex items-center justify-center"><Check className="w-2.5 h-2.5" /></span> Free
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-care-bright text-on-dark ring-2 ring-strong inline-flex items-center justify-center"><Check className="w-2.5 h-2.5" /></span> Chosen
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-info text-on-dark inline-flex items-center justify-center text-[9px] font-bold">♿</span> Priority
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-warning text-on-dark inline-flex items-center justify-center"><Lock className="w-2.5 h-2.5" /></span> Reserved
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-slate-muted text-on-dark inline-flex items-center justify-center font-bold">•</span> Full
            </span>
          </div>
        </div>
      </div>

      {/* Hover Inspector + Hourly Crowd Chart */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-xl bg-surfaceSoft border border-borderSoft text-xs space-y-1.5 min-h-[104px]">
          <div className="font-bold text-strong flex items-center justify-between">
            <span>
              {hoveredResource
                ? `${isBedResource(hoveredResource) ? 'Hospital Bed' : 'Seat'}: ${hoveredResource.label}`
                : hoveredZone
                ? hoveredZone.name
                : 'Point at or tap any chair or hospital bed'}
            </span>
            {hoveredResource && (
              <TagBadge tone={hoveredResource.status === 'available' ? 'care' : 'neutral'}>
                {getStatusText(hoveredResource.status)}
              </TagBadge>
            )}
          </div>
          {hoveredResource ? (
            <div className="text-muted space-y-1">
              <div>
                Type:{' '}
                <strong className="text-strong">
                  {isBedResource(hoveredResource) ? getBedCategoryLabel(hoveredResource.type) : hoveredResource.type}
                </strong>{' '}
                · For: <strong className="text-strong">{hoveredResource.priorityCategory}</strong>
              </div>
              {hoveredResource.equipment && <div>Includes: {hoveredResource.equipment.join(', ')}</div>}
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {hoveredResource.nearbyAmenities.nearWashroom && <TagBadge tone="info">Near Washroom</TagBadge>}
                {hoveredResource.nearbyAmenities.nearAC && <TagBadge tone="info">AC Zone</TagBadge>}
                {hoveredResource.nearbyAmenities.aisle && <TagBadge tone="care">Easy Access</TagBadge>}
              </div>
            </div>
          ) : hoveredZone ? (
            <div className="text-muted">
              <p>{hoveredZone.description}</p>
              {hoveredZone.visitingHours && <p className="mt-1 font-medium text-strong">Visiting Hours: {hoveredZone.visitingHours}</p>}
            </div>
          ) : (
            <p className="text-muted">
              Waiting seats look like chairs (Ground Floor). Hospital beds have headboards &amp; white pillows (ER Bay, 1st Floor Wards, 2nd Floor ICU).
            </p>
          )}
        </div>

        {/* Hourly Waiting Hall Occupancy Prediction */}
        <div className="p-3.5 rounded-xl bg-surfaceSoft border border-borderSoft text-xs space-y-2">
          <div className="flex items-center justify-between font-bold text-strong">
            <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-info" /> Typical Waiting-Hall Crowd by Hour</span>
            <span className="text-care font-semibold flex items-center gap-1">
              Quietest: {crowd.quietestSlot} <ArrowRight className="w-3 h-3" />
            </span>
          </div>
          <div className="flex items-end gap-1.5 h-16 pt-2">
            {layout.hourlyOccupancyCurve.map((pt) => (
              <div key={pt.hour} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className={`w-full rounded-t ${
                    pt.occupancyPct >= 75 ? 'bg-warning' : pt.occupancyPct <= 45 ? 'bg-care' : 'bg-info'
                  }`}
                  style={{ height: `${Math.max(12, Math.round((pt.occupancyPct / 100) * 44))}px` }}
                  title={`${pt.label}: ${pt.occupancyPct}% busy`}
                />
                <span className="text-[9px] text-muted">{pt.label.replace(' ', '')}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

