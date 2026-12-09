export interface PuneAreaPreset {
  name: string;
  lat: number;
  lng: number;
}

export const PUNE_CENTER = { lat: 18.5204, lng: 73.8567, areaName: 'Shivajinagar / Pune Centre' };

export const PUNE_AREA_PRESETS: PuneAreaPreset[] = [
  { name: 'Hadapsar', lat: 18.5089, lng: 73.9259 },
  { name: 'Shivajinagar', lat: 18.5308, lng: 73.8475 },
  { name: 'Kothrud', lat: 18.5074, lng: 73.8077 },
  { name: 'Baner', lat: 18.5590, lng: 73.7868 },
  { name: 'Wakad', lat: 18.5987, lng: 73.7688 },
  { name: 'Pimpri-Chinchwad', lat: 18.6298, lng: 73.7997 },
  { name: 'Kharadi', lat: 18.5515, lng: 73.9348 },
  { name: 'Katraj', lat: 18.4529, lng: 73.8552 },
  { name: 'Viman Nagar', lat: 18.5679, lng: 73.9143 },
  { name: 'Hinjewadi', lat: 18.5913, lng: 73.7389 },
  { name: 'Aundh', lat: 18.5580, lng: 73.8075 },
  { name: 'Camp / Sassoon Road', lat: 18.5246, lng: 73.8742 },
  { name: 'Erandwane / Deccan', lat: 18.5089, lng: 73.8315 },
  { name: 'Kondhwa', lat: 18.4771, lng: 73.8907 },
  { name: 'Wanowrie', lat: 18.4945, lng: 73.9027 },
  { name: 'Swargate', lat: 18.5018, lng: 73.8636 },
  { name: 'Wagholi', lat: 18.5808, lng: 73.9787 },
  { name: 'Warje', lat: 18.4865, lng: 73.8012 },
  { name: 'Dhanori / Lohegaon', lat: 18.5944, lng: 73.9038 },
];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateCityEtaMinutes(distanceKm: number, trafficFactor = 1.0): number {
  // Average Pune speed ~22 km/h adjusted by time-of-day traffic factor
  const hour = new Date().getHours();
  const isPeak = (hour >= 9 && hour <= 11) || (hour >= 17 && hour <= 21);
  const effectiveSpeedKmh = (isPeak ? 17 : 24) / Math.max(0.6, trafficFactor);
  const mins = Math.round((distanceKm / effectiveSpeedKmh) * 60) + 2;
  return Math.max(3, mins);
}

export function findNearestAreaName(lat: number, lng: number): string {
  let best = PUNE_AREA_PRESETS[0];
  let minD = Infinity;
  for (const area of PUNE_AREA_PRESETS) {
    const d = haversineKm(lat, lng, area.lat, area.lng);
    if (d < minD) {
      minD = d;
      best = area;
    }
  }
  return best.name;
}
