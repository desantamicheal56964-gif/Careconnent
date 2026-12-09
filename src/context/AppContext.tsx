import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Appointment,
  BloodDonor,
  EmergencyContact,
  FacilityLayout,
  FinderFilters,
  HealthRecordItem,
  Hospital,
  Language,
  MedicalId,
  MedicationReminder,
  NeedType,
  RankedHospital,
  RankingWeights,
  RealHospitalRecord,
  SymptomHistoryEntry,
  UserLocation,
} from '../types';
import { PUNE_AREA_PRESETS, PUNE_CENTER, findNearestAreaName } from '../lib/geo';
import {
  getCachedLivePlaces,
  hydrateHospitalOperationalState,
  loadSnapshotRecords,
  refreshVisibleAreaFromGooglePlaces,
  saveReportedHospital,
} from '../lib/hospitalSource';
import { DEFAULT_WEIGHTS_BY_NEED, rankHospitals, type RouteEtaEntry } from '../lib/ranking';
import type { SeatReservationRecord } from '../lib/layout/reservation';
import { idbCacheClear, idbCacheGet, idbCacheSet, safeLocalGet, safeLocalRemove, safeLocalSet } from '../lib/storage';
import { validateCustomLayoutJson } from '../lib/layout/generator';

export type AppPage =
  | 'home'
  | 'finder'
  | 'providers'
  | 'directory'
  | 'detail'
  | 'guide'
  | 'appointments'
  | 'requests'
  | 'dashboard'
  | 'emergency'
  | 'welfare'
  | 'records'
  | 'donors'
  | 'wellness'
  | 'provider'
  | 'volunteer'
  | 'command-center';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'care' | 'info' | 'warning' | 'emergency';
}

export interface NotificationItem {
  id: string;
  title: string;
  time: string;
  read: boolean;
}

const DEFAULT_FILTERS: FinderFilters = {
  query: '',
  specialties: [],
  needType: 'Planned OPD',
  hospitalTypes: [],
  maxBudget: 2500,
  maxDistanceKm: 15,
  minRating: 0,
  openNowOnly: false,
  icuNeeded: false,
  scheme: 'Any',
  wheelchairRequired: false,
  language: 'Any',
  sortBy: 'best',
};

const SEED_DONORS: BloodDonor[] = [
  { id: 'd1', firstName: 'Pranav K.', bloodGroup: 'O+', area: 'Kothrud', available: true, registeredAt: '2026-02-01', isDemo: true },
  { id: 'd2', firstName: 'Snehal M.', bloodGroup: 'B+', area: 'Hadapsar', available: true, registeredAt: '2026-02-04', isDemo: true },
  { id: 'd3', firstName: 'Rohan D.', bloodGroup: 'A+', area: 'Baner', available: true, registeredAt: '2026-02-06', isDemo: true },
  { id: 'd4', firstName: 'Megha S.', bloodGroup: 'O-', area: 'Shivajinagar', available: true, registeredAt: '2026-02-10', isDemo: true },
  { id: 'd5', firstName: 'Vikram P.', bloodGroup: 'AB+', area: 'Pimpri-Chinchwad', available: true, registeredAt: '2026-02-12', isDemo: true },
  { id: 'd6', firstName: 'Aditi J.', bloodGroup: 'B-', area: 'Viman Nagar', available: true, registeredAt: '2026-02-14', isDemo: true },
];

const SEED_MEDS: MedicationReminder[] = [
  { id: 'm1', medicineName: 'Vitamin D3 60K', dosageNote: 'Once weekly after breakfast', time: '09:00', takenToday: false },
  { id: 'm2', medicineName: 'Metformin 500mg (Sample)', dosageNote: 'After dinner with water', time: '20:30', takenToday: false },
];

