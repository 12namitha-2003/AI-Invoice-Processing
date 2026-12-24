import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Minus,
  Plus,
  XCircle,
} from 'lucide-react';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';

import { Button } from '../components/ui/button';
import { Textarea } from '../components/ui/textarea';
import { Separator } from '../components/ui/separator';

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../components/ui/tabs';

import {
  VerificationStatusBadge,
  ReviewStatusBadge,
} from '../components/shared/StatusBadges';

import {
  ErrorState,
  LoadingState,
} from '../components/shared/AsyncStates';

import { AivaBadge } from '../components/aiva/AivaBadge';

import {
  fetchInvoice,
  fetchInvoiceVerification,
  fetchReviewHistory,
  submitReview,
} from '../services/invoiceService';

import { useApi } from '../hooks/useApi';

import {
  formatCurrency,
  formatDate,
  formatDateTime,
} from '../lib/format';

import type {
  ReviewStatus,
  ReviewSubmission,
} from '../types';


/* ============================================================
   DOCUMENT URL HELPER
   Supports absolute and relative backend URLs.
============================================================ */

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? '/api'
).replace(/\/+$/, '');

function getDocumentUrl(
  documentUrl: string | null | undefined,
  invoiceId: string,
): string {
  const fallbackUrl =
    `${API_BASE_URL}/invoices/${encodeURIComponent(invoiceId)}/document`;

  const url = documentUrl?.trim();

  if (!url) {
    return fallbackUrl;
  }

  // Already an absolute URL.
  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  // Backend returned /api/invoices/... .
  // Use the configured backend origin.
  if (url.startsWith('/api/')) {
    const backendOrigin = new URL(
      API_BASE_URL,
      window.location.origin,
    ).origin;

    return `${backendOrigin}${url}`;
  }

  // Backend returned /invoices/... .
  if (url.startsWith('/invoices/')) {
    return `${API_BASE_URL}${url}`;
  }

  return new URL(
    url,
    `${API_BASE_URL}/`,
  ).toString();
}


/* ============================================================
   FIELD COMPONENT
============================================================ */

function Field({
  label,
  value,
  mono,
}: {
  label: string;
  value: string | null | undefined;
  mono?: boolean;
}) {
  return (
    <div className="space-y-0.5">

      <p className="text-xs font-medium text-muted-foreground">
        {label}
      </p>

      <p
        className={`text-sm text-foreground ${
          mono ? 'font-mono' : ''
        }`}
      >
        {value?.trim() ? value : '—'}
      </p>

    </div>
  );
}


/* ============================================================
   MAIN INVOICE DETAIL PAGE
============================================================ */

