'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { regeneratePlanAction, savePlanAction } from '@/app/office-actions';
import { LIMITS, ZONE_KINDS, pad2, type ZoneKind } from '@/lib/plan-layout';
import DeskTile from './DeskTile';
import OfficeScene from './OfficeScene';
import PlanCanvas, { ZoneBox } from './PlanCanvas';

type Seat = { k: string; label: string; pc: string; x: number; y: number; employeeId: number | null };
type Zone = { k: string; kind: ZoneKind; name: string; x: number; y: number; w: number; h: number };
type Tool = 'select' | 'seat' | 'zone';
type Sel = { type: 'seat' | 'zone'; k: string } | null;
type Drag =
  | { mode: 'seat'; k: string }
  | { mode: 'move'; k: string; dx: number; dy: number }
  | { mode: 'resize'; k: string }
  | { mode: 'draw'; x0: number; y0: number }
  | null;

type Props = {
  imageUrl: string | null;
  initial: { seats: Omit<Seat, 'k'>[]; zones: Omit<Zone, 'k'>[] };
  employees: { id: number; fullName: string }[];
};

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
let counter = 0;
const newKey = () => `n${++counter}`;

export default function PlanEditor({ imageUrl, initial, employees }: Props) {
  const t = useTranslations('office');
  const tk = useTranslations('zoneKind');
  const te = useTranslations('errors');
  const router = useRouter();
  const overlay = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();

  const [seats, setSeats] = useState<Seat[]>(() => initial.seats.map((s) => ({ ...s, k: newKey() })));
  const [zones, setZones] = useState<Zone[]>(() => initial.zones.map((z) => ({ ...z, k: newKey() })));
  const [tool, setTool] = useState<Tool>('select');
  const [zoneKind, setZoneKind] = useState<ZoneKind>('kitchen');
  const [sel, setSel] = useState<Sel>(null);
  const [draft, setDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [dirty, setDirty] = useState(false);
  // the browser asks before closing a tab with an unsaved plan
  useEffect(() => {
    if (!dirty) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [dirty]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const changeSeats = (fn: (v: Seat[]) => Seat[]) => {
    setSeats(fn);
    setDirty(true);
    setMessage(null);
  };
  const changeZones = (fn: (v: Zone[]) => Zone[]) => {
    setZones(fn);
    setDirty(true);
    setMessage(null);
  };
  const patchSeat = (k: string, p: Partial<Seat>) => changeSeats((v) => v.map((s) => (s.k === k ? { ...s, ...p } : s)));
  const patchZone = (k: string, p: Partial<Zone>) => changeZones((v) => v.map((z) => (z.k === k ? { ...z, ...p } : z)));

  function point(e: React.PointerEvent) {
    const r = overlay.current!.getBoundingClientRect();
    return { x: clamp(((e.clientX - r.left) / r.width) * 100, 0, 100), y: clamp(((e.clientY - r.top) / r.height) * 100, 0, 100) };
  }

  function nextNumber() {
    const labels = new Set(seats.map((s) => s.label.toLowerCase()));
    const pcs = new Set(seats.map((s) => s.pc.toLowerCase()));
    let n = 1;
    while (labels.has(String(n)) || pcs.has(`пк-${pad2(n)}`)) n++;
    return n;
  }

  function onCanvasDown(e: React.PointerEvent) {
    const p = point(e);
    if (tool === 'seat') {
      if (seats.length >= LIMITS.seats) return setMessage({ ok: false, text: te('tooMany') });
      const n = nextNumber();
      const seat: Seat = { k: newKey(), label: String(n), pc: `ПК-${pad2(n)}`, x: p.x, y: p.y, employeeId: null };
      changeSeats((v) => [...v, seat]);
      setSel({ type: 'seat', k: seat.k });
    } else if (tool === 'zone') {
      if (zones.length >= LIMITS.zones) return setMessage({ ok: false, text: te('tooMany') });
      drag.current = { mode: 'draw', x0: p.x, y0: p.y };
      setDraft({ x: p.x, y: p.y, w: 0, h: 0 });
      e.currentTarget.setPointerCapture(e.pointerId);
    } else {
      setSel(null);
    }
  }

  function onMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const p = point(e);
    if (d.mode === 'seat') {
      changeSeats((v) => v.map((s) => (s.k === d.k ? { ...s, x: p.x, y: p.y } : s)));
    } else if (d.mode === 'draw') {
      setDraft({ x: Math.min(d.x0, p.x), y: Math.min(d.y0, p.y), w: Math.abs(p.x - d.x0), h: Math.abs(p.y - d.y0) });
    } else if (d.mode === 'move') {
      changeZones((v) =>
        v.map((z) => (z.k === d.k ? { ...z, x: clamp(p.x - d.dx, 0, 100 - z.w), y: clamp(p.y - d.dy, 0, 100 - z.h) } : z)),
      );
    } else {
      changeZones((v) =>
        v.map((z) =>
          z.k === d.k ? { ...z, w: clamp(p.x - z.x, LIMITS.minZone, 100 - z.x), h: clamp(p.y - z.y, LIMITS.minZone, 100 - z.y) } : z,
        ),
      );
    }
  }

  function onUp() {
    const d = drag.current;
    drag.current = null;
    if (d?.mode === 'draw' && draft && draft.w >= LIMITS.minZone && draft.h >= LIMITS.minZone) {
      const zone: Zone = { k: newKey(), kind: zoneKind, name: '', ...draft };
      changeZones((v) => [...v, zone]);
      setSel({ type: 'zone', k: zone.k });
    }
    setDraft(null);
  }

  function grabSeat(e: React.PointerEvent, s: Seat) {
    e.stopPropagation();
    setSel({ type: 'seat', k: s.k });
    drag.current = { mode: 'seat', k: s.k };
    surface.current!.setPointerCapture(e.pointerId);
  }

  function grabZone(e: React.PointerEvent, z: Zone, mode: 'move' | 'resize') {
    e.stopPropagation();
    setSel({ type: 'zone', k: z.k });
    const p = point(e);
    drag.current = mode === 'move' ? { mode, k: z.k, dx: p.x - z.x, dy: p.y - z.y } : { mode, k: z.k };
    surface.current!.setPointerCapture(e.pointerId);
  }

  function remove() {
    if (!sel) return;
    if (sel.type === 'seat') changeSeats((v) => v.filter((s) => s.k !== sel.k));
    else changeZones((v) => v.filter((z) => z.k !== sel.k));
    setSel(null);
  }

  function assign(seatKey: string, value: string) {
    const id = value ? Number(value) : null;
    // one person cannot sit at two desks: take them off the previous one
    changeSeats((v) =>
      v.map((s) => (s.k === seatKey ? { ...s, employeeId: id } : id !== null && s.employeeId === id ? { ...s, employeeId: null } : s)),
    );
  }

  function save() {
    const payload = JSON.stringify({
      seats: seats.map(({ label, pc, x, y, employeeId }) => ({ label, pc, x, y, employeeId })),
      zones: zones.map(({ kind, name, x, y, w, h }) => ({ kind, name, x, y, w, h })),
    });
    start(async () => {
      const r = await savePlanAction(payload);
      if (r.ok) {
        setDirty(false);
        setMessage({ ok: true, text: t('saved') });
        router.refresh();
      } else {
        setMessage({ ok: false, text: te(r.error ?? 'layoutInvalid') });
      }
    });
  }

  async function sendImage(file: File | undefined) {
    if (!file) return;
    const body = new FormData();
    body.set('image', file);
    const res = await fetch('/api/office-plan/image', { method: 'POST', body }).catch(() => null);
    if (res?.ok) {
      setMessage({ ok: true, text: t('imageSaved') });
      router.refresh();
    } else {
      const code = (await res?.json().catch(() => null))?.error;
      setMessage({ ok: false, text: te(code ?? 'uploadFailed') });
    }
    if (fileInput.current) fileInput.current.value = '';
  }

  async function removeImage() {
    const res = await fetch('/api/office-plan/image', { method: 'DELETE' }).catch(() => null);
    if (res?.ok) router.refresh();
    else setMessage({ ok: false, text: te('uploadFailed') });
  }

  function regenerate() {
    if (!window.confirm(t('generateConfirm'))) return;
    start(async () => {
      await regeneratePlanAction();
      router.refresh();
    });
  }

  const selSeat = sel?.type === 'seat' ? seats.find((s) => s.k === sel.k) : undefined;
  const selZone = sel?.type === 'zone' ? zones.find((z) => z.k === sel.k) : undefined;
  const preview = useMemo(
    () =>
      seats.map((s) => {
        const person = employees.find((p) => p.id === s.employeeId);
        return { ...s, occupant: person ? { id: person.id, fullName: person.fullName, position: '', status: 'in' as const, female: false } : null };
      }),
    [seats, employees],
  );
  const toolBtn = (id: Tool, text: string) => (
    <button
      type="button"
      aria-pressed={tool === id}
      onClick={() => setTool(id)}
      className={`rounded-[.6rem] border px-3 py-2 text-sm font-medium ${
        tool === id ? 'border-accent bg-accent text-accent-fg' : 'border-border hover:bg-surface-2'
      }`}
    >
      {text}
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-3 p-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('tools')}>
          {toolBtn('select', t('toolSelect'))}
          {toolBtn('seat', t('toolSeat'))}
          {toolBtn('zone', t('toolZone'))}
        </div>
        {tool === 'zone' && (
          <select value={zoneKind} onChange={(e) => setZoneKind(e.target.value as ZoneKind)} aria-label={t('zoneKind')} className="input !w-auto !py-1.5">
            {ZONE_KINDS.map((k) => (
              <option key={k} value={k}>{tk(k)}</option>
            ))}
          </select>
        )}
        <span className="text-sm text-muted">{t(tool === 'seat' ? 'hintSeat' : tool === 'zone' ? 'hintZone' : 'hintSelect')}</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {dirty && <span className="text-sm text-warn">{t('unsaved')}</span>}
          <button type="button" onClick={save} disabled={pending} className="btn btn-primary">{t('save')}</button>
        </div>
      </div>

      {message && (
        <p role="status" className={`text-sm ${message.ok ? 'text-ok' : 'text-danger'}`}>{message.text}</p>
      )}

      <PlanCanvas imageUrl={imageUrl} overlayRef={overlay} label={t('editTitle')}>
        <div
          ref={surface}
          className={`absolute inset-0 touch-none ${tool === 'select' ? '' : 'cursor-crosshair'}`}
          onPointerDown={onCanvasDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          {zones.map((z) => (
            <div key={z.k} onPointerDown={tool === 'select' ? (e) => grabZone(e, z, 'move') : undefined}>
              <ZoneBox zone={z} selected={sel?.k === z.k} interactive={tool === 'select'} />
              {tool === 'select' && sel?.k === z.k && (
                <span
                  onPointerDown={(e) => grabZone(e, z, 'resize')}
                  aria-label={t('resize')}
                  style={{ left: `${z.x + z.w}%`, top: `${z.y + z.h}%` }}
                  className="absolute size-4 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize rounded-sm border-2 border-accent bg-bg"
                />
              )}
            </div>
          ))}
          {draft && (
            <div
              style={{ left: `${draft.x}%`, top: `${draft.y}%`, width: `${draft.w}%`, height: `${draft.h}%` }}
              className="pointer-events-none absolute rounded-lg border-2 border-accent bg-accent/10"
            />
          )}
          {seats.map((s) => {
            const person = employees.find((p) => p.id === s.employeeId);
            return (
              <div
                key={s.k}
                data-seat={s.label}
                onPointerDown={(e) => grabSeat(e, s)}
                style={{ left: `${s.x}%`, top: `${s.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none"
              >
                <DeskTile
                  label={s.label}
                  pc={s.pc}
                  person={person ? { fullName: person.fullName, status: 'in' } : null}
                  freeText={t('free')}
                  selected={sel?.k === s.k}
                />
              </div>
            );
          })}
        </div>
      </PlanCanvas>

      <div className="card space-y-3 p-4">
        {selSeat && (
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="block text-sm">
              <span className="mb-1 block text-muted">{t('seatLabel')}</span>
              <input value={selSeat.label} maxLength={LIMITS.label} onChange={(e) => patchSeat(selSeat.k, { label: e.target.value })} className="input" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-muted">{t('seatPc')}</span>
              <input value={selSeat.pc} maxLength={LIMITS.pc} placeholder="ПК-01" onChange={(e) => patchSeat(selSeat.k, { pc: e.target.value })} className="input" />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1 block text-muted">{t('seatEmployee')}</span>
              <select value={selSeat.employeeId ?? ''} onChange={(e) => assign(selSeat.k, e.target.value)} className="input">
                <option value="">{t('noEmployee')}</option>
                {employees.map((p) => (
                  <option key={p.id} value={p.id}>{p.fullName}</option>
                ))}
              </select>
            </label>
          </div>
        )}
        {selZone && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block text-muted">{t('zoneKind')}</span>
              <select value={selZone.kind} onChange={(e) => patchZone(selZone.k, { kind: e.target.value as ZoneKind })} className="input">
                {ZONE_KINDS.map((k) => (
                  <option key={k} value={k}>{tk(k)}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-muted">{t('zoneName')}</span>
              <input value={selZone.name} maxLength={LIMITS.zoneName} placeholder={tk(selZone.kind)} onChange={(e) => patchZone(selZone.k, { name: e.target.value })} className="input" />
            </label>
          </div>
        )}
        {sel ? (
          <button type="button" onClick={remove} className="btn btn-ghost text-danger">{t('delete')}</button>
        ) : (
          <p className="text-sm text-muted">{t('selectNothing')}</p>
        )}
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => sendImage(e.target.files?.[0])}
          className="max-w-full text-sm"
          aria-label={t('uploadImage')}
        />
        {imageUrl && <button type="button" onClick={removeImage} className="btn btn-ghost">{t('removeImage')}</button>}
        <button type="button" onClick={regenerate} disabled={pending} className="btn btn-ghost sm:ml-auto">{t('generate')}</button>
        <p className="w-full text-xs text-muted">{t('imageHint')}</p>
      </div>

      {!imageUrl && (
        <div className="pt-6">
          <h2 className="heading">{t('preview')}</h2>
          <OfficeScene seats={preview} zones={zones} label={t('preview')} />
        </div>
      )}
    </div>
  );
}
