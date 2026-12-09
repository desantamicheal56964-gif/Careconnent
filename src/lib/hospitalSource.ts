import snapshotRaw from '../data/puneHospitals.json';
import type {
  Hospital,
  HospitalBloodStock,
  RealHospitalRecord,
} from '../types';
import { deriveBedSummaryFromLayout, generateFacilityLayout, inferHospitalSizeTier } from './layout/generator';
import { idbCacheGet, idbCacheSet, safeLocalGet, safeLocalSet } from './storage';

const USER_REPORTED_KEY = 'swasthpune_reported_hospitals_v1';
const LIVE_PLACES_CACHE_KEY = 'places_pune_live_v1';

interface SnapshotFile {
  generatedAt: string;
  coverage: string;
  sources: string[];
  count: number;
  hospitals: RealHospitalRecord[];
}

const snapshot = snapshotRaw as unknown as SnapshotFile;

function hashInt(str: string): number {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = (h * 33) ^ str.charCodeAt(i);
  }
  return Math.abs(h);
}

export function hydrateHospitalOperationalState(
  record: RealHospitalRecord,
  surgeMode = false,
  tickOffset = 0
): Hospital {
  const seed = hashInt(record.id);
  const tier = inferHospitalSizeTier(record);

  // Derive bed counts from the single-source-of-truth facility layout (Addendum B2)
  const layout = generateFacilityLayout(record, surgeMode);
  const bedSummary = deriveBedSummaryFromLayout(layout);

  // Apply gentle live tick fluctuation (+/- 1 bed) consistently when not 0
  const tickDelta = tickOffset === 0 ? 0 : ((seed + tickOffset) % 3) - 1;
  const icuAvailable = Math.max(
    0,
    Math.min(bedSummary.icuTotal, bedSummary.icuAvailable + (surgeMode ? -1 : tickDelta))
  );
  const generalAvailable = Math.max(
    0,
    Math.min(bedSummary.generalTotal, bedSummary.generalAvailable + (surgeMode ? -2 : tickDelta))
  );

  const is24x7 =
    record.emergencyStatus === 'Confirmed 24x7' ||
    record.is24Hours ||
    tier === 'large' ||
    /emergency|trauma/i.test(record.name);

  const waitBase =
    tier === 'large'
      ? record.type === 'Government'
        ? 26
        : 14
      : tier === 'medium'
      ? 16
      : 10;
  const averageOpdWaitMinutes = Math.max(
    4,
    waitBase + (seed % 9) + (surgeMode ? 14 : 0) + (tickOffset % 4)
  );

  const feeRange: [number, number] =
    record.type === 'Government'
      ? [0, 50]
      : record.type === 'Trust/Charitable'
      ? [150, 500]
      : tier === 'large'
      ? [600, 1400]
      : [400, 900];

  const estimatedCostLevel: 1 | 2 | 3 | 4 | 5 =
    record.type === 'Government'
      ? 1
      : record.type === 'Trust/Charitable'
      ? 2
      : tier === 'large'
      ? 4
      : 3;

  const acceptedSchemes: string[] = [];
  if (record.type === 'Government') {
    acceptedSchemes.push(
      'Ayushman Bharat PM-JAY',
      'MJPJAY (Mahatma Jyotiba Phule Jan Arogya Yojana)',
      'CGHS',
      'ESIS'
    );
  } else if (record.type === 'Trust/Charitable') {
    acceptedSchemes.push(
      'Ayushman Bharat PM-JAY',
      'MJPJAY (Mahatma Jyotiba Phule Jan Arogya Yojana)',
      'Private insurance cashless'
    );
  } else {
    if (tier === 'large') {
      acceptedSchemes.push('Private insurance cashless', 'CGHS');
      if (seed % 2 === 0) acceptedSchemes.push('MJPJAY (Mahatma Jyotiba Phule Jan Arogya Yojana)');
    } else {
      acceptedSchemes.push('Private insurance cashless');
    }
  }

  const accreditation: string[] = [];
  if (tier === 'large' && record.type !== 'Government') accreditation.push('NABH');
  if (tier === 'large' && seed % 3 === 0) accreditation.push('NABL');
  if (record.type === 'Government' && tier === 'large') accreditation.push('NQAS');

  const facilities = ['Wheelchair Access', 'Pharmacy', 'Pathology Lab'];
  if (tier !== 'small') facilities.push('Radiology (X-Ray / CT)', 'Ambulance');
  if (tier === 'large') facilities.push('MRI', 'Blood Bank', 'Cafeteria', 'Lifts & Ramps');

  const bloodStock: HospitalBloodStock = {
    'A+': Math.max(0, ((seed >> 1) % 14) + (tier === 'large' ? 4 : 1) - (surgeMode ? 2 : 0)),
    'A-': Math.max(0, (seed >> 2) % 5),
    'B+': Math.max(0, ((seed >> 3) % 16) + (tier === 'large' ? 4 : 1) - (surgeMode ? 2 : 0)),
    'B-': Math.max(0, (seed >> 4) % 4),
    'AB+': Math.max(0, (seed >> 5) % 7),
    'AB-': Math.max(0, (seed >> 6) % 3),
    'O+': Math.max(0, ((seed >> 7) % 18) + (tier === 'large' ? 5 : 2) - (surgeMode ? 3 : 0)),
    'O-': Math.max(0, (seed >> 8) % 5),
  };

  return {
    ...record,
    traumaLevel:
      tier === 'large' && is24x7
        ? 'Level I'
        : tier === 'medium' && is24x7
        ? 'Level II'
        : is24x7
        ? 'Level III'
        : 'Basic ER',
    ambulanceAvailable: is24x7,
    beds: {
      icuTotal: bedSummary.icuTotal,
      icuAvailable,
      generalTotal: bedSummary.generalTotal,
      generalAvailable,
      oxygenBeds: Math.max(2, Math.round(bedSummary.generalTotal * 0.45)),
      ventilators: Math.max(1, Math.round(bedSummary.icuTotal * 0.65)),
      maternityBeds: bedSummary.maternityBeds,
      pediatricBeds: bedSummary.pediatricBeds,
      isolationBeds: Math.max(2, bedSummary.isolationBeds),
      nicuPicu: bedSummary.pediatricBeds > 0 && (tier === 'large' || record.specialties.includes('Pediatrics')),
    },
    averageOpdWaitMinutes,
    consultationFeeRange: feeRange,
    estimatedCostLevel,
    accreditation,
    acceptedSchemes,
    facilities,
    languagesSpoken: ['English', 'Hindi', 'Marathi'],
    bloodStock,
  };
}

