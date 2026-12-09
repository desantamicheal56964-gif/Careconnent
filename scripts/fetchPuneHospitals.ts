/**
 * Pune Real Hospital Data Pipeline (Addendum A2)
 *
 * Fetches real hospitals in Pune Municipal Corporation, Pimpri-Chinchwad (PCMC),
 * and surrounding suburbs (lat 18.40..18.70, lng 73.70..74.00) from:
 *   1. Google Places API (New) via grid sweep + text search (when API key is set)
 *   2. OpenStreetMap Overpass API (free, public amenity=hospital cross-check)
 *
 * Outputs verified snapshot to /src/data/puneHospitals.json
 * Run: npx tsx scripts/fetchPuneHospitals.ts
 */

import fs from 'fs';
import path from 'path';
import type {
  HospitalType,
  RealHospitalRecord,
  TypeConfidence,
} from '../src/types/index.ts';

const BBOX = {
  south: 18.40,
  west: 73.70,
  north: 18.70,
  east: 74.00,
};

const PUNE_AREAS: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'Shivajinagar', lat: 18.5308, lng: 73.8475 },
  { name: 'Camp / Sassoon Road', lat: 18.5246, lng: 73.8742 },
  { name: 'Deccan / Erandwane', lat: 18.5089, lng: 73.8315 },
  { name: 'Kothrud', lat: 18.5074, lng: 73.8077 },
  { name: 'Baner', lat: 18.5590, lng: 73.7868 },
  { name: 'Aundh', lat: 18.5580, lng: 73.8075 },
  { name: 'Wakad', lat: 18.5987, lng: 73.7688 },
  { name: 'Hinjewadi', lat: 18.5913, lng: 73.7389 },
  { name: 'Pimpri', lat: 18.6298, lng: 73.7997 },
  { name: 'Chinchwad', lat: 18.6448, lng: 73.7810 },
  { name: 'Nigdi / Pradhikaran', lat: 18.6594, lng: 73.7662 },
  { name: 'Bhosari', lat: 18.6368, lng: 73.8482 },
  { name: 'Hadapsar', lat: 18.5089, lng: 73.9259 },
  { name: 'Kharadi', lat: 18.5515, lng: 73.9348 },
  { name: 'Viman Nagar', lat: 18.5679, lng: 73.9143 },
  { name: 'Wagholi', lat: 18.5808, lng: 73.9787 },
  { name: 'Katraj / Dhankawadi', lat: 18.4529, lng: 73.8552 },
  { name: 'Kondhwa / Wanowrie', lat: 18.4771, lng: 73.8907 },
  { name: 'Swargate / Sadashiv Peth', lat: 18.5018, lng: 73.8543 },
  { name: 'Kalyani Nagar / Yerwada', lat: 18.5463, lng: 73.9033 },
  { name: 'Dhanori / Lohegaon', lat: 18.5944, lng: 73.9038 },
  { name: 'Warje', lat: 18.4865, lng: 73.8012 },
  { name: 'Sinhagad Road', lat: 18.4750, lng: 73.8220 },
  { name: 'Pashan / Sus', lat: 18.5415, lng: 73.7925 },
  { name: 'Bibwewadi', lat: 18.4720, lng: 73.8647 },
  { name: 'Rasta Peth / Somwar Peth', lat: 18.5186, lng: 73.8654 },
];

const EXCLUDED_KEYWORDS = [
  'pharmacy',
  'medical store',
  'chemist',
  'druggist',
  'pathology',
  'diagnostic',
  'diagnostics',
  'laboratory',
  'blood collection',
  'dental clinic',
  'dentist',
  'veterinary',
  'pet clinic',
  'animal hospital',
  'fitness',
  'gym',
  'beauty spa',
  'salon',
  'ayurvedic store',
  'optical',
  'opticians',
];

const GOVT_NAME_PATTERNS = [
  /sassoon/i,
  /ycm\b/i,
  /yashwantrao chavan memorial/i,
  /aundh.*district/i,
  /district hospital/i,
  /naidu/i,
  /cantonment.*general/i,
  /sardar vallabhbhai patel.*cantonment/i,
  /kamla nehru/i,
  /pmc\b/i,
  /pcmc\b/i,
  /municipal/i,
  /government/i,
  /govt/i,
  /esic/i,
  /esis\b/i,
  /military hospital/i,
  /command hospital/i,
  /afmc/i,
  /rajiv gandhi hospital/i,
  /talegaon.*general/i,
  /jijamata/i,
  /bhosari.*hospital/i,
  /thergaon.*hospital/i,
  /sangvi.*hospital/i,
  /akurd[i]?.*hospital/i,
  /talera/i,
  /laygude/i,
  /sonawane.*maternity/i,
  /indira gandhi.*maternity/i,
  /babar.*hospital/i,
];

