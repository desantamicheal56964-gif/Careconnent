import {
  METRO_AVG_WAIT_MIN,
  METRO_BASE_FARE_INR,
  METRO_FARE_PER_STOP_INR,
  METRO_MAX_FARE_INR,
  METRO_SPEED_MIN_PER_STOP,
  METRO_TRANSFER_PENALTY_MIN,
  PUNE_METRO_STATIONS,
  type PuneMetroStation,
} from '../data/puneMetro';
import { haversineKm } from '../lib/geo';
import type { Language } from '../types';

// ============================================================================
// Editable Travel Cost, Speed & Traffic Constants (Pune City Estimates)
// ============================================================================
export const AUTO_MIN_FARE_INR = 30;
export const AUTO_PER_KM_INR = 20;
export const AUTO_TRAFFIC_MULTIPLIER = 1.15;

export const CAB_MIN_FARE_INR = 80;
export const CAB_BASE_FARE_INR = 40;
export const CAB_PER_KM_INR = 14;
export const CAB_PICKUP_WAIT_MIN = 4;

export const BIKE_TAXI_MIN_FARE_INR = 25;
export const BIKE_TAXI_BASE_INR = 15;
export const BIKE_TAXI_PER_KM_INR = 8;
export const OWN_BIKE_FUEL_PER_KM_INR = 3;
export const BIKE_SPEED_MULTIPLIER = 0.9;

export const BUS_MIN_FARE_INR = 15;
export const BUS_MAX_FARE_INR = 25;
export const BUS_ROAD_MULTIPLIER = 1.6;
export const BUS_WAIT_MIN = 10;

export const HAVERSINE_ROAD_FACTOR = 1.35;
export const WALK_SPEED_KMH = 5;
export const CITY_ROAD_SPEED_KMH = 20;
export const PEAK_TRAFFIC_FACTOR = 1.4;
export const OSRM_TIMEOUT_MS = 4000;

export type TravelModeId = 'walk' | 'bike' | 'auto' | 'cab' | 'metro' | 'bus';

export interface GeoPoint {
  lat: number;
  lng: number;
  name?: string;
}

export interface RideBookingLinks {
  uberUrl: string;
  olaUrl: string;
  rapidoUrl: string;
  googleMapsUrl: string;
}

export interface TravelStep {
  id: string;
  kind: 'walk' | 'metro' | 'auto' | 'bike' | 'cab' | 'bus' | 'transfer';
  title: string;
  detail: string;
  durationMinutes: number;
  distanceMeters?: number;
  alternativeText?: string;
  bookingLinks?: RideBookingLinks;
}

export interface TravelOption {
  mode: TravelModeId;
  label: string;
  durationMinutes: number;
  distanceKm: number;
  costLabel: string;
  costMinInr: number;
  costMaxInr: number;
  secondaryCostNote?: string;
  isFastest: boolean;
  isCheapest: boolean;
  isPeakTraffic: boolean;
  isEstimated: boolean;
  isDoorToDoor: boolean;
  isWalkHeavy: boolean;
  steps: TravelStep[];
  note?: string;
  bookingLinks?: RideBookingLinks;
  googleMapsUrl: string;
  googleMapsLabel: string;
}

export interface MetroPlanResult {
  available: boolean;
  reason?: string;
  originStation?: PuneMetroStation;
  destStation?: PuneMetroStation;
  originWalkMeters?: number;
  destWalkMeters?: number;
  stops?: number;
  usesInterchange?: boolean;
  rideMinutes?: number;
  totalMinutes?: number;
  metroFareInr?: number;
  totalMinInr?: number;
  totalMaxInr?: number;
  steps: TravelStep[];
  googleMapsTransitUrl: string;
}

export interface TravelPlannerResult {
  options: TravelOption[];
  metroUnavailableReason?: string;
  isPeakTraffic: boolean;
  allEstimated: boolean;
}

interface OsrmRouteMetric {
  distanceMeters: number;
  durationSeconds: number;
  isEstimated: boolean;
}