export function getSnapshotMetadata() {
  return {
    generatedAt: snapshot.generatedAt,
    count: snapshot.count,
    sources: snapshot.sources,
    coverage: snapshot.coverage,
  };
}

export function loadSnapshotRecords(): RealHospitalRecord[] {
  const reported = safeLocalGet<RealHospitalRecord[]>(USER_REPORTED_KEY, []);
  return [...snapshot.hospitals, ...reported];
}

export function saveReportedHospital(input: {
  name: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  phone?: string;
  type: RealHospitalRecord['type'];
  specialties: string[];
}): RealHospitalRecord {
  const record: RealHospitalRecord = {
    id: `user_${Date.now()}`,
    name: input.name.trim(),
    area: input.area.trim(),
    address: input.address.trim(),
    lat: input.lat,
    lng: input.lng,
    phone: input.phone?.trim() || null,
    emergencyPhone: null,
    website: null,
    googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${input.name} ${input.area} Pune`
    )}`,
    type: input.type,
    specialties: input.specialties.length > 0 ? input.specialties : ['General / Multispeciality (unverified)'],
    specialtiesVerified: input.specialties.length > 0,
    openingHoursText: [],
    is24Hours: false,
    isOpenNow: null,
    emergencyStatus: 'Daytime / Check phone',
    rating: null,
    reviewCount: 0,
    photoReference: null,
    editorialSummary: null,
    reviewSummary: null,
    types: ['hospital'],
    primaryType: 'hospital',
    accessibility: {
      wheelchairEntrance: null,
      wheelchairParking: null,
      wheelchairRestroom: null,
      wheelchairSeating: null,
      ramps: true,
      lifts: true,
      brailleSignage: false,
      signLanguageSupport: false,
    },
    provenance: {
      source: 'user-reported',
      placeId: `user-${Date.now()}`,
      fetchedAt: new Date().toISOString(),
      verifiedFields: ['name', 'area', 'address', 'coordinates'],
      typeConfidence: 'low',
    },
  };
  const existing = safeLocalGet<RealHospitalRecord[]>(USER_REPORTED_KEY, []);
  safeLocalSet(USER_REPORTED_KEY, [record, ...existing]);
  return record;
}

