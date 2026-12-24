import { useState } from 'react';
import { History } from 'lucide-react';
import { Card, CardContent } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { BatchStatusBadge } from '../components/shared/StatusBadges';
import { EmptyState, ErrorState, TableSkeleton } from '../components/shared/AsyncStates';
import { fetchBatches } from '../services/invoiceService';
import { useApi } from '../hooks/useApi';
import { formatDate } from '../lib/format';
import type { BatchStatus } from '../types';

const PAGE_SIZE = 10;

const statusOptions = [
  { value: 'all', label: 'All statuses' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed' },
];

export default function BatchHistoryPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const { data, loading, error, refetch } = useApi(
    () =>
      fetchBatches({
        page,
        pageSize: PAGE_SIZE,
        search: search || undefined,
        status: status === 'all' ? undefined : (status as BatchStatus),
      }),
    [page, search, status]
  );

  const batches = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="rounded-xl border-l-4 border-l-brand border-y border-r border-brand bg-card px-5 py-4 shadow-sm">
        <h2 className="text-xl font-semibold tracking-tight">Batch history</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Previous batch records with processing and review outcomes.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          placeholder="Search by batch ID…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="sm:max-w-xs"
        />
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="sm:w-48">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            {statusOptions.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : batches.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" aria-hidden />}
          title="No batch history available yet"
          description="Completed and failed batches will be recorded here with their review decisions and processing attempts."
        />
      ) : (
        <>
          <Card className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Batch ID</TableHead>
                  <TableHead>Upload date</TableHead>
                  <TableHead>Total invoices</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Requiring review</TableHead>
                  <TableHead>Failed</TableHead>
                  <TableHead>Processing status</TableHead>
                  <TableHead>Review decisions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batches.map((batch) => (
                  <TableRow key={batch.id}>
                    <TableCell className="font-mono text-sm font-medium">{batch.id}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(batch.uploadDate)}</TableCell>
                    <TableCell className="text-sm">{batch.invoiceCount}</TableCell>
                    <TableCell className="text-sm">{batch.completedInvoices}</TableCell>
                    <TableCell className="text-sm">{batch.invoicesRequiringReview}</TableCell>
                    <TableCell className="text-sm">{batch.failedInvoices}</TableCell>
                    <TableCell>
                      <BatchStatusBadge status={batch.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {batch.processingAttempts.length > 0
                        ? `${batch.processingAttempts.length} processing attempt${batch.processingAttempts.length === 1 ? '' : 's'}`
                        : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              Page {page} of {totalPages} · {total} batches
            </span>
            <div className="flex gap-2">
              <button
                className="rounded-md border px-3 py-1.5 text-sm font-medium disabled:opacity-50"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Previous
              </button>
              <button
                className="rounded-md border px-3 py-1.5 text-sm font-medium disabled:opacity-50"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
