import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Accessibility,
  Bike,
  Bus,
  Car,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Footprints,
  LocateFixed,
  MapPin,
  Navigation,
  Sparkles,
  Train,
  AlertCircle,
} from 'lucide-react';
import type { Hospital } from '../../types';
import { useApp } from '../../context/AppContext';
import { PUNE_AREA_PRESETS, findNearestAreaName } from '../../lib/geo';
import { safeLocalGet, safeLocalSet } from '../../lib/storage';
import { TRAVEL_COPY } from '../../lib/travelI18n';
import { summarizeBestTravelOption } from '../../lib/gemini';
import {
  computeLeaveByTime,
  getTravelOptions,
  type GeoPoint,
  type TravelModeId,
  type TravelOption,
  type TravelPlannerResult,
  type TravelStep,
} from '../../services/travel';
import { Button, Card } from '../ui/Primitives';

const ORIGIN_STORAGE_KEY = 'swasthpune_travel_origin_v1';

const PRIORITY_AREA_NAMES = [
  'Kondhwa',
  'Wanowrie',
  'Kothrud',
  'Erandwane / Deccan',
  'Baner',
  'Hadapsar',
  'Viman Nagar',
  'Camp / Sassoon Road',
  'Swargate',
];

function getDefaultOrigin(
  userLocation: { lat: number; lng: number; areaName: string; source: 'gps' | 'manual' | 'default' }
): GeoPoint & { label: string } {
  const saved = safeLocalGet<(GeoPoint & { label: string }) | null>(ORIGIN_STORAGE_KEY, null);
  if (saved && typeof saved.lat === 'number' && typeof saved.lng === 'number') {
    return saved;
  }
  if (userLocation && userLocation.source !== 'default') {
    return {
      lat: userLocation.lat,
      lng: userLocation.lng,
      name: userLocation.areaName,
      label: userLocation.areaName,
    };
  }
  const kondhwa = PUNE_AREA_PRESETS.find((a) => a.name === 'Kondhwa') ?? PUNE_AREA_PRESETS[0];
  return {
    lat: kondhwa.lat,
    lng: kondhwa.lng,
    name: kondhwa.name,
    label: kondhwa.name,
  };
}

function ModeIcon({ mode, className = 'w-4 h-4' }: { mode: TravelModeId | TravelStep['kind']; className?: string }) {
  switch (mode) {
    case 'walk':
      return <Footprints className={className} />;
    case 'bike':
      return <Bike className={className} />;
    case 'auto':
      return <Navigation className={className} />;
    case 'cab':
      return <Car className={className} />;
    case 'metro':
    case 'transfer':
      return <Train className={className} />;
    case 'bus':
      return <Bus className={className} />;
    default:
      return <Navigation className={className} />;
  }
}