interface AppContextValue {
  page: AppPage;
  navigate: (page: AppPage, opts?: { hospitalId?: string }) => void;
  selectedHospitalId: string | null;
  setSelectedHospitalId: (id: string | null) => void;
  language: Language;
  setLanguage: (l: Language) => void;
  darkMode: boolean;
  setDarkMode: (v: boolean) => void;
  highContrast: boolean;
  setHighContrast: (v: boolean) => void;
  largeText: boolean;
  setLargeText: (v: boolean) => void;
  seniorMode: boolean;
  setSeniorMode: (v: boolean) => void;
  surgeMode: boolean;
  setSurgeMode: (v: boolean) => void;
  gmpQuotaExceeded: boolean;
  userLocation: UserLocation;
  locationLoading: boolean;
  locateUser: () => void;
  setManualLocation: (lat: number, lng: number, areaName?: string) => void;
  hospitals: Hospital[];
  rankedHospitals: RankedHospital[];
  filters: FinderFilters;
  setFilters: React.Dispatch<React.SetStateAction<FinderFilters>>;
  setNeedType: (need: NeedType) => void;
  weights: RankingWeights;
  setWeights: React.Dispatch<React.SetStateAction<RankingWeights>>;
  compareIds: string[];
  toggleCompare: (hospitalId: string) => void;
  routeMatrix: Record<string, RouteEtaEntry>;
  refreshRouteMatrixForTop10: () => Promise<void>;
  refreshAreaPlaces: (lat: number, lng: number) => Promise<void>;
  reportMissingHospital: (input: {
    name: string;
    area: string;
    address: string;
    lat: number;
    lng: number;
    phone?: string;
    type: RealHospitalRecord['type'];
    specialties: string[];
  }) => RealHospitalRecord;
  appointments: Appointment[];
  addAppointment: (appt: Appointment) => { ok: boolean; error?: string };
  cancelAppointment: (id: string) => void;
  rescheduleAppointment: (id: string, date: string, slotId: string, slotTime: string) => void;
  seatReservations: SeatReservationRecord[];
  addSeatReservation: (rec: SeatReservationRecord) => void;
  customLayouts: Record<string, FacilityLayout>;
  uploadCustomLayout: (hospitalId: string, hospitalName: string, jsonText: string) => { ok: boolean; error?: string };
  symptomHistory: SymptomHistoryEntry[];
  addSymptomHistory: (entry: SymptomHistoryEntry) => void;
  clearSymptomHistory: () => void;
  healthRecords: HealthRecordItem[];
  addHealthRecord: (item: HealthRecordItem) => void;
  updateHealthRecord: (id: string, patch: Partial<HealthRecordItem>) => void;
  deleteAllRecords: () => void;
  medicalId: MedicalId;
  setMedicalId: React.Dispatch<React.SetStateAction<MedicalId>>;
  emergencyContacts: EmergencyContact[];
  setEmergencyContacts: React.Dispatch<React.SetStateAction<EmergencyContact[]>>;
  donors: BloodDonor[];
  registerDonor: (donor: Omit<BloodDonor, 'id' | 'registeredAt'>) => void;
  medReminders: MedicationReminder[];
  setMedReminders: React.Dispatch<React.SetStateAction<MedicationReminder[]>>;
  earnedBadges: string[];
  unlockBadge: (badgeId: string) => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  notifications: NotificationItem[];
  markAllNotificationsRead: () => void;
  activeTourHospitalId: string | null;
  openTourModal: (hospitalId: string) => void;
  closeTourModal: () => void;
  aboutModalOpen: boolean;
  setAboutModalOpen: (v: boolean) => void;
  mapsHelpOpen: boolean;
  setMapsHelpOpen: (v: boolean) => void;
  guidedDemoStep: number | null;
  setGuidedDemoStep: React.Dispatch<React.SetStateAction<number | null>>;
  startGuidedDemo: () => void;
  resetDemoData: () => Promise<void>;
  volunteerHospitalId: string | null;
  setVolunteerHospitalId: (id: string | null) => void;
  requestVolunteerRide: (hospitalId: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [page, setPage] = useState<AppPage>('home');
  const [selectedHospitalId, setSelectedHospitalId] = useState<string | null>(null);

  const [language, setLanguage] = useState<Language>(() => safeLocalGet('swasthpune_lang', 'en'));
  const [darkMode, setDarkMode] = useState<boolean>(() => safeLocalGet('swasthpune_dark', false));
  const [highContrast, setHighContrast] = useState<boolean>(() => safeLocalGet('swasthpune_contrast', false));
  const [largeText, setLargeText] = useState<boolean>(() => safeLocalGet('swasthpune_largetext', false));
  const [seniorMode, setSeniorMode] = useState<boolean>(() => safeLocalGet('swasthpune_senior', false));
  const [surgeMode, setSurgeMode] = useState<boolean>(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);

  const [userLocation, setUserLocation] = useState<UserLocation>(() =>
    safeLocalGet('swasthpune_location', {
      lat: PUNE_CENTER.lat,
      lng: PUNE_CENTER.lng,
      areaName: PUNE_CENTER.areaName,
      source: 'default',
    })
  );
  const [locationLoading, setLocationLoading] = useState(false);

  const [rawRecords, setRawRecords] = useState<RealHospitalRecord[]>(() => loadSnapshotRecords());
  const [tickOffset, setTickOffset] = useState(0);

  const [filters, setFilters] = useState<FinderFilters>(DEFAULT_FILTERS);
  const [weights, setWeights] = useState<RankingWeights>(DEFAULT_WEIGHTS_BY_NEED['Planned OPD']);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [routeMatrix, setRouteMatrix] = useState<Record<string, RouteEtaEntry>>({});
  const lastMatrixKeyRef = useRef<string>('');

  const [appointments, setAppointments] = useState<Appointment[]>(() =>
    safeLocalGet('swasthpune_appointments_v1', [])
  );
  const [seatReservations, setSeatReservations] = useState<SeatReservationRecord[]>(() =>
    safeLocalGet('swasthpune_seat_reservations_v1', [])
  );
  const [customLayouts, setCustomLayouts] = useState<Record<string, FacilityLayout>>(() =>
    safeLocalGet('swasthpune_custom_layouts_v1', {})
  );
  const [symptomHistory, setSymptomHistory] = useState<SymptomHistoryEntry[]>(() =>
    safeLocalGet('swasthpune_symptoms_v1', [])
  );
  const [healthRecords, setHealthRecords] = useState<HealthRecordItem[]>(() =>
    safeLocalGet('swasthpune_records_v1', [])
  );
  const [medicalId, setMedicalId] = useState<MedicalId>(() =>
    safeLocalGet('swasthpune_medical_id_v1', {
      fullName: 'Pune Resident',
      bloodGroup: 'O+',
      allergies: 'None reported',
      conditions: 'None',
      medications: 'None',
    })
  );
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>(() =>
    safeLocalGet('swasthpune_em_contacts_v1', [
      { id: 'ec1', name: 'Family Primary Contact', relation: 'Spouse / Parent', phone: '9822000000' },
    ])
  );
  const [donors, setDonors] = useState<BloodDonor[]>(() =>
    safeLocalGet('swasthpune_donors_v1', SEED_DONORS)
  );
  const [medReminders, setMedReminders] = useState<MedicationReminder[]>(() =>
    safeLocalGet('swasthpune_meds_v1', SEED_MEDS)
  );
  const [earnedBadges, setEarnedBadges] = useState<string[]>(() =>
    safeLocalGet('swasthpune_badges_v1', ['first-visit'])
  );

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: 'n1',
      title: 'SwasthPune verified 657 Pune & PCMC hospitals loaded.',
      time: 'Just now',
      read: false,
    },
  ]);

  const [activeTourHospitalId, setActiveTourHospitalId] = useState<string | null>(null);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [mapsHelpOpen, setMapsHelpOpen] = useState(false);
  const [guidedDemoStep, setGuidedDemoStep] = useState<number | null>(null);
  const [volunteerHospitalId, setVolunteerHospitalId] = useState<string | null>(null);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const unlockBadge = useCallback(
    (badgeId: string) => {
      setEarnedBadges((prev) => {
        if (prev.includes(badgeId)) return prev;
        pushToast({ title: 'Healthy Pune Badge Earned!', description: badgeId.replace(/-/g, ' '), tone: 'care' });
        return [...prev, badgeId];
      });
    },
    [pushToast]
  );

  // Persist user preferences and user records
  useEffect(() => safeLocalSet('swasthpune_lang', language), [language]);
  useEffect(() => safeLocalSet('swasthpune_dark', darkMode), [darkMode]);
  useEffect(() => safeLocalSet('swasthpune_contrast', highContrast), [highContrast]);
  useEffect(() => safeLocalSet('swasthpune_largetext', largeText), [largeText]);
  useEffect(() => safeLocalSet('swasthpune_senior', seniorMode), [seniorMode]);
  useEffect(() => safeLocalSet('swasthpune_location', userLocation), [userLocation]);
  useEffect(() => safeLocalSet('swasthpune_appointments_v1', appointments), [appointments]);
  useEffect(() => safeLocalSet('swasthpune_seat_reservations_v1', seatReservations), [seatReservations]);
  useEffect(() => safeLocalSet('swasthpune_custom_layouts_v1', customLayouts), [customLayouts]);
  useEffect(() => safeLocalSet('swasthpune_symptoms_v1', symptomHistory), [symptomHistory]);
  useEffect(() => safeLocalSet('swasthpune_records_v1', healthRecords), [healthRecords]);
  useEffect(() => safeLocalSet('swasthpune_medical_id_v1', medicalId), [medicalId]);
  useEffect(() => safeLocalSet('swasthpune_em_contacts_v1', emergencyContacts), [emergencyContacts]);
  useEffect(() => safeLocalSet('swasthpune_donors_v1', donors), [donors]);
  useEffect(() => safeLocalSet('swasthpune_meds_v1', medReminders), [medReminders]);
  useEffect(() => safeLocalSet('swasthpune_badges_v1', earnedBadges), [earnedBadges]);

  // Apply root accessibility & theme classes
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    root.classList.toggle('high-contrast', highContrast);
    root.classList.toggle('large-text', largeText || seniorMode);
  }, [darkMode, highContrast, largeText, seniorMode]);

  // Listen for Google Maps Demo Key quota exceeded (Case A)
  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Shift+D secret shortcut for Pune City Surge Simulation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.shiftKey && e.key.toLowerCase() === 'd') {
        setSurgeMode((prev) => {
          const next = !prev;
          pushToast({
            title: next ? 'City Health Surge Mode Activated' : 'Surge Simulation Cleared',
            description: next
              ? 'ICU & OPD occupancy increased across Pune hospitals.'
              : 'Returned to normal simulated occupancy.',
            tone: next ? 'warning' : 'info',
          });
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pushToast]);

  // Merge any cached live Google Places entries on mount
  useEffect(() => {
    getCachedLivePlaces().then((cached) => {
      if (!cached.length) return;
      setRawRecords((prev) => {
        const byName = new Map(prev.map((h) => [h.name.toLowerCase(), h]));
        for (const c of cached) {
          if (!c.name) continue;
          const existing = byName.get(c.name.toLowerCase());
          if (existing) {
            byName.set(c.name.toLowerCase(), {
              ...existing,
              rating: c.rating ?? existing.rating,
              reviewCount: c.reviewCount ?? existing.reviewCount,
              isOpenNow: c.isOpenNow ?? existing.isOpenNow,
              phone: c.phone ?? existing.phone,
              website: c.website ?? existing.website,
              editorialSummary: c.editorialSummary ?? existing.editorialSummary,
              accessibility: c.accessibility ?? existing.accessibility,
            });
          }
        }
        return Array.from(byName.values());
      });
    });
  }, []);

  // Gentle simulated live bed/queue tick every 15s
  useEffect(() => {
    const timer = setInterval(() => {
      setTickOffset((t) => t + 1);
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const hospitals = useMemo(
    () => rawRecords.map((r) => hydrateHospitalOperationalState(r, surgeMode, tickOffset)),
    [rawRecords, surgeMode, tickOffset]
  );

  const rankedHospitals = useMemo(
    () => rankHospitals(hospitals, filters, weights, userLocation, routeMatrix, surgeMode),
    [hospitals, filters, weights, userLocation, routeMatrix, surgeMode]
  );

  const navigate = useCallback((nextPage: AppPage, opts?: { hospitalId?: string }) => {
    if (opts?.hospitalId) setSelectedHospitalId(opts.hospitalId);
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const setNeedType = useCallback((need: NeedType) => {
    setFilters((prev) => ({ ...prev, needType: need }));
    setWeights(DEFAULT_WEIGHTS_BY_NEED[need]);
  }, []);

  const locateUser = useCallback(() => {
    if (!navigator.geolocation) {
      pushToast({
        title: 'Geolocation unavailable',
        description: 'Using Shivajinagar / Pune Centre. You can pick any Pune area manually.',
        tone: 'warning',
      });
      return;
    }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        // Clamp / detect if outside Pune
        const areaName = findNearestAreaName(lat, lng);
        setUserLocation({
          lat,
          lng,
          areaName: `${areaName} (Live GPS)`,
          accuracyMeters: Math.round(pos.coords.accuracy),
          source: 'gps',
        });
        setLocationLoading(false);
        pushToast({ title: 'Location updated', description: `Near ${areaName}`, tone: 'care' });
      },
      () => {
        setLocationLoading(false);
        pushToast({
          title: 'Location permission denied',
          description: 'Select an area like Hadapsar or Kothrud in the location bar.',
          tone: 'info',
        });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [pushToast]);

  const setManualLocation = useCallback(
    (lat: number, lng: number, areaName?: string) => {
      const resolved = areaName || findNearestAreaName(lat, lng);
      setUserLocation({ lat, lng, areaName: resolved, source: 'manual' });
      pushToast({ title: 'Pune area updated', description: resolved, tone: 'info' });
    },
    [pushToast]
  );

  const toggleCompare = useCallback(
    (hospitalId: string) => {
      setCompareIds((prev) => {
        if (prev.includes(hospitalId)) return prev.filter((id) => id !== hospitalId);
        if (prev.length >= 3) {
          pushToast({ title: 'Compare limit (3)', description: 'Remove a hospital to add another.', tone: 'warning' });
          return prev;
        }
        return [...prev, hospitalId];
      });
    },
    [pushToast]
  );

  const refreshRouteMatrixForTop10 = useCallback(async () => {
    const top10 = rankedHospitals.filter((r) => !r.excluded).slice(0, 10);
    if (top10.length === 0) return;

    const matrixKey = `matrix_${userLocation.lat.toFixed(3)}_${userLocation.lng.toFixed(3)}_${top10
      .map((t) => t.hospital.id)
      .join(',')}`;
    if (lastMatrixKeyRef.current === matrixKey) return;
    lastMatrixKeyRef.current = matrixKey;

    const cached = await idbCacheGet<Record<string, RouteEtaEntry>>(matrixKey);
    if (cached) {
      setRouteMatrix((prev) => ({ ...prev, ...cached }));
      return;
    }

    try {
      const res = await fetch('/api/maps/route-matrix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin: { lat: userLocation.lat, lng: userLocation.lng },
          destinations: top10.map((item) => ({
            id: item.hospital.id,
            lat: item.hospital.lat,
            lng: item.hospital.lng,
          })),
        }),
      });
      if (res.status === 429) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        return;
      }
      if (!res.ok) return;
      const json = (await res.json()) as {
        entries?: Array<{ destinationIndex: number; distanceMeters: number; durationSeconds: number }>;
      };
      if (!json.entries?.length) return;
      const mapped: Record<string, RouteEtaEntry> = {};
      for (const entry of json.entries) {
        const dest = top10[entry.destinationIndex];
        if (dest && entry.durationSeconds > 0) {
          mapped[dest.hospital.id] = {
            distanceMeters: entry.distanceMeters,
            etaMinutes: Math.max(2, Math.round(entry.durationSeconds / 60)),
          };
        }
      }
      if (Object.keys(mapped).length > 0) {
        await idbCacheSet(matrixKey, mapped);
        setRouteMatrix((prev) => ({ ...prev, ...mapped }));
      }
    } catch {
      // Haversine fallback remains active seamlessly
    }
  }, [rankedHospitals, userLocation.lat, userLocation.lng]);

  const refreshAreaPlaces = useCallback(
    async (lat: number, lng: number) => {
      const { updated, error } = await refreshVisibleAreaFromGooglePlaces(lat, lng);
      if (error) {
        pushToast({ title: 'Places Refresh', description: error, tone: 'info' });
        return;
      }
      if (updated.length > 0) {
        setRawRecords((prev) => {
          const mapByName = new Map(prev.map((h) => [h.name.toLowerCase(), h]));
          for (const item of updated) {
            if (!item.name) continue;
            const existing = mapByName.get(item.name.toLowerCase());
            if (existing) {
              mapByName.set(item.name.toLowerCase(), {
                ...existing,
                rating: item.rating ?? existing.rating,
                reviewCount: item.reviewCount ?? existing.reviewCount,
                isOpenNow: item.isOpenNow ?? existing.isOpenNow,
                phone: item.phone ?? existing.phone,
                website: item.website ?? existing.website,
                editorialSummary: item.editorialSummary ?? existing.editorialSummary,
                accessibility: item.accessibility ?? existing.accessibility,
              });
            }
          }
          return Array.from(mapByName.values());
        });
        pushToast({
          title: 'Area Refreshed',
          description: `Merged live Google Places details for ${updated.length} hospitals.`,
          tone: 'care',
        });
      }
    },
    [pushToast]
  );

  const reportMissingHospital = useCallback(
    (input: {
      name: string;
      area: string;
      address: string;
      lat: number;
      lng: number;
      phone?: string;
      type: RealHospitalRecord['type'];
      specialties: string[];
    }) => {
      const rec = saveReportedHospital(input);
      setRawRecords((prev) => [rec, ...prev]);
      pushToast({
        title: 'Hospital Added Locally',
        description: `${rec.name} is now listed (marked User-Reported).`,
        tone: 'care',
      });
      return rec;
    },
    [pushToast]
  );

  const addAppointment = useCallback(
    (appt: Appointment): { ok: boolean; error?: string } => {
      const clash = appointments.find(
        (a) =>
          a.doctorId === appt.doctorId &&
          a.date === appt.date &&
          a.slotId === appt.slotId &&
          a.status !== 'cancelled'
      );
      if (clash) {
        return { ok: false, error: 'That doctor slot was just booked. Please pick another time.' };
      }
      setAppointments((prev) => [appt, ...prev]);
      setNotifications((prev) => [
        {
          id: `notif_${Date.now()}`,
          title: `Confirmed: ${appt.doctorName} at ${appt.hospitalName} (${appt.date} ${appt.slotTime})`,
          time: 'Just now',
          read: false,
        },
        ...prev,
      ]);
      unlockBadge('smart-planner');
      return { ok: true };
    },
    [appointments, unlockBadge]
  );

  const cancelAppointment = useCallback(
    (id: string) => {
      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: 'cancelled' } : a))
      );
      setSeatReservations((prev) => prev.filter((r) => r.appointmentId !== id));
      pushToast({ title: 'Appointment Cancelled', description: 'Reserved waiting seat released.', tone: 'info' });
    },
    [pushToast]
  );

  const rescheduleAppointment = useCallback(
    (id: string, date: string, slotId: string, slotTime: string) => {
      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? { ...a, date, slotId, slotTime } : a))
      );
      pushToast({ title: 'Appointment Rescheduled', description: `Moved to ${date} at ${slotTime}.`, tone: 'care' });
    },
    [pushToast]
  );

  const addSeatReservation = useCallback((rec: SeatReservationRecord) => {
    setSeatReservations((prev) => [rec, ...prev]);
  }, []);

  const uploadCustomLayout = useCallback(
    (hospitalId: string, hospitalName: string, jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText);
        const validated = validateCustomLayoutJson(parsed, hospitalId, hospitalName);
        if (!validated) {
          return { ok: false, error: 'JSON must include a non-empty "floors" array with valid zones.' };
        }
        setCustomLayouts((prev) => ({ ...prev, [hospitalId]: validated }));
        pushToast({ title: 'Custom Layout Loaded', description: `Active for ${hospitalName}.`, tone: 'care' });
        return { ok: true };
      } catch {
        return { ok: false, error: 'Invalid JSON syntax.' };
      }
    },
    [pushToast]
  );

  const addSymptomHistory = useCallback((entry: SymptomHistoryEntry) => {
    setSymptomHistory((prev) => [entry, ...prev.slice(0, 19)]);
  }, []);

  const clearSymptomHistory = useCallback(() => {
    setSymptomHistory([]);
  }, []);

  const addHealthRecord = useCallback(
    (item: HealthRecordItem) => {
      setHealthRecords((prev) => [item, ...prev]);
      unlockBadge('organized-patient');
    },
    [unlockBadge]
  );

  const updateHealthRecord = useCallback((id: string, patch: Partial<HealthRecordItem>) => {
    setHealthRecords((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }, []);

  const deleteAllRecords = useCallback(() => {
    setHealthRecords([]);
    pushToast({ title: 'Vault Cleared', description: 'All local health records removed.', tone: 'info' });
  }, [pushToast]);

  const registerDonor = useCallback(
    (donor: Omit<BloodDonor, 'id' | 'registeredAt'>) => {
      const entry: BloodDonor = {
        ...donor,
        id: `donor_${Date.now()}`,
        registeredAt: new Date().toISOString().slice(0, 10),
        isDemo: false,
      };
      setDonors((prev) => [entry, ...prev]);
      unlockBadge('community-donor');
      pushToast({ title: 'Donor Registered Locally', description: `Thank you, ${entry.firstName}!`, tone: 'care' });
    },
    [pushToast, unlockBadge]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const openTourModal = useCallback((hospitalId: string) => {
    setActiveTourHospitalId(hospitalId);
  }, []);

  const closeTourModal = useCallback(() => {
    setActiveTourHospitalId(null);
  }, []);

  const startGuidedDemo = useCallback(() => {
    const hadapsar = PUNE_AREA_PRESETS.find((a) => a.name === 'Hadapsar')!;
    setManualLocation(hadapsar.lat, hadapsar.lng, 'Hadapsar, Pune');
    setNeedType('Emergency');
    setFilters((prev) => ({
      ...prev,
      specialties: ['Pediatrics'],
      query: '',
      needType: 'Emergency',
    }));
    setGuidedDemoStep(0);
    setPage('guide');
  }, [setManualLocation, setNeedType]);

  const requestVolunteerRide = useCallback((hospitalId: string) => {
    setVolunteerHospitalId(hospitalId);
    setPage('donors');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const resetDemoData = useCallback(async () => {
    [
      'swasthpune_appointments_v1',
      'swasthpune_seat_reservations_v1',
      'swasthpune_custom_layouts_v1',
      'swasthpune_symptoms_v1',
      'swasthpune_records_v1',
      'swasthpune_medical_id_v1',
      'swasthpune_em_contacts_v1',
      'swasthpune_donors_v1',
      'swasthpune_meds_v1',
      'swasthpune_badges_v1',
      'swasthpune_reported_hospitals_v1',
    ].forEach((k) => safeLocalRemove(k));
    await idbCacheClear();

    setAppointments([]);
    setSeatReservations([]);
    setCustomLayouts({});
    setSymptomHistory([]);
    setHealthRecords([]);
    setDonors(SEED_DONORS);
    setMedReminders(SEED_MEDS);
    setEarnedBadges(['first-visit']);
    setFilters(DEFAULT_FILTERS);
    setWeights(DEFAULT_WEIGHTS_BY_NEED['Planned OPD']);
    setCompareIds([]);
    setSurgeMode(false);
    setRawRecords(loadSnapshotRecords());
    pushToast({ title: 'Demo Data Reset', description: 'All local bookings, records, and caches cleared.', tone: 'info' });
  }, [pushToast]);

  const value: AppContextValue = {
    page,
    navigate,
    selectedHospitalId,
    setSelectedHospitalId,
    language,
    setLanguage,
    darkMode,
    setDarkMode,
    highContrast,
    setHighContrast,
    largeText,
    setLargeText,
    seniorMode,
    setSeniorMode,
    surgeMode,
    setSurgeMode,
    gmpQuotaExceeded,
    userLocation,
    locationLoading,
    locateUser,
    setManualLocation,
    hospitals,
    rankedHospitals,
    filters,
    setFilters,
    setNeedType,
    weights,
    setWeights,
    compareIds,
    toggleCompare,
    routeMatrix,
    refreshRouteMatrixForTop10,
    refreshAreaPlaces,
    reportMissingHospital,
    appointments,
    addAppointment,
    cancelAppointment,
    rescheduleAppointment,
    seatReservations,
    addSeatReservation,
    customLayouts,
    uploadCustomLayout,
    symptomHistory,
    addSymptomHistory,
    clearSymptomHistory,
    healthRecords,
    addHealthRecord,
    updateHealthRecord,
    deleteAllRecords,
    medicalId,
    setMedicalId,
    emergencyContacts,
    setEmergencyContacts,
    donors,
    registerDonor,
    medReminders,
    setMedReminders,
    earnedBadges,
    unlockBadge,
    toasts,
    pushToast,
    dismissToast,
    notifications,
    markAllNotificationsRead,
    activeTourHospitalId,
    openTourModal,
    closeTourModal,
    aboutModalOpen,
    setAboutModalOpen,
    mapsHelpOpen,
    setMapsHelpOpen,
    guidedDemoStep,
    setGuidedDemoStep,
    startGuidedDemo,
    resetDemoData,
    volunteerHospitalId,
    setVolunteerHospitalId,
    requestVolunteerRide,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
