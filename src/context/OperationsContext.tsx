import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import type {
  ActivityEvent,
  AssistanceRequest,
  AssistanceStatus,
  AttentionItem,
  BloodRequest,
  BloodRequestStatus,
  HelpTask,
  HelpTaskStatus,
  OpsAppointment,
  OpsDoctor,
  OpsDonor,
  OpsNotification,
  ProviderWaitlistItem,
  SampleBloodBank,
  ServiceProvider,
  SimulatedMessage,
  UnavailableRange,
  UserRole,
  Volunteer,
} from '../types';
import {
  SAMPLE_PERSONAS,
  createSeedActivity,
  createSeedAppointments,
  createSeedAssistanceRequests,
  createSeedBloodBanks,
  createSeedBloodRequests,
  createSeedDoctors,
  createSeedHelpTasks,
  createSeedMessages,
  createSeedNotifications,
  createSeedOpsDonors,
  createSeedServiceProviders,
  createSeedVolunteers,
  isoDateOffset,
} from '../data/sampleOperations';
import {
  checkSingleActiveBookingPerVisit,
  computeAttentionItems,
  estimateAreaDistanceKm,
  isSlotInUnavailableRange,
} from '../lib/matching';
import { getNext7Days, getSlotsForDoctorAndDate } from '../data/doctors';
import { safeLocalGet, safeLocalRemove, safeLocalSet } from '../lib/storage';
import { useApp } from './AppContext';

const OPS_STORAGE_KEY = 'careconnect_ops_store_v1';

export interface OperationsState {
  doctors: OpsDoctor[];
  appointments: OpsAppointment[];
  bloodBanks: SampleBloodBank[];
  donors: OpsDonor[];
  bloodRequests: BloodRequest[];
  serviceProviders: ServiceProvider[];
  assistanceRequests: AssistanceRequest[];
  volunteers: Volunteer[];
  helpTasks: HelpTask[];
  waitlist: ProviderWaitlistItem[];
  notifications: OpsNotification[];
  activityLog: ActivityEvent[];
  messagesLog: SimulatedMessage[];
  resolvedAttentionIds: string[];
  acknowledgedAttentionIds: string[];
  flashAppointmentIds: string[];
}

function buildSeedState(): OperationsState {
  const doctors = createSeedDoctors();
  return {
    doctors,
    appointments: createSeedAppointments(doctors),
    bloodBanks: createSeedBloodBanks(),
    donors: createSeedOpsDonors(),
    bloodRequests: createSeedBloodRequests(),
    serviceProviders: createSeedServiceProviders(),
    assistanceRequests: createSeedAssistanceRequests(),
    volunteers: createSeedVolunteers(),
    helpTasks: createSeedHelpTasks(),
    waitlist: [],
    notifications: createSeedNotifications(),
    activityLog: createSeedActivity(),
    messagesLog: createSeedMessages(),
    resolvedAttentionIds: [],
    acknowledgedAttentionIds: [],
    flashAppointmentIds: [],
  };
}

function loadInitialOpsState(): OperationsState {
  try {
    const saved = safeLocalGet<OperationsState | null>(OPS_STORAGE_KEY, null);
    if (saved && Array.isArray(saved.doctors) && Array.isArray(saved.appointments) && saved.doctors.length > 0) {
      return saved;
    }
  } catch {
    // ignore corrupt storage
  }
  return buildSeedState();
}

type ActionResult<T = void> = { ok: boolean; error?: string; data?: T };

export interface MarkUnavailablePayload {
  doctorId: string;
  startDate: string;
  endDate: string;
  windowLabel: string;
  periodFilter: 'All' | 'Morning' | 'Afternoon' | 'Evening';
  reason: string;
  note?: string;
}

type OpsAction =
  | { type: 'RESET_ALL' }
  | { type: 'MARK_DOCTOR_UNAVAILABLE'; payload: MarkUnavailablePayload }
  | { type: 'MARK_DOCTOR_AVAILABLE'; payload: { doctorId: string } }
  | { type: 'SET_DOCTOR_STATUS'; payload: { doctorId: string; status: OpsDoctor['availabilityStatus'] } }
  | { type: 'CREATE_APPOINTMENT'; payload: OpsAppointment }
  | {
      type: 'RESCHEDULE_APPOINTMENT';
      payload: {
        oldAppointmentId: string;
        newAppointment: OpsAppointment;
      };
    }
  | { type: 'CANCEL_APPOINTMENT'; payload: { appointmentId: string; byRole: UserRole; reason?: string } }
  | { type: 'COMPLETE_APPOINTMENT'; payload: { appointmentId: string } }
  | { type: 'NOTIFY_ALL_PENDING_DISRUPTED' }
  | { type: 'ESCALATE_APPOINTMENT'; payload: { appointmentId: string; note?: string } }
  | { type: 'ADD_WAITLIST'; payload: ProviderWaitlistItem }
  | { type: 'CREATE_BLOOD_REQUEST'; payload: BloodRequest }
  | {
      type: 'SELECT_BLOOD_MATCH';
      payload: { requestId: string; matchId: string; matchName: string; matchType: 'bank' | 'donor' };
    }
  | { type: 'ADVANCE_BLOOD_STATUS'; payload: { requestId: string; status: BloodRequestStatus; note: string; actor: string } }
  | { type: 'REGISTER_OPS_DONOR'; payload: OpsDonor }
  | { type: 'CREATE_ASSISTANCE_REQUEST'; payload: AssistanceRequest }
  | {
      type: 'ADVANCE_ASSISTANCE_STATUS';
      payload: {
        requestId: string;
        status: AssistanceStatus;
        note: string;
        actor: string;
        providerId?: string;
        providerName?: string;
      };
    }
  | { type: 'CREATE_HELP_TASK'; payload: HelpTask }
  | { type: 'ACCEPT_HELP_TASK'; payload: { taskId: string; volunteerId: string; volunteerName: string } }
  | { type: 'UPDATE_HELP_TASK_PROGRESS'; payload: { taskId: string; status: HelpTaskStatus; note: string; actor: string } }
  | { type: 'RELEASE_HELP_TASK'; payload: { taskId: string; reason: string; volunteerName: string } }
  | { type: 'RATE_AND_CONFIRM_TASK'; payload: { taskId: string; rating: number; feedback?: string } }
  | { type: 'TOGGLE_VOLUNTEER_AVAIL'; payload: { volunteerId: string; availability: Volunteer['availability'] } }
  | { type: 'ACK_ATTENTION'; payload: { id: string } }
  | { type: 'RESOLVE_ATTENTION'; payload: { id: string; summary: string } }
  | { type: 'MARK_NOTIF_READ'; payload: { id?: string } }
  | { type: 'CLEAR_NOTIFS' }
  | { type: 'TRIGGER_SURGE_SCENARIO' }
  | { type: 'ADD_CRITICAL_BLOOD_SCENARIO' }
  | { type: 'ADD_VOLUNTEER_SHORTAGE_SCENARIO' }
  | { type: 'CLEAR_FLASH_IDS' };

function nowIso(): string {
  return new Date().toISOString();
}

function makeEvent(actor: string, role: UserRole, summary: string, tone: ActivityEvent['tone'], relatedId?: string): ActivityEvent {
  return {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    actor,
    role,
    summary,
    tone,
    timestamp: nowIso(),
    relatedId,
  };
}

function makeNotif(
  targetRoles: OpsNotification['targetRoles'],
  title: string,
  body: string,
  category: OpsNotification['category'],
  relatedId?: string
): OpsNotification {
  return {
    id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    targetRoles,
    title,
    body,
    category,
    relatedId,
    timestamp: nowIso(),
    read: false,
  };
}

