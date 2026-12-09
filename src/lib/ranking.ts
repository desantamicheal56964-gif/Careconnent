import type {
  CriterionBreakdown,
  FinderFilters,
  Hospital,
  NeedType,
  RankedHospital,
  RankingWeights,
  UserLocation,
} from '../types';
import { estimateCityEtaMinutes, haversineKm } from './geo';
import { inferHospitalSizeTier } from './layout/generator';

export interface RouteEtaEntry {
  distanceMeters: number;
  etaMinutes: number;
}

export const DEFAULT_WEIGHTS_BY_NEED: Record<NeedType, RankingWeights> = {
  Emergency: {
    distance: 30,
    specialty: 15,
    emergency: 25,
    rating: 8,
    waitTime: 4,
    cost: 2,
    beds: 10,
    scheme: 2,
    accessibility: 2,
    comfort: 2,
  },
  'Planned OPD': {
    distance: 14,
    specialty: 25,
    emergency: 4,
    rating: 20,
    waitTime: 14,
    cost: 7,
    beds: 3,
    scheme: 4,
    accessibility: 3,
    comfort: 6,
  },
  Surgery: {
    distance: 10,
    specialty: 24,
    emergency: 8,
    rating: 22,
    waitTime: 4,
    cost: 9,
    beds: 12,
    scheme: 5,
    accessibility: 3,
    comfort: 3,
  },
  Maternity: {
    distance: 16,
    specialty: 24,
    emergency: 10,
    rating: 16,
    waitTime: 6,
    cost: 6,
    beds: 10,
    scheme: 4,
    accessibility: 3,
    comfort: 5,
  },
  Diagnostics: {
    distance: 20,
    specialty: 16,
    emergency: 2,
    rating: 18,
    waitTime: 18,
    cost: 12,
    beds: 2,
    scheme: 3,
    accessibility: 3,
    comfort: 6,
  },
  Checkup: {
    distance: 18,
    specialty: 12,
    emergency: 2,
    rating: 18,
    waitTime: 18,
    cost: 16,
    beds: 2,
    scheme: 4,
    accessibility: 3,
    comfort: 7,
  },
};

export interface WeightPreset {
  id: string;
  label: string;
  description: string;
  weights: RankingWeights;
}

export const WEIGHT_PRESETS: WeightPreset[] = [
  {
    id: 'balanced',
    label: 'Recommended',
    description: 'Adapts automatically to your selected Care Need.',
    weights: DEFAULT_WEIGHTS_BY_NEED['Planned OPD'],
  },
  {
    id: 'emergency',
    label: 'Emergency',
    description: 'Prioritizes fastest travel ETA, 24x7 trauma readiness, and ICU beds.',
    weights: DEFAULT_WEIGHTS_BY_NEED['Emergency'],
  },
  {
    id: 'lowest-cost',
    label: 'Lowest Cost',
    description: 'Favors Government, Trust hospitals, low fees, and PM-JAY / MJPJAY.',
    weights: {
      distance: 12,
      specialty: 14,
      emergency: 4,
      rating: 10,
      waitTime: 6,
      cost: 28,
      beds: 4,
      scheme: 16,
      accessibility: 2,
      comfort: 4,
    },
  },
  {
    id: 'shortest-wait',
    label: 'Shortest Wait',
    description: 'Minimizes OPD queue wait, travel ETA, and waiting-hall crowding.',
    weights: {
      distance: 18,
      specialty: 14,
      emergency: 4,
      rating: 12,
      waitTime: 28,
      cost: 4,
      beds: 4,
      scheme: 2,
      accessibility: 2,
      comfort: 12,
    },
  },
  {
    id: 'best-quality',
    label: 'Best Quality',
    description: 'Highlights NABH/NABL accreditation, high ratings, and specialist depth.',
    weights: {
      distance: 8,
      specialty: 24,
      emergency: 8,
      rating: 30,
      waitTime: 6,
      cost: 2,
      beds: 10,
      scheme: 3,
      accessibility: 4,
      comfort: 5,
    },
  },
  {
    id: 'senior-friendly',
    label: 'Senior-Friendly',
    description: 'Prioritizes wheelchair ramps/lifts, low crowd comfort, and short distance.',
    weights: {
      distance: 16,
      specialty: 14,
      emergency: 6,
      rating: 12,
      waitTime: 12,
      cost: 6,
      beds: 4,
      scheme: 4,
      accessibility: 16,
      comfort: 10,
    },
  },
];

