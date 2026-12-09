import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Droplets,
  MapPin,
  Phone,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useOperations } from '../context/OperationsContext';
import { SAMPLE_PERSONAS } from '../data/sampleOperations';
import { PUNE_AREA_PRESETS } from '../lib/geo';
import {
  getCompatibleGroups,
  isDonorEligible90Days,
  matchBloodResources,
} from '../lib/matching';
import type { BloodComponent, BloodGroup, BloodRequest } from '../types';
import { Button, Card, TagBadge } from '../components/ui/Primitives';

const BLOOD_GROUPS: BloodGroup[] = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'];
const COMPONENTS: BloodComponent[] = ['Whole blood', 'Platelets', 'Plasma', 'RBC'];

const BLOOD_STEPS: BloodRequest['status'][] = [
  'Submitted',
  'Matching',
  'Donor/Bank Contacted',
  'Accepted',
  'Dispatch in Progress',
  'Fulfilled',
];

export function DonorsPage() {
  const { navigate } = useApp();
  const {
    state,
    createBloodRequest,
    selectBloodMatch,
    advanceBloodStatus,
    registerOpsDonor,
  } = useOperations();

  // Blood Request Creation Form
  const [reqPatientName, setReqPatientName] = useState(SAMPLE_PERSONAS.patient.name);
  const [reqBloodGroup, setReqBloodGroup] = useState<BloodGroup>('O-');
  const [reqComponent, setReqComponent] = useState<BloodComponent>('Whole blood');
  const [reqUnits, setReqUnits] = useState(2);
  const [reqUrgency, setReqUrgency] = useState<'Critical' | 'Urgent' | 'Planned'>('Urgent');
  const [reqNeededBy, setReqNeededBy] = useState('Today 18:00');
  const [reqArea, setReqArea] = useState('Camp');
  const [reqHospitalText, setReqHospitalText] = useState('Ruby Hall Clinic, Camp');
  const [reqContact, setReqContact] = useState(SAMPLE_PERSONAS.patient.phone);
  const [reqNotes, setReqNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [activeRequestId, setActiveRequestId] = useState<string>(state.bloodRequests[0]?.id ?? '');

  // Matching filter controls
  const [exactOnly, setExactOnly] = useState(false);
  const [maxDistanceKm, setMaxDistanceKm] = useState(25);
  const [availableOnly, setAvailableOnly] = useState(true);

  // Donor Registration Form
  const [donorName, setDonorName] = useState('');
  const [donorGroup, setDonorGroup] = useState<BloodGroup>('O+');
  const [donorArea, setDonorArea] = useState('Hadapsar');
  const [donorLastDate, setDonorLastDate] = useState('2025-11-10');
  const [donorPhone, setDonorPhone] = useState('+91 98*** 71234');

  const selectedRequest = useMemo(
    () => state.bloodRequests.find((r) => r.id === activeRequestId) ?? state.bloodRequests[0] ?? null,
    [state.bloodRequests, activeRequestId]
  );

  const matchQuery = useMemo(() => {
    if (selectedRequest) {
      return {
        bloodGroup: selectedRequest.bloodGroup,
        component: selectedRequest.component,
        unitsNeeded: selectedRequest.unitsNeeded,
        area: selectedRequest.area,
        urgency: selectedRequest.urgency,
      };
    }
    return {
      bloodGroup: reqBloodGroup,
      component: reqComponent,
      unitsNeeded: reqUnits,
      area: reqArea,
      urgency: reqUrgency,
    };
  }, [selectedRequest, reqBloodGroup, reqComponent, reqUnits, reqArea, reqUrgency]);

  const compatibleList = useMemo(
    () => getCompatibleGroups(matchQuery.bloodGroup, matchQuery.component, exactOnly),
    [matchQuery.bloodGroup, matchQuery.component, exactOnly]
  );

  const matched = useMemo(
    () =>
      matchBloodResources(matchQuery, state.bloodBanks, state.donors, {
        exactOnly,
        maxDistanceKm,
        availableOnly,
      }),
    [matchQuery, state.bloodBanks, state.donors, exactOnly, maxDistanceKm, availableOnly]
  );

  const handleCreateBloodRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqPatientName.trim() || !reqHospitalText.trim() || !reqContact.trim()) {
      setFormError('Please fill patient name, hospital/area, and contact number.');
      return;
    }
    if (reqUnits < 1 || reqUnits > 10) {
      setFormError('Units needed must be between 1 and 10.');
      return;
    }
    setFormError(null);
    const created = createBloodRequest({
      patientId: SAMPLE_PERSONAS.patient.id,
      patientName: reqPatientName.trim(),
      bloodGroup: reqBloodGroup,
      component: reqComponent,
      unitsNeeded: reqUnits,
      urgency: reqUrgency,
      neededBy: reqNeededBy.trim() || 'ASAP',
      hospitalOrArea: reqHospitalText.trim(),
      area: reqArea,
      contact: reqContact.trim(),
      notes: reqNotes.trim() || 'Requested via CareConnect Blood Desk',
    });
    setActiveRequestId(created.id);
    setReqNotes('');
  };

  const handleRegisterDonor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!donorName.trim()) return;
    registerOpsDonor({
      firstName: donorName.trim(),
      bloodGroup: donorGroup,
      area: donorArea,
      available: true,
      lastDonationDate: donorLastDate,
      phoneMasked: donorPhone.trim() || '+91 98*** 00112',
    });
    setDonorName('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-strong tracking-tight flex items-center gap-2">
              <Droplets className="w-6 h-6 text-emergency" /> Pune Blood Requests &amp; Donor Matching
            </h1>
            <TagBadge tone="neutral">Sample data / Simulated action</TagBadge>
          </div>
          <p className="text-sm text-muted mt-0.5">
            Create blood/component requests, run ABO/Rh compatibility &amp; 90-day eligibility matching, and track fulfillment.
          </p>
        </div>

        <Button size="sm" variant="secondary" onClick={() => navigate('requests')}>
          View All My Requests →
        </Button>
      </div>

      {/* Top Row: Create Request Form + Active Requests Switcher & Stepper */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-5 p-5 space-y-3 text-xs">
          <h2 className="font-bold text-base text-strong">Submit Blood Request</h2>
          {formError && (
            <div className="p-2.5 rounded-lg bg-emergency-light text-emergency font-semibold">
              {formError}
            </div>
          )}
          <form onSubmit={handleCreateBloodRequest} className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-strong mb-1">Patient Name</label>
                <input
                  type="text"
                  required
                  value={reqPatientName}
                  onChange={(e) => setReqPatientName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                />
              </div>
              <div>
                <label className="block font-semibold text-strong mb-1">Contact Phone</label>
                <input
                  type="tel"
                  required
                  value={reqContact}
                  onChange={(e) => setReqContact(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold text-strong mb-1">Blood Group</label>
                <select
                  value={reqBloodGroup}
                  onChange={(e) => setReqBloodGroup(e.target.value as BloodGroup)}
                  className="w-full px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong font-bold"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-strong mb-1">Component</label>
                <select
                  value={reqComponent}
                  onChange={(e) => setReqComponent(e.target.value as BloodComponent)}
                  className="w-full px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                >
                  {COMPONENTS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-strong mb-1">Units</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={reqUnits}
                  onChange={(e) => setReqUnits(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold text-strong mb-1">Urgency</label>
                <select
                  value={reqUrgency}
                  onChange={(e) => setReqUrgency(e.target.value as 'Critical' | 'Urgent' | 'Planned')}
                  className="w-full px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                >
                  <option value="Critical">Critical</option>
                  <option value="Urgent">Urgent</option>
                  <option value="Planned">Planned</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-strong mb-1">Pune Area</label>
                <select
                  value={reqArea}
                  onChange={(e) => setReqArea(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                >
                  {PUNE_AREA_PRESETS.map((a) => (
                    <option key={a.name} value={a.name}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-strong mb-1">Needed By</label>
                <input
                  type="text"
                  value={reqNeededBy}
                  onChange={(e) => setReqNeededBy(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-strong mb-1">Hospital &amp; Ward</label>
              <input
                type="text"
                required
                value={reqHospitalText}
                onChange={(e) => setReqHospitalText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
              />
            </div>

            <div>
              <label className="block font-semibold text-strong mb-1">Clinical Notes</label>
              <input
                type="text"
                value={reqNotes}
                onChange={(e) => setReqNotes(e.target.value)}
                placeholder="Cross-match / ICU bed reference..."
                className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
              />
            </div>

            <Button type="submit" variant="emergency" className="w-full">
              Create Blood Request &amp; Run Compatibility Match
            </Button>
          </form>
        </Card>

        {/* Active Request Tracker + Stepper */}
        <Card className="lg:col-span-7 p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-base text-strong">Active Blood Requests ({state.bloodRequests.length})</h2>
            <span className="text-muted">Select a request to match compatible banks &amp; donors</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {state.bloodRequests.map((br) => (
              <button
                key={br.id}
                type="button"
                onClick={() => setActiveRequestId(br.id)}
                className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                  selectedRequest?.id === br.id
                    ? 'bg-nav text-on-dark border-nav'
                    : 'bg-surfaceSoft text-strong border-borderSoft hover:bg-pageAlt'
                }`}
              >
                {br.bloodGroup} {br.component} · {br.patientName.split(' ')[0]} ({br.status})
              </button>
            ))}
          </div>

          {selectedRequest && (
            <div className="p-4 rounded-xl bg-surfaceSoft border border-borderSoft space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <strong className="text-sm text-strong">
                      {selectedRequest.bloodGroup} ({selectedRequest.component}) — {selectedRequest.unitsNeeded} units
                    </strong>
                    <TagBadge tone={selectedRequest.urgency === 'Critical' ? 'emergency' : 'info'}>
                      {selectedRequest.urgency}
                    </TagBadge>
                  </div>
                  <div className="text-muted mt-0.5">
                    {selectedRequest.patientName} · {selectedRequest.hospitalOrArea} · Needed: {selectedRequest.neededBy}
                  </div>
                </div>
                <TagBadge tone={selectedRequest.status === 'Fulfilled' ? 'care' : 'warning'}>
                  {selectedRequest.status}
                </TagBadge>
              </div>

              {/* 6-step Fulfillment Stepper */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {BLOOD_STEPS.map((st, idx) => {
                  const activeIdx = BLOOD_STEPS.indexOf(selectedRequest.status);
                  const reached = activeIdx >= idx;
                  return (
                    <div
                      key={st}
                      className={`px-2.5 py-1.5 rounded-lg border font-semibold ${
                        reached ? 'bg-care-light border-care-border text-care' : 'bg-surface border-borderSoft text-muted'
                      }`}
                    >
                      {idx + 1}. {st}
                    </div>
                  );
                })}
              </div>

              {selectedRequest.selectedMatchName && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-borderSoft">
                  <span className="text-care font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Selected: {selectedRequest.selectedMatchName}
                  </span>
                  {selectedRequest.status !== 'Fulfilled' && (
                    <Button
                      size="sm"
                      variant="care"
                      onClick={() => {
                        const idx = BLOOD_STEPS.indexOf(selectedRequest.status);
                        const next = BLOOD_STEPS[Math.min(BLOOD_STEPS.length - 1, idx + 1)];
                        advanceBloodStatus(
                          selectedRequest.id,
                          next,
                          `Simulated step -> ${next} (${selectedRequest.selectedMatchName})`,
                          'Blood Coordination'
                        );
                      }}
                    >
                      Advance to Next Stage →
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ABO/Rh Compatibility Matrix Strip */}
          <div className="p-3 rounded-xl bg-info-light/60 border border-info-border flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong className="text-strong">
                Compatible Donor Groups for {matchQuery.bloodGroup} ({matchQuery.component}):
              </strong>{' '}
              <span className="text-info font-bold">{compatibleList.join(', ')}</span>
            </div>
            <span className="text-[11px] text-muted">90-day donation eligibility enforced</span>
          </div>
        </Card>
      </div>

      {/* Filter Bar for Matched Results */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-strong">Matching Filters:</span>
          <button
            type="button"
            onClick={() => setExactOnly(false)}
            className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
              !exactOnly ? 'bg-care text-on-dark' : 'bg-surfaceSoft text-strong border border-borderSoft'
            }`}
          >
            All Compatible ABO/Rh
          </button>
          <button
            type="button"
            onClick={() => setExactOnly(true)}
            className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
              exactOnly ? 'bg-emergency text-on-dark' : 'bg-surfaceSoft text-strong border border-borderSoft'
            }`}
          >
            Exact {matchQuery.bloodGroup} Only
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surfaceSoft border border-borderSoft cursor-pointer">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
              className="accent-care"
            />
            <span>Available &amp; 90-day eligible only</span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-muted">Max distance: {maxDistanceKm} km</span>
          <input
            type="range"
            min={3}
            max={30}
            value={maxDistanceKm}
            onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
            className="w-28 accent-info"
          />
        </div>
      </Card>

      {/* Matched Blood Banks + Compatible Volunteer Donors + Donor Registration */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-base font-bold text-strong">
            Matched Sample Blood Banks ({matched.banks.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {matched.banks.map((item) => (
              <Card key={item.bank.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-strong">{item.bank.name}</div>
                    <div className="text-muted flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-info" /> {item.bank.area} · {item.distanceKm} km
                    </div>
                  </div>
                  <TagBadge tone="care">{item.score}% match</TagBadge>
                </div>

                <div className="flex flex-wrap gap-1">
                  {item.reasons.map((reason) => (
                    <span key={reason} className="px-2 py-0.5 rounded bg-surfaceSoft border border-borderSoft text-[11px]">
                      {reason}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-borderSoft gap-2">
                  <span className="text-muted flex items-center gap-1">
                    <Phone className="w-3 h-3" /> {item.bank.phone}
                  </span>
                  {selectedRequest && (
                    <Button
                      size="sm"
                      variant={selectedRequest.selectedMatchId === item.bank.id ? 'care' : 'info'}
                      onClick={() =>
                        selectBloodMatch(selectedRequest.id, item.bank.id, item.bank.name, 'bank')
                      }
                    >
                      {selectedRequest.selectedMatchId === item.bank.id ? 'Selected' : 'Select & Contact Bank'}
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          {/* Matched Donors */}
          <Card className="p-4 space-y-3 text-xs">
            <h2 className="font-bold text-base text-strong">
              Compatible Volunteer Donors ({matched.donors.length})
            </h2>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {matched.donors.map((d) => (
                <div key={d.donor.id} className="p-3 rounded-xl bg-surfaceSoft border border-borderSoft space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-strong">{d.donor.firstName}</div>
                      <div className="text-muted">
                        {d.donor.area} · {d.donor.phoneMasked} · {d.donor.donationsCount} donations
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <TagBadge tone={d.exactMatch ? 'emergency' : 'info'}>{d.donor.bloodGroup}</TagBadge>
                      <TagBadge tone={d.isEligible ? 'care' : 'warning'}>
                        {d.isEligible ? 'Eligible' : 'Cooldown'}
                      </TagBadge>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {d.reasons.map((r) => (
                      <span key={r} className="px-2 py-0.5 rounded bg-surface border border-borderSoft text-[10px]">
                        {r}
                      </span>
                    ))}
                  </div>
                  {selectedRequest && (
                    <div className="pt-1 flex justify-end">
                      <Button
                        size="sm"
                        variant={selectedRequest.selectedMatchId === d.donor.id ? 'care' : 'secondary'}
                        onClick={() =>
                          selectBloodMatch(selectedRequest.id, d.donor.id, `${d.donor.firstName} (${d.donor.bloodGroup})`, 'donor')
                        }
                      >
                        {selectedRequest.selectedMatchId === d.donor.id ? 'Contacted' : 'Contact Donor'}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
              {matched.donors.length === 0 && (
                <div className="p-3 rounded-xl bg-warning-light text-warning">
                  No eligible donors match these filters. Try increasing max distance or turning off Exact Only.
                </div>
              )}
            </div>
          </Card>

          {/* Donor Registration */}
          <Card className="p-4 space-y-3 text-xs">
            <h2 className="font-bold text-base text-strong flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-care" /> Register as Volunteer Donor (Sample Local)
            </h2>
            <form onSubmit={handleRegisterDonor} className="space-y-2.5">
              <input
                type="text"
                required
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                placeholder="First name + Initial (e.g. Rohan P.)"
                className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={donorGroup}
                  onChange={(e) => setDonorGroup(e.target.value as BloodGroup)}
                  className="px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
                <select
                  value={donorArea}
                  onChange={(e) => setDonorArea(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                >
                  {PUNE_AREA_PRESETS.map((a) => (
                    <option key={a.name} value={a.name}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-muted mb-0.5">Last Donation Date</label>
                  <input
                    type="date"
                    value={donorLastDate}
                    onChange={(e) => setDonorLastDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-muted mb-0.5">Phone (Masked)</label>
                  <input
                    type="text"
                    value={donorPhone}
                    onChange={(e) => setDonorPhone(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                  />
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-muted">
                <ShieldCheck className="w-3.5 h-3.5 text-care" />
                <span>
                  90-day eligibility check:{' '}
                  <strong className={isDonorEligible90Days(donorLastDate) ? 'text-care' : 'text-warning'}>
                    {isDonorEligible90Days(donorLastDate) ? 'Eligible to donate now' : 'In 90-day cooldown'}
                  </strong>
                </span>
              </div>
              <Button type="submit" variant="care" className="w-full">
                Register &amp; Join Live Donor Matcher
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
