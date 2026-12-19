'use client';

import { useEffect, useRef } from 'react';

type Props = { open: boolean; title: string; text: string; yes: string; no: string; onYes: () => void; onClose: () => void };

// The browser's own dialog element: Escape closes it, focus stays inside.
export default function ConfirmDialog({ open, title, text, yes, no, onYes, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} className="dialog" aria-labelledby="confirm-title">
      <h2 id="confirm-title" className="heading">{title}</h2>
      <p className="mt-2 text-muted">{text}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" className="btn btn-ghost" onClick={onClose}>{no}</button>
        <button type="button" className="btn btn-primary" onClick={() => { onClose(); onYes(); }}>{yes}</button>
      </div>
    </dialog>
  );
}