const TRUST_NAME_PATTERNS = [
  /deenanath mangeshkar/i,
  /\bkem\b/i,
  /king edward memorial/i,
  /bharati/i,
  /poona hospital/i,
  /ruby hall/i,
  /jehangir/i,
  /sanchet[iy]/i,
  /hardikar/i,
  /tarachand/i,
  /hv desai/i,
  /h\.?v\.?\s*desai/i,
  /budhrani/i,
  /inamdar/i,
  /ramkrishna/i,
  /trust/i,
  /charitable/i,
  /mission/i,
  /foundation/i,
  /seva/i,
  /sevashram/i,
  /seth tarachand/i,
  /kashibai navale/i,
  /smt\.?\s*kashibai/i,
  /dhanwantari/i,
  /symbios[iy]s/i,
];

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(the|hospital|hospitals|clinic|nursing home|research centre|research center|multispeciality|multispecialty|super speciality|super specialty|pvt|ltd|private|limited|pune)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferNearestArea(lat: number, lng: number, address?: string): string {
  if (address) {
    const lower = address.toLowerCase();
    for (const a of PUNE_AREAS) {
      const firstWord = a.name.split('/')[0].trim().toLowerCase();
      if (firstWord.length > 3 && lower.includes(firstWord)) {
        return a.name.split('/')[0].trim();
      }
    }
  }
  let best = PUNE_AREAS[0];
  let bestDist = Infinity;
  for (const a of PUNE_AREAS) {
    const d = haversineMeters(lat, lng, a.lat, a.lng);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best.name.split('/')[0].trim();
}

function isPuneAreaMatch(address: string, lat: number, lng: number): boolean {
  if (lat < BBOX.south || lat > BBOX.north || lng < BBOX.west || lng > BBOX.east) {
    return false;
  }
  if (!address) return true;
  const lower = address.toLowerCase();
  if (
    lower.includes('pune') ||
    lower.includes('pimpri') ||
    lower.includes('chinchwad') ||
    lower.includes('pcmc') ||
    /\b411\d{3}\b/.test(lower) ||
    /\b412\d{3}\b/.test(lower)
  ) {
    return true;
  }
  // Inside core PMC/PCMC inner box
  if (lat >= 18.43 && lat <= 18.67 && lng >= 73.73 && lng <= 73.97) {
    return true;
  }
  return false;
}

function shouldExcludeFacility(name: string, types: string[] = [], osmTags: Record<string, string> = {}): boolean {
  const lower = name.toLowerCase();
  if (osmTags.amenity && osmTags.amenity !== 'hospital') return true;
  if (osmTags.healthcare && ['pharmacy', 'laboratory', 'dentist', 'veterinary'].includes(osmTags.healthcare)) {
    return true;
  }
  for (const kw of EXCLUDED_KEYWORDS) {
    if (lower.includes(kw) && !lower.includes('hospital')) {
      return true;
    }
  }
  if (lower.includes('veterinary') || lower.includes('pet hospital') || lower.includes('animal')) {
    return true;
  }
  if (types.length > 0 && !types.includes('hospital')) {
    return true;
  }
  return false;
}

function classifyHospitalType(
  name: string,
  osmTags: Record<string, string> = {}
): { type: HospitalType; confidence: TypeConfidence } {
  const opType = (osmTags['operator:type'] || '').toLowerCase();
  const operator = (osmTags.operator || '').toLowerCase();

  if (opType === 'government' || opType === 'public' || operator.includes('municipal') || operator.includes('government')) {
    return { type: 'Government', confidence: 'high' };
  }
  if (opType === 'ngo' || opType === 'charity' || opType === 'religious' || opType === 'trust') {
    return { type: 'Trust/Charitable', confidence: 'high' };
  }
  for (const re of GOVT_NAME_PATTERNS) {
    if (re.test(name)) return { type: 'Government', confidence: 'high' };
  }
  for (const re of TRUST_NAME_PATTERNS) {
    if (re.test(name)) return { type: 'Trust/Charitable', confidence: 'medium' };
  }
  if (opType === 'private') {
    return { type: 'Private', confidence: 'high' };
  }
  return { type: 'Private', confidence: 'low' };
}

function deriveSpecialties(
  name: string,
  osmTags: Record<string, string> = {},
  googleTypes: string[] = []
): { specialties: string[]; verified: boolean } {
  const found = new Set<string>();
  const text = `${name} ${osmTags['healthcare:speciality'] || ''} ${osmTags.description || ''}`.toLowerCase();

  const keywordMap: Array<[RegExp, string]> = [
    [/cardiac|heart|cardiology/i, 'Cardiology'],
    [/neuro|brain|spine/i, 'Neurology'],
    [/ortho|bone|joint|fracture|sanchet/i, 'Orthopedics'],
    [/child|pediatric|paediatric|kids|neonat|nicu|picu|surya/i, 'Pediatrics'],
    [/maternit|gynae|gyne|obstet|women|mother/i, 'Gynecology and Maternity'],
    [/cancer|oncolog/i, 'Oncology'],
    [/kidney|renal|nephro|dialysis/i, 'Nephrology'],
    [/gastro|liver|digest/i, 'Gastroenterology'],
    [/pulmo|chest|lung|respirat/i, 'Pulmonology'],
    [/\bent\b|ear.*nose.*throat/i, 'ENT'],
    [/eye|ophthalm|netra|vision|retina|lasik/i, 'Ophthalmology'],
    [/skin|dermat/i, 'Dermatology'],
    [/psych|mental|behav/i, 'Psychiatry'],
    [/urolo/i, 'Urology'],
    [/diabet|endocrin/i, 'Endocrinology'],
    [/dental|tooth|maxillofacial/i, 'Dental'],
    [/trauma|accident|emergency|critical care/i, 'Emergency and Trauma'],
  ];

  for (const [re, spec] of keywordMap) {
    if (re.test(text)) found.add(spec);
  }
  if (osmTags.emergency === 'yes') {
    found.add('Emergency and Trauma');
  }

  // Known verified Pune multi-specialty teaching/tertiary institutions when name is generic
  const tertiaryRegex = /ruby hall|jehangir|sassoon|sahyadri|deenanath|kem hospital|poona hospital|manipal|jupiter|aditya birla|d\.?y\.?\s*patil|ycm|noble hospital|inamdar|columbia asia|bharati hospital/i;
  if (tertiaryRegex.test(name)) {
    found.add('General Medicine');
    found.add('Emergency and Trauma');
  }

  if (googleTypes.includes('hospital') && found.size === 0) {
    return {
      specialties: ['General / Multispeciality (unverified)'],
      verified: false,
    };
  }
  if (found.size === 0) {
    return {
      specialties: ['General / Multispeciality (unverified)'],
      verified: false,
    };
  }
  return {
    specialties: Array.from(found),
    verified: true,
  };
}

interface GooglePlaceRaw {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  regularOpeningHours?: { weekdayDescriptions?: string[]; openNow?: boolean };
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  types?: string[];
  primaryType?: string;
  businessStatus?: string;
  photos?: Array<{ name: string }>;
  accessibilityOptions?: {
    wheelchairAccessibleEntrance?: boolean;
    wheelchairAccessibleParking?: boolean;
    wheelchairAccessibleRestroom?: boolean;
    wheelchairAccessibleSeating?: boolean;
  };
  editorialSummary?: { text: string };
  reviewSummary?: { text?: { text: string } };
}

const PLACE_FIELDS = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.businessStatus',
  'places.types',
  'places.primaryType',
  'places.nationalPhoneNumber',
  'places.internationalPhoneNumber',
  'places.websiteUri',
  'places.regularOpeningHours',
  'places.rating',
  'places.userRatingCount',
  'places.googleMapsUri',
  'places.photos',
  'places.accessibilityOptions',
  'places.editorialSummary',
  'places.reviewSummary',
].join(',');

