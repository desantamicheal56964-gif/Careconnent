import type {
  ActivityEvent,
  AssistanceRequest,
  BloodRequest,
  HelpTask,
  OpsAppointment,
  OpsDoctor,
  OpsDonor,
  OpsNotification,
  SampleBloodBank,
  ServiceProvider,
  SimulatedMessage,
  Volunteer,
} from '../types';

export function isoDateOffset(days: number): string {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

export function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600000).toISOString();
}

export function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

export const SAMPLE_PERSONAS = {
  patient: {
    id: 'patient_aarav',
    name: 'Aarav Kulkarni',
    area: 'Kondhwa',
    phone: '+91 98220 44110',
    age: 34,
  },
  provider: {
    id: 'provider_ruby_hall',
    name: 'Ruby Hall Clinic Desk',
    hospitalId: 'osm_node_9296005824',
    hospitalName: 'Ruby Hall Clinic',
  },
  volunteer: {
    id: 'vol_sneha_patil',
    name: 'Sneha Patil',
    area: 'Hadapsar',
  },
  admin: {
    id: 'admin_wmr',
    name: 'Command Officer Deshmukh',
    desk: 'Pune City Medical Operations',
  },
};

export interface SeedHospitalAnchor {
  id: string;
  name: string;
  area: string;
  address: string;
  type: 'Government' | 'Private' | 'Trust/Charitable';
  acceptedSchemes: string[];
  isOpenNow: boolean;
}

export const SEED_HOSPITAL_ANCHORS: SeedHospitalAnchor[] = [
  {
    id: 'osm_node_9296005824',
    name: 'Ruby Hall Clinic',
    area: 'Camp',
    address: '40, Sassoon Road, Sangamvadi, Pune 411001',
    type: 'Trust/Charitable',
    acceptedSchemes: ['Ayushman Bharat PM-JAY', 'MJPJAY', 'Private insurance cashless'],
    isOpenNow: true,
  },
  {
    id: 'osm_way_331500153',
    name: 'Jehangir Hospital',
    area: 'Camp',
    address: '32, Sassoon Road, Pune 411001',
    type: 'Trust/Charitable',
    acceptedSchemes: ['MJPJAY', 'Private insurance cashless', 'CGHS'],
    isOpenNow: true,
  },
  {
    id: 'osm_way_207872391',
    name: 'Deenanath Mangeshkar Hospital',
    area: 'Erandwane / Deccan',
    address: 'Near Mhatre Bridge, Erandwane, Pune 411004',
    type: 'Trust/Charitable',
    acceptedSchemes: ['Ayushman Bharat PM-JAY', 'MJPJAY', 'Private insurance cashless'],
    isOpenNow: true,
  },
  {
    id: 'osm_node_1109153493',
    name: 'Sahyadri Hospital Kothrud',
    area: 'Kothrud',
    address: 'Plot No. 9B, Paud Road, Kothrud, Pune 411038',
    type: 'Private',
    acceptedSchemes: ['Private insurance cashless', 'CGHS'],
    isOpenNow: true,
  },
  {
    id: 'osm_node_7651453413',
    name: 'KEM Hospital Pune',
    area: 'Camp',
    address: '489, Sardar Mudaliar Road, Rasta Peth, Pune 411011',
    type: 'Trust/Charitable',
    acceptedSchemes: ['Ayushman Bharat PM-JAY', 'MJPJAY', 'Private insurance cashless'],
    isOpenNow: true,
  },
  {
    id: 'osm_node_7068194960',
    name: 'B.J. Medical College & Sassoon Hospital',
    area: 'Camp',
    address: 'Near Pune Railway Station, Camp, Pune 411001',
    type: 'Government',
    acceptedSchemes: ['Ayushman Bharat PM-JAY', 'MJPJAY', 'CGHS', 'ESIS'],
    isOpenNow: true,
  },
  {
    id: 'osm_way_218859884',
    name: 'Noble Hospital Hadapsar',
    area: 'Hadapsar',
    address: '153, Magarpatta City Road, Hadapsar, Pune 411013',
    type: 'Private',
    acceptedSchemes: ['Private insurance cashless', 'MJPJAY'],
    isOpenNow: true,
  },
  {
    id: 'osm_way_1123804654',
    name: 'Aditya Birla Memorial Hospital',
    area: 'Pimpri-Chinchwad',
    address: 'Aditya Birla Hospital Marg, Chinchwad, Pune 411033',
    type: 'Private',
    acceptedSchemes: ['Private insurance cashless', 'CGHS'],
    isOpenNow: true,
  },
];

const EXTRA_DOCTOR_SPECS: Array<{
  name: string;
  gender: 'Male' | 'Female';
  specialty: string;
  qualifications: string;
  fee: number;
  exp: number;
  rating: number;
  languages: string[];
  teleconsult: boolean;
}> = [
  { name: 'Dr. Rohan Kulkarni', gender: 'Male', specialty: 'Cardiology', qualifications: 'MD (Med), DM (Cardiology)', fee: 850, exp: 14, rating: 4.8, languages: ['English', 'Marathi', 'Hindi'], teleconsult: true },
  { name: 'Dr. Siddharth Joshi', gender: 'Male', specialty: 'Cardiology', qualifications: 'DNB (Cardiology), FSCAI', fee: 900, exp: 16, rating: 4.9, languages: ['English', 'Hindi', 'Marathi'], teleconsult: true },
  { name: 'Dr. Kavita Bhide', gender: 'Female', specialty: 'General Medicine', qualifications: 'MD (General Medicine)', fee: 500, exp: 11, rating: 4.7, languages: ['Marathi', 'Hindi', 'English'], teleconsult: true },
  { name: 'Dr. Vikram Gokhale', gender: 'Male', specialty: 'Orthopedics', qualifications: 'MS (Orthopedics)', fee: 750, exp: 15, rating: 4.8, languages: ['Marathi', 'English'], teleconsult: false },
  { name: 'Dr. Ananya Phadke', gender: 'Female', specialty: 'Pediatrics', qualifications: 'MD (Pediatrics), DCH', fee: 600, exp: 9, rating: 4.9, languages: ['Marathi', 'Hindi', 'English'], teleconsult: true },
  { name: 'Dr. Nandini Chavan', gender: 'Female', specialty: 'Gynecology and Maternity', qualifications: 'MD (OBGYN), DGO', fee: 700, exp: 13, rating: 4.8, languages: ['Marathi', 'Hindi', 'English'], teleconsult: true },
  { name: 'Dr. Abhijit Deshmukh', gender: 'Male', specialty: 'Neurology', qualifications: 'MD, DM (Neurology)', fee: 950, exp: 17, rating: 4.9, languages: ['English', 'Marathi'], teleconsult: true },
  { name: 'Dr. Prashant Sathe', gender: 'Male', specialty: 'Emergency and Trauma', qualifications: 'MD (Emergency Medicine)', fee: 600, exp: 12, rating: 4.6, languages: ['Marathi', 'Hindi', 'English'], teleconsult: false },
  { name: 'Dr. Shruti Limaye', gender: 'Female', specialty: 'Pulmonology', qualifications: 'MD (Respiratory Medicine)', fee: 650, exp: 10, rating: 4.7, languages: ['Marathi', 'English'], teleconsult: true },
  { name: 'Dr. Nikhil Pawar', gender: 'Male', specialty: 'Gastroenterology', qualifications: 'MD, DM (Gastroenterology)', fee: 800, exp: 11, rating: 4.7, languages: ['Hindi', 'Marathi', 'English'], teleconsult: true },
  { name: 'Dr. Pallavi Apte', gender: 'Female', specialty: 'ENT', qualifications: 'MS (ENT), DLO', fee: 550, exp: 8, rating: 4.6, languages: ['Marathi', 'Hindi', 'English'], teleconsult: true },
  { name: 'Dr. Omkar Kale', gender: 'Male', specialty: 'Ophthalmology', qualifications: 'MS (Ophthalmology)', fee: 500, exp: 10, rating: 4.8, languages: ['Marathi', 'English'], teleconsult: false },
  { name: 'Dr. Manasi Shinde', gender: 'Female', specialty: 'Dermatology', qualifications: 'MD (Dermatology)', fee: 600, exp: 7, rating: 4.7, languages: ['English', 'Marathi', 'Hindi'], teleconsult: true },
  { name: 'Dr. Kedar Patwardhan', gender: 'Male', specialty: 'Psychiatry', qualifications: 'MD (Psychiatry), DPM', fee: 750, exp: 13, rating: 4.8, languages: ['Marathi', 'Hindi', 'English'], teleconsult: true },
];

