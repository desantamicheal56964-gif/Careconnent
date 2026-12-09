import type {
  AssistanceRequest,
  AssistanceType,
  AttentionItem,
  BloodComponent,
  BloodGroup,
  BloodRequest,
  HelpTask,
  OpsAppointment,
  OpsDoctor,
  OpsDonor,
  SampleBloodBank,
  ServiceProvider,
  UnavailableRange,
  Volunteer,
} from '../types';
import { PUNE_AREA_PRESETS, haversineKm } from './geo';

/**
 * Standard ABO + Rh RBC/Whole-blood recipient compatibility matrix:
 * Key = recipient blood group, Value = compatible donor blood groups (ordered best -> universal).
 */
export const COMPATIBLE_DONOR_GROUPS: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O+', 'O-'],
  'A-': ['A-', 'O-'],
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-'],
};

/** Plasma compatibility (reverse ABO: AB is universal plasma donor). */
export const COMPATIBLE_PLASMA_GROUPS: Record<BloodGroup, BloodGroup[]> = {
  'AB+': ['AB+', 'AB-'],
  'AB-': ['AB-', 'AB+'],
  'A+': ['A+', 'A-', 'AB+', 'AB-'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'B+': ['B+', 'B-', 'AB+', 'AB-'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export function getCompatibleGroups(
  recipientGroup: BloodGroup,
  component: BloodComponent = 'Whole blood',
  exactOnly = false
): BloodGroup[] {
  if (exactOnly) return [recipientGroup];
  if (component === 'Plasma') {
    return COMPATIBLE_PLASMA_GROUPS[recipientGroup] ?? [recipientGroup];
  }
  return COMPATIBLE_DONOR_GROUPS[recipientGroup] ?? [recipientGroup];
}

export function daysSinceDate(dateStr: string): number {
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return 999;
  return Math.max(0, Math.floor((Date.now() - parsed) / 86400000));
}

export function isDonorEligible90Days(lastDonationDate: string): boolean {
  return daysSinceDate(lastDonationDate) >= 90;
}

export function estimateAreaDistanceKm(areaA: string, areaB: string): number {
  const norm = (s: string) => s.toLowerCase().split('/')[0].trim();
  const findCoords = (label: string) => {
    const clean = norm(label);
    return (
      PUNE_AREA_PRESETS.find((p) => clean.includes(norm(p.name)) || norm(p.name).includes(clean)) ??
      PUNE_AREA_PRESETS[1]
    );
  };
  if (norm(areaA) === norm(areaB)) return 1.2;
  const c1 = findCoords(areaA);
  const c2 = findCoords(areaB);
  return Number(Math.max(1.5, haversineKm(c1.lat, c1.lng, c2.lat, c2.lng)).toFixed(1));
}

export interface MatchedBloodBank {
  bank: SampleBloodBank;
  matchingGroups: Array<{ group: BloodGroup; units: number }>;
  totalCompatibleUnits: number;
  distanceKm: number;
  score: number;
  reasons: string[];
}

export interface MatchedDonor {
  donor: OpsDonor;
  distanceKm: number;
  eligibleDaysSinceLast: number;
  isEligible: boolean;
  exactMatch: boolean;
  score: number;
  reasons: string[];
}

export interface BloodMatchFilterOptions {
  exactOnly?: boolean;
  maxDistanceKm?: number;
  availableOnly?: boolean;
}

function getStockUnitsForComponent(
  stockEntry: SampleBloodBank['stock'][BloodGroup],
  component: BloodComponent
): number {
  switch (component) {
    case 'Platelets':
      return stockEntry.platelets;
    case 'Plasma':
      return stockEntry.plasma;
    case 'RBC':
      return stockEntry.rbc;
    case 'Whole blood':
    default:
      return stockEntry.whole;
  }
}

export function matchBloodResources(
  request: Pick<BloodRequest, 'bloodGroup' | 'component' | 'unitsNeeded' | 'area' | 'urgency'>,
  banks: SampleBloodBank[],
  donors: OpsDonor[],
  filterOpts: BloodMatchFilterOptions = {}
): { banks: MatchedBloodBank[]; donors: MatchedDonor[] } {
  const { exactOnly = false, maxDistanceKm = 25, availableOnly = true } = filterOpts;
  const compatible = getCompatibleGroups(request.bloodGroup, request.component, exactOnly);

  const matchedBanks: MatchedBloodBank[] = [];
  for (const bank of banks) {
    const matchingGroups: Array<{ group: BloodGroup; units: number }> = [];
    for (const grp of compatible) {
      const units = getStockUnitsForComponent(bank.stock[grp], request.component);
      if (units > 0) {
        matchingGroups.push({ group: grp, units });
      }
    }
    const totalCompatibleUnits = matchingGroups.reduce((sum, g) => sum + g.units, 0);
    if (totalCompatibleUnits === 0) continue;

    const distanceKm = estimateAreaDistanceKm(request.area, bank.area);
    if (distanceKm > maxDistanceKm) continue;

    const hasExact = matchingGroups.some((g) => g.group === request.bloodGroup);
    const score = Math.min(
      99,
      Math.round(
        (hasExact ? 42 : 28) +
          Math.min(30, totalCompatibleUnits * 4) +
          Math.max(0, 22 - distanceKm * 1.4) +
          Math.max(0, 10 - bank.responseMinutes * 0.2)
      )
    );

    const reasons: string[] = [];
    reasons.push(hasExact ? `Exact ${request.bloodGroup} ${request.component}` : `Compatible ${matchingGroups[0].group}`);
    reasons.push(`${totalCompatibleUnits} units ready`);
    reasons.push(`${distanceKm} km from ${request.area}`);

    matchedBanks.push({
      bank,
      matchingGroups,
      totalCompatibleUnits,
      distanceKm,
      score,
      reasons,
    });
  }
  matchedBanks.sort((a, b) => b.score - a.score);

  const matchedDonors: MatchedDonor[] = [];
  for (const donor of donors) {
    if (availableOnly && !donor.available) continue;
    if (!compatible.includes(donor.bloodGroup)) continue;

    const days = daysSinceDate(donor.lastDonationDate);
    const eligible = days >= 90;
    if (!eligible && availableOnly) continue;

    const distanceKm = estimateAreaDistanceKm(request.area, donor.area);
    if (distanceKm > maxDistanceKm) continue;

    const exactMatch = donor.bloodGroup === request.bloodGroup;
    const score = Math.min(
      99,
      Math.round(
        (exactMatch ? 45 : 30) +
          (eligible ? 25 : 0) +
          (donor.available ? 12 : 0) +
          Math.max(0, 18 - distanceKm * 1.3)
      )
    );

    const reasons: string[] = [];
    reasons.push(exactMatch ? `Exact ${donor.bloodGroup} match` : `ABO/Rh compatible (${donor.bloodGroup})`);
    reasons.push(eligible ? `Eligible (${days}d since last donation)` : `Cooldown (${days}d / 90d)`);
    reasons.push(`${distanceKm} km · ${donor.area}`);

    matchedDonors.push({
      donor,
      distanceKm,
      eligibleDaysSinceLast: days,
      isEligible: eligible,
      exactMatch,
      score,
      reasons,
    });
  }
  matchedDonors.sort((a, b) => b.score - a.score);

  return { banks: matchedBanks, donors: matchedDonors };
}

export interface MatchedServiceProvider {
  provider: ServiceProvider;
  distanceKm: number;
  score: number;
  reasons: string[];
}

export function matchAssistanceProviders(
  request: Pick<AssistanceRequest, 'type' | 'area' | 'urgency'>,
  providers: ServiceProvider[]
): MatchedServiceProvider[] {
  const results: MatchedServiceProvider[] = [];
  for (const p of providers) {
    if (!p.serviceTypes.includes(request.type)) continue;
    const distanceKm = estimateAreaDistanceKm(request.area, p.area);
    const score = Math.min(
      99,
      Math.round(
        (p.available ? 40 : 10) +
          Math.max(0, 30 - p.responseMinutes * 0.7) +
          Math.max(0, 20 - distanceKm * 1.2) +
          p.rating * 2
      )
    );
    const reasons: string[] = [
      p.available ? 'Available now' : 'Currently busy',
      `~${p.responseMinutes} min response`,
      `${distanceKm} km (${p.area})`,
    ];
    results.push({ provider: p, distanceKm, score, reasons });
  }
  results.sort((a, b) => b.score - a.score);
  return results;
}

export function isSlotInUnavailableRange(
  slotPeriod: 'Morning' | 'Afternoon' | 'Evening',
  date: string,
  ranges: UnavailableRange[]
): UnavailableRange | null {
  for (const range of ranges) {
    if (date >= range.startDate && date <= range.endDate) {
      if (!range.periodFilter || range.periodFilter === 'All' || range.periodFilter === slotPeriod) {
        return range;
      }
    }
  }
  return null;
}

/**
 * Computes prioritized Command Center admin attention items from live shared state.
 * Pure & deterministic — safe to memoize.
 */
export function computeAttentionItems(params: {
  doctors: OpsDoctor[];
  appointments: OpsAppointment[];
  bloodRequests: BloodRequest[];
  assistanceRequests: AssistanceRequest[];
  helpTasks: HelpTask[];
  volunteers: Volunteer[];
  banks: SampleBloodBank[];
  donors: OpsDonor[];
  resolvedIds: string[];
  acknowledgedIds: string[];
}): AttentionItem[] {
  const items: AttentionItem[] = [];
  const {
    doctors,
    appointments,
    bloodRequests,
    assistanceRequests,
    helpTasks,
    volunteers,
    banks,
    donors,
    resolvedIds,
    acknowledgedIds,
  } = params;

  const statusFor = (id: string): AttentionItem['status'] =>
    resolvedIds.includes(id) ? 'resolved' : acknowledgedIds.includes(id) ? 'acknowledged' : 'open';

  // 1. Doctor unavailability affecting multiple appointments
  const disruptedByDoctor = new Map<string, OpsAppointment[]>();
  for (const appt of appointments) {
    if (appt.status === 'Action Required') {
      const arr = disruptedByDoctor.get(appt.doctorId) ?? [];
      arr.push(appt);
      disruptedByDoctor.set(appt.doctorId, arr);
    }
  }

  for (const [docId, appts] of disruptedByDoctor.entries()) {
    const doc = doctors.find((d) => d.id === docId);
    const id = `att_doc_disrupt_${docId}`;
    const hasCriticalFollowup = appts.some((a) => a.urgencyTag === 'Critical Follow-up' || a.escalated);
    items.push({
      id,
      severity: hasCriticalFollowup || appts.length >= 5 ? 'critical' : 'high',
      category: 'doctor',
      title: `${doc?.name || 'Doctor'} unavailable — ${appts.length} patient visit(s) pending`,
      description: `${doc?.hospitalName || 'Pune Hospital'} (${doc?.specialty || 'Care'}): ${
        appts.filter((a) => !a.notified).length
      } not yet notified, ${appts.filter((a) => a.escalated).length} escalated.`,
      relatedId: docId,
      targetRole: 'provider',
      actionLabel: 'Open Affected List',
      status: statusFor(id),
      createdAt: appts[0]?.disruptedAt || appts[0]?.updatedAt || new Date().toISOString(),
    });
  }

  // 2. Specialty at a hospital with ZERO available doctors
  const hospitalSpecMap = new Map<string, { hospitalName: string; specialty: string; total: number; available: number }>();
  for (const doc of doctors) {
    const key = `${doc.hospitalId}::${doc.specialty}`;
    const cur = hospitalSpecMap.get(key) ?? {
      hospitalName: doc.hospitalName,
      specialty: doc.specialty,
      total: 0,
      available: 0,
    };
    cur.total += 1;
    if (doc.availabilityStatus !== 'Unavailable' && doc.availabilityStatus !== 'On Leave') {
      cur.available += 1;
    }
    hospitalSpecMap.set(key, cur);
  }
  for (const [key, info] of hospitalSpecMap.entries()) {
    if (info.available === 0 && info.total > 0) {
      const id = `att_zero_spec_${key}`;
      items.push({
        id,
        severity: 'high',
        category: 'doctor',
        title: `Zero active ${info.specialty} doctors at ${info.hospitalName}`,
        description: `All ${info.total} seeded ${info.specialty} specialist(s) here are currently marked unavailable.`,
        relatedId: key,
        targetRole: 'provider',
        actionLabel: 'View Backup Doctors',
        status: statusFor(id),
        createdAt: new Date().toISOString(),
      });
    }
  }

  // 3. Critical blood requests without selected match
  for (const br of bloodRequests) {
    if (br.status === 'Fulfilled' || br.status === 'Cancelled' || br.status === 'Expired') continue;
    const match = matchBloodResources(br, banks, donors);
    const noMatch = match.banks.length === 0 && match.donors.length === 0;
    if (br.urgency === 'Critical' && (!br.selectedMatchId || noMatch)) {
      const id = `att_blood_${br.id}`;
      items.push({
        id,
        severity: 'critical',
        category: 'blood',
        title: `Critical ${br.bloodGroup} (${br.component}) needed at ${br.hospitalOrArea}`,
        description: noMatch
          ? `0 immediate exact local units — broadcast to compatible Pune donors now.`
          : `${br.unitsNeeded} unit(s) needed by ${br.neededBy}. Status: ${br.status}.`,
        relatedId: br.id,
        targetRole: 'admin',
        actionLabel: 'Broadcast to Donors',
        status: statusFor(id),
        createdAt: br.updatedAt,
      });
    }
  }

  // 4. Unmatched or declined medical assistance requests
  for (const ar of assistanceRequests) {
    if (ar.status === 'Completed' || ar.status === 'Cancelled') continue;
    if (ar.status === 'Submitted' || ar.status === 'Declined' || ar.escalated) {
      const id = `att_assist_${ar.id}`;
      items.push({
        id,
        severity: ar.urgency === 'Critical' ? 'critical' : 'high',
        category: 'assistance',
        title: `${ar.type} awaiting provider assignment (${ar.area})`,
        description: `Patient: ${ar.patientName} · Urgency: ${ar.urgency} · Current state: ${ar.status}.`,
        relatedId: ar.id,
        targetRole: 'provider',
        actionLabel: 'Assign Provider',
        status: statusFor(id),
        createdAt: ar.updatedAt,
      });
    }
  }

  // 5. Unassigned / overdue help tasks or area volunteer shortage
  for (const task of helpTasks) {
    if (task.status === 'Unassigned' || (task.status === 'Open' && task.urgency === 'Urgent')) {
      const nearbyAvail = volunteers.filter(
        (v) => v.availability === 'Available' && estimateAreaDistanceKm(v.area, task.area) <= 8
      ).length;
      const id = `att_task_${task.id}`;
      items.push({
        id,
        severity: task.status === 'Unassigned' || nearbyAvail === 0 ? 'high' : 'medium',
        category: 'volunteer',
        title: `${task.status === 'Unassigned' ? 'Overdue unassigned task' : 'Urgent open task'}: ${task.category}`,
        description: `Area: ${task.area} (${nearbyAvail} available volunteer(s) nearby) · ${task.requesterName}`,
        relatedId: task.id,
        targetRole: 'volunteer',
        actionLabel: 'Notify Volunteers Nearby',
        status: statusFor(id),
        createdAt: task.updatedAt,
      });
    }
  }

  const severityOrder = { critical: 0, high: 1, medium: 2 };
  const statusOrder = { open: 0, acknowledged: 1, resolved: 2 };
  items.sort(
    (a, b) =>
      statusOrder[a.status] - statusOrder[b.status] ||
      severityOrder[a.severity] - severityOrder[b.severity]
  );

  return items;
}

export function checkSingleActiveBookingPerVisit(appointments: OpsAppointment[]): {
  ok: boolean;
  violations: string[];
} {
  const activeByVisitKey = new Map<string, OpsAppointment[]>();
  for (const appt of appointments) {
    if (appt.status === 'Confirmed' || appt.status === 'Pending' || appt.status === 'Action Required') {
      const list = activeByVisitKey.get(appt.originalVisitKey) ?? [];
      list.push(appt);
      activeByVisitKey.set(appt.originalVisitKey, list);
    }
  }
  const violations: string[] = [];
  for (const [key, list] of activeByVisitKey.entries()) {
    if (list.length > 1) {
      violations.push(`Visit ${key} has ${list.length} active bookings: ${list.map((a) => a.id).join(', ')}`);
    }
  }
  return { ok: violations.length === 0, violations };
}

export function getSuggestedRescheduleAlternatives(
  disruptedAppt: OpsAppointment,
  doctors: OpsDoctor[],
  appointments: OpsAppointment[],
  next7Days: Array<{ date: string; label: string; dayShort: string }>,
  getSlots: (docId: string, date: string, appts: OpsAppointment[], docRanges?: UnavailableRange[]) => Array<{ id: string; time: string; period: 'Morning' | 'Afternoon' | 'Evening'; status: string }>
): {
  sameDoctorLater: Array<{ doctor: OpsDoctor; date: string; dateLabel: string; slotId: string; slotTime: string; period: 'Morning' | 'Afternoon' | 'Evening'; reasons: string[] }>;
  sameHospitalOtherDoctor: Array<{ doctor: OpsDoctor; date: string; dateLabel: string; slotId: string; slotTime: string; period: 'Morning' | 'Afternoon' | 'Evening'; reasons: string[] }>;
  otherHospital: Array<{ doctor: OpsDoctor; date: string; dateLabel: string; slotId: string; slotTime: string; period: 'Morning' | 'Afternoon' | 'Evening'; distanceKm: number; feeDiff: number; reasons: string[] }>;
} {
  const currentDoc = doctors.find((d) => d.id === disruptedAppt.doctorId);

  const sameDoctorLater: Array<{ doctor: OpsDoctor; date: string; dateLabel: string; slotId: string; slotTime: string; period: 'Morning' | 'Afternoon' | 'Evening'; reasons: string[] }> = [];
  if (currentDoc) {
    for (const day of next7Days) {
      const slots = getSlots(currentDoc.id, day.date, appointments, currentDoc.unavailableRanges);
      const firstOpen = slots.filter((s) => s.status === 'available').slice(0, 2);
      for (const s of firstOpen) {
        sameDoctorLater.push({
          doctor: currentDoc,
          date: day.date,
          dateLabel: day.label,
          slotId: s.id,
          slotTime: s.time,
          period: s.period,
          reasons: ['Same trusted doctor', `Available ${day.label}`, 'Same consultation fee'],
        });
      }
      if (sameDoctorLater.length >= 6) break;
    }
  }

  const sameHospitalOtherDoctor: Array<{ doctor: OpsDoctor; date: string; dateLabel: string; slotId: string; slotTime: string; period: 'Morning' | 'Afternoon' | 'Evening'; reasons: string[] }> = [];
  const sameHospCandidates = doctors
    .filter(
      (d) =>
        d.hospitalId === disruptedAppt.hospitalId &&
        d.id !== disruptedAppt.doctorId &&
        d.availabilityStatus !== 'Unavailable' &&
        d.availabilityStatus !== 'On Leave'
    )
    .sort((a, b) => {
      const aSpec = a.specialty === disruptedAppt.doctorSpecialty ? 1 : 0;
      const bSpec = b.specialty === disruptedAppt.doctorSpecialty ? 1 : 0;
      return bSpec - aSpec || b.rating - a.rating;
    });

  for (const doc of sameHospCandidates) {
    for (const day of next7Days.slice(0, 3)) {
      const slots = getSlots(doc.id, day.date, appointments, doc.unavailableRanges);
      const open = slots.find((s) => s.status === 'available');
      if (open) {
        const reasons = [];
        if (doc.specialty === disruptedAppt.doctorSpecialty) reasons.push(`Same specialty (${doc.specialty})`);
        else reasons.push(doc.specialty);
        if (Math.abs(doc.consultationFee - disruptedAppt.fee) <= 200) reasons.push('Similar fee');
        if (doc.languages.includes('Marathi')) reasons.push('Speaks Marathi');
        reasons.push(`${day.label} ${open.time}`);
        sameHospitalOtherDoctor.push({
          doctor: doc,
          date: day.date,
          dateLabel: day.label,
          slotId: open.id,
          slotTime: open.time,
          period: open.period,
          reasons,
        });
        break;
      }
    }
    if (sameHospitalOtherDoctor.length >= 6) break;
  }

  const otherHospital: Array<{ doctor: OpsDoctor; date: string; dateLabel: string; slotId: string; slotTime: string; period: 'Morning' | 'Afternoon' | 'Evening'; distanceKm: number; feeDiff: number; reasons: string[] }> = [];
  const otherCandidates = doctors
    .filter(
      (d) =>
        d.hospitalId !== disruptedAppt.hospitalId &&
        d.availabilityStatus !== 'Unavailable' &&
        d.availabilityStatus !== 'On Leave'
    )
    .sort((a, b) => {
      const aSpec = a.specialty === disruptedAppt.doctorSpecialty ? 2 : 0;
      const bSpec = b.specialty === disruptedAppt.doctorSpecialty ? 2 : 0;
      const distA = estimateAreaDistanceKm(disruptedAppt.hospitalArea, a.hospitalArea);
      const distB = estimateAreaDistanceKm(disruptedAppt.hospitalArea, b.hospitalArea);
      return bSpec - aSpec || distA - distB || b.rating - a.rating;
    });

  for (const doc of otherCandidates) {
    for (const day of next7Days.slice(0, 3)) {
      const slots = getSlots(doc.id, day.date, appointments, doc.unavailableRanges);
      const open = slots.find((s) => s.status === 'available');
      if (open) {
        const distanceKm = estimateAreaDistanceKm(disruptedAppt.hospitalArea, doc.hospitalArea);
        const feeDiff = doc.consultationFee - disruptedAppt.fee;
        const reasons = [];
        if (doc.specialty === disruptedAppt.doctorSpecialty) reasons.push(`Same specialty (${doc.specialty})`);
        reasons.push(`${distanceKm} km away (${doc.hospitalArea})`);
        reasons.push(
          feeDiff === 0 ? 'Same fee' : feeDiff < 0 ? `₹${Math.abs(feeDiff)} lower fee` : `+₹${feeDiff} fee`
        );
        if (doc.languages.includes('Marathi')) reasons.push('Speaks Marathi');
        otherHospital.push({
          doctor: doc,
          date: day.date,
          dateLabel: day.label,
          slotId: open.id,
          slotTime: open.time,
          period: open.period,
          distanceKm,
          feeDiff,
          reasons,
        });
        break;
      }
    }
    if (otherHospital.length >= 6) break;
  }

  return { sameDoctorLater, sameHospitalOtherDoctor, otherHospital };
}

export function formatAssistanceTypeShort(t: AssistanceType): string {
  return t.split('/')[0];
}
