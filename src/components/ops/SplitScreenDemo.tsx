import { Columns2, X } from 'lucide-react';
import { useOperations } from '../../context/OperationsContext';
import type { UserRole } from '../../types';
import { AppointmentsPage } from '../../pages/AppointmentsPage';
import { ProviderPortalPage } from '../../pages/ProviderPortalPage';
import { VolunteerPortalPage } from '../../pages/VolunteerPortalPage';
import { CommandCenterPage } from '../../pages/CommandCenterPage';
import { Button, TagBadge } from '../ui/Primitives';

const ROLE_OPTIONS: Array<{ id: UserRole; label: string }> = [
  { id: 'patient', label: 'Patient (Aarav Kulkarni)' },
  { id: 'provider', label: 'Provider (Ruby Hall Desk)' },
  { id: 'volunteer', label: 'Volunteer (Sneha Patil)' },
  { id: 'admin', label: 'Command Center (Admin)' },
];

function RoleCompactWorkspace({ role }: { role: UserRole }) {
  if (role === 'provider') return <ProviderPortalPage compact />;
  if (role === 'volunteer') return <VolunteerPortalPage compact />;
  if (role === 'admin') return <CommandCenterPage compact />;
  return <AppointmentsPage compact />;
}

export function SplitScreenDemo() {
  const {
    splitDemoMode,
    setSplitDemoMode,
    splitLeftRole,
    setSplitLeftRole,
    splitRightRole,
    setSplitRightRole,
  } = useOperations();

  if (!splitDemoMode) return null;

  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-5 space-y-4">
      {/* Control Bar */}
      <div className="rounded-2xl bg-nav text-nav-text border border-nav-border p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 font-bold text-sm text-on-dark">
            <Columns2 className="w-4 h-4 text-care-bright" /> Split-Screen Live Demo Mode
          </span>
          <TagBadge tone="care">Shared Live State</TagBadge>
          <span className="text-xs text-nav-muted hidden sm:inline">
            Any change on the left updates the right instantly with zero page reload.
          </span>
        </div>

        <Button
          size="sm"
          variant="secondary"
          onClick={() => setSplitDemoMode(false)}
          className="whitespace-nowrap shrink-0"
        >
          <X className="w-3.5 h-3.5" /> Exit Split-Screen
        </Button>
      </div>

      {/* Dual Panes */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        {/* Left Pane */}
        <div className="rounded-2xl bg-page border border-borderSoft shadow-sm overflow-hidden">
          <div className="bg-surface border-b border-borderSoft px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-muted uppercase tracking-wide">Left Pane</span>
            <select
              aria-label="Left pane role"
              value={splitLeftRole}
              onChange={(e) => setSplitLeftRole(e.target.value as UserRole)}
              className="px-2.5 py-1 rounded-lg bg-surfaceSoft border border-borderSoft text-xs font-semibold text-strong"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div className="max-h-[78vh] overflow-y-auto">
            <RoleCompactWorkspace role={splitLeftRole} />
          </div>
        </div>

        {/* Right Pane */}
        <div className="rounded-2xl bg-page border border-borderSoft shadow-sm overflow-hidden">
          <div className="bg-surface border-b border-borderSoft px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-muted uppercase tracking-wide">Right Pane</span>
            <select
              aria-label="Right pane role"
              value={splitRightRole}
              onChange={(e) => setSplitRightRole(e.target.value as UserRole)}
              className="px-2.5 py-1 rounded-lg bg-surfaceSoft border border-borderSoft text-xs font-semibold text-strong"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div className="max-h-[78vh] overflow-y-auto">
            <RoleCompactWorkspace role={splitRightRole} />
          </div>
        </div>
      </div>
    </div>
  );
}
