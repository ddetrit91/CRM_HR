'use client';

import { useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring, useTransform } from 'motion/react';
import { chapterAt, clockText, isDark, litDesks, minuteAt } from '@/lib/example-day';
import OfficeScene, { type SceneSeat, type SceneZone } from './OfficeScene';
import { Layer, Stage } from './Parallax';

// One day of an invented office, played by scrolling: people come, light up their desks, have lunch and leave.
export default function OfficeDay({ seats, zones, label }: { seats: SceneSeat[]; zones: SceneZone[]; label: string }) {
  const t = useTranslations('day');
  const track = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.0005 });
  const [minute, setMinute] = useState(minuteAt(0));
  useMotionValueEvent(p, 'change', (v) => setMinute(minuteAt(v)));

  const lit = litDesks(minute).join();
  const dark = isDark(minute);
  const chapter = chapterAt(minute);
  const now = useMemo<SceneSeat[]>(() => {
    const on = lit.split(',');
    return seats.map((s, i) => ({ ...s, occupant: s.occupant && { ...s.occupant, status: on[i] === 'true' ? 'in' : 'off' } }));
  }, [seats, lit]);

  // nearer things travel further
  const sceneY = useTransform(p, [0, 1], ['7%', '1%']);
  const sceneScale = useTransform(p, [0, 0.5, 1], [0.92, 1.02, 0.96]);
  const clockY = useTransform(p, [0, 1], ['0%', '16%']);
  const sunX = useTransform(p, [0, 1], ['4%', '86%']);
  const sunY = useTransform(p, [0, 0.5, 1], ['20%', '3%', '22%']);

  return (
    <div ref={track} className="day-story">
      <Stage className={`day-stage ${dark ? 'dark' : 'light'}`}>
        <div aria-hidden className="day-sky day-sky-light" />
        <div aria-hidden className="day-sky day-sky-dark" data-on={dark} />
        <motion.div aria-hidden className="day-sun" style={{ left: sunX, top: sunY }} />
        <motion.div aria-hidden className="absolute inset-x-0 top-[5%] flex justify-center" style={{ y: clockY }}>
          <Layer depth={-26}><span className="big-clock">{clockText(minute)}</span></Layer>
        </motion.div>
        <motion.div className="relative w-full" style={{ y: sceneY, scale: sceneScale }}>
          <Layer depth={-70}><OfficeScene seats={now} zones={zones} names={false} label={label} /></Layer>
        </motion.div>
        <div className="day-caption">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={chapter} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
              {t(chapter)}
            </motion.p>
          </AnimatePresence>
          <div aria-hidden className="day-progress"><motion.div style={{ scaleX: p }} /></div>
        </div>
      </Stage>
    </div>
  );
}
