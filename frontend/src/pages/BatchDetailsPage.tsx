
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  FileText,
  FileWarning,
  Eye,
  Trash2,
  RefreshCw,
} from "lucide-react";

import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { BatchStatusBadge } from "../components/shared/StatusBadges";
import { ErrorState } from "../components/shared/AsyncStates";

import {
  fetchBatch,
  fetchBatchInvoices,
  deleteInvoice,
  getInvoiceDocumentUrl,
} from "../services/invoiceService";

import { formatDate } from "../lib/format";
import type { Batch, Invoice } from "../types";

export default function BatchDetailsPage() {
  const { batchId } = useParams<{ batchId: string }>();
  const navigate = useNavigate();

  const [batch, setBatch] = useState<Batch | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadBatchDetails = useCallback(async () => {
    if (!batchId) {
      setError("Batch ID is missing.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const [batchData, invoiceData] = await Promise.all([
        fetchBatch(batchId),
        fetchBatchInvoices(batchId),
      ]);

      setBatch(batchData);
      setInvoices(invoiceData.items);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load batch details."
      );
    } finally {
      setLoading(false);
    }
  }, [batchId]);

  useEffect(() => {
    void loadBatchDetails();
  }, [loadBatchDetails]);

  const handleDelete = async (invoice: Invoice) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${invoice.fileName || "this invoice"}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setDeletingId(invoice.id);

      await deleteInvoice(invoice.id);

      // Refresh actual batch and invoice data from backend
      await loadBatchDetails();
    } catch (err: unknown) {
      window.alert(
        err instanceof Error
          ? err.message
          : "Unable to delete the invoice."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleView = (invoice: Invoice) => {
    const documentUrl = getInvoiceDocumentUrl(invoice.id);
    window.open(documentUrl, "_blank", "noopener,noreferrer");
  };

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <RefreshCw className="mr-2 h-5 w-5 animate-spin" />
        <span className="text-sm text-muted-foreground">
          Loading batch details...
        </span>
      </div>
    );
  }

  if (error && !batch) {
    return <ErrorState message={error} onRetry={loadBatchDetails} />;
  }

  if (!batch) {
    return (
      <div className="rounded-lg border p-6 text-center">
        Batch not found.
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Button
            variant="ghost"
            className="mb-3 -ml-3"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>

          <h2 className="text-xl font-semibold tracking-tight">
            Batch details
          </h2>

          <p className="mt-1 font-mono text-sm text-muted-foreground">
            {batch.id}
          </p>
        </div>

        <BatchStatusBadge status={batch.status} />
      </div>

      {/* Batch summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">
              Total invoices
            </p>
            <p className="mt-2 text-2xl font-semibold">
              {invoices.length}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">
              Completed
            </p>
            <p className="mt-2 text-2xl font-semibold">
              {batch.completedInvoices}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">
              Failed
            </p>
            <p className="mt-2 text-2xl font-semibold">
              {batch.failedInvoices}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">
              Upload date
            </p>
            <p className="mt-2 text-sm font-semibold">
              {formatDate(batch.uploadDate)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Uploaded documents */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold">
              Uploaded documents
            </h3>
            <p className="text-sm text-muted-foreground">
              All invoice PDFs belonging to this batch.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={loadBatchDetails}
            disabled={loading}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        </div>

        {error && (
          <ErrorState message={error} onRetry={loadBatchDetails} />
        )}

        {invoices.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <FileWarning className="mb-3 h-10 w-10 text-muted-foreground" />

              <h3 className="font-semibold">
                No uploaded documents
              </h3>

              <p className="mt-1 text-sm text-muted-foreground">
                There are currently no invoices in this batch.
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="divide-y p-0">
              {invoices.map((invoice) => (
                <div
                  key={invoice.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <FileText className="h-5 w-5 text-muted-foreground" />
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {invoice.fileName || "Unnamed document"}
                      </p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        Invoice ID: {invoice.id}
                      </p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        Status: {invoice.verificationStatus || "Pending"}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleView(invoice)}
                    >
                      <Eye className="mr-2 h-4 w-4" />
                      View PDF
                    </Button>

                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDelete(invoice)}
                      disabled={deletingId === invoice.id}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      {deletingId === invoice.id
                        ? "Deleting..."
                        : "Delete"}
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