export function createSeedDoctors(): OpsDoctor[] {
  const doctors: OpsDoctor[] = [];

  // Primary featured doctor for Phase 2 surprise scenario (Ruby Hall Clinic, Cardiology)
  const ruby = SEED_HOSPITAL_ANCHORS[0];
  doctors.push({
    id: 'doc_meera_deshpande',
    hospitalId: ruby.id,
    hospitalName: ruby.name,
    hospitalArea: ruby.area,
    hospitalType: ruby.type,
    acceptedSchemes: ruby.acceptedSchemes,
    isOpenNow: true,
    name: 'Dr. Meera Deshpande',
    gender: 'Female',
    initials: 'MD',
    avatarTone: 'navy',
    specialty: 'Cardiology',
    subSpecialty: 'Preventive & Interventional Cardiology',
    qualifications: 'MD (Med), DM (Cardiology), FACC',
    college: 'B.J. Government Medical College, Pune',
    yearsOfExperience: 16,
    languages: ['Marathi', 'Hindi', 'English'],
    consultationFee: 800,
    rating: 4.9,
    patientsTreated: 9420,
    about: 'Senior Consultant Cardiologist at Ruby Hall Clinic (sample schedule profile). Specializes in heart failure follow-up and preventive cardiac evaluation.',
    demoRegNo: 'MMC-DEMO-41022',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    slotDurationMinutes: 15,
    teleconsultEligible: true,
    availableToday: true,
    availableTomorrow: true,
    availabilityStatus: 'Available',
    unavailableRanges: [],
    isDemo: true,
  });

  // 43 more doctors across the 8 hospitals (total 44 doctors)
  let seq = 1;
  for (let hIdx = 0; hIdx < SEED_HOSPITAL_ANCHORS.length; hIdx++) {
    const h = SEED_HOSPITAL_ANCHORS[hIdx];
    const perHospital = hIdx === 0 ? 6 : hIdx < 5 ? 6 : 4; // 6 + 24 + 12 = 42 -> let's use 5/6 -> 43
    for (let j = 0; j < perHospital; j++) {
      const tpl = EXTRA_DOCTOR_SPECS[(seq - 1) % EXTRA_DOCTOR_SPECS.length];
      // Vary names slightly on later cycles so every doctor feels distinct
      const suffixNames = ['', ' R.', ' V.', ' S.'];
      const cycle = Math.floor((seq - 1) / EXTRA_DOCTOR_SPECS.length);
      const displayName = suffixNames[cycle]
        ? `${tpl.name}${suffixNames[cycle]}`
        : tpl.name;
      const parts = tpl.name.replace(/^Dr\.\s*/, '').split(' ');
      const initials = `${parts[0]?.[0] || 'D'}${parts[1]?.[0] || 'R'}`;
      const adjustedFee =
        h.type === 'Government'
          ? 20
          : h.type === 'Trust/Charitable'
          ? Math.max(300, tpl.fee - 100)
          : tpl.fee + (j % 3) * 100;

      doctors.push({
        id: `doc_seed_${hIdx}_${j + 1}`,
        hospitalId: h.id,
        hospitalName: h.name,
        hospitalArea: h.area,
        hospitalType: h.type,
        acceptedSchemes: h.acceptedSchemes,
        isOpenNow: h.isOpenNow,
        name: displayName,
        gender: tpl.gender,
        initials,
        avatarTone: seq % 3 === 0 ? 'navy' : seq % 3 === 1 ? 'info' : 'care',
        specialty: tpl.specialty,
        subSpecialty: `${tpl.specialty} & Outpatient Care`,
        qualifications: tpl.qualifications,
        college:
          seq % 2 === 0
            ? 'Armed Forces Medical College (AFMC), Pune'
            : 'B.J. Government Medical College, Pune',
        yearsOfExperience: tpl.exp + (j % 4),
        languages: tpl.languages,
        consultationFee: adjustedFee,
        rating: Number(Math.min(5.0, tpl.rating - (j % 3) * 0.1).toFixed(1)),
        patientsTreated: 1800 + seq * 210,
        about: `Sample consultant profile at ${h.name} (${h.area}). Experienced in ${tpl.specialty.toLowerCase()} consultations.`,
        demoRegNo: `MMC-DEMO-${52000 + seq * 37}`,
        availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        slotDurationMinutes: 15,
        teleconsultEligible: tpl.teleconsult,
        availableToday: seq % 5 !== 0,
        availableTomorrow: true,
        availabilityStatus: seq % 11 === 0 ? 'Busy' : 'Available',
        unavailableRanges: [],
        isDemo: true,
      });
      seq += 1;
    }
  }

  // Ensure exact count >= 44 with dedicated Cardiology backup at Ruby Hall & nearby Jehangir/Deenanath
  if (doctors.length < 44) {
    doctors.push({
      id: 'doc_backup_ruby_cardio',
      hospitalId: ruby.id,
      hospitalName: ruby.name,
      hospitalArea: ruby.area,
      hospitalType: ruby.type,
      acceptedSchemes: ruby.acceptedSchemes,
      isOpenNow: true,
      name: 'Dr. Amol Gokhale',
      gender: 'Male',
      initials: 'AG',
      avatarTone: 'care',
      specialty: 'Cardiology',
      subSpecialty: 'Clinical & Non-Invasive Cardiology',
      qualifications: 'MD, DM (Cardiology)',
      college: 'Seth GS Medical College & KEM, Mumbai',
      yearsOfExperience: 12,
      languages: ['Marathi', 'English', 'Hindi'],
      consultationFee: 750,
      rating: 4.8,
      patientsTreated: 5400,
      about: 'Sample Cardiology consultant at Ruby Hall Clinic available for quick cardiac follow-ups.',
      demoRegNo: 'MMC-DEMO-61802',
      availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      slotDurationMinutes: 15,
      teleconsultEligible: true,
      availableToday: true,
      availableTomorrow: true,
      availabilityStatus: 'Available',
      unavailableRanges: [],
      isDemo: true,
    });
  }

  return doctors;
}

