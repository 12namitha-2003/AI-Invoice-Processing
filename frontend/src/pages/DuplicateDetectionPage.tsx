import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ScanSearch } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { DuplicateMatchBadge } from '../components/shared/StatusBadges';
import { EmptyState, ErrorState, TableSkeleton } from '../components/shared/AsyncStates';
import { AivaBadge } from '../components/aiva/AivaBadge';
import { fetchDuplicates } from '../services/invoiceService';
import { useApi } from '../hooks/useApi';
import { formatCurrency, formatDate } from '../lib/format';

function SideSummary({
  title,
  record,
}: {
  title: string;
  record: { invoiceNumber: string | null; supplierName: string | null; amount: number | null; invoiceDate: string | null; batchId: string | null };
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <p className="truncate text-sm font-medium text-foreground">{record.invoiceNumber ?? '—'}</p>
      <p className="truncate text-xs text-muted-foreground">
        {record.supplierName ?? 'Unknown supplier'} · {formatCurrency(record.amount)}
      </p>
      <p className="text-xs text-muted-foreground">
        {formatDate(record.invoiceDate)}
        {record.batchId ? ` · Batch ${record.batchId}` : ''}
      </p>
    </div>
  );
}

export default function DuplicateDetectionPage() {
  const { data, loading, error, refetch } = useApi(() => fetchDuplicates({ pageSize: 50 }));

  const records = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border-l-4 border-l-brand border-y border-r border-brand bg-card px-5 py-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Duplicate detection</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              AIVA compares new invoices against previous batches to surface potential duplicate payments.
            </p>
          </div>
          <AivaBadge />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : records.length === 0 ? (
        <EmptyState
          icon={<ScanSearch className="h-6 w-6" aria-hidden />}
          title="No duplicate records found"
          description="When AIVA detects invoices that resemble earlier ones, the comparison will be listed here for review."
        />
      ) : (
        <div className="grid gap-4">
          {records.map((dup) => (
            <Card key={dup.id}>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
                <div>
                  <CardTitle className="text-base">
                    <DuplicateMatchBadge type={dup.matchType} />
                  </CardTitle>
                  <CardDescription className="mt-1.5">
                    Matching fields: {dup.matchingFields.join(', ')}
                    {dup.previousBatchId ? ` · Previous batch ${dup.previousBatchId}` : ''}
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link to={`/invoices/${encodeURIComponent(dup.potentialDuplicate.invoiceId)}`}>
                    Compare invoices
                    <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="grid gap-6 sm:grid-cols-2">
                <SideSummary title="Original invoice" record={dup.original} />
                <SideSummary title="Potential duplicate" record={dup.potentialDuplicate} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