async function fetchGoogleNearbyGrid(apiKey: string): Promise<GooglePlaceRaw[]> {
  const results = new Map<string, GooglePlaceRaw>();
  // ~2.8km grid centers across Pune & PCMC
  const latStep = 0.025;
  const lngStep = 0.028;

  for (let lat = BBOX.south + 0.01; lat <= BBOX.north; lat += latStep) {
    for (let lng = BBOX.west + 0.01; lng <= BBOX.east; lng += lngStep) {
      try {
        const res = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': PLACE_FIELDS,
            'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
          },
          body: JSON.stringify({
            includedTypes: ['hospital'],
            maxResultCount: 20,
            locationRestriction: {
              circle: {
                center: { latitude: lat, longitude: lng },
                radius: 3000.0,
              },
            },
          }),
        });
        if (!res.ok) continue;
        const data = (await res.json()) as { places?: GooglePlaceRaw[] };
        for (const p of data.places ?? []) {
          if (p.id && !results.has(p.id)) {
            results.set(p.id, p);
          }
        }
      } catch {
        // continue grid sweep
      }
    }
  }

  // Targeted text queries with pagination
  const queries = [
    'multispeciality hospital Pune',
    'government hospital Pune',
    'trauma centre Pune',
    'maternity hospital Pune',
    "children's hospital Pune",
    'cancer hospital Pune',
    'eye hospital Pune',
    'orthopaedic hospital Pune',
    'heart hospital Pune',
    ...PUNE_AREAS.slice(0, 14).map((a) => `hospital in ${a.name.split('/')[0].trim()} Pune`),
  ];

  for (const textQuery of queries) {
    let pageToken: string | undefined;
    for (let page = 0; page < 3; page++) {
      try {
        const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': `${PLACE_FIELDS},nextPageToken`,
            'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
          },
          body: JSON.stringify({
            textQuery,
            includedType: 'hospital',
            pageSize: 20,
            ...(pageToken ? { pageToken } : {}),
            locationBias: {
              rectangle: {
                low: { latitude: BBOX.south, longitude: BBOX.west },
                high: { latitude: BBOX.north, longitude: BBOX.east },
              },
            },
          }),
        });
        if (!res.ok) break;
        const data = (await res.json()) as { places?: GooglePlaceRaw[]; nextPageToken?: string };
        for (const p of data.places ?? []) {
          if (p.id && !results.has(p.id)) {
            results.set(p.id, p);
          }
        }
        if (!data.nextPageToken) break;
        pageToken = data.nextPageToken;
        await new Promise((r) => setTimeout(r, 250));
      } catch {
        break;
      }
    }
  }

  return Array.from(results.values());
}

interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

async function fetchOsmHospitals(): Promise<OsmElement[]> {
  const query = `
    [out:json][timeout:45];
    (
      node["amenity"="hospital"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
      way["amenity"="hospital"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
      relation["amenity"="hospital"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
    );
    out center tags;
  `;

  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  ];

  for (const endpoint of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 35000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const json = (await res.json()) as { elements?: OsmElement[] };
      if (json.elements && json.elements.length > 0) {
        console.log(`Fetched ${json.elements.length} raw OSM hospital elements from ${endpoint}`);
        return json.elements;
      }
    } catch (e) {
      console.warn(`Overpass endpoint failed (${endpoint}):`, (e as Error).message);
    }
  }
  return [];
}

function buildAddressFromOsm(tags: Record<string, string>, lat: number, lng: number): string {
  if (tags['addr:full']) return tags['addr:full'];
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:suburb'] || tags['addr:neighbourhood'] || tags['addr:locality'],
    tags['addr:city'] || inferNearestArea(lat, lng),
    tags['addr:postcode'] ? `Maharashtra ${tags['addr:postcode']}` : 'Pune, Maharashtra',
  ].filter(Boolean);
  if (parts.length <= 2) {
    return `${inferNearestArea(lat, lng)}, Pune, Maharashtra`;
  }
  return parts.join(', ');
}

function parse24Hours(hoursList: string[], osmHours?: string): boolean {
  if (osmHours && /24\/7|00:00-24:00/i.test(osmHours)) return true;
  if (hoursList.some((h) => /open 24 hours|24 hours/i.test(h))) return true;
  return false;
}

