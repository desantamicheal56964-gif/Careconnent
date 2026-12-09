import type {
  FacilityLayout,
  FacilityResource,
  FacilityZone,
  PriorityCategory,
  ResourceStatus,
} from '../../types';

export interface SeatReservationRecord {
  id: string;
  hospitalId: string;
  seatIds: string[];
  seatLabels: string[];
  appointmentId?: string;
  reservedFrom: string; // ISO
  reservedUntil: string; // ISO
  priorityCategory: PriorityCategory;
  partySize: number;
}

export interface AutoAssignRequest {
  priorityCategory?: PriorityCategory;
  nearWashroom?: boolean;
  needWheelchair?: boolean;
  partySize?: number;
  awayFromNoise?: boolean;
}

export function getWaitingHallZone(layout: FacilityLayout): FacilityZone | undefined {
  for (const floor of layout.floors) {
    const hall = floor.zones.find((z) => z.type === 'OPD Waiting Hall');
    if (hall) return hall;
  }
  return undefined;
}

export function applySocialDistancingAndReservations(
  layout: FacilityLayout,
  reservations: SeatReservationRecord[],
  socialDistancing: boolean,
  selectedSeatIds: string[] = []
): FacilityLayout {
  const now = Date.now();
  const activeReservedSet = new Set<string>();
  const reservationBySeat: Record<string, SeatReservationRecord> = {};

  for (const res of reservations) {
    if (res.hospitalId !== layout.hospitalId) continue;
    const until = Date.parse(res.reservedUntil);
    if (!Number.isNaN(until) && until < now) continue; // expired automatically
    for (const sid of res.seatIds) {
      activeReservedSet.add(sid);
      reservationBySeat[sid] = res;
    }
  }

  const selectedSet = new Set(selectedSeatIds);

  return {
    ...layout,
    floors: layout.floors.map((floor) => ({
      ...floor,
      zones: floor.zones.map((zone) => {
        const isWaiting = zone.type === 'OPD Waiting Hall' || zone.type === 'Diagnostics Waiting';
        return {
          ...zone,
          resources: zone.resources.map((r) => {
            let status: ResourceStatus = r.status;
            if (selectedSet.has(r.id)) {
              status = 'selected';
            } else if (activeReservedSet.has(r.id)) {
              status = 'reserved';
            } else if (
              socialDistancing &&
              isWaiting &&
              (r.type === 'Seat' || r.type === 'PrioritySeat') &&
              (r.row + r.col) % 2 === 1 &&
              status === 'available'
            ) {
              status = 'maintenance'; // blocked for infection-control spacing
            }
            const resInfo = reservationBySeat[r.id];
            return {
              ...r,
              status,
              reservedFor: resInfo?.appointmentId,
              reservedUntil: resInfo?.reservedUntil,
            };
          }),
        };
      }),
    })),
  };
}

export function findBestSeats(
  layout: FacilityLayout,
  req: AutoAssignRequest
): FacilityResource[] {
  const hall = getWaitingHallZone(layout);
  if (!hall) return [];

  const partySize = Math.max(1, Math.min(4, req.partySize ?? 1));
  const consultDoor = { x: 370, y: 270 }; // Ground consultation rooms door
  const candidates = hall.resources.filter(
    (r) =>
      r.status === 'available' &&
      (req.needWheelchair ? r.type === 'WheelchairSpot' || r.nearbyAmenities.aisle : true)
  );

  if (candidates.length === 0) return [];

  // Contiguous group search when partySize > 1
  if (partySize > 1) {
    const byRow: Record<number, FacilityResource[]> = {};
    for (const seat of candidates) {
      if (!byRow[seat.row]) byRow[seat.row] = [];
      byRow[seat.row].push(seat);
    }
    let bestGroup: FacilityResource[] = [];
    let bestScore = -Infinity;

    for (const rowKey of Object.keys(byRow)) {
      const rowSeats = byRow[Number(rowKey)].sort((a, b) => a.col - b.col);
      for (let i = 0; i <= rowSeats.length - partySize; i++) {
        const slice = rowSeats.slice(i, i + partySize);
        let contiguous = true;
        for (let j = 1; j < slice.length; j++) {
          if (slice[j].col - slice[j - 1].col > 1) {
            contiguous = false;
            break;
          }
        }
        if (!contiguous) continue;
        const avgScore =
          slice.reduce((acc, s) => acc + scoreSeat(s, req, consultDoor), 0) / slice.length;
        if (avgScore > bestScore) {
          bestScore = avgScore;
          bestGroup = slice;
        }
      }
    }
    if (bestGroup.length === partySize) return bestGroup;
  }

  // Single seat or fallback best N seats
  const scored = [...candidates].sort(
    (a, b) => scoreSeat(b, req, consultDoor) - scoreSeat(a, req, consultDoor)
  );
  return scored.slice(0, partySize);
}

