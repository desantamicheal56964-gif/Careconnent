import { useCallback, useState } from 'react';
import {
  Car,
  Compass,
  ExternalLink,
  Footprints,
  HelpCircle,
  Layers,
  LocateFixed,
  Moon,
  RefreshCw,
  Search,
  Train,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { RankedHospital } from '../../types';
import { PUNE_AREA_PRESETS } from '../../lib/geo';
import { GoogleMapView, type RouteSummary } from './GoogleMapView';
import { LeafletFallbackMap } from './LeafletFallbackMap';
import { buildGoogleMapsDirectionsUrl } from './mapTokens';
import { Button } from '../ui/Primitives';

interface PuneHospitalMapProps {
  hospitals: RankedHospital[];
  selectedId: string | null;
  hoveredId: string | null;
  onSelectHospital: (id: string) => void;
  onHoverHospital: (id: string | null) => void;
  onBookHospital: (id: string) => void;
}

export function PuneHospitalMap({
  hospitals,
  selectedId,
  hoveredId,
  onSelectHospital,
  onHoverHospital,
  onBookHospital,
}: PuneHospitalMapProps) {
  const {
    userLocation,
    locationLoading,
    locateUser,
    setManualLocation,
    refreshAreaPlaces,
    filters,
    setFilters,
    gmpQuotaExceeded,
    setMapsHelpOpen,
    darkMode,
  } = useApp();

  const googleKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const useGoogleMaps = Boolean(googleKey) && isOnline && !gmpQuotaExceeded;

  const [showTraffic, setShowTraffic] = useState(false);
  const [mapDark, setMapDark] = useState(darkMode);
  const [travelMode, setTravelMode] = useState<'DRIVING' | 'WALKING' | 'TRANSIT'>('DRIVING');
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [mapCenter, setMapCenter] = useState({ lat: userLocation.lat, lng: userLocation.lng });
  const [areaSearchBusy, setAreaSearchBusy] = useState(false);
  const [locInput, setLocInput] = useState('');
  const [focusTrigger, setFocusTrigger] = useState(0);

  const selectedHospital = hospitals.find((h) => h.hospital.id === selectedId)?.hospital ?? null;

  const handleCenterChanged = useCallback((lat: number, lng: number) => {
    setMapCenter({ lat, lng });
  }, []);

  const handleSearchThisArea = async () => {
    setAreaSearchBusy(true);
    await refreshAreaPlaces(mapCenter.lat, mapCenter.lng);
    setAreaSearchBusy(false);
  };

  const handleLocationSearch = (val: string) => {
    setLocInput(val);
    const match = PUNE_AREA_PRESETS.find((a) =>
      a.name.toLowerCase().includes(val.trim().toLowerCase())
    );
    if (match && val.trim().length >= 3) {
      setManualLocation(match.lat, match.lng, `${match.name}, Pune`);
      setFocusTrigger((n) => n + 1);
    }
  };

  const radiusOptions = [2, 5, 10, 15];

  return (
    <div className="bg-surface rounded-2xl border border-borderSoft shadow-card overflow-hidden flex flex-col">
      {/* Status Banner */}
      <div className="px-4 py-2.5 bg-surfaceSoft border-b border-borderSoft flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2.5">
          <span className={`font-semibold ${useGoogleMaps ? 'text-care' : 'text-info'}`}>
            {useGoogleMaps ? 'Live Google Map' : 'Pune Street Map'}
          </span>
          <span className="text-muted hidden sm:inline">
            · Tap the blue button to find your spot, then pick a hospital to draw the path
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMapsHelpOpen(true)}
          className="inline-flex items-center gap-1 text-info hover:underline font-medium cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Map Help</span>
        </button>
      </div>

      {/* Controls Toolbar */}
      <div className="p-2.5 bg-surface border-b border-borderSoft flex flex-wrap items-center gap-2 text-xs">
        {/* Prominent Blue Find My Location Button */}
        <Button
          size="sm"
          variant="info"
          onClick={() => {
            locateUser();
            setFocusTrigger((n) => n + 1);
          }}
        >
          <LocateFixed className={`w-3.5 h-3.5 ${locationLoading ? 'animate-spin' : ''}`} />
          <span>{locationLoading ? 'Finding location...' : 'Find My Location'}</span>
        </Button>

        {/* Simple Hospital Path Chooser */}
        <select
          value={selectedId ?? ''}
          onChange={(e) => onSelectHospital(e.target.value)}
          aria-label="Choose hospital to draw path"
          className="px-2.5 py-1.5 rounded-lg bg-info-light border border-info/30 text-xs font-semibold text-strong max-w-[230px] cursor-pointer"
        >
          <option value="">Choose hospital for path...</option>
          {hospitals.slice(0, 40).map((item) => (
            <option key={item.hospital.id} value={item.hospital.id}>
              #{item.rank} {item.hospital.name} ({item.hospital.distanceKm} km)
            </option>
          ))}
        </select>

        {/* Manual Pune Area Search */}
        <div className="relative flex-1 min-w-[155px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            list="pune-areas-datalist"
            value={locInput}
            onChange={(e) => handleLocationSearch(e.target.value)}
            placeholder="Or type area (Baner, Hadapsar...)"
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-surfaceSoft border border-borderSoft text-xs text-strong focus:outline-none focus:ring-2 focus:ring-info"
          />
          <datalist id="pune-areas-datalist">
            {PUNE_AREA_PRESETS.map((a) => (
              <option key={a.name} value={a.name} />
            ))}
          </datalist>
        </div>

        {/* Radius Selector */}
        <div className="flex items-center gap-1 bg-surfaceSoft border border-borderSoft rounded-lg p-0.5">
          {radiusOptions.map((km) => (
            <button
              key={km}
              type="button"
              onClick={() => setFilters((prev) => ({ ...prev, maxDistanceKm: km }))}
              className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                filters.maxDistanceKm === km
                  ? 'bg-info text-on-dark'
                  : 'text-muted hover:text-strong'
              }`}
            >
              {km} km
            </button>
          ))}
        </div>

        {/* Travel Mode Selector */}
        <div className="flex items-center gap-1 bg-surfaceSoft border border-borderSoft rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => setTravelMode('DRIVING')}
            title="Driving path"
            className={`p-1.5 rounded-md cursor-pointer ${travelMode === 'DRIVING' ? 'bg-care text-on-dark' : 'text-muted'}`}
          >
            <Car className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setTravelMode('WALKING')}
            title="Walking path"
            className={`p-1.5 rounded-md cursor-pointer ${travelMode === 'WALKING' ? 'bg-care text-on-dark' : 'text-muted'}`}
          >
            <Footprints className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setTravelMode('TRANSIT')}
            title="Public transit path"
            className={`p-1.5 rounded-md cursor-pointer ${travelMode === 'TRANSIT' ? 'bg-care text-on-dark' : 'text-muted'}`}
          >
            <Train className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Traffic & Dark toggles */}
        {useGoogleMaps && (
          <button
            type="button"
            onClick={() => setShowTraffic((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium cursor-pointer ${
              showTraffic
                ? 'bg-care-light text-care border-care-border'
                : 'bg-surfaceSoft text-muted border-borderSoft'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Traffic</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setMapDark((v) => !v)}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium cursor-pointer ${
            mapDark
              ? 'bg-nav text-on-dark border-nav-border'
              : 'bg-surfaceSoft text-muted border-borderSoft'
          }`}
        >
          <Moon className="w-3.5 h-3.5" />
          <span>Dark Map</span>
        </button>

        {/* Search this area */}
        <Button size="sm" variant="secondary" onClick={handleSearchThisArea} disabled={areaSearchBusy}>
          <RefreshCw className={`w-3.5 h-3.5 ${areaSearchBusy ? 'animate-spin' : ''}`} />
          <span>Search Area</span>
        </Button>
      </div>

      {/* Map Canvas */}
      <div className="relative h-[430px] lg:h-[520px] w-full bg-pageAlt">
        {useGoogleMaps ? (
          <GoogleMapView
            apiKey={googleKey}
            hospitals={hospitals}
            userLocation={userLocation}
            selectedId={selectedId}
            hoveredId={hoveredId}
            onSelectHospital={onSelectHospital}
            onHoverHospital={onHoverHospital}
            onUserPinMove={setManualLocation}
            onBookHospital={onBookHospital}
            onCenterChanged={handleCenterChanged}
            radiusKm={filters.maxDistanceKm}
            showTraffic={showTraffic}
            mapDark={mapDark}
            travelMode={travelMode}
            onRouteComputed={setRouteSummary}
            focusTrigger={focusTrigger}
          />
        ) : (
          <LeafletFallbackMap
            hospitals={hospitals}
            userLocation={userLocation}
            selectedId={selectedId}
            hoveredId={hoveredId}
            onSelectHospital={onSelectHospital}
            onUserPinMove={setManualLocation}
            onBookHospital={onBookHospital}
            onCenterChanged={handleCenterChanged}
            radiusKm={filters.maxDistanceKm}
            mapDark={mapDark}
            travelMode={travelMode}
            onRouteComputed={setRouteSummary}
            focusTrigger={focusTrigger}
          />
        )}

        {/* Map Legend Overlay */}
        <div className="absolute bottom-3 left-3 z-[400] bg-surface/95 backdrop-blur-xs border border-borderSoft rounded-xl px-3 py-2 text-[11px] shadow-md flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1 font-semibold text-info">
            <span className="w-2.5 h-2.5 rounded-full bg-info ring-2 ring-info/30 inline-block" /> Your Location
          </span>
          <span className="flex items-center gap-1 font-medium text-strong">
            <span className="w-2.5 h-2.5 rounded-full bg-care-bright inline-block" /> #1 Match
          </span>
          <span className="flex items-center gap-1 text-body">
            <span className="w-2.5 h-2.5 rounded-full bg-nav inline-block" /> Govt
          </span>
          <span className="flex items-center gap-1 text-body">
            <span className="w-2.5 h-2.5 rounded-full bg-info inline-block" /> Private
          </span>
          <span className="flex items-center gap-1 text-body">
            <span className="w-2.5 h-2.5 rounded-full bg-care inline-block" /> Trust
          </span>
        </div>
      </div>

      {/* Selected Path Summary Bar */}
      {selectedHospital && (
        <div className="px-4 py-3 bg-info-light border-t border-borderSoft flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-bold text-strong flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-info" />
              Path: {userLocation.areaName} → {selectedHospital.name}
            </span>
            {routeSummary?.routes.map((r, i) => (
              <span
                key={r.summary + i}
                className={`px-2.5 py-1 rounded-lg border ${
                  i === 0 ? 'bg-surface text-strong border-info/40 font-semibold' : 'bg-surface/80 text-body border-borderSoft'
                }`}
              >
                {i === 0 ? 'Best Path' : `Alt ${i}`}: {r.distanceText} · {r.durationText}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <a
              href={
                selectedHospital.googleMapsUri ||
                buildGoogleMapsDirectionsUrl(
                  selectedHospital.lat,
                  selectedHospital.lng,
                  selectedHospital.name
                )
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-info text-on-dark font-semibold hover:opacity-90"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Start Navigation
            </a>
            <button
              type="button"
              onClick={() => onSelectHospital('')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface border border-borderSoft text-strong font-medium hover:bg-pageAlt cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Clear Path
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

