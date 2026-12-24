
import { apiClient } from './apiClient';

import type {
  AivaVerificationSummary,
  Batch,
  DashboardOverview,
  DuplicateRecord,
  Invoice,
  PaginatedResponse,
  ReviewHistoryEntry,
  ReviewSubmission,
} from '../types';

export interface InvoiceQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  batchId?: string;
  supplier?: string;
  verificationStatus?: string;
  reviewStatus?: string;
}

export interface BatchQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value)
    ? value
    : null;
}

function normalizePaginated<T>(
  payload: unknown
): PaginatedResponse<T> {
  const record = asRecord(payload);
  const items = asArray<T>(record.items);

  return {
    items,
    total:
      typeof record.total === 'number'
        ? record.total
        : items.length,
    page:
      typeof record.page === 'number'
        ? record.page
        : 1,
    pageSize:
      typeof record.pageSize === 'number'
        ? record.pageSize
        : items.length,
  };
}

/**
 * Dashboard
 */
export async function fetchDashboardOverview(): Promise<DashboardOverview> {
  const { data } = await apiClient.get('/dashboard/overview');
  const record = asRecord(data);

  return {
    totalBatches: asNumber(record.totalBatches),
    totalInvoicesProcessed: asNumber(record.totalInvoicesProcessed),
    completedInvoices: asNumber(record.completedInvoices),
    invoicesRequiringReview: asNumber(record.invoicesRequiringReview),
    duplicateAlerts: asNumber(record.duplicateAlerts),
    recentBatches: normalizePaginated<Batch>(record).items,
  };
}

/**
 * Batches
 */
export async function fetchBatches(
  params?: BatchQueryParams
): Promise<PaginatedResponse<Batch>> {
  const { data } = await apiClient.get('/batches', {
    params,
  });

  return normalizePaginated<Batch>(data);
}

export async function fetchBatch(
  batchId: string
): Promise<Batch> {
  const { data } = await apiClient.get(
    `/batches/${encodeURIComponent(batchId)}`
  );

  return asRecord(data) as unknown as Batch;
}

/**
 * Delete an entire batch.
 */
export async function deleteBatch(
  batchId: string
): Promise<void> {
  await apiClient.delete(
    `/batches/${encodeURIComponent(batchId)}`
  );
}

/**
 * Upload — creates a batch and uploads invoice files.
 */
export async function createBatch(
  files: File[],
  onProgress?: (percent: number) => void
): Promise<Batch> {
  const formData = new FormData();

  files.forEach((file) => {
    formData.append('files', file);
  });

  const { data } = await apiClient.post(
    '/batches',
    formData,
    {
      timeout: 600000,

      headers: {
        'Content-Type': 'multipart/form-data',
      },

      onUploadProgress: (event) => {
        if (onProgress && event.total) {
          onProgress(
            Math.round(
              (event.loaded / event.total) * 100
            )
          );
        }
      },
    }
  );

  return asRecord(data) as unknown as Batch;
}

/**
 * Invoices
 */
export async function fetchInvoices(
  params?: InvoiceQueryParams
): Promise<PaginatedResponse<Invoice>> {
  const { data } = await apiClient.get('/invoices', {
    params,
  });

  return normalizePaginated<Invoice>(data);
}

/**
 * Fetch one invoice.
 * Ensures the original document URL is available to the frontend.
 */
export async function fetchInvoice(
  invoiceId: string
): Promise<Invoice> {
  const { data } = await apiClient.get(
    `/invoices/${encodeURIComponent(invoiceId)}`
  );

  const record = asRecord(data);

  return {
    ...record,
    documentUrl: getInvoiceDocumentUrl(invoiceId),
  } as unknown as Invoice;
}

/**
 * Generate the original invoice document URL.
 * Supports both PDF and image documents.
 */
export function getInvoiceDocumentUrl(
  invoiceId: string
): string {
  const baseUrl = apiClient.defaults.baseURL ?? '';

  return `${baseUrl}/invoices/${encodeURIComponent(invoiceId)}/document`;
}

/**
 * Fetch AI verification results.
 */
export async function fetchInvoiceVerification(
  invoiceId: string
): Promise<AivaVerificationSummary> {
  const { data } = await apiClient.get(
    `/invoices/${encodeURIComponent(invoiceId)}/verification`
  );

  const record = asRecord(data);

  return {
    requiredFieldIssues: asArray(record.requiredFieldIssues),
    calculationChecks: asArray(record.calculationChecks),
    missingFields: asArray(record.missingFields),
    duplicateWarningIds: asArray(record.duplicateWarningIds),
    notes:
      typeof record.notes === 'string'
        ? record.notes
        : null,
  };
}

/**
 * Review history
 */
export async function fetchReviewHistory(
  invoiceId: string
): Promise<ReviewHistoryEntry[]> {
  const { data } = await apiClient.get(
    `/invoices/${encodeURIComponent(invoiceId)}/review-history`
  );

  return asArray<ReviewHistoryEntry>(data);
}

/**
 * Review and approval
 */
export async function submitReview(
  submission: ReviewSubmission
): Promise<ReviewHistoryEntry> {
  const { data } = await apiClient.post(
    `/invoices/${encodeURIComponent(submission.invoiceId)}/review`,
    {
      action: submission.action,
      comment: submission.comment,
    }
  );

  return asRecord(data) as unknown as ReviewHistoryEntry;
}

/**
 * Duplicate detection
 */
export async function fetchDuplicates(
  params?: {
    page?: number;
    pageSize?: number;
  }
): Promise<PaginatedResponse<DuplicateRecord>> {
  const { data } = await apiClient.get('/duplicates', {
    params,
  });

  return normalizePaginated<DuplicateRecord>(data);
}

/**
 * Fetch all invoices belonging to a particular batch.
 */
export async function fetchBatchInvoices(
  batchId: string
): Promise<PaginatedResponse<Invoice>> {
  return fetchInvoices({
    batchId,
    page: 1,
    pageSize: 100,
  });
}

/**
 * Delete an individual invoice.
 */
export async function deleteInvoice(
  invoiceId: string
): Promise<void> {
  await apiClient.delete(
    `/invoices/${encodeURIComponent(invoiceId)}`
  );
}
