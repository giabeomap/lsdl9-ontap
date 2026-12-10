import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Table2,
  Network,
  ArrowLeft,
  ArrowRight,
  History,
  Globe2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Layers,
  FileCheck2,
  ChevronDown,
  ChevronUp,
  Move,
  ArrowDown,
} from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { Badge, DataTable, ImageLightbox, SourceMaterialButtons } from './Common';
import {
  EASE_OUT,
  ExpandCollapse,
  PageTransition,
  RevealOnScroll,
  SlidingTabs,
  StaggerGroup,
  StaggerItem,
} from './MotionPrimitives';

function FormattedBullet({ text }) {
  const colonIdx = text.indexOf(':');
  if (colonIdx > 0 && colonIdx < 65) {
    const head = text.slice(0, colonIdx + 1);
    const rest = text.slice(colonIdx + 1);
    return (
      <span>
        <strong className="font-semibold text-slate-900">{head}</strong>
        {rest}
      </span>
    );
  }
  return <span>{text}</span>;
}

/**
 * Section XII.5.A — Interactive SVG Mindmap with:
 * - Progressive SVG stroke drawing (pathLength 0 -> 1)
 * - Sequential node fade + gentle scale
 * - Click branch to highlight branch & its SVG stroke path
 * - Collapse / Expand individual branches
 * - Smooth Zoom (+ / - / Reset / Ctrl+Wheel) AND Drag-to-Pan
 */
