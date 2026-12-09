import type { HospitalBloodStock } from './index';

export type UserRole = 'patient' | 'provider' | 'volunteer' | 'admin';

export type BloodGroup = keyof HospitalBloodStock;
export type BloodComponent = 'Whole blood' | 'Platelets' | 'Plasma' | 'RBC';

export interface UnavailableRange {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  windowLabel: string; // 'Full day' | 'Morning' | 'Afternoon' | 'Evening' | 'Custom range'
  periodFilter?: 'All' | 'Morning' | 'Afternoon' | 'Evening';
  reason: string;
  note?: string;
  createdAt: string;
}

export interface OpsDoctor {
  id: string;
  hospitalId: string;
  hospitalName: string;
  hospitalArea: string;
  hospitalType: 'Government' | 'Private' | 'Trust/Charitable';
  acceptedSchemes: string[];
  isOpenNow: boolean;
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
  availableToday: boolean;
  availableTomorrow: boolean;
  availabilityStatus: 'Available' | 'Busy' | 'Unavailable' | 'On Leave';
  unavailableRanges: UnavailableRange[];
  isDemo: true;
}

export type OpsAppointmentStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Action Required'
  | 'Rescheduled'
  | 'Completed'
  | 'Cancelled';

export interface AppointmentTimelineEntry {
  status: string;
  at: string;
  note?: string;
}

export interface OpsAppointment {
  id: string;
  patientId: string;
  hospitalId: string;
  hospitalName: string;
  hospitalAddress: string;
  hospitalArea: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  date: string; // YYYY-MM-DD
  slotId: string;
  slotTime: string;
  period: 'Morning' | 'Afternoon' | 'Evening';
  patientName: string;
  patientAge: number;
  patientPhone: string;
  reason: string;
  urgencyTag: 'Critical Follow-up' | 'Urgent' | 'Routine';
  bookingForOther: boolean;
  teleconsult: boolean;
  sharedRecordIds: string[];
  seatId?: string;
  seatLabel?: string;
  bookingKind: 'opd' | 'bed';
  bedType?: string;
  floorName?: string;
  tokenNumber: number;
  nowServingToken: number;
  estimatedWaitMinutes: number;
  fee: number;
  status: OpsAppointmentStatus;
  rescheduledFromId?: string;
  replacedById?: string;
  originalVisitKey: string; // ensures invariant: <= 1 active booking per original visit
  disruptionReason?: string;
  disruptedAt?: string;
  notified?: boolean;
  escalated?: boolean;
  createdAt: string;
  updatedAt: string;
  timeline: AppointmentTimelineEntry[];
}

export type BloodRequestStatus =
  | 'Submitted'
  | 'Matching'
  | 'Donor/Bank Contacted'
  | 'Accepted'
  | 'Dispatch in Progress'
  | 'Fulfilled'
  | 'Cancelled'
  | 'Expired';

export interface BloodRequest {
  id: string;
  patientId: string;
  patientName: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsNeeded: number;
  urgency: 'Critical' | 'Urgent' | 'Planned';
  neededBy: string;
  hospitalOrArea: string;
  area: string;
  contact: string;
  notes: string;
  status: BloodRequestStatus;
  selectedMatchId?: string;
  selectedMatchName?: string;
  selectedMatchType?: 'bank' | 'donor';
  createdAt: string;
  updatedAt: string;
  timeline: Array<{ status: BloodRequestStatus; note: string; at: string }>;
}

export interface SampleBloodBank {
  id: string;
  name: string;
  area: string;
  hospitalId?: string;
  address: string;
  phone: string;
  responseMinutes: number;
  stock: Record<BloodGroup, { whole: number; platelets: number; plasma: number; rbc: number }>;
}

export interface OpsDonor {
  id: string;
  firstName: string;
  bloodGroup: BloodGroup;
  area: string;
  available: boolean;
  lastDonationDate: string; // YYYY-MM-DD
  phoneMasked: string;
  donationsCount: number;
  registeredAt: string;
  isDemo?: boolean;
}

