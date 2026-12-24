import type { BatchStatus, DuplicateMatchType, ReviewStatus, VerificationStatus } from '../types';

export function formatCurrency(amount: number | null | undefined, currency = 'USD'): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const batchStatusLabel: Record<BatchStatus, string> = {
  queued: 'Queued',
  processing: 'Processing',
  completed: 'Completed',
  failed: 'Failed',
};

export const verificationStatusLabel: Record<VerificationStatus, string> = {
  pending: 'Pending',
  verified: 'Verified',
  warnings: 'Warnings',
  failed: 'Failed',
};

export const reviewStatusLabel: Record<ReviewStatus, string> = {
  awaiting_review: 'Awaiting review',
  approved: 'Approved',
  rejected: 'Rejected',
  correction_requested: 'Correction requested',
};

export function duplicateMatchLabel(type: DuplicateMatchType): string {
  return type === 'exact' ? 'Exact match' : 'Potential match';
}
