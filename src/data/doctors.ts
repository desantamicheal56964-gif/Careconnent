import type { Doctor, Hospital, TimeSlot } from '../types';
import { inferHospitalSizeTier } from '../lib/layout/generator';

const FIRST_NAMES_MALE = [
  'Aarav', 'Rohan', 'Siddharth', 'Vikram', 'Prashant', 'Abhijit', 'Nikhil', 'Sandeep', 'Kedar', 'Omkar', 'Amol', 'Milind',
];
const FIRST_NAMES_FEMALE = [
  'Ananya', 'Sneha', 'Priyanka', 'Meera', 'Pallavi', 'Shruti', 'Manasi', 'Kavita', 'Deepali', 'Nandini', 'Aditi', 'Gauri',
];
const LAST_NAMES = [
  'Kulkarni', 'Deshmukh', 'Joshi', 'Patil', 'Gokhale', 'Bhide', 'Phadke', 'Chavan', 'Pawar', 'Kale', 'Limaye', 'Shinde', 'Apte', 'Sathe',
];

const COLLEGES = [
  'B.J. Government Medical College, Pune',
  'Armed Forces Medical College (AFMC), Pune',
  'Seth GS Medical College & KEM Hospital, Mumbai',
  'Grant Medical College, Mumbai',
  'Bharati Vidyapeeth Medical College, Pune',
  'Dr. D.Y. Patil Medical College, Pimpri',
];

const SPECIALTY_DEGREES: Record<string, string[]> = {
  Cardiology: ['MD (Med), DM (Cardiology)', 'DNB (Cardiology), FSCAI'],
  Pediatrics: ['MD (Pediatrics)', 'DCH, DNB (Pediatrics)'],
  Orthopedics: ['MS (Orthopedics)', 'DNB (Ortho), Fellowship Joint Replacement'],
  'Gynecology and Maternity': ['MD (OBGYN)', 'MS (Obstetrics & Gynecology), DGO'],
  Neurology: ['MD (Med), DM (Neurology)', 'DNB (Neurology)'],
  'Emergency and Trauma': ['MD (Emergency Medicine)', 'MEM, MRCEM'],
  'General Medicine': ['MD (General Medicine)', 'DNB (Internal Medicine)'],
  Ophthalmology: ['MS (Ophthalmology)', 'DOMS, FRCS'],
  ENT: ['MS (ENT)', 'DLO, DNB (Otorhinolaryngology)'],
  Dermatology: ['MD (Dermatology)', 'DDVL, DNB'],
  Psychiatry: ['MD (Psychiatry)', 'DPM, FIPS'],
  Gastroenterology: ['MD (Med), DM (Gastroenterology)'],
  Pulmonology: ['MD (Respiratory Medicine)', 'DTCD, DNB'],
  Oncology: ['MD (Radiation Oncology)', 'DM (Medical Oncology)'],
  'General Surgery': ['MS (General Surgery)', 'FMAS, FIAGES'],
  Dental: ['MDS (Oral & Maxillofacial Surgery)', 'BDS, MDS'],
};