const CRITERION_LABELS: Record<keyof RankingWeights, string> = {
  distance: 'Travel distance & ETA',
  specialty: 'Specialty match',
  emergency: 'Emergency readiness',
  rating: 'Verified rating & quality',
  waitTime: 'OPD wait time',
  cost: 'Affordability vs budget',
  beds: 'ICU & bed availability',
  scheme: 'Govt / Insurance scheme',
  accessibility: 'Wheelchair & accessibility',
  comfort: 'Waiting comfort & low crowd',
};

function computeLayoutComfortMetrics(h: Hospital, surgeMode: boolean): {
  crowdLevel: 'Low' | 'Medium' | 'High';
  availableSeatsCount: number;
  accessibilityScore: number;
} {
  const tier = inferHospitalSizeTier(h);
  const waitRatio = Math.min(1, h.averageOpdWaitMinutes / 45);
  const occBoost = surgeMode ? 0.2 : 0;
  const load = Math.min(0.95, 0.32 + waitRatio * 0.45 + occBoost);
  const totalSeats = tier === 'large' ? 40 : tier === 'medium' ? 24 : 15;
  const availableSeatsCount = Math.max(1, Math.round(totalSeats * (1 - load)));
  const crowdLevel: 'Low' | 'Medium' | 'High' =
    load >= 0.7 ? 'High' : load >= 0.48 ? 'Medium' : 'Low';

  let accScore = 55;
  if (h.accessibility.wheelchairEntrance === true) accScore += 18;
  else if (h.accessibility.wheelchairEntrance === false) accScore -= 25;
  if (h.accessibility.wheelchairParking === true) accScore += 8;
  if (h.accessibility.wheelchairRestroom === true) accScore += 8;
  if (h.accessibility.ramps) accScore += 6;
  if (h.accessibility.lifts) accScore += 5;

  return {
    crowdLevel,
    availableSeatsCount,
    accessibilityScore: Math.max(10, Math.min(100, accScore)),
  };
}

