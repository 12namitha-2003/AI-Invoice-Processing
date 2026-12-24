
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Search, Layers } from 'lucide-react';

import { Card } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table';

import {
  VerificationStatusBadge,
  ReviewStatusBadge,
} from '../components/shared/StatusBadges';

import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from '../components/shared/AsyncStates';

import { fetchInvoices } from '../services/invoiceService';
import { useApi } from '../hooks/useApi';
import { formatCurrency, formatDate } from '../lib/format';

import type { Invoice } from '../types';

const PAGE_SIZE = 10;

const verificationOptions = [
  { value: 'all', label: 'All AI classifications' },
  { value: 'pending', label: 'Pending' },
  { value: 'verified', label: 'Verified' },
  { value: 'warnings', label: 'Warnings' },
  { value: 'failed', label: 'Failed' },
];

const reviewOptions = [
  { value: 'all', label: 'All human review statuses' },
  { value: 'awaiting_review', label: 'Awaiting review' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'correction_requested', label: 'Correction requested' },
];

export default function ReviewQueuePage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [batchId, setBatchId] = useState('all');
  const [supplier, setSupplier] = useState('all');
  const [verificationStatus, setVerificationStatus] = useState('all');
  const [reviewStatus, setReviewStatus] = useState('all');

  const {
    data,
    loading,
    error,
    refetch,
  } = useApi(
    () =>
      fetchInvoices({
        page,
        pageSize: PAGE_SIZE,
        search: search || undefined,
        batchId: batchId === 'all' ? undefined : batchId,
        supplier: supplier === 'all' ? undefined : supplier,
        verificationStatus:
          verificationStatus === 'all'
            ? undefined
            : verificationStatus,
        reviewStatus:
          reviewStatus === 'all'
            ? undefined
            : reviewStatus,
      }),
    [
      page,
      search,
      batchId,
      supplier,
      verificationStatus,
      reviewStatus,
    ]
  );

  const invoices = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const supplierOptions = useMemo(() => {
    const names = new Set<string>();

    invoices.forEach((invoice) => {
      const name = invoice.supplier?.name;

      if (name) {
        names.add(name);
      }
    });

    return Array.from(names).sort();
  }, [invoices]);

  const groupedInvoices = useMemo(() => {
    const groups = new Map<string, Invoice[]>();

    invoices.forEach((invoice) => {
      const id = invoice.batchId || 'Unassigned batch';

      if (!groups.has(id)) {
        groups.set(id, []);
      }

      groups.get(id)!.push(invoice);
    });

    return Array.from(groups.entries()).sort(
      ([batchA], [batchB]) => batchA.localeCompare(batchB)
    );
  }, [invoices]);

  const resetPage = <T,>(setter: (value: T) => void) => {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  };

  return (
    <div className="space-y-6">

      {/* Page heading */}
      <div className="rounded-xl border-l-4 border-l-brand border-y border-r border-brand bg-card px-5 py-4 shadow-sm">
        <h2 className="text-xl font-semibold tracking-tight">
          Invoice review queue
        </h2>

        <p className="mt-1 text-sm text-muted-foreground">
          Invoices classified by AIVA and awaiting human review decisions.
        </p>
      </div>

      {/* Search and filters */}
      <div className="relative z-10 grid gap-3 rounded-xl border bg-background p-3 shadow-sm md:grid-cols-2 xl:grid-cols-5">

        {/* Search */}
        <div className="relative">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />

          <Input
            placeholder="Search invoice no. or supplier…"
            className="pl-9"
            value={search}
            onChange={(e) =>
              resetPage(setSearch)(e.target.value)
            }
          />
        </div>

        {/* Batch filter */}
        <Select
          value={batchId}
          onValueChange={resetPage(setBatchId)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Batch" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="all">
              All batches
            </SelectItem>

            {Array.from(
              new Set(
                invoices
                  .map((invoice) => invoice.batchId)
                  .filter(Boolean)
              )
            ).map((id) => (
              <SelectItem key={id} value={id}>
                {id}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Supplier filter */}
        <Select
          value={supplier}
          onValueChange={resetPage(setSupplier)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Supplier" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="all">
              All suppliers
            </SelectItem>

            {supplierOptions.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* AI Classification filter */}
        <Select
          value={verificationStatus}
          onValueChange={resetPage(setVerificationStatus)}
        >
          <SelectTrigger>
            <SelectValue placeholder="AI Classification" />
          </SelectTrigger>

          <SelectContent>
            {verificationOptions.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value}
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Human Review filter */}
        <Select
          value={reviewStatus}
          onValueChange={resetPage(setReviewStatus)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Human Review" />
          </SelectTrigger>

          <SelectContent>
            {reviewOptions.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value}
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

      </div>

      {/* Loading state */}
      {loading ? (
        <TableSkeleton rows={6} />

      ) : error ? (
        <ErrorState
          message={error}
          onRetry={refetch}
        />

      ) : invoices.length === 0 ? (
        <EmptyState
          icon={
            <ClipboardCheck
              className="h-6 w-6"
              aria-hidden
            />
          }
          title="No invoices have been processed"
          description="Once AIVA extracts invoices from an uploaded batch, they will appear here for review."
        />

      ) : (
        <>
          {/* Batch-wise invoice groups */}
          <div className="space-y-6">

            {groupedInvoices.map(([id, batchInvoices]) => (
              <Card
                key={id}
                className="overflow-hidden"
              >

                {/* Batch heading */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/40 px-5 py-4">

                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border bg-background">
                      <Layers className="h-4 w-4 text-muted-foreground" />
                    </div>

                    <div>
                      <h3 className="font-semibold tracking-tight">
                        {id}
                      </h3>

                      <p className="text-xs text-muted-foreground">
                        Batch ID
                      </p>
                    </div>
                  </div>

                  <div className="rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
                    {batchInvoices.length}{' '}
                    {batchInvoices.length === 1
                      ? 'invoice'
                      : 'invoices'}
                  </div>

                </div>

                {/* Batch invoice table */}
                <div className="overflow-x-auto">
                  <Table>

                    <TableHeader>
                      <TableRow>

                        <TableHead>
                          Invoice no.
                        </TableHead>

                        <TableHead>
                          Supplier
                        </TableHead>

                        <TableHead>
                          Invoice date
                        </TableHead>

                        <TableHead>
                          Total amount
                        </TableHead>

                        <TableHead>
                          AI Classification
                        </TableHead>

                        <TableHead>
                          Human Review
                        </TableHead>

                        <TableHead>
                          Action
                        </TableHead>

                      </TableRow>
                    </TableHeader>

                    <TableBody>
                      {batchInvoices.map((invoice) => (
                        <TableRow key={invoice.id}>

                          <TableCell className="font-medium">
                            {invoice.invoiceNumber ?? '—'}
                          </TableCell>

                          <TableCell className="text-sm text-muted-foreground">
                            {invoice.supplier?.name ?? '—'}
                          </TableCell>

                          <TableCell className="text-sm text-muted-foreground">
                            {formatDate(invoice.invoiceDate)}
                          </TableCell>

                          <TableCell className="text-sm font-medium">
                            {formatCurrency(
                              invoice.financials?.total,
                              invoice.financials?.currency ?? undefined
                            )}
                          </TableCell>

                          {/* AI classification */}
                          <TableCell>
                            <VerificationStatusBadge
                              status={invoice.verificationStatus}
                            />
                          </TableCell>

                          {/* Human review */}
                          <TableCell>
                            <ReviewStatusBadge
                              status={invoice.reviewStatus}
                            />
                          </TableCell>

                          {/* Review action */}
                          <TableCell>
                            <Button
                              asChild
                              size="sm"
                              variant="outline"
                            >
                              <Link
                                to={`/invoices/${encodeURIComponent(invoice.id)}`}
                              >
                                Review
                              </Link>
                            </Button>
                          </TableCell>

                        </TableRow>
                      ))}
                    </TableBody>

                  </Table>
                </div>

              </Card>
            ))}

          </div>

          {/* Pagination */}
          <div className="flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">

            <span>
              Page {page} of {totalPages} · {total} invoices
            </span>

            <div className="flex gap-2">

              <button
                className="rounded-md border px-3 py-1.5 text-sm font-medium disabled:opacity-50"
                onClick={() =>
                  setPage((current) => Math.max(1, current - 1))
                }
                disabled={page <= 1}
              >
                Previous
              </button>

              <button
                className="rounded-md border px-3 py-1.5 text-sm font-medium disabled:opacity-50"
                onClick={() =>
                  setPage((current) =>
                    Math.min(totalPages, current + 1)
                  )
                }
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