function AnimatedMindmap({ lesson }) {
  const reduce = useReducedMotion();
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });

  const [selectedBranch, setSelectedBranch] = useState(0);
  const [collapsedMap, setCollapsedMap] = useState({});

  const n = lesson.sections.length;
  // Compute clean normalized X centers (in a 900-wide virtual SVG header connector) for up to N branches
  const getBranchX = (idx) => {
    if (n <= 1) return 450;
    const margin = 130;
    const usable = 900 - margin * 2;
    return margin + (usable * idx) / (n - 1);
  };

  const handleMouseDown = (e) => {
    if (e.target.closest('button')) return;
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handleMouseMove = (e) => {
    if (!isPanning) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setPan({
      x: panStartRef.current.origX + dx,
      y: panStartRef.current.origY + dy,
    });
  };

  const handleTouchStart = (e) => {
    if (e.target.closest('button') || e.touches.length !== 1) return;
    const t = e.touches[0];
    setIsPanning(true);
    panStartRef.current = {
      x: t.clientX,
      y: t.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handleTouchMove = (e) => {
    if (!isPanning || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - panStartRef.current.x;
    const dy = t.clientY - panStartRef.current.y;
    setPan({
      x: panStartRef.current.origX + dx,
      y: panStartRef.current.origY + dy,
    });
  };

  const stopPan = () => setIsPanning(false);

  const resetView = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  const toggleAllBranches = (collapse) => {
    const next = {};
    lesson.sections.forEach((_, idx) => {
      next[idx] = collapse;
    });
    setCollapsedMap(next);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Sơ đồ tư duy tương tác bài {lesson.code}
          </h2>
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <Move className="h-3.5 w-3.5 text-sky-600" />
            Nhấn vào nhánh để làm nổi bật đường dẫn • Kéo giữ chuột để di chuyển (pan) • Thu gọn/mở rộng từng nhánh
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => toggleAllBranches(false)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Mở tất cả nhánh
          </button>
          <button
            onClick={() => toggleAllBranches(true)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Thu gọn nhánh
          </button>

          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              onClick={() => setScale((s) => Math.max(0.6, +(s - 0.15).toFixed(2)))}
              className="rounded-lg p-1.5 text-slate-700 hover:bg-white"
              title="Thu nhỏ"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="min-w-[3rem] text-center text-xs font-bold tabular-nums text-slate-700">
              {Math.round(scale * 100)}%
            </span>
            <button
              onClick={() => setScale((s) => Math.min(1.8, +(s + 0.15).toFixed(2)))}
              className="rounded-lg p-1.5 text-slate-700 hover:bg-white"
              title="Phóng to"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              onClick={resetView}
              className="rounded-lg p-1.5 text-slate-700 hover:bg-white"
              title="Đặt lại vị trí & tỉ lệ 100%"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Zoom & Pan Canvas */}
      <div
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopPan}
        onMouseLeave={stopPan}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={stopPan}
        onWheel={(e) => {
          if (e.ctrlKey) {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.1 : -0.1;
            setScale((s) => Math.min(1.8, Math.max(0.6, +(s + delta).toFixed(2))));
          }
        }}
        className={`relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 select-none sm:p-6 ${
          isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
            transformOrigin: 'top center',
            transition: isPanning ? 'none' : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Central Root Node */}
          <motion.div
            initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.38, ease: EASE_OUT }}
            className="mx-auto max-w-xl rounded-2xl border-2 border-slate-900 bg-slate-900 px-5 py-3.5 text-center text-white shadow-md"
          >
            <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
              {lesson.code} • {lesson.subjectLabel} 9
            </div>
            <div className="mt-0.5 text-base font-bold">{lesson.title}</div>
          </motion.div>

          {/* Animated SVG Bezier Connector Curves */}
          <div className="hidden md:block">
            <svg viewBox="0 0 900 74" className="h-18 w-full overflow-visible">
              {lesson.sections.map((_, idx) => {
                const targetX = getBranchX(idx);
                const isSelected = selectedBranch === idx;
                const d = `M 450 0 C 450 38, ${targetX} 34, ${targetX} 72`;
                return (
                  <g key={idx}>
                    <motion.path
                      d={d}
                      fill="none"
                      stroke={isSelected ? '#0284c7' : '#cbd5e1'}
                      strokeWidth={isSelected ? 3.2 : 2}
                      strokeLinecap="round"
                      initial={reduce ? { pathLength: 1 } : { pathLength: 0, opacity: 0.3 }}
                      animate={{ pathLength: 1, opacity: 1 }}
                      transition={{
                        duration: reduce ? 0.05 : 0.65,
                        delay: reduce ? 0 : 0.12 + idx * 0.08,
                        ease: EASE_OUT,
                      }}
                    />
                    <motion.circle
                      cx={targetX}
                      cy={72}
                      r={isSelected ? 5 : 3.5}
                      fill={isSelected ? '#0284c7' : '#94a3b8'}
                      initial={reduce ? { scale: 1 } : { scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.25, delay: reduce ? 0 : 0.4 + idx * 0.08 }}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="mx-auto h-5 w-0.5 bg-slate-300 md:hidden" />

          {/* Sequential Branch Nodes */}
          <div
            className="grid grid-cols-1 gap-4"
            style={{
              gridTemplateColumns:
                n >= 3
                  ? 'repeat(auto-fit, minmax(240px, 1fr))'
                  : 'repeat(auto-fit, minmax(300px, 1fr))',
            }}
          >
            {lesson.sections.map((sec, idx) => {
              const isSelected = selectedBranch === idx;
              const isCollapsed = Boolean(collapsedMap[idx]);
              return (
                <motion.div
                  key={idx}
                  initial={reduce ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    duration: 0.38,
                    delay: reduce ? 0 : 0.16 + idx * 0.09,
                    ease: EASE_OUT,
                  }}
                  onClick={() => setSelectedBranch(idx)}
                  className={`flex flex-col rounded-2xl border-2 bg-white p-4 transition-all ${
                    isSelected
                      ? 'border-sky-500 shadow-md ring-2 ring-sky-500/15'
                      : 'border-slate-200 shadow-2xs hover:border-sky-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white transition-colors ${
                          isSelected ? 'bg-sky-600' : 'bg-slate-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">{sec.title}</h3>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setCollapsedMap((prev) => ({ ...prev, [idx]: !prev[idx] }));
                      }}
                      className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      title={isCollapsed ? 'Mở rộng nhánh này' : 'Thu gọn nhánh này'}
                    >
                      {isCollapsed ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronUp className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  {sec.coreIdea && (
                    <p
                      className={`mt-2.5 rounded-xl px-3 py-2 text-xs font-medium leading-relaxed transition-colors ${
                        isSelected ? 'bg-sky-50 text-sky-950' : 'bg-slate-50 text-slate-700'
                      }`}
                    >
                      {sec.coreIdea}
                    </p>
                  )}

                  <ExpandCollapse open={!isCollapsed}>
                    <ul className="mt-2.5 space-y-1.5 border-t border-slate-100 pt-2.5">
                      {sec.bullets.map((b, bi) => {
                        const shortPoint =
                          b.indexOf(':') > 0 && b.indexOf(':') < 75
                            ? b.slice(0, b.indexOf(':'))
                            : b.slice(0, 92) + (b.length > 92 ? '…' : '');
                        return (
                          <li key={bi} className="flex items-start gap-1.5 text-xs text-slate-700">
                            <span
                              className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                                isSelected ? 'bg-sky-600' : 'bg-amber-500'
                              }`}
                            />
                            <span>{shortPoint}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </ExpandCollapse>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Section XII.5.B — Interactive History Timeline with:
 * - Progressive vertical timeline spine drawing
 * - Sequential milestone entrance
 * - Clickable event selection with active highlight & smooth detail expansion
 * - Previous / Next event step navigation controls
 */
function AnimatedHistoryTimeline({ lesson }) {
  const reduce = useReducedMotion();
  const milestones = useMemo(() => lesson.keyFactsTable?.slice(1) || [], [lesson.keyFactsTable]);
  const [activeIdx, setActiveIdx] = useState(0);
  const itemRefs = useRef([]);

  const stepMilestone = (dir) => {
    if (milestones.length === 0) return;
    const next = Math.max(0, Math.min(milestones.length - 1, activeIdx + dir));
    setActiveIdx(next);
    itemRefs.current[next]?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Dòng thời gian sự kiện trọng tâm ({lesson.code})
          </h2>
          <p className="text-xs text-slate-500">
            Chọn một mốc thời gian hoặc dùng nút điều hướng để mở rộng chi tiết sự kiện.
          </p>
        </div>

        {milestones.length > 1 && (
          <div className="flex items-center gap-2">
            <button
              disabled={activeIdx === 0}
              onClick={() => stepMilestone(-1)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Mốc trước
            </button>
            <span className="text-xs font-bold tabular-nums text-slate-600">
              {activeIdx + 1} / {milestones.length}
            </span>
            <button
              disabled={activeIdx === milestones.length - 1}
              onClick={() => stepMilestone(1)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Mốc tiếp <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="relative pl-7">
        {/* Progressive Animated Vertical Timeline Spine */}
        <motion.div
          initial={reduce ? { scaleY: 1 } : { scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 0.72, ease: EASE_OUT }}
          style={{ transformOrigin: 'top' }}
          className="absolute bottom-2 left-2.5 top-2 w-0.5 bg-gradient-to-b from-amber-400 via-amber-300 to-sky-300"
        />

        <div className="space-y-3.5">
          {milestones.map((row, idx) => {
            const isActive = activeIdx === idx;
            return (
              <motion.div
                key={idx}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                initial={reduce ? { opacity: 1 } : { opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.36, delay: reduce ? 0 : 0.08 + idx * 0.055, ease: EASE_OUT }}
                onClick={() => setActiveIdx(idx)}
                className={`relative cursor-pointer rounded-xl border p-3.5 transition-all ${
                  isActive
                    ? 'border-amber-400 bg-amber-50/60 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-amber-200 hover:bg-slate-50/60'
                }`}
              >
                {/* Node Dot on Spine */}
                <span
                  className={`absolute -left-[25px] top-4 flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-white transition-transform duration-200 ${
                    isActive ? 'scale-125 bg-amber-500' : 'bg-slate-300'
                  }`}
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={isActive ? 'amber' : 'slate'}>{row[0]}</Badge>
                    <span className="text-sm font-bold text-slate-900">{row[1]}</span>
                  </div>
                  <span className="text-[11px] font-semibold text-amber-700">
                    {isActive ? 'Đang xem' : 'Nhấn để mở chi tiết'}
                  </span>
                </div>

                <ExpandCollapse open={isActive && Boolean(row[2])}>
                  <p className="mt-2 border-t border-amber-200/70 pt-2 text-xs leading-relaxed text-slate-700">
                    {row[2]}
                  </p>
                </ExpandCollapse>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Section XII.5.C — Animated Geography Logical Relationship Diagram
 */
function AnimatedGeoFlow({ blocks }) {
  const [focusedIdx, setFocusedIdx] = useState(0);
  const reduce = useReducedMotion();

  return (
    <div className="space-y-2">
      {blocks.map((blk, bi) => {
        const active = focusedIdx === bi;
        return (
          <React.Fragment key={bi}>
            <motion.div
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: reduce ? 0 : bi * 0.12, ease: EASE_OUT }}
              onClick={() => setFocusedIdx(bi)}
              className={`cursor-pointer rounded-2xl border-2 p-5 transition-all ${blk.color} ${
                active ? 'ring-2 ring-sky-500/20 shadow-sm' : 'opacity-95 hover:opacity-100'
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">{blk.title}</h3>
                <Badge variant={active ? 'blue' : 'slate'}>Bước logic {bi + 1}</Badge>
              </div>
              <ul className="space-y-2">
                {blk.items.map((it, ii) => (
                  <li key={ii} className="flex items-start gap-2 text-sm leading-relaxed text-slate-800">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-600" />
                    <FormattedBullet text={it.text} />
                  </li>
                ))}
              </ul>
            </motion.div>

            {bi < blocks.length - 1 && (
              <motion.div
                initial={reduce ? { opacity: 1 } : { opacity: 0, scaleY: 0.5 }}
                animate={{ opacity: 1, scaleY: 1 }}
                transition={{ duration: 0.3, delay: reduce ? 0 : bi * 0.12 + 0.08 }}
                className="flex items-center justify-center py-1 text-sky-600"
              >
                <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-[11px] font-semibold text-sky-800">
                  <ArrowDown className="h-3.5 w-3.5" />
                  Tác động & Quy định sự phát triển – phân bố
                </div>
              </motion.div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

export function KnowledgeView() {
  const {
    knowledge,
    selectedKnowledgeLesson,
    setSelectedKnowledgeLesson,
    appState,
    toggleKnowledgeReviewed,
    getNotebookUrl,
    openOutlineSection,
    openExtensionSection,
  } = useApp();

  const [activeSubTab, setActiveSubTab] = useState('content');
  const [lightbox, setLightbox] = useState(null);

  const historyList = useMemo(
    () => knowledge.filter((k) => k.subject === 'history'),
    [knowledge]
  );
  const geoList = useMemo(
    () => knowledge.filter((k) => k.subject === 'geography'),
    [knowledge]
  );

  const lesson = useMemo(
    () => knowledge.find((k) => k.id === selectedKnowledgeLesson) || null,
    [knowledge, selectedKnowledgeLesson]
  );

  // ===========================================================================
  // 1. TRANG TỔNG QUAN LÝ THUYẾT (2 nhóm: Lịch sử & Địa lí)
  // ===========================================================================
  if (!lesson) {
    const renderOverviewCard = (k) => {
      const reviewed = Boolean(appState.knowledgeProgress?.[k.id]?.reviewed);
      const nbUrl = getNotebookUrl(k.id);
      return (
        <StaggerItem
          key={k.id}
          onClick={() => {
            setSelectedKnowledgeLesson(k.id);
            setActiveSubTab('content');
          }}
          className="ed-card-interactive group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 hover:border-sky-400"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant={k.subject === 'history' ? 'amber' : 'blue'}>
                {k.code} • {k.sgkNote}
              </Badge>
              <div className="flex items-center gap-1.5">
                {nbUrl && <Badge variant="indigo">NotebookLM sẵn sàng</Badge>}
                {reviewed && (
                  <Badge variant="emerald">
                    <CheckCircle2 className="h-3 w-3" /> Đã ôn
                  </Badge>
                )}
              </div>
            </div>
            <h3 className="mt-2.5 text-base font-bold text-slate-900 transition-colors group-hover:text-sky-700">
              {k.title}
            </h3>
            {k.quickReview && (
              <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                {k.quickReview}
              </p>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>
              {k.sections.length} đề mục • {k.visuals.length} sơ đồ trực quan
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-sky-600 transition-transform duration-200 group-hover:translate-x-1">
              Mở bài học <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </StaggerItem>
      );
    };

    return (
      <div className="space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE_OUT }}
          className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
        >
          <Badge variant="blue">PHÂN VÙNG 1 — LÝ THUYẾT</Badge>
          <h1 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
            Hệ thống kiến thức trực quan Lịch sử & Địa lí 9 (7 bài trọng tâm)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Nguồn chuẩn hóa từ tài liệu{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
              TongHop_OnTapTrucQuan_LichSuDiaLi9_7Bai_KNTT.docx
            </code>
            , tích hợp sẵn 7 liên kết NotebookLM gốc, sơ đồ tư duy vẽ nhánh động và timeline tương tác.
          </p>
          <div className="mt-4 border-t border-slate-100 pt-3.5">
            <SourceMaterialButtons />
          </div>
        </motion.div>

        <div className="space-y-3">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <History className="h-5 w-5 text-amber-600" />
            Nhóm 1: Phân môn Lịch sử 9 (4 bài)
          </div>
          <StaggerGroup stagger={0.06} className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {historyList.map(renderOverviewCard)}
          </StaggerGroup>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Globe2 className="h-5 w-5 text-sky-600" />
            Nhóm 2: Phân môn Địa lí 9 (3 bài)
          </div>
          <StaggerGroup stagger={0.06} className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {geoList.map(renderOverviewCard)}
          </StaggerGroup>
        </div>
      </div>
    );
  }

  // ===========================================================================
  // 2. TRANG KIẾN THỨC RIÊNG CỦA TỪNG BÀI (Mục A → F)
  // ===========================================================================
  const nbUrl = getNotebookUrl(lesson.id);
  const isReviewed = Boolean(appState.knowledgeProgress?.[lesson.id]?.reviewed);

  const historyFlowGroups = () => {
    const groups = { causes: [], events: [], results: [], significance: [] };
    for (const sec of lesson.sections) {
      for (const b of sec.bullets) {
        const bl = b.toLowerCase();
        if (bl.includes('nguyên nhân') || bl.includes('bối cảnh') || bl.includes('hoàn cảnh') || bl.includes('tình hình')) {
          groups.causes.push({ section: sec.title, text: b });
        } else if (bl.includes('ý nghĩa') || bl.includes('bài học') || bl.includes('vai trò')) {
          groups.significance.push({ section: sec.title, text: b });
        } else if (bl.includes('kết quả') || bl.includes('chính quyền') || bl.includes('thành lập') || bl.includes('nội dung') || bl.includes('hệ quả') || bl.includes('tác động')) {
          groups.results.push({ section: sec.title, text: b });
        } else {
          groups.events.push({ section: sec.title, text: b });
        }
      }
    }
    return groups;
  };

  const geoRelationGroups = () => {
    const groups = { conditions: [], structure: [], spatial: [] };
    for (const sec of lesson.sections) {
      for (const b of sec.bullets) {
        const bl = b.toLowerCase();
        if (
          bl.includes('vị trí') ||
          bl.includes('tự nhiên') ||
          bl.includes('địa hình') ||
          bl.includes('khí hậu') ||
          bl.includes('khoáng sản') ||
          bl.includes('dân cư') ||
          bl.includes('lao động') ||
          bl.includes('nhân tố') ||
          bl.includes('thế mạnh')
        ) {
          groups.conditions.push({ section: sec.title, text: b });
        } else if (
          bl.includes('phân bố') ||
          bl.includes('trung tâm') ||
          bl.includes('vùng') ||
          bl.includes('đông bắc') ||
          bl.includes('tây bắc') ||
          bl.includes('tuyến') ||
          bl.includes('hà nội')
        ) {
          groups.spatial.push({ section: sec.title, text: b });
        } else {
          groups.structure.push({ section: sec.title, text: b });
        }
      }
    }
    return groups;
  };

  const relationVisuals = lesson.visuals.filter((v) => v.part === 'content' || v.part === 'system');

  const subTabs = [
    { id: 'content', label: 'A. Kiến thức trọng tâm', icon: BookOpen },
    { id: 'mindmap', label: 'B. Sơ đồ tư duy', icon: Network },
    {
      id: 'timeline',
      label:
        lesson.subject === 'history'
          ? 'C. Timeline & Nhân – Quả'
          : 'C. Sơ đồ cơ cấu & Phân bố',
      icon: GitBranch,
    },
    { id: 'tables', label: 'D. Bảng tổng hợp', icon: Table2 },
    { id: 'mistakes', label: 'E. Những lỗi dễ mắc', icon: AlertTriangle },
  ];

  return (
    <div className="space-y-5">
      {/* Top Bar: Back to Overview + Quick Lesson Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => setSelectedKnowledgeLesson(null)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Trang tổng quan Lý thuyết
        </button>

        <div className="no-scrollbar flex max-w-full flex-nowrap gap-1.5 overflow-x-auto py-0.5 sm:flex-wrap">
          {knowledge.map((k) => {
            const active = k.id === lesson.id;
            return (
              <button
                key={k.id}
                onClick={() => setSelectedKnowledgeLesson(k.id)}
                className={`relative shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="active-lesson-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-slate-900"
                  />
                )}
                <span className="relative z-10">{k.code}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lesson Header + Ready-to-use F. NotebookLM Button */}
      <motion.div
        key={`hdr-${lesson.id}`}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
        className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={lesson.subject === 'history' ? 'amber' : 'blue'}>
                {lesson.code} • {lesson.subjectLabel}
              </Badge>
              <Badge variant="slate">{lesson.sgkNote}</Badge>
              {isReviewed && (
                <Badge variant="emerald">
                  <CheckCircle2 className="h-3 w-3" /> Đã hoàn thành ôn tập
                </Badge>
              )}
            </div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{lesson.title}</h1>
            {lesson.quickReview && (
              <div className="rounded-xl border border-sky-100 bg-sky-50/70 px-3.5 py-2.5 text-sm text-sky-950">
                <span className="font-semibold">Định hướng ghi nhớ nhanh: </span>
                {lesson.quickReview}
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              onClick={() => toggleKnowledgeReviewed(lesson.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                isReviewed
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isReviewed ? 'Đã ôn bài này' : 'Đánh dấu đã ôn'}
            </button>

            <button
              onClick={() => openOutlineSection({ lessonId: lesson.id })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              Đề cương {lesson.code}
            </button>

            <button
              onClick={() => openExtensionSection({ lessonId: lesson.id })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Layers className="h-3.5 w-3.5" />
              Mở rộng {lesson.code}
            </button>

            {nbUrl && (
              <a
                href={nbUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-slate-800"
              >
                <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
                Mở NotebookLM ({lesson.code})
              </a>
            )}
          </div>
        </div>
      </motion.div>

      {/* Sliding Sub-navigation Tabs */}
      <div className="border-b border-slate-200 pb-2">
        <SlidingTabs
          tabs={subTabs}
          activeId={activeSubTab}
          onChange={setActiveSubTab}
          layoutGroupId="theory-subtabs"
        />
      </div>

      {/* Animated Sub-Tab Content */}
      <PageTransition pageKey={`${lesson.id}-${activeSubTab}`}>
        {/* A. KIẾN THỨC TRỌNG TÂM */}
        {activeSubTab === 'content' && (
          <StaggerGroup stagger={0.06} className="space-y-4">
            {lesson.sections.map((sec, idx) => (
              <StaggerItem
                key={idx}
                className="ed-card rounded-2xl border border-slate-200 bg-white p-5"
              >
                <h2 className="text-base font-bold text-slate-900">{sec.title}</h2>
                {sec.coreIdea && (
                  <div className="mt-2.5 rounded-xl border-l-4 border-sky-500 bg-sky-50/70 px-4 py-2.5 text-sm text-slate-800">
                    <span className="font-bold text-sky-900">Ý cốt lõi: </span>
                    {sec.coreIdea}
                  </div>
                )}
                <ul className="mt-3.5 space-y-2.5">
                  {sec.bullets.map((b, bi) => (
                    <li key={bi} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-600" />
                      <FormattedBullet text={b} />
                    </li>
                  ))}
                </ul>
              </StaggerItem>
            ))}

            {lesson.checklist && (
              <StaggerItem className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
                <h3 className="text-sm font-bold text-emerald-950">Ghi nhớ & Tự kiểm tra nhanh 60 giây</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-emerald-900">
                  {lesson.checklist.replace(/^Checklist tự kiểm tra 60 giây trước giờ kiểm tra:\s*/i, '')}
                </p>
              </StaggerItem>
            )}
          </StaggerGroup>
        )}

        {/* B. SƠ ĐỒ TƯ DUY */}
        {activeSubTab === 'mindmap' && (
          <div className="space-y-6">
            <AnimatedMindmap key={lesson.id} lesson={lesson} />

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Bản đồ kiến thức & Sơ đồ trực quan gốc từ tài liệu (Nhấn vào hình để phóng to chi tiết)
              </h3>
              <StaggerGroup stagger={0.06} className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {lesson.visuals.map((v, i) => (
                  <StaggerItem
                    key={i}
                    className="ed-card-interactive overflow-hidden rounded-2xl border border-slate-200 bg-white"
                  >
                    <div
                      onClick={() => setLightbox({ src: `./${v.image}`, caption: v.caption })}
                      className="group relative cursor-zoom-in bg-slate-100"
                    >
                      <img
                        src={`./${v.image}`}
                        alt={v.caption || `Sơ đồ ${i + 1}`}
                        className="h-64 w-full object-contain p-2 transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                      <div className="absolute right-3 top-3 rounded-lg bg-slate-900/75 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100">
                        <ZoomIn className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="border-t border-slate-100 px-4 py-3 text-xs font-medium text-slate-700">
                      {v.caption || `Sơ đồ trực quan ${i + 1} (${lesson.code})`}
                    </div>
                  </StaggerItem>
                ))}
              </StaggerGroup>
            </div>
          </div>
        )}

        {/* C. TIMELINE VÀ SƠ ĐỒ QUAN HỆ */}
        {activeSubTab === 'timeline' && (
          <div className="space-y-6">
            {lesson.subject === 'history' ? (
              <>
                <AnimatedHistoryTimeline key={`tl-${lesson.id}`} lesson={lesson} />

                {(() => {
                  const fl = historyFlowGroups();
                  const stages = [
                    { title: '1. Nguyên nhân & Bối cảnh', items: fl.causes, color: 'border-amber-200 bg-amber-50/40' },
                    { title: '2. Diễn biến & Hoạt động chính', items: fl.events, color: 'border-sky-200 bg-sky-50/40' },
                    { title: '3. Kết quả & Nội dung cốt lõi', items: fl.results, color: 'border-indigo-200 bg-indigo-50/40' },
                    { title: '4. Ý nghĩa lịch sử & Bài học', items: fl.significance, color: 'border-emerald-200 bg-emerald-50/40' },
                  ].filter((s) => s.items.length > 0);

                  return (
                    <StaggerGroup stagger={0.07} className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {stages.map((st, si) => (
                        <StaggerItem key={si} className={`ed-card rounded-2xl border p-5 ${st.color}`}>
                          <h3 className="mb-3 text-sm font-bold text-slate-900">{st.title}</h3>
                          <ul className="space-y-2">
                            {st.items.map((it, ii) => (
                              <li key={ii} className="text-xs leading-relaxed text-slate-800">
                                <FormattedBullet text={it.text} />
                              </li>
                            ))}
                          </ul>
                        </StaggerItem>
                      ))}
                    </StaggerGroup>
                  );
                })()}
              </>
            ) : (
              (() => {
                const gr = geoRelationGroups();
                const blocks = [
                  {
                    title: '1. Điều kiện & Nhân tố (Vị trí địa lí, Tự nhiên, Dân cư – Xã hội)',
                    items: gr.conditions,
                    color: 'border-sky-200 bg-sky-50/40',
                  },
                  {
                    title: '2. Sơ đồ phân loại, Cơ cấu ngành & Xu hướng phát triển',
                    items: gr.structure,
                    color: 'border-indigo-200 bg-indigo-50/40',
                  },
                  {
                    title: '3. Đặc điểm phân bố không gian & Trung tâm kinh tế',
                    items: gr.spatial,
                    color: 'border-emerald-200 bg-emerald-50/40',
                  },
                ].filter((b) => b.items.length > 0);

                return <AnimatedGeoFlow key={`geo-${lesson.id}`} blocks={blocks} />;
              })()
            )}

            {relationVisuals.length > 0 && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {relationVisuals.map((v, i) => (
                  <RevealOnScroll
                    key={i}
                    delay={i * 0.06}
                    className="ed-card-interactive overflow-hidden rounded-2xl border border-slate-200 bg-white"
                  >
                    <div
                      onClick={() => setLightbox({ src: `./${v.image}`, caption: v.caption })}
                      className="cursor-zoom-in bg-slate-100"
                    >
                      <img src={`./${v.image}`} alt={v.caption} className="h-60 w-full object-contain p-2" />
                    </div>
                    <div className="border-t border-slate-100 px-4 py-2.5 text-xs font-medium text-slate-700">
                      {v.caption}
                    </div>
                  </RevealOnScroll>
                ))}
              </div>
            )}

            {lesson.comparisonTables?.length > 0 && (
              <RevealOnScroll className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="mb-2 text-sm font-bold text-slate-900">
                  So sánh & Đối chiếu trọng tâm ({lesson.comparisonTables[0].title})
                </h3>
                <DataTable rows={lesson.comparisonTables[0].rows} />
              </RevealOnScroll>
            )}
          </div>
        )}

        {/* D. BẢNG TỔNG HỢP */}
        {activeSubTab === 'tables' && (
          <div className="space-y-5">
            {lesson.comparisonTables.map((tblObj, i) => (
              <RevealOnScroll key={i} delay={i * 0.05} className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="mb-2 text-sm font-bold text-slate-900">
                  {tblObj.title || 'Bảng so sánh & hệ thống hóa kiến thức'}
                </h3>
                <DataTable rows={tblObj.rows || tblObj} />
              </RevealOnScroll>
            ))}
            {lesson.keyFactsTable && lesson.keyFactsTable.length > 0 && (
              <RevealOnScroll className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="mb-2 text-sm font-bold text-slate-900">
                  Bảng ghi nhớ: Mốc thời gian / Số liệu vàng – Thuật ngữ cốt lõi
                </h3>
                <DataTable rows={lesson.keyFactsTable} />
              </RevealOnScroll>
            )}
          </div>
        )}

        {/* E. NHỮNG LỖI DỄ MẮC */}
        {activeSubTab === 'mistakes' && (
          <RevealOnScroll className="rounded-2xl border border-amber-200 bg-white p-5">
            <div className="mb-3 flex items-center gap-2 text-amber-800">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="text-base font-bold">
                Tổng hợp những kiến thức dễ nhầm lẫn (Mốc thời gian, thuật ngữ, đặc điểm & nhân – quả)
              </h2>
            </div>
            {lesson.mistakesTable && lesson.mistakesTable.length > 0 ? (
              <DataTable rows={lesson.mistakesTable} />
            ) : (
              <p className="text-sm text-slate-500">Tài liệu chưa có bảng cảnh báo riêng cho bài này.</p>
            )}
          </RevealOnScroll>
        )}
      </PageTransition>

      <ImageLightbox
        src={lightbox?.src}
        caption={lightbox?.caption}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}
