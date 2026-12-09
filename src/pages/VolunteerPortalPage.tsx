import { useMemo, useState } from 'react';
import {
  Award,
  Car,
  CheckCircle2,
  HandHeart,
  MapPin,
  Sparkles,
  Star,
  Undo2,
} from 'lucide-react';
import { useOperations } from '../context/OperationsContext';
import { SAMPLE_PERSONAS } from '../data/sampleOperations';
import { PUNE_AREA_PRESETS } from '../lib/geo';
import type { HelpTaskStatus } from '../types';
import { Button, Card, TagBadge } from '../components/ui/Primitives';

const BADGE_TONES: Record<'Bronze' | 'Silver' | 'Gold' | 'Platinum', 'neutral' | 'info' | 'warning' | 'care'> = {
  Bronze: 'neutral',
  Silver: 'info',
  Gold: 'warning',
  Platinum: 'care',
};

export function VolunteerPortalPage({ compact = false }: { compact?: boolean }) {
  const {
    state,
    acceptHelpTask,
    updateHelpTaskProgress,
    releaseHelpTask,
    rateAndConfirmTask,
    toggleVolunteerAvailability,
  } = useOperations();

  const currentVolunteer = useMemo(
    () => state.volunteers.find((v) => v.id === SAMPLE_PERSONAS.volunteer.id) ?? state.volunteers[0],
    [state.volunteers]
  );

  const [categoryFilter, setCategoryFilter] = useState('All');
  const [areaFilter, setAreaFilter] = useState('All');
  const [urgencyFilter, setUrgencyFilter] = useState<'All' | 'Urgent' | 'Routine'>('All');
  const [matchSkillsOnly, setMatchSkillsOnly] = useState(false);

  const [progressNoteByTask, setProgressNoteByTask] = useState<Record<string, string>>({});
  const [releaseTargetId, setReleaseTargetId] = useState<string | null>(null);
  const [releaseReason, setReleaseReason] = useState('Unexpected traffic delay / schedule conflict');
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);

  const openBoardTasks = useMemo(() => {
    return state.helpTasks.filter((t) => {
      if (t.status !== 'Open' && t.status !== 'Unassigned') return false;
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (areaFilter !== 'All' && t.area !== areaFilter) return false;
      if (urgencyFilter !== 'All' && t.urgency !== urgencyFilter) return false;
      if (matchSkillsOnly && currentVolunteer && !currentVolunteer.skills.includes(t.category)) return false;
      return true;
    });
  }, [state.helpTasks, categoryFilter, areaFilter, urgencyFilter, matchSkillsOnly, currentVolunteer]);

  const myTasks = useMemo(() => {
    if (!currentVolunteer) return [];
    return state.helpTasks.filter((t) => t.assignedVolunteerId === currentVolunteer.id);
  }, [state.helpTasks, currentVolunteer]);

  const categories = useMemo(
    () => Array.from(new Set(state.helpTasks.map((t) => t.category))),
    [state.helpTasks]
  );

  const handleAdvance = (taskId: string, nextStatus: HelpTaskStatus) => {
    const note =
      progressNoteByTask[taskId]?.trim() ||
      (nextStatus === 'On the way'
        ? `${currentVolunteer.name} left from ${currentVolunteer.area}`
        : nextStatus === 'In progress'
        ? 'Arrived with requester and started task'
        : 'Task completed safely with requester');
    updateHelpTaskProgress(taskId, nextStatus, note, currentVolunteer.name);
    setProgressNoteByTask((prev) => ({ ...prev, [taskId]: '' }));
    if (nextStatus === 'Completed') {
      setCelebrationMsg(`Task #${taskId} completed! Total completed: ${currentVolunteer.tasksCompleted + 1}`);
    }
  };

  if (!currentVolunteer) return null;

  return (
    <div className={`${compact ? 'p-4' : 'max-w-7xl mx-auto px-4 sm:px-6 py-7'} space-y-5`}>
      {/* Volunteer Persona Card */}
      <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className={`${compact ? 'text-lg' : 'text-2xl'} font-bold text-strong tracking-tight flex items-center gap-2`}>
              <HandHeart className="w-5 h-5 text-care" /> Volunteer Portal — {currentVolunteer.name}
            </h1>
            <TagBadge tone={BADGE_TONES[currentVolunteer.badgeLevel]}>
              <Award className="w-3 h-3 mr-1 inline" />
              {currentVolunteer.badgeLevel} Badge · {currentVolunteer.tasksCompleted} tasks
            </TagBadge>
            <TagBadge tone="neutral">Sample data / Simulated action</TagBadge>
          </div>
          <div className="text-xs text-muted flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-info" /> {currentVolunteer.area}
            </span>
            <span className="flex items-center gap-1">
              <Car className="w-3.5 h-3.5 text-care" /> {currentVolunteer.hasVehicle ? 'Two-wheeler / Car available' : 'Transit & Walk'}
            </span>
            <span>Languages: {currentVolunteer.languages.join(', ')}</span>
          </div>
          <div className="flex flex-wrap gap-1 pt-1">
            {currentVolunteer.skills.map((skill) => (
              <span key={skill} className="px-2 py-0.5 rounded bg-surfaceSoft border border-borderSoft text-[11px] text-body">
                {skill}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 text-xs">
          <span className="font-semibold text-muted">My Live Availability</span>
          <div className="inline-flex rounded-xl bg-surfaceSoft border border-borderSoft p-1 gap-1">
            {(['Available', 'Busy', 'Off duty'] as const).map((avail) => (
              <button
                key={avail}
                type="button"
                onClick={() => toggleVolunteerAvailability(currentVolunteer.id, avail)}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${
                  currentVolunteer.availability === avail
                    ? avail === 'Available'
                      ? 'bg-care text-on-dark'
                      : avail === 'Busy'
                      ? 'bg-warning text-strong'
                      : 'bg-nav text-on-dark'
                    : 'text-muted hover:text-strong'
                }`}
              >
                {avail}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {celebrationMsg && (
        <div className="p-3.5 rounded-xl bg-care-light border border-care text-care text-xs font-bold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" /> {celebrationMsg}
          </span>
          <button type="button" onClick={() => setCelebrationMsg(null)} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <div className={`grid grid-cols-1 ${compact ? '' : 'lg:grid-cols-12'} gap-5 items-start`}>
        {/* Open Task Board */}
        <div className={`${compact ? '' : 'lg:col-span-7'} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-strong">
              Open Pune Task Board ({openBoardTasks.length})
            </h2>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-strong cursor-pointer">
              <input
                type="checkbox"
                checked={matchSkillsOnly}
                onChange={(e) => setMatchSkillsOnly(e.target.checked)}
                className="accent-care"
              />
              <span>Matches my skills</span>
            </label>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-surface border border-borderSoft text-strong"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-surface border border-borderSoft text-strong"
            >
              <option value="All">All Pune Areas</option>
              {PUNE_AREA_PRESETS.map((a) => (
                <option key={a.name} value={a.name}>{a.name}</option>
              ))}
            </select>
            <select
              value={urgencyFilter}
              onChange={(e) => setUrgencyFilter(e.target.value as 'All' | 'Urgent' | 'Routine')}
              className="px-2.5 py-2 rounded-lg bg-surface border border-borderSoft text-strong"
            >
              <option value="All">All Urgency</option>
              <option value="Urgent">Urgent Only</option>
              <option value="Routine">Routine Only</option>
            </select>
          </div>

          <div className="space-y-2.5">
            {openBoardTasks.map((task) => {
              const skillMatch = currentVolunteer.skills.includes(task.category);
              return (
                <Card
                  key={task.id}
                  highlighted={task.status === 'Unassigned' || task.urgency === 'Urgent'}
                  className="p-4 space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <strong className="text-sm text-strong">{task.category}</strong>
                        <TagBadge tone={task.urgency === 'Urgent' ? 'warning' : 'info'}>{task.urgency}</TagBadge>
                        {task.status === 'Unassigned' && (
                          <TagBadge tone="emergency">Overdue / Escalated</TagBadge>
                        )}
                        {skillMatch && <TagBadge tone="care">Skill Match</TagBadge>}
                      </div>
                      <div className="text-muted">
                        {task.requesterName} · {task.area} · {task.dateTime}
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant="care"
                      onClick={() => acceptHelpTask(task.id, currentVolunteer.id, currentVolunteer.name)}
                    >
                      Accept Task
                    </Button>
                  </div>

                  <p className="text-body">{task.description}</p>

                  {task.specialNeeds.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {task.specialNeeds.map((need) => (
                        <span key={need} className="px-2 py-0.5 rounded bg-surfaceSoft border border-borderSoft text-[10px] font-medium">
                          {need}
                        </span>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
            {openBoardTasks.length === 0 && (
              <Card className="p-6 text-center text-xs text-muted">
                All open tasks matching your filters have been picked up.
              </Card>
            )}
          </div>
        </div>

        {/* My Accepted / Active Tasks */}
        <div className={`${compact ? '' : 'lg:col-span-5'} space-y-3`}>
          <h2 className="text-base font-bold text-strong">
            My Active &amp; Completed Tasks ({myTasks.length})
          </h2>

          <div className="space-y-3">
            {myTasks.map((task) => (
              <Card key={task.id} className="p-4 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-strong">{task.category}</div>
                    <div className="text-muted">
                      {task.requesterName} · {task.area} · {task.contact}
                    </div>
                  </div>
                  <TagBadge tone={task.status === 'Completed' ? 'care' : 'info'}>{task.status}</TagBadge>
                </div>

                <p className="text-body">{task.description}</p>

                {task.status !== 'Completed' && (
                  <div className="space-y-2 pt-2 border-t border-borderSoft">
                    <input
                      type="text"
                      value={progressNoteByTask[task.id] ?? ''}
                      onChange={(e) =>
                        setProgressNoteByTask((prev) => ({ ...prev, [task.id]: e.target.value }))
                      }
                      placeholder="Optional timestamped update note..."
                      className="w-full px-3 py-1.5 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {task.status === 'Accepted' && (
                        <Button size="sm" variant="info" onClick={() => handleAdvance(task.id, 'On the way')}>
                          Mark On the way
                        </Button>
                      )}
                      {(task.status === 'Accepted' || task.status === 'On the way') && (
                        <Button size="sm" variant="info" onClick={() => handleAdvance(task.id, 'In progress')}>
                          Mark In progress
                        </Button>
                      )}
                      <Button size="sm" variant="care" onClick={() => handleAdvance(task.id, 'Completed')}>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Complete Task
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setReleaseTargetId(releaseTargetId === task.id ? null : task.id)
                        }
                      >
                        <Undo2 className="w-3.5 h-3.5" /> Release
                      </Button>
                    </div>

                    {releaseTargetId === task.id && (
                      <div className="p-2.5 rounded-lg bg-warning-light border border-warning/30 space-y-2">
                        <input
                          type="text"
                          value={releaseReason}
                          onChange={(e) => setReleaseReason(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded bg-surface border border-borderSoft text-strong"
                          placeholder="Reason for releasing task..."
                        />
                        <Button
                          size="sm"
                          variant="warning"
                          onClick={() => {
                            releaseHelpTask(task.id, releaseReason, currentVolunteer.name);
                            setReleaseTargetId(null);
                          }}
                        >
                          Confirm Release to Open Board
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {task.status === 'Completed' && !task.ratingGiven && (
                  <div className="pt-2 border-t border-borderSoft flex items-center justify-between gap-2">
                    <span className="text-muted">Awaiting requester rating</span>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        rateAndConfirmTask(task.id, 5, 'Verified timely support');
                        setCelebrationMsg(`Requester confirmed 5★ for "${task.category}"!`);
                      }}
                    >
                      <Star className="w-3.5 h-3.5 text-warning" /> Simulate 5★ Confirm
                    </Button>
                  </div>
                )}

                {task.ratingGiven && (
                  <div className="text-care font-semibold flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-current text-warning" />
                    Requester rated {task.ratingGiven}★ {task.feedbackNote ? `— "${task.feedbackNote}"` : ''}
                  </div>
                )}
              </Card>
            ))}

            {myTasks.length === 0 && (
              <Card className="p-5 text-center text-xs text-muted">
                Accept any task on the Open Task Board to start helping Pune families.
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