const osrmCache = new Map<string, { ts: number; data: OsrmRouteMetric }>();
const OSRM_CACHE_TTL_MS = 10 * 60 * 1000;

export function getTrafficInfo(date = new Date()): { factor: number; isPeak: boolean } {
  const day = date.getDay(); // 0 = Sun, 1..5 = Mon..Fri
  const hour = date.getHours();
  const isWeekday = day >= 1 && day <= 5;
  const isPeak = isWeekday && ((hour >= 8 && hour <= 11) || (hour >= 17 && hour <= 20));
  return {
    factor: isPeak ? PEAK_TRAFFIC_FACTOR : 1.0,
    isPeak,
  };
}

export function buildGoogleMapsDirUrl(
  origin: GeoPoint,
  dest: GeoPoint,
  travelmode: 'driving' | 'walking' | 'bicycling' | 'transit'
): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat.toFixed(6)},${origin.lng.toFixed(
    6
  )}&destination=${dest.lat.toFixed(6)},${dest.lng.toFixed(6)}&travelmode=${travelmode}`;
}

export function buildRideBookingLinks(
  origin: GeoPoint,
  dest: GeoPoint,
  destName: string,
  travelmode: 'driving' | 'transit' = 'driving'
): RideBookingLinks {
  const encodedName = encodeURIComponent(destName || 'Hospital');
  return {
    uberUrl: `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=${dest.lat.toFixed(
      6
    )}&dropoff[longitude]=${dest.lng.toFixed(6)}&dropoff[nickname]=${encodedName}`,
    olaUrl: `https://book.olacabs.com/?drop_lat=${dest.lat.toFixed(6)}&drop_lng=${dest.lng.toFixed(
      6
    )}&drop_name=${encodedName}`,
    rapidoUrl: 'https://www.rapido.bike',
    googleMapsUrl: buildGoogleMapsDirUrl(origin, dest, travelmode),
  };
}

function buildHaversineFallback(origin: GeoPoint, dest: GeoPoint, profile: 'driving' | 'foot'): OsrmRouteMetric {
  const straightKm = Math.max(0.15, haversineKm(origin.lat, origin.lng, dest.lat, dest.lng));
  const roadKm = straightKm * HAVERSINE_ROAD_FACTOR;
  const speedKmh = profile === 'foot' ? WALK_SPEED_KMH : CITY_ROAD_SPEED_KMH;
  const durationSeconds = Math.max(60, Math.round((roadKm / speedKmh) * 3600));
  return {
    distanceMeters: Math.round(roadKm * 1000),
    durationSeconds,
    isEstimated: true,
  };
}

async function fetchOsrmMetric(
  origin: GeoPoint,
  dest: GeoPoint,
  profile: 'driving' | 'foot'
): Promise<OsrmRouteMetric> {
  const cacheKey = `${profile}:${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}->${dest.lat.toFixed(
    4
  )},${dest.lng.toFixed(4)}`;
  const cached = osrmCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < OSRM_CACHE_TTL_MS) {
    return cached.data;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS);

  try {
    const url = `https://router.project-osrm.org/route/v1/${profile}/${origin.lng.toFixed(
      6
    )},${origin.lat.toFixed(6)};${dest.lng.toFixed(6)},${dest.lat.toFixed(6)}?overview=false`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      return buildHaversineFallback(origin, dest, profile);
    }
    const json = (await res.json()) as {
      code?: string;
      routes?: Array<{ distance?: number; duration?: number }>;
    };
    const route = json.routes?.[0];
    if (!route || typeof route.distance !== 'number' || typeof route.duration !== 'number') {
      return buildHaversineFallback(origin, dest, profile);
    }
    const metric: OsrmRouteMetric = {
      distanceMeters: Math.max(50, Math.round(route.distance)),
      durationSeconds: Math.max(60, Math.round(route.duration)),
      isEstimated: false,
    };
    osrmCache.set(cacheKey, { ts: Date.now(), data: metric });
    return metric;
  } catch {
    clearTimeout(timer);
    return buildHaversineFallback(origin, dest, profile);
  }
}

function findNearestMetroStation(point: GeoPoint): { station: PuneMetroStation; distanceKm: number } {
  let best = PUNE_METRO_STATIONS[0];
  let minKm = Infinity;
  for (const st of PUNE_METRO_STATIONS) {
    const d = haversineKm(point.lat, point.lng, st.lat, st.lng);
    if (d < minKm) {
      minKm = d;
      best = st;
    }
  }
  return { station: best, distanceKm: minKm };
}

function formatWalkOrAutoLeg(
  km: number,
  fromName: string,
  toName: string,
  originPoint: GeoPoint,
  destPoint: GeoPoint,
  destLabel: string,
  legPrefix: 'access' | 'egress',
  lang: Language
): {
  step: TravelStep;
  walkMinutes: number;
  autoMinutes: number;
  autoFareInr: number;
  usesAutoByDefault: boolean;
} {
  const roadKm = Math.max(0.1, km * HAVERSINE_ROAD_FACTOR);
  const meters = Math.round(roadKm * 1000);
  const walkMinutes = Math.max(1, Math.round((roadKm / WALK_SPEED_KMH) * 60));
  const autoMinutes = Math.max(3, Math.round((roadKm / CITY_ROAD_SPEED_KMH) * 60 * AUTO_TRAFFIC_MULTIPLIER));
  const autoFareInr = Math.max(AUTO_MIN_FARE_INR, Math.round(roadKm * AUTO_PER_KM_INR));
  const needsAutoChoice = meters >= 800;

  if (!needsAutoChoice) {
    const title =
      lang === 'hi'
        ? legPrefix === 'access'
          ? `${toName} मेट्रो तक पैदल चलें`
          : `${fromName} मेट्रो से ${toName} तक पैदल चलें`
        : lang === 'mr'
        ? legPrefix === 'access'
          ? `${toName} मेट्रोपर्यंत चालत जा`
          : `${fromName} मेट्रोपासून ${toName} पर्यंत चालत जा`
        : legPrefix === 'access'
        ? `Walk ${walkMinutes} min (${meters} m) to ${toName} Metro`
        : `From ${fromName} Metro to ${toName}: walk ${walkMinutes} min (${meters} m)`;

    const detail =
      lang === 'hi'
        ? `लगभग ${walkMinutes} मिनट (${meters} मी.) पैदल`
        : lang === 'mr'
        ? `अंदाजे ${walkMinutes} मिनिटे (${meters} मी.) पायी`
        : `Short ${meters} m walk (${walkMinutes} min)`;

    return {
      step: {
        id: `${legPrefix}_walk`,
        kind: 'walk',
        title,
        detail,
        durationMinutes: walkMinutes,
        distanceMeters: meters,
      },
      walkMinutes,
      autoMinutes,
      autoFareInr,
      usesAutoByDefault: false,
    };
  }

  const bookingLinks = buildRideBookingLinks(originPoint, destPoint, destLabel, 'driving');
  const title =
    lang === 'hi'
      ? legPrefix === 'access'
        ? `${toName} मेट्रो: पैदल या ऑटो (${meters} मी.)`
        : `${fromName} मेट्रो से ${toName} तक: ऑटो या पैदल`
      : lang === 'mr'
      ? legPrefix === 'access'
        ? `${toName} मेट्रो: पायी किंवा रिक्षा (${meters} मी.)`
        : `${fromName} मेट्रो ते ${toName}: रिक्षा किंवा पायी`
      : legPrefix === 'access'
      ? `Reach ${toName} Metro (${(meters / 1000).toFixed(1)} km)`
      : `From ${fromName} Metro to ${toName} (${(meters / 1000).toFixed(1)} km)`;

  const detail =
    lang === 'hi'
      ? `ऑटो लगभग ${autoMinutes} मिनट (अनुमानित ₹${autoFareInr}) या पैदल ${walkMinutes} मिनट`
      : lang === 'mr'
      ? `रिक्षा अंदाजे ${autoMinutes} मिनिटे (अंदाजे ₹${autoFareInr}) किंवा पायी ${walkMinutes} मिनिटे`
      : legPrefix === 'access'
      ? `Walk ${walkMinutes} min, or book an auto (~${autoMinutes} min, approx. ₹${autoFareInr})`
      : `Book an auto (~${autoMinutes} min, approx. ₹${autoFareInr}) or walk ${walkMinutes} min (${meters} m)`;

  return {
    step: {
      id: `${legPrefix}_auto_or_walk`,
      kind: 'auto',
      title,
      detail,
      durationMinutes: autoMinutes,
      distanceMeters: meters,
      alternativeText: `Walk ${walkMinutes} min (${meters} m)`,
      bookingLinks,
    },
    walkMinutes,
    autoMinutes,
    autoFareInr,
    usesAutoByDefault: true,
  };
}

export function planMetroRoute(
  origin: GeoPoint,
  destination: GeoPoint,
  hospitalName = 'Hospital',
  lang: Language = 'en'
): MetroPlanResult {
  const nearestOrigin = findNearestMetroStation(origin);
  const nearestDest = findNearestMetroStation(destination);
  const googleMapsTransitUrl = buildGoogleMapsDirUrl(origin, destination, 'transit');

  const originWalkKm = nearestOrigin.distanceKm;
  const destWalkKm = nearestDest.distanceKm;

  if (
    originWalkKm >= 2.5 ||
    destWalkKm >= 2.5 ||
    nearestOrigin.station.name === nearestDest.station.name
  ) {
    return {
      available: false,
      reason: 'No metro nearby for this trip.',
      originStation: nearestOrigin.station,
      destStation: nearestDest.station,
      originWalkMeters: Math.round(originWalkKm * 1000),
      destWalkMeters: Math.round(destWalkKm * 1000),
      steps: [],
      googleMapsTransitUrl,
    };
  }

  const originSt = nearestOrigin.station;
  const destSt = nearestDest.station;

  let stops = 0;
  let usesInterchange = false;
  if (originSt.line === destSt.line) {
    stops = Math.abs(originSt.orderIndex - destSt.orderIndex);
  } else {
    usesInterchange = true;
    const originCivil = PUNE_METRO_STATIONS.find(
      (s) => s.line === originSt.line && s.name === 'Civil Court'
    )!;
    const destCivil = PUNE_METRO_STATIONS.find(
      (s) => s.line === destSt.line && s.name === 'Civil Court'
    )!;
    stops =
      Math.abs(originSt.orderIndex - originCivil.orderIndex) +
      Math.abs(destCivil.orderIndex - destSt.orderIndex);
  }

  const rideMinutes = Math.max(
    3,
    Math.round(stops * METRO_SPEED_MIN_PER_STOP) + (usesInterchange ? METRO_TRANSFER_PENALTY_MIN : 0)
  );
  const metroFareInr = Math.min(METRO_MAX_FARE_INR, METRO_BASE_FARE_INR + METRO_FARE_PER_STOP_INR * stops);

  const access = formatWalkOrAutoLeg(
    originWalkKm,
    origin.name || 'Your location',
    originSt.name,
    origin,
    { lat: originSt.lat, lng: originSt.lng, name: `${originSt.name} Metro` },
    `${originSt.name} Metro Station`,
    'access',
    lang
  );

  const egress = formatWalkOrAutoLeg(
    destWalkKm,
    destSt.name,
    hospitalName,
    { lat: destSt.lat, lng: destSt.lng, name: `${destSt.name} Metro` },
    destination,
    hospitalName,
    'egress',
    lang
  );

  const lineDesc = usesInterchange
    ? `${originSt.lineName} → ${destSt.lineName}`
    : originSt.lineName;

  const metroRideTitle =
    lang === 'hi'
      ? `${originSt.name} से ${destSt.name} तक मेट्रो (${stops} स्टॉप)`
      : lang === 'mr'
      ? `${originSt.name} ते ${destSt.name} मेट्रो (${stops} थांबे)`
      : `Ride ${lineDesc} from ${originSt.name} to ${destSt.name}`;

  const metroRideDetail =
    lang === 'hi'
      ? `${stops} स्टॉप, लगभग ${rideMinutes} मिनट (+${METRO_AVG_WAIT_MIN} मिनट ट्रेन इंतज़ार), किराया अनुमानित ₹${metroFareInr}${
          usesInterchange ? ' (सिविल कोर्ट पर बदलें)' : ''
        }`
      : lang === 'mr'
      ? `${stops} थांबे, अंदाजे ${rideMinutes} मिनिटे (+${METRO_AVG_WAIT_MIN} मि. ट्रेन प्रतीक्षा), तिकीट अंदाजे ₹${metroFareInr}${
          usesInterchange ? ' (सिव्हिल कोर्ट येथे बदला)' : ''
        }`
      : `${stops} stops, about ${rideMinutes} min (+${METRO_AVG_WAIT_MIN} min train wait), fare approx. ₹${metroFareInr}${
          usesInterchange ? ' — change at Civil Court' : ''
        }`;

  const metroStep: TravelStep = {
    id: 'metro_ride',
    kind: usesInterchange ? 'transfer' : 'metro',
    title: metroRideTitle,
    detail: metroRideDetail,
    durationMinutes: rideMinutes + METRO_AVG_WAIT_MIN,
  };

  const totalMinutes = access.step.durationMinutes + rideMinutes + METRO_AVG_WAIT_MIN + egress.step.durationMinutes;
  const totalMinInr = metroFareInr;
  const totalMaxInr =
    metroFareInr +
    (access.usesAutoByDefault ? access.autoFareInr : 0) +
    (egress.usesAutoByDefault ? egress.autoFareInr : 0);

  return {
    available: true,
    originStation: originSt,
    destStation: destSt,
    originWalkMeters: Math.round(originWalkKm * HAVERSINE_ROAD_FACTOR * 1000),
    destWalkMeters: Math.round(destWalkKm * HAVERSINE_ROAD_FACTOR * 1000),
    stops,
    usesInterchange,
    rideMinutes,
    totalMinutes,
    metroFareInr,
    totalMinInr,
    totalMaxInr,
    steps: [access.step, metroStep, egress.step],
    googleMapsTransitUrl,
  };
}

export async function getTravelOptions(
  origin: GeoPoint,
  destination: GeoPoint,
  opts?: { hospitalName?: string; language?: Language; includeBusAlways?: boolean }
): Promise<TravelPlannerResult> {
  const hospitalName = opts?.hospitalName || destination.name || 'Hospital';
  const lang = opts?.language ?? 'en';
  const { factor: trafficFactor, isPeak: isPeakTraffic } = getTrafficInfo();

  const [drivingMetric, footMetric] = await Promise.all([
    fetchOsrmMetric(origin, destination, 'driving'),
    fetchOsrmMetric(origin, destination, 'foot'),
  ]);

  const roadKm = Math.max(0.2, Number((drivingMetric.distanceMeters / 1000).toFixed(1)));
  const walkKm = Math.max(0.2, Number((footMetric.distanceMeters / 1000).toFixed(1)));

  const baseDriveMin = Math.max(2, drivingMetric.durationSeconds / 60);
  const walkMinutes = Math.max(2, Math.round(footMetric.durationSeconds / 60));

  const bikeMinutes = Math.max(2, Math.round(baseDriveMin * BIKE_SPEED_MULTIPLIER * trafficFactor));
  const autoMinutes = Math.max(3, Math.round(baseDriveMin * AUTO_TRAFFIC_MULTIPLIER * trafficFactor));
  const cabMinutes = Math.max(4, Math.round(baseDriveMin * trafficFactor) + CAB_PICKUP_WAIT_MIN);
  const busMinutes = Math.max(10, Math.round(baseDriveMin * BUS_ROAD_MULTIPLIER * trafficFactor) + BUS_WAIT_MIN);

  const autoFare = Math.max(AUTO_MIN_FARE_INR, Math.round(roadKm * AUTO_PER_KM_INR));
  const cabFare = Math.max(CAB_MIN_FARE_INR, Math.round(roadKm * CAB_PER_KM_INR + CAB_BASE_FARE_INR));
  const bikeTaxiFare = Math.max(BIKE_TAXI_MIN_FARE_INR, Math.round(roadKm * BIKE_TAXI_PER_KM_INR + BIKE_TAXI_BASE_INR));
  const ownBikeFuel = Math.max(5, Math.round(roadKm * OWN_BIKE_FUEL_PER_KM_INR));

  const driveBooking = buildRideBookingLinks(origin, destination, hospitalName, 'driving');
  const walkUrl = buildGoogleMapsDirUrl(origin, destination, 'walking');
  const bikeUrl = buildGoogleMapsDirUrl(origin, destination, 'bicycling');
  const transitUrl = buildGoogleMapsDirUrl(origin, destination, 'transit');

  const metroPlan = planMetroRoute(origin, destination, hospitalName, lang);

  const options: TravelOption[] = [
    {
      mode: 'walk',
      label: lang === 'hi' ? 'पैदल' : lang === 'mr' ? 'पायी' : 'Walk',
      durationMinutes: walkMinutes,
      distanceKm: walkKm,
      costLabel: lang === 'hi' ? 'मुफ़्त' : lang === 'mr' ? 'मोफत' : 'Free',
      costMinInr: 0,
      costMaxInr: 0,
      isFastest: false,
      isCheapest: true,
      isPeakTraffic: false,
      isEstimated: footMetric.isEstimated,
      isDoorToDoor: true,
      isWalkHeavy: walkKm > 1.2,
      googleMapsUrl: walkUrl,
      googleMapsLabel: 'Open in Google Maps (walking)',
      steps: [
        {
          id: 'walk_direct',
          kind: 'walk',
          title:
            lang === 'hi'
              ? `${hospitalName} तक पैदल चलें`
              : lang === 'mr'
              ? `${hospitalName} पर्यंत पायी जा`
              : `Walk to ${hospitalName}`,
          detail: `${walkKm} km · ~${walkMinutes} min at ~${WALK_SPEED_KMH} km/h`,
          durationMinutes: walkMinutes,
          distanceMeters: footMetric.distanceMeters,
        },
      ],
    },
    {
      mode: 'bike',
      label: lang === 'hi' ? 'बाइक / स्कूटर' : lang === 'mr' ? 'दुचाकी / स्कूटर' : 'Bike / Scooter',
      durationMinutes: bikeMinutes,
      distanceKm: roadKm,
      costLabel: `approx. ₹${bikeTaxiFare}`,
      costMinInr: ownBikeFuel,
      costMaxInr: bikeTaxiFare,
      secondaryCostNote: `Own bike fuel approx. ₹${ownBikeFuel}`,
      isFastest: false,
      isCheapest: false,
      isPeakTraffic,
      isEstimated: drivingMetric.isEstimated,
      isDoorToDoor: true,
      isWalkHeavy: false,
      bookingLinks: driveBooking,
      googleMapsUrl: bikeUrl,
      googleMapsLabel: 'Open in Google Maps (bicycling)',
      steps: [
        {
          id: 'bike_ride',
          kind: 'bike',
          title: `Ride two-wheeler / bike taxi to ${hospitalName}`,
          detail: `${roadKm} km · ~${bikeMinutes} min (bike taxi approx. ₹${bikeTaxiFare}, own fuel approx. ₹${ownBikeFuel})`,
          durationMinutes: bikeMinutes,
          distanceMeters: drivingMetric.distanceMeters,
          bookingLinks: driveBooking,
        },
      ],
    },
    {
      mode: 'auto',
      label: lang === 'hi' ? 'ऑटो-रिक्शा' : lang === 'mr' ? 'ऑटो-रिक्षा' : 'Auto-rickshaw',
      durationMinutes: autoMinutes,
      distanceKm: roadKm,
      costLabel: `approx. ₹${autoFare}`,
      costMinInr: autoFare,
      costMaxInr: autoFare,
      isFastest: false,
      isCheapest: false,
      isPeakTraffic,
      isEstimated: drivingMetric.isEstimated,
      isDoorToDoor: true,
      isWalkHeavy: false,
      bookingLinks: driveBooking,
      googleMapsUrl: driveBooking.googleMapsUrl,
      googleMapsLabel: 'Open in Google Maps (driving)',
      steps: [
        {
          id: 'auto_ride',
          kind: 'auto',
          title: `Auto-rickshaw to ${hospitalName}`,
          detail: `${roadKm} km · ~${autoMinutes} min · approx. ₹${autoFare}`,
          durationMinutes: autoMinutes,
          distanceMeters: drivingMetric.distanceMeters,
          bookingLinks: driveBooking,
        },
      ],
    },
    {
      mode: 'cab',
      label: lang === 'hi' ? 'कैब / कार' : lang === 'mr' ? 'कॅब / कार' : 'Cab / Car',
      durationMinutes: cabMinutes,
      distanceKm: roadKm,
      costLabel: `approx. ₹${cabFare}`,
      costMinInr: cabFare,
      costMaxInr: cabFare,
      secondaryCostNote: `Includes ~${CAB_PICKUP_WAIT_MIN} min pickup wait`,
      isFastest: false,
      isCheapest: false,
      isPeakTraffic,
      isEstimated: drivingMetric.isEstimated,
      isDoorToDoor: true,
      isWalkHeavy: false,
      bookingLinks: driveBooking,
      googleMapsUrl: driveBooking.googleMapsUrl,
      googleMapsLabel: 'Open in Google Maps (driving)',
      steps: [
        {
          id: 'cab_wait',
          kind: 'cab',
          title: `Pickup wait (~${CAB_PICKUP_WAIT_MIN} min)`,
          detail: 'Typical Pune cab arrival window',
          durationMinutes: CAB_PICKUP_WAIT_MIN,
        },
        {
          id: 'cab_drive',
          kind: 'cab',
          title: `Drive to ${hospitalName}`,
          detail: `${roadKm} km · ~${cabMinutes - CAB_PICKUP_WAIT_MIN} min · approx. ₹${cabFare}`,
          durationMinutes: Math.max(2, cabMinutes - CAB_PICKUP_WAIT_MIN),
          distanceMeters: drivingMetric.distanceMeters,
          bookingLinks: driveBooking,
        },
      ],
    },
  ];

  if (metroPlan.available && metroPlan.totalMinutes != null) {
    const costLabel =
      metroPlan.totalMinInr === metroPlan.totalMaxInr
        ? `approx. ₹${metroPlan.totalMinInr}`
        : `approx. ₹${metroPlan.totalMinInr}–₹${metroPlan.totalMaxInr}`;
    options.push({
      mode: 'metro',
      label: lang === 'hi' ? 'पुणे मेट्रो' : lang === 'mr' ? 'पुणे मेट्रो' : 'Pune Metro',
      durationMinutes: metroPlan.totalMinutes,
      distanceKm: roadKm,
      costLabel,
      costMinInr: metroPlan.totalMinInr ?? 10,
      costMaxInr: metroPlan.totalMaxInr ?? 35,
      isFastest: false,
      isCheapest: false,
      isPeakTraffic: false,
      isEstimated: true,
      isDoorToDoor: false,
      isWalkHeavy: true,
      steps: metroPlan.steps,
      note: `${metroPlan.originStation?.name} → ${metroPlan.destStation?.name} (${metroPlan.stops} stops)`,
      googleMapsUrl: metroPlan.googleMapsTransitUrl,
      googleMapsLabel: 'Open in Google Maps (transit)',
    });
  }

  // Bus (PMPML): always include when metro isn't suitable, or if caller requests it for filter tab completeness
  if (!metroPlan.available || opts?.includeBusAlways) {
    options.push({
      mode: 'bus',
      label: lang === 'hi' ? 'सिटी बस (PMPML)' : lang === 'mr' ? 'सिटी बस (PMPML)' : 'City bus (PMPML)',
      durationMinutes: busMinutes,
      distanceKm: roadKm,
      costLabel: `approx. ₹${BUS_MIN_FARE_INR}–₹${BUS_MAX_FARE_INR}`,
      costMinInr: BUS_MIN_FARE_INR,
      costMaxInr: BUS_MAX_FARE_INR,
      isFastest: false,
      isCheapest: false,
      isPeakTraffic,
      isEstimated: true,
      isDoorToDoor: false,
      isWalkHeavy: true,
      note: 'Estimate only. Check the PMPML app or Google Maps for exact routes and timings.',
      googleMapsUrl: transitUrl,
      googleMapsLabel: 'Open in Google Maps (transit)',
      steps: [
        {
          id: 'bus_wait',
          kind: 'bus',
          title: `Wait at nearest PMPML bus stop (~${BUS_WAIT_MIN} min)`,
          detail: 'Check PMPML app or Google Maps Transit for live bus arrival.',
          durationMinutes: BUS_WAIT_MIN,
        },
        {
          id: 'bus_ride',
          kind: 'bus',
          title: `Bus towards ${hospitalName}`,
          detail: `${roadKm} km · ~${busMinutes - BUS_WAIT_MIN} min · approx. ₹${BUS_MIN_FARE_INR}–₹${BUS_MAX_FARE_INR}`,
          durationMinutes: Math.max(5, busMinutes - BUS_WAIT_MIN),
          distanceMeters: drivingMetric.distanceMeters,
        },
      ],
    });
  }

  // Sort fastest first
  options.sort((a, b) => a.durationMinutes - b.durationMinutes);

  if (options.length > 0) {
    const minDur = Math.min(...options.map((o) => o.durationMinutes));
    const minCost = Math.min(...options.map((o) => o.costMinInr));
    options.forEach((opt) => {
      opt.isFastest = opt.durationMinutes === minDur;
      opt.isCheapest = opt.costMinInr === minCost;
    });
  }

  return {
    options,
    metroUnavailableReason: metroPlan.available ? undefined : metroPlan.reason,
    isPeakTraffic,
    allEstimated: drivingMetric.isEstimated && footMetric.isEstimated,
  };
}

export function estimateQuickAutoMinutes(origin: GeoPoint, dest: GeoPoint): number {
  const straightKm = Math.max(0.2, haversineKm(origin.lat, origin.lng, dest.lat, dest.lng));
  const roadKm = straightKm * HAVERSINE_ROAD_FACTOR;
  const { factor } = getTrafficInfo();
  const baseMin = (roadKm / CITY_ROAD_SPEED_KMH) * 60;
  return Math.max(4, Math.round(baseMin * AUTO_TRAFFIC_MULTIPLIER * factor));
}

export function estimateQuickFastestRoadMinutes(origin: GeoPoint, dest: GeoPoint): number {
  const straightKm = Math.max(0.2, haversineKm(origin.lat, origin.lng, dest.lat, dest.lng));
  const roadKm = straightKm * HAVERSINE_ROAD_FACTOR;
  const { factor } = getTrafficInfo();
  const baseMin = (roadKm / CITY_ROAD_SPEED_KMH) * 60;
  return Math.max(3, Math.round(baseMin * BIKE_SPEED_MULTIPLIER * factor));
}

export function computeLeaveByTime(
  appointmentTime: string,
  travelMinutes: number,
  bufferMinutes = 15
): { hhmm24: string; display12: string } | null {
  if (!appointmentTime) return null;
  const trimmed = appointmentTime.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return null;

  let hours = Number(match[1]);
  const mins = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();

  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;

  const totalApptMins = hours * 60 + mins;
  const leaveMinsRaw = totalApptMins - travelMinutes - bufferMinutes;
  const wrapped = ((leaveMinsRaw % 1440) + 1440) % 1440;

  const outH = Math.floor(wrapped / 60);
  const outM = wrapped % 60;
  const hhmm24 = `${String(outH).padStart(2, '0')}:${String(outM).padStart(2, '0')}`;

  const h12 = outH % 12 === 0 ? 12 : outH % 12;
  const ampm = outH >= 12 ? 'PM' : 'AM';
  const display12 = `${String(h12).padStart(2, '0')}:${String(outM).padStart(2, '0')} ${ampm}`;

  return { hhmm24, display12 };
}