export function rankHospitals(
  hospitals: Hospital[],
  filters: FinderFilters,
  weights: RankingWeights,
  userLocation: UserLocation,
  routeMatrix: Record<string, RouteEtaEntry> = {},
  surgeMode = false
): RankedHospital[] {
  const weightSum = Object.values(weights).reduce((a, b) => a + Math.max(0, b), 0) || 1;
  const normalizedWeights = Object.fromEntries(
    (Object.keys(weights) as Array<keyof RankingWeights>).map((k) => [
      k,
      Math.max(0, weights[k]) / weightSum,
    ])
  ) as Record<keyof RankingWeights, number>;

  const q = filters.query.trim().toLowerCase();

  const evaluated = hospitals.map((raw) => {
    const distanceKm = haversineKm(userLocation.lat, userLocation.lng, raw.lat, raw.lng);
    const routeEntry = routeMatrix[raw.id];
    const etaMinutes = routeEntry
      ? routeEntry.etaMinutes
      : estimateCityEtaMinutes(distanceKm, surgeMode ? 1.25 : 1.0);
    const etaSource: Hospital['etaSource'] = routeEntry ? 'routes-api' : 'haversine';

    const hospital: Hospital = {
      ...raw,
      distanceKm: routeEntry ? Number((routeEntry.distanceMeters / 1000).toFixed(2)) : Number(distanceKm.toFixed(2)),
      etaMinutes,
      etaSource,
      travelDistanceMeters: routeEntry?.distanceMeters,
    };

    const exclusionReasons: string[] = [];

    if (q) {
      const hay = `${hospital.name} ${hospital.area} ${hospital.address} ${hospital.specialties.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) {
        exclusionReasons.push('Does not match search text');
      }
    }

    if (filters.hospitalTypes.length > 0 && !filters.hospitalTypes.includes(hospital.type)) {
      exclusionReasons.push(`Hospital type is ${hospital.type}`);
    }

    if (hospital.distanceKm! > filters.maxDistanceKm) {
      exclusionReasons.push(`Beyond ${filters.maxDistanceKm} km radius (${hospital.distanceKm} km)`);
    }

    if (filters.openNowOnly && hospital.isOpenNow === false && !hospital.is24Hours) {
      exclusionReasons.push('Currently closed');
    }

    if (filters.icuNeeded && hospital.beds.icuAvailable <= 0) {
      exclusionReasons.push('0 simulated ICU beds available');
    }

    if (filters.minRating > 0 && (hospital.rating ?? 0) < filters.minRating) {
      exclusionReasons.push(`Rating below ${filters.minRating}★`);
    }

    if (filters.scheme && filters.scheme !== 'Any' && !hospital.acceptedSchemes.some((s) => s.toLowerCase().includes(filters.scheme.toLowerCase()))) {
      exclusionReasons.push(`Does not accept ${filters.scheme}`);
    }

    if (filters.wheelchairRequired && hospital.accessibility.wheelchairEntrance === false) {
      exclusionReasons.push('No wheelchair-accessible entrance reported');
    }

    if (filters.maxBudget > 0 && hospital.consultationFeeRange[0] > filters.maxBudget) {
      exclusionReasons.push(`Min fee ₹${hospital.consultationFeeRange[0]} exceeds budget ₹${filters.maxBudget}`);
    }

    // Score each criterion 0..100
    const comfortInfo = computeLayoutComfortMetrics(hospital, surgeMode);

    // 1. Distance & ETA (0..100)
    const distScore = Math.max(0, Math.min(100, Math.round(100 - (etaMinutes / 55) * 90)));

    // 2. Specialty match
    let specScore = 62;
    if (filters.specialties.length > 0) {
      const matchedCount = filters.specialties.filter((s) =>
        hospital.specialties.some((hs) => hs.toLowerCase().includes(s.toLowerCase()))
      ).length;
      if (matchedCount > 0) {
        specScore = Math.min(100, 82 + matchedCount * 9);
      } else if (hospital.specialties.some((hs) => /multispecial/i.test(hs))) {
        specScore = 64;
      } else {
        specScore = 25;
      }
    } else if (hospital.specialtiesVerified) {
      specScore = 78;
    }

    // 3. Emergency readiness
    const emScore =
      hospital.emergencyStatus === 'Confirmed 24x7'
        ? hospital.traumaLevel === 'Level I'
          ? 100
          : 90
        : hospital.emergencyStatus === 'Likely (verify by phone)'
        ? 68
        : 32;

    // 4. Verified rating & quality
    const baseRating = hospital.rating ? (hospital.rating / 5) * 85 : 54;
    const revBonus = Math.min(15, Math.log10(Math.max(1, hospital.reviewCount + 1)) * 4.5);
    const accredBonus = hospital.accreditation.includes('NABH') ? 6 : 0;
    const ratingScore = Math.min(100, Math.round(baseRating + revBonus + accredBonus));

    // 5. OPD Wait time (shorter is higher)
    const waitScore = Math.max(10, Math.min(100, Math.round(105 - hospital.averageOpdWaitMinutes * 1.9)));

    // 6. Cost vs budget
    const avgFee = (hospital.consultationFeeRange[0] + hospital.consultationFeeRange[1]) / 2;
    const costScore =
      hospital.type === 'Government'
        ? 100
        : hospital.type === 'Trust/Charitable'
        ? 85
        : filters.maxBudget > 0
        ? Math.max(15, Math.min(100, Math.round(100 - (avgFee / filters.maxBudget) * 45)))
        : Math.max(20, Math.min(95, Math.round(100 - avgFee / 22)));

    // 7. ICU & beds availability
    const bedScore = Math.min(
      100,
      Math.round(
        (hospital.beds.icuAvailable > 0 ? 50 + Math.min(30, hospital.beds.icuAvailable * 6) : 10) +
          Math.min(20, hospital.beds.generalAvailable * 1.5)
      )
    );

    // 8. Scheme acceptance
    const schemeScore =
      filters.scheme && filters.scheme !== 'Any'
        ? hospital.acceptedSchemes.some((s) => s.toLowerCase().includes(filters.scheme.toLowerCase()))
          ? 100
          : 20
        : Math.min(100, 40 + hospital.acceptedSchemes.length * 16);

    // 9. Accessibility
    const accScore = comfortInfo.accessibilityScore;

    // 10. Waiting comfort & crowding
    const comfortScore =
      comfortInfo.crowdLevel === 'Low' ? 94 : comfortInfo.crowdLevel === 'Medium' ? 68 : 34;

    const rawScores: Record<keyof RankingWeights, number> = {
      distance: distScore,
      specialty: specScore,
      emergency: emScore,
      rating: ratingScore,
      waitTime: waitScore,
      cost: costScore,
      beds: bedScore,
      scheme: schemeScore,
      accessibility: accScore,
      comfort: comfortScore,
    };

    const breakdown: CriterionBreakdown[] = (Object.keys(rawScores) as Array<keyof RankingWeights>).map(
      (key) => {
        const w = normalizedWeights[key];
        const rawVal = rawScores[key];
        return {
          key,
          label: CRITERION_LABELS[key],
          rawScore: rawVal,
          weight: Number((w * 100).toFixed(1)),
          contribution: Number((rawVal * w).toFixed(1)),
        };
      }
    );

    const totalScore = Math.round(
      Math.max(1, Math.min(99, breakdown.reduce((acc, b) => acc + b.contribution, 0)))
    );

    // Human-readable "Why this?" top reasons
    const reasons: string[] = [];
    reasons.push(
      `${hospital.distanceKm} km away (~${hospital.etaMinutes} min ${
        hospital.etaSource === 'routes-api' ? 'live traffic' : 'est.'
      })`
    );
    if (hospital.beds.icuAvailable > 0) {
      reasons.push(`${hospital.beds.icuAvailable} ICU & ${hospital.beds.generalAvailable} ward beds free (sim.)`);
    }
    if (filters.specialties.length > 0 && specScore >= 80) {
      reasons.push(`Matches ${filters.specialties[0]}`);
    } else if (hospital.emergencyStatus === 'Confirmed 24x7') {
      reasons.push('24x7 Emergency & Trauma ready');
    }
    if (hospital.type === 'Government' || hospital.type === 'Trust/Charitable') {
      reasons.push(`${hospital.type} affordable care`);
    } else if (hospital.averageOpdWaitMinutes <= 18) {
      reasons.push(`Short ~${hospital.averageOpdWaitMinutes} min OPD wait (sim.)`);
    }

    return {
      hospital,
      score: totalScore,
      rank: 0,
      excluded: exclusionReasons.length > 0,
      exclusionReasons,
      reasons: reasons.slice(0, 3),
      breakdown: [...breakdown].sort((a, b) => b.contribution - a.contribution),
      crowdLevel: comfortInfo.crowdLevel,
      availableSeatsCount: comfortInfo.availableSeatsCount,
      accessibilityScore: comfortInfo.accessibilityScore,
    } satisfies RankedHospital;
  });

  // Sort eligible first according to filters.sortBy
  const eligible = evaluated.filter((e) => !e.excluded);
  const excluded = evaluated.filter((e) => e.excluded);

  eligible.sort((a, b) => {
    switch (filters.sortBy) {
      case 'nearest':
        return (a.hospital.etaMinutes ?? 99) - (b.hospital.etaMinutes ?? 99);
      case 'rating':
        return (b.hospital.rating ?? 0) - (a.hospital.rating ?? 0) || b.score - a.score;
      case 'wait':
        return a.hospital.averageOpdWaitMinutes - b.hospital.averageOpdWaitMinutes;
      case 'cost':
        return a.hospital.consultationFeeRange[0] - b.hospital.consultationFeeRange[0];
      case 'beds':
        return b.hospital.beds.icuAvailable - a.hospital.beds.icuAvailable;
      case 'best':
      default:
        return b.score - a.score;
    }
  });

  eligible.forEach((item, idx) => {
    item.rank = idx + 1;
  });

  return [...eligible, ...excluded];
}
