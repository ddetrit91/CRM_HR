'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

const SEND_MS = 5000;
const FRESH_MS = 10_000; // an older fix is not sent as if it were the present place
const SILENT_MS = 25_000;

type State = 'starting' | 'sending' | 'denied' | 'noSignal' | 'offline' | 'insecure' | 'signedOut';

// Sends this phone's GPS while the working day is open. The layout shows it only to the person being followed,
// from arrival to the end of the day, and the line on the screen always says that the place is being sent.
export default function PhoneTracker() {
  const t = useTranslations('phoneTracker');
  const router = useRouter();
  const [state, setState] = useState<State>('starting');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!window.isSecureContext || !navigator.geolocation) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState('insecure');
      return;
    }
    let alive = true;
    let stopped = false;
    let busy = false;
    let fix: { lat: number; lon: number; accuracy: number; got: number } | null = null;
    let lastFix = Date.now();

    const onFix = (p: GeolocationPosition) => {
      lastFix = Date.now();
      fix = { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy, got: lastFix };
    };
    const onError = (e: GeolocationPositionError) => {
      if (!alive || e.code !== e.PERMISSION_DENIED) return; // no signal is noticed by the clock below
      stopped = true;
      setState('denied');
    };
    const options = { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 };
    const watch = navigator.geolocation.watchPosition(onFix, onError, options);

    const send = async () => {
      if (stopped || busy || document.hidden) return;
      const now = Date.now();
      if (!fix || now - fix.got > FRESH_MS) {
        // a phone that lies still may keep quiet: ask it directly
        navigator.geolocation.getCurrentPosition(onFix, onError, options);
        if (now - lastFix > SILENT_MS) setState('noSignal');
        return;
      }
      busy = true;
      try {
        const res = await fetch('/api/positions', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ kind: 'geo', lat: fix.lat, lon: fix.lon, accuracy: fix.accuracy }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!alive) return;
        if (res.status === 401) {
          stopped = true;
          setState('signedOut');
          return;
        }
        if (res.status === 429) return; // another tab has just sent the place
        if (!res.ok) throw new Error(String(res.status));
        const { saved } = (await res.json()) as { saved: number };
        if (!alive) return;
        if (saved) setState('sending');
        else router.refresh(); // the day was closed elsewhere: the layout takes this component away
      } catch {
        if (alive) setState('offline');
      } finally {
        busy = false;
      }
    };
    const timer = setInterval(send, SEND_MS);

    // Keep the screen on: a browser sends nothing from a locked phone. The system drops the lock whenever the page is hidden.
    let lock: WakeLockSentinel | null = null;
    const keepAwake = async () => {
      if (document.hidden || stopped || (lock && !lock.released)) return;
      try {
        const got = await navigator.wakeLock.request('screen');
        if (alive) lock = got;
        else void got.release();
      } catch {
        /* not supported or battery saving: the text asks to keep the screen on */
      }
    };
    const onShow = () => {
      if (document.hidden) return;
      lastFix = Date.now();
      void keepAwake();
    };
    void keepAwake();
    document.addEventListener('visibilitychange', onShow);
    document.addEventListener('pointerdown', keepAwake);

    return () => {
      alive = false;
      navigator.geolocation.clearWatch(watch);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onShow);
      document.removeEventListener('pointerdown', keepAwake);
      void lock?.release();
    };
  }, [attempt, router]);

  const retry = () => {
    setState('starting');
    setAttempt((n) => n + 1);
  };
  const good = state === 'sending' || state === 'starting';

  return (
    <div className={`note mb-6 ${good ? '' : 'note-danger'}`} data-testid="phone-tracker" data-state={state}>
      <p role="status" className={`flex items-center gap-2 font-medium ${good ? '' : 'text-danger'}`}>
        {state === 'sending' && <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-ok" />}
        {t(`${state}.title`)}
      </p>
      <p className="text-sm text-muted">{t(`${state}.hint`)}</p>
      {state === 'denied' && <button type="button" onClick={retry} className="btn btn-ghost mt-2 text-sm">{t('retry')}</button>}
      {state === 'signedOut' && <button type="button" onClick={() => router.refresh()} className="btn btn-ghost mt-2 text-sm">{t('signIn')}</button>}
    </div>
  );
}
