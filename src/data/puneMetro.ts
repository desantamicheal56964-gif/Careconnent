// Verify station list and open sections on the official Pune Metro website before the demo.

export type MetroLineId = 'purple' | 'aqua';

export interface PuneMetroStation {
  id: string;
  name: string;
  line: MetroLineId;
  lineName: string;
  orderIndex: number;
  lat: number;
  lng: number;
  isInterchange?: boolean;
}

export const METRO_SPEED_MIN_PER_STOP = 2.5;
export const METRO_TRANSFER_PENALTY_MIN = 6;
export const METRO_AVG_WAIT_MIN = 5;
export const METRO_BASE_FARE_INR = 10;
export const METRO_FARE_PER_STOP_INR = 3;
export const METRO_MAX_FARE_INR = 35;

export const PUNE_METRO_STATIONS: PuneMetroStation[] = [
  // Purple Line: PCMC Bhavan to Swargate
  { id: 'p-0', name: 'PCMC Bhavan', line: 'purple', lineName: 'Purple Line', orderIndex: 0, lat: 18.6298, lng: 73.7997 },
  { id: 'p-1', name: 'Sant Tukaram Nagar', line: 'purple', lineName: 'Purple Line', orderIndex: 1, lat: 18.6212, lng: 73.8118 },
  { id: 'p-2', name: 'Bhosari (Nashik Phata)', line: 'purple', lineName: 'Purple Line', orderIndex: 2, lat: 18.6109, lng: 73.8195 },
  { id: 'p-3', name: 'Kasarwadi', line: 'purple', lineName: 'Purple Line', orderIndex: 3, lat: 18.5993, lng: 73.8226 },
  { id: 'p-4', name: 'Phugewadi', line: 'purple', lineName: 'Purple Line', orderIndex: 4, lat: 18.5877, lng: 73.8271 },
  { id: 'p-5', name: 'Dapodi', line: 'purple', lineName: 'Purple Line', orderIndex: 5, lat: 18.5764, lng: 73.8315 },
  { id: 'p-6', name: 'Bopodi', line: 'purple', lineName: 'Purple Line', orderIndex: 6, lat: 18.5673, lng: 73.8358 },
  { id: 'p-7', name: 'Khadki', line: 'purple', lineName: 'Purple Line', orderIndex: 7, lat: 18.5605, lng: 73.8414 },
  { id: 'p-8', name: 'Range Hill', line: 'purple', lineName: 'Purple Line', orderIndex: 8, lat: 18.5501, lng: 73.8449 },
  { id: 'p-9', name: 'Shivajinagar', line: 'purple', lineName: 'Purple Line', orderIndex: 9, lat: 18.5326, lng: 73.8495 },
  { id: 'p-10', name: 'Civil Court', line: 'purple', lineName: 'Purple Line', orderIndex: 10, lat: 18.5262, lng: 73.8548, isInterchange: true },
  { id: 'p-11', name: 'Kasba Peth', line: 'purple', lineName: 'Purple Line', orderIndex: 11, lat: 18.5193, lng: 73.8559 },
  { id: 'p-12', name: 'Mandai', line: 'purple', lineName: 'Purple Line', orderIndex: 12, lat: 18.5132, lng: 73.8576 },
  { id: 'p-13', name: 'Swargate', line: 'purple', lineName: 'Purple Line', orderIndex: 13, lat: 18.5018, lng: 73.8636 },

  // Aqua Line: Vanaz to Ramwadi
  { id: 'a-0', name: 'Vanaz', line: 'aqua', lineName: 'Aqua Line', orderIndex: 0, lat: 18.5101, lng: 73.7988 },
  { id: 'a-1', name: 'Anand Nagar', line: 'aqua', lineName: 'Aqua Line', orderIndex: 1, lat: 18.5103, lng: 73.8087 },
  { id: 'a-2', name: 'Ideal Colony', line: 'aqua', lineName: 'Aqua Line', orderIndex: 2, lat: 18.5110, lng: 73.8165 },
  { id: 'a-3', name: 'Nal Stop', line: 'aqua', lineName: 'Aqua Line', orderIndex: 3, lat: 18.5122, lng: 73.8286 },
  { id: 'a-4', name: 'Garware College', line: 'aqua', lineName: 'Aqua Line', orderIndex: 4, lat: 18.5142, lng: 73.8371 },
  { id: 'a-5', name: 'Deccan Gymkhana', line: 'aqua', lineName: 'Aqua Line', orderIndex: 5, lat: 18.5177, lng: 73.8418 },
  { id: 'a-6', name: 'Chhatrapati Sambhaji Udyan', line: 'aqua', lineName: 'Aqua Line', orderIndex: 6, lat: 18.5205, lng: 73.8464 },
  { id: 'a-7', name: 'PMC', line: 'aqua', lineName: 'Aqua Line', orderIndex: 7, lat: 18.5236, lng: 73.8520 },
  { id: 'a-8', name: 'Civil Court', line: 'aqua', lineName: 'Aqua Line', orderIndex: 8, lat: 18.5262, lng: 73.8548, isInterchange: true },
  { id: 'a-9', name: 'Mangalwar Peth', line: 'aqua', lineName: 'Aqua Line', orderIndex: 9, lat: 18.5276, lng: 73.8638 },
  { id: 'a-10', name: 'Pune Railway Station', line: 'aqua', lineName: 'Aqua Line', orderIndex: 10, lat: 18.5289, lng: 73.8745 },
  { id: 'a-11', name: 'Ruby Hall Clinic', line: 'aqua', lineName: 'Aqua Line', orderIndex: 11, lat: 18.5337, lng: 73.8780 },
  { id: 'a-12', name: 'Bund Garden', line: 'aqua', lineName: 'Aqua Line', orderIndex: 12, lat: 18.5404, lng: 73.8825 },
  { id: 'a-13', name: 'Yerwada', line: 'aqua', lineName: 'Aqua Line', orderIndex: 13, lat: 18.5529, lng: 73.8902 },
  { id: 'a-14', name: 'Kalyani Nagar', line: 'aqua', lineName: 'Aqua Line', orderIndex: 14, lat: 18.5568, lng: 73.9022 },
  { id: 'a-15', name: 'Ramwadi', line: 'aqua', lineName: 'Aqua Line', orderIndex: 15, lat: 18.5560, lng: 73.9143 },
];