const SAMPLE_PATIENT_ROSTER = [
  { id: 'patient_aarav', name: 'Aarav Kulkarni', age: 34, phone: '9822044110', urgency: 'Urgent' as const, reason: 'Post-angioplasty ECG & chest tightness review' },
  { id: 'pat_sunita', name: 'Sunita Deshpande', age: 67, phone: '9823112201', urgency: 'Critical Follow-up' as const, reason: 'Uncontrolled hypertension & pacemaker check' },
  { id: 'pat_rajesh', name: 'Rajeshwar More', age: 58, phone: '9850123409', urgency: 'Critical Follow-up' as const, reason: 'Cardiac stress test follow-up' },
  { id: 'pat_priya', name: 'Priya Jadhav', age: 41, phone: '9765089123', urgency: 'Urgent' as const, reason: 'Palpitations & thyroid panel review' },
  { id: 'pat_mahesh', name: 'Mahesh Patankar', age: 52, phone: '9890234561', urgency: 'Routine' as const, reason: 'Quarterly cholesterol & BP evaluation' },
  { id: 'pat_neha', name: 'Neha Chinchwadkar', age: 36, phone: '9922876540', urgency: 'Routine' as const, reason: 'Annual preventive cardiac check' },
  { id: 'pat_vilas', name: 'Vilas Gokhale', age: 71, phone: '9822901188', urgency: 'Critical Follow-up' as const, reason: 'Elderly heart valve echo follow-up' },
  { id: 'pat_kavya', name: 'Kavya Nair', age: 29, phone: '9881077234', urgency: 'Routine' as const, reason: 'Echo clearance before marathon' },
  { id: 'pat_rohit', name: 'Rohit Bhosale', age: 44, phone: '9764321098', urgency: 'Urgent' as const, reason: 'Persistent knee swelling after fall' },
  { id: 'pat_meena', name: 'Meena Suryavanshi', age: 63, phone: '9823450912', urgency: 'Routine' as const, reason: 'Diabetes & blood pressure medicine refill' },
];

const SLOT_LOOKUP = [
  { idx: 0, time: '09:00 AM', period: 'Morning' as const },
  { idx: 1, time: '09:30 AM', period: 'Morning' as const },
  { idx: 2, time: '10:00 AM', period: 'Morning' as const },
  { idx: 3, time: '10:30 AM', period: 'Morning' as const },
  { idx: 4, time: '11:15 AM', period: 'Morning' as const },
  { idx: 6, time: '02:00 PM', period: 'Afternoon' as const },
  { idx: 7, time: '02:30 PM', period: 'Afternoon' as const },
  { idx: 8, time: '03:15 PM', period: 'Afternoon' as const },
  { idx: 10, time: '05:30 PM', period: 'Evening' as const },
  { idx: 11, time: '06:00 PM', period: 'Evening' as const },
];

export function createSeedAppointments(doctors: OpsDoctor[]): OpsAppointment[] {
  const appointments: OpsAppointment[] = [];
  const today = isoDateOffset(0);
  const tomorrow = isoDateOffset(1);
  const dayAfter = isoDateOffset(2);
  const yesterday = isoDateOffset(-1);

  const meera = doctors.find((d) => d.id === 'doc_meera_deshpande') ?? doctors[0];

  // 8 confirmed appointments for Dr. Meera Deshpande TOMORROW (matching Phase 2 Demo script: "Affected: 8")
  for (let i = 0; i < 8; i++) {
    const p = SAMPLE_PATIENT_ROSTER[i];
    const slot = SLOT_LOOKUP[i];
    const hospAnchor = SEED_HOSPITAL_ANCHORS.find((h) => h.id === meera.hospitalId) ?? SEED_HOSPITAL_ANCHORS[0];
    const apptId = `appt_meera_tmrw_${i + 1}`;
    appointments.push({
      id: apptId,
      patientId: p.id,
      hospitalId: meera.hospitalId,
      hospitalName: meera.hospitalName,
      hospitalAddress: hospAnchor.address,
      hospitalArea: meera.hospitalArea,
      doctorId: meera.id,
      doctorName: meera.name,
      doctorSpecialty: meera.specialty,
      date: tomorrow,
      slotId: `${meera.id}_${tomorrow}_${slot.idx}`,
      slotTime: slot.time,
      period: slot.period,
      patientName: p.name,
      patientAge: p.age,
      patientPhone: p.phone,
      reason: p.reason,
      urgencyTag: p.urgency,
      bookingForOther: p.age >= 65,
      teleconsult: i === 5,
      sharedRecordIds: [],
      seatLabel: `C-${10 + i}`,
      bookingKind: 'opd',
      tokenNumber: 101 + i,
      nowServingToken: 98,
      estimatedWaitMinutes: 12,
      fee: meera.consultationFee,
      status: 'Confirmed',
      originalVisitKey: `visit_${apptId}`,
      createdAt: isoHoursAgo(18 - i),
      updatedAt: isoHoursAgo(18 - i),
      timeline: [
        { status: 'Pending', at: isoHoursAgo(18 - i), note: 'Online request submitted' },
        { status: 'Confirmed', at: isoHoursAgo(17 - i), note: 'Hospital desk confirmed slot & seat' },
      ],
    });
  }

  // Add another upcoming appointment for Aarav Kulkarni today (orthopedics/checkup) + completed visit yesterday
  const orthoDoc = doctors.find((d) => d.specialty === 'Orthopedics') ?? doctors[4];
  const orthoAnchor = SEED_HOSPITAL_ANCHORS.find((h) => h.id === orthoDoc.hospitalId) ?? SEED_HOSPITAL_ANCHORS[1];
  appointments.push({
    id: 'appt_aarav_routine_2',
    patientId: 'patient_aarav',
    hospitalId: orthoDoc.hospitalId,
    hospitalName: orthoDoc.hospitalName,
    hospitalAddress: orthoAnchor.address,
    hospitalArea: orthoDoc.hospitalArea,
    doctorId: orthoDoc.id,
    doctorName: orthoDoc.name,
    doctorSpecialty: orthoDoc.specialty,
    date: dayAfter,
    slotId: `${orthoDoc.id}_${dayAfter}_8`,
    slotTime: '03:15 PM',
    period: 'Afternoon',
    patientName: 'Aarav Kulkarni',
    patientAge: 34,
    patientPhone: '9822044110',
    reason: 'Shoulder physiotherapy review',
    urgencyTag: 'Routine',
    bookingForOther: false,
    teleconsult: false,
    sharedRecordIds: [],
    seatLabel: 'B-04',
    bookingKind: 'opd',
    tokenNumber: 24,
    nowServingToken: 20,
    estimatedWaitMinutes: 15,
    fee: orthoDoc.consultationFee,
    status: 'Confirmed',
    originalVisitKey: 'visit_aarav_ortho',
    createdAt: isoHoursAgo(26),
    updatedAt: isoHoursAgo(26),
    timeline: [
      { status: 'Confirmed', at: isoHoursAgo(26), note: 'Confirmed at booking' },
    ],
  });

  // Add 51 more realistic appointments across the other doctors (total = 60 appointments)
  const otherDoctors = doctors.filter((d) => d.id !== meera.id);
  for (let idx = 0; idx < 51; idx++) {
    const doc = otherDoctors[idx % otherDoctors.length];
    const p = SAMPLE_PATIENT_ROSTER[(idx + 1) % SAMPLE_PATIENT_ROSTER.length];
    const hospAnchor = SEED_HOSPITAL_ANCHORS.find((h) => h.id === doc.hospitalId) ?? SEED_HOSPITAL_ANCHORS[0];
    const dayChoice = idx % 6 === 0 ? yesterday : idx % 3 === 0 ? today : idx % 2 === 0 ? tomorrow : dayAfter;
    const slot = SLOT_LOOKUP[(idx + 2) % SLOT_LOOKUP.length];
    const status: OpsAppointment['status'] =
      dayChoice === yesterday
        ? idx % 12 === 0
          ? 'Cancelled'
          : 'Completed'
        : idx % 17 === 0
        ? 'Pending'
        : 'Confirmed';

    const apptId = `appt_seed_${idx + 10}`;
    appointments.push({
      id: apptId,
      patientId: p.id,
      hospitalId: doc.hospitalId,
      hospitalName: doc.hospitalName,
      hospitalAddress: hospAnchor.address,
      hospitalArea: doc.hospitalArea,
      doctorId: doc.id,
      doctorName: doc.name,
      doctorSpecialty: doc.specialty,
      date: dayChoice,
      slotId: `${doc.id}_${dayChoice}_${slot.idx}`,
      slotTime: slot.time,
      period: slot.period,
      patientName: p.name,
      patientAge: p.age,
      patientPhone: p.phone,
      reason: p.reason,
      urgencyTag: idx % 5 === 0 ? 'Urgent' : 'Routine',
      bookingForOther: p.age >= 60,
      teleconsult: doc.teleconsultEligible && idx % 4 === 0,
      sharedRecordIds: [],
      seatLabel: idx % 9 === 0 ? `W-${1 + (idx % 6)}` : `S-${10 + (idx % 20)}`,
      bookingKind: idx % 9 === 0 ? 'bed' : 'opd',
      bedType: idx % 9 === 0 ? 'General Ward Bed' : undefined,
      floorName: idx % 9 === 0 ? '1st Floor (Wards & Maternity)' : 'Ground Floor (OPD Waiting Hall)',
      tokenNumber: 12 + (idx % 35),
      nowServingToken: 9 + (idx % 30),
      estimatedWaitMinutes: 10 + (idx % 18),
      fee: doc.consultationFee,
      status,
      originalVisitKey: `visit_${apptId}`,
      createdAt: isoHoursAgo(30 + idx),
      updatedAt: isoHoursAgo(12 + (idx % 10)),
      timeline: [
        { status: 'Pending', at: isoHoursAgo(30 + idx), note: 'Requested online' },
        { status, at: isoHoursAgo(12 + (idx % 10)), note: status === 'Completed' ? 'Consultation completed' : 'Desk scheduled' },
      ],
    });
  }

  return appointments;
}