export type AssistanceType =
  | 'Ambulance'
  | 'Oxygen cylinder/concentrator'
  | 'Medicine delivery'
  | 'Wheelchair/medical equipment'
  | 'Home nursing/attendant'
  | 'Patient transport'
  | 'Doctor home visit'
  | 'Medical paperwork help';

export type AssistanceStatus =
  | 'Submitted'
  | 'Provider Matched'
  | 'Accepted'
  | 'In Progress'
  | 'Completed'
  | 'Declined'
  | 'Cancelled';

export interface AssistanceRequest {
  id: string;
  patientId: string;
  patientName: string;
  type: AssistanceType;
  description: string;
  urgency: 'Critical' | 'Urgent' | 'Routine';
  area: string;
  lat?: number;
  lng?: number;
  preferredTime: string;
  contact: string;
  status: AssistanceStatus;
  matchedProviderId?: string;
  matchedProviderName?: string;
  escalated?: boolean;
  createdAt: string;
  updatedAt: string;
  timeline: Array<{ status: AssistanceStatus; note: string; at: string }>;
}

export interface ServiceProvider {
  id: string;
  name: string;
  serviceTypes: AssistanceType[];
  area: string;
  available: boolean;
  responseMinutes: number;
  phoneMasked: string;
  rating: number;
  fleetOrStaffCount: number;
}

export type HelpCategory =
  | 'Escort to hospital'
  | 'Medicine/grocery pickup'
  | 'Elderly check-in call/visit'
  | 'Meal delivery'
  | 'Blood-donor transport'
  | 'Paperwork/form help'
  | 'Language interpreter'
  | 'Child/pet care during hospital stay';

export type HelpTaskStatus =
  | 'Open'
  | 'Accepted'
  | 'On the way'
  | 'In progress'
  | 'Completed'
  | 'Cancelled'
  | 'Unassigned';

export interface HelpTask {
  id: string;
  requesterId: string;
  requesterName: string;
  category: HelpCategory;
  description: string;
  area: string;
  dateTime: string;
  urgency: 'Urgent' | 'Routine';
  contact: string;
  specialNeeds: string[];
  status: HelpTaskStatus;
  assignedVolunteerId?: string;
  assignedVolunteerName?: string;
  ratingGiven?: number;
  feedbackNote?: string;
  releaseReason?: string;
  createdAt: string;
  updatedAt: string;
  timeline: Array<{ status: HelpTaskStatus; note: string; at: string }>;
}

export interface Volunteer {
  id: string;
  name: string;
  area: string;
  skills: HelpCategory[];
  languages: string[];
  availability: 'Available' | 'Busy' | 'Off duty';
  hasVehicle: boolean;
  tasksCompleted: number;
  badgeLevel: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
}

export interface AttentionItem {
  id: string;
  severity: 'critical' | 'high' | 'medium';
  category: 'doctor' | 'appointment' | 'blood' | 'assistance' | 'volunteer';
  title: string;
  description: string;
  relatedId: string;
  targetRole: UserRole;
  actionLabel: string;
  status: 'open' | 'acknowledged' | 'resolved';
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  actor: string;
  role: UserRole;
  summary: string;
  tone: 'amber' | 'red' | 'green' | 'blue';
  timestamp: string;
  relatedId?: string;
}

export interface OpsNotification {
  id: string;
  targetRoles: UserRole[] | 'all';
  title: string;
  body: string;
  category: 'disruption' | 'reschedule' | 'blood' | 'assistance' | 'volunteer' | 'admin';
  relatedId?: string;
  timestamp: string;
  read: boolean;
}

export interface SimulatedMessage {
  id: string;
  channel: 'SMS' | 'WhatsApp';
  recipient: string;
  phone: string;
  text: string;
  sentAt: string;
}

export interface ProviderWaitlistItem {
  id: string;
  appointmentId: string;
  patientName: string;
  specialty: string;
  hospitalName: string;
  note: string;
  createdAt: string;
}
