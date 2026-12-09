import React, { Suspense, useMemo, useState } from 'react';
import { BedDouble, Box, CheckCircle2, Info, Layers, Upload } from 'lucide-react';
import type { FacilityLayout, FacilityResource, Hospital, PriorityCategory } from '../../types';
import { useApp } from '../../context/AppContext';
import { generateFacilityLayout } from '../../lib/layout/generator';
import {
  applySocialDistancingAndReservations,
  createReservationWindow,
  getBedCategoryLabel,
  getFloorLevelFromId,
  isBedResource,
} from '../../lib/layout/reservation';
import { Button, LoadingScreen, Modal, TagBadge } from '../ui/Primitives';
import { FloorPlan2D } from './FloorPlan2D';

const LazyHospital3DScene = React.lazy(() =>
  import('./Hospital3DScene').then((m) => ({ default: m.Hospital3DScene }))
);

interface SelectedResourceItem {
  id: string;
  label: string;
  isBed: boolean;
  bedType?: string;
  floorName?: string;
}

interface HospitalTourPanelProps {
  hospital: Hospital;
  selectionMode?: 'seat-only' | 'bed-only' | 'explore';
  initialFloorLevel?: number;
  selectedSeatIds?: string[];
  onSeatsConfirmed?: (
    seatIds: string[],
    seatLabels: string[],
    priority: PriorityCategory,
    partySize: number,
    meta?: { isBed: boolean; bedType?: string; floorName?: string }
  ) => void;
}