function DraggableOriginMiniMap({
  origin,
  destination,
  hospitalName,
  onMove,
}: {
  origin: GeoPoint;
  destination: GeoPoint;
  hospitalName: string;
  onMove: (lat: number, lng: number, areaName: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [origin.lat, origin.lng],
      zoom: 12,
      zoomControl: true,
    });
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const hospIcon = L.divIcon({
      className: 'travel-dest-pin',
      html: '<div style="width:16px;height:16px;border-radius:9999px;background:#15803D;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });
    L.marker([destination.lat, destination.lng], { icon: hospIcon })
      .addTo(map)
      .bindTooltip(hospitalName, { direction: 'top' });

    const origIcon = L.divIcon({
      className: 'travel-orig-pin',
      html: '<div style="width:18px;height:18px;border-radius:9999px;background:#0284C7;border:3px solid #fff;box-shadow:0 0 0 5px rgba(2,132,199,0.28);"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });
    const m = L.marker([origin.lat, origin.lng], {
      icon: origIcon,
      draggable: true,
      title: 'Drag to pick origin',
    }).addTo(map);
    markerRef.current = m;

    m.on('dragend', () => {
      const pos = m.getLatLng();
      const nearest = findNearestAreaName(pos.lat, pos.lng);
      onMove(pos.lat, pos.lng, nearest);
    });

    const bounds = L.latLngBounds([origin.lat, origin.lng], [destination.lat, destination.lng]);
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (markerRef.current) {
      markerRef.current.setLatLng([origin.lat, origin.lng]);
    }
  }, [origin.lat, origin.lng]);

  return (
    <div
      ref={containerRef}
      className="w-full h-48 rounded-xl border border-borderSoft overflow-hidden bg-pageAlt"
      aria-label="Pick starting point on Pune map"
    />
  );
}

export interface TravelPlannerProps {
  hospital: Pick<Hospital, 'id' | 'name' | 'lat' | 'lng' | 'area'>;
  appointmentTime?: string;
  compact?: boolean;
}

export function TravelPlanner({ hospital, appointmentTime, compact = false }: TravelPlannerProps) {
  const {
    language,
    userLocation,
    seniorMode,
    filters,
    medicalId,
    setManualLocation,
    requestVolunteerRide,
    pushToast,
  } = useApp();

  const copy = TRAVEL_COPY[language] || TRAVEL_COPY.en;

  const [origin, setOrigin] = useState<GeoPoint & { label: string }>(() => getDefaultOrigin(userLocation));
  const [locBusy, setLocBusy] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [modeFilter, setModeFilter] = useState<'all' | TravelModeId>('all');
  const [mobilityNeed, setMobilityNeed] = useState<boolean>(
    () =>
      seniorMode ||
      filters.wheelchairRequired ||
      /wheelchair|mobility|stroke|arthritis|walker/i.test(medicalId.conditions)
  );

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<TravelPlannerResult | null>(null);
  const [expandedModes, setExpandedModes] = useState<Record<string, boolean>>({ metro: true, bus: true });
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // Remember origin in localStorage
  useEffect(() => {
    safeLocalSet(ORIGIN_STORAGE_KEY, origin);
  }, [origin]);

  // Fetch OSRM + Metro + Bus estimates whenever origin, hospital, or language changes
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setAiSummary(null);

    getTravelOptions(
      origin,
      { lat: hospital.lat, lng: hospital.lng, name: hospital.name },
      {
        hospitalName: hospital.name,
        language,
        includeBusAlways: modeFilter === 'bus',
      }
    )
      .then((res) => {
        if (cancelled) return;
        setResult(res);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [origin.lat, origin.lng, hospital.id, hospital.lat, hospital.lng, hospital.name, language, modeFilter === 'bus']);

  const orderedAreas = useMemo(() => {
    const priority = PRIORITY_AREA_NAMES.map((n) => PUNE_AREA_PRESETS.find((a) => a.name === n)).filter(
      Boolean
    ) as typeof PUNE_AREA_PRESETS;
    const rest = PUNE_AREA_PRESETS.filter((a) => !PRIORITY_AREA_NAMES.includes(a.name));
    return [...priority, ...rest];
  }, []);

  const visibleOptions = useMemo(() => {
    const all = result?.options ?? [];
    const mobilityFiltered = mobilityNeed ? all.filter((o) => !o.isWalkHeavy) : all;
    if (modeFilter === 'all') return mobilityFiltered;
    return mobilityFiltered.filter((o) => o.mode === modeFilter);
  }, [result, mobilityNeed, modeFilter]);

  const fastestForLeaveBy = useMemo(() => {
    const pool = mobilityNeed
      ? (result?.options ?? []).filter((o) => !o.isWalkHeavy)
      : result?.options ?? [];
    return pool[0] ?? null;
  }, [result, mobilityNeed]);

  const leaveBy = useMemo(() => {
    if (!appointmentTime || !fastestForLeaveBy) return null;
    return computeLeaveByTime(appointmentTime, fastestForLeaveBy.durationMinutes, 15);
  }, [appointmentTime, fastestForLeaveBy]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      pushToast({
        title: 'Geolocation unavailable',
        description: 'Pick your Pune area from the dropdown instead.',
        tone: 'warning',
      });
      return;
    }
    setLocBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const area = findNearestAreaName(lat, lng);
        const label = `${area} (GPS)`;
        setOrigin({ lat, lng, name: label, label });
        setManualLocation(lat, lng, label);
        setLocBusy(false);
      },
      () => {
        setLocBusy(false);
        pushToast({
          title: 'Location permission denied',
          description: 'Please select a Pune area manually.',
          tone: 'info',
        });
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handleAreaChange = (areaName: string) => {
    const preset = PUNE_AREA_PRESETS.find((a) => a.name === areaName);
    if (!preset) return;
    setOrigin({
      lat: preset.lat,
      lng: preset.lng,
      name: preset.name,
      label: preset.name,
    });
  };

  const handleSummarize = async () => {
    if (!visibleOptions.length) return;
    setAiLoading(true);
    const summary = await summarizeBestTravelOption({
      hospitalName: hospital.name,
      options: visibleOptions,
      language,
      mobilityNeed,
      isPeakTraffic: result?.isPeakTraffic,
      appointmentTime,
    });
    setAiSummary(summary);
    setAiLoading(false);
  };

  const toggleExpand = (mode: string) => {
    setExpandedModes((prev) => ({ ...prev, [mode]: !prev[mode] }));
  };

  const filterTabs: Array<{ id: 'all' | TravelModeId; label: string }> = [
    { id: 'all', label: copy.filterAll },
    { id: 'walk', label: copy.filterWalk },
    { id: 'bike', label: copy.filterBike },
    { id: 'auto', label: copy.filterAuto },
    { id: 'cab', label: copy.filterCab },
    { id: 'metro', label: copy.filterMetro },
    { id: 'bus', label: copy.filterBus },
  ];

  return (
    <Card className={`${compact ? 'p-4' : 'p-5 sm:p-6'} space-y-4`} aria-label={`${copy.howToReach} ${hospital.name}`}>
      {/* Card Header + Origin Controls */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-strong leading-snug">
              {copy.howToReach} {hospital.name}
            </h2>
            <p className="text-xs text-muted mt-0.5 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-info shrink-0" />
              <span>
                {copy.fromOrigin}: <strong className="text-strong">{origin.label}</strong>
              </span>
            </p>
          </div>

          <Button
            size="sm"
            variant="secondary"
            onClick={handleSummarize}
            disabled={loading || aiLoading || visibleOptions.length === 0}
            aria-label={copy.summarizeBest}
            className="min-h-[40px]"
          >
            <Sparkles className="w-3.5 h-3.5 text-info" />
            <span>{aiLoading ? copy.summarizing : copy.summarizeBest}</span>
          </Button>
        </div>

        {/* Origin Selector Row */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Button
            size="sm"
            variant="info"
            onClick={handleUseMyLocation}
            disabled={locBusy}
            aria-label={copy.useMyLocation}
            className="min-h-[40px]"
          >
            <LocateFixed className={`w-3.5 h-3.5 ${locBusy ? 'animate-spin' : ''}`} />
            <span>{locBusy ? copy.finding : copy.useMyLocation}</span>
          </Button>

          <select
            aria-label={copy.selectArea}
            value={PUNE_AREA_PRESETS.some((a) => a.name === origin.label) ? origin.label : ''}
            onChange={(e) => handleAreaChange(e.target.value)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-surfaceSoft border border-borderSoft text-xs font-medium text-strong cursor-pointer"
          >
            <option value="" disabled>
              {copy.selectArea}...
            </option>
            {orderedAreas.map((a) => (
              <option key={a.name} value={a.name}>
                {a.name === 'Erandwane / Deccan'
                  ? 'Deccan / Erandwane'
                  : a.name === 'Camp / Sassoon Road'
                  ? 'Camp'
                  : a.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowMapPicker((v) => !v)}
            aria-expanded={showMapPicker}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-surfaceSoft hover:bg-pageAlt border border-borderSoft text-xs font-medium text-strong inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-info" />
            <span>{showMapPicker ? copy.hideMap : copy.pickOnMap}</span>
          </button>

          <label className="min-h-[40px] px-3 py-1.5 rounded-xl bg-surfaceSoft border border-borderSoft text-xs font-medium text-strong inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={mobilityNeed}
              onChange={(e) => setMobilityNeed(e.target.checked)}
              className="accent-info"
            />
            <Accessibility className="w-3.5 h-3.5 text-info" />
            <span>{copy.wheelchairMode}</span>
          </label>
        </div>

        {/* Optional Draggable Leaflet Origin Map Picker */}
        {showMapPicker && (
          <div className="space-y-1.5 pt-1">
            <DraggableOriginMiniMap
              origin={origin}
              destination={{ lat: hospital.lat, lng: hospital.lng }}
              hospitalName={hospital.name}
              onMove={(lat, lng, nearestArea) =>
                setOrigin({
                  lat,
                  lng,
                  name: `${nearestArea} (Map pin)`,
                  label: `${nearestArea} (Map pin)`,
                })
              }
            />
            <p className="text-[11px] text-muted">{copy.dragPinHint}</p>
          </div>
        )}
      </div>

      {/* Appointment "Leave by HH:MM" Banner */}
      {appointmentTime && leaveBy && fastestForLeaveBy && (
        <div className="p-3.5 rounded-xl bg-care-light border border-care-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-care shrink-0" />
            <div>
              <span className="font-bold text-strong text-sm tabular-nums">
                {copy.leaveBy} {leaveBy.hhmm24} ({leaveBy.display12})
              </span>
              <p className="text-muted text-[11px] mt-0.5">
                {copy.leaveByDetail
                  .replace('{travel}', String(fastestForLeaveBy.durationMinutes))
                  .replace('{time}', appointmentTime)}{' '}
                · {fastestForLeaveBy.label}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Elderly / Wheelchair Door-to-Door Guidance & Volunteer Ride Link */}
      {mobilityNeed && (
        <div className="p-3.5 rounded-xl bg-info-light border border-borderSoft flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-strong font-medium">
            <Accessibility className="w-4 h-4 text-info shrink-0" />
            <span>{copy.doorToDoorHighlight}</span>
          </div>
          <button
            type="button"
            onClick={() => requestVolunteerRide(hospital.id)}
            className="font-semibold text-info hover:underline cursor-pointer whitespace-nowrap"
          >
            {copy.requestVolunteerRide} →
          </button>
        </div>
      )}

      {/* AI Travel Summary Banner */}
      {aiSummary && (
        <div className="p-3 rounded-xl bg-surfaceSoft border border-borderSoft text-xs text-strong flex items-start gap-2">
          <Sparkles className="w-4 h-4 text-info shrink-0 mt-0.5" />
          <span>{aiSummary}</span>
        </div>
      )}

      {/* Offline / Fallback Estimate Banner */}
      {!loading && result?.allEstimated && (
        <div className="px-3 py-2 rounded-xl bg-warning-light text-warning text-xs flex items-center gap-2 font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{copy.offlineEstimateBanner}</span>
        </div>
      )}

      {/* Segmented Mode Filter */}
      <div
        role="tablist"
        aria-label="Transport modes"
        className="flex items-center gap-1 p-1 bg-surfaceSoft border border-borderSoft rounded-xl overflow-x-auto"
      >
        {filterTabs.map((tab) => {
          const active = modeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setModeFilter(tab.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active ? 'bg-nav text-on-dark shadow-xs' : 'text-muted hover:text-strong'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Metro Unavailable Notice when Metro Filter Selected */}
      {!loading && modeFilter === 'metro' && result?.metroUnavailableReason && (
        <div className="p-4 rounded-xl bg-surfaceSoft border border-borderSoft text-xs text-muted flex flex-wrap items-center justify-between gap-2">
          <span>{copy.noMetroNearby}</span>
          <a
            href={`https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${hospital.lat},${hospital.lng}&travelmode=transit`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-info hover:underline inline-flex items-center gap-1"
          >
            {copy.openMapsTransit} <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-2.5" aria-busy="true" aria-label={copy.loadingEstimates}>
          {[1, 2, 3].map((n) => (
            <div key={n} className="p-4 rounded-xl border border-borderSoft bg-surfaceSoft space-y-2">
              <div className="flex items-center justify-between">
                <div className="h-4 w-32 rounded skeleton-shimmer" />
                <div className="h-5 w-16 rounded skeleton-shimmer" />
              </div>
              <div className="h-3 w-48 rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleOptions.map((opt) => {
            const expanded = Boolean(expandedModes[opt.mode]);
            const highlightDoor = mobilityNeed && (opt.mode === 'auto' || opt.mode === 'cab');

            return (
              <div
                key={opt.mode}
                className={`rounded-xl border transition-colors ${
                  highlightDoor || opt.isFastest
                    ? 'border-care-border bg-surface'
                    : 'border-borderSoft bg-surface'
                }`}
              >
                {/* Option Header */}
                <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        opt.isFastest ? 'bg-care-light text-care' : 'bg-info-light text-info'
                      }`}
                    >
                      <ModeIcon mode={opt.mode} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-strong">{opt.label}</span>
                        {opt.isFastest && (
                          <span className="text-[11px] font-bold text-care">{copy.fastest}</span>
                        )}
                        {opt.isCheapest && (
                          <>
                            <span aria-hidden="true" className="text-muted text-[11px]">·</span>
                            <span className="text-[11px] font-bold text-info">{copy.cheapest}</span>
                          </>
                        )}
                        {opt.isPeakTraffic && (
                          <>
                            <span aria-hidden="true" className="text-muted text-[11px]">·</span>
                            <span className="text-[11px] font-semibold text-warning">{copy.peakTraffic}</span>
                          </>
                        )}
                        {opt.isEstimated && (
                          <>
                            <span aria-hidden="true" className="text-muted text-[11px]">·</span>
                            <span className="text-[11px] text-muted">{copy.estimated}</span>
                          </>
                        )}
                      </div>

                      <div className="text-xs text-muted flex flex-wrap items-center gap-2 tabular-nums">
                        <span>{opt.distanceKm} km</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-body">{opt.costLabel}</span>
                        {opt.secondaryCostNote && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{opt.secondaryCostNote}</span>
                          </>
                        )}
                      </div>

                      {opt.note && (
                        <p className="text-[11px] text-muted pt-0.5">
                          {opt.mode === 'bus' ? copy.busNote : opt.note}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Big Duration + Steps Toggle */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-borderSoft">
                    <div className="text-left sm:text-right">
                      <div className="text-lg sm:text-xl font-extrabold text-strong tabular-nums leading-none">
                        {opt.durationMinutes} min
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleExpand(opt.mode)}
                      aria-expanded={expanded}
                      aria-label={`${expanded ? copy.hideSteps : copy.showSteps} for ${opt.label}`}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surfaceSoft hover:bg-pageAlt border border-borderSoft text-xs font-semibold text-strong inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{expanded ? copy.hideSteps : copy.showSteps}</span>
                      {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Expandable Steps Timeline + Booking Buttons */}
                {expanded && (
                  <div className="px-3.5 sm:px-4 pb-4 pt-3 border-t border-borderSoft bg-surfaceSoft/50 space-y-3 text-xs">
                    {/* Vertical Steps Timeline */}
                    <ol className="space-y-3">
                      {opt.steps.map((step, idx) => (
                        <li key={step.id} className="flex items-start gap-3">
                          <div className="flex flex-col items-center shrink-0">
                            <span className="w-7 h-7 rounded-full bg-surface border border-borderSoft flex items-center justify-center text-info">
                              <ModeIcon mode={step.kind} className="w-3.5 h-3.5" />
                            </span>
                            {idx < opt.steps.length - 1 && (
                              <span className="w-px h-5 bg-borderSoft mt-1" aria-hidden="true" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-strong">{step.title}</span>
                              <span className="text-muted font-medium tabular-nums shrink-0">
                                {step.durationMinutes} min
                              </span>
                            </div>
                            <p className="text-muted leading-relaxed">{step.detail}</p>
                            {step.bookingLinks && opt.mode === 'metro' && (
                              <RideLinksRow links={step.bookingLinks} label={copy.bookRideLabel} />
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>

                    {/* Direct Mode Booking & Google Maps Actions */}
                    <div className="pt-2 border-t border-borderSoft flex flex-wrap items-center justify-between gap-2">
                      {opt.bookingLinks ? (
                        <RideLinksRow links={opt.bookingLinks} label={copy.bookRideLabel} />
                      ) : (
                        <span className="text-[11px] text-muted">{copy.providerDisclaimer}</span>
                      )}

                      <a
                        href={opt.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-info text-on-dark font-semibold hover:opacity-90 whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{opt.googleMapsLabel}</span>
                      </a>
                    </div>

                    {opt.bookingLinks && (
                      <p className="text-[11px] text-muted">{copy.providerDisclaimer}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Footer Note */}
      <div className="pt-2 border-t border-borderSoft flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <span>{copy.footerNote}</span>
        {!loading && result?.metroUnavailableReason && modeFilter === 'all' && (
          <span>{copy.noMetroNearby}</span>
        )}
      </div>
    </Card>
  );
}

function RideLinksRow({
  links,
  label,
}: {
  links: NonNullable<TravelOption['bookingLinks']>;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-1">
      <span className="text-[11px] font-semibold text-muted mr-1">{label}:</span>
      <a
        href={links.uberUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-nav text-on-dark text-[11px] font-semibold hover:opacity-90"
      >
        Uber <ExternalLink className="w-3 h-3" />
      </a>
      <a
        href={links.olaUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-care text-on-dark text-[11px] font-semibold hover:bg-care-dark"
      >
        Ola <ExternalLink className="w-3 h-3" />
      </a>
      <a
        href={links.rapidoUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface border border-borderSoft text-strong text-[11px] font-semibold hover:bg-pageAlt"
      >
        Rapido <ExternalLink className="w-3 h-3" />
      </a>
    </div>
  );
}