function scoreSeat(
  seat: FacilityResource,
  req: AutoAssignRequest,
  consultDoor: { x: number; y: number }
): number {
  let score = 0;
  if (req.needWheelchair && seat.type === 'WheelchairSpot') score += 50;
  if (
    req.priorityCategory &&
    req.priorityCategory !== 'general' &&
    seat.priorityCategory === req.priorityCategory
  ) {
    score += 40;
  } else if (seat.type === 'PrioritySeat' && (!req.priorityCategory || req.priorityCategory === 'general')) {
    score -= 12; // Keep priority seats free for priority patients when possible
  }
  if (req.nearWashroom && seat.nearbyAmenities.nearWashroom) score += 22;
  if (req.awayFromNoise && seat.nearbyAmenities.awayFromEmergencyNoise) score += 16;
  if (seat.nearbyAmenities.aisle) score += 8;
  // Closer to consultation room door
  const dist = Math.hypot(seat.x - consultDoor.x, seat.y - consultDoor.y);
  score += Math.max(0, 25 - dist / 15);
  return score;
}

export function computeCrowdMetrics(layout: FacilityLayout): {
  crowdLevel: 'Low' | 'Medium' | 'High';
  occupancyPct: number;
  availableSeats: number;
  totalSeats: number;
  quietestSlot: string;
} {
  const hall = getWaitingHallZone(layout);
  const seats = hall?.resources ?? [];
  const totalSeats = seats.length || 1;
  const availableSeats = seats.filter((s) => s.status === 'available' || s.status === 'selected').length;
  const occupiedCount = seats.filter((s) => s.status === 'occupied' || s.status === 'reserved').length;
  const occupancyPct = Math.round((occupiedCount / totalSeats) * 100);

  const crowdLevel: 'Low' | 'Medium' | 'High' =
    occupancyPct >= 72 ? 'High' : occupancyPct >= 45 ? 'Medium' : 'Low';

  const quietest = [...layout.hourlyOccupancyCurve].sort((a, b) => a.occupancyPct - b.occupancyPct)[0];
  const quietestSlot = quietest ? `${quietest.label} (${quietest.occupancyPct}% load)` : '12 PM – 1 PM';

  return {
    crowdLevel,
    occupancyPct,
    availableSeats,
    totalSeats,
    quietestSlot,
  };
}

export function createReservationWindow(appointmentDate: string, slotTime: string): {
  from: string;
  until: string;
} {
  // Parse e.g. "10:30 AM" with date "YYYY-MM-DD"
  const match = slotTime.match(/(\d+):(\d+)\s*(AM|PM)/i);
  const base = new Date(`${appointmentDate}T09:00:00`);
  if (match) {
    let hr = Number(match[1]);
    const min = Number(match[2]);
    const mer = match[3].toUpperCase();
    if (mer === 'PM' && hr !== 12) hr += 12;
    if (mer === 'AM' && hr === 12) hr = 0;
    base.setHours(hr, min, 0, 0);
  }
  const from = new Date(base.getTime() - 15 * 60 * 1000);
  const until = new Date(base.getTime() + 45 * 60 * 1000);
  return { from: from.toISOString(), until: until.toISOString() };
}

export function canReserveSeatsAtomically(
  existingReservations: SeatReservationRecord[],
  hospitalId: string,
  seatIds: string[],
  windowFrom: string,
  windowUntil: string
): boolean {
  const start = Date.parse(windowFrom);
  const end = Date.parse(windowUntil);
  for (const r of existingReservations) {
    if (r.hospitalId !== hospitalId) continue;
    const rStart = Date.parse(r.reservedFrom);
    const rEnd = Date.parse(r.reservedUntil);
    const overlaps = start < rEnd && end > rStart;
    if (overlaps && r.seatIds.some((id) => seatIds.includes(id))) {
      return false;
    }
  }
  return true;
}

