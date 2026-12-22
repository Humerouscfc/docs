'use client';

import { useState } from 'react';
import { Picture } from './bits';

export async function uploadImage(file: File): Promise<string> {
  const body = new FormData();
  body.set('file', file);
  const response = await fetch('/api/admin/upload', { method: 'POST', body });
  const result = await response.json().catch(() => ({ error: 'The upload failed. Try again.' }));
  if (!response.ok) throw new Error(result.error);
  return result.url;
}

export function ImageField({ name, label, value }: { name: string; label: string; value?: string | null }) {
  const [url, setUrl] = useState(value ?? '');
  const [message, setMessage] = useState('');
  return (
    <div className="field">
      {label}
      <input type="hidden" name={name} value={url} />
      {url && <span className="relative block aspect-[3/2] w-48 overflow-hidden rounded-lg bg-wash"><Picture src={url} alt="" sizes="192px" className="object-cover" /></span>}
      <input
        type="file" accept="image/*" aria-label={label} className="text-sm font-normal"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setMessage('Uploading…');
          try {
            setUrl(await uploadImage(file));
            setMessage('');
          } catch (error) {
            setMessage((error as Error).message);
          }
        }}
      />
      {url && <button type="button" className="link self-start text-sm font-normal" onClick={() => setUrl('')}>Remove image</button>}
      {message && <span role="status" className="font-normal text-bad">{message}</span>}
    </div>
  );
}
