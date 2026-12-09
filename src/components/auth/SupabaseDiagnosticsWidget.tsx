import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Database,
  KeyRound,
  RefreshCw,
  Server,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  SUPABASE_SCHEMA_SQL,
  type SupabaseDiagnosticOverallStatus,
  type SupabaseDiagnosticsReport,
  runSupabaseDiagnostics,
} from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { Button, Modal, TagBadge } from '../ui/Primitives';

const STATUS_META: Record<
  SupabaseDiagnosticOverallStatus,
  { label: string; tone: 'care' | 'warning' | 'emergency' | 'neutral'; summary: string }
> = {
  connected: {
    label: 'Connected & Verified',
    tone: 'care',
    summary: 'API key accepted, Auth reachable, and user_profiles + sign_in_records tables verified.',
  },
  missing_tables: {
    label: 'Tables Missing',
    tone: 'warning',
    summary: 'Supabase API key is valid, but required database tables have not been created yet.',
  },
  missing_env: {
    label: 'Env Not Configured',
    tone: 'warning',
    summary: 'Server environment does not have Supabase URL and Publishable/Anon key set.',
  },
  invalid_url: {
    label: 'Invalid URL',
    tone: 'emergency',
    summary: 'Configured Supabase URL is malformed. Expected https://<project>.supabase.co.',
  },
  invalid_key: {
    label: 'Invalid API Key',
    tone: 'emergency',
    summary: 'Supabase rejected the configured Publishable/Anon API key (401/403).',
  },
  unreachable: {
    label: 'Unreachable',
    tone: 'emergency',
    summary: 'Could not reach Supabase Auth or PostgREST endpoints within timeout.',
  },
};

function StatusIcon({ status }: { status: SupabaseDiagnosticOverallStatus }) {
  if (status === 'connected') return <CheckCircle2 className="w-4 h-4 text-care shrink-0" />;
  if (status === 'missing_tables' || status === 'missing_env') {
    return <AlertTriangle className="w-4 h-4 text-warning shrink-0" />;
  }
  return <XCircle className="w-4 h-4 text-emergency shrink-0" />;
}