export async function getCachedLivePlaces(): Promise<Partial<RealHospitalRecord>[]> {
  const cached = await idbCacheGet<Partial<RealHospitalRecord>[]>(LIVE_PLACES_CACHE_KEY);
  return cached ?? [];
}

export async function refreshVisibleAreaFromGooglePlaces(
  lat: number,
  lng: number,
  radiusMeters = 3500
): Promise<{ updated: Partial<RealHospitalRecord>[]; error?: string }> {
  const cacheKey = `places_area_${lat.toFixed(2)}_${lng.toFixed(2)}`;
  const cached = await idbCacheGet<Partial<RealHospitalRecord>[]>(cacheKey);
  if (cached) {
    return { updated: cached };
  }

  try {
    const res = await fetch('/api/maps/places-nearby', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lng, radius: radiusMeters }),
    });
    if (res.status === 429) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      return { updated: [], error: 'Google Maps quota reached for today.' };
    }
    if (!res.ok) {
      return { updated: [], error: 'Live Places refresh unavailable — using verified local snapshot.' };
    }
    const data = (await res.json()) as {
      places?: Array<{
        id: string;
        displayName?: { text: string };
        formattedAddress?: string;
        location?: { latitude: number; longitude: number };
        nationalPhoneNumber?: string;
        websiteUri?: string;
        regularOpeningHours?: { weekdayDescriptions?: string[]; openNow?: boolean };
        rating?: number;
        userRatingCount?: number;
        googleMapsUri?: string;
        accessibilityOptions?: {
          wheelchairAccessibleEntrance?: boolean;
          wheelchairAccessibleParking?: boolean;
          wheelchairAccessibleRestroom?: boolean;
          wheelchairAccessibleSeating?: boolean;
        };
        editorialSummary?: { text: string };
      }>;
    };

    const mapped: Partial<RealHospitalRecord>[] = (data.places ?? [])
      .filter((p) => p.displayName?.text && p.location)
      .map((p) => ({
        id: `gp_${p.id}`,
        name: p.displayName!.text,
        address: p.formattedAddress || 'Pune, Maharashtra',
        lat: p.location!.latitude,
        lng: p.location!.longitude,
        phone: p.nationalPhoneNumber || null,
        website: p.websiteUri || null,
        rating: p.rating ?? null,
        reviewCount: p.userRatingCount ?? 0,
        googleMapsUri: p.googleMapsUri || null,
        isOpenNow: p.regularOpeningHours?.openNow ?? null,
        openingHoursText: p.regularOpeningHours?.weekdayDescriptions ?? [],
        editorialSummary: p.editorialSummary?.text ?? null,
        accessibility: p.accessibilityOptions
          ? {
              wheelchairEntrance: p.accessibilityOptions.wheelchairAccessibleEntrance ?? null,
              wheelchairParking: p.accessibilityOptions.wheelchairAccessibleParking ?? null,
              wheelchairRestroom: p.accessibilityOptions.wheelchairAccessibleRestroom ?? null,
              wheelchairSeating: p.accessibilityOptions.wheelchairAccessibleSeating ?? null,
              ramps: Boolean(p.accessibilityOptions.wheelchairAccessibleEntrance),
              lifts: true,
              brailleSignage: false,
              signLanguageSupport: false,
            }
          : undefined,
        provenance: {
          source: 'google',
          placeId: p.id,
          fetchedAt: new Date().toISOString(),
          verifiedFields: ['name', 'address', 'coordinates', 'rating', 'openingHours'],
          typeConfidence: 'medium',
        },
      }));

    await idbCacheSet(cacheKey, mapped);
    const prevAll = (await idbCacheGet<Partial<RealHospitalRecord>[]>(LIVE_PLACES_CACHE_KEY)) ?? [];
    const mergedMap = new Map<string, Partial<RealHospitalRecord>>();
    for (const item of [...prevAll, ...mapped]) {
      if (item.name) mergedMap.set(item.name.toLowerCase(), item);
    }
    await idbCacheSet(LIVE_PLACES_CACHE_KEY, Array.from(mergedMap.values()));

    return { updated: mapped };
  } catch {
    return { updated: [], error: 'Unable to connect to Google Places right now.' };
  }
}
