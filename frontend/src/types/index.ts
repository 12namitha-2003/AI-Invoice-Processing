export type BatchStatus =
  | 'queued'
  | 'processing'
  | 'completed'
  | 'failed';

export type VerificationStatus =
  | 'pending'
  | 'verified'
  | 'warnings'
  | 'failed';

export type ReviewStatus =
  | 'awaiting_review'
  | 'approved'
  | 'rejected'
  | 'correction_requested';

export type DuplicateMatchType =
  | 'exact'
  | 'potential';


export interface BatchProcessingAttempt {
  attemptNumber: number;
  startedAt: string;
  finishedAt: string | null;
  status: BatchStatus;
  message: string | null;
}


export interface Batch {
  id: string;
  uploadDate: string;
  invoiceCount: number;
  completedInvoices: number;
  failedInvoices: number;
  invoicesRequiringReview: number;
  status: BatchStatus;
  progressPercent: number | null;
  processingAttempts: BatchProcessingAttempt[];
}


export interface Supplier {
  name: string | null;
  address: string | null;
  taxId: string | null;
  email: string | null;
  phone: string | null;
}


export interface Buyer {
  name: string | null;
  address: string | null;
  taxId: string | null;
}


export interface LineItem {
  id: string;
  description: string | null;
  quantity: number | null;
  unitPrice: number | null;
  lineTotal: number | null;
}


export interface InvoiceFinancials {
  subtotal: number | null;
  discount: number | null;
  tax: number | null;
  total: number | null;
  currency: string | null;
}


export interface Invoice {
  id: string;
  invoiceNumber: string | null;
  supplier: Supplier | null;
  invoiceDate: string | null;
  dueDate: string | null;
  buyer: Buyer | null;
  lineItems: LineItem[] | null;
  financials: InvoiceFinancials | null;
  batchId: string;
  verificationStatus: VerificationStatus | null;
  reviewStatus: ReviewStatus | null;
  fileName: string | null;
  documentUrl: string | null;
  extractionConfidence: number | null;
}


export interface FieldValidationIssue {
  field: string;
  severity: 'missing' | 'warning' | 'error';
  message: string;
}


export interface CalculationCheck {
  label: string;
  expected: number | null;
  actual: number | null;
  matches: boolean | null;
}


export interface AivaVerificationSummary {
  requiredFieldIssues: FieldValidationIssue[];
  calculationChecks: CalculationCheck[];
  missingFields: string[];
  duplicateWarningIds: string[];
  notes: string | null;
}


export interface ReviewHistoryEntry {
  id: string;
  reviewerName: string;
  action: ReviewStatus;
  comment: string | null;
  timestamp: string;
}


export interface InvoiceSummary {
  invoiceId: string;
  invoiceNumber: string | null;
  supplierName: string | null;
  amount: number | null;
  invoiceDate: string | null;
  batchId: string | null;
}


export interface DuplicateRecord {
  id: string;
  matchType: DuplicateMatchType;
  matchingFields: string[];
  original: InvoiceSummary;
  potentialDuplicate: InvoiceSummary;
  previousBatchId: string | null;
}


export interface ReviewSubmission {
  invoiceId: string;
  action: Exclude<
    ReviewStatus,
    'awaiting_review'
  >;
  comment: string;
}


export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}


export interface DashboardOverview {
  totalBatches: number | null;
  totalInvoicesProcessed: number | null;
  completedInvoices: number | null;
  invoicesRequiringReview: number | null;
  duplicateAlerts: number | null;
  recentBatches: Batch[];
}