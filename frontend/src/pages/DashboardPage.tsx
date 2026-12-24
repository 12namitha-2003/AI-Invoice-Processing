import { Link } from 'react-router-dom';
import { Bot, CheckCircle2, CopyX, FileStack, Files, TriangleAlert } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { StatCard } from '../components/shared/StatCard';
import { EmptyState, ErrorState, LoadingState } from '../components/shared/AsyncStates';
import { BatchStatusBadge } from '../components/shared/StatusBadges';
import { AivaBadge } from '../components/aiva/AivaBadge';
import { fetchDashboardOverview } from '../services/invoiceService';
import { useApi } from '../hooks/useApi';
import { formatDateTime } from '../lib/format';
import { Button } from '../components/ui/button';

export default function DashboardPage() {
  const { data, loading, error, refetch } = useApi(fetchDashboardOverview);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border-l-4 border-l-brand border-y border-r border-brand bg-card px-5 py-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Accounts Payable Overview</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Statistics appear here once the backend starts returning processing data.
            </p>
          </div>
          <AivaBadge />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total batches" icon={<FileStack className="h-4 w-4" />} value={data?.totalBatches ?? '—'} loading={loading} />
        <StatCard label="Invoices processed" icon={<Files className="h-4 w-4" />} value={data?.totalInvoicesProcessed ?? '—'} loading={loading} />
        <StatCard label="Completed" icon={<CheckCircle2 className="h-4 w-4" />} tone="success" value={data?.completedInvoices ?? '—'} loading={loading} />
        <StatCard label="Requiring review" icon={<TriangleAlert className="h-4 w-4" />} tone="warning" value={data?.invoicesRequiringReview ?? '—'} loading={loading} />
        <StatCard label="Duplicate alerts" icon={<CopyX className="h-4 w-4" />} tone="destructive" value={data?.duplicateAlerts ?? '—'} loading={loading} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Recent batch activity</CardTitle>
            <CardDescription>Latest batches submitted for processing.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <LoadingState label="Loading batch activity…" />
            ) : error ? (
              <ErrorState message={error} onRetry={refetch} />
            ) : !data || data.recentBatches.length === 0 ? (
              <EmptyState
                title="No batches available yet"
                description="Once a batch is uploaded, its processing activity will appear here."
                action={
                  <Button asChild size="sm">
                    <Link to="/upload">Upload your first batch</Link>
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y">
                {data.recentBatches.map((batch) => (
                  <li key={batch.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">Batch {batch.id}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(batch.uploadDate)} · {batch.invoiceCount} invoices
                      </p>
                    </div>
                    <BatchStatusBadge status={batch.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bot className="h-4 w-4 text-primary" aria-hidden />
              AIVA processing overview
            </CardTitle>
            <CardDescription>Assistant status across the invoice pipeline.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading || error ? (
              <p className="text-sm text-muted-foreground">
                {loading ? 'AIVA overview is loading…' : 'AIVA overview is unavailable until the backend responds.'}
              </p>
            ) : !data || (data.totalBatches ?? 0) === 0 ? (
              <EmptyState
                className="border-none bg-muted/40 py-10"
                icon={<Bot className="h-6 w-6" aria-hidden />}
                title="AIVA is waiting for invoice data"
                description="Upload a batch of invoices and AIVA will begin extraction and verification."
              />
            ) : (
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>{data.completedInvoices ?? 0} invoices completed verification.</li>
                <li>{data.invoicesRequiringReview ?? 0} invoices awaiting human review.</li>
                <li>{data.duplicateAlerts ?? 0} potential duplicates flagged.</li>
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
