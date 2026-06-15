'use client';

import { useRef, useState } from 'react';
import type { DocumentType } from '@prisma/client';
import type { ExtractedData } from '@/lib/ai-extractor';

interface UploadResult {
  documentId: string | null;
  fileType: DocumentType;
  filePath: string;
  extracted: ExtractedData;
}

export function UploadZone({
  fileType,
  orderId,
  label,
  onUploaded,
}: {
  fileType: DocumentType;
  orderId?: string;
  label: string;
  onUploaded: (result: UploadResult) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleFile(file: File) {
    setError(null);
    setLoading(true);
    setFileName(file.name);
    setDone(false);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('fileType', fileType);
      if (orderId) form.append('orderId', orderId);

      const res = await fetch('/api/documents/upload', { method: 'POST', body: form });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'بارگذاری ناموفق بود');

      setDone(true);
      onUploaded(json.data as UploadResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'بارگذاری ناموفق بود');
      setFileName(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <p className="mb-2 text-sm font-medium text-slate-700">{label}</p>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={loading}
        className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${
          done
            ? 'border-emerald-300 bg-emerald-50'
            : error
            ? 'border-red-300 bg-red-50'
            : 'border-slate-300 bg-slate-50 hover:border-brand hover:bg-brand-50'
        } disabled:cursor-not-allowed disabled:opacity-70`}
      >
        {loading ? (
          <span className="flex items-center gap-2 text-sm text-slate-600">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
            در حال بارگذاری و استخراج…
          </span>
        ) : done ? (
          <span className="text-sm font-medium text-emerald-700">✓ {fileName}</span>
        ) : (
          <>
            <span className="text-sm font-medium text-slate-700">برای بارگذاری کلیک کنید</span>
            <span className="mt-1 text-xs text-slate-400">PDF، PNG یا JPG (حداکثر ۱۵ مگابایت)</span>
          </>
        )}
      </button>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />
    </div>
  );
}
