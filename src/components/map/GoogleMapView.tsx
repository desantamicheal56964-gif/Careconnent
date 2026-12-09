/// <reference types="google.maps" />
import { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { MarkerClusterer } from '@googlemaps/markerclusterer';
import type { RankedHospital, UserLocation } from '../../types';
import { getHospitalMarkerColor, getMapCssTokens, buildGoogleMapsDirectionsUrl } from './mapTokens';
import { PUNE_CENTER } from '../../lib/geo';
import { Button, TagBadge } from '../ui/Primitives';
import { estimateQuickAutoMinutes } from '../../services/travel';

export interface RouteSummary {
  travelMode: 'DRIVING' | 'WALKING' | 'TRANSIT';
  routes: Array<{
    summary: string;
    distanceText: string;
    durationText: string;
    durationMinutes: number;
  }>;
}

interface GoogleMapViewProps {
  apiKey: string;
  hospitals: RankedHospital[];
  userLocation: UserLocation;
  selectedId: string | null;
  hoveredId: string | null;
  onSelectHospital: (id: string) => void;
  onHoverHospital: (id: string | null) => void;
  onUserPinMove: (lat: number, lng: number, areaName?: string) => void;
  onBookHospital: (id: string) => void;
  onCenterChanged: (lat: number, lng: number) => void;
  radiusKm: number;
  showTraffic: boolean;
  mapDark: boolean;
  travelMode: 'DRIVING' | 'WALKING' | 'TRANSIT';
  onRouteComputed: (summary: RouteSummary | null) => void;
  focusTrigger: number;
}

function createPinElement(
  item: RankedHospital,
  isTop1: boolean,
  isSelected: boolean,
  isHovered: boolean,
  tokens: ReturnType<typeof getMapCssTokens>
): HTMLElement {
  const wrap = document.createElement('div');
  wrap.style.position = 'relative';
  wrap.style.cursor = 'pointer';
  wrap.style.display = 'flex';
  wrap.style.flexDirection = 'column';
  wrap.style.alignItems = 'center';

  const bg = getHospitalMarkerColor(item.hospital.type, tokens);
  const size = isTop1 ? 40 : isSelected || isHovered ? 34 : 26;

  const circle = document.createElement('div');
  circle.style.width = `${size}px`;
  circle.style.height = `${size}px`;
  circle.style.borderRadius = '9999px';
  circle.style.backgroundColor = isTop1 ? tokens.careBright : bg;
  circle.style.border = `3px solid ${tokens.surface}`;
  circle.style.boxShadow = isTop1
    ? `0 0 0 5px rgba(34,197,94,0.35), 0 4px 12px rgba(0,0,0,0.28)`
    : isSelected || isHovered
    ? `0 0 0 4px rgba(2,132,199,0.35), 0 4px 10px rgba(0,0,0,0.25)`
    : '0 2px 6px rgba(0,0,0,0.28)';
  circle.style.display = 'flex';
  circle.style.alignItems = 'center';
  circle.style.justifyContent = 'center';
  circle.style.color = tokens.surface;
  circle.style.fontWeight = '700';
  circle.style.fontSize = isTop1 ? '13px' : '11px';
  circle.textContent = isTop1 ? '#1' : item.rank <= 9 ? String(item.rank) : 'H';
  wrap.appendChild(circle);

  if (item.hospital.emergencyStatus === 'Confirmed 24x7') {
    const badge = document.createElement('div');
    badge.style.position = 'absolute';
    badge.style.top = '-4px';
    badge.style.right = '-4px';
    badge.style.width = '14px';
    badge.style.height = '14px';
    badge.style.borderRadius = '9999px';
    badge.style.backgroundColor = tokens.emergency;
    badge.style.color = tokens.surface;
    badge.style.border = `1.5px solid ${tokens.surface}`;
    badge.style.fontSize = '10px';
    badge.style.fontWeight = '800';
    badge.style.display = 'flex';
    badge.style.alignItems = 'center';
    badge.style.justifyContent = 'center';
    badge.textContent = '+';
    wrap.appendChild(badge);
  }

  return wrap;
}

function InnerGoogleMapContent({
  hospitals,
  userLocation,
  selectedId,
  hoveredId,
  onSelectHospital,
  onHoverHospital,
  onUserPinMove,
  onBookHospital,
  onCenterChanged,
  radiusKm,
  showTraffic,
  travelMode,
  onRouteComputed,
  focusTrigger,
}: Omit<GoogleMapViewProps, 'apiKey' | 'mapDark'>) {
  const map = useMap();
  const markerLib = useMapsLibrary('marker');
  const routesLib = useMapsLibrary('routes');
  const mapsLib = useMapsLibrary('maps');

  const clustererRef = useRef<MarkerClusterer | null>(null);
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const radiusCircleRef = useRef<google.maps.Circle | null>(null);
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);
  const routeAbortKeyRef = useRef<string>('');

  const selectedRanked = hospitals.find((h) => h.hospital.id === selectedId) ?? null;
  const selectedHospitalLat = selectedRanked?.hospital.lat ?? null;
  const selectedHospitalLng = selectedRanked?.hospital.lng ?? null;

  // Frame both user location and chosen hospital when pathing, or pan to user when Locate button is tapped
  useEffect(() => {
    if (!map) return;
    if (selectedHospitalLat != null && selectedHospitalLng != null && mapsLib) {
      const bounds = new google.maps.LatLngBounds();
      bounds.extend({ lat: userLocation.lat, lng: userLocation.lng });
      bounds.extend({ lat: selectedHospitalLat, lng: selectedHospitalLng });
      map.fitBounds(bounds, { top: 68, right: 68, bottom: 72, left: 68 });
      return;
    }
    map.panTo({ lat: userLocation.lat, lng: userLocation.lng });
    if (focusTrigger > 0) {
      map.setZoom(13);
    }
  }, [map, mapsLib, userLocation.lat, userLocation.lng, selectedHospitalLat, selectedHospitalLng, focusTrigger]);

  // Report map center on idle for "Search this area"
  useEffect(() => {
    if (!map) return;
    const listener = map.addListener('idle', () => {
      const c = map.getCenter();
      if (c) onCenterChanged(c.lat(), c.lng());
    });
    return () => listener.remove();
  }, [map, onCenterChanged]);

  // Traffic Layer toggle
  useEffect(() => {
    if (!map || !mapsLib) return;
    if (!trafficLayerRef.current) {
      trafficLayerRef.current = new mapsLib.TrafficLayer();
    }
    trafficLayerRef.current.setMap(showTraffic ? map : null);
    return () => {
      trafficLayerRef.current?.setMap(null);
    };
  }, [map, mapsLib, showTraffic]);

  // Radius Circle overlay (2, 5, 10 km)
  useEffect(() => {
    if (!map || !mapsLib) return;
    const tokens = getMapCssTokens();
    if (!radiusCircleRef.current) {
      radiusCircleRef.current = new mapsLib.Circle({
        map,
        strokeColor: tokens.info,
        strokeOpacity: 0.45,
        strokeWeight: 1.5,
        fillColor: tokens.info,
        fillOpacity: 0.06,
        clickable: false,
      });
    }
    radiusCircleRef.current.setCenter({ lat: userLocation.lat, lng: userLocation.lng });
    radiusCircleRef.current.setRadius(radiusKm * 1000);
    return () => {
      radiusCircleRef.current?.setMap(null);
      radiusCircleRef.current = null;
    };
  }, [map, mapsLib, userLocation.lat, userLocation.lng, radiusKm]);

  // Clustered Hospital AdvancedMarkers
  useEffect(() => {
    if (!map || !markerLib) return;
    const tokens = getMapCssTokens();

    // Clear previous markers & clusterer
    clustererRef.current?.clearMarkers();
    markersRef.current.forEach((m) => {
      m.map = null;
    });
    markersRef.current = [];

    const visibleSlice = hospitals.slice(0, 140);
    const created: google.maps.marker.AdvancedMarkerElement[] = visibleSlice.map((item) => {
      const isTop1 = item.rank === 1 && !item.excluded;
      const isSelected = item.hospital.id === selectedId;
      const isHovered = item.hospital.id === hoveredId;
      const pinEl = createPinElement(item, isTop1, isSelected, isHovered, tokens);

      const marker = new markerLib.AdvancedMarkerElement({
        position: { lat: item.hospital.lat, lng: item.hospital.lng },
        content: pinEl,
        title: `${item.hospital.name} (${item.hospital.area})`,
        zIndex: isTop1 ? 90 : isSelected ? 80 : isHovered ? 70 : 10,
      });

      marker.addListener('gmp-click', () => {
        onSelectHospital(item.hospital.id);
      });
      pinEl.addEventListener('mouseenter', () => onHoverHospital(item.hospital.id));
      pinEl.addEventListener('mouseleave', () => onHoverHospital(null));
      return marker;
    });

    markersRef.current = created;
    clustererRef.current = new MarkerClusterer({
      map,
      markers: created,
    });

    return () => {
      clustererRef.current?.clearMarkers();
      markersRef.current.forEach((m) => {
        m.map = null;
      });
      markersRef.current = [];
    };
  }, [map, markerLib, hospitals, selectedId, hoveredId, onSelectHospital, onHoverHospital]);

  // Real Road Routes (Routes API: Route.computeRoutes with up to 2 alternatives)
  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!map || !routesLib || !selectedRanked) {
      onRouteComputed(null);
      return;
    }

    const reqKey = `${userLocation.lat.toFixed(4)},${userLocation.lng.toFixed(4)}->${selectedRanked.hospital.id}:${travelMode}`;
    if (routeAbortKeyRef.current === reqKey) return;
    routeAbortKeyRef.current = reqKey;

    let cancelled = false;
    const tokens = getMapCssTokens();

    (async () => {
      try {
        const RouteClass = (routesLib as unknown as {
          Route?: {
            computeRoutes: (req: unknown) => Promise<{
              routes?: Array<{
                path?: google.maps.LatLng[];
                distanceMeters?: number;
                durationMillis?: number;
                localizedValues?: { distance?: string; duration?: string };
                createPolylines?: (opts?: unknown) => google.maps.Polyline[];
              }>;
            }>;
          };
        }).Route;

        if (!RouteClass?.computeRoutes) {
          throw new Error('Route class unavailable');
        }

        const res = await RouteClass.computeRoutes({
          origin: { lat: userLocation.lat, lng: userLocation.lng },
          destination: { lat: selectedRanked.hospital.lat, lng: selectedRanked.hospital.lng },
          travelMode,
          computeAlternativeRoutes: true,
          fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues'],
        });

        if (cancelled) return;
        const routeList = (res.routes ?? []).slice(0, 3);
        const summaries: RouteSummary['routes'] = [];

        routeList.forEach((r, idx) => {
          const isPrimary = idx === 0;
          if (typeof r.createPolylines === 'function') {
            const lines = r.createPolylines({
              polylineOptions: {
                strokeColor: isPrimary ? tokens.care : tokens.info,
                strokeOpacity: isPrimary ? 0.92 : 0.48,
                strokeWeight: isPrimary ? 6 : 4,
              },
            });
            lines.forEach((line) => {
              line.setMap(map);
              polylinesRef.current.push(line);
            });
          } else if (r.path && mapsLib) {
            const line = new mapsLib.Polyline({
              path: r.path,
              map,
              strokeColor: isPrimary ? tokens.care : tokens.info,
              strokeOpacity: isPrimary ? 0.92 : 0.48,
              strokeWeight: isPrimary ? 6 : 4,
            });
            polylinesRef.current.push(line);
          }

          const mins = r.durationMillis ? Math.max(1, Math.round(r.durationMillis / 60000)) : selectedRanked.hospital.etaMinutes ?? 12;
          const km = r.distanceMeters ? (r.distanceMeters / 1000).toFixed(1) : (selectedRanked.hospital.distanceKm ?? 3.5).toFixed(1);
          summaries.push({
            summary: idx === 0 ? 'Fastest route' : `Alternative ${idx}`,
            distanceText: r.localizedValues?.distance || `${km} km`,
            durationText: r.localizedValues?.duration || `${mins} min`,
            durationMinutes: mins,
          });
        });

        onRouteComputed({ travelMode, routes: summaries });
      } catch {
        if (cancelled) return;
        // Fallback straight dashed line if Routes API fails or quota exhausted
        if (mapsLib) {
          const fallbackLine = new mapsLib.Polyline({
            path: [
              { lat: userLocation.lat, lng: userLocation.lng },
              { lat: selectedRanked.hospital.lat, lng: selectedRanked.hospital.lng },
            ],
            map,
            strokeColor: tokens.info,
            strokeOpacity: 0.7,
            strokeWeight: 4,
          });
          polylinesRef.current.push(fallbackLine);
        }
        onRouteComputed({
          travelMode,
          routes: [
            {
              summary: 'Estimated path (Routes API unavailable)',
              distanceText: `${selectedRanked.hospital.distanceKm ?? 3.2} km`,
              durationText: `${selectedRanked.hospital.etaMinutes ?? 14} min`,
              durationMinutes: selectedRanked.hospital.etaMinutes ?? 14,
            },
          ],
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [map, routesLib, mapsLib, selectedRanked, travelMode, userLocation.lat, userLocation.lng, onRouteComputed]);

  const handleUserDragEnd = async (e: google.maps.MapMouseEvent) => {
    const lat = e.latLng?.lat();
    const lng = e.latLng?.lng();
    if (lat == null || lng == null) return;
    let areaName: string | undefined;
    try {
      const resp = await fetch(`/api/maps/geocode?lat=${lat}&lng=${lng}`);
      if (resp.ok) {
        const json = (await resp.json()) as { areaName?: string };
        if (json.areaName) areaName = json.areaName;
      }
    } catch {
      // fallback to nearest area name inside setManualLocation
    }
    onUserPinMove(lat, lng, areaName);
  };

  return (
    <>
      {/* Draggable User Location Pin with Pulsing Dot */}
      <AdvancedMarker
        position={{ lat: userLocation.lat, lng: userLocation.lng }}
        draggable
        onDragEnd={handleUserDragEnd}
        title="Your location (drag pin to reposition)"
        zIndex={100}
      >
        <div className="relative flex items-center justify-center">
          <div className="w-5 h-5 rounded-full bg-info border-2 border-surface user-dot-pulse shadow-md" />
        </div>
      </AdvancedMarker>

      {/* InfoWindow for clicked hospital */}
      {selectedRanked && (
        <InfoWindow
          position={{ lat: selectedRanked.hospital.lat, lng: selectedRanked.hospital.lng }}
          onCloseClick={() => onSelectHospital('')}
          pixelOffset={[0, -28]}
        >
          <div className="max-w-[260px] p-1 space-y-2 text-body">
            <div>
              <div className="font-bold text-sm text-strong leading-snug">
                {selectedRanked.hospital.name}
              </div>
              <div className="text-[11px] text-muted">
                {selectedRanked.hospital.area} · {selectedRanked.hospital.type}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <TagBadge tone="care">Score {selectedRanked.score}/100</TagBadge>
              {selectedRanked.hospital.rating && (
                <TagBadge tone="info">{selectedRanked.hospital.rating}★ ({selectedRanked.hospital.reviewCount})</TagBadge>
              )}
              {selectedRanked.hospital.emergencyStatus === 'Confirmed 24x7' && (
                <TagBadge tone="emergency">24x7 ER</TagBadge>
              )}
            </div>

            <div className="text-xs text-strong font-medium tabular-nums">
              {selectedRanked.hospital.distanceKm} km · ~{estimateQuickAutoMinutes(userLocation, selectedRanked.hospital)} min by auto · ICU Free:{' '}
              {selectedRanked.hospital.beds.icuAvailable} (sim.)
            </div>

            <div className="flex items-center gap-1.5 pt-1">
              <Button size="sm" variant="care" onClick={() => onBookHospital(selectedRanked.hospital.id)}>
                Book Slot
              </Button>
              <a
                href={
                  selectedRanked.hospital.googleMapsUri ||
                  buildGoogleMapsDirectionsUrl(
                    selectedRanked.hospital.lat,
                    selectedRanked.hospital.lng,
                    selectedRanked.hospital.name
                  )
                }
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg border border-borderSoft text-[11px] font-semibold text-strong hover:bg-pageAlt"
              >
                Open Maps
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function GoogleMapView(props: GoogleMapViewProps) {
  const [centerReady] = useState(() => ({
    lat: props.userLocation.lat || PUNE_CENTER.lat,
    lng: props.userLocation.lng || PUNE_CENTER.lng,
  }));

  return (
    <APIProvider apiKey={props.apiKey}>
      <GoogleMap
        defaultCenter={centerReady}
        defaultZoom={12}
        mapId="DEMO_MAP_ID"
        colorScheme={props.mapDark ? 'DARK' : 'LIGHT'}
        gestureHandling="greedy"
        disableDefaultUI={false}
        streetViewControl
        fullscreenControl
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        className="w-full h-full"
      >
        <InnerGoogleMapContent {...props} />
      </GoogleMap>
    </APIProvider>
  );
}