export function createSeedBloodBanks(): SampleBloodBank[] {
  const mkStock = (mult: number) => ({
    'A+': { whole: Math.round(9 * mult), platelets: Math.round(4 * mult), plasma: 8, rbc: 7 },
    'A-': { whole: Math.round(2 * mult), platelets: 1, plasma: 3, rbc: 2 },
    'B+': { whole: Math.round(11 * mult), platelets: Math.round(5 * mult), plasma: 9, rbc: 8 },
    'B-': { whole: Math.round(3 * mult), platelets: 2, plasma: 2, rbc: 2 },
    'AB+': { whole: Math.round(4 * mult), platelets: 3, plasma: 5, rbc: 4 },
    'AB-': { whole: mult > 1 ? 2 : 0, platelets: 1, plasma: 2, rbc: 1 },
    'O+': { whole: Math.round(14 * mult), platelets: Math.round(6 * mult), plasma: 10, rbc: 11 },
    'O-': { whole: Math.round(3 * mult), platelets: 2, plasma: 4, rbc: 3 },
  });

  return [
    { id: 'bb_ruby', name: 'Ruby Hall Blood Bank (Sample)', area: 'Camp', hospitalId: 'osm_node_9296005824', address: '40, Sassoon Road, Camp, Pune', phone: '020-6645-5100', responseMinutes: 15, stock: mkStock(1.4) },
    { id: 'bb_sassoon', name: 'Sassoon Hospital Blood Centre (Sample)', area: 'Camp', hospitalId: 'osm_node_7068194960', address: 'Station Road, Camp, Pune', phone: '020-2612-8000', responseMinutes: 20, stock: mkStock(1.6) },
    { id: 'bb_jehangir', name: 'Jehangir Hospital Blood Bank (Sample)', area: 'Camp', hospitalId: 'osm_way_331500153', address: '32, Sassoon Road, Pune', phone: '020-6681-9999', responseMinutes: 18, stock: mkStock(1.1) },
    { id: 'bb_dmh', name: 'Deenanath Mangeshkar Blood Bank (Sample)', area: 'Erandwane / Deccan', hospitalId: 'osm_way_207872391', address: 'Erandwane, Near Mhatre Bridge, Pune', phone: '020-4015-1000', responseMinutes: 16, stock: mkStock(1.3) },
    { id: 'bb_kem', name: 'KEM Hospital Blood Bank (Sample)', area: 'Camp', hospitalId: 'osm_node_7651453413', address: 'Rasta Peth, Pune', phone: '020-2612-5600', responseMinutes: 22, stock: mkStock(1.0) },
    { id: 'bb_sahyadri', name: 'Sahyadri Kothrud Blood Bank (Sample)', area: 'Kothrud', hospitalId: 'osm_node_1109153493', address: 'Paud Road, Kothrud, Pune', phone: '020-6721-3000', responseMinutes: 19, stock: mkStock(0.9) },
    { id: 'bb_noble', name: 'Noble Hadapsar Blood Bank (Sample)', area: 'Hadapsar', hospitalId: 'osm_way_218859884', address: 'Magarpatta Road, Hadapsar, Pune', phone: '020-6628-5000', responseMinutes: 17, stock: mkStock(1.0) },
    { id: 'bb_abmh', name: 'Aditya Birla PCMC Blood Bank (Sample)', area: 'Pimpri-Chinchwad', hospitalId: 'osm_way_1123804654', address: 'Chinchwad, Pune 411033', phone: '020-3071-7500', responseMinutes: 21, stock: mkStock(1.2) },
  ];
}