export function SupabaseDiagnosticsPanel({
  report,
  checking,
  error,
  onRunCheck,
}: {
  report: SupabaseDiagnosticsReport | null;
  checking: boolean;
  error: string | null;
  onRunCheck: () => void;
}) {
  const { openAuthModal, retrySupabaseConfig } = useAuth();
  const [copiedSql, setCopiedSql] = useState(false);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const meta = report ? STATUS_META[report.overallStatus] : null;

  return (
    <div className="space-y-4 text-xs text-body">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-surfaceSoft border border-borderSoft">
        <div className="flex items-start gap-2.5 min-w-0">
          {report ? (
            <StatusIcon status={report.overallStatus} />
          ) : (
            <Activity className="w-4 h-4 text-info shrink-0 mt-0.5" />
          )}
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-strong text-sm">
                {meta ? meta.label : checking ? 'Running Live Diagnostics...' : 'Ready to Test'}
              </span>
              {meta && <TagBadge tone={meta.tone}>{report?.overallStatus.replace('_', ' ')}</TagBadge>}
            </div>
            <p className="text-muted leading-relaxed">
              {error || meta?.summary || 'Click Test Connection to verify environment variables, API keys, and database tables.'}
            </p>
            {report && (
              <div className="text-[11px] text-muted tabular-nums">
                Last checked: {new Date(report.checkedAt).toLocaleTimeString()}
              </div>
            )}
          </div>
        </div>

        <Button
          size="sm"
          variant="info"
          onClick={() => {
            void retrySupabaseConfig();
            onRunCheck();
          }}
          disabled={checking}
          className="shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
          <span>{checking ? 'Testing...' : 'Test Connection'}</span>
        </Button>
      </div>

      {report && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* 1. Environment Variables */}
          <div className="p-3 rounded-xl bg-surface border border-borderSoft space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-strong flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-info" /> Environment Secrets
              </span>
              <TagBadge tone={report.env.urlConfigured && report.env.keyConfigured ? 'care' : 'warning'}>
                {report.env.urlConfigured && report.env.keyConfigured ? 'Detected' : 'Missing'}
              </TagBadge>
            </div>
            <div className="text-[11px] text-muted space-y-0.5">
              <div>
                URL:{' '}
                <span className="text-strong font-medium">
                  {report.env.urlConfigured ? `${report.env.urlHost || 'configured'} (${report.env.urlSource})` : 'Not set'}
                </span>
              </div>
              <div>
                Key:{' '}
                <span className="text-strong font-medium">
                  {report.env.keyConfigured
                    ? `${report.env.keyFormat} (${report.env.keySource})`
                    : 'Not set'}
                </span>
              </div>
            </div>
          </div>

          {/* 2. API Key & Auth Endpoint */}
          <div className="p-3 rounded-xl bg-surface border border-borderSoft space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-strong flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-info" /> API Key &amp; Auth
              </span>
              <TagBadge
                tone={
                  report.auth.status === 'ok'
                    ? 'care'
                    : report.auth.status === 'skipped'
                    ? 'neutral'
                    : 'emergency'
                }
              >
                {report.auth.status === 'ok'
                  ? `Verified${report.auth.latencyMs !== undefined ? ` · ${report.auth.latencyMs}ms` : ''}`
                  : report.auth.status === 'invalid_key'
                  ? 'Rejected'
                  : report.auth.status}
              </TagBadge>
            </div>
            <p className="text-[11px] text-muted leading-relaxed">
              {report.auth.message}
              {report.auth.httpStatus ? ` (HTTP ${report.auth.httpStatus})` : ''}
            </p>
          </div>

          {/* 3. Database & Tables */}
          <div className="p-3 rounded-xl bg-surface border border-borderSoft space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-strong flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-care" /> Database Tables
              </span>
              <TagBadge
                tone={
                  report.database.status === 'ready'
                    ? 'care'
                    : report.database.status === 'missing_tables'
                    ? 'warning'
                    : report.database.status === 'skipped'
                    ? 'neutral'
                    : 'emergency'
                }
              >
                {report.database.status === 'ready'
                  ? `Ready${report.database.latencyMs !== undefined ? ` · ${report.database.latencyMs}ms` : ''}`
                  : report.database.status.replace('_', ' ')}
              </TagBadge>
            </div>
            <div className="text-[11px] text-muted space-y-0.5">
              <div>
                <code>user_profiles</code>:{' '}
                <strong className="text-strong">{report.database.tables.user_profiles}</strong>
              </div>
              <div>
                <code>sign_in_records</code>:{' '}
                <strong className="text-strong">{report.database.tables.sign_in_records}</strong>
              </div>
            </div>
          </div>

          {/* 4. Client SDK & Session */}
          <div className="p-3 rounded-xl bg-surface border border-borderSoft space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-strong flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-care" /> Browser Client SDK
              </span>
              <TagBadge tone={report.clientSdk.initialized ? 'care' : 'neutral'}>
                {report.clientSdk.initialized ? 'Initialized' : 'Standby'}
              </TagBadge>
            </div>
            <div className="text-[11px] text-muted space-y-0.5">
              <div>
                Active Session:{' '}
                <strong className="text-strong">
                  {report.clientSdk.hasActiveSession
                    ? report.clientSdk.sessionEmail || 'Signed in'
                    : 'None'}
                </strong>
              </div>
              <div>Persistence: Supabase Auth + RLS</div>
            </div>
          </div>
        </div>
      )}

      {report?.overallStatus === 'missing_tables' && (
        <div className="p-3 rounded-xl bg-warning-light border border-warning/40 flex flex-wrap items-center justify-between gap-2">
          <span className="text-strong font-medium">
            Copy and execute the SQL schema in your Supabase Dashboard → SQL Editor, then re-test.
          </span>
          <Button size="sm" variant="warning" onClick={() => void handleCopySql()}>
            <ClipboardCopy className="w-3.5 h-3.5" />
            <span>{copiedSql ? 'Copied SQL!' : 'Copy SQL Schema'}</span>
          </Button>
        </div>
      )}

      {report?.overallStatus === 'missing_env' && (
        <div className="p-3 rounded-xl bg-pageAlt border border-borderSoft text-muted leading-relaxed">
          Expected environment variables: <code className="text-strong">VITE_SUPABASE_URL</code> (or{' '}
          <code className="text-strong">SUPABASE_URL</code>) and{' '}
          <code className="text-strong">VITE_SUPABASE_PUBLISHABLE_KEY</code> (or{' '}
          <code className="text-strong">VITE_SUPABASE_ANON_KEY</code> /{' '}
          <code className="text-strong">SUPABASE_ANON_KEY</code>).
        </div>
      )}

      {report?.overallStatus === 'connected' && (
        <div className="flex justify-end">
          <Button size="sm" variant="care" onClick={() => openAuthModal('sign_in')}>
            Open Sign In &amp; Account Storage
          </Button>
        </div>
      )}
    </div>
  );
}

