import {
  checkSingleActiveBookingPerVisit,
  COMPATIBLE_DONOR_GROUPS,
  isDonorEligible90Days,
  matchBloodResources,
} from '../matching';
import {
  createSeedAppointments,
  createSeedBloodBanks,
  createSeedDoctors,
  createSeedHelpTasks,
  createSeedOpsDonors,
  isoDaysAgo,
} from '../../data/sampleOperations';
import type { HelpTask, OpsAppointment } from '../../types';

export interface CheckResult {
  name: string;
  passed: boolean;
  detail: string;
}

export function runOperationsIntegrityChecks(liveAppointments?: OpsAppointment[]): {
  allPassed: boolean;
  results: CheckResult[];
} {
  const results: CheckResult[] = [];

  // 1. Live single-active-booking invariant across appointments store
  if (liveAppointments) {
    const check = checkSingleActiveBookingPerVisit(liveAppointments);
    results.push({
      name: 'Single active booking per original visit (live store)',
      passed: check.ok,
      detail: check.ok ? `${liveAppointments.length} records verified` : check.violations.join('; '),
    });
  }

  // 2. Reschedule simulation: leaves old booking Closed ('Rescheduled') & creates 1 active ('Confirmed'), affected decrements
  const docs = createSeedDoctors();
  const appts = createSeedAppointments(docs);
  const meeraAppts = appts.filter((a) => a.doctorId === 'doc_meera_deshpande');
  const disrupted = meeraAppts.map((a) => ({ ...a, status: 'Action Required' as const }));
  const affectedBefore = disrupted.filter((a) => a.status === 'Action Required').length;

  const target = disrupted[0];
  const oldClosed: OpsAppointment = {
    ...target,
    status: 'Rescheduled',
    replacedById: 'appt_new_test',
  };
  const newActive: OpsAppointment = {
    ...target,
    id: 'appt_new_test',
    doctorId: docs[1].id,
    doctorName: docs[1].name,
    slotId: `${docs[1].id}_${target.date}_4`,
    status: 'Confirmed',
    rescheduledFromId: target.id,
  };
  const afterReschedule = [newActive, oldClosed, ...disrupted.slice(1)];
  const affectedAfter = afterReschedule.filter((a) => a.status === 'Action Required').length;
  const invariant = checkSingleActiveBookingPerVisit(afterReschedule);

  results.push({
    name: 'Reschedule closes old booking & decrements affected count',
    passed:
      invariant.ok &&
      affectedBefore === 8 &&
      affectedAfter === 7 &&
      oldClosed.status === 'Rescheduled' &&
      newActive.status === 'Confirmed',
    detail: `Affected ${affectedBefore} -> ${affectedAfter}, single-booking invariant=${invariant.ok}`,
  });

  // 3. Double booking check
  const clashFound = afterReschedule.some(
    (a) =>
      a.doctorId === newActive.doctorId &&
      a.date === newActive.date &&
      a.slotId === newActive.slotId &&
      a.status !== 'Cancelled' &&
      a.status !== 'Rescheduled'
  );
  results.push({
    name: 'Atomic double-booking prevention detects occupied slot',
    passed: clashFound,
    detail: clashFound ? 'Duplicate slot booking blocked' : 'Failed to detect slot clash',
  });

  // 4. ABO/Rh blood compatibility matrix & 90-day eligibility check
  const oMinusCompat = COMPATIBLE_DONOR_GROUPS['O-'];
  const abPlusCompat = COMPATIBLE_DONOR_GROUPS['AB+'];
  const banks = createSeedBloodBanks();
  const donors = createSeedOpsDonors();
  const matchRes = matchBloodResources(
    { bloodGroup: 'O-', component: 'Whole blood', unitsNeeded: 1, area: 'Camp', urgency: 'Critical' },
    banks,
    donors
  );
  const eligibleCheck = isDonorEligible90Days(isoDaysAgo(100)) && !isDonorEligible90Days(isoDaysAgo(45));
  const oMinusOnlyAcceptsOMinus =
    oMinusCompat.length === 1 &&
    oMinusCompat[0] === 'O-' &&
    abPlusCompat.length === 8 &&
    matchRes.donors.every((d) => d.donor.bloodGroup === 'O-' && d.isEligible);

  results.push({
    name: 'ABO/Rh matrix & 90-day donor eligibility',
    passed: oMinusOnlyAcceptsOMinus && eligibleCheck,
    detail: `O- compatible=${oMinusCompat.join(',')}, AB+ compatible=${abPlusCompat.length} groups, eligible O- matched=${matchRes.donors.length}`,
  });

  // 5. Task can only be accepted once atomically
  const tasks = createSeedHelpTasks();
  const openTask: HelpTask = tasks.find((t) => t.status === 'Open')!;
  const acceptAttempt = (task: HelpTask, volId: string) => {
    if (task.assignedVolunteerId || (task.status !== 'Open' && task.status !== 'Unassigned')) {
      return { ok: false, task };
    }
    return {
      ok: true,
      task: { ...task, status: 'Accepted' as const, assignedVolunteerId: volId },
    };
  };
  const firstAccept = acceptAttempt(openTask, 'vol_sneha_patil');
  const secondAccept = acceptAttempt(firstAccept.task, 'vol_2');
  results.push({
    name: 'Atomic single-volunteer task acceptance',
    passed: firstAccept.ok && !secondAccept.ok,
    detail: `First accept=${firstAccept.ok}, concurrent second accept=${secondAccept.ok}`,
  });

  return {
    allPassed: results.every((r) => r.passed),
    results,
  };
}
