'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from 'motion/react';

const Pointer = createContext<{ x: MotionValue<number>; y: MotionValue<number> } | null>(null);

// A stage with depth: its layers shift against each other as the mouse moves. Touch and reduced motion stay still.
export function Stage({ className, children }: { className?: string; children: ReactNode }) {
  const still = useReducedMotion();
  const px = useMotionValue(0), py = useMotionValue(0);
  const x = useSpring(px, { stiffness: 70, damping: 20 }), y = useSpring(py, { stiffness: 70, damping: 20 });
  return (
    <Pointer.Provider value={{ x, y }}>
      <div
        className={className}
        onPointerMove={(e) => {
          if (still || e.pointerType !== 'mouse') return;
          const box = e.currentTarget.getBoundingClientRect();
          px.set((e.clientX - box.left) / box.width - 0.5);
          py.set((e.clientY - box.top) / box.height - 0.5);
        }}
        onPointerLeave={() => { px.set(0); py.set(0); }}
      >
        {children}
      </div>
    </Pointer.Provider>
  );
}

// depth = how many pixels the layer travels; negative moves towards the mouse, as things in front do.
export function Layer({ depth, className, children }: { depth: number; className?: string; children: ReactNode }) {
  const p = useContext(Pointer)!;
  const x = useTransform(p.x, (v) => v * depth), y = useTransform(p.y, (v) => v * depth * 0.6);
  return <motion.div className={className} style={{ x, y }}>{children}</motion.div>;
}