export function FooterSupabaseDiagnostics() {
  const [report, setReport] = useState<SupabaseDiagnosticsReport | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const runCheck = useCallback(async () => {
    setChecking(true);
    setError(null);
    try {
      const next = await runSupabaseDiagnostics();
      setReport(next);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Diagnostics request failed');
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void runCheck();
  }, [runCheck]);

  const badgeTone = report ? STATUS_META[report.overallStatus].tone : 'neutral';
  const badgeLabel = report ? STATUS_META[report.overallStatus].label : checking ? 'Checking...' : 'Unknown';

  return (
    <div className="border-t border-nav-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-semibold text-on-dark">
              <Database className="w-3.5 h-3.5 text-care-bright" />
              Supabase Connection Status:
            </span>
            <TagBadge tone={badgeTone}>{badgeLabel}</TagBadge>
            {report?.env.urlHost && (
              <span className="text-nav-muted font-mono text-[11px]">{report.env.urlHost}</span>
            )}
            {report?.auth.latencyMs !== undefined && (
              <span className="text-nav-muted text-[11px] tabular-nums">
                Auth {report.auth.latencyMs}ms
                {report.database.latencyMs !== undefined ? ` · DB ${report.database.latencyMs}ms` : ''}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void runCheck()}
              disabled={checking}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-nav-hover border border-nav-border text-nav-text hover:border-care-bright text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Testing...' : 'Test Connectivity'}</span>
            </button>

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-nav-hover border border-nav-border text-nav-muted hover:text-on-dark text-xs font-medium cursor-pointer"
            >
              <span>{expanded ? 'Hide Details' : 'Diagnostics'}</span>
              {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {expanded && (
          <div className="bg-surface text-body rounded-2xl border border-borderSoft p-4 shadow-xl">
            <SupabaseDiagnosticsPanel
              report={report}
              checking={checking}
              error={error}
              onRunCheck={() => void runCheck()}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function SupabaseDiagnosticsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [report, setReport] = useState<SupabaseDiagnosticsReport | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runCheck = useCallback(async () => {
    setChecking(true);
    setError(null);
    try {
      const next = await runSupabaseDiagnostics();
      setReport(next);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Diagnostics request failed');
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void runCheck();
    }
  }, [open, runCheck]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Supabase Connection Diagnostics"
      subtitle="Real-time verification of environment secrets, Auth API key, and PostgreSQL tables"
      maxWidth="max-w-2xl"
    >
      <SupabaseDiagnosticsPanel
        report={report}
        checking={checking}
        error={error}
        onRunCheck={() => void runCheck()}
      />
    </Modal>
  );
}
