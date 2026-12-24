import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, CircleAlert, FileText, FileUp, Image, Trash2, Upload } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Progress } from '../components/ui/progress';
import { Badge } from '../components/ui/badge';
import { AivaBadge } from '../components/aiva/AivaBadge';
import { createBatch } from '../services/invoiceService';
import { formatFileSize } from '../lib/format';
import { cn } from '../lib/utils';

const ACCEPTED_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB
const MAX_TOTAL_SIZE = 200 * 1024 * 1024; // 200 MB

interface SelectedFile {
  file: File;
  id: string;
  error?: string;
}

export default function UploadBatchPage() {
  const [selected, setSelected] = useState<SelectedFile[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [createdBatchId, setCreatedBatchId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback((incoming: FileList | null) => {
    if (!incoming) return;
    setUploadError(null);
    setCreatedBatchId(null);
    setSelected((prev) => {
      const next = [...prev];
      let totalSize = prev.reduce((sum, s) => sum + s.file.size, 0);
      let totalTooLarge = false;

      for (const file of Array.from(incoming)) {
        let error: string | undefined;
        if (!ACCEPTED_TYPES.includes(file.type)) {
          error = 'Unsupported file type. PDF, PNG, JPEG or WEBP only.';
        } else if (file.size > MAX_FILE_SIZE) {
          error = 'File exceeds the 20 MB size limit.';
        } else {
          totalSize += file.size;
          if (totalSize > MAX_TOTAL_SIZE) {
            totalTooLarge = true;
            break;
          }
        }
        next.push({ file, id: `${file.name}-${file.size}-${crypto.randomUUID()}`, error });
      }
      if (totalTooLarge) {
        setUploadError('Total upload size exceeds the 200 MB batch limit.');
      }
      return next;
    });
  }, []);

  function removeFile(id: string) {
    setSelected((prev) => prev.filter((s) => s.id !== id));
  }

  const validFiles = selected.filter((s) => !s.error);
  const invalidCount = selected.length - validFiles.length;

  async function handleCreateBatch() {
    if (validFiles.length === 0) return;
    setUploading(true);
    setUploadError(null);
    setProgress(0);
    setCreatedBatchId(null);
    try {
      const batch = await createBatch(
        validFiles.map((s) => s.file),
        setProgress
      );
      setCreatedBatchId(batch?.id ?? null);
      setSelected([]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-xl border-l-4 border-l-brand border-y border-r border-brand bg-card px-5 py-4 shadow-sm">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Upload a new invoice batch</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Select PDF documents or images. AIVA will extract and verify each invoice once the batch is submitted.
          </p>
        </div>
        <div className="mt-3"><AivaBadge /></div>
      </div>

      <Card
        className={cn(
          'border-2 border-dashed transition-colors',
          dragOver && 'border-primary bg-primary/5'
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        <CardContent className="flex flex-col items-center justify-center gap-4 py-14 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <FileUp className="h-7 w-7" aria-hidden />
          </div>
          <div>
            <p className="text-base font-semibold text-foreground">Drag &amp; drop invoice files here</p>
            <p className="mt-1 text-sm text-muted-foreground">or browse to select files manually</p>
          </div>
          <Button variant="outline" onClick={() => inputRef.current?.click()} disabled={uploading}>
            <Upload className="mr-2 h-4 w-4" aria-hidden />
            Select files
          </Button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <p className="text-xs text-muted-foreground">
            Accepted: PDF, PNG, JPEG, WEBP · Up to 20 MB per file · 200 MB per batch
          </p>
        </CardContent>
      </Card>

      {selected.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">Selected files</CardTitle>
              <CardDescription>
                {validFiles.length} valid file{validFiles.length === 1 ? '' : 's'} ready
                {invalidCount > 0 && ` · ${invalidCount} will be skipped`}
              </CardDescription>
            </div>
            <Badge variant="secondary">{selected.length} total</Badge>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {selected.map(({ file, id, error }) => (
                <li key={id} className="flex items-center gap-3 py-3">
                  {file.type === 'application/pdf' ? (
                    <FileText className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                  ) : (
                    <Image className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
                    <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
                    {error && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-destructive">
                        <CircleAlert className="h-3.5 w-3.5" aria-hidden />
                        {error}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeFile(id)}
                    disabled={uploading}
                    aria-label={`Remove ${file.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {uploading && (
        <Card>
          <CardContent className="space-y-3 py-6">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Bot className="h-4 w-4 text-primary" aria-hidden />
              AIVA is receiving your batch…
            </div>
            <Progress value={progress} />
            <p className="text-xs text-muted-foreground">{progress}% uploaded</p>
          </CardContent>
        </Card>
      )}

      {uploadError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive">
          {uploadError}
        </div>
      )}

      {createdBatchId && (
        <div className="rounded-lg border border-success/30 bg-success-soft px-4 py-3 text-sm text-success">
          Batch created successfully (ID: {createdBatchId}). Track its progress on the{' '}
          <Link to="/batches/processing" className="font-semibold underline">
            Batch Processing
          </Link>{' '}
          page.
        </div>
      )}

      <div className="flex justify-end">
        <Button onClick={handleCreateBatch} disabled={validFiles.length === 0 || uploading}>
          {uploading ? 'Uploading…' : `Create batch (${validFiles.length} file${validFiles.length === 1 ? '' : 's'})`}
        </Button>
      </div>
    </div>
  );
}
