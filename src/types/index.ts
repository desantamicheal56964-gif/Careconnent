export type Language = 'en' | 'hi' | 'mr';

export type HospitalType = 'Government' | 'Private' | 'Trust/Charitable';
export type TypeConfidence = 'high' | 'medium' | 'low';

export type NeedType =
  | 'Emergency'
  | 'Planned OPD'
  | 'Surgery'
  | 'Maternity'
  | 'Diagnostics'
  | 'Checkup';

export type UrgencyLevel = 'emergency' | 'urgent' | 'soon' | 'routine' | 'self-care';

export interface HospitalProvenance {
  source: 'google' | 'osm' | 'both' | 'user-reported';
  placeId: string;
  osmId?: string;
  fetchedAt: string;
  verifiedFields: string[];
  typeConfidence: TypeConfidence;
}

export interface HospitalAccessibility {
  wheelchairEntrance: boolean | null;
  wheelchairParking: boolean | null;
  wheelchairRestroom: boolean | null;
  wheelchairSeating: boolean | null;
  ramps: boolean;
  lifts: boolean;
  brailleSignage: boolean;
  signLanguageSupport: boolean;
}

export interface HospitalBedsSimulated {
  icuTotal: number;
  icuAvailable: number;
  generalTotal: number;
  generalAvailable: number;
  oxygenBeds: number;
  ventilators: number;
  maternityBeds: number;
  pediatricBeds: number;
  isolationBeds: number;
  nicuPicu: boolean;
}

export interface HospitalBloodStock {
  'A+': number;
  'A-': number;
  'B+': number;
  'B-': number;
  'AB+': number;
  'AB-': number;
  'O+': number;
  'O-': number;
}

export interface RealHospitalRecord {
  id: string;
  name: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  phone: string | null;
  emergencyPhone: string | null;
  website: string | null;
  googleMapsUri: string | null;
  type: HospitalType;
  specialties: string[];
  specialtiesVerified: boolean;
  openingHoursText: string[];
  is24Hours: boolean;
  isOpenNow: boolean | null;
  emergencyStatus: 'Confirmed 24x7' | 'Likely (verify by phone)' | 'Daytime / Check phone';
  rating: number | null;
  reviewCount: number;
  photoReference: string | null;
  editorialSummary: string | null;
  reviewSummary: string | null;
  types: string[];
  primaryType: string | null;
  accessibility: HospitalAccessibility;
  provenance: HospitalProvenance;
}

export interface Hospital extends RealHospitalRecord {
  // Operational / simulated clinical metrics (explicitly labeled Simulated in UI)
  traumaLevel: 'Level I' | 'Level II' | 'Level III' | 'Basic ER';
  ambulanceAvailable: boolean;
  beds: HospitalBedsSimulated;
  averageOpdWaitMinutes: number;
  consultationFeeRange: [number, number];
  estimatedCostLevel: 1 | 2 | 3 | 4 | 5;
  accreditation: string[];
  acceptedSchemes: string[];
  facilities: string[];
  languagesSpoken: string[];
  bloodStock: HospitalBloodStock;
  // Computed runtime fields
  distanceKm?: number;
  etaMinutes?: number;
  etaSource?: 'routes-api' | 'haversine';
  travelDistanceMeters?: number;
}

export interface TimeSlot {
  id: string;
  time: string;
  period: 'Morning' | 'Afternoon' | 'Evening';
  status: 'available' | 'booked' | 'blocked' | 'past';
}

export interface Doctor {
  id: string;
  hospitalId: string;
  name: string;
  gender: 'Male' | 'Female';
  initials: string;
  avatarTone: 'navy' | 'info' | 'care';
  specialty: string;
  subSpecialty: string;
  qualifications: string;
  college: string;
  yearsOfExperience: number;
  languages: string[];
  consultationFee: number;
  rating: number;
  patientsTreated: number;
  about: string;
  demoRegNo: string;
  availableDays: string[];
  slotDurationMinutes: number;
  teleconsultEligible: boolean;
  isDemo: true;
}

export interface CriterionBreakdown {
  key: keyof RankingWeights;
  label: string;
  rawScore: number; // 0..100
  weight: number; // normalized 0..1
  contribution: number; // points added to 0..100
}

export interface RankedHospital {
  hospital: Hospital;
  score: number;
  rank: number;
  excluded: boolean;
  exclusionReasons: string[];
  reasons: string[];
  breakdown: CriterionBreakdown[];
  crowdLevel: 'Low' | 'Medium' | 'High';
  availableSeatsCount: number;
  accessibilityScore: number;
}

export interface RankingWeights {
  distance: number;
  specialty: number;
  emergency: number;
  rating: number;
  waitTime: number;
  cost: number;
  beds: number;
  scheme: number;
  accessibility: number;
  comfort: number;
}

export interface FinderFilters {
  query: string;
  specialties: string[];
  needType: NeedType;
  hospitalTypes: HospitalType[];
  maxBudget: number;
  maxDistanceKm: number;
  minRating: number;
  openNowOnly: boolean;
  icuNeeded: boolean;
  scheme: string;
  wheelchairRequired: boolean;
  language: string;
  sortBy: 'best' | 'nearest' | 'rating' | 'wait' | 'cost' | 'beds';
}

export interface SpecialtySuggestion {
  name: string;
  confidence: number;
  reason: string;
}

