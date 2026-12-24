
import { useState } from 'react';

import {
  Layers,
  Trash2,
  Loader2,
} from 'lucide-react';

import { toast } from 'sonner';

import { Card } from '../components/ui/card';
import { Input } from '../components/ui/input';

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

import { Progress } from '../components/ui/progress';

import { Button } from '../components/ui/button';

import { BatchStatusBadge } from '../components/shared/StatusBadges';

import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from '../components/shared/AsyncStates';

import { AivaBadge } from '../components/aiva/AivaBadge';

import {
  fetchBatches,
  deleteBatch,
} from '../services/invoiceService';

import { useApi } from '../hooks/useApi';

import { formatDate } from '../lib/format';

import type { BatchStatus } from '../types';

const statusOptions: {
  value: string;
  label: string;
}[] = [
  {
    value: 'all',
    label: 'All statuses',
  },
  {
    value: 'queued',
    label: 'Queued',
  },
  {
    value: 'processing',
    label: 'Processing',
  },
  {
    value: 'completed',
    label: 'Completed',
  },
  {
    value: 'failed',
    label: 'Failed',
  },
];

export default function BatchProcessingPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const [deletingBatchId, setDeletingBatchId] =
    useState<string | null>(null);

  const {
    data,
    loading,
    error,
    refetch,
  } = useApi(
    () =>
      fetchBatches({
        search: search || undefined,
        status:
          status === 'all'
            ? undefined
            : (status as BatchStatus),
      }),
    [search, status]
  );

  const batches = data?.items ?? [];

  const handleDeleteBatch = async (
    batchId: string
  ) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete batch ${batchId}?\n\nThis will permanently delete the batch, all its invoices, review history, and uploaded files. This action cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setDeletingBatchId(batchId);

      await deleteBatch(batchId);

      toast.success(
        `Batch ${batchId} deleted successfully.`
      );

      await refetch();

    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to delete the batch.';

      toast.error(message);

    } finally {
      setDeletingBatchId(null);
    }
  };

  return (
    <div className="space-y-6">

      {/* Page heading */}
      <div className="rounded-xl border-l-4 border-l-brand border-y border-r border-brand bg-card px-5 py-4 shadow-sm">

        <h2 className="text-xl font-semibold tracking-tight">
          Processing monitor
        </h2>

        <p className="mt-1 text-sm text-muted-foreground">
          Live status of batches moving through the AIVA extraction pipeline.
        </p>

        <div className="mt-3">
          <AivaBadge />
        </div>

      </div>

      {/* Search and filter */}
      <div className="flex flex-col gap-3 sm:flex-row">

        <Input
          placeholder="Search by batch ID…"
          value={search}
          onChange={(e) =>
            setSearch(e.target.value)
          }
          className="sm:max-w-xs"
        />

        <Select
          value={status}
          onValueChange={setStatus}
        >

          <SelectTrigger className="sm:w-48">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>

          <SelectContent>

            {statusOptions.map((option) => (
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

        <TableSkeleton rows={4} />

      ) : error ? (

        <ErrorState
          message={error}
          onRetry={refetch}
        />

      ) : batches.length === 0 ? (

        <EmptyState
          icon={
            <Layers
              className="h-6 w-6"
              aria-hidden
            />
          }
          title="No batches are being processed"
          description="Batches appear here as soon as they are uploaded and queued for AIVA processing."
        />

      ) : (

        /* Batch table */
        <Card className="overflow-x-auto">

          <Table>

            <TableHeader>

              <TableRow>

                <TableHead>
                  Batch ID
                </TableHead>

                <TableHead>
                  Upload date
                </TableHead>

                <TableHead>
                  Invoices
                </TableHead>

                <TableHead className="min-w-[180px]">
                  Progress
                </TableHead>

                <TableHead>
                  Status
                </TableHead>

                <TableHead className="text-right">
                  Actions
                </TableHead>

              </TableRow>

            </TableHeader>

            <TableBody>

              {batches.map((batch) => (

                <TableRow key={batch.id}>

                  <TableCell className="font-mono text-sm font-medium">
                    {batch.id}
                  </TableCell>

                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(batch.uploadDate)}
                  </TableCell>

                  <TableCell className="text-sm">
                    {batch.invoiceCount}
                  </TableCell>

                  <TableCell>

                    {batch.progressPercent === null ? (

                      <span className="text-sm text-muted-foreground">
                        —
                      </span>

                    ) : (

                      <div className="space-y-1">

                        <Progress
                          value={batch.progressPercent}
                          className="h-2"
                        />

                        <p className="text-xs text-muted-foreground">
                          {batch.progressPercent}%
                        </p>

                      </div>

                    )}

                  </TableCell>

                  <TableCell>
                    <BatchStatusBadge
                      status={batch.status}
                    />
                  </TableCell>

                  {/* Delete action */}
                  <TableCell className="text-right">

                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={
                        deletingBatchId !== null
                      }
                      onClick={() =>
                        handleDeleteBatch(batch.id)
                      }
                    >

                      {deletingBatchId === batch.id ? (

                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Deleting
                        </>

                      ) : (

                        <>
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </>

                      )}

                    </Button>

                  </TableCell>

                </TableRow>

              ))}

            </TableBody>

          </Table>

        </Card>

      )}

    </div>
  );
}
