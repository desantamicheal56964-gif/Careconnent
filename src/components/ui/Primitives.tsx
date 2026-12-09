import React from 'react';
import { X, CheckCircle2, Info, AlertTriangle, AlertOctagon } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export type ButtonVariant = 'care' | 'emergency' | 'secondary' | 'ghost' | 'navy' | 'info' | 'warning';

export function Button({
  variant = 'care',
  size = 'md',
  className = '',
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-5 py-3.5 text-base',
  };
  const variants: Record<ButtonVariant, string> = {
    care: 'bg-care text-on-dark hover:bg-care-dark shadow-sm',
    emergency: 'bg-emergency text-on-dark hover:bg-emergency-dark shadow-sm',
    secondary: 'bg-surface text-strong border border-borderSoft hover:bg-pageAlt',
    ghost: 'bg-transparent text-body hover:bg-pageAlt',
    navy: 'bg-nav text-on-dark hover:bg-nav-hover shadow-sm',
    info: 'bg-info text-on-dark hover:opacity-90 shadow-sm',
    warning: 'bg-warning text-on-dark hover:opacity-90 shadow-sm',
  };

  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Card({
  children,
  className = '',
  highlighted = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { highlighted?: boolean }) {
  return (
    <div
      className={`bg-surface rounded-2xl border transition-all ${
        highlighted ? 'border-care-bright shadow-best' : 'border-borderSoft shadow-card'
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function TagBadge({
  tone = 'info',
  children,
  className = '',
}: {
  tone?: 'care' | 'emergency' | 'info' | 'warning' | 'neutral' | 'navy';
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    care: 'bg-care-light text-care border border-care-border',
    emergency: 'bg-emergency-light text-emergency border border-emergency-border',
    info: 'bg-info-light text-info border border-borderSoft',
    warning: 'bg-warning-light text-warning border border-warning/30',
    neutral: 'bg-surfaceSoft text-muted border border-borderSoft',
    navy: 'bg-nav text-on-dark border border-nav-border',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold tracking-tight ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function MatchScoreRing({
  score,
  size = 56,
  label = 'Match',
}: {
  score: number;
  size?: number;
  label?: string;
}) {
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 78 ? 'var(--care)' : clamped >= 55 ? 'var(--info)' : 'var(--warning)';

  return (
    <div className="relative inline-flex flex-col items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-label={`${label}: ${clamped} out of 100`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border-soft)"
          strokeWidth={4}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={4}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="text-sm font-bold text-strong tabular-nums">{clamped}</span>
        <span className="text-[9px] uppercase tracking-wider text-muted">{label}</span>
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-nav/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] flex flex-col bg-surface rounded-2xl border border-borderSoft shadow-2xl overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-borderSoft bg-surfaceSoft">
          <div>
            <h2 className="text-lg font-bold text-strong">{title}</h2>
            {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-muted hover:text-strong hover:bg-pageAlt cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="bg-surface rounded-2xl border border-borderSoft p-4 space-y-3">
      <div className="h-5 w-2/3 rounded skeleton-shimmer" />
      <div className="h-4 w-1/2 rounded skeleton-shimmer" />
      <div className="flex gap-2">
        <div className="h-6 w-20 rounded skeleton-shimmer" />
        <div className="h-6 w-24 rounded skeleton-shimmer" />
      </div>
      <div className="h-9 w-full rounded-xl skeleton-shimmer" />
    </div>
  );
}

export function LoadingScreen({ message = 'Loading Pune healthcare network...' }: { message?: string }) {
  return (
    <div className="min-h-[260px] flex flex-col items-center justify-center p-8 text-center">
      <svg width="160" height="48" viewBox="0 0 160 48" className="mb-3" aria-hidden="true">
        <path
          d="M0 24 L35 24 L46 10 L58 40 L72 6 L84 36 L94 24 L160 24"
          fill="none"
          stroke="var(--care)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="ecg-path"
        />
      </svg>
      <p className="text-sm font-medium text-strong">{message}</p>
    </div>
  );
}

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  const icons = {
    care: <CheckCircle2 className="w-5 h-5 text-care shrink-0" />,
    info: <Info className="w-5 h-5 text-info shrink-0" />,
    warning: <AlertTriangle className="w-5 h-5 text-warning shrink-0" />,
    emergency: <AlertOctagon className="w-5 h-5 text-emergency shrink-0" />,
  };

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl bg-surface border border-borderSoft shadow-xl"
          role="status"
        >
          {icons[toast.tone]}
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold text-strong">{toast.title}</div>
            {toast.description && <div className="text-xs text-muted mt-0.5">{toast.description}</div>}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-muted hover:text-strong cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