export function HospitalTourPanel({
  hospital,
  selectionMode = 'explore',
  initialFloorLevel,
  selectedSeatIds: externalSelectedIds,
  onSeatsConfirmed,
}: HospitalTourPanelProps) {
  const {
    surgeMode,
    seatReservations,
    addSeatReservation,
    addAppointment,
    appointments,
    customLayouts,
    uploadCustomLayout,
    pushToast,
    navigate,
    closeTourModal,
  } = useApp();

  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [activeFloorLevel, setActiveFloorLevel] = useState(
    initialFloorLevel ?? (selectionMode === 'bed-only' ? 1 : 0)
  );
  const [socialDistancing, setSocialDistancing] = useState(false);
  const [accessibleRouteOnly, setAccessibleRouteOnly] = useState(false);
  const [localSelected, setLocalSelected] = useState<SelectedResourceItem[]>([]);
  const [adminOpen, setAdminOpen] = useState(false);
  const [jsonInput, setJsonInput] = useState('');

  const selectedIds = externalSelectedIds ?? localSelected.map((s) => s.id);

  const rawLayout: FacilityLayout = useMemo(() => {
    if (customLayouts[hospital.id]) return customLayouts[hospital.id];
    return generateFacilityLayout(hospital, surgeMode);
  }, [customLayouts, hospital, surgeMode]);

  const liveLayout = useMemo(
    () => applySocialDistancingAndReservations(rawLayout, seatReservations, socialDistancing, selectedIds),
    [rawLayout, seatReservations, socialDistancing, selectedIds]
  );

  const resolveFloorName = (floorId: string) =>
    liveLayout.floors.find((f) => f.id === floorId)?.name ?? 'Hospital Wing';

  const handleToggleSelectResource = (res: FacilityResource) => {
    const isBed = isBedResource(res);
    const bedType = isBed ? getBedCategoryLabel(res.type) : undefined;
    const floorName = resolveFloorName(res.floorId);

    setLocalSelected((prev) => {
      const exists = prev.some((s) => s.id === res.id);
      let next: SelectedResourceItem[];
      if (exists) {
        next = prev.filter((s) => s.id !== res.id);
      } else if (isBed || selectionMode === 'bed-only') {
        // One bed at a time for clear admission booking
        next = [{ id: res.id, label: res.label, isBed: true, bedType, floorName }];
      } else {
        // Seats (keep up to 4 seats, clear beds if switching to seat)
        next = [
          ...prev.filter((p) => !p.isBed).slice(-3),
          { id: res.id, label: res.label, isBed: false, floorName },
        ];
      }

      onSeatsConfirmed?.(
        next.map((n) => n.id),
        next.map((n) => n.label),
        res.priorityCategory,
        next.length || 1,
        {
          isBed: next.some((n) => n.isBed),
          bedType: next[0]?.bedType,
          floorName: next[0]?.floorName,
        }
      );
      return next;
    });
  };

  const handleAutoAssignSeats = (seats: FacilityResource[], priority: PriorityCategory, partySize: number) => {
    const next: SelectedResourceItem[] = seats.map((s) => ({
      id: s.id,
      label: s.label,
      isBed: false,
      floorName: resolveFloorName(s.floorId),
    }));
    setLocalSelected(next);
    setActiveFloorLevel(0);
    onSeatsConfirmed?.(
      next.map((n) => n.id),
      next.map((n) => n.label),
      priority,
      partySize,
      { isBed: false, floorName: next[0]?.floorName }
    );
    pushToast({
      title: 'Best Waiting Seat Picked',
      description: `Selected ${next.map((n) => n.label).join(', ')} (${priority})`,
      tone: 'care',
    });
  };

  const handleAutoAssignBed = (res: {
    bed: FacilityResource;
    floorLevel: number;
    floorName: string;
    zoneName: string;
  }) => {
    const bedType = getBedCategoryLabel(res.bed.type);
    const next: SelectedResourceItem[] = [
      {
        id: res.bed.id,
        label: res.bed.label,
        isBed: true,
        bedType,
        floorName: res.floorName,
      },
    ];
    setLocalSelected(next);
    setActiveFloorLevel(getFloorLevelFromId(res.bed.floorId));
    onSeatsConfirmed?.(
      [res.bed.id],
      [res.bed.label],
      res.bed.priorityCategory,
      1,
      { isBed: true, bedType, floorName: res.floorName }
    );
    pushToast({
      title: 'Best Bed Found',
      description: `Bed ${res.bed.label} in ${res.zoneName}`,
      tone: 'info',
    });
  };

  const handleQuickReserveInExplore = () => {
    if (localSelected.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    const isBedSelection = localSelected.some((s) => s.isBed);
    const first = localSelected[0];

    if (isBedSelection) {
      const apptId = `bed_${Date.now()}`;
      const tokenNumber = 30 + (appointments.length % 40);
      const until = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      addSeatReservation({
        id: `sr_${Date.now()}`,
        hospitalId: hospital.id,
        seatIds: localSelected.map((s) => s.id),
        seatLabels: localSelected.map((s) => s.label),
        appointmentId: apptId,
        reservedFrom: new Date().toISOString(),
        reservedUntil: until,
        priorityCategory: 'general',
        partySize: 1,
      });
      addAppointment({
        id: apptId,
        hospitalId: hospital.id,
        hospitalName: hospital.name,
        hospitalAddress: hospital.address,
        doctorId: `admit_${hospital.id}`,
        doctorName: 'Duty Medical Officer',
        doctorSpecialty: first.bedType || 'Inpatient Ward',
        date: today,
        slotId: `bed_slot_${Date.now()}`,
        slotTime: 'Immediate / 24-Hr Hold',
        patientName: 'Patient Admission',
        patientAge: 35,
        patientPhone: '9822012345',
        reason: `${first.bedType || 'Bed'} reservation`,
        bookingForOther: false,
        teleconsult: false,
        sharedRecordIds: [],
        seatId: first.id,
        seatLabel: first.label,
        bookingKind: 'bed',
        bedType: first.bedType,
        floorName: first.floorName,
        tokenNumber,
        nowServingToken: Math.max(1, tokenNumber - 2),
        estimatedWaitMinutes: 5,
        fee: hospital.consultationFeeRange[1] * 2,
        status: 'upcoming',
        createdAt: new Date().toISOString(),
      });
      pushToast({
        title: `Bed ${first.label} Reserved`,
        description: `${first.bedType || 'Hospital Bed'} saved to My Visits with QR pass.`,
        tone: 'care',
      });
      setLocalSelected([]);
      closeTourModal();
      navigate('appointments');
      return;
    }

    const { from, until } = createReservationWindow(today, '10:30 AM');
    addSeatReservation({
      id: `sr_${Date.now()}`,
      hospitalId: hospital.id,
      seatIds: localSelected.map((s) => s.id),
      seatLabels: localSelected.map((s) => s.label),
      reservedFrom: from,
      reservedUntil: until,
      priorityCategory: 'general',
      partySize: localSelected.length,
    });
    pushToast({
      title: 'Waiting Seat Reserved',
      description: `Held ${localSelected.map((s) => s.label).join(', ')} for 1 hour.`,
      tone: 'care',
    });
    setLocalSelected([]);
  };

  const handleUploadCustom = () => {
    const res = uploadCustomLayout(hospital.id, hospital.name, jsonInput);
    if (res.ok) {
      setAdminOpen(false);
    } else {
      pushToast({ title: 'Invalid Layout JSON', description: res.error, tone: 'emergency' });
    }
  };

  const hasBedSelected = localSelected.some((s) => s.isBed);

  return (
    <div className="space-y-4">
      {/* Header Disclaimer & Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-surfaceSoft border border-borderSoft">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <TagBadge tone={liveLayout.isRepresentative ? 'info' : 'care'}>
              {liveLayout.isRepresentative ? 'Hospital Floor Plan' : liveLayout.customSourceName || 'Custom Layout'}
            </TagBadge>
            <TagBadge tone="warning">Live Demo Status</TagBadge>
          </div>
          <p className="text-xs text-muted flex items-center gap-1.5 pt-1">
            <Info className="w-3.5 h-3.5 text-info shrink-0" />
            <span>
              ICU free: {hospital.beds.icuAvailable}/{hospital.beds.icuTotal} · Ward beds free: {hospital.beds.generalAvailable}/{hospital.beds.generalTotal}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-surface border border-borderSoft rounded-xl p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer ${
                viewMode === '2d' ? 'bg-care text-on-dark' : 'text-body hover:bg-pageAlt'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> 2D Floor Plan
            </button>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer ${
                viewMode === '3d' ? 'bg-nav text-on-dark' : 'text-body hover:bg-pageAlt'
              }`}
            >
              <Box className="w-3.5 h-3.5" /> 3D View
            </button>
          </div>

          <Button size="sm" variant="secondary" onClick={() => setAdminOpen(true)}>
            <Upload className="w-3.5 h-3.5" />
            <span>Admin JSON</span>
          </Button>
        </div>
      </div>

      {/* Selected Seat or Bed Confirmation Strip */}
      {localSelected.length > 0 && selectionMode === 'explore' && (
        <div
          className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
            hasBedSelected ? 'bg-info-light border-info' : 'bg-care-light border-care-border'
          }`}
        >
          <div className={`flex items-center gap-2 font-semibold ${hasBedSelected ? 'text-info' : 'text-care'}`}>
            {hasBedSelected ? <BedDouble className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>
              {hasBedSelected
                ? `Selected Bed: ${localSelected[0].label} (${localSelected[0].bedType || 'Ward Bed'} · ${localSelected[0].floorName})`
                : `Selected Seat(s): ${localSelected.map((s) => s.label).join(', ')}`}
            </span>
          </div>
          <Button size="sm" variant={hasBedSelected ? 'info' : 'care'} onClick={handleQuickReserveInExplore}>
            {hasBedSelected ? 'Reserve This Bed & Get QR Pass' : 'Hold Selected Seat Now'}
          </Button>
        </div>
      )}

      {/* Floor tabs in 3D mode as well so users can switch between OP chairs, Ward beds, and ICU beds */}
      {viewMode === '3d' && (
        <div className="flex flex-wrap items-center gap-2">
          {liveLayout.floors.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setActiveFloorLevel(f.level)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                activeFloorLevel === f.level
                  ? 'bg-nav text-on-dark border-nav-border'
                  : 'bg-surfaceSoft text-strong border-borderSoft hover:bg-pageAlt'
              }`}
            >
              {f.name}
            </button>
          ))}
        </div>
      )}

      {/* 2D or Lazy 3D Renderer */}
      {viewMode === '2d' ? (
        <FloorPlan2D
          layout={liveLayout}
          selectedSeatIds={selectedIds}
          onToggleSelectResource={handleToggleSelectResource}
          onAutoAssignSeats={handleAutoAssignSeats}
          onAutoAssignBed={handleAutoAssignBed}
          socialDistancing={socialDistancing}
          onToggleSocialDistancing={setSocialDistancing}
          accessibleRouteOnly={accessibleRouteOnly}
          onToggleAccessibleRoute={setAccessibleRouteOnly}
          activeFloorLevel={activeFloorLevel}
          onChangeFloorLevel={setActiveFloorLevel}
          selectionMode={selectionMode}
        />
      ) : (
        <Suspense fallback={<LoadingScreen message="Loading 3D hospital view..." />}>
          <LazyHospital3DScene
            layout={liveLayout}
            activeFloorLevel={activeFloorLevel}
            selectedSeatIds={selectedIds}
            onToggleSelectResource={handleToggleSelectResource}
            onFallbackTo2D={() => setViewMode('2d')}
          />
        </Suspense>
      )}

      {/* Admin Custom Layout Upload Modal */}
      {adminOpen && (
        <Modal
          open={adminOpen}
          onClose={() => setAdminOpen(false)}
          title="Admin: Upload Custom Hospital Floor Plan JSON"
          subtitle={`Applies to ${hospital.name} in both 2D and 3D views`}
        >
          <div className="space-y-3 text-xs">
            <p className="text-muted">
              Hospital staff can paste a FacilityLayout JSON (<code className="font-mono text-strong">floors[].zones[].resources[]</code>) or click &ldquo;Load Sample&rdquo;.
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setJsonInput(
                    JSON.stringify(
                      {
                        customSourceName: `${hospital.name} Official Ground Wing`,
                        floors: rawLayout.floors.slice(0, 1),
                      },
                      null,
                      2
                    )
                  )
                }
              >
                Load Current Schema Sample
              </Button>
            </div>
            <textarea
              rows={8}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              placeholder='{"customSourceName": "Custom Wing", "floors": [...]}'
              className="w-full p-3 rounded-xl bg-surfaceSoft border border-borderSoft font-mono text-[11px] text-strong"
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setAdminOpen(false)}>
                Cancel
              </Button>
              <Button size="sm" variant="care" onClick={handleUploadCustom}>
                Apply Custom Layout
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function HospitalTourModal() {
  const { activeTourHospitalId, closeTourModal, hospitals } = useApp();
  if (!activeTourHospitalId) return null;
  const hospital = hospitals.find((h) => h.id === activeTourHospitalId);
  if (!hospital) return null;

  return (
    <Modal
      open
      onClose={closeTourModal}
      title={`${hospital.name} — Seats & Beds Map`}
      subtitle={`${hospital.area} · ${hospital.type}`}
      maxWidth="max-w-5xl"
    >
      <HospitalTourPanel hospital={hospital} />
    </Modal>
  );
}