export function createSeedOpsDonors(): OpsDonor[] {
  return [
    { id: 'donor_1', firstName: 'Pranav K.', bloodGroup: 'O+', area: 'Kothrud', available: true, lastDonationDate: isoDaysAgo(140), phoneMasked: '+91 98*** **102', donationsCount: 6, registeredAt: isoDaysAgo(140), isDemo: true },
    { id: 'donor_2', firstName: 'Snehal M.', bloodGroup: 'B+', area: 'Hadapsar', available: true, lastDonationDate: isoDaysAgo(125), phoneMasked: '+91 97*** **318', donationsCount: 4, registeredAt: isoDaysAgo(125), isDemo: true },
    { id: 'donor_3', firstName: 'Rohan D.', bloodGroup: 'A+', area: 'Baner', available: true, lastDonationDate: isoDaysAgo(180), phoneMasked: '+91 98*** **449', donationsCount: 5, registeredAt: isoDaysAgo(180), isDemo: true },
    { id: 'donor_4', firstName: 'Megha S.', bloodGroup: 'O-', area: 'Shivajinagar', available: true, lastDonationDate: isoDaysAgo(112), phoneMasked: '+91 99*** **882', donationsCount: 8, registeredAt: isoDaysAgo(112), isDemo: true },
    { id: 'donor_5', firstName: 'Vikram P.', bloodGroup: 'AB+', area: 'Pimpri-Chinchwad', available: true, lastDonationDate: isoDaysAgo(95), phoneMasked: '+91 98*** **551', donationsCount: 3, registeredAt: isoDaysAgo(95), isDemo: true },
    { id: 'donor_6', firstName: 'Aditi J.', bloodGroup: 'B-', area: 'Viman Nagar', available: true, lastDonationDate: isoDaysAgo(160), phoneMasked: '+91 97*** **770', donationsCount: 7, registeredAt: isoDaysAgo(160), isDemo: true },
    { id: 'donor_7', firstName: 'Sagar T.', bloodGroup: 'A-', area: 'Kondhwa', available: true, lastDonationDate: isoDaysAgo(132), phoneMasked: '+91 98*** **663', donationsCount: 4, registeredAt: isoDaysAgo(132), isDemo: true },
    { id: 'donor_8', firstName: 'tanvi G.', bloodGroup: 'AB-', area: 'Camp', available: true, lastDonationDate: isoDaysAgo(210), phoneMasked: '+91 98*** **914', donationsCount: 9, registeredAt: isoDaysAgo(210), isDemo: true },
    { id: 'donor_9', firstName: 'Harshad N.', bloodGroup: 'O-', area: 'Kharadi', available: true, lastDonationDate: isoDaysAgo(105), phoneMasked: '+91 97*** **229', donationsCount: 5, registeredAt: isoDaysAgo(105), isDemo: true },
    { id: 'donor_10', firstName: 'Pooja R.', bloodGroup: 'A+', area: 'Swargate', available: true, lastDonationDate: isoDaysAgo(148), phoneMasked: '+91 98*** **301', donationsCount: 2, registeredAt: isoDaysAgo(148), isDemo: true },
    { id: 'donor_11', firstName: 'Kiran B.', bloodGroup: 'O+', area: 'Wanowrie', available: true, lastDonationDate: isoDaysAgo(42), phoneMasked: '+91 98*** **487', donationsCount: 3, registeredAt: isoDaysAgo(42), isDemo: true }, // < 90 days cooldown
    { id: 'donor_12', firstName: 'Nitin V.', bloodGroup: 'B+', area: 'Wakad', available: false, lastDonationDate: isoDaysAgo(115), phoneMasked: '+91 99*** **645', donationsCount: 4, registeredAt: isoDaysAgo(115), isDemo: true }, // unavailable
  ].map((d) => ({
    ...d,
    firstName: d.firstName.charAt(0).toUpperCase() + d.firstName.slice(1),
  })) as OpsDonor[];
}

export function createSeedServiceProviders(): ServiceProvider[] {
  return [
    { id: 'sp_1', name: 'Pune 108 Rapid Ambulance Unit (Sample)', serviceTypes: ['Ambulance', 'Patient transport'], area: 'Camp', available: true, responseMinutes: 9, phoneMasked: '108 / +91 20 2612 ****', rating: 4.8, fleetOrStaffCount: 14 },
    { id: 'sp_2', name: 'Sahyadri Cardiac Ambulance Desk (Sample)', serviceTypes: ['Ambulance', 'Oxygen cylinder/concentrator'], area: 'Kothrud', available: true, responseMinutes: 12, phoneMasked: '+91 20 6721 ****', rating: 4.9, fleetOrStaffCount: 8 },
    { id: 'sp_3', name: 'Hadapsar Prana Oxygen Bank (Sample)', serviceTypes: ['Oxygen cylinder/concentrator', 'Wheelchair/medical equipment'], area: 'Hadapsar', available: true, responseMinutes: 25, phoneMasked: '+91 98*** **811', rating: 4.7, fleetOrStaffCount: 22 },
    { id: 'sp_4', name: 'SevaMed 24x7 Pharmacy Courier (Sample)', serviceTypes: ['Medicine delivery'], area: 'Shivajinagar', available: true, responseMinutes: 28, phoneMasked: '+91 98*** **422', rating: 4.8, fleetOrStaffCount: 18 },
    { id: 'sp_5', name: 'CareEase Mobility & Bed Rentals (Sample)', serviceTypes: ['Wheelchair/medical equipment', 'Oxygen cylinder/concentrator'], area: 'Erandwane / Deccan', available: true, responseMinutes: 35, phoneMasked: '+91 97*** **330', rating: 4.6, fleetOrStaffCount: 16 },
    { id: 'sp_6', name: 'Arogya Home Nursing Pune (Sample)', serviceTypes: ['Home nursing/attendant', 'Doctor home visit'], area: 'Baner', available: true, responseMinutes: 40, phoneMasked: '+91 98*** **719', rating: 4.9, fleetOrStaffCount: 30 },
    { id: 'sp_7', name: 'Kondhwa MedAid Transport NGO (Sample)', serviceTypes: ['Patient transport', 'Wheelchair/medical equipment'], area: 'Kondhwa', available: true, responseMinutes: 22, phoneMasked: '+91 99*** **105', rating: 4.7, fleetOrStaffCount: 9 },
    { id: 'sp_8', name: 'Deccan House-Call Physicians (Sample)', serviceTypes: ['Doctor home visit', 'Home nursing/attendant'], area: 'Erandwane / Deccan', available: true, responseMinutes: 45, phoneMasked: '+91 98*** **668', rating: 4.8, fleetOrStaffCount: 11 },
    { id: 'sp_9', name: 'MJPJAY & PM-JAY Desk Sahayak NGO (Sample)', serviceTypes: ['Medical paperwork help'], area: 'Camp', available: true, responseMinutes: 20, phoneMasked: '+91 98*** **590', rating: 4.9, fleetOrStaffCount: 15 },
    { id: 'sp_10', name: 'PCMC Rapid MedEquip & O2 Hub (Sample)', serviceTypes: ['Oxygen cylinder/concentrator', 'Ambulance', 'Medicine delivery'], area: 'Pimpri-Chinchwad', available: true, responseMinutes: 24, phoneMasked: '+91 97*** **904', rating: 4.7, fleetOrStaffCount: 12 },
  ];
}

