import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { RankedHospital, UserLocation } from '../../types';
import { getHospitalMarkerColor, getMapCssTokens, buildGoogleMapsDirectionsUrl } from './mapTokens';
import type { RouteSummary } from './GoogleMapView';
import { estimateQuickAutoMinutes } from '../../services/travel';

interface LeafletFallbackMapProps {
  hospitals: RankedHospital[];
  userLocation: UserLocation;
  selectedId: string | null;
  hoveredId: string | null;
  onSelectHospital: (id: string) => void;
  onUserPinMove: (lat: number, lng: number, areaName?: string) => void;
  onBookHospital: (id: string) => void;
  onCenterChanged: (lat: number, lng: number) => void;
  radiusKm: number;
  mapDark: boolean;
  travelMode: 'DRIVING' | 'WALKING' | 'TRANSIT';
  onRouteComputed: (summary: RouteSummary | null) => void;
  focusTrigger: number;
}

export function LeafletFallbackMap({
  hospitals,
  userLocation,
  selectedId,
  hoveredId,
  onSelectHospital,
  onUserPinMove,
  onBookHospital,
  onCenterChanged,
  radiusKm,
  mapDark,
  travelMode,
  onRouteComputed,
  focusTrigger,
}: LeafletFallbackMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [userLocation.lat, userLocation.lng],
      zoom: 12,
      zoomControl: true,
    });
    mapRef.current = map;
    markersLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);

    map.on('moveend', () => {
      const c = map.getCenter();
      onCenterChanged(c.lat, c.lng);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Tile layer switch (OSM standard vs CARTO Dark)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const url = mapDark
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    const attribution = mapDark
      ? '&copy; OpenStreetMap &copy; CARTO'
      : '&copy; OpenStreetMap contributors';
    tileLayerRef.current = L.tileLayer(url, { attribution, maxZoom: 19 }).addTo(map);
  }, [mapDark]);

  // Focus user location or fitBounds around origin -> destination path
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const selected = hospitals.find((h) => h.hospital.id === selectedId);
    if (selected) {
      const bounds = L.latLngBounds(
        [userLocation.lat, userLocation.lng],
        [selected.hospital.lat, selected.hospital.lng]
      );
      map.fitBounds(bounds, { padding: [64, 64], maxZoom: 15, animate: true });
      return;
    }
    if (focusTrigger > 0) {
      map.setView([userLocation.lat, userLocation.lng], 13, { animate: true });
    } else {
      map.panTo([userLocation.lat, userLocation.lng]);
    }
  }, [hospitals, selectedId, userLocation.lat, userLocation.lng, focusTrigger]);

  // User location dot + draggable marker + radius circle
  useEffect(() => {
    const layer = userLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    const tokens = getMapCssTokens();

    L.circle([userLocation.lat, userLocation.lng], {
      radius: radiusKm * 1000,
      color: tokens.info,
      weight: 1.5,
      opacity: 0.5,
      fillColor: tokens.info,
      fillOpacity: 0.06,
    }).addTo(layer);

    const userIcon = L.divIcon({
      className: 'custom-user-dot',
      html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;"><div style="width:18px;height:18px;border-radius:9999px;background:${tokens.info};border:3px solid ${tokens.surface};box-shadow:0 0 0 6px rgba(2,132,199,0.28);"></div></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    const userMarker = L.marker([userLocation.lat, userLocation.lng], {
      icon: userIcon,
      draggable: true,
      title: 'Your current location (drag to move)',
    }).addTo(layer);

    userMarker.bindTooltip('You are here', { direction: 'top', offset: [0, -10] });

    userMarker.on('dragend', () => {
      const pos = userMarker.getLatLng();
      onUserPinMove(pos.lat, pos.lng);
    });
  }, [userLocation.lat, userLocation.lng, radiusKm, onUserPinMove]);

  // Hospital Markers (top 140 filtered hospitals)
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    const tokens = getMapCssTokens();

    const visibleSlice = hospitals.slice(0, 140);
    for (const item of visibleSlice) {
      const isTop1 = item.rank === 1 && !item.excluded;
      const isSelected = item.hospital.id === selectedId;
      const isHovered = item.hospital.id === hoveredId;
      const color = isTop1 ? tokens.careBright : getHospitalMarkerColor(item.hospital.type, tokens);
      const size = isTop1 ? 34 : isSelected || isHovered ? 28 : 22;

      const erBadge =
        item.hospital.emergencyStatus === 'Confirmed 24x7'
          ? `<span style="position:absolute;top:-4px;right:-4px;width:12px;height:12px;border-radius:9999px;background:${tokens.emergency};color:${tokens.surface};font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;border:1px solid ${tokens.surface};">+</span>`
          : '';

      const icon = L.divIcon({
        className: 'swasthpune-leaflet-pin',
        html: `<div style="position:relative;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid ${tokens.surface};color:${tokens.surface};font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.28);">${
          isTop1 ? '#1' : item.rank <= 9 ? item.rank : 'H'
        }${erBadge}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const marker = L.marker([item.hospital.lat, item.hospital.lng], {
        icon,
        zIndexOffset: isTop1 ? 500 : isSelected ? 400 : isHovered ? 300 : 10,
      }).addTo(layer);

      marker.on('click', () => {
        onSelectHospital(item.hospital.id);
      });

      if (isSelected) {
        const container = document.createElement('div');
        container.style.minWidth = '210px';
        const autoMins = estimateQuickAutoMinutes(userLocation, item.hospital);
        container.innerHTML = `
          <div style="font-weight:700;font-size:13px;margin-bottom:2px;">${item.hospital.name}</div>
          <div style="font-size:11px;opacity:0.8;margin-bottom:6px;">${item.hospital.area} · ${item.hospital.type}</div>
          <div style="font-size:11px;font-weight:600;margin-bottom:8px;">${item.hospital.distanceKm} km · ~${autoMins} min by auto</div>
        `;
        const btnRow = document.createElement('div');
        btnRow.style.display = 'flex';
        btnRow.style.gap = '6px';

        const bookBtn = document.createElement('button');
        bookBtn.textContent = 'Book Visit / Bed';
        bookBtn.style.cssText = `background:${tokens.care};color:${tokens.surface};border:none;border-radius:6px;padding:4px 10px;font-size:11px;font-weight:600;cursor:pointer;`;
        bookBtn.onclick = () => onBookHospital(item.hospital.id);

        const dirLink = document.createElement('a');
        dirLink.textContent = 'Google Maps';
        dirLink.href =
          item.hospital.googleMapsUri ||
          buildGoogleMapsDirectionsUrl(item.hospital.lat, item.hospital.lng, item.hospital.name);
        dirLink.target = '_blank';
        dirLink.rel = 'noopener noreferrer';
        dirLink.style.cssText = `border:1px solid ${tokens.muted};border-radius:6px;padding:4px 8px;font-size:11px;text-decoration:none;color:inherit;`;

        btnRow.appendChild(bookBtn);
        btnRow.appendChild(dirLink);
        container.appendChild(btnRow);

        marker.bindPopup(container).openPopup();
      }
    }
  }, [hospitals, selectedId, hoveredId, onSelectHospital, onBookHospital]);

  // Draw crisp two-layer path from user's location to chosen hospital
  useEffect(() => {
    const layer = routeLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    const selected = hospitals.find((h) => h.hospital.id === selectedId);
    if (!selected) {
      onRouteComputed(null);
      return;
    }
    const tokens = getMapCssTokens();
    const coords: [number, number][] = [
      [userLocation.lat, userLocation.lng],
      [selected.hospital.lat, selected.hospital.lng],
    ];

    // White halo for high contrast on sky/road tiles
    L.polyline(coords, {
      color: tokens.surface,
      weight: 8,
      opacity: 0.85,
    }).addTo(layer);

    L.polyline(coords, {
      color: tokens.info,
      weight: 4.5,
      opacity: 0.95,
      dashArray: travelMode === 'WALKING' ? '7 7' : undefined,
    }).addTo(layer);

    const speedFactor = travelMode === 'WALKING' ? 4.2 : travelMode === 'TRANSIT' ? 1.3 : 1;
    const estMins = Math.max(2, Math.round((selected.hospital.etaMinutes ?? 12) * speedFactor));
    onRouteComputed({
      travelMode,
      routes: [
        {
          summary: `${userLocation.areaName} → ${selected.hospital.name}`,
          distanceText: `${selected.hospital.distanceKm ?? 3.2} km`,
          durationText: `${estMins} min`,
          durationMinutes: estMins,
        },
      ],
    });
  }, [hospitals, selectedId, userLocation.lat, userLocation.lng, userLocation.areaName, travelMode, onRouteComputed]);

  return <div ref={containerRef} className="w-full h-full" aria-label="Pune Hospitals Interactive Map (OpenStreetMap)" />;
}

