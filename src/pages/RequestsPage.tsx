import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Droplets,
  HandHeart,
  LocateFixed,
  MapPin,
  Sparkles,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useOperations } from '../context/OperationsContext';
import { SAMPLE_PERSONAS } from '../data/sampleOperations';
import { PUNE_AREA_PRESETS } from '../lib/geo';
import { matchAssistanceProviders } from '../lib/matching';
import type {
  AssistanceRequest,
  AssistanceType,
  BloodRequest,
  HelpCategory,
  HelpTask,
} from '../types';
import { Button, Card, TagBadge } from '../components/ui/Primitives';

const ASSISTANCE_TYPES: AssistanceType[] = [
  'Ambulance',
  'Oxygen cylinder/concentrator',
  'Medicine delivery',
  'Wheelchair/medical equipment',
  'Home nursing/attendant',
  'Patient transport',
  'Doctor home visit',
  'Medical paperwork help',
];

const HELP_CATEGORIES: HelpCategory[] = [
  'Escort to hospital',
  'Medicine/grocery pickup',
  'Elderly check-in call/visit',
  'Meal delivery',
  'Blood-donor transport',
  'Paperwork/form help',
  'Language interpreter',
  'Child/pet care during hospital stay',
];

const SPECIAL_NEEDS_OPTIONS = ['Wheelchair', 'Elderly', 'Marathi', 'Vehicle required'];

const BLOOD_STEPS: BloodRequest['status'][] = [
  'Submitted',
  'Matching',
  'Donor/Bank Contacted',
  'Accepted',
  'Dispatch in Progress',
  'Fulfilled',
];

const ASSIST_STEPS: AssistanceRequest['status'][] = [
  'Submitted',
  'Provider Matched',
  'Accepted',
  'In Progress',
  'Completed',
];

const TASK_STEPS: HelpTask['status'][] = [
  'Open',
  'Accepted',
  'On the way',
  'In progress',
  'Completed',
];

function toneForStatus(status: string): 'care' | 'warning' | 'emergency' | 'info' | 'neutral' {
  if (status === 'Fulfilled' || status === 'Completed' || status === 'Accepted') return 'care';
  if (status === 'Unassigned' || status === 'Declined' || status === 'Critical') return 'emergency';
  if (status === 'Open' || status === 'Submitted' || status === 'Matching') return 'warning';
  if (status === 'Cancelled' || status === 'Expired') return 'neutral';
  return 'info';
}

type DrawerSelection =
  | { kind: 'blood'; id: string }
  | { kind: 'assistance'; id: string }
  | { kind: 'task'; id: string }
  | null;