function computeBadgeLevel(tasksCompleted: number): Volunteer['badgeLevel'] {
  if (tasksCompleted >= 25) return 'Platinum';
  if (tasksCompleted >= 13) return 'Gold';
  if (tasksCompleted >= 7) return 'Silver';
  return 'Bronze';
}

function opsReducer(state: OperationsState, action: OpsAction): OperationsState {
  const ts = nowIso();
  switch (action.type) {
    case 'RESET_ALL':
      return buildSeedState();

    case 'CLEAR_FLASH_IDS':
      return state.flashAppointmentIds.length === 0 ? state : { ...state, flashAppointmentIds: [] };

    case 'MARK_DOCTOR_UNAVAILABLE': {
      const { doctorId, startDate, endDate, windowLabel, periodFilter, reason, note } = action.payload;
      const doc = state.doctors.find((d) => d.id === doctorId);
      if (!doc) return state;

      const newRange: UnavailableRange = {
        id: `unavail_${Date.now()}`,
        startDate,
        endDate,
        windowLabel,
        periodFilter,
        reason,
        note,
        createdAt: ts,
      };

      const updatedDoctors = state.doctors.map((d) =>
        d.id === doctorId
          ? {
              ...d,
              availabilityStatus: 'Unavailable' as const,
              unavailableRanges: [...d.unavailableRanges, newRange],
              availableToday: startDate <= isoDateOffset(0) && endDate >= isoDateOffset(0) ? false : d.availableToday,
              availableTomorrow: startDate <= isoDateOffset(1) && endDate >= isoDateOffset(1) ? false : d.availableTomorrow,
            }
          : d
      );

      const affectedIds: string[] = [];
      const newNotifs: OpsNotification[] = [];
      const newSms: SimulatedMessage[] = [];

      const updatedAppointments = state.appointments.map((appt) => {
        if (
          appt.doctorId === doctorId &&
          (appt.status === 'Confirmed' || appt.status === 'Pending') &&
          appt.date >= startDate &&
          appt.date <= endDate &&
          (periodFilter === 'All' || appt.period === periodFilter)
        ) {
          affectedIds.push(appt.id);
          newNotifs.push(
            makeNotif(
              ['patient'],
              `${doc.name} unavailable on ${appt.date}`,
              `${doc.name} (${doc.hospitalName}) is unavailable (${reason}). Please pick another doctor or slot for your ${appt.slotTime} visit.`,
              'disruption',
              appt.id
            )
          );
          newSms.push({
            id: `sms_${Date.now()}_${appt.id}`,
            channel: 'WhatsApp',
            recipient: appt.patientName,
            phone: appt.patientPhone,
            text: `[CareConnect Pune] Notice for ${appt.patientName}: ${doc.name} is unavailable on ${appt.date} (${appt.slotTime}) due to ${reason}. Open My Visits to pick an instant alternative.`,
            sentAt: ts,
          });
          return {
            ...appt,
            status: 'Action Required' as const,
            disruptionReason: reason,
            disruptedAt: ts,
            notified: true,
            updatedAt: ts,
            timeline: [
              ...appt.timeline,
              {
                status: 'Action Required',
                at: ts,
                note: `Doctor marked unavailable (${reason}${note ? `: ${note}` : ''})`,
              },
            ],
          };
        }
        return appt;
      });

      const events = [
        makeEvent(
          'Ruby Hall / Provider Desk',
          'provider',
          `${doc.name} marked unavailable (${windowLabel}: ${reason}) — ${affectedIds.length} appointment(s) affected`,
          affectedIds.length > 0 ? 'amber' : 'blue',
          doctorId
        ),
        ...state.activityLog,
      ];

      return {
        ...state,
        doctors: updatedDoctors,
        appointments: updatedAppointments,
        notifications: [
          ...newNotifs.slice(0, 4),
          makeNotif(
            ['provider', 'admin'],
            `${doc.name} Unavailable (${affectedIds.length} Affected)`,
            `${affectedIds.length} confirmed visit(s) moved to Action Required (${windowLabel}).`,
            'disruption',
            doctorId
          ),
          ...state.notifications,
        ].slice(0, 60),
        messagesLog: [...newSms, ...state.messagesLog].slice(0, 50),
        activityLog: events.slice(0, 80),
        flashAppointmentIds: affectedIds,
      };
    }

    case 'MARK_DOCTOR_AVAILABLE': {
      const { doctorId } = action.payload;
      const doc = state.doctors.find((d) => d.id === doctorId);
      if (!doc) return state;

      let restoredCount = 0;
      const restoredIds: string[] = [];
      const updatedDoctors = state.doctors.map((d) =>
        d.id === doctorId
          ? {
              ...d,
              availabilityStatus: 'Available' as const,
              unavailableRanges: [],
              availableToday: true,
              availableTomorrow: true,
            }
          : d
      );

      // Revert ONLY still-'Action Required' appointments back to Confirmed; keep Rescheduled/Cancelled intact!
      const updatedAppointments = state.appointments.map((appt) => {
        if (appt.doctorId === doctorId && appt.status === 'Action Required') {
          restoredCount += 1;
          restoredIds.push(appt.id);
          return {
            ...appt,
            status: 'Confirmed' as const,
            disruptionReason: undefined,
            updatedAt: ts,
            timeline: [
              ...appt.timeline,
              {
                status: 'Confirmed',
                at: ts,
                note: `${doc.name} restored to Available — slot re-confirmed`,
              },
            ],
          };
        }
        return appt;
      });

      return {
        ...state,
        doctors: updatedDoctors,
        appointments: updatedAppointments,
        notifications: [
          makeNotif(
            ['patient', 'provider', 'admin'],
            `${doc.name} Available Again`,
            `${restoredCount} pending appointment(s) restored to Confirmed; rescheduled bookings kept intact.`,
            'reschedule',
            doctorId
          ),
          ...state.notifications,
        ].slice(0, 60),
        activityLog: [
          makeEvent(
            'Provider Desk',
            'provider',
            `${doc.name} restored to Available (${restoredCount} restored, rescheduled visits kept)`,
            'green',
            doctorId
          ),
          ...state.activityLog,
        ].slice(0, 80),
        flashAppointmentIds: restoredIds,
      };
    }

    case 'SET_DOCTOR_STATUS': {
      const { doctorId, status } = action.payload;
      return {
        ...state,
        doctors: state.doctors.map((d) => (d.id === doctorId ? { ...d, availabilityStatus: status } : d)),
      };
    }

    case 'CREATE_APPOINTMENT': {
      const appt = action.payload;
      return {
        ...state,
        appointments: [appt, ...state.appointments],
        notifications: [
          makeNotif(
            ['patient', 'provider'],
            `Confirmed: ${appt.doctorName}`,
            `${appt.patientName} · ${appt.hospitalName} on ${appt.date} at ${appt.slotTime} (Token #${appt.tokenNumber})`,
            'reschedule',
            appt.id
          ),
          ...state.notifications,
        ].slice(0, 60),
        activityLog: [
          makeEvent(
            appt.patientName,
            'patient',
            `Booked ${appt.bookingKind === 'bed' ? 'hospital bed' : 'appointment'} with ${appt.doctorName} (${appt.date} ${appt.slotTime})`,
            'green',
            appt.id
          ),
          ...state.activityLog,
        ].slice(0, 80),
        flashAppointmentIds: [appt.id],
      };
    }

    case 'RESCHEDULE_APPOINTMENT': {
      const { oldAppointmentId, newAppointment } = action.payload;
      const oldAppt = state.appointments.find((a) => a.id === oldAppointmentId);
      if (!oldAppt) return state;

      const updatedAppointments = [
        newAppointment,
        ...state.appointments.map((a) =>
          a.id === oldAppointmentId
            ? {
                ...a,
                status: 'Rescheduled' as const,
                replacedById: newAppointment.id,
                updatedAt: ts,
                timeline: [
                  ...a.timeline,
                  {
                    status: 'Rescheduled',
                    at: ts,
                    note: `Closed & replaced by #${newAppointment.id} (${newAppointment.doctorName} on ${newAppointment.date} ${newAppointment.slotTime})`,
                  },
                ],
              }
            : a
        ),
      ];

      return {
        ...state,
        appointments: updatedAppointments,
        notifications: [
          makeNotif(
            ['patient', 'provider', 'admin'],
            `Rescheduled to ${newAppointment.doctorName}`,
            `${newAppointment.patientName}'s visit moved to ${newAppointment.date} at ${newAppointment.slotTime} (${newAppointment.hospitalName}).`,
            'reschedule',
            newAppointment.id
          ),
          ...state.notifications,
        ].slice(0, 60),
        messagesLog: [
          {
            id: `sms_resched_${Date.now()}`,
            channel: 'WhatsApp' as const,
            recipient: newAppointment.patientName,
            phone: newAppointment.patientPhone,
            text: `[CareConnect Pune] Confirmed! Your appointment was rescheduled to ${newAppointment.doctorName} at ${newAppointment.hospitalName} on ${newAppointment.date}, ${newAppointment.slotTime}. Booking #${newAppointment.id}.`,
            sentAt: ts,
          },
          ...state.messagesLog,
        ].slice(0, 50),
        activityLog: [
          makeEvent(
            newAppointment.patientName,
            'patient',
            `Rescheduled from ${oldAppt.doctorName} to ${newAppointment.doctorName} (${newAppointment.date} ${newAppointment.slotTime})`,
            'green',
            newAppointment.id
          ),
          ...state.activityLog,
        ].slice(0, 80),
        flashAppointmentIds: [newAppointment.id, oldAppointmentId],
      };
    }

    case 'CANCEL_APPOINTMENT': {
      const { appointmentId, byRole, reason } = action.payload;
      const target = state.appointments.find((a) => a.id === appointmentId);
      if (!target) return state;

      return {
        ...state,
        appointments: state.appointments.map((a) =>
          a.id === appointmentId
            ? {
                ...a,
                status: 'Cancelled',
                updatedAt: ts,
                timeline: [
                  ...a.timeline,
                  {
                    status: 'Cancelled',
                    at: ts,
                    note: reason || `Cancelled by ${byRole}`,
                  },
                ],
              }
            : a
        ),
        activityLog: [
          makeEvent(
            target.patientName,
            byRole,
            `Cancelled visit with ${target.doctorName} (${target.date} ${target.slotTime})`,
            'amber',
            appointmentId
          ),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'COMPLETE_APPOINTMENT': {
      const { appointmentId } = action.payload;
      return {
        ...state,
        appointments: state.appointments.map((a) =>
          a.id === appointmentId
            ? {
                ...a,
                status: 'Completed',
                updatedAt: ts,
                timeline: [...a.timeline, { status: 'Completed', at: ts, note: 'Consultation completed' }],
              }
            : a
        ),
      };
    }

    case 'NOTIFY_ALL_PENDING_DISRUPTED': {
      const pending = state.appointments.filter((a) => a.status === 'Action Required');
      const newMsgs: SimulatedMessage[] = pending.map((a) => ({
        id: `sms_bulk_${Date.now()}_${a.id}`,
        channel: 'SMS',
        recipient: a.patientName,
        phone: a.patientPhone,
        text: `[CareConnect Pune] Reminder for ${a.patientName}: Please pick a new slot for your ${a.doctorSpecialty} visit (originally ${a.doctorName}).`,
        sentAt: ts,
      }));
      return {
        ...state,
        appointments: state.appointments.map((a) =>
          a.status === 'Action Required' ? { ...a, notified: true, updatedAt: ts } : a
        ),
        messagesLog: [...newMsgs, ...state.messagesLog].slice(0, 50),
        activityLog: [
          makeEvent('Provider Desk', 'provider', `Sent bulk reschedule reminder to ${pending.length} pending patient(s)`, 'blue'),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'ESCALATE_APPOINTMENT': {
      const { appointmentId, note } = action.payload;
      const target = state.appointments.find((a) => a.id === appointmentId);
      if (!target) return state;
      return {
        ...state,
        appointments: state.appointments.map((a) =>
          a.id === appointmentId
            ? {
                ...a,
                escalated: true,
                updatedAt: ts,
                timeline: [
                  ...a.timeline,
                  { status: a.status, at: ts, note: note || 'Escalated to Hospital Desk & Command Center' },
                ],
              }
            : a
        ),
        notifications: [
          makeNotif(
            ['admin', 'provider'],
            `Escalated Visit: ${target.patientName}`,
            `${target.doctorSpecialty} follow-up escalated for priority desk callback.`,
            'admin',
            appointmentId
          ),
          ...state.notifications,
        ].slice(0, 60),
        activityLog: [
          makeEvent('Care Desk', 'admin', `Escalated appointment #${appointmentId} (${target.patientName}) to Command Center`, 'red', appointmentId),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'ADD_WAITLIST':
      return {
        ...state,
        waitlist: [action.payload, ...state.waitlist],
        activityLog: [
          makeEvent(action.payload.patientName, 'patient', `Joined callback waitlist for ${action.payload.specialty} at ${action.payload.hospitalName}`, 'amber'),
          ...state.activityLog,
        ].slice(0, 80),
      };

    case 'CREATE_BLOOD_REQUEST': {
      const req = action.payload;
      return {
        ...state,
        bloodRequests: [req, ...state.bloodRequests],
        notifications: [
          makeNotif(
            ['admin', 'provider'],
            `New ${req.urgency} Blood Request: ${req.bloodGroup} (${req.component})`,
            `${req.unitsNeeded} unit(s) requested at ${req.hospitalOrArea}.`,
            'blood',
            req.id
          ),
          ...state.notifications,
        ].slice(0, 60),
        activityLog: [
          makeEvent(req.patientName, 'patient', `Submitted ${req.urgency} ${req.bloodGroup} ${req.component} request at ${req.hospitalOrArea}`, req.urgency === 'Critical' ? 'red' : 'blue', req.id),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'SELECT_BLOOD_MATCH': {
      const { requestId, matchId, matchName, matchType } = action.payload;
      return {
        ...state,
        bloodRequests: state.bloodRequests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: 'Donor/Bank Contacted',
                selectedMatchId: matchId,
                selectedMatchName: matchName,
                selectedMatchType: matchType,
                updatedAt: ts,
                timeline: [
                  ...r.timeline,
                  {
                    status: 'Donor/Bank Contacted',
                    note: `Selected ${matchType === 'bank' ? 'Blood Bank' : 'Donor'}: ${matchName}`,
                    at: ts,
                  },
                ],
              }
            : r
        ),
        activityLog: [
          makeEvent('Requester / Matching', 'patient', `Contacted ${matchName} for blood request #${requestId}`, 'blue', requestId),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'ADVANCE_BLOOD_STATUS': {
      const { requestId, status, note, actor } = action.payload;
      return {
        ...state,
        bloodRequests: state.bloodRequests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status,
                updatedAt: ts,
                timeline: [...r.timeline, { status, note, at: ts }],
              }
            : r
        ),
        notifications: [
          makeNotif(['patient', 'admin'], `Blood Request ${status}`, `${note} (#${requestId})`, 'blood', requestId),
          ...state.notifications,
        ].slice(0, 60),
        activityLog: [
          makeEvent(actor, 'provider', `Blood request #${requestId} -> ${status}: ${note}`, status === 'Fulfilled' ? 'green' : 'blue', requestId),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'REGISTER_OPS_DONOR':
      return {
        ...state,
        donors: [action.payload, ...state.donors],
        activityLog: [
          makeEvent(action.payload.firstName, 'patient', `Registered local ${action.payload.bloodGroup} donor in ${action.payload.area}`, 'green'),
          ...state.activityLog,
        ].slice(0, 80),
      };

    case 'CREATE_ASSISTANCE_REQUEST': {
      const req = action.payload;
      return {
        ...state,
        assistanceRequests: [req, ...state.assistanceRequests],
        notifications: [
          makeNotif(
            ['provider', 'admin'],
            `New ${req.type} Request (${req.urgency})`,
            `${req.patientName} in ${req.area}: ${req.description.slice(0, 70)}`,
            'assistance',
            req.id
          ),
          ...state.notifications,
        ].slice(0, 60),
        activityLog: [
          makeEvent(req.patientName, 'patient', `Requested ${req.type} in ${req.area}`, req.urgency === 'Critical' ? 'red' : 'blue', req.id),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'ADVANCE_ASSISTANCE_STATUS': {
      const { requestId, status, note, actor, providerId, providerName } = action.payload;
      return {
        ...state,
        assistanceRequests: state.assistanceRequests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status,
                matchedProviderId: providerId ?? r.matchedProviderId,
                matchedProviderName: providerName ?? r.matchedProviderName,
                escalated: status === 'Declined' ? true : status === 'Completed' ? false : r.escalated,
                updatedAt: ts,
                timeline: [...r.timeline, { status, note, at: ts }],
              }
            : r
        ),
        notifications: [
          makeNotif(['patient', 'admin'], `Assistance Request: ${status}`, `${note} (#${requestId})`, 'assistance', requestId),
          ...state.notifications,
        ].slice(0, 60),
        activityLog: [
          makeEvent(actor, 'provider', `Assistance #${requestId} -> ${status}: ${note}`, status === 'Completed' ? 'green' : status === 'Declined' ? 'amber' : 'blue', requestId),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'CREATE_HELP_TASK':
      return {
        ...state,
        helpTasks: [action.payload, ...state.helpTasks],
        notifications: [
          makeNotif(
            ['volunteer', 'admin'],
            `New Volunteer Task: ${action.payload.category}`,
            `${action.payload.area} · ${action.payload.description.slice(0, 75)}`,
            'volunteer',
            action.payload.id
          ),
          ...state.notifications,
        ].slice(0, 60),
        activityLog: [
          makeEvent(action.payload.requesterName, 'patient', `Requested community help: ${action.payload.category} (${action.payload.area})`, 'blue', action.payload.id),
          ...state.activityLog,
        ].slice(0, 80),
      };

    case 'ACCEPT_HELP_TASK': {
      const { taskId, volunteerId, volunteerName } = action.payload;
      const existing = state.helpTasks.find((t) => t.id === taskId);
      if (!existing || existing.assignedVolunteerId || (existing.status !== 'Open' && existing.status !== 'Unassigned')) {
        return state;
      }
      return {
        ...state,
        helpTasks: state.helpTasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: 'Accepted',
                assignedVolunteerId: volunteerId,
                assignedVolunteerName: volunteerName,
                updatedAt: ts,
                timeline: [...t.timeline, { status: 'Accepted', note: `Accepted by volunteer ${volunteerName}`, at: ts }],
              }
            : t
        ),
        notifications: [
          makeNotif(['patient', 'admin'], `Volunteer Accepted Task`, `${volunteerName} accepted "${existing.category}" in ${existing.area}.`, 'volunteer', taskId),
          ...state.notifications,
        ].slice(0, 60),
        activityLog: [
          makeEvent(volunteerName, 'volunteer', `Accepted task #${taskId} (${existing.category})`, 'green', taskId),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'UPDATE_HELP_TASK_PROGRESS': {
      const { taskId, status, note, actor } = action.payload;
      const existing = state.helpTasks.find((t) => t.id === taskId);
      if (!existing) return state;
      const justCompleted = status === 'Completed' && existing.status !== 'Completed';

      const updatedVolunteers = justCompleted && existing.assignedVolunteerId
        ? state.volunteers.map((v) =>
            v.id === existing.assignedVolunteerId
              ? {
                  ...v,
                  tasksCompleted: v.tasksCompleted + 1,
                  badgeLevel: computeBadgeLevel(v.tasksCompleted + 1),
                }
              : v
          )
        : state.volunteers;

      return {
        ...state,
        volunteers: updatedVolunteers,
        helpTasks: state.helpTasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status,
                updatedAt: ts,
                timeline: [...t.timeline, { status, note, at: ts }],
              }
            : t
        ),
        notifications: [
          makeNotif(['patient', 'admin'], `Task Update: ${status}`, `${actor}: ${note}`, 'volunteer', taskId),
          ...state.notifications,
        ].slice(0, 60),
        activityLog: [
          makeEvent(actor, 'volunteer', `Task #${taskId} -> ${status}: ${note}`, status === 'Completed' ? 'green' : 'blue', taskId),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'RELEASE_HELP_TASK': {
      const { taskId, reason, volunteerName } = action.payload;
      return {
        ...state,
        helpTasks: state.helpTasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: 'Open',
                assignedVolunteerId: undefined,
                assignedVolunteerName: undefined,
                releaseReason: reason,
                updatedAt: ts,
                timeline: [...t.timeline, { status: 'Open', note: `Released by ${volunteerName}: ${reason}`, at: ts }],
              }
            : t
        ),
        activityLog: [
          makeEvent(volunteerName, 'volunteer', `Released task #${taskId} back to Open (${reason})`, 'amber', taskId),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'RATE_AND_CONFIRM_TASK': {
      const { taskId, rating, feedback } = action.payload;
      const existing = state.helpTasks.find((t) => t.id === taskId);
      if (!existing) return state;
      const wasCompleted = existing.status === 'Completed';
      const updatedVolunteers = !wasCompleted && existing.assignedVolunteerId
        ? state.volunteers.map((v) =>
            v.id === existing.assignedVolunteerId
              ? {
                  ...v,
                  tasksCompleted: v.tasksCompleted + 1,
                  badgeLevel: computeBadgeLevel(v.tasksCompleted + 1),
                }
              : v
          )
        : state.volunteers;

      return {
        ...state,
        volunteers: updatedVolunteers,
        helpTasks: state.helpTasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: 'Completed',
                ratingGiven: rating,
                feedbackNote: feedback,
                updatedAt: ts,
                timeline: [
                  ...t.timeline,
                  { status: 'Completed', note: `Requester confirmed completion (${rating}★)${feedback ? ` — ${feedback}` : ''}`, at: ts },
                ],
              }
            : t
        ),
        activityLog: [
          makeEvent(existing.requesterName, 'patient', `Confirmed & rated ${rating}★ for task #${taskId}`, 'green', taskId),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'TOGGLE_VOLUNTEER_AVAIL':
      return {
        ...state,
        volunteers: state.volunteers.map((v) =>
          v.id === action.payload.volunteerId ? { ...v, availability: action.payload.availability } : v
        ),
      };

    case 'ACK_ATTENTION':
      return {
        ...state,
        acknowledgedAttentionIds: Array.from(new Set([...state.acknowledgedAttentionIds, action.payload.id])),
      };

    case 'RESOLVE_ATTENTION':
      return {
        ...state,
        resolvedAttentionIds: Array.from(new Set([...state.resolvedAttentionIds, action.payload.id])),
        activityLog: [
          makeEvent('Command Officer', 'admin', `Resolved attention item: ${action.payload.summary}`, 'green'),
          ...state.activityLog,
        ].slice(0, 80),
      };

    case 'MARK_NOTIF_READ':
      return {
        ...state,
        notifications: state.notifications.map((n) =>
          !action.payload.id || n.id === action.payload.id ? { ...n, read: true } : n
        ),
      };

    case 'CLEAR_NOTIFS':
      return { ...state, notifications: [] };

    case 'TRIGGER_SURGE_SCENARIO': {
      // Mark an extra doctor unavailable + inject an urgent ambulance request
      const candidate = state.doctors.find((d) => d.id !== 'doc_meera_deshpande' && d.availabilityStatus === 'Available');
      const surgeReq: AssistanceRequest = {
        id: `ar_surge_${Date.now()}`,
        patientId: 'pat_surge',
        patientName: 'Suresh Kulkarni (Surge)',
        type: 'Ambulance',
        description: 'Multi-vehicle highway trauma transfer requiring immediate ALS ambulance.',
        urgency: 'Critical',
        area: 'Hadapsar',
        preferredTime: 'Immediately',
        contact: '9822099881',
        status: 'Submitted',
        escalated: true,
        createdAt: ts,
        updatedAt: ts,
        timeline: [{ status: 'Submitted', note: 'Emergency Surge triggered', at: ts }],
      };
      return {
        ...state,
        doctors: candidate
          ? state.doctors.map((d) => (d.id === candidate.id ? { ...d, availabilityStatus: 'Busy' } : d))
          : state.doctors,
        assistanceRequests: [surgeReq, ...state.assistanceRequests],
        notifications: [
          makeNotif('all', 'Emergency Surge Simulation Active', 'High trauma load in Hadapsar + clinician reassignments active.', 'admin', surgeReq.id),
          ...state.notifications,
        ].slice(0, 60),
        activityLog: [
          makeEvent('Scenario Controller', 'admin', 'Emergency surge simulated across Hadapsar trauma & ambulance grid', 'red', surgeReq.id),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'ADD_CRITICAL_BLOOD_SCENARIO': {
      const req: BloodRequest = {
        id: `br_crit_${Date.now()}`,
        patientId: 'pat_crit',
        patientName: 'Anjali Deshmukh (ICU)',
        bloodGroup: 'O-',
        component: 'Whole blood',
        unitsNeeded: 3,
        urgency: 'Critical',
        neededBy: 'Within 45 mins',
        hospitalOrArea: 'Sassoon Hospital ICU, Camp',
        area: 'Camp',
        contact: '9823011442',
        notes: 'Massive transfusion protocol — urgent O- negative units.',
        status: 'Submitted',
        createdAt: ts,
        updatedAt: ts,
        timeline: [{ status: 'Submitted', note: 'Critical blood alert raised from Command Center', at: ts }],
      };
      return {
        ...state,
        bloodRequests: [req, ...state.bloodRequests],
        notifications: [
          makeNotif(['admin', 'provider'], 'Critical O- Blood Request Raised', '3 units O- Whole blood needed at Sassoon ICU.', 'blood', req.id),
          ...state.notifications,
        ].slice(0, 60),
        activityLog: [
          makeEvent('Command Center', 'admin', 'Added critical O- blood request for Sassoon ICU', 'red', req.id),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    case 'ADD_VOLUNTEER_SHORTAGE_SCENARIO': {
      const newTask: HelpTask = {
        id: `task_shortage_${Date.now()}`,
        requesterId: 'pat_shortage',
        requesterName: 'Ganesh Joshi',
        category: 'Escort to hospital',
        description: 'Urgent senior escort needed in Kothrud — zero local volunteers currently marked free.',
        area: 'Kothrud',
        dateTime: 'Today Immediate',
        urgency: 'Urgent',
        contact: '9850998877',
        specialNeeds: ['Elderly', 'Wheelchair'],
        status: 'Unassigned',
        createdAt: ts,
        updatedAt: ts,
        timeline: [{ status: 'Unassigned', note: 'Flagged by volunteer shortage simulation', at: ts }],
      };
      return {
        ...state,
        volunteers: state.volunteers.map((v) =>
          v.area === 'Kothrud' ? { ...v, availability: 'Busy' } : v
        ),
        helpTasks: [newTask, ...state.helpTasks],
        activityLog: [
          makeEvent('Scenario Controller', 'admin', 'Simulated volunteer shortage in Kothrud with urgent unassigned task', 'amber', newTask.id),
          ...state.activityLog,
        ].slice(0, 80),
      };
    }

    default:
      return state;
  }
}

interface OperationsContextValue {
  state: OperationsState;
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  splitDemoMode: boolean;
  setSplitDemoMode: (v: boolean) => void;
  splitLeftRole: UserRole;
  setSplitLeftRole: (role: UserRole) => void;
  splitRightRole: UserRole;
  setSplitRightRole: (role: UserRole) => void;
  phase2DemoStep: number | null;
  setPhase2DemoStep: React.Dispatch<React.SetStateAction<number | null>>;
  attentionItems: AttentionItem[];
  unresolvedAttentionCount: number;
  criticalAttentionCount: number;
  unreadNotifCount: number;
  affectedStats: { total: number; resolved: number; pending: number; cancelled: number };
  // Actions
  markDoctorUnavailable: (payload: MarkUnavailablePayload) => { affectedCount: number };
  markDoctorAvailable: (doctorId: string) => void;
  setDoctorStatus: (doctorId: string, status: OpsDoctor['availabilityStatus']) => void;
  bookAppointment: (appt: OpsAppointment) => ActionResult<OpsAppointment>;
  rescheduleAppointment: (
    oldAppointmentId: string,
    target: {
      doctor: OpsDoctor;
      date: string;
      slotId: string;
      slotTime: string;
      period: 'Morning' | 'Afternoon' | 'Evening';
    }
  ) => ActionResult<OpsAppointment>;
  cancelAppointment: (appointmentId: string, byRole?: UserRole, reason?: string) => void;
  completeAppointment: (appointmentId: string) => void;
  bulkNotifyPendingDisrupted: () => void;
  escalateAppointment: (appointmentId: string, note?: string) => void;
  addWaitlistItem: (item: Omit<ProviderWaitlistItem, 'id' | 'createdAt'>) => void;
  simulatePatientResponses: (count?: number) => number;
  createBloodRequest: (req: Omit<BloodRequest, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'timeline'>) => BloodRequest;
  selectBloodMatch: (requestId: string, matchId: string, matchName: string, matchType: 'bank' | 'donor') => void;
  advanceBloodStatus: (requestId: string, status: BloodRequestStatus, note: string, actor?: string) => void;
  registerOpsDonor: (donor: Omit<OpsDonor, 'id' | 'registeredAt' | 'donationsCount'>) => OpsDonor;
  createAssistanceRequest: (req: Omit<AssistanceRequest, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'timeline'>) => AssistanceRequest;
  advanceAssistanceStatus: (
    requestId: string,
    status: AssistanceStatus,
    note: string,
    actor?: string,
    providerId?: string,
    providerName?: string
  ) => void;
  createHelpTask: (task: Omit<HelpTask, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'timeline'>) => HelpTask;
  acceptHelpTask: (taskId: string, volunteerId?: string, volunteerName?: string) => ActionResult;
  updateHelpTaskProgress: (taskId: string, status: HelpTaskStatus, note: string, actor?: string) => void;
  releaseHelpTask: (taskId: string, reason: string, volunteerName?: string) => void;
  rateAndConfirmTask: (taskId: string, rating: number, feedback?: string) => void;
  toggleVolunteerAvailability: (volunteerId: string, availability: Volunteer['availability']) => void;
  assignNearestVolunteer: (taskId: string) => ActionResult;
  acknowledgeAttention: (id: string) => void;
  resolveAttention: (id: string, summary: string) => void;
  markNotificationsRead: (id?: string) => void;
  clearNotifications: () => void;
  triggerEmergencySurge: () => void;
  addCriticalBloodScenario: () => void;
  addVolunteerShortageScenario: () => void;
  resetSampleOperations: () => void;
}

const OperationsContext = createContext<OperationsContextValue | null>(null);

export function OperationsProvider({ children }: { children: React.ReactNode }) {
  const { pushToast, navigate } = useApp();
  const [state, dispatch] = useReducer(opsReducer, undefined, loadInitialOpsState);

  const [activeRole, setActiveRoleState] = useState<UserRole>('patient');
  const [splitDemoMode, setSplitDemoMode] = useState(false);
  const [splitLeftRole, setSplitLeftRole] = useState<UserRole>('provider');
  const [splitRightRole, setSplitRightRole] = useState<UserRole>('patient');
  const [phase2DemoStep, setPhase2DemoStep] = useState<number | null>(null);

  useEffect(() => {
    try {
      safeLocalSet(OPS_STORAGE_KEY, state);
    } catch {
      // ignore storage quota error
    }
  }, [state]);

  // Auto-clear flash highlights after 2.2s
  useEffect(() => {
    if (state.flashAppointmentIds.length === 0) return;
    const t = setTimeout(() => dispatch({ type: 'CLEAR_FLASH_IDS' }), 2200);
    return () => clearTimeout(t);
  }, [state.flashAppointmentIds]);

  const setActiveRole = useCallback(
    (role: UserRole) => {
      setActiveRoleState(role);
      setSplitDemoMode(false);
      if (role === 'admin') navigate('command-center');
      else if (role === 'provider') navigate('provider');
      else if (role === 'volunteer') navigate('volunteer');
      else navigate('home');
    },
    [navigate]
  );

  const attentionItems = useMemo(
    () =>
      computeAttentionItems({
        doctors: state.doctors,
        appointments: state.appointments,
        bloodRequests: state.bloodRequests,
        assistanceRequests: state.assistanceRequests,
        helpTasks: state.helpTasks,
        volunteers: state.volunteers,
        banks: state.bloodBanks,
        donors: state.donors,
        resolvedIds: state.resolvedAttentionIds,
        acknowledgedIds: state.acknowledgedAttentionIds,
      }),
    [state]
  );

  const unresolvedAttentionCount = useMemo(
    () => attentionItems.filter((i) => i.status !== 'resolved').length,
    [attentionItems]
  );
  const criticalAttentionCount = useMemo(
    () => attentionItems.filter((i) => i.status !== 'resolved' && i.severity === 'critical').length,
    [attentionItems]
  );
  const unreadNotifCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const affectedStats = useMemo(() => {
    const affectedPool = state.appointments.filter(
      (a) => a.status === 'Action Required' || Boolean(a.disruptedAt)
    );
    const pending = affectedPool.filter((a) => a.status === 'Action Required').length;
    const resolved = affectedPool.filter((a) => a.status === 'Rescheduled').length;
    const cancelled = affectedPool.filter((a) => a.status === 'Cancelled').length;
    return {
      total: affectedPool.length,
      resolved: resolved + cancelled,
      pending,
      cancelled,
    };
  }, [state.appointments]);

  const markDoctorUnavailable = useCallback(
    (payload: MarkUnavailablePayload) => {
      const affectedCount = state.appointments.filter(
        (appt) =>
          appt.doctorId === payload.doctorId &&
          (appt.status === 'Confirmed' || appt.status === 'Pending') &&
          appt.date >= payload.startDate &&
          appt.date <= payload.endDate &&
          (payload.periodFilter === 'All' || appt.period === payload.periodFilter)
      ).length;

      dispatch({ type: 'MARK_DOCTOR_UNAVAILABLE', payload });
      const doc = state.doctors.find((d) => d.id === payload.doctorId);
      pushToast({
        title: `${doc?.name || 'Doctor'} marked unavailable`,
        description: `${affectedCount} booked appointment(s) moved to Action Required and patients notified.`,
        tone: affectedCount > 0 ? 'warning' : 'info',
      });
      return { affectedCount };
    },
    [pushToast, state.appointments, state.doctors]
  );

  const markDoctorAvailable = useCallback(
    (doctorId: string) => {
      dispatch({ type: 'MARK_DOCTOR_AVAILABLE', payload: { doctorId } });
      pushToast({
        title: 'Doctor Marked Available Again',
        description: 'Unblocked slots and restored pending Action Required appointments.',
        tone: 'care',
      });
    },
    [pushToast]
  );

  const setDoctorStatus = useCallback((doctorId: string, status: OpsDoctor['availabilityStatus']) => {
    dispatch({ type: 'SET_DOCTOR_STATUS', payload: { doctorId, status } });
  }, []);

  const bookAppointment = useCallback(
    (appt: OpsAppointment): ActionResult<OpsAppointment> => {
      const doc = state.doctors.find((d) => d.id === appt.doctorId);
      if (doc && isSlotInUnavailableRange(appt.period, appt.date, doc.unavailableRanges)) {
        return { ok: false, error: `${doc.name} is unavailable for that date/time window. Please pick an open slot.` };
      }
      const clash = state.appointments.find(
        (a) =>
          a.doctorId === appt.doctorId &&
          a.date === appt.date &&
          a.slotId === appt.slotId &&
          a.status !== 'Cancelled' &&
          a.status !== 'Rescheduled'
      );
      if (clash) {
        return { ok: false, error: 'That slot was just taken by another booking. Please choose another available time.' };
      }
      dispatch({ type: 'CREATE_APPOINTMENT', payload: appt });
      return { ok: true, data: appt };
    },
    [state.appointments, state.doctors]
  );

  const rescheduleAppointment = useCallback(
    (
      oldAppointmentId: string,
      target: {
        doctor: OpsDoctor;
        date: string;
        slotId: string;
        slotTime: string;
        period: 'Morning' | 'Afternoon' | 'Evening';
      }
    ): ActionResult<OpsAppointment> => {
      const oldAppt = state.appointments.find((a) => a.id === oldAppointmentId);
      if (!oldAppt) {
        return { ok: false, error: 'Original appointment was not found.' };
      }
      if (oldAppt.status === 'Rescheduled') {
        return { ok: false, error: 'This appointment has already been rescheduled.' };
      }
      // Mid-reschedule guard: check if target doctor became unavailable
      if (isSlotInUnavailableRange(target.period, target.date, target.doctor.unavailableRanges)) {
        return {
          ok: false,
          error: `${target.doctor.name} was just marked unavailable for ${target.date} ${target.slotTime}. Please select another alternative.`,
        };
      }
      // Race-condition atomic slot guard
      const clash = state.appointments.find(
        (a) =>
          a.doctorId === target.doctor.id &&
          a.date === target.date &&
          a.slotId === target.slotId &&
          a.status !== 'Cancelled' &&
          a.status !== 'Rescheduled'
      );
      if (clash) {
        return {
          ok: false,
          error: 'That slot was just taken while you were choosing. Refreshed alternatives are shown below.',
        };
      }

      const ts = nowIso();
      const newId = `appt_r_${Date.now().toString(36)}`;
      const newAppointment: OpsAppointment = {
        ...oldAppt,
        id: newId,
        hospitalId: target.doctor.hospitalId,
        hospitalName: target.doctor.hospitalName,
        hospitalArea: target.doctor.hospitalArea,
        doctorId: target.doctor.id,
        doctorName: target.doctor.name,
        doctorSpecialty: target.doctor.specialty,
        date: target.date,
        slotId: target.slotId,
        slotTime: target.slotTime,
        period: target.period,
        fee: target.doctor.consultationFee,
        status: 'Confirmed',
        rescheduledFromId: oldAppointmentId,
        replacedById: undefined,
        disruptionReason: undefined,
        disruptedAt: undefined,
        notified: true,
        escalated: false,
        tokenNumber: 120 + (state.appointments.length % 40),
        nowServingToken: 115,
        estimatedWaitMinutes: 10,
        createdAt: ts,
        updatedAt: ts,
        timeline: [
          {
            status: 'Confirmed',
            at: ts,
            note: `Rescheduled atomically from #${oldAppointmentId} (${oldAppt.doctorName})`,
          },
        ],
      };

      // Assert invariant before committing
      const projected = [
        newAppointment,
        ...state.appointments.map((a) => (a.id === oldAppointmentId ? { ...a, status: 'Rescheduled' as const } : a)),
      ];
      const inv = checkSingleActiveBookingPerVisit(projected);
      if (!inv.ok) {
        return { ok: false, error: inv.violations.join('; ') };
      }

      dispatch({
        type: 'RESCHEDULE_APPOINTMENT',
        payload: { oldAppointmentId, newAppointment },
      });

      pushToast({
        title: 'Appointment Rescheduled!',
        description: `Moved to ${target.doctor.name} (${target.date} ${target.slotTime}). Old booking closed.`,
        tone: 'care',
      });

      return { ok: true, data: newAppointment };
    },
    [pushToast, state.appointments]
  );

  const cancelAppointment = useCallback(
    (appointmentId: string, byRole: UserRole = 'patient', reason?: string) => {
      dispatch({ type: 'CANCEL_APPOINTMENT', payload: { appointmentId, byRole, reason } });
      pushToast({ title: 'Appointment Cancelled', description: 'Status moved to Past/Closed.', tone: 'info' });
    },
    [pushToast]
  );

  const completeAppointment = useCallback((appointmentId: string) => {
    dispatch({ type: 'COMPLETE_APPOINTMENT', payload: { appointmentId } });
  }, []);

  const bulkNotifyPendingDisrupted = useCallback(() => {
    dispatch({ type: 'NOTIFY_ALL_PENDING_DISRUPTED' });
    pushToast({ title: 'Patients Notified', description: 'Simulated SMS/WhatsApp sent to all pending affected patients.', tone: 'care' });
  }, [pushToast]);

  const escalateAppointment = useCallback(
    (appointmentId: string, note?: string) => {
      dispatch({ type: 'ESCALATE_APPOINTMENT', payload: { appointmentId, note } });
      pushToast({ title: 'Escalated to Command Center', description: 'Hospital desk & admin attention queue alerted.', tone: 'warning' });
    },
    [pushToast]
  );

  const addWaitlistItem = useCallback(
    (item: Omit<ProviderWaitlistItem, 'id' | 'createdAt'>) => {
      dispatch({
        type: 'ADD_WAITLIST',
        payload: { ...item, id: `wl_${Date.now()}`, createdAt: nowIso() },
      });
      pushToast({ title: 'Added to Priority Waitlist', description: 'Desk will call back as soon as an earlier slot opens.', tone: 'info' });
    },
    [pushToast]
  );

  const simulatePatientResponses = useCallback(
    (count = 2) => {
      const pending = state.appointments.filter((a) => a.status === 'Action Required');
      if (pending.length === 0) {
        pushToast({ title: 'No Pending Affected Visits', description: 'Mark a doctor unavailable first to simulate patient responses.', tone: 'info' });
        return 0;
      }
      const days = getNext7Days();
      let resolvedCount = 0;
      const workingAppointments = [...state.appointments];

      for (const appt of pending.slice(0, count)) {
        const candidates = state.doctors.filter(
          (d) =>
            d.id !== appt.doctorId &&
            d.availabilityStatus !== 'Unavailable' &&
            (d.specialty === appt.doctorSpecialty || d.hospitalId === appt.hospitalId)
        );
        let picked = false;
        for (const doc of candidates) {
          for (const day of days.slice(1, 4)) {
            const slots = getSlotsForDoctorAndDate(doc.id, day.date, workingAppointments, doc.unavailableRanges);
            const open = slots.find((s) => s.status === 'available');
            if (open) {
              const res = rescheduleAppointment(appt.id, {
                doctor: doc,
                date: day.date,
                slotId: open.id,
                slotTime: open.time,
                period: open.period,
              });
              if (res.ok && res.data) {
                workingAppointments.unshift(res.data);
                resolvedCount += 1;
                picked = true;
                break;
              }
            }
          }
          if (picked) break;
        }
      }
      return resolvedCount;
    },
    [pushToast, rescheduleAppointment, state.appointments, state.doctors]
  );

  const createBloodRequest = useCallback(
    (req: Omit<BloodRequest, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'timeline'>) => {
      const ts = nowIso();
      const created: BloodRequest = {
        ...req,
        id: `br_${Date.now().toString(36)}`,
        status: 'Matching',
        createdAt: ts,
        updatedAt: ts,
        timeline: [
          { status: 'Submitted', note: 'Request logged', at: ts },
          { status: 'Matching', note: 'ABO/Rh compatibility matrix running', at: ts },
        ],
      };
      dispatch({ type: 'CREATE_BLOOD_REQUEST', payload: created });
      pushToast({ title: `Blood Request Created (${req.bloodGroup})`, description: 'Compatible banks & donors matched.', tone: 'care' });
      return created;
    },
    [pushToast]
  );

  const selectBloodMatch = useCallback(
    (requestId: string, matchId: string, matchName: string, matchType: 'bank' | 'donor') => {
      dispatch({ type: 'SELECT_BLOOD_MATCH', payload: { requestId, matchId, matchName, matchType } });
      pushToast({ title: 'Donor / Bank Contacted', description: `Status moved to Contacted (${matchName}).`, tone: 'info' });
    },
    [pushToast]
  );

  const advanceBloodStatus = useCallback(
    (requestId: string, status: BloodRequestStatus, note: string, actor = 'Provider Desk') => {
      dispatch({ type: 'ADVANCE_BLOOD_STATUS', payload: { requestId, status, note, actor } });
      pushToast({ title: `Blood Request: ${status}`, description: note, tone: status === 'Fulfilled' ? 'care' : 'info' });
    },
    [pushToast]
  );

  const registerOpsDonor = useCallback(
    (donor: Omit<OpsDonor, 'id' | 'registeredAt' | 'donationsCount'>) => {
      const created: OpsDonor = {
        ...donor,
        id: `donor_${Date.now().toString(36)}`,
        registeredAt: isoDateOffset(0),
        donationsCount: 1,
      };
      dispatch({ type: 'REGISTER_OPS_DONOR', payload: created });
      pushToast({ title: 'Volunteer Blood Donor Registered', description: `${created.firstName} (${created.bloodGroup}) added to live matching.`, tone: 'care' });
      return created;
    },
    [pushToast]
  );

  const createAssistanceRequest = useCallback(
    (req: Omit<AssistanceRequest, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'timeline'>) => {
      const ts = nowIso();
      const bestProvider = state.serviceProviders.find(
        (p) => p.available && p.serviceTypes.includes(req.type)
      );
      const created: AssistanceRequest = {
        ...req,
        id: `ar_${Date.now().toString(36)}`,
        status: bestProvider ? 'Provider Matched' : 'Submitted',
        matchedProviderId: bestProvider?.id,
        matchedProviderName: bestProvider?.name,
        createdAt: ts,
        updatedAt: ts,
        timeline: bestProvider
          ? [
              { status: 'Submitted', note: 'Request created', at: ts },
              { status: 'Provider Matched', note: `Auto-matched with ${bestProvider.name}`, at: ts },
            ]
          : [{ status: 'Submitted', note: 'Submitted — awaiting provider match', at: ts }],
      };
      dispatch({ type: 'CREATE_ASSISTANCE_REQUEST', payload: created });
      pushToast({
        title: `${req.type} Request Submitted`,
        description: bestProvider ? `Matched with ${bestProvider.name}` : 'Surfaced in Provider & Command queue.',
        tone: 'care',
      });
      return created;
    },
    [pushToast, state.serviceProviders]
  );

  const advanceAssistanceStatus = useCallback(
    (
      requestId: string,
      status: AssistanceStatus,
      note: string,
      actor = 'Service Desk',
      providerId?: string,
      providerName?: string
    ) => {
      dispatch({
        type: 'ADVANCE_ASSISTANCE_STATUS',
        payload: { requestId, status, note, actor, providerId, providerName },
      });
      pushToast({ title: `Assistance: ${status}`, description: note, tone: status === 'Completed' ? 'care' : 'info' });
    },
    [pushToast]
  );

  const createHelpTask = useCallback(
    (task: Omit<HelpTask, 'id' | 'status' | 'createdAt' | 'updatedAt' | 'timeline'>) => {
      const ts = nowIso();
      const created: HelpTask = {
        ...task,
        id: `task_${Date.now().toString(36)}`,
        status: 'Open',
        createdAt: ts,
        updatedAt: ts,
        timeline: [{ status: 'Open', note: `Posted by ${task.requesterName}`, at: ts }],
      };
      dispatch({ type: 'CREATE_HELP_TASK', payload: created });
      pushToast({ title: 'Community Help Task Posted', description: `${task.category} is now live on the Volunteer Board.`, tone: 'care' });
      return created;
    },
    [pushToast]
  );

  const acceptHelpTask = useCallback(
    (
      taskId: string,
      volunteerId = SAMPLE_PERSONAS.volunteer.id,
      volunteerName = SAMPLE_PERSONAS.volunteer.name
    ): ActionResult => {
      const target = state.helpTasks.find((t) => t.id === taskId);
      if (!target) return { ok: false, error: 'Task not found.' };
      if (target.assignedVolunteerId || (target.status !== 'Open' && target.status !== 'Unassigned')) {
        return { ok: false, error: `Task already claimed by ${target.assignedVolunteerName || 'another volunteer'}.` };
      }
      dispatch({ type: 'ACCEPT_HELP_TASK', payload: { taskId, volunteerId, volunteerName } });
      pushToast({ title: 'Task Accepted!', description: `${volunteerName} claimed "${target.category}".`, tone: 'care' });
      return { ok: true };
    },
    [pushToast, state.helpTasks]
  );

  const updateHelpTaskProgress = useCallback(
    (taskId: string, status: HelpTaskStatus, note: string, actor = SAMPLE_PERSONAS.volunteer.name) => {
      dispatch({ type: 'UPDATE_HELP_TASK_PROGRESS', payload: { taskId, status, note, actor } });
      pushToast({ title: `Task: ${status}`, description: note, tone: status === 'Completed' ? 'care' : 'info' });
    },
    [pushToast]
  );

  const releaseHelpTask = useCallback(
    (taskId: string, reason: string, volunteerName = SAMPLE_PERSONAS.volunteer.name) => {
      dispatch({ type: 'RELEASE_HELP_TASK', payload: { taskId, reason, volunteerName } });
      pushToast({ title: 'Task Released', description: 'Returned to the Open Task Board.', tone: 'warning' });
    },
    [pushToast]
  );

  const rateAndConfirmTask = useCallback(
    (taskId: string, rating: number, feedback?: string) => {
      dispatch({ type: 'RATE_AND_CONFIRM_TASK', payload: { taskId, rating, feedback } });
      pushToast({ title: 'Completion Confirmed!', description: `Volunteer badge progress updated (${rating}★).`, tone: 'care' });
    },
    [pushToast]
  );

  const toggleVolunteerAvailability = useCallback((volunteerId: string, availability: Volunteer['availability']) => {
    dispatch({ type: 'TOGGLE_VOLUNTEER_AVAIL', payload: { volunteerId, availability } });
  }, []);

  const assignNearestVolunteer = useCallback(
    (taskId: string): ActionResult => {
      const task = state.helpTasks.find((t) => t.id === taskId);
      if (!task) return { ok: false, error: 'Task not found' };
      const best = [...state.volunteers]
        .filter((v) => v.availability === 'Available')
        .sort(
          (a, b) =>
            estimateAreaDistanceKm(a.area, task.area) - estimateAreaDistanceKm(b.area, task.area) ||
            (b.skills.includes(task.category) ? 1 : 0) - (a.skills.includes(task.category) ? 1 : 0)
        )[0];
      if (!best) return { ok: false, error: 'No available volunteers right now.' };
      return acceptHelpTask(taskId, best.id, best.name);
    },
    [acceptHelpTask, state.helpTasks, state.volunteers]
  );

  const acknowledgeAttention = useCallback((id: string) => {
    dispatch({ type: 'ACK_ATTENTION', payload: { id } });
  }, []);

  const resolveAttention = useCallback((id: string, summary: string) => {
    dispatch({ type: 'RESOLVE_ATTENTION', payload: { id, summary } });
  }, []);

  const markNotificationsRead = useCallback((id?: string) => {
    dispatch({ type: 'MARK_NOTIF_READ', payload: { id } });
  }, []);

  const clearNotifications = useCallback(() => {
    dispatch({ type: 'CLEAR_NOTIFS' });
  }, []);

  const triggerEmergencySurge = useCallback(() => {
    dispatch({ type: 'TRIGGER_SURGE_SCENARIO' });
    pushToast({ title: 'Emergency Surge Simulated', description: 'Hadapsar ambulance request added.', tone: 'emergency' });
  }, [pushToast]);

  const addCriticalBloodScenario = useCallback(() => {
    dispatch({ type: 'ADD_CRITICAL_BLOOD_SCENARIO' });
    pushToast({ title: 'Critical Blood Request Added', description: 'O- ICU request surfaced to Command Center.', tone: 'emergency' });
  }, [pushToast]);

  const addVolunteerShortageScenario = useCallback(() => {
    dispatch({ type: 'ADD_VOLUNTEER_SHORTAGE_SCENARIO' });
    pushToast({ title: 'Volunteer Shortage Simulated', description: 'Kothrud task escalated as Unassigned.', tone: 'warning' });
  }, [pushToast]);

  const resetSampleOperations = useCallback(() => {
    safeLocalRemove(OPS_STORAGE_KEY);
    dispatch({ type: 'RESET_ALL' });
    pushToast({ title: 'Sample Operations Reset', description: 'Restored Aarav Kulkarni, Ruby Hall Clinic desk, Dr. Meera Deshpande (8 visits), and Sneha Patil.', tone: 'info' });
  }, [pushToast]);

  const value: OperationsContextValue = {
    state,
    activeRole,
    setActiveRole,
    splitDemoMode,
    setSplitDemoMode,
    splitLeftRole,
    setSplitLeftRole,
    splitRightRole,
    setSplitRightRole,
    phase2DemoStep,
    setPhase2DemoStep,
    attentionItems,
    unresolvedAttentionCount,
    criticalAttentionCount,
    unreadNotifCount,
    affectedStats,
    markDoctorUnavailable,
    markDoctorAvailable,
    setDoctorStatus,
    bookAppointment,
    rescheduleAppointment,
    cancelAppointment,
    completeAppointment,
    bulkNotifyPendingDisrupted,
    escalateAppointment,
    addWaitlistItem,
    simulatePatientResponses,
    createBloodRequest,
    selectBloodMatch,
    advanceBloodStatus,
    registerOpsDonor,
    createAssistanceRequest,
    advanceAssistanceStatus,
    createHelpTask,
    acceptHelpTask,
    updateHelpTaskProgress,
    releaseHelpTask,
    rateAndConfirmTask,
    toggleVolunteerAvailability,
    assignNearestVolunteer,
    acknowledgeAttention,
    resolveAttention,
    markNotificationsRead,
    clearNotifications,
    triggerEmergencySurge,
    addCriticalBloodScenario,
    addVolunteerShortageScenario,
    resetSampleOperations,
  };

  return <OperationsContext.Provider value={value}>{children}</OperationsContext.Provider>;
}

export function useOperations() {
  const ctx = useContext(OperationsContext);
  if (!ctx) throw new Error('useOperations must be used inside OperationsProvider');
  return ctx;
}