export interface TriageResult {
  summary: string;
  urgencyLevel: UrgencyLevel;
  urgencyScore: number;
  possibleSpecialties: SpecialtySuggestion[];
  redFlags: string[];
  selfCareTips: string[];
  whenToSeeDoctor: string;
  suggestedNeedType: NeedType;
  recommendedTests: string[];
  followUpQuestions: string[];
  disclaimer: string;
  source: 'gemini' | 'fallback';
  language: Language;
  timestamp: string;
}

export interface SymptomHistoryEntry {
  id: string;
  input: string;
  context: {
    ageGroup?: string;
    duration?: string;
    severity?: number;
    conditions?: string;
    pregnant?: boolean;
  };
  result: TriageResult;
}

export interface Appointment {
  id: string;
  hospitalId: string;
  hospitalName: string;
  hospitalAddress: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  date: string; // YYYY-MM-DD
  slotId: string;
  slotTime: string;
  patientName: string;
  patientAge: number;
  patientPhone: string;
  reason: string;
  bookingForOther: boolean;
  teleconsult: boolean;
  sharedRecordIds: string[];
  seatId?: string;
  seatLabel?: string;
  bookingKind?: 'opd' | 'bed';
  bedType?: string;
  floorName?: string;
  tokenNumber: number;
  nowServingToken: number;
  estimatedWaitMinutes: number;
  fee: number;
  status: 'upcoming' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
}

export interface MedicalId {
  fullName: string;
  bloodGroup: string;
  allergies: string;
  conditions: string;
  medications: string;
  updatedAt?: string;
}

export interface HealthRecordItem {
  id: string;
  title: string;
  category: 'Prescription' | 'Lab report' | 'Scan' | 'Discharge summary';
  date: string;
  fileName: string;
  mimeType: string;
  dataUrl?: string;
  extractedText?: string;
  aiSummary?: {
    summary: string;
    flaggedValues: Array<{ label: string; value: string; flag: 'high' | 'low' | 'normal' }>;
    disclaimer: string;
  };
}

export interface BloodDonor {
  id: string;
  firstName: string;
  bloodGroup: keyof HospitalBloodStock;
  area: string;
  available: boolean;
  registeredAt: string;
  isDemo?: boolean;
}

export interface MedicationReminder {
  id: string;
  medicineName: string;
  dosageNote: string;
  time: string; // HH:MM
  takenToday: boolean;
}

// ====================================================
// Addendum B: Facility > Floor > Zone > Resource
// ====================================================

export type ZoneType =
  | 'Reception'
  | 'OPD Waiting Hall'
  | 'Consultation Room'
  | 'Emergency/Triage'
  | 'General Ward'
  | 'ICU'
  | 'NICU/PICU'
  | 'Maternity Ward'
  | 'Diagnostics Waiting'
  | 'Pharmacy Queue'
  | 'Billing Queue'
  | 'Cafeteria'
  | 'Prayer Room';

export type ResourceType =
  | 'Seat'
  | 'PrioritySeat'
  | 'WheelchairSpot'
  | 'StretcherBay'
  | 'BedGeneral'
  | 'BedICU'
  | 'BedIsolation'
  | 'BedMaternity'
  | 'BedPediatric'
  | 'ChairRecliner'
  | 'CounterWindow';

export type ResourceStatus =
  | 'available'
  | 'occupied'
  | 'reserved'
  | 'cleaning'
  | 'maintenance'
  | 'selected';

export type PriorityCategory =
  | 'senior citizen'
  | 'pregnant'
  | 'disabled'
  | 'child with parent'
  | 'emergency'
  | 'general';

export interface NearbyAmenities {
  nearWashroom?: boolean;
  nearExit?: boolean;
  nearAC?: boolean;
  nearWater?: boolean;
  aisle?: boolean;
  awayFromEmergencyNoise?: boolean;
}

export interface FacilityResource {
  id: string;
  label: string;
  zoneId: string;
  floorId: string;
  row: number;
  col: number;
  x: number; // SVG / world unit
  y: number; // SVG / world unit
  rotation: number;
  type: ResourceType;
  status: ResourceStatus;
  priorityCategory: PriorityCategory;
  nearbyAmenities: NearbyAmenities;
  equipment?: string[];
  reservedFor?: string; // appointmentId
  reservedUntil?: string;
}

export interface FacilityZone {
  id: string;
  name: string;
  type: ZoneType;
  floorId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  doorPoint: { x: number; y: number };
  accessibleViaRamp: boolean;
  accessibleViaLift: boolean;
  description: string;
  visitingHours?: string;
  resources: FacilityResource[];
}

export interface FacilityFloor {
  id: string;
  level: number; // 0 = Ground, 1 = 1st, 2 = 2nd
  name: string;
  width: number;
  height: number;
  entrancePoint: { x: number; y: number };
  liftPoint: { x: number; y: number };
  rampPoint: { x: number; y: number };
  washroomPoint: { x: number; y: number };
  zones: FacilityZone[];
}

export interface FacilityLayout {
  hospitalId: string;
  hospitalName: string;
  isRepresentative: boolean;
  customSourceName?: string;
  floors: FacilityFloor[];
  hourlyOccupancyCurve: Array<{ hour: number; label: string; occupancyPct: number }>;
}

export interface UserLocation {
  lat: number;
  lng: number;
  areaName: string;
  accuracyMeters?: number;
  source: 'gps' | 'manual' | 'default';
}

export * from './operations';