export function RequestsPage() {
  const { userLocation, locateUser, navigate } = useApp();
  const {
    state,
    createAssistanceRequest,
    createHelpTask,
    advanceBloodStatus,
    advanceAssistanceStatus,
    rateAndConfirmTask,
  } = useOperations();

  const [tab, setTab] = useState<'my' | 'assistance' | 'help'>('my');
  const [kindFilter, setKindFilter] = useState<'All' | 'Blood' | 'Medical' | 'Community'>('All');
  const [drawer, setDrawer] = useState<DrawerSelection>(null);
  const [confettiTaskId, setConfettiTaskId] = useState<string | null>(null);
  const [ratingDraft, setRatingDraft] = useState(5);
  const [feedbackDraft, setFeedbackDraft] = useState('');

  // Medical Assistance Form state
  const [assistType, setAssistType] = useState<AssistanceType>('Ambulance');
  const [assistUrgency, setAssistUrgency] = useState<'Critical' | 'Urgent' | 'Routine'>('Urgent');
  const [assistArea, setAssistArea] = useState(SAMPLE_PERSONAS.patient.area);
  const [assistTime, setAssistTime] = useState('Within 45 mins');
  const [assistContact, setAssistContact] = useState(SAMPLE_PERSONAS.patient.phone);
  const [assistDesc, setAssistDesc] = useState('');
  const [assistSubmittedId, setAssistSubmittedId] = useState<string | null>(null);

  // Community Practical Help Form state
  const [helpCategory, setHelpCategory] = useState<HelpCategory>('Escort to hospital');
  const [helpUrgency, setHelpUrgency] = useState<'Urgent' | 'Routine'>('Routine');
  const [helpArea, setHelpArea] = useState(SAMPLE_PERSONAS.patient.area);
  const [helpDateTime, setHelpDateTime] = useState('Tomorrow, 09:30 AM');
  const [helpContact, setHelpContact] = useState(SAMPLE_PERSONAS.patient.phone);
  const [helpDesc, setHelpDesc] = useState('');
  const [helpNeeds, setHelpNeeds] = useState<string[]>(['Elderly']);
  const [helpSubmittedId, setHelpSubmittedId] = useState<string | null>(null);

  const previewProviders = useMemo(
    () =>
      matchAssistanceProviders(
        { type: assistType, area: assistArea, urgency: assistUrgency },
        state.serviceProviders
      ),
    [assistType, assistArea, assistUrgency, state.serviceProviders]
  );

  const handleSubmitAssistance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assistDesc.trim() || !assistContact.trim()) return;
    const created = createAssistanceRequest({
      patientId: SAMPLE_PERSONAS.patient.id,
      patientName: SAMPLE_PERSONAS.patient.name,
      type: assistType,
      description: assistDesc.trim(),
      urgency: assistUrgency,
      area: assistArea,
      preferredTime: assistTime.trim() || 'ASAP',
      contact: assistContact.trim(),
    });
    setAssistDesc('');
    setAssistSubmittedId(created.id);
    setDrawer({ kind: 'assistance', id: created.id });
    setTab('my');
  };

  const handleSubmitHelp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!helpDesc.trim() || !helpContact.trim()) return;
    const created = createHelpTask({
      requesterId: SAMPLE_PERSONAS.patient.id,
      requesterName: SAMPLE_PERSONAS.patient.name,
      category: helpCategory,
      description: helpDesc.trim(),
      area: helpArea,
      dateTime: helpDateTime.trim() || 'Flexible today',
      urgency: helpUrgency,
      contact: helpContact.trim(),
      specialNeeds: helpNeeds,
    });
    setHelpDesc('');
    setHelpSubmittedId(created.id);
    setDrawer({ kind: 'task', id: created.id });
    setTab('my');
  };

  const toggleSpecialNeed = (item: string) => {
    setHelpNeeds((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  const selectedBlood =
    drawer?.kind === 'blood' ? state.bloodRequests.find((b) => b.id === drawer.id) ?? null : null;
  const selectedAssist =
    drawer?.kind === 'assistance' ? state.assistanceRequests.find((a) => a.id === drawer.id) ?? null : null;
  const selectedTask =
    drawer?.kind === 'task' ? state.helpTasks.find((t) => t.id === drawer.id) ?? null : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-strong tracking-tight flex items-center gap-2">
              <ClipboardList className="w-6 h-6 text-info" /> Patient Requests &amp; Assistance Hub
            </h1>
            <TagBadge tone="neutral">Sample data / Simulated action</TagBadge>
          </div>
          <p className="text-sm text-muted mt-0.5">
            Track blood requests, 8 medical support services, and community volunteer assistance in one unified timeline.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="emergency" onClick={() => navigate('donors')}>
            <Droplets className="w-3.5 h-3.5" /> Request Blood / Donors
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setTab('assistance')}>
            <Truck className="w-3.5 h-3.5" /> + Medical Assistance
          </Button>
          <Button size="sm" variant="care" onClick={() => setTab('help')}>
            <HandHeart className="w-3.5 h-3.5" /> + Community Help
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-borderSoft pb-2">
        {[
          {
            id: 'my' as const,
            label: `My Requests (${state.bloodRequests.length + state.assistanceRequests.length + state.helpTasks.length})`,
          },
          { id: 'assistance' as const, label: 'Request Medical Assistance (8 types)' },
          { id: 'help' as const, label: 'Request Practical Help (8 categories)' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              tab === item.id
                ? 'bg-nav text-on-dark'
                : 'bg-surface border border-borderSoft text-strong hover:bg-pageAlt'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Unified My Requests */}
      {tab === 'my' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['All', 'Blood', 'Medical', 'Community'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    kindFilter === k
                      ? 'bg-care text-on-dark'
                      : 'bg-surface border border-borderSoft text-strong hover:bg-pageAlt'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
            <span className="text-xs text-muted">Click any card to open its full lifecycle drawer &amp; actions</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Blood Requests */}
            {(kindFilter === 'All' || kindFilter === 'Blood') &&
              state.bloodRequests.map((br) => (
                <Card
                  key={br.id}
                  highlighted={br.urgency === 'Critical'}
                  className="p-4 space-y-2.5 text-xs cursor-pointer hover:border-info transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setDrawer({ kind: 'blood', id: br.id })}
                    className="w-full text-left space-y-2 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <TagBadge tone="emergency">BLOOD · {br.bloodGroup}</TagBadge>
                        <TagBadge tone={br.urgency === 'Critical' ? 'emergency' : 'info'}>{br.urgency}</TagBadge>
                      </div>
                      <TagBadge tone={toneForStatus(br.status)}>{br.status}</TagBadge>
                    </div>
                    <div className="font-bold text-sm text-strong">
                      {br.unitsNeeded} unit(s) {br.component} — {br.patientName}
                    </div>
                    <div className="text-muted flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-info shrink-0" /> {br.hospitalOrArea}
                    </div>
                    <div className="text-[11px] text-muted flex items-center justify-between pt-1 border-t border-borderSoft">
                      <span>{br.selectedMatchName ? `Matched: ${br.selectedMatchName}` : 'Tap to match bank/donor'}</span>
                      <span className="font-semibold text-info">Details →</span>
                    </div>
                  </button>
                </Card>
              ))}

            {/* Medical Assistance Requests */}
            {(kindFilter === 'All' || kindFilter === 'Medical') &&
              state.assistanceRequests.map((ar) => (
                <Card
                  key={ar.id}
                  highlighted={assistSubmittedId === ar.id}
                  className="p-4 space-y-2.5 text-xs cursor-pointer hover:border-info transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setDrawer({ kind: 'assistance', id: ar.id })}
                    className="w-full text-left space-y-2 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <TagBadge tone="info">MEDICAL · {ar.type}</TagBadge>
                      <TagBadge tone={toneForStatus(ar.status)}>{ar.status}</TagBadge>
                    </div>
                    <div className="font-bold text-sm text-strong">{ar.patientName}</div>
                    <p className="text-body line-clamp-2">{ar.description}</p>
                    <div className="text-muted flex items-center justify-between pt-1 border-t border-borderSoft text-[11px]">
                      <span>{ar.matchedProviderName || `${ar.area} · ${ar.preferredTime}`}</span>
                      <span className="font-semibold text-info">Timeline →</span>
                    </div>
                  </button>
                </Card>
              ))}

            {/* Community Help Tasks */}
            {(kindFilter === 'All' || kindFilter === 'Community') &&
              state.helpTasks.map((task) => (
                <Card
                  key={task.id}
                  highlighted={helpSubmittedId === task.id}
                  className="p-4 space-y-2.5 text-xs cursor-pointer hover:border-care transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setDrawer({ kind: 'task', id: task.id })}
                    className="w-full text-left space-y-2 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <TagBadge tone="care">COMMUNITY · {task.category}</TagBadge>
                      <TagBadge tone={toneForStatus(task.status)}>{task.status}</TagBadge>
                    </div>
                    <div className="font-bold text-sm text-strong">
                      {task.requesterName} · {task.area}
                    </div>
                    <p className="text-body line-clamp-2">{task.description}</p>
                    <div className="text-muted flex items-center justify-between pt-1 border-t border-borderSoft text-[11px]">
                      <span>
                        {task.assignedVolunteerName
                          ? `Volunteer: ${task.assignedVolunteerName}`
                          : 'Awaiting volunteer accept'}
                      </span>
                      <span className="font-semibold text-care">Track →</span>
                    </div>
                  </button>
                </Card>
              ))}
          </div>
        </div>
      )}

      {/* TAB 2: Request Medical Assistance (8 types) */}
      {tab === 'assistance' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <Card className="lg:col-span-7 p-5 space-y-4">
            <h2 className="font-bold text-base text-strong flex items-center gap-2">
              <Truck className="w-4 h-4 text-info" /> Request Medical Assistance
            </h2>
            <form onSubmit={handleSubmitAssistance} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-strong mb-1.5">Assistance Type (8 Services)</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {ASSISTANCE_TYPES.map((typeOption) => (
                    <button
                      key={typeOption}
                      type="button"
                      onClick={() => setAssistType(typeOption)}
                      className={`px-2.5 py-2 rounded-lg text-[11px] font-semibold text-left border cursor-pointer ${
                        assistType === typeOption
                          ? 'bg-info text-on-dark border-info'
                          : 'bg-surfaceSoft text-strong border-borderSoft hover:bg-pageAlt'
                      }`}
                    >
                      {typeOption}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-strong mb-1">Urgency</label>
                  <select
                    value={assistUrgency}
                    onChange={(e) => setAssistUrgency(e.target.value as 'Critical' | 'Urgent' | 'Routine')}
                    className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                  >
                    <option value="Critical">Critical (Immediate)</option>
                    <option value="Urgent">Urgent (Today)</option>
                    <option value="Routine">Routine (Scheduled)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-strong mb-1">Pune Area</label>
                  <div className="flex gap-1.5">
                    <select
                      value={assistArea}
                      onChange={(e) => setAssistArea(e.target.value)}
                      className="flex-1 px-2.5 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                    >
                      {PUNE_AREA_PRESETS.map((a) => (
                        <option key={a.name} value={a.name}>{a.name}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        locateUser();
                        const matchedArea = PUNE_AREA_PRESETS.find((p) =>
                          userLocation.areaName.toLowerCase().includes(p.name.toLowerCase())
                        );
                        if (matchedArea) setAssistArea(matchedArea.name);
                      }}
                      title="Use my location"
                      className="px-2.5 py-2 rounded-lg bg-info-light text-info border border-info-border cursor-pointer"
                    >
                      <LocateFixed className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-strong mb-1">Preferred Time</label>
                  <input
                    type="text"
                    value={assistTime}
                    onChange={(e) => setAssistTime(e.target.value)}
                    placeholder="e.g. Today 17:00"
                    className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-strong mb-1">Contact Number</label>
                  <input
                    type="tel"
                    required
                    value={assistContact}
                    onChange={(e) => setAssistContact(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-strong mb-1">Requester</label>
                  <input
                    type="text"
                    readOnly
                    value={SAMPLE_PERSONAS.patient.name}
                    className="w-full px-3 py-2 rounded-lg bg-pageAlt border border-borderSoft text-muted"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-strong mb-1">Brief Situation &amp; Landmark</label>
                <textarea
                  required
                  rows={3}
                  value={assistDesc}
                  onChange={(e) => setAssistDesc(e.target.value)}
                  placeholder="Describe patient mobility, oxygen/prescription needs, or Pune society landmark..."
                  className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                />
              </div>

              <Button type="submit" variant="info" className="w-full">
                Submit Request &amp; Match Sample Provider
              </Button>
            </form>
          </Card>

          {/* Live Auto-Matched Service Providers Preview */}
          <Card className="lg:col-span-5 p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-strong">Live Matched Sample Providers</h3>
              <TagBadge tone="info">{previewProviders.length} ready</TagBadge>
            </div>
            <p className="text-muted">
              Ranked by availability, area distance from <strong>{assistArea}</strong>, and ETA.
            </p>
            <div className="space-y-2.5">
              {previewProviders.map((m) => (
                <div key={m.provider.id} className="p-3 rounded-xl bg-surfaceSoft border border-borderSoft space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-strong text-sm">{m.provider.name}</div>
                      <div className="text-muted">
                        {m.provider.area} · {m.provider.rating}★ · {m.provider.phoneMasked}
                      </div>
                    </div>
                    <TagBadge tone={m.provider.available ? 'care' : 'warning'}>
                      {m.score}% match
                    </TagBadge>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {m.reasons.map((r) => (
                      <span key={r} className="px-2 py-0.5 rounded bg-surface border border-borderSoft text-[10px] text-body">
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
              {previewProviders.length === 0 && (
                <div className="p-3 rounded-xl bg-warning-light text-warning">
                  No direct provider matched yet — submitting will escalate straight to the Command Center queue.
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: Request Practical Community Help (8 categories) */}
      {tab === 'help' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <Card className="lg:col-span-8 p-5 space-y-4">
            <h2 className="font-bold text-base text-strong flex items-center gap-2">
              <HandHeart className="w-4 h-4 text-care" /> Request Practical Community Help (Volunteer Board)
            </h2>
            <form onSubmit={handleSubmitHelp} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-strong mb-1.5">Help Category (8 Community Needs)</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {HELP_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setHelpCategory(cat)}
                      className={`px-2.5 py-2 rounded-lg text-[11px] font-semibold text-left border cursor-pointer ${
                        helpCategory === cat
                          ? 'bg-care text-on-dark border-care'
                          : 'bg-surfaceSoft text-strong border-borderSoft hover:bg-pageAlt'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-strong mb-1">Pune Area</label>
                  <select
                    value={helpArea}
                    onChange={(e) => setHelpArea(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                  >
                    {PUNE_AREA_PRESETS.map((a) => (
                      <option key={a.name} value={a.name}>{a.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-strong mb-1">Date &amp; Time Window</label>
                  <input
                    type="text"
                    value={helpDateTime}
                    onChange={(e) => setHelpDateTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-strong mb-1">Urgency</label>
                  <select
                    value={helpUrgency}
                    onChange={(e) => setHelpUrgency(e.target.value as 'Urgent' | 'Routine')}
                    className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                  >
                    <option value="Routine">Routine</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-strong mb-1.5">Special Needs &amp; Requirements</label>
                <div className="flex flex-wrap gap-2">
                  {SPECIAL_NEEDS_OPTIONS.map((opt) => (
                    <label
                      key={opt}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border cursor-pointer font-medium ${
                        helpNeeds.includes(opt)
                          ? 'bg-care-light border-care text-care'
                          : 'bg-surfaceSoft border-borderSoft text-body'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={helpNeeds.includes(opt)}
                        onChange={() => toggleSpecialNeed(opt)}
                        className="accent-care"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-strong mb-1">Contact Phone</label>
                  <input
                    type="tel"
                    required
                    value={helpContact}
                    onChange={(e) => setHelpContact(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-strong mb-1">Requester</label>
                  <input
                    type="text"
                    readOnly
                    value={SAMPLE_PERSONAS.patient.name}
                    className="w-full px-3 py-2 rounded-lg bg-pageAlt border border-borderSoft text-muted"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-strong mb-1">Task Details</label>
                <textarea
                  required
                  rows={3}
                  value={helpDesc}
                  onChange={(e) => setHelpDesc(e.target.value)}
                  placeholder="Describe pickup, hospital counter, language or mobility support required..."
                  className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                />
              </div>

              <Button type="submit" variant="care" className="w-full">
                Post Task to Volunteer Board (Sample Simulation)
              </Button>
            </form>
          </Card>

          <Card className="lg:col-span-4 p-5 space-y-3 text-xs">
            <h3 className="font-bold text-sm text-strong">Live Pune Volunteers Nearby</h3>
            <div className="space-y-2">
              {state.volunteers.slice(0, 6).map((v) => (
                <div key={v.id} className="p-2.5 rounded-xl bg-surfaceSoft border border-borderSoft flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-strong">{v.name}</div>
                    <div className="text-[11px] text-muted">
                      {v.area} · {v.badgeLevel} · {v.hasVehicle ? 'Has Vehicle' : 'On Foot/Transit'}
                    </div>
                  </div>
                  <TagBadge tone={v.availability === 'Available' ? 'care' : 'neutral'}>{v.availability}</TagBadge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* DETAIL DRAWER (Blood, Medical Assistance, Community Help) */}
      {(selectedBlood || selectedAssist || selectedTask) && (
        <div
          className="fixed inset-0 z-50 bg-nav/55 flex justify-end"
          role="dialog"
          aria-modal="true"
          onClick={() => setDrawer(null)}
        >
          <div
            className="w-full max-w-lg bg-surface h-full overflow-y-auto p-6 shadow-2xl border-l border-borderSoft space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-borderSoft pb-3">
              <div>
                <span className="text-[11px] uppercase tracking-wide font-bold text-muted">
                  Sample data / Simulated action
                </span>
                <h2 className="text-lg font-bold text-strong mt-0.5">
                  {selectedBlood
                    ? `Blood Request #${selectedBlood.id}`
                    : selectedAssist
                    ? `${selectedAssist.type} (#${selectedAssist.id})`
                    : `${selectedTask?.category} (#${selectedTask?.id})`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                aria-label="Close detail drawer"
                className="p-1.5 rounded-lg bg-surfaceSoft hover:bg-pageAlt text-strong cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* BLOOD DETAIL */}
            {selectedBlood && (
              <div className="space-y-4 text-xs">
                <div className="p-3.5 rounded-xl bg-surfaceSoft border border-borderSoft space-y-1.5">
                  <div className="flex items-center justify-between">
                    <strong className="text-sm text-strong">
                      {selectedBlood.bloodGroup} ({selectedBlood.component}) · {selectedBlood.unitsNeeded} units
                    </strong>
                    <TagBadge tone={toneForStatus(selectedBlood.status)}>{selectedBlood.status}</TagBadge>
                  </div>
                  <div className="text-muted">Patient: {selectedBlood.patientName}</div>
                  <div className="text-muted">Location: {selectedBlood.hospitalOrArea} · Needed by: {selectedBlood.neededBy}</div>
                  {selectedBlood.selectedMatchName && (
                    <div className="text-care font-semibold">
                      Selected Resource: {selectedBlood.selectedMatchName}
                    </div>
                  )}
                </div>

                {/* Status Stepper */}
                <div className="space-y-1.5">
                  <div className="font-bold text-strong">Fulfillment Stepper</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BLOOD_STEPS.map((st, idx) => {
                      const activeIdx = BLOOD_STEPS.indexOf(selectedBlood.status);
                      const reached = activeIdx >= idx;
                      return (
                        <div
                          key={st}
                          className={`px-2.5 py-1.5 rounded-lg border font-semibold ${
                            reached ? 'bg-care-light border-care-border text-care' : 'bg-surfaceSoft border-borderSoft text-muted'
                          }`}
                        >
                          {idx + 1}. {st}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Simulated Advance */}
                {selectedBlood.status !== 'Fulfilled' && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="info"
                      onClick={() => {
                        const idx = BLOOD_STEPS.indexOf(selectedBlood.status);
                        const next = BLOOD_STEPS[Math.min(BLOOD_STEPS.length - 1, Math.max(2, idx + 1))];
                        advanceBloodStatus(selectedBlood.id, next, `Simulated update to ${next}`, 'Blood Bank Desk');
                      }}
                    >
                      Simulate Next Step
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => { setDrawer(null); navigate('donors'); }}>
                      Open Compatibility Matcher
                    </Button>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="font-bold text-strong">Timeline History</div>
                  {selectedBlood.timeline.map((item, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-surfaceSoft border border-borderSoft flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-strong">{item.status}</div>
                        <div className="text-muted">{item.note}</div>
                      </div>
                      <span className="text-[10px] text-muted tabular-nums shrink-0">
                        {new Date(item.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* MEDICAL ASSISTANCE DETAIL */}
            {selectedAssist && (
              <div className="space-y-4 text-xs">
                <div className="p-3.5 rounded-xl bg-surfaceSoft border border-borderSoft space-y-1.5">
                  <div className="flex items-center justify-between">
                    <strong className="text-sm text-strong">{selectedAssist.type}</strong>
                    <TagBadge tone={toneForStatus(selectedAssist.status)}>{selectedAssist.status}</TagBadge>
                  </div>
                  <div className="text-body">{selectedAssist.description}</div>
                  <div className="text-muted">
                    Area: {selectedAssist.area} · Preferred: {selectedAssist.preferredTime}
                  </div>
                  {selectedAssist.matchedProviderName && (
                    <div className="text-info font-semibold">Provider: {selectedAssist.matchedProviderName}</div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-strong">Status Stepper</div>
                  <div className="flex flex-wrap gap-1.5">
                    {ASSIST_STEPS.map((st, idx) => {
                      const activeIdx = ASSIST_STEPS.indexOf(selectedAssist.status);
                      const reached = activeIdx >= idx;
                      return (
                        <span
                          key={st}
                          className={`px-2.5 py-1 rounded-lg border font-semibold ${
                            reached ? 'bg-info-light border-info-border text-info' : 'bg-surfaceSoft border-borderSoft text-muted'
                          }`}
                        >
                          {st}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {selectedAssist.status !== 'Completed' && selectedAssist.status !== 'Cancelled' && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="info"
                      onClick={() => {
                        const idx = ASSIST_STEPS.indexOf(selectedAssist.status);
                        const next = ASSIST_STEPS[Math.min(ASSIST_STEPS.length - 1, Math.max(1, idx + 1))];
                        advanceAssistanceStatus(selectedAssist.id, next, `Simulated progress: ${next}`, 'Provider Desk');
                      }}
                    >
                      Advance Simulated Status
                    </Button>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="font-bold text-strong">Timeline History</div>
                  {selectedAssist.timeline.map((item, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-surfaceSoft border border-borderSoft flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-strong">{item.status}</div>
                        <div className="text-muted">{item.note}</div>
                      </div>
                      <span className="text-[10px] text-muted tabular-nums shrink-0">
                        {new Date(item.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* COMMUNITY HELP TASK DETAIL */}
            {selectedTask && (
              <div className="space-y-4 text-xs">
                {confettiTaskId === selectedTask.id && (
                  <div className="p-3.5 rounded-xl bg-care-light border border-care text-care font-bold flex items-center gap-2 animate-pulse">
                    <Sparkles className="w-5 h-5" />
                    <span>Task Confirmed &amp; Rated! Volunteer badge progress upgraded.</span>
                  </div>
                )}

                <div className="p-3.5 rounded-xl bg-surfaceSoft border border-borderSoft space-y-1.5">
                  <div className="flex items-center justify-between">
                    <strong className="text-sm text-strong">{selectedTask.category}</strong>
                    <TagBadge tone={toneForStatus(selectedTask.status)}>{selectedTask.status}</TagBadge>
                  </div>
                  <div className="text-body">{selectedTask.description}</div>
                  <div className="text-muted">
                    Area: {selectedTask.area} · {selectedTask.dateTime}
                  </div>
                  {selectedTask.assignedVolunteerName && (
                    <div className="text-care font-semibold">
                      Assigned Volunteer: {selectedTask.assignedVolunteerName}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {TASK_STEPS.map((st, idx) => {
                    const activeIdx = TASK_STEPS.indexOf(selectedTask.status);
                    const reached = activeIdx >= idx;
                    return (
                      <span
                        key={st}
                        className={`px-2.5 py-1 rounded-lg border font-semibold ${
                          reached ? 'bg-care-light border-care-border text-care' : 'bg-surfaceSoft border-borderSoft text-muted'
                        }`}
                      >
                        {st}
                      </span>
                    );
                  })}
                </div>

                {/* Requester Confirmation & Rating */}
                {selectedTask.ratingGiven ? (
                  <div className="p-3 rounded-xl bg-care-light border border-care-border text-care font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirmed by requester · Rated {selectedTask.ratingGiven}★</span>
                  </div>
                ) : (
                  selectedTask.assignedVolunteerId && (
                    <div className="p-3.5 rounded-xl bg-surfaceSoft border border-borderSoft space-y-2.5">
                      <div className="font-bold text-strong">Requester Confirmation &amp; Rating</div>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRatingDraft(star)}
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              ratingDraft >= star
                                ? 'bg-warning-light border-warning text-warning'
                                : 'bg-surface border-borderSoft text-muted'
                            }`}
                          >
                            <Star className="w-4 h-4 fill-current" />
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={feedbackDraft}
                        onChange={(e) => setFeedbackDraft(e.target.value)}
                        placeholder="Optional thank-you note..."
                        className="w-full px-3 py-2 rounded-lg bg-surface border border-borderSoft text-strong"
                      />
                      <Button
                        size="sm"
                        variant="care"
                        className="w-full"
                        onClick={() => {
                          rateAndConfirmTask(selectedTask.id, ratingDraft, feedbackDraft);
                          setConfettiTaskId(selectedTask.id);
                          setFeedbackDraft('');
                        }}
                      >
                        Confirm Completion &amp; Rate Volunteer ({ratingDraft}★)
                      </Button>
                    </div>
                  )
                )}

                <div className="space-y-2">
                  <div className="font-bold text-strong flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Updates Timeline
                  </div>
                  {selectedTask.timeline.map((item, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-surfaceSoft border border-borderSoft flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-strong">{item.status}</div>
                        <div className="text-muted">{item.note}</div>
                      </div>
                      <span className="text-[10px] text-muted tabular-nums shrink-0">
                        {new Date(item.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