export function parseVoiceSeatCommand(transcript: string): AutoAssignRequest {
  const lower = transcript.toLowerCase();
  const req: AutoAssignRequest = {};
  if (/washroom|toilet|restroom|bathroom|स्वच्छतागृह|टॉयलेट/i.test(lower)) req.nearWashroom = true;
  if (/wheelchair|disabled|ramp|व्हीलचेअर/i.test(lower)) req.needWheelchair = true;
  if (/senior|elder|old|grand|आजी|आजोबा|बुजुर्ग/i.test(lower)) req.priorityCategory = 'senior citizen';
  if (/pregnant|maternity|गरोदर|गर्भवती/i.test(lower)) req.priorityCategory = 'pregnant';
  if (/quiet|calm|away from emergency|शांत/i.test(lower)) req.awayFromNoise = true;
  const familyMatch = lower.match(/\b([234])\b|two|three|four|family/);
  if (familyMatch) {
    if (familyMatch[1]) req.partySize = Number(familyMatch[1]);
    else if (lower.includes('three')) req.partySize = 3;
    else if (lower.includes('four')) req.partySize = 4;
    else req.partySize = 2;
  }
  return req;
}

export type BedTypePreference =
  | 'Any'
  | 'BedGeneral'
  | 'BedMaternity'
  | 'BedPediatric'
  | 'BedICU'
  | 'StretcherBay';

export function isBedResource(res: FacilityResource): boolean {
  return res.type.startsWith('Bed') || res.type === 'StretcherBay';
}

export function getFloorLevelFromId(floorId: string): number {
  if (floorId === 'f-second') return 2;
  if (floorId === 'f-first') return 1;
  return 0;
}

export function getBedCategoryLabel(type: FacilityResource['type']): string {
  switch (type) {
    case 'BedGeneral':
      return 'General / Oxygen Ward Bed';
    case 'BedMaternity':
      return 'Maternity & Child Bed';
    case 'BedPediatric':
      return 'NICU / PICU / Isolation Bed';
    case 'BedICU':
      return 'ICU Critical Care Bed';
    case 'BedIsolation':
      return 'Isolation Bed';
    case 'StretcherBay':
      return 'Emergency Bay Stretcher';
    default:
      return 'Hospital Bed';
  }
}

export function findBestBeds(
  layout: FacilityLayout,
  opts: {
    bedType?: BedTypePreference;
    nearWashroom?: boolean;
    needAccessible?: boolean;
  } = {}
): { bed: FacilityResource; floorLevel: number; floorName: string; zoneName: string } | null {
  const candidates: Array<{
    bed: FacilityResource;
    floorLevel: number;
    floorName: string;
    zoneName: string;
    score: number;
  }> = [];

  for (const floor of layout.floors) {
    for (const zone of floor.zones) {
      for (const res of zone.resources) {
        if (!isBedResource(res) || res.status !== 'available') continue;
        let score = 10;
        if (opts.bedType && opts.bedType !== 'Any') {
          if (res.type === opts.bedType) score += 60;
          else score -= 15;
        }
        if (opts.nearWashroom && res.nearbyAmenities.nearWashroom) score += 18;
        if (opts.needAccessible && (zone.accessibleViaRamp || zone.accessibleViaLift)) score += 14;
        if (res.nearbyAmenities.aisle) score += 6;
        if (res.type === 'BedGeneral') score += 4;
        candidates.push({
          bed: res,
          floorLevel: floor.level,
          floorName: floor.name,
          zoneName: zone.name,
          score,
        });
      }
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  const top = candidates[0];
  return {
    bed: top.bed,
    floorLevel: top.floorLevel,
    floorName: top.floorName,
    zoneName: top.zoneName,
  };
}

export function computeBedMetrics(layout: FacilityLayout): {
  totalBeds: number;
  availableBeds: number;
  icuAvailable: number;
  wardAvailable: number;
  maternityAvailable: number;
  erAvailable: number;
} {
  let totalBeds = 0;
  let availableBeds = 0;
  let icuAvailable = 0;
  let wardAvailable = 0;
  let maternityAvailable = 0;
  let erAvailable = 0;

  for (const floor of layout.floors) {
    for (const zone of floor.zones) {
      for (const res of zone.resources) {
        if (!isBedResource(res)) continue;
        totalBeds++;
        const isFree = res.status === 'available' || res.status === 'selected';
        if (isFree) {
          availableBeds++;
          if (res.type === 'BedICU' || res.type === 'BedPediatric' || res.type === 'BedIsolation') {
            icuAvailable++;
          } else if (res.type === 'BedGeneral') {
            wardAvailable++;
          } else if (res.type === 'BedMaternity') {
            maternityAvailable++;
          } else if (res.type === 'StretcherBay') {
            erAvailable++;
          }
        }
      }
    }
  }

  return { totalBeds, availableBeds, icuAvailable, wardAvailable, maternityAvailable, erAvailable };
}