export default function InvoiceDetailPage() {

  const { id } = useParams<{ id: string }>();

  const navigate = useNavigate();

  const [zoom, setZoom] = useState(100);

  const [comment, setComment] = useState('');

  const [submitting, setSubmitting] =
    useState<ReviewSubmission['action'] | null>(null);

  const [reviewResult, setReviewResult] =
    useState<string | null>(null);

  const [reviewError, setReviewError] =
    useState<string | null>(null);

  const [documentError, setDocumentError] =
    useState(false);


  /* ==========================================================
     API REQUESTS
  ========================================================== */

  const invoiceQ = useApi(
    () => fetchInvoice(id!),
    [id],
  );

  const verificationQ = useApi(
    () => fetchInvoiceVerification(id!),
    [id],
  );

  const historyQ = useApi(
    () => fetchReviewHistory(id!),
    [id],
  );


  /* ==========================================================
     HUMAN REVIEW SUBMISSION
  ========================================================== */

  async function handleReview(
    action: ReviewSubmission['action'],
  ) {

    if (!id) return;

    setSubmitting(action);

    setReviewError(null);

    setReviewResult(null);

    try {

      await submitReview({
        invoiceId: id,
        action,
        comment,
      });

      setReviewResult(
        'Your review decision was recorded successfully.',
      );

      setComment('');

      await Promise.all([
        invoiceQ.refetch(),
        historyQ.refetch(),
      ]);

    } catch (err) {

      setReviewError(
        err instanceof Error
          ? err.message
          : 'Review could not be submitted.',
      );

    } finally {

      setSubmitting(null);

    }
  }


  /* ==========================================================
     LOADING AND ERROR STATES
  ========================================================== */

  if (invoiceQ.loading) {
    return (
      <LoadingState label="AIVA is loading invoice details…" />
    );
  }

  if (invoiceQ.error || !invoiceQ.data) {
    return (
      <ErrorState
        message={invoiceQ.error ?? 'Invoice not found.'}
        onRetry={invoiceQ.refetch}
      />
    );
  }


  /* ==========================================================
     INVOICE DATA
  ========================================================== */

  const invoice = invoiceQ.data;

  const verification = verificationQ.data;

  // Use the URL from the backend.
  // If it is missing, construct the document endpoint.
  const documentUrl = getDocumentUrl(
    invoice.documentUrl,
    invoice.id,
  );

  const fileName = invoice.fileName ?? '';

  const isPdf = fileName.toLowerCase().endsWith('.pdf');

  const isImage =
    /\.(jpg|jpeg|png|webp)$/i.test(fileName);


  /* ==========================================================
     RENDER PAGE
  ========================================================== */

  return (

    <div className="space-y-6">


      {/* ======================================================
          INVOICE HEADER
      ====================================================== */}

      <div className="rounded-xl border-l-4 border-l-brand border-y border-r border-brand bg-card px-5 py-4 shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-3">

            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(-1)}
              aria-label="Go back"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>

            <div>

              <h2 className="text-xl font-semibold tracking-tight">
                Invoice {invoice.invoiceNumber ?? invoice.id}
              </h2>

              <p className="text-sm text-muted-foreground">
                Batch {invoice.batchId}
              </p>

            </div>

          </div>

          <div className="flex items-center gap-2">

            <VerificationStatusBadge
              status={invoice.verificationStatus}
            />

            <ReviewStatusBadge
              status={invoice.reviewStatus}
            />

          </div>

        </div>

      </div>


      {/* ======================================================
          MAIN TWO-COLUMN LAYOUT
      ====================================================== */}

      <div className="grid items-start gap-6 xl:grid-cols-2">


        {/* ==================================================
            LEFT: ORIGINAL INVOICE DOCUMENT
        ================================================== */}

        <Card className="flex min-w-0 flex-col">

          <CardHeader className="pb-3">

            <CardTitle className="text-base">
              Original document
            </CardTitle>

            <CardDescription className="truncate">
              {invoice.fileName ?? 'Invoice preview'}
            </CardDescription>

          </CardHeader>


          <CardContent className="flex flex-1 flex-col gap-3">


            {/* ZOOM CONTROLS */}

            <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2">

              <span className="text-sm text-muted-foreground">
                Zoom
              </span>

              <div className="flex items-center gap-1">

                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() =>
                    setZoom((z) => Math.max(50, z - 10))
                  }
                  aria-label="Zoom out"
                >
                  <Minus className="h-4 w-4" />
                </Button>

                <span className="w-14 text-center text-sm font-medium">
                  {zoom}%
                </span>

                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() =>
                    setZoom((z) => Math.min(200, z + 10))
                  }
                  aria-label="Zoom in"
                >
                  <Plus className="h-4 w-4" />
                </Button>

              </div>

            </div>


            {/* ORIGINAL DOCUMENT VIEWER */}

            <div className="flex min-h-[560px] flex-1 items-center justify-center overflow-auto rounded-lg border bg-muted/30 p-3">

              {documentError ? (

                /* DOCUMENT LOAD ERROR */

                <div className="flex flex-col items-center gap-3 p-6 text-center">

                  <FileText className="h-12 w-12 text-muted-foreground" />

                  <p className="text-sm font-medium">
                    Unable to load the original document.
                  </p>

                  <p className="text-xs text-muted-foreground">
                    Check that the backend document endpoint is working
                    and that the uploaded file still exists.
                  </p>

                  <a
                    href={documentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-primary underline"
                  >
                    Open original document
                  </a>

                </div>

              ) : isPdf ? (

                /* PDF PREVIEW */

                <div className="h-[560px] w-full">

                  <iframe
                    key={documentUrl}
                    src={documentUrl}
                    title={`Original invoice PDF: ${fileName}`}
                    className="h-full w-full rounded-md border bg-white"
                  />

                </div>

              ) : (

                /* IMAGE PREVIEW */

                <img
                  key={documentUrl}
                  src={documentUrl}
                  alt={`Original invoice ${fileName}`}
                  style={{
                    width: `${zoom}%`,
                    height: 'auto',
                  }}
                  className="max-w-none rounded-md bg-white shadow-sm"
                  onLoad={() => setDocumentError(false)}
                  onError={() => setDocumentError(true)}
                />

              )}

            </div>


            {/* OPEN DOCUMENT LINK */}

            <div className="flex justify-end">

              <a
                href={documentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-primary underline"
              >
                Open original document
              </a>

            </div>

            {!isPdf && !isImage && !documentError && (
              <p className="text-xs text-muted-foreground">
                Supported previews: PDF, JPG, JPEG and PNG.
              </p>
            )}

          </CardContent>

        </Card>


        {/* ==================================================
            RIGHT: EXTRACTION AND VERIFICATION
        ================================================== */}

        <div className="min-w-0 space-y-6">


          {/* ==================================================
              AIVA EXTRACTION RESULTS
          ================================================== */}

          <Card>

            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">

              <div>

                <CardTitle className="text-base">
                  AIVA Extraction Results
                </CardTitle>

                <CardDescription>
                  Data extracted by AIVA from the original document.
                </CardDescription>

              </div>

              <AivaBadge showIcon={false} />

            </CardHeader>


            <CardContent className="space-y-5">


              {invoice.extractionConfidence !== null && (
                <p className="text-xs text-muted-foreground">
                  AIVA extraction confidence:{' '}
                  {(invoice.extractionConfidence * 100).toFixed(0)}%
                </p>
              )}


              {/* INVOICE INFORMATION */}

              <div className="grid gap-4 sm:grid-cols-2">

                <Field
                  label="Invoice number"
                  value={invoice.invoiceNumber}
                  mono
                />

                <Field
                  label="Invoice date"
                  value={formatDate(invoice.invoiceDate)}
                />

                <Field
                  label="Due date"
                  value={formatDate(invoice.dueDate)}
                />

                <Field
                  label="Supplier"
                  value={invoice.supplier?.name}
                />

                <Field
                  label="Supplier tax ID"
                  value={invoice.supplier?.taxId}
                  mono
                />

                <Field
                  label="Supplier email"
                  value={invoice.supplier?.email}
                />

                <Field
                  label="Buyer"
                  value={invoice.buyer?.name}
                />

                <Field
                  label="Buyer tax ID"
                  value={invoice.buyer?.taxId}
                  mono
                />

              </div>


              <Separator />


              {/* LINE ITEMS */}

              <div>

                <p className="mb-2 text-sm font-medium text-foreground">
                  Line items
                </p>

                {!invoice.lineItems ||
                invoice.lineItems.length === 0 ? (

                  <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                    No line items were extracted for this invoice.
                  </p>

                ) : (

                  <div className="overflow-x-auto rounded-lg border">

                    <table className="w-full text-sm">

                      <thead>

                        <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">

                          <th className="px-3 py-2 font-medium">
                            Description
                          </th>

                          <th className="px-3 py-2 text-right font-medium">
                            Qty
                          </th>

                          <th className="px-3 py-2 text-right font-medium">
                            Unit price
                          </th>

                          <th className="px-3 py-2 text-right font-medium">
                            Total
                          </th>

                        </tr>

                      </thead>

                      <tbody>

                        {invoice.lineItems.map((item) => (

                          <tr
                            key={item.id}
                            className="border-b last:border-0"
                          >

                            <td className="px-3 py-2">
                              {item.description ?? '—'}
                            </td>

                            <td className="px-3 py-2 text-right">
                              {item.quantity ?? '—'}
                            </td>

                            <td className="px-3 py-2 text-right">
                              {formatCurrency(item.unitPrice)}
                            </td>

                            <td className="px-3 py-2 text-right">
                              {formatCurrency(item.lineTotal)}
                            </td>

                          </tr>

                        ))}

                      </tbody>

                    </table>

                  </div>

                )}

              </div>


              <Separator />


              {/* FINANCIAL SUMMARY */}

              <div className="grid gap-2 sm:grid-cols-2">

                <div className="flex justify-between text-sm">

                  <span className="text-muted-foreground">
                    Subtotal
                  </span>

                  <span>
                    {formatCurrency(
                      invoice.financials?.subtotal,
                      invoice.financials?.currency ?? undefined,
                    )}
                  </span>

                </div>


                <div className="flex justify-between text-sm">

                  <span className="text-muted-foreground">
                    Discount
                  </span>

                  <span>
                    {formatCurrency(
                      invoice.financials?.discount,
                      invoice.financials?.currency ?? undefined,
                    )}
                  </span>

                </div>


                <div className="flex justify-between text-sm">

                  <span className="text-muted-foreground">
                    Tax
                  </span>

                  <span>
                    {formatCurrency(
                      invoice.financials?.tax,
                      invoice.financials?.currency ?? undefined,
                    )}
                  </span>

                </div>


                <div className="flex justify-between text-sm font-semibold">

                  <span className="text-muted-foreground">
                    Total
                  </span>

                  <span>
                    {formatCurrency(
                      invoice.financials?.total,
                      invoice.financials?.currency ?? undefined,
                    )}
                  </span>

                </div>

              </div>

            </CardContent>

          </Card>


          {/* ==================================================
              AIVA VERIFICATION SUMMARY
          ================================================== */}

          <Card>

            <CardHeader className="pb-3">

              <CardTitle className="text-base">
                AIVA Verification Summary
              </CardTitle>

              <CardDescription>
                Automated checks — distinct from human review decisions below.
              </CardDescription>

            </CardHeader>


            <CardContent className="space-y-5">

              {verificationQ.loading ? (

                <p className="text-sm text-muted-foreground">
                  AIVA verification results are loading…
                </p>

              ) : verificationQ.error || !verification ? (

                <p className="text-sm text-muted-foreground">
                  Verification results are unavailable until the backend responds.
                </p>

              ) : (

                <>

                  {/* REQUIRED FIELD VALIDATION */}

                  <div>

                    <p className="mb-2 text-sm font-medium">
                      Required-field validation
                    </p>

                    {verification.requiredFieldIssues.length === 0 ? (

                      <p className="flex items-center gap-2 text-sm text-success">

                        <CheckCircle2 className="h-4 w-4" aria-hidden />

                        All required fields are present.

                      </p>

                    ) : (

                      <ul className="space-y-1.5">

                        {verification.requiredFieldIssues.map((issue, i) => (

                          <li
                            key={i}
                            className="flex items-start gap-2 text-sm"
                          >

                            {issue.severity === 'missing' ? (

                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />

                            ) : (

                              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />

                            )}

                            <span>

                              <span className="font-medium">
                                {issue.field}:
                              </span>{' '}

                              {issue.message}

                            </span>

                          </li>

                        ))}

                      </ul>

                    )}

                  </div>


                  {/* FINANCIAL CALCULATION RESULTS */}

                  <div>

                    <p className="mb-2 text-sm font-medium">
                      Financial calculation results
                    </p>

                    {verification.calculationChecks.length === 0 ? (

                      <p className="text-sm text-muted-foreground">
                        No calculation checks were returned.
                      </p>

                    ) : (

                      <ul className="space-y-1.5">

                        {verification.calculationChecks.map((check, i) => (

                          <li
                            key={i}
                            className="flex items-start gap-2 text-sm"
                          >

                            {check.matches === true ? (

                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />

                            ) : check.matches === false ? (

                              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />

                            ) : (

                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />

                            )}

                            <span>

                              {check.label}: expected{' '}

                              {formatCurrency(check.expected)}, extracted{' '}

                              {formatCurrency(check.actual)}

                            </span>

                          </li>

                        ))}

                      </ul>

                    )}

                  </div>


                  {/* MISSING FIELD WARNINGS */}

                  {verification.missingFields.length > 0 && (

                    <div>

                      <p className="mb-2 text-sm font-medium">
                        Missing-field warnings
                      </p>

                      <div className="flex flex-wrap gap-1.5">

                        {verification.missingFields.map((field) => (

                          <span
                            key={field}
                            className="rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-medium text-warning"
                          >
                            {field}
                          </span>

                        ))}

                      </div>

                    </div>

                  )}


                  {/* DUPLICATE WARNINGS */}

                  {verification.duplicateWarningIds.length > 0 && (

                    <div className="rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-sm">

                      <p className="font-medium text-warning">
                        Duplicate warning
                      </p>

                      <p className="mt-1 text-foreground">

                        AIVA flagged this invoice as a possible duplicate of{' '}

                        {verification.duplicateWarningIds.join(', ')}. See{' '}

                        <Link
                          to="/duplicates"
                          className="font-semibold underline"
                        >
                          Duplicate Detection
                        </Link>.

                      </p>

                    </div>

                  )}


                  {verification.notes && (

                    <p className="text-sm text-muted-foreground">
                      {verification.notes}
                    </p>

                  )}

                </>

              )}

            </CardContent>

          </Card>


          {/* ==================================================
              HUMAN REVIEW DECISION
          ================================================== */}

          <Card>

            <CardHeader className="pb-3">

              <CardTitle className="text-base">
                Human review decision
              </CardTitle>

              <CardDescription>
                Final approval belongs to the authorized reviewer — not to AIVA.
              </CardDescription>

            </CardHeader>


            <CardContent className="space-y-4">

              <Textarea
                placeholder="Reviewer comments…"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
              />


              <div className="flex flex-wrap gap-2">

                <Button
                  onClick={() => handleReview('approved')}
                  disabled={submitting !== null}
                  className="bg-success hover:bg-success/90 text-white"
                >
                  Approve
                </Button>

                <Button
                  variant="destructive"
                  onClick={() => handleReview('rejected')}
                  disabled={submitting !== null}
                >
                  Reject
                </Button>

                <Button
                  variant="outline"
                  onClick={() => handleReview('correction_requested')}
                  disabled={submitting !== null}
                >
                  Request correction
                </Button>

              </div>


              {submitting && (

                <p className="text-sm text-muted-foreground">
                  Submitting your decision…
                </p>

              )}


              {reviewError && (

                <p className="text-sm text-destructive">
                  {reviewError}
                </p>

              )}


              {reviewResult && (

                <p className="text-sm text-success">
                  {reviewResult}
                </p>

              )}


              <Separator />


              {/* REVIEW HISTORY */}

              <Tabs defaultValue="history">

                <TabsList>

                  <TabsTrigger value="history">
                    Review history
                  </TabsTrigger>

                </TabsList>


                <TabsContent value="history" className="pt-3">

                  {historyQ.loading ? (

                    <p className="text-sm text-muted-foreground">
                      Loading review history…
                    </p>

                  ) : !historyQ.data || historyQ.data.length === 0 ? (

                    <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                      No review decisions have been recorded for this invoice yet.
                    </p>

                  ) : (

                    <ul className="space-y-3">

                      {historyQ.data.map((entry) => (

                        <li
                          key={entry.id}
                          className="rounded-lg border px-4 py-3"
                        >

                          <div className="flex flex-wrap items-center justify-between gap-2">

                            <p className="text-sm font-medium">
                              {entry.reviewerName}
                            </p>

                            <ReviewStatusBadge
                              status={entry.action as ReviewStatus}
                            />

                          </div>


                          {entry.comment && (

                            <p className="mt-1 text-sm text-muted-foreground">
                              {entry.comment}
                            </p>

                          )}


                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatDateTime(entry.timestamp)}
                          </p>

                        </li>

                      ))}

                    </ul>

                  )}

                </TabsContent>

              </Tabs>

            </CardContent>

          </Card>

        </div>

      </div>

    </div>

  );
}