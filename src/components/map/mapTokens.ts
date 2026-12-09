import type { HospitalType } from '../../types';

export function getMapCssTokens() {
  if (typeof window === 'undefined') {
    return {
      nav: 'rgb(11, 31, 58)',
      info: 'rgb(2, 132, 199)',
      care: 'rgb(21, 128, 61)',
      careBright: 'rgb(34, 197, 94)',
      emergency: 'rgb(220, 38, 38)',
      surface: 'rgb(255, 255, 255)',
      muted: 'rgb(148, 163, 184)',
    };
  }
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string, fb: string) => styles.getPropertyValue(name).trim() || fb;
  return {
    nav: read('--nav-bg', 'rgb(11, 31, 58)'),
    info: read('--info', 'rgb(2, 132, 199)'),
    care: read('--care', 'rgb(21, 128, 61)'),
    careBright: read('--care-bright', 'rgb(34, 197, 94)'),
    emergency: read('--emergency', 'rgb(220, 38, 38)'),
    surface: read('--bg-surface', 'rgb(255, 255, 255)'),
    muted: read('--slate-muted', 'rgb(148, 163, 184)'),
  };
}

export function getHospitalMarkerColor(type: HospitalType, tokens: ReturnType<typeof getMapCssTokens>): string {
  if (type === 'Government') return tokens.nav;
  if (type === 'Trust/Charitable') return tokens.care;
  return tokens.info;
}

export function buildStreetViewStaticUrl(lat: number, lng: number): string | null {
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!key) return null;
  return `https://maps.googleapis.com/maps/api/streetview?size=800x420&location=${lat},${lng}&fov=85&pitch=5&key=${encodeURIComponent(key)}`;
}

export function buildGoogleMapsDirectionsUrl(lat: number, lng: number, name?: string): string {
  const dest = name ? `${lat},${lng}` : `${lat},${lng}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}
