import type { BatchStatus, DuplicateMatchType, ReviewStatus, VerificationStatus } from '../../types';
import { batchStatusLabel, duplicateMatchLabel, reviewStatusLabel, verificationStatusLabel } from '../../lib/format';
import { cn } from '../../lib/utils';
import { AlertTriangle, BadgeCheck, CheckCircle2, Clock, CopyX, HelpCircle, Loader2, ShieldAlert, ThumbsDown, XCircle } from 'lucide-react';

const base =
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset';

function iconFor(name: string) {
  switch (name) {
    case 'check':
      return <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />;
    case 'warn':
      return <AlertTriangle className="h-3.5 w-3.5" aria-hidden />;
    case 'x':
      return <XCircle className="h-3.5 w-3.5" aria-hidden />;
    case 'clock':
      return <Clock className="h-3.5 w-3.5" aria-hidden />;
    case 'loader':
      return <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />;
    case 'copyx':
      return <CopyX className="h-3.5 w-3.5" aria-hidden />;
    case 'shield':
      return <ShieldAlert className="h-3.5 w-3.5" aria-hidden />;
    case 'badge':
      return <BadgeCheck className="h-3.5 w-3.5" aria-hidden />;
    case 'down':
      return <ThumbsDown className="h-3.5 w-3.5" aria-hidden />;
    default:
      return <HelpCircle className="h-3.5 w-3.5" aria-hidden />;
  }
}

const styles = {
  blue: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  green: 'bg-success-soft text-success ring-success/30',
  amber: 'bg-warning-soft text-warning ring-warning/30',
  red: 'bg-destructive-soft text-destructive ring-destructive/30',
  gray: 'bg-muted text-muted-foreground ring-border',
} as const;

export function BatchStatusBadge({ status }: { status: BatchStatus }) {
  const map: Record<BatchStatus, { tone: keyof typeof styles; icon: string }> = {
    queued: { tone: 'gray', icon: 'clock' },
    processing: { tone: 'blue', icon: 'loader' },
    completed: { tone: 'green', icon: 'check' },
    failed: { tone: 'red', icon: 'x' },
  };
  const { tone, icon } = map[status];
  return (
    <span className={cn(base, styles[tone])}>
      {iconFor(icon)}
      {batchStatusLabel[status]}
    </span>
  );
}

export function VerificationStatusBadge({ status }: { status: VerificationStatus | null }) {
  if (!status) return <span className={cn(base, styles.gray)}>Not verified</span>;
  const map: Record<VerificationStatus, { tone: keyof typeof styles; icon: string }> = {
    pending: { tone: 'gray', icon: 'clock' },
    verified: { tone: 'green', icon: 'badge' },
    warnings: { tone: 'amber', icon: 'warn' },
    failed: { tone: 'red', icon: 'shield' },
  };
  const { tone, icon } = map[status];
  return (
    <span className={cn(base, styles[tone])}>
      {iconFor(icon)}
      {verificationStatusLabel[status]}
    </span>
  );
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus | null }) {
  if (!status) return <span className={cn(base, styles.gray)}>No review</span>;
  const map: Record<ReviewStatus, { tone: keyof typeof styles; icon: string }> = {
    awaiting_review: { tone: 'amber', icon: 'clock' },
    approved: { tone: 'green', icon: 'check' },
    rejected: { tone: 'red', icon: 'down' },
    correction_requested: { tone: 'blue', icon: 'warn' },
  };
  const { tone, icon } = map[status];
  return (
    <span className={cn(base, styles[tone])}>
      {iconFor(icon)}
      {reviewStatusLabel[status]}
    </span>
  );
}

export function DuplicateMatchBadge({ type }: { type: DuplicateMatchType }) {
  return type === 'exact' ? (
    <span className={cn(base, styles.red)}>{iconFor('copyx')}Exact match</span>
  ) : (
    <span className={cn(base, styles.amber)}>{iconFor('warn')}{duplicateMatchLabel(type)}</span>
  );
}