export function createSeedVolunteers(): Volunteer[] {
  return [
    { id: 'vol_sneha_patil', name: 'Sneha Patil', area: 'Hadapsar', skills: ['Escort to hospital', 'Paperwork/form help', 'Language interpreter', 'Blood-donor transport'], languages: ['Marathi', 'Hindi', 'English'], availability: 'Available', hasVehicle: true, tasksCompleted: 18, badgeLevel: 'Gold' },
    { id: 'vol_2', name: 'Omkar Kulkarni', area: 'Kondhwa', skills: ['Blood-donor transport', 'Medicine/grocery pickup', 'Escort to hospital'], languages: ['Marathi', 'Hindi', 'English'], availability: 'Available', hasVehicle: true, tasksCompleted: 14, badgeLevel: 'Gold' },
    { id: 'vol_3', name: 'Priyanka Joshi', area: 'Kothrud', skills: ['Elderly check-in call/visit', 'Meal delivery', 'Paperwork/form help'], languages: ['Marathi', 'English'], availability: 'Available', hasVehicle: false, tasksCompleted: 9, badgeLevel: 'Silver' },
    { id: 'vol_4', name: 'Rohan Deshmukh', area: 'Camp', skills: ['Paperwork/form help', 'Language interpreter', 'Escort to hospital'], languages: ['Marathi', 'Hindi', 'English'], availability: 'Available', hasVehicle: true, tasksCompleted: 26, badgeLevel: 'Platinum' },
    { id: 'vol_5', name: 'Aditi Gokhale', area: 'Shivajinagar', skills: ['Child/pet care during hospital stay', 'Meal delivery', 'Elderly check-in call/visit'], languages: ['Marathi', 'English'], availability: 'Busy', hasVehicle: false, tasksCompleted: 11, badgeLevel: 'Silver' },
    { id: 'vol_6', name: 'Siddharth Pawar', area: 'Baner', skills: ['Blood-donor transport', 'Medicine/grocery pickup'], languages: ['Hindi', 'English', 'Marathi'], availability: 'Available', hasVehicle: true, tasksCompleted: 7, badgeLevel: 'Silver' },
    { id: 'vol_7', name: 'Kavita Bhosale', area: 'Viman Nagar', skills: ['Elderly check-in call/visit', 'Escort to hospital'], languages: ['Marathi', 'Hindi', 'English'], availability: 'Available', hasVehicle: true, tasksCompleted: 15, badgeLevel: 'Gold' },
    { id: 'vol_8', name: 'Amol Shinde', area: 'Pimpri-Chinchwad', skills: ['Escort to hospital', 'Blood-donor transport', 'Medicine/grocery pickup'], languages: ['Marathi', 'Hindi'], availability: 'Available', hasVehicle: true, tasksCompleted: 19, badgeLevel: 'Gold' },
    { id: 'vol_9', name: 'Manasi Limaye', area: 'Erandwane / Deccan', skills: ['Language interpreter', 'Paperwork/form help'], languages: ['Marathi', 'Hindi', 'English'], availability: 'Available', hasVehicle: false, tasksCompleted: 12, badgeLevel: 'Silver' },
    { id: 'vol_10', name: 'Nikhil Apte', area: 'Katraj', skills: ['Medicine/grocery pickup', 'Meal delivery'], languages: ['Marathi', 'Hindi'], availability: 'Busy', hasVehicle: true, tasksCompleted: 6, badgeLevel: 'Bronze' },
    { id: 'vol_11', name: 'Shruti Kale', area: 'Swargate', skills: ['Escort to hospital', 'Elderly check-in call/visit'], languages: ['Marathi', 'Hindi', 'English'], availability: 'Available', hasVehicle: false, tasksCompleted: 8, badgeLevel: 'Silver' },
    { id: 'vol_12', name: 'Prashant Chavan', area: 'Kharadi', skills: ['Blood-donor transport', 'Medicine/grocery pickup'], languages: ['Marathi', 'Hindi', 'English'], availability: 'Off duty', hasVehicle: true, tasksCompleted: 10, badgeLevel: 'Silver' },
    { id: 'vol_13', name: 'Deepali Sathe', area: 'Wanowrie', skills: ['Child/pet care during hospital stay', 'Meal delivery'], languages: ['Marathi', 'Hindi'], availability: 'Available', hasVehicle: false, tasksCompleted: 5, badgeLevel: 'Bronze' },
    { id: 'vol_14', name: 'Vikram Phadke', area: 'Aundh', skills: ['Escort to hospital', 'Paperwork/form help'], languages: ['English', 'Marathi'], availability: 'Available', hasVehicle: true, tasksCompleted: 13, badgeLevel: 'Gold' },
    { id: 'vol_15', name: 'Gauri More', area: 'Wakad', skills: ['Language interpreter', 'Elderly check-in call/visit'], languages: ['Marathi', 'Hindi', 'English'], availability: 'Off duty', hasVehicle: false, tasksCompleted: 4, badgeLevel: 'Bronze' },
  ];
}

