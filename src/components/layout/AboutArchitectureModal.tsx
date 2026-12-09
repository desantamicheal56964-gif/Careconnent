import { Modal, TagBadge } from '../ui/Primitives';
import { getSnapshotMetadata } from '../../lib/hospitalSource';
import { Layers, Cpu, CheckCircle2, AlertTriangle } from 'lucide-react';

export function AboutArchitectureModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const meta = getSnapshotMetadata();

  const matrix = [
    { feature: 'Pune & PCMC Hospital Names, Addresses & Coordinates', status: 'Real Data', source: `OpenStreetMap Overpass (${meta.count} records) + Google Places API` },
    { feature: 'Hospital Type Classification & Missing-Hospital Reports', status: 'Real + Heuristic', source: 'OSM tags + user-reported local entries' },
    { feature: 'Travel Distance, Road Polylines & Traffic ETAs', status: 'Real / Fallback', source: 'Google Routes API & Route Matrix (Haversine fallback)' },
    { feature: 'AI Symptom Triage & Health Record Summarization', status: 'Real AI + Fallback', source: 'Server-side Gemini API + offline multilingual rule engine' },
    { feature: 'Bed Counts, ICU Availability & OPD Wait Times', status: 'Simulated', source: 'Deterministic hospital-tier model synchronized with 2D/3D bed map' },
    { feature: 'Doctor Profiles, Slots, Token Queue & Blood Stock', status: 'Demo / Simulated', source: 'Fictional MMC DEMO-xxxxx profiles & localStorage bookings' },
    { feature: 'Hospital Floor Plans, Waiting Seats & Occupancy Curve', status: 'Representative', source: 'Single-source Facility > Floor > Zone > Resource layout (or custom JSON)' },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="About SwasthPune — Architecture & Data Verification"
      subtitle="Transparent separation between real verified Pune data and simulated hospital operations"
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5 text-sm text-body">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl bg-surfaceSoft border border-borderSoft">
            <div className="text-xs text-muted">Snapshot Hospitals</div>
            <div className="text-xl font-bold text-strong tabular-nums">{meta.count}</div>
            <div className="text-[11px] text-care font-medium">Pune & PCMC Verified</div>
          </div>
          <div className="p-3 rounded-xl bg-surfaceSoft border border-borderSoft">
            <div className="text-xs text-muted">Ranking Criteria</div>
            <div className="text-xl font-bold text-strong">10 Factors</div>
            <div className="text-[11px] text-info font-medium">Including Comfort & Crowding</div>
          </div>
          <div className="p-3 rounded-xl bg-surfaceSoft border border-borderSoft">
            <div className="text-xs text-muted">Languages Supported</div>
            <div className="text-xl font-bold text-strong">EN / HI / MR</div>
            <div className="text-[11px] text-strong font-medium">Text + Voice Speech</div>
          </div>
        </div>

        <div>
          <h3 className="font-bold text-strong mb-2 flex items-center gap-2">
            <Layers className="w-4 h-4 text-info" /> Real vs Simulated Verification Table
          </h3>
          <div className="overflow-x-auto rounded-xl border border-borderSoft">
            <table className="w-full text-left text-xs">
              <thead className="bg-pageAlt text-strong">
                <tr>
                  <th className="p-2.5 font-semibold">Feature / Data Layer</th>
                  <th className="p-2.5 font-semibold">Status</th>
                  <th className="p-2.5 font-semibold">Backing Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderSoft">
                {matrix.map((row) => (
                  <tr key={row.feature} className="bg-surface">
                    <td className="p-2.5 font-medium text-strong">{row.feature}</td>
                    <td className="p-2.5">
                      <TagBadge tone={row.status.includes('Simulated') || row.status.includes('Demo') ? 'warning' : 'care'}>
                        {row.status}
                      </TagBadge>
                    </td>
                    <td className="p-2.5 text-muted">{row.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-surfaceSoft border border-borderSoft space-y-2">
          <div className="font-bold text-strong text-xs flex items-center gap-1.5">
            <Cpu className="w-4 h-4 text-care" /> Production Integration Roadmap
          </div>
          <ul className="text-xs text-muted space-y-1">
            <li className="flex items-start gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-care shrink-0 mt-0.5" />
              <span>Connect HL7 / FHIR & ABDM HFR/HPR registries for live bed telemetry and verified clinician rosters.</span>
            </li>
            <li className="flex items-start gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-care shrink-0 mt-0.5" />
              <span>Integrate Pune Municipal Corporation (PMC) & PCMC live ambulance dispatch + e-RaktKosh blood bank APIs.</span>
            </li>
          </ul>
        </div>

        <div className="flex items-start gap-2 p-3 rounded-xl bg-warning-light text-warning text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Clinical Safety Note: SwasthPune is a decision-support and navigation prototype. Always call 108/112 in emergencies and confirm critical bed/OPD availability by phone before transit.
          </span>
        </div>
      </div>
    </Modal>
  );
}
