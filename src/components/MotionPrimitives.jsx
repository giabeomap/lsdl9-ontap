import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

/**
 * Standardized EdTech Motion Design Tokens (Section XII.1)
 */
export const EASE_OUT = [0.22, 1, 0.36, 1];
export const EASE_IN_OUT = [0.4, 0, 0.2, 1];

export const MOTION_DUR = {
  hover: 0.16,    // 120–200 ms
  tooltip: 0.18,  // 150–220 ms
  card: 0.26,     // 200–350 ms
  page: 0.3,      // 250–450 ms
  reveal: 0.45,   // 350–600 ms
  special: 0.72,  // 500–900 ms
};

/**
 * Page / Partition wrapper providing consistent fade + subtle vertical slide (Section XII.3)
 */
export function PageTransition({ pageKey, children, className = '' }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pageKey}
        initial={reduce ? { opacity: 1 } : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
        transition={{ duration: reduce ? 0.05 : MOTION_DUR.page, ease: EASE_OUT }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Coordinated Stagger Container & Item (Sections XII.2, XII.5, XII.6, XII.9)
 */
export function StaggerGroup({ children, stagger = 0.055, delayChildren = 0.02, className = '' }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: reduce ? 0 : stagger,
            delayChildren: reduce ? 0 : delayChildren,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = '', onClick }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      onClick={onClick}
      variants={{
        hidden: reduce ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: reduce ? 0.05 : MOTION_DUR.reveal, ease: EASE_OUT },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Viewport-triggered gentle reveal for charts, data tables & diagrams (Section XII.5.C)
 */
export function RevealOnScroll({ children, delay = 0, className = '' }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-30px' }}
      transition={{ duration: MOTION_DUR.reveal, delay, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Real-data Count-Up number animator (Sections XII.2 & XII.9)
 * Never runs fake numbers; animates smoothly from 0 to actual value over 680ms.
 */
export function AnimatedCountUp({
  value,
  decimals = 0,
  suffix = '',
  prefix = '',
  durationMs = 680,
  formatLocale = true,
}) {
  const reduce = useReducedMotion();
  const numericTarget = Number(value);
  const isValidNumber = Number.isFinite(numericTarget);

  const [displayVal, setDisplayVal] = useState(reduce || !isValidNumber ? numericTarget : 0);
  const prevTargetRef = useRef(0);

  useEffect(() => {
    if (!isValidNumber) return;
    if (reduce) {
      setDisplayVal(numericTarget);
      prevTargetRef.current = numericTarget;
      return;
    }

    const startVal = prevTargetRef.current;
    const delta = numericTarget - startVal;
    if (delta === 0) {
      setDisplayVal(numericTarget);
      return;
    }

    let rafId = null;
    const startTs = performance.now();

    const step = (now) => {
      const t = Math.min(1, (now - startTs) / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + delta * eased;
      setDisplayVal(current);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplayVal(numericTarget);
        prevTargetRef.current = numericTarget;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [numericTarget, durationMs, reduce, isValidNumber]);

  if (!isValidNumber) return <span>{String(value ?? '—')}</span>;

  const formatted =
    decimals > 0
      ? displayVal.toFixed(decimals)
      : formatLocale
      ? Math.round(displayVal).toLocaleString('vi-VN')
      : String(Math.round(displayVal));

  return (
    <span className="tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/**
 * Smooth GPU-accelerated Progress Bar (Sections XII.2, XII.6, XII.8, XII.9)
 */
export function AnimatedProgressBar({
  percent = 0,
  barClassName = 'bg-sky-600',
  trackClassName = 'h-2 bg-slate-100',
  duration = 0.55,
}) {
  const reduce = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  return (
    <div className={`w-full overflow-hidden rounded-full ${trackClassName}`}>
      <motion.div
        initial={reduce ? { width: `${clamped}%` } : { width: '0%' }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: reduce ? 0.05 : duration, ease: EASE_OUT }}
        className={`h-full rounded-full ${barClassName}`}
      />
    </div>
  );
}

/**
 * SVG Circular Progress / Accuracy / Countdown Ring (Sections XII.7 & XII.9)
 */
export function CircularProgressRing({
  percent = 100,
  size = 112,
  strokeWidth = 8,
  strokeColor = '#0284c7',
  trackColor = '#e2e8f0',
  children,
  animateFromZero = true,
}) {
  const reduce = useReducedMotion();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const targetOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={
            reduce || !animateFromZero
              ? { strokeDashoffset: targetOffset }
              : { strokeDashoffset: circumference }
          }
          animate={{ strokeDashoffset: targetOffset }}
          transition={{
            duration: reduce ? 0.05 : animateFromZero ? MOTION_DUR.special : 0.25,
            ease: EASE_OUT,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
}

/**
 * Smooth Accordion / Explanation Expand & Collapse (Sections XII.5, XII.6, XII.10)
 */
export function ExpandCollapse({ open, children, className = '' }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={reduce ? { opacity: 1 } : { opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
          transition={{ duration: reduce ? 0.05 : MOTION_DUR.card, ease: EASE_OUT }}
          className={`overflow-hidden ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Animated Modal with Fade + Subtle Scale & Escape-to-close (Sections XII.8 & XII.10)
 */
export function AnimatedModal({ open, onClose, maxWidth = 'max-w-md', children }) {
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0.05 : 0.2 }}
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: reduce ? 0.05 : MOTION_DUR.card, ease: EASE_OUT }}
            className={`w-full ${maxWidth} max-h-[88vh] overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:p-6`}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Sliding Indicator Pill Tabs (Section XII.10)
 */
export function SlidingTabs({ tabs, activeId, onChange, layoutGroupId = 'tabs', variant = 'dark' }) {
  return (
    <div className="no-scrollbar -mx-1 flex flex-nowrap gap-2 overflow-x-auto px-1 py-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeId === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors sm:gap-2 ${
              active
                ? 'text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`active-pill-${layoutGroupId}`}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className={`absolute inset-0 rounded-xl ${
                  variant === 'indigo'
                    ? 'bg-indigo-600'
                    : variant === 'emerald'
                    ? 'bg-emerald-600'
                    : 'bg-slate-900'
                }`}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-2">
              {Icon && <Icon className="h-3.5 w-3.5" />}
              <span>{tab.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Full-page Realistic Skeleton Loading Screen (Sections XII.4 & XII.11)
 * Prevents blank white flash while loading real JSON banks.
 */
export function AppSkeletonScreen() {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 bg-slate-900 p-4 lg:block">
        <div className="flex items-center gap-3 pb-6">
          <div className="h-10 w-10 rounded-xl bg-slate-800 ed-skeleton" />
          <div className="space-y-2 flex-1">
            <div className="h-3.5 w-32 rounded bg-slate-800 ed-skeleton" />
            <div className="h-2.5 w-24 rounded bg-slate-800 ed-skeleton" />
          </div>
        </div>
        <div className="space-y-2.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-10 w-full rounded-xl bg-slate-800/80 ed-skeleton" />
          ))}
        </div>
      </aside>

      <div className="flex-1 p-6 space-y-6 max-w-7xl mx-auto">
        <div className="h-28 w-full rounded-2xl border border-slate-200 bg-white p-6">
          <div className="h-4 w-48 rounded ed-skeleton" />
          <div className="mt-3 h-7 w-96 max-w-full rounded ed-skeleton" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="h-3 w-28 rounded ed-skeleton" />
              <div className="h-7 w-20 rounded ed-skeleton" />
              <div className="h-2.5 w-36 rounded ed-skeleton" />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-44 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="h-3.5 w-24 rounded ed-skeleton" />
              <div className="h-6 w-40 rounded ed-skeleton" />
              <div className="h-3 w-full rounded ed-skeleton" />
              <div className="h-3 w-4/5 rounded ed-skeleton" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
