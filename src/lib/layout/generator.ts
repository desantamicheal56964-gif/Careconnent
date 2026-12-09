import type {
  FacilityFloor,
  FacilityLayout,
  FacilityResource,
  FacilityZone,
  HospitalType,
  NearbyAmenities,
  PriorityCategory,
  RealHospitalRecord,
  ResourceStatus,
  ResourceType,
} from '../../types';

// Deterministic FNV-1a hash + Mulberry32 PRNG seeded by hospital ID
function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr: string) {
  let a = hashSeed(seedStr);
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type HospitalSizeTier = 'large' | 'medium' | 'small';

export function inferHospitalSizeTier(record: Pick<RealHospitalRecord, 'name' | 'reviewCount' | 'type'>): HospitalSizeTier {
  const majorRegex =
    /ruby hall|jehangir|sassoon|sahyadri|deenanath|kem hospital|poona hospital|sanchet|manipal|jupiter|aditya birla|d\.?y\.?\s*patil|ycm|noble hospital|inamdar|columbia asia|bharati|command hospital|afmc/i;
  if (majorRegex.test(record.name) || record.reviewCount >= 900 || record.type === 'Government') {
    if (/clinic|nursing home|maternity home|eye/i.test(record.name) && record.reviewCount < 400) {
      return 'small';
    }
    return 'large';
  }
  if (record.reviewCount >= 200 || /multispecial/i.test(record.name)) {
    return 'medium';
  }
  return 'small';
}

function buildSeatGrid(params: {
  zoneId: string;
  floorId: string;
  originX: number;
  originY: number;
  rows: number;
  cols: number;
  rng: () => number;
  occupancyRate: number;
  hasPriorityRow?: boolean;
  hasWheelchairSpots?: boolean;
  prefix: string;
}): FacilityResource[] {
  const items: FacilityResource[] = [];
  const spacingX = 28;
  const spacingY = 30;

  for (let r = 0; r < params.rows; r++) {
    for (let c = 0; c < params.cols; c++) {
      const idx = r * params.cols + c + 1;
      const id = `${params.zoneId}-${params.prefix}${r + 1}-${c + 1}`;
      const label = `${params.prefix}${String.fromCharCode(65 + r)}${c + 1}`;
      let type: ResourceType = 'Seat';
      let priorityCategory: PriorityCategory = 'general';

      if (params.hasWheelchairSpots && r === 0 && (c === 0 || c === params.cols - 1)) {
        type = 'WheelchairSpot';
        priorityCategory = 'disabled';
      } else if (params.hasPriorityRow && r === 0) {
        type = 'PrioritySeat';
        priorityCategory = c % 2 === 0 ? 'senior citizen' : 'pregnant';
      } else if (r === 1 && c === 0 && params.hasPriorityRow) {
        type = 'PrioritySeat';
        priorityCategory = 'child with parent';
      }

      const roll = params.rng();
      let status: ResourceStatus = 'available';
      if (roll < params.occupancyRate * 0.85) status = 'occupied';
      else if (roll < params.occupancyRate) status = 'reserved';
      else if (roll > 0.97) status = 'cleaning';
      else if (roll > 0.992) status = 'maintenance';

      const nearbyAmenities: NearbyAmenities = {
        nearWashroom: c >= params.cols - 2,
        nearExit: r === params.rows - 1,
        nearAC: r === 0 || r === 1,
        nearWater: c === 0 && r === params.rows - 1,
        aisle: c === 0 || c === params.cols - 1 || c === Math.floor(params.cols / 2),
        awayFromEmergencyNoise: c >= Math.floor(params.cols / 2),
      };

      items.push({
        id,
        label,
        zoneId: params.zoneId,
        floorId: params.floorId,
        row: r + 1,
        col: c + 1,
        x: params.originX + c * spacingX + (c >= Math.floor(params.cols / 2) ? 14 : 0),
        y: params.originY + r * spacingY,
        rotation: 0,
        type,
        status,
        priorityCategory,
        nearbyAmenities,
        equipment: idx === 1 && type === 'WheelchairSpot' ? ['150cm turning circle', 'Grab rail'] : undefined,
      });
    }
  }
  return items;
}

function buildBedGrid(params: {
  zoneId: string;
  floorId: string;
  originX: number;
  originY: number;
  rows: number;
  cols: number;
  bedType: ResourceType;
  rng: () => number;
  occupancyRate: number;
  prefix: string;
}): FacilityResource[] {
  const items: FacilityResource[] = [];
  const spacingX = 48;
  const spacingY = 56;

  for (let r = 0; r < params.rows; r++) {
    for (let c = 0; c < params.cols; c++) {
      const id = `${params.zoneId}-${params.prefix}${r + 1}-${c + 1}`;
      const label = `${params.prefix}-${r * params.cols + c + 1}`;
      const roll = params.rng();
      let status: ResourceStatus = 'available';
      if (roll < params.occupancyRate) status = 'occupied';
      else if (roll < params.occupancyRate + 0.08) status = 'reserved';
      else if (roll > 0.94) status = 'cleaning';

      const equipment =
        params.bedType === 'BedICU'
          ? ['Oxygen line', 'Multipara monitor', 'Ventilator ready', 'Syringe pump']
          : params.bedType === 'BedIsolation'
          ? ['HEPA negative pressure', 'Oxygen port', 'Monitor']
          : params.bedType === 'StretcherBay'
          ? ['Crash cart nearby', 'Oxygen cylinder', 'Pulse oximeter']
          : ['Oxygen port', 'Nurse call button'];

      items.push({
        id,
        label,
        zoneId: params.zoneId,
        floorId: params.floorId,
        row: r + 1,
        col: c + 1,
        x: params.originX + c * spacingX,
        y: params.originY + r * spacingY,
        rotation: 0,
        type: params.bedType,
        status,
        priorityCategory: params.bedType === 'BedICU' || params.bedType === 'StretcherBay' ? 'emergency' : 'general',
        nearbyAmenities: {
          nearAC: true,
          nearWashroom: c === params.cols - 1,
          aisle: true,
        },
        equipment,
      });
    }
  }
  return items;
}

export function generateFacilityLayout(
  hospital: Pick<RealHospitalRecord, 'id' | 'name' | 'reviewCount' | 'type' | 'specialties'>,
  surgeMode = false
): FacilityLayout {
  const rng = createRng(hospital.id);
  const tier = inferHospitalSizeTier(hospital);
  const baseOcc = surgeMode ? 0.82 : tier === 'large' ? 0.62 : tier === 'medium' ? 0.52 : 0.42;

  const waitingRows = tier === 'large' ? 5 : tier === 'medium' ? 4 : 3;
  const waitingCols = tier === 'large' ? 8 : tier === 'medium' ? 6 : 5;
  const icuRows = tier === 'large' ? 3 : tier === 'medium' ? 2 : 1;
  const icuCols = tier === 'large' ? 5 : tier === 'medium' ? 4 : 4;
  const wardRows = tier === 'large' ? 4 : tier === 'medium' ? 3 : 2;
  const wardCols = tier === 'large' ? 6 : tier === 'medium' ? 5 : 4;

  // Floor 0: Ground Floor
  const groundZones: FacilityZone[] = [
    {
      id: 'z-reception',
      name: 'Reception & Registration',
      type: 'Reception',
      floorId: 'f-ground',
      x: 30,
      y: 30,
      width: 240,
      height: 120,
      doorPoint: { x: 150, y: 150 },
      accessibleViaRamp: true,
      accessibleViaLift: true,
      description: 'Central reception, ABHA / QR check-in kiosks, and wheelchair assistance desk.',
      resources: [
        {
          id: 'z-reception-c1',
          label: 'Desk 1 (Priority)',
          zoneId: 'z-reception',
          floorId: 'f-ground',
          row: 1,
          col: 1,
          x: 70,
          y: 80,
          rotation: 0,
          type: 'CounterWindow',
          status: 'available',
          priorityCategory: 'senior citizen',
          nearbyAmenities: { nearExit: true, nearWater: true },
        },
        {
          id: 'z-reception-c2',
          label: 'Desk 2 (General)',
          zoneId: 'z-reception',
          floorId: 'f-ground',
          row: 1,
          col: 2,
          x: 150,
          y: 80,
          rotation: 0,
          type: 'CounterWindow',
          status: 'occupied',
          priorityCategory: 'general',
          nearbyAmenities: { nearExit: true },
        },
        {
          id: 'z-reception-c3',
          label: 'QR Check-in',
          zoneId: 'z-reception',
          floorId: 'f-ground',
          row: 1,
          col: 3,
          x: 220,
          y: 80,
          rotation: 0,
          type: 'CounterWindow',
          status: 'available',
          priorityCategory: 'general',
          nearbyAmenities: { nearExit: true },
        },
      ],
    },
    {
      id: 'z-emergency',
      name: 'Emergency / Triage Bay',
      type: 'Emergency/Triage',
      floorId: 'f-ground',
      x: 300,
      y: 30,
      width: 260,
      height: 150,
      doorPoint: { x: 300, y: 110 },
      accessibleViaRamp: true,
      accessibleViaLift: true,
      description: '24x7 Red/Yellow/Green triage bays with oxygen, cardiac monitor & crash cart.',
      visitingHours: 'Restricted — 1 attendant',
      resources: buildBedGrid({
        zoneId: 'z-emergency',
        floorId: 'f-ground',
        originX: 330,
        originY: 78,
        rows: 1,
        cols: tier === 'large' ? 5 : 3,
        bedType: 'StretcherBay',
        rng,
        occupancyRate: baseOcc,
        prefix: 'ER',
      }),
    },
    {
      id: 'z-opd-wait',
      name: 'OPD Waiting Hall',
      type: 'OPD Waiting Hall',
      floorId: 'f-ground',
      x: 30,
      y: 195,
      width: 310,
      height: 215,
      doorPoint: { x: 185, y: 195 },
      accessibleViaRamp: true,
      accessibleViaLift: true,
      description: 'Main air-conditioned waiting hall with priority rows, wheelchair turning bays & token display.',
      resources: buildSeatGrid({
        zoneId: 'z-opd-wait',
        floorId: 'f-ground',
        originX: 55,
        originY: 245,
        rows: waitingRows,
        cols: waitingCols,
        rng,
        occupancyRate: baseOcc,
        hasPriorityRow: true,
        hasWheelchairSpots: true,
        prefix: 'S',
      }),
    },
    {
      id: 'z-consult',
      name: 'Consultation Rooms 1–4',
      type: 'Consultation Room',
      floorId: 'f-ground',
      x: 370,
      y: 210,
      width: 190,
      height: 130,
      doorPoint: { x: 370, y: 270 },
      accessibleViaRamp: true,
      accessibleViaLift: true,
      description: 'Physician examination chambers adjacent to the OPD waiting hall.',
      resources: buildSeatGrid({
        zoneId: 'z-consult',
        floorId: 'f-ground',
        originX: 400,
        originY: 260,
        rows: 2,
        cols: 3,
        rng,
        occupancyRate: 0.45,
        prefix: 'CR',
      }),
    },
    {
      id: 'z-pharmacy',
      name: '24x7 Pharmacy Queue',
      type: 'Pharmacy Queue',
      floorId: 'f-ground',
      x: 590,
      y: 30,
      width: 180,
      height: 150,
      doorPoint: { x: 590, y: 120 },
      accessibleViaRamp: true,
      accessibleViaLift: true,
      description: 'Dispensing counters with generic & Jan Aushadhi options where available.',
      resources: buildSeatGrid({
        zoneId: 'z-pharmacy',
        floorId: 'f-ground',
        originX: 615,
        originY: 85,
        rows: 2,
        cols: 4,
        rng,
        occupancyRate: baseOcc * 0.9,
        prefix: 'PH',
      }),
    },
    {
      id: 'z-billing',
      name: 'Billing & PM-JAY / MJPJAY Desk',
      type: 'Billing Queue',
      floorId: 'f-ground',
      x: 590,
      y: 210,
      width: 180,
      height: 130,
      doorPoint: { x: 590, y: 265 },
      accessibleViaRamp: true,
      accessibleViaLift: true,
      description: 'Cashless insurance, Ayushman Bharat & MJPJAY scheme verification counter.',
      resources: buildSeatGrid({
        zoneId: 'z-billing',
        floorId: 'f-ground',
        originX: 615,
        originY: 260,
        rows: 2,
        cols: 3,
        rng,
        occupancyRate: baseOcc * 0.75,
        prefix: 'BL',
      }),
    },
    {
      id: 'z-diagnostics',
      name: 'Diagnostics Waiting (MRI / CT / X-Ray)',
      type: 'Diagnostics Waiting',
      floorId: 'f-ground',
      x: 370,
      y: 360,
      width: 240,
      height: 115,
      doorPoint: { x: 370, y: 405 },
      accessibleViaRamp: true,
      accessibleViaLift: true,
      description: 'Imaging & pathology collection waiting lounge.',
      resources: buildSeatGrid({
        zoneId: 'z-diagnostics',
        floorId: 'f-ground',
        originX: 395,
        originY: 405,
        rows: 2,
        cols: 5,
        rng,
        occupancyRate: baseOcc * 0.85,
        hasPriorityRow: true,
        prefix: 'DX',
      }),
    },
    {
      id: 'z-cafeteria',
      name: 'Cafeteria & Prayer Room',
      type: 'Cafeteria',
      floorId: 'f-ground',
      x: 630,
      y: 360,
      width: 140,
      height: 115,
      doorPoint: { x: 630, y: 405 },
      accessibleViaRamp: true,
      accessibleViaLift: true,
      description: 'Patient-attendant dining, drinking water station, and quiet prayer/meditation room.',
      resources: buildSeatGrid({
        zoneId: 'z-cafeteria',
        floorId: 'f-ground',
        originX: 650,
        originY: 405,
        rows: 2,
        cols: 3,
        rng,
        occupancyRate: 0.4,
        prefix: 'CF',
      }),
    },
  ];

  // Floor 1: Wards & Maternity / Pediatrics
  const firstZones: FacilityZone[] = [
    {
      id: 'z-general-ward',
      name: 'General & Oxygen Ward',
      type: 'General Ward',
      floorId: 'f-first',
      x: 30,
      y: 40,
      width: 340,
      height: 270,
      doorPoint: { x: 200, y: 310 },
      accessibleViaRamp: true,
      accessibleViaLift: true,
      description: 'Multi-bed inpatient ward with central oxygen lines and nursing station.',
      visitingHours: '11:00 AM–1:00 PM & 5:00 PM–7:00 PM',
      resources: buildBedGrid({
        zoneId: 'z-general-ward',
        floorId: 'f-first',
        originX: 55,
        originY: 90,
        rows: wardRows,
        cols: wardCols,
        bedType: 'BedGeneral',
        rng,
        occupancyRate: baseOcc,
        prefix: 'GW',
      }),
    },
    {
      id: 'z-maternity',
      name: 'Maternity & Pediatric Wing',
      type: 'Maternity Ward',
      floorId: 'f-first',
      x: 400,
      y: 40,
      width: 350,
      height: 270,
      doorPoint: { x: 400, y: 170 },
      accessibleViaRamp: true,
      accessibleViaLift: true,
      description: 'Mother-child suites and pediatric observation beds.',
      visitingHours: '4:00 PM–7:00 PM',
      resources: buildBedGrid({
        zoneId: 'z-maternity',
        floorId: 'f-first',
        originX: 430,
        originY: 95,
        rows: 2,
        cols: tier === 'large' ? 5 : 4,
        bedType: 'BedMaternity',
        rng,
        occupancyRate: baseOcc * 0.9,
        prefix: 'MP',
      }),
    },
    {
      id: 'z-daycare',
      name: 'Dialysis & Day Care Chairs',
      type: 'Consultation Room',
      floorId: 'f-first',
      x: 30,
      y: 340,
      width: 720,
      height: 130,
      doorPoint: { x: 390, y: 340 },
      accessibleViaRamp: true,
      accessibleViaLift: true,
      description: 'Recliner bays for chemotherapy, dialysis, and short-stay IV infusions.',
      resources: buildSeatGrid({
        zoneId: 'z-daycare',
        floorId: 'f-first',
        originX: 70,
        originY: 395,
        rows: 2,
        cols: 8,
        rng,
        occupancyRate: baseOcc * 0.8,
        prefix: 'DC',
      }).map((r) => ({ ...r, type: 'ChairRecliner' as ResourceType })),
    },
  ];

  // Floor 2: Critical Care (ICU, NICU/PICU, Isolation)
  const secondZones: FacilityZone[] = [
    {
      id: 'z-icu',
      name: 'Intensive Care Unit (ICU)',
      type: 'ICU',
      floorId: 'f-second',
      x: 30,
      y: 40,
      width: 340,
      height: 270,
      doorPoint: { x: 200, y: 310 },
      accessibleViaRamp: false,
      accessibleViaLift: true,
      description: '24x7 critical care with ventilators, central cardiac telemetry, and 1:1 nursing.',
      visitingHours: '5:00 PM–6:00 PM (1 family member)',
      resources: buildBedGrid({
        zoneId: 'z-icu',
        floorId: 'f-second',
        originX: 60,
        originY: 95,
        rows: icuRows,
        cols: icuCols,
        bedType: 'BedICU',
        rng,
        occupancyRate: baseOcc,
        prefix: 'ICU',
      }),
    },
    {
      id: 'z-nicu',
      name: 'NICU / PICU & Isolation',
      type: 'NICU/PICU',
      floorId: 'f-second',
      x: 400,
      y: 40,
      width: 350,
      height: 270,
      doorPoint: { x: 400, y: 170 },
      accessibleViaRamp: false,
      accessibleViaLift: true,
      description: 'Neonatal & pediatric intensive care + negative-pressure isolation beds.',
      visitingHours: 'Parents only (PPE required)',
      resources: buildBedGrid({
        zoneId: 'z-nicu',
        floorId: 'f-second',
        originX: 430,
        originY: 95,
        rows: 2,
        cols: tier === 'large' ? 4 : 3,
        bedType: 'BedPediatric',
        rng,
        occupancyRate: baseOcc * 0.85,
        prefix: 'PICU',
      }),
    },
    {
      id: 'z-icu-wait',
      name: 'ICU Family Waiting Lounge',
      type: 'OPD Waiting Hall',
      floorId: 'f-second',
      x: 30,
      y: 340,
      width: 720,
      height: 130,
      doorPoint: { x: 390, y: 340 },
      accessibleViaRamp: false,
      accessibleViaLift: true,
      description: 'Quiet family lounge with counselor desk, charging points, and live status display.',
      resources: buildSeatGrid({
        zoneId: 'z-icu-wait',
        floorId: 'f-second',
        originX: 80,
        originY: 395,
        rows: 2,
        cols: 7,
        rng,
        occupancyRate: 0.48,
        hasPriorityRow: true,
        prefix: 'FW',
      }),
    },
  ];

  const floors: FacilityFloor[] = [
    {
      id: 'f-ground',
      level: 0,
      name: 'Ground Floor (OPD & Emergency)',
      width: 800,
      height: 500,
      entrancePoint: { x: 150, y: 165 },
      liftPoint: { x: 355, y: 170 },
      rampPoint: { x: 110, y: 165 },
      washroomPoint: { x: 325, y: 395 },
      zones: groundZones,
    },
    {
      id: 'f-first',
      level: 1,
      name: '1st Floor (Wards & Maternity)',
      width: 800,
      height: 500,
      entrancePoint: { x: 385, y: 325 },
      liftPoint: { x: 385, y: 325 },
      rampPoint: { x: 355, y: 325 },
      washroomPoint: { x: 385, y: 60 },
      zones: firstZones,
    },
    {
      id: 'f-second',
      level: 2,
      name: '2nd Floor (ICU & NICU/PICU)',
      width: 800,
      height: 500,
      entrancePoint: { x: 385, y: 325 },
      liftPoint: { x: 385, y: 325 },
      rampPoint: { x: 355, y: 325 },
      washroomPoint: { x: 385, y: 60 },
      zones: secondZones,
    },
  ];

  const hourlyOccupancyCurve = [
    { hour: 8, label: '8 AM', occupancyPct: 34 },
    { hour: 9, label: '9 AM', occupancyPct: 58 },
    { hour: 10, label: '10 AM', occupancyPct: 82 },
    { hour: 11, label: '11 AM', occupancyPct: 76 },
    { hour: 12, label: '12 PM', occupancyPct: 48 },
    { hour: 13, label: '1 PM', occupancyPct: 42 },
    { hour: 15, label: '3 PM', occupancyPct: 51 },
    { hour: 17, label: '5 PM', occupancyPct: 79 },
    { hour: 19, label: '7 PM', occupancyPct: 84 },
    { hour: 21, label: '9 PM', occupancyPct: 44 },
    { hour: 23, label: '11 PM', occupancyPct: 28 },
  ].map((pt) => ({
    ...pt,
    occupancyPct: Math.min(96, Math.round(pt.occupancyPct * (surgeMode ? 1.2 : 0.9 + rng() * 0.2))),
  }));

  return {
    hospitalId: hospital.id,
    hospitalName: hospital.name,
    isRepresentative: true,
    floors,
    hourlyOccupancyCurve,
  };
}

export function deriveBedSummaryFromLayout(layout: FacilityLayout) {
  let icuTotal = 0;
  let icuAvailable = 0;
  let generalTotal = 0;
  let generalAvailable = 0;
  let maternityBeds = 0;
  let pediatricBeds = 0;
  let isolationBeds = 0;
  let opdSeatsTotal = 0;
  let opdSeatsAvailable = 0;

  for (const floor of layout.floors) {
    for (const zone of floor.zones) {
      for (const res of zone.resources) {
        if (res.type === 'BedICU') {
          icuTotal++;
          if (res.status === 'available') icuAvailable++;
        } else if (res.type === 'BedGeneral') {
          generalTotal++;
          if (res.status === 'available') generalAvailable++;
        } else if (res.type === 'BedMaternity') {
          maternityBeds++;
          generalTotal++;
          if (res.status === 'available') generalAvailable++;
        } else if (res.type === 'BedPediatric') {
          pediatricBeds++;
        } else if (res.type === 'BedIsolation') {
          isolationBeds++;
        } else if (
          zone.type === 'OPD Waiting Hall' &&
          (res.type === 'Seat' || res.type === 'PrioritySeat' || res.type === 'WheelchairSpot')
        ) {
          opdSeatsTotal++;
          if (res.status === 'available') opdSeatsAvailable++;
        }
      }
    }
  }

  return {
    icuTotal,
    icuAvailable,
    generalTotal,
    generalAvailable,
    maternityBeds,
    pediatricBeds,
    isolationBeds,
    opdSeatsTotal,
    opdSeatsAvailable,
  };
}

export function validateCustomLayoutJson(raw: unknown, hospitalId: string, hospitalName: string): FacilityLayout | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.floors) || obj.floors.length === 0) return null;
  const floors = obj.floors as FacilityFloor[];
  for (const f of floors) {
    if (!f.id || !f.name || !Array.isArray(f.zones)) return null;
  }
  return {
    hospitalId,
    hospitalName,
    isRepresentative: false,
    customSourceName: typeof obj.customSourceName === 'string' ? obj.customSourceName : 'Uploaded Hospital Layout JSON',
    floors,
    hourlyOccupancyCurve: Array.isArray(obj.hourlyOccupancyCurve)
      ? (obj.hourlyOccupancyCurve as FacilityLayout['hourlyOccupancyCurve'])
      : [
          { hour: 9, label: '9 AM', occupancyPct: 55 },
          { hour: 12, label: '12 PM', occupancyPct: 40 },
          { hour: 18, label: '6 PM', occupancyPct: 75 },
        ],
  };
}

export function applyHospitalTypeToTheme(type: HospitalType): string {
  if (type === 'Government') return '#0B1F3A';
  if (type === 'Trust/Charitable') return '#15803D';
  return '#0284C7';
}