function hashInt(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function getDoctorsForHospital(hospital: Pick<Hospital, 'id' | 'name' | 'specialties' | 'type' | 'consultationFeeRange' | 'reviewCount'>): Doctor[] {
  const seed = hashInt(hospital.id);
  const tier = inferHospitalSizeTier(hospital);
  const count = tier === 'large' ? 7 : tier === 'medium' ? 5 : 4;

  const baseSpecs = hospital.specialties
    .map((s) => s.replace(/\s*\(unverified\)/i, '').trim())
    .filter((s) => s && !/general\s*\/\s*multispeciality/i.test(s));

  const specPool =
    baseSpecs.length > 0
      ? baseSpecs
      : ['General Medicine', 'Pediatrics', 'Orthopedics', 'Gynecology and Maternity', 'Emergency and Trauma'];

  const doctors: Doctor[] = [];
  const [minFee, maxFee] = hospital.consultationFeeRange;

  for (let i = 0; i < count; i++) {
    const s = seed + i * 97;
    const isFemale = (s + i) % 2 === 1;
    const first = isFemale
      ? FIRST_NAMES_FEMALE[s % FIRST_NAMES_FEMALE.length]
      : FIRST_NAMES_MALE[s % FIRST_NAMES_MALE.length];
    const last = LAST_NAMES[(s >> 2) % LAST_NAMES.length];
    const fullName = `Dr. ${first} ${last}`;
    const specialty = specPool[i % specPool.length] || 'General Medicine';
    const degreeList = SPECIALTY_DEGREES[specialty] ?? ['MBBS, MD', 'MBBS, DNB'];
    const qualifications = degreeList[s % degreeList.length];
    const exp = 6 + (s % 19);
    const feeStep = maxFee <= minFee ? minFee : Math.round((minFee + ((maxFee - minFee) * ((i % 4) + 1)) / 5) / 50) * 50;
    const regNum = String(10000 + (s % 89999));

    const availableDays =
      i === 0
        ? ALL_DAYS
        : ALL_DAYS.filter((_, dIdx) => (dIdx + i) % 7 !== 6); // 6 days/week

    doctors.push({
      id: `${hospital.id}_doc_${i + 1}`,
      hospitalId: hospital.id,
      name: fullName,
      gender: isFemale ? 'Female' : 'Male',
      initials: `${first[0]}${last[0]}`,
      avatarTone: i % 3 === 0 ? 'navy' : i % 3 === 1 ? 'info' : 'care',
      specialty,
      subSpecialty: `${specialty} & Preventive Care`,
      qualifications,
      college: COLLEGES[(s >> 3) % COLLEGES.length],
      yearsOfExperience: exp,
      languages: s % 3 === 0 ? ['Marathi', 'Hindi', 'English'] : ['English', 'Marathi', 'Hindi'],
      consultationFee: hospital.type === 'Government' ? 20 : Math.max(100, feeStep),
      rating: Number((4.2 + ((s % 8) * 0.1)).toFixed(1)),
      patientsTreated: 1200 + (s % 8500),
      about: `Simulated demo consultant profile for ${hospital.name}. Specializes in patient-centered ${specialty.toLowerCase()} care with clear Marathi, Hindi, and English communication.`,
      demoRegNo: `MMC Reg. No. DEMO-${regNum}`,
      availableDays,
      slotDurationMinutes: 15,
      teleconsultEligible: specialty !== 'Emergency and Trauma',
      isDemo: true,
    });
  }

  return doctors;
}

const SLOT_TEMPLATES: Array<{ time: string; period: TimeSlot['period'] }> = [
  { time: '09:00 AM', period: 'Morning' },
  { time: '09:30 AM', period: 'Morning' },
  { time: '10:00 AM', period: 'Morning' },
  { time: '10:30 AM', period: 'Morning' },
  { time: '11:15 AM', period: 'Morning' },
  { time: '12:00 PM', period: 'Morning' },
  { time: '02:00 PM', period: 'Afternoon' },
  { time: '02:30 PM', period: 'Afternoon' },
  { time: '03:15 PM', period: 'Afternoon' },
  { time: '04:00 PM', period: 'Afternoon' },
  { time: '05:30 PM', period: 'Evening' },
  { time: '06:00 PM', period: 'Evening' },
  { time: '06:45 PM', period: 'Evening' },
  { time: '07:30 PM', period: 'Evening' },
];

export function getSlotsForDoctorAndDate(
  doctorId: string,
  dateStr: string,
  bookedAppointments: Array<{ doctorId: string; date: string; slotId: string; status: string }>,
  unavailableRanges: Array<{ startDate: string; endDate: string; periodFilter?: 'All' | 'Morning' | 'Afternoon' | 'Evening' }> = []
): TimeSlot[] {
  const seed = hashInt(`${doctorId}_${dateStr}`);
  const bookedByUser = new Set(
    bookedAppointments
      .filter(
        (a) =>
          a.doctorId === doctorId &&
          a.date === dateStr &&
          a.status !== 'cancelled' &&
          a.status !== 'Cancelled' &&
          a.status !== 'Rescheduled'
      )
      .map((a) => a.slotId)
  );

  const today = new Date().toISOString().slice(0, 10);
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  return SLOT_TEMPLATES.map((tpl, idx) => {
    const slotId = `${doctorId}_${dateStr}_${idx}`;
    const match = tpl.time.match(/(\d+):(\d+)\s*(AM|PM)/);
    let slotMinutes = 540;
    if (match) {
      let h = Number(match[1]);
      const m = Number(match[2]);
      if (match[3] === 'PM' && h !== 12) h += 12;
      if (match[3] === 'AM' && h === 12) h = 0;
      slotMinutes = h * 60 + m;
    }

    const blockedByDoctor = unavailableRanges.some(
      (r) =>
        dateStr >= r.startDate &&
        dateStr <= r.endDate &&
        (!r.periodFilter || r.periodFilter === 'All' || r.periodFilter === tpl.period)
    );

    let status: TimeSlot['status'] = 'available';
    if (blockedByDoctor) {
      status = 'blocked';
    } else if (dateStr === today && slotMinutes <= nowMinutes + 10) {
      status = 'past';
    } else if (bookedByUser.has(slotId) || (seed + idx * 7) % 5 === 0) {
      status = 'booked';
    }

    return {
      id: slotId,
      time: tpl.time,
      period: tpl.period,
      status,
    };
  });
}

export function getNext7Days(): Array<{ date: string; label: string; dayShort: string }> {
  const days: Array<{ date: string; label: string; dayShort: string }> = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(Date.now() + i * 86400000);
    const date = d.toISOString().slice(0, 10);
    const dayShort = d.toLocaleDateString('en-US', { weekday: 'short' });
    const label =
      i === 0
        ? 'Today'
        : i === 1
        ? 'Tomorrow'
        : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    days.push({ date, label, dayShort });
  }
  return days;
}