export function createSeedHelpTasks(): HelpTask[] {
  return [
    {
      id: 'task_101',
      requesterId: 'patient_aarav',
      requesterName: 'Aarav Kulkarni',
      category: 'Escort to hospital',
      description: 'Need wheelchair-friendly escort for elderly mother to Ruby Hall Clinic OPD entrance.',
      area: 'Kondhwa',
      dateTime: `${isoDateOffset(1)} 09:00 AM`,
      urgency: 'Urgent',
      contact: '9822044110',
      specialNeeds: ['Wheelchair', 'Elderly', 'Marathi'],
      status: 'Open',
      createdAt: isoHoursAgo(2),
      updatedAt: isoHoursAgo(2),
      timeline: [{ status: 'Open', note: 'Task posted by Aarav Kulkarni', at: isoHoursAgo(2) }],
    },
    {
      id: 'task_102',
      requesterId: 'pat_sunita',
      requesterName: 'Sunita Deshpande',
      category: 'Medicine/grocery pickup',
      description: 'Pick up cardiac prescription refill from KEM Pharmacy and drop at apartment.',
      area: 'Camp',
      dateTime: 'Today 05:30 PM',
      urgency: 'Urgent',
      contact: '9823112201',
      specialNeeds: ['Elderly'],
      status: 'Unassigned',
      createdAt: isoHoursAgo(6),
      updatedAt: isoHoursAgo(1),
      timeline: [
        { status: 'Open', note: 'Posted 6h ago', at: isoHoursAgo(6) },
        { status: 'Unassigned', note: 'Unassigned beyond 4h SLA — surfaced to Command Center', at: isoHoursAgo(1) },
      ],
    },
    {
      id: 'task_103',
      requesterId: 'pat_rajesh',
      requesterName: 'Rajeshwar More',
      category: 'Blood-donor transport',
      description: 'Drive verified O- blood donor from Shivajinagar to Sassoon Blood Bank.',
      area: 'Shivajinagar',
      dateTime: 'Today 03:00 PM',
      urgency: 'Urgent',
      contact: '9850123409',
      specialNeeds: ['Vehicle required'],
      status: 'Open',
      createdAt: isoHoursAgo(1),
      updatedAt: isoHoursAgo(1),
      timeline: [{ status: 'Open', note: 'Blood-donor transport posted', at: isoHoursAgo(1) }],
    },
    {
      id: 'task_104',
      requesterId: 'pat_priya',
      requesterName: 'Priya Jadhav',
      category: 'Paperwork/form help',
      description: 'Assist with MJPJAY cashless admission form verification at Sassoon Hospital desk.',
      area: 'Camp',
      dateTime: `${isoDateOffset(1)} 11:00 AM`,
      urgency: 'Routine',
      contact: '9765089123',
      specialNeeds: ['Marathi'],
      status: 'Open',
      createdAt: isoHoursAgo(3),
      updatedAt: isoHoursAgo(3),
      timeline: [{ status: 'Open', note: 'MJPJAY paperwork help posted', at: isoHoursAgo(3) }],
    },
    {
      id: 'task_105',
      requesterId: 'pat_meena',
      requesterName: 'Meena Suryavanshi',
      category: 'Elderly check-in call/visit',
      description: 'Morning blood-sugar check-in and hydration reminder for senior living alone.',
      area: 'Hadapsar',
      dateTime: `${isoDateOffset(1)} 08:30 AM`,
      urgency: 'Routine',
      contact: '9823450912',
      specialNeeds: ['Elderly', 'Marathi'],
      status: 'Accepted',
      assignedVolunteerId: 'vol_sneha_patil',
      assignedVolunteerName: 'Sneha Patil',
      createdAt: isoHoursAgo(5),
      updatedAt: isoHoursAgo(2),
      timeline: [
        { status: 'Open', note: 'Task posted', at: isoHoursAgo(5) },
        { status: 'Accepted', note: 'Accepted by Sneha Patil', at: isoHoursAgo(2) },
      ],
    },
    {
      id: 'task_106',
      requesterId: 'pat_vilas',
      requesterName: 'Vilas Gokhale',
      category: 'Language interpreter',
      description: 'Marathi-English consultation translation during cardiology follow-up.',
      area: 'Erandwane / Deccan',
      dateTime: 'Today 04:30 PM',
      urgency: 'Routine',
      contact: '9822901188',
      specialNeeds: ['Marathi', 'Elderly'],
      status: 'In progress',
      assignedVolunteerId: 'vol_9',
      assignedVolunteerName: 'Manasi Limaye',
      createdAt: isoHoursAgo(4),
      updatedAt: isoHoursAgo(0.5),
      timeline: [
        { status: 'Open', note: 'Posted', at: isoHoursAgo(4) },
        { status: 'Accepted', note: 'Accepted by Manasi Limaye', at: isoHoursAgo(2) },
        { status: 'In progress', note: 'With family at Deenanath OPD', at: isoHoursAgo(0.5) },
      ],
    },
    {
      id: 'task_107',
      requesterId: 'pat_neha',
      requesterName: 'Neha Chinchwadkar',
      category: 'Meal delivery',
      description: 'Post-surgery low-sodium dinner tiffin drop near Sahyadri Hospital Kothrud.',
      area: 'Kothrud',
      dateTime: 'Today 07:00 PM',
      urgency: 'Routine',
      contact: '9922876540',
      specialNeeds: [],
      status: 'Open',
      createdAt: isoHoursAgo(2.5),
      updatedAt: isoHoursAgo(2.5),
      timeline: [{ status: 'Open', note: 'Meal drop requested', at: isoHoursAgo(2.5) }],
    },
    {
      id: 'task_108',
      requesterId: 'pat_rohit',
      requesterName: 'Rohit Bhosale',
      category: 'Child/pet care during hospital stay',
      description: 'Evening pet dog walk & feeding while spouse attends emergency ward.',
      area: 'Baner',
      dateTime: 'Today 06:30 PM',
      urgency: 'Urgent',
      contact: '9764321098',
      specialNeeds: [],
      status: 'Open',
      createdAt: isoHoursAgo(1.5),
      updatedAt: isoHoursAgo(1.5),
      timeline: [{ status: 'Open', note: 'Urgent care help requested', at: isoHoursAgo(1.5) }],
    },
    {
      id: 'task_109',
      requesterId: 'pat_mahesh',
      requesterName: 'Mahesh Patankar',
      category: 'Escort to hospital',
      description: 'Drop from Viman Nagar to Noble Hospital diagnostic wing.',
      area: 'Viman Nagar',
      dateTime: `${isoDateOffset(1)} 10:30 AM`,
      urgency: 'Routine',
      contact: '9890234561',
      specialNeeds: ['Wheelchair'],
      status: 'Open',
      createdAt: isoHoursAgo(3.2),
      updatedAt: isoHoursAgo(3.2),
      timeline: [{ status: 'Open', note: 'Posted', at: isoHoursAgo(3.2) }],
    },
    {
      id: 'task_110',
      requesterId: 'pat_kavya',
      requesterName: 'Kavya Nair',
      category: 'Medicine/grocery pickup',
      description: 'Pick up nebulizer mask & saline ampoules from Swargate medical store.',
      area: 'Swargate',
      dateTime: 'Today 05:00 PM',
      urgency: 'Routine',
      contact: '9881077234',
      specialNeeds: [],
      status: 'Open',
      createdAt: isoHoursAgo(2.1),
      updatedAt: isoHoursAgo(2.1),
      timeline: [{ status: 'Open', note: 'Posted', at: isoHoursAgo(2.1) }],
    },
  ];
}

export function createSeedBloodRequests(): BloodRequest[] {
  return [
    {
      id: 'br_1',
      patientId: 'pat_sunita',
      patientName: 'Sunita Deshpande',
      bloodGroup: 'AB-',
      component: 'Platelets',
      unitsNeeded: 2,
      urgency: 'Critical',
      neededBy: 'Today 06:00 PM',
      hospitalOrArea: 'Ruby Hall Clinic, Camp',
      area: 'Camp',
      contact: '9823112201',
      notes: 'Urgent ICU platelet transfusion support (sample request).',
      status: 'Matching',
      createdAt: isoHoursAgo(2),
      updatedAt: isoHoursAgo(1),
      timeline: [
        { status: 'Submitted', note: 'Blood request submitted', at: isoHoursAgo(2) },
        { status: 'Matching', note: 'ABO/Rh compatibility matrix found compatible banks & donors', at: isoHoursAgo(1) },
      ],
    },
    {
      id: 'br_2',
      patientId: 'patient_aarav',
      patientName: 'Aarav Kulkarni (Family)',
      bloodGroup: 'O+',
      component: 'RBC',
      unitsNeeded: 1,
      urgency: 'Urgent',
      neededBy: `${isoDateOffset(1)} 11:00 AM`,
      hospitalOrArea: 'Deenanath Mangeshkar Hospital',
      area: 'Erandwane / Deccan',
      contact: '9822044110',
      notes: 'Planned orthopedic procedure standby unit.',
      status: 'Donor/Bank Contacted',
      selectedMatchId: 'bb_dmh',
      selectedMatchName: 'Deenanath Mangeshkar Blood Bank (Sample)',
      selectedMatchType: 'bank',
      createdAt: isoHoursAgo(5),
      updatedAt: isoHoursAgo(2),
      timeline: [
        { status: 'Submitted', note: 'Request logged', at: isoHoursAgo(5) },
        { status: 'Matching', note: 'Matched 6 banks & 4 eligible O+/O- donors', at: isoHoursAgo(4) },
        { status: 'Donor/Bank Contacted', note: 'Hold request sent to Deenanath Mangeshkar Blood Bank', at: isoHoursAgo(2) },
      ],
    },
    {
      id: 'br_3',
      patientId: 'pat_rajesh',
      patientName: 'Rajeshwar More',
      bloodGroup: 'B+',
      component: 'Whole blood',
      unitsNeeded: 2,
      urgency: 'Planned',
      neededBy: `${isoDateOffset(2)} 09:00 AM`,
      hospitalOrArea: 'Noble Hospital Hadapsar',
      area: 'Hadapsar',
      contact: '9850123409',
      notes: 'Cross-match verified.',
      status: 'Dispatch in Progress',
      selectedMatchId: 'bb_noble',
      selectedMatchName: 'Noble Hadapsar Blood Bank (Sample)',
      selectedMatchType: 'bank',
      createdAt: isoHoursAgo(14),
      updatedAt: isoHoursAgo(1),
      timeline: [
        { status: 'Submitted', note: 'Submitted', at: isoHoursAgo(14) },
        { status: 'Accepted', note: 'Confirmed by Noble Blood Bank', at: isoHoursAgo(6) },
        { status: 'Dispatch in Progress', note: '2 B+ units assigned to Ward 2', at: isoHoursAgo(1) },
      ],
    },
  ];
}