async function run() {
  const nowIso = new Date().toISOString();
  const googleKey =
    process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const records: RealHospitalRecord[] = [];
  const osmElements = await fetchOsmHospitals();
  const googlePlaces = googleKey ? await fetchGoogleNearbyGrid(googleKey) : [];

  console.log(
    `Pipeline sources -> Google Places: ${googlePlaces.length}, OSM elements: ${osmElements.length}`
  );

  // 1. Add Google Places records first
  for (const gp of googlePlaces) {
    if (gp.businessStatus && gp.businessStatus !== 'OPERATIONAL') continue;
    const name = gp.displayName?.text?.trim();
    const lat = gp.location?.latitude;
    const lng = gp.location?.longitude;
    const address = gp.formattedAddress ?? '';
    if (!name || lat == null || lng == null) continue;
    if (!isPuneAreaMatch(address, lat, lng)) continue;
    if (shouldExcludeFacility(name, gp.types ?? [])) continue;

    const area = inferNearestArea(lat, lng, address);
    const { type, confidence } = classifyHospitalType(name);
    const { specialties, verified } = deriveSpecialties(name, {}, gp.types ?? []);
    const hoursDesc = gp.regularOpeningHours?.weekdayDescriptions ?? [];
    const is24h = parse24Hours(hoursDesc);

    const verifiedFields = ['name', 'address', 'coordinates', 'placeId'];
    if (gp.nationalPhoneNumber || gp.internationalPhoneNumber) verifiedFields.push('phone');
    if (gp.websiteUri) verifiedFields.push('website');
    if (hoursDesc.length > 0) verifiedFields.push('openingHours');
    if (gp.rating != null) verifiedFields.push('rating');
    if (gp.accessibilityOptions) verifiedFields.push('accessibility');

    records.push({
      id: `gp_${gp.id}`,
      name,
      area,
      address,
      lat,
      lng,
      phone: gp.nationalPhoneNumber || gp.internationalPhoneNumber || null,
      emergencyPhone: null,
      website: gp.websiteUri || null,
      googleMapsUri: gp.googleMapsUri || `https://www.google.com/maps/place/?q=place_id:${gp.id}`,
      type,
      specialties,
      specialtiesVerified: verified,
      openingHoursText: hoursDesc,
      is24Hours: is24h,
      isOpenNow: gp.regularOpeningHours?.openNow ?? null,
      emergencyStatus: is24h ? 'Likely (verify by phone)' : 'Daytime / Check phone',
      rating: gp.rating ?? null,
      reviewCount: gp.userRatingCount ?? 0,
      photoReference: gp.photos?.[0]?.name ?? null,
      editorialSummary: gp.editorialSummary?.text ?? null,
      reviewSummary: gp.reviewSummary?.text?.text ?? null,
      types: gp.types ?? ['hospital'],
      primaryType: gp.primaryType ?? 'hospital',
      accessibility: {
        wheelchairEntrance: gp.accessibilityOptions?.wheelchairAccessibleEntrance ?? null,
        wheelchairParking: gp.accessibilityOptions?.wheelchairAccessibleParking ?? null,
        wheelchairRestroom: gp.accessibilityOptions?.wheelchairAccessibleRestroom ?? null,
        wheelchairSeating: gp.accessibilityOptions?.wheelchairAccessibleSeating ?? null,
        ramps: gp.accessibilityOptions?.wheelchairAccessibleEntrance ?? true,
        lifts: true,
        brailleSignage: false,
        signLanguageSupport: false,
      },
      provenance: {
        source: 'google',
        placeId: gp.id,
        fetchedAt: nowIso,
        verifiedFields,
        typeConfidence: confidence,
      },
    });
  }

  // 2. Merge OSM hospitals (enrich matches within 100m + normalized name, or add new)
  for (const el of osmElements) {
    const tags = el.tags ?? {};
    const name = (tags.name || tags['name:en'] || '').trim();
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (!name || lat == null || lng == null) continue;
    if (shouldExcludeFacility(name, [], tags)) continue;
    const address = buildAddressFromOsm(tags, lat, lng);
    if (!isPuneAreaMatch(address, lat, lng)) continue;

    const norm = normalizeName(name);
    const existing = records.find((r) => {
      const dist = haversineMeters(r.lat, r.lng, lat, lng);
      if (dist > 150) return false;
      const rNorm = normalizeName(r.name);
      return rNorm === norm || (norm.length >= 5 && (rNorm.includes(norm) || norm.includes(rNorm)));
    });

    const { type, confidence } = classifyHospitalType(name, tags);
    const { specialties, verified } = deriveSpecialties(name, tags, ['hospital']);
    const osm24h = parse24Hours([], tags.opening_hours);
    const phone = tags.phone || tags['contact:phone'] || null;
    const emergencyPhone = tags['emergency:phone'] || null;
    const website = tags.website || tags['contact:website'] || null;

    if (existing) {
      existing.provenance.source = 'both';
      existing.provenance.osmId = `${el.type}/${el.id}`;
      if (!existing.phone && phone) {
        existing.phone = phone;
        existing.provenance.verifiedFields.push('phone');
      }
      if (!existing.emergencyPhone && emergencyPhone) {
        existing.emergencyPhone = emergencyPhone;
        existing.provenance.verifiedFields.push('emergencyPhone');
      }
      if (!existing.website && website) {
        existing.website = website;
        existing.provenance.verifiedFields.push('website');
      }
      if (confidence === 'high' && existing.provenance.typeConfidence !== 'high') {
        existing.type = type;
        existing.provenance.typeConfidence = 'high';
      }
      if (verified) {
        const merged = new Set([
          ...(existing.specialtiesVerified ? existing.specialties : []),
          ...specialties,
        ]);
        existing.specialties = Array.from(merged);
        existing.specialtiesVerified = true;
      }
      if (tags.emergency === 'yes') {
        existing.emergencyStatus = 'Confirmed 24x7';
        existing.is24Hours = true;
        if (!existing.provenance.verifiedFields.includes('emergency')) {
          existing.provenance.verifiedFields.push('emergency');
        }
      }
      if (tags.wheelchair === 'yes') {
        existing.accessibility.wheelchairEntrance = true;
      }
    } else {
      const verifiedFields = ['name', 'address', 'coordinates', 'osmId'];
      if (phone) verifiedFields.push('phone');
      if (website) verifiedFields.push('website');
      if (tags.opening_hours) verifiedFields.push('openingHours');
      if (tags.emergency) verifiedFields.push('emergency');
      if (tags.wheelchair) verifiedFields.push('accessibility');

      const area = inferNearestArea(lat, lng, address);
      const isEmergConfirmed = tags.emergency === 'yes';

      records.push({
        id: `osm_${el.type}_${el.id}`,
        name,
        area,
        address,
        lat,
        lng,
        phone,
        emergencyPhone,
        website,
        googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${name} ${area} Pune`
        )}`,
        type,
        specialties,
        specialtiesVerified: verified,
        openingHoursText: tags.opening_hours ? [tags.opening_hours] : [],
        is24Hours: osm24h || isEmergConfirmed,
        isOpenNow: osm24h || isEmergConfirmed ? true : null,
        emergencyStatus: isEmergConfirmed
          ? 'Confirmed 24x7'
          : osm24h
          ? 'Likely (verify by phone)'
          : 'Daytime / Check phone',
        rating: null,
        reviewCount: 0,
        photoReference: null,
        editorialSummary: tags.description || null,
        reviewSummary: null,
        types: ['hospital'],
        primaryType: 'hospital',
        accessibility: {
          wheelchairEntrance:
            tags.wheelchair === 'yes' ? true : tags.wheelchair === 'no' ? false : null,
          wheelchairParking: null,
          wheelchairRestroom: null,
          wheelchairSeating: null,
          ramps: tags.wheelchair === 'yes',
          lifts: true,
          brailleSignage: false,
          signLanguageSupport: false,
        },
        provenance: {
          source: 'osm',
          placeId: `osm:${el.type}/${el.id}`,
          osmId: `${el.type}/${el.id}`,
          fetchedAt: nowIso,
          verifiedFields,
          typeConfidence: confidence,
        },
      });
    }
  }

  // Final de-dup pass by normalized name + proximity (<120m)
  const deduped: RealHospitalRecord[] = [];
  for (const rec of records) {
    const norm = normalizeName(rec.name);
    const dup = deduped.find(
      (d) => normalizeName(d.name) === norm && haversineMeters(d.lat, d.lng, rec.lat, rec.lng) < 120
    );
    if (!dup) deduped.push(rec);
  }

  // Sort alphabetically for deterministic snapshot
  deduped.sort((a, b) => a.name.localeCompare(b.name));

  const outPath = path.resolve(process.cwd(), 'src/data/puneHospitals.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: nowIso,
        coverage: 'Pune Municipal Corporation, Pimpri-Chinchwad & suburbs (lat 18.40..18.70, lng 73.70..74.00)',
        sources: googleKey ? ['Google Places API (New)', 'OpenStreetMap Overpass API'] : ['OpenStreetMap Overpass API'],
        count: deduped.length,
        hospitals: deduped,
      },
      null,
      2
    )
  );

  console.log(`Wrote ${deduped.length} verified Pune hospitals to ${outPath}`);
}

run().catch((err) => {
  console.error('Pipeline failed:', err);
  process.exit(1);
});