export function createSeedAssistanceRequests(): AssistanceRequest[] {
  return [
    {
      id: 'ar_1',
      patientId: 'pat_vilas',
      patientName: 'Vilas Gokhale',
      type: 'Ambulance',
      description: 'Cardiac BLS ambulance pickup for post-discharge transfer to Erandwane.',
      urgency: 'Critical',
      area: 'Camp',
      preferredTime: 'Immediately',
      contact: '9822901188',
      status: 'Submitted',
      escalated: true,
      createdAt: isoHoursAgo(1.5),
      updatedAt: isoHoursAgo(0.5),
      timeline: [{ status: 'Submitted', note: 'Requested immediate ambulance transfer', at: isoHoursAgo(1.5) }],
    },
    {
      id: 'ar_2',
      patientId: 'patient_aarav',
      patientName: 'Aarav Kulkarni',
      type: 'Oxygen cylinder/concentrator',
      description: '5L portable oxygen concentrator rental for 5 days home recovery.',
      urgency: 'Urgent',
      area: 'Kondhwa',
      preferredTime: 'Today 04:00 PM',
      contact: '9822044110',
      status: 'Provider Matched',
      matchedProviderId: 'sp_3',
      matchedProviderName: 'Hadapsar Prana Oxygen Bank (Sample)',
      createdAt: isoHoursAgo(3),
      updatedAt: isoHoursAgo(2),
      timeline: [
        { status: 'Submitted', note: 'Oxygen request submitted', at: isoHoursAgo(3) },
        { status: 'Provider Matched', note: 'Matched with Hadapsar Prana Oxygen Bank (Sample)', at: isoHoursAgo(2) },
      ],
    },
    {
      id: 'ar_3',
      patientId: 'pat_meena',
      patientName: 'Meena Suryavanshi',
      type: 'Wheelchair/medical equipment',
      description: 'Folding wheelchair delivery for 1 week.',
      urgency: 'Routine',
      area: 'Hadapsar',
      preferredTime: `${isoDateOffset(1)} 10:00 AM`,
      contact: '9823450912',
      status: 'In Progress',
      matchedProviderId: 'sp_5',
      matchedProviderName: 'CareEase Mobility & Bed Rentals (Sample)',
      createdAt: isoHoursAgo(8),
      updatedAt: isoHoursAgo(1),
      timeline: [
        { status: 'Submitted', note: 'Submitted', at: isoHoursAgo(8) },
        { status: 'Accepted', note: 'Accepted by CareEase Mobility', at: isoHoursAgo(4) },
        { status: 'In Progress', note: 'Rider dispatched toward Hadapsar', at: isoHoursAgo(1) },
      ],
    },
    {
      id: 'ar_4',
      patientId: 'pat_priya',
      patientName: 'Priya Jadhav',
      type: 'Medical paperwork help',
      description: 'PM-JAY pre-authorization checklist verified.',
      urgency: 'Routine',
      area: 'Camp',
      preferredTime: 'Yesterday',
      contact: '9765089123',
      status: 'Completed',
      matchedProviderId: 'sp_9',
      matchedProviderName: 'MJPJAY & PM-JAY Desk Sahayak NGO (Sample)',
      createdAt: isoHoursAgo(24),
      updatedAt: isoHoursAgo(10),
      timeline: [
        { status: 'Submitted', note: 'Submitted', at: isoHoursAgo(24) },
        { status: 'Completed', note: 'Pre-auth approved', at: isoHoursAgo(10) },
      ],
    },
  ];
}

export function createSeedNotifications(): OpsNotification[] {
  return [
    {
      id: 'notif_seed_1',
      targetRoles: ['patient', 'admin'],
      title: 'Upcoming Cardiology Visit Tomorrow',
      body: `Aarav Kulkarni: Confirmed with Dr. Meera Deshpande at Ruby Hall Clinic (${isoDateOffset(1)} at 09:00 AM).`,
      category: 'reschedule',
      relatedId: 'appt_meera_tmrw_1',
      timestamp: isoHoursAgo(3),
      read: false,
    },
    {
      id: 'notif_seed_2',
      targetRoles: ['admin', 'provider'],
      title: 'Critical AB- Platelets Request Active',
      body: 'Ruby Hall Clinic ICU requested 2 units AB- platelets. Compatibility matching ready.',
      category: 'blood',
      relatedId: 'br_1',
      timestamp: isoHoursAgo(1),
      read: false,
    },
    {
      id: 'notif_seed_3',
      targetRoles: ['volunteer', 'admin'],
      title: 'Overdue Task: Camp Pharmacy Pickup',
      body: 'Task #task_102 (Elderly prescription pickup) has been open > 4h and awaits a volunteer.',
      category: 'volunteer',
      relatedId: 'task_102',
      timestamp: isoHoursAgo(1),
      read: false,
    },
  ];
}

export function createSeedActivity(): ActivityEvent[] {
  return [
    {
      id: 'act_1',
      actor: 'Ruby Hall Clinic Desk',
      role: 'provider',
      summary: '8 Cardiology slots confirmed for Dr. Meera Deshpande tomorrow',
      tone: 'green',
      timestamp: isoHoursAgo(4),
      relatedId: 'doc_meera_deshpande',
    },
    {
      id: 'act_2',
      actor: 'Blood Matching Engine',
      role: 'admin',
      summary: 'Critical AB- platelet request matched with Sassoon & Ruby Hall Blood Banks',
      tone: 'red',
      timestamp: isoHoursAgo(1.5),
      relatedId: 'br_1',
    },
    {
      id: 'act_3',
      actor: 'Sneha Patil',
      role: 'volunteer',
      summary: 'Accepted elderly check-in task #task_105 in Hadapsar',
      tone: 'blue',
      timestamp: isoHoursAgo(1.2),
      relatedId: 'task_105',
    },
    {
      id: 'act_4',
      actor: 'Hadapsar Prana Oxygen Bank',
      role: 'provider',
      summary: 'Matched oxygen concentrator request #ar_2 for Kondhwa',
      tone: 'amber',
      timestamp: isoHoursAgo(0.8),
      relatedId: 'ar_2',
    },
  ];
}

export function createSeedMessages(): SimulatedMessage[] {
  return [
    {
      id: 'sms_seed_1',
      channel: 'WhatsApp',
      recipient: 'Aarav Kulkarni',
      phone: '+91 98220 44110',
      text: `[CareConnect Pune] Reminder: Cardiology visit with Dr. Meera Deshpande at Ruby Hall Clinic tomorrow at 09:00 AM (Token #101).`,
      sentAt: isoHoursAgo(3),
    },
  ];
}
