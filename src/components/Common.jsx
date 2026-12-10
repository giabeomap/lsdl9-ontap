import React, { useEffect, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  X,
  Search,
  BookOpen,
  HelpCircle,
  Eye,
  EyeOff,
  CheckCircle2,
  Clock,
  FileText,
  ExternalLink,
  AlertCircle,
  Download,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  DIFFICULTY_LABELS,
  ESSAY_SKILL_LABELS,
  EXTENSION_ESSAY_LEVELS,
  normalizeVi,
  QUESTION_TYPE_LABELS,
  LESSON_MAP,
  SECTION_LABELS,
} from '../utils/helpers';
import { useApp } from '../context/AppContext';
import { EASE_OUT, ExpandCollapse, RevealOnScroll } from './MotionPrimitives';

export function Badge({ children, variant = 'slate', className = '' }) {
  const styles = {
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
    navy: 'bg-slate-900 text-white border-slate-900',
    blue: 'bg-sky-50 text-sky-700 border-sky-200',
    sky: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${styles[variant] || styles.slate} ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * Animated Toast sliding in from screen edge & auto-dismissing (Section XII.10)
 */
/**
 * Reusable Download Buttons for Fixed Outline (.docx) & Textbook (.pdf)
 */
export function SourceMaterialButtons({ compact = false }) {
  if (compact) {
    return (
      <div className="grid grid-cols-2 gap-1.5">
        <a
          href="./downloads/De_Cuong_Co_Dinh_LichSu_DiaLi_9.docx"
          download="De_Cuong_Co_Dinh_LichSu_DiaLi_9.docx"
          className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 hover:text-white"
          title="Tải tệp Word Đề cương cố định"
        >
          <Download className="h-3 w-3 text-indigo-400" />
          <span>Đề cương</span>
        </a>
        <a
          href="./downloads/SGK_LichSu_DiaLi_9_KNTT.pdf"
          download="SGK_LichSu_DiaLi_9_KNTT.pdf"
          className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 hover:text-white"
          title="Tải tệp PDF Sách giáo khoa Lịch sử & Địa lí 9"
        >
          <Download className="h-3 w-3 text-sky-400" />
          <span>SGK PDF</span>
        </a>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href="./downloads/De_Cuong_Co_Dinh_LichSu_DiaLi_9.docx"
        download="De_Cuong_Co_Dinh_LichSu_DiaLi_9.docx"
        className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-100"
      >
        <Download className="h-3.5 w-3.5 text-indigo-600" />
        Tải Đề cương cố định (.docx)
      </a>
      <a
        href="./downloads/SGK_LichSu_DiaLi_9_KNTT.pdf"
        download="SGK_LichSu_DiaLi_9_KNTT.pdf"
        className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-800 transition hover:bg-sky-100"
      >
        <Download className="h-3.5 w-3.5 text-sky-600" />
        Tải Sách giáo khoa (.pdf)
      </a>
      <a
        href="./downloads/SGK_LichSu_DiaLi_9_KNTT.pdf"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        title="Mở xem trực tiếp Sách giáo khoa PDF trên trình duyệt"
      >
        <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
        Xem SGK
      </a>
    </div>
  );
}

export function ToastBanner() {
  const { toast, dismissToast } = useApp();
  const styles = {
    success: 'border-emerald-700 bg-slate-900 text-white',
    error: 'border-rose-600 bg-rose-950 text-white',
    info: 'border-slate-700 bg-slate-900 text-white',
  };

  return (
    <div className="no-print pointer-events-none fixed inset-x-3 bottom-20 z-50 flex justify-center sm:inset-x-auto sm:bottom-5 sm:right-5 sm:justify-end">
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, x: 36, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.96 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl ${
              styles[toast.type] || styles.info
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <span>{toast.message}</span>
            <button
              onClick={dismissToast}
              className="ml-1 rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Đóng thông báo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function DataTable({ rows, caption }) {
  if (!rows || rows.length === 0) return null;
  const header = rows[0];
  const body = rows.slice(1);
  return (
    <RevealOnScroll className="my-3 overflow-x-auto rounded-xl border border-slate-200 bg-white">
      {caption && (
        <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 sm:px-3.5">
          {caption}
        </div>
      )}
      <table className="w-full min-w-[340px] border-collapse text-left text-xs sm:text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/90">
            {header.map((cell, i) => (
              <th key={i} className="px-2.5 py-2 font-semibold text-slate-800 sm:px-3.5 sm:py-2.5">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {body.map((row, ri) => (
            <tr key={ri} className="transition-colors hover:bg-slate-50/70">
              {row.map((cell, ci) => (
                <td key={ci} className="px-2.5 py-2 leading-relaxed text-slate-700 sm:px-3.5 sm:py-2.5">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </RevealOnScroll>
  );
}

export function ImageLightbox({ src, caption, onClose }) {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (!src) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  return (
    <AnimatePresence>
      {src && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="no-print fixed inset-0 z-50 flex flex-col bg-slate-950/90 backdrop-blur-xs"
          onClick={onClose}
        >
          <div
            className="flex items-center justify-between border-b border-slate-800 px-4 py-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="truncate pr-4 text-sm font-medium text-slate-200">
              {caption || 'Hình ảnh & Sơ đồ trực quan'}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setScale((s) => Math.max(0.5, +(s - 0.25).toFixed(2)))}
                className="rounded-lg bg-slate-800 p-2 text-slate-200 hover:bg-slate-700"
                title="Thu nhỏ"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="min-w-[3.5rem] text-center text-xs font-medium text-slate-300">
                {Math.round(scale * 100)}%
              </span>
              <button
                onClick={() => setScale((s) => Math.min(3, +(s + 0.25).toFixed(2)))}
                className="rounded-lg bg-slate-800 p-2 text-slate-200 hover:bg-slate-700"
                title="Phóng to"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                onClick={() => setScale(1)}
                className="rounded-lg bg-slate-800 p-2 text-slate-200 hover:bg-slate-700"
                title="Đặt lại 100%"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                onClick={onClose}
                className="ml-2 rounded-lg bg-rose-600/80 p-2 text-white hover:bg-rose-600"
                title="Đóng (Esc)"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            className="flex flex-1 items-center justify-center overflow-auto p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={src}
              alt={caption || ''}
              style={{ transform: `scale(${scale})`, transformOrigin: 'center center' }}
              className="max-h-[82vh] max-w-full rounded-lg bg-white object-contain shadow-2xl transition-transform duration-200"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE_OUT }}
      className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"
    >
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 shadow-2xs">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-slate-800">{title}</h3>
      {description && <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </motion.div>
  );
}

/**
 * Pure Read-Think-Compare Essay Card with smooth Accordion reveal (NO textarea / NO online input!)
 */
export function EssayStudyCard({ q, indexLabel }) {
  const { appState, toggleEssayStudied, openTheoryLesson, openStudyMode, showToast } = useApp();
  const [showAnswer, setShowAnswer] = useState(false);
  const [lightbox, setLightbox] = useState(null);

  const progress = appState.essayProgress?.[q.id] || { studied: false, checkedPoints: [] };
  const isStudied = Boolean(progress.studied);
  const checkedPoints = progress.checkedPoints || [];

  const rubricItems =
    q.rubric && q.rubric.length > 0
      ? q.rubric
      : (q.answer || '')
          .split('\n')
          .filter((x) => x.trim())
          .map((x) => ({ score: '', content: x.trim() }));

  const togglePoint = (ptIdx) => {
    const next = checkedPoints.includes(ptIdx)
      ? checkedPoints.filter((x) => x !== ptIdx)
      : [...checkedPoints, ptIdx];
    toggleEssayStudied(q.id, next);
  };

  return (
    <div className="ed-card rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-slate-300 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {indexLabel && <Badge variant="navy">{indexLabel}</Badge>}
          <Badge variant={LESSON_MAP[q.lessonId]?.subject === 'history' ? 'amber' : 'blue'}>
            {q.lessonId} • {LESSON_MAP[q.lessonId]?.subjectLabel}
          </Badge>
          <Badge variant="indigo">{SECTION_LABELS[q.section]}</Badge>
          {q.section === 'extension' && q.difficulty && q.difficulty !== 'unknown' && (
            <Badge
              variant={
                EXTENSION_ESSAY_LEVELS.find((l) => l.id === q.difficulty)?.badgeVariant || 'amber'
              }
            >
              Mức độ: {DIFFICULTY_LABELS[q.difficulty]}
            </Badge>
          )}
          {q.section === 'extension' && q.essaySkill && (
            <Badge variant="slate">{ESSAY_SKILL_LABELS[q.essaySkill] || q.essaySkill}</Badge>
          )}
          {q.questionMeta && <Badge variant="slate">{q.questionMeta}</Badge>}
          {q.maxScore && <Badge variant="emerald">Thang điểm gốc: {q.maxScore} điểm</Badge>}
          {isStudied && (
            <Badge variant="emerald">
              <CheckCircle2 className="h-3 w-3" /> Đã học
            </Badge>
          )}
        </div>
        <span className="text-xs text-slate-400" title={q.sourceRelPath}>
          Nguồn: {q.sourceFile} ({q.id})
        </span>
      </div>

      <div className="whitespace-pre-line text-base font-semibold leading-relaxed text-slate-900">
        {q.question}
      </div>

      {q.stimulus && (
        <div className="mt-3 whitespace-pre-line rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700">
          {q.stimulus}
        </div>
      )}

      {q.images?.length > 0 && (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {q.images.map((im, idx) => (
            <div
              key={idx}
              onClick={() => setLightbox({ src: `./${im}`, caption: `${q.id} — Hình ${idx + 1}` })}
              className="group relative cursor-zoom-in overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2"
            >
              <img
                src={`./${im}`}
                alt={`Hình minh họa ${idx + 1}`}
                className="max-h-56 w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
              />
              <div className="absolute right-2 top-2 rounded-lg bg-slate-900/75 p-1.5 text-white opacity-0 transition group-hover:opacity-100">
                <ZoomIn className="h-4 w-4" />
              </div>
            </div>
          ))}
        </div>
      )}

      {q.tables?.map((tbl, ti) => <DataTable key={ti} rows={tbl} />)}

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-100 bg-sky-50/60 px-3.5 py-2.5 text-xs text-sky-950">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 shrink-0 text-sky-600" />
          <span>
            <strong>Kiến thức liên quan:</strong>{' '}
            {q.relatedKnowledge || `${q.lessonId} — ${LESSON_MAP[q.lessonId]?.title}`}
          </span>
        </div>
        <button
          onClick={() => openTheoryLesson(q.lessonId)}
          className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline"
        >
          Mở Lý thuyết {q.lessonId} <ExternalLink className="h-3 w-3" />
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
        <button
          onClick={() => setShowAnswer((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
            showAnswer
              ? 'border border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200'
              : 'bg-slate-900 text-white hover:bg-slate-800'
          }`}
        >
          {showAnswer ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {showAnswer ? 'Ẩn đáp án & hướng dẫn chấm' : 'Hiện đáp án & luận điểm chính'}
        </button>

        <button
          onClick={() =>
            openStudyMode({
              mode: q.section === 'extension' ? 'essay_adv' : 'essay_basic',
              questionId: q.id,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
        >
          <Clock className="h-3.5 w-3.5" />
          Chế độ suy nghĩ {q.section === 'extension' ? '(5–15 phút)' : '5 phút'}
        </button>

        <button
          onClick={() => {
            toggleEssayStudied(q.id);
            showToast(
              isStudied
                ? `Đã bỏ đánh dấu đã học câu ${q.id}`
                : `Đã đánh dấu đã học câu tự luận ${q.id}`
            );
          }}
          className={`ml-auto inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            isStudied
              ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {isStudied ? 'Đã đánh dấu học' : 'Đánh dấu đã học'}
        </button>
      </div>

      {/* Smooth Accordion Expand/Collapse */}
      <ExpandCollapse open={showAnswer}>
        <div className="mt-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
              <FileText className="h-4 w-4 text-emerald-700" />
              {q.rubric?.some((r) => r.score)
                ? 'Đáp án mẫu, Luận điểm chính & Hướng dẫn chấm'
                : 'Đáp án mẫu & Các luận điểm chính'}
            </div>
            {rubricItems.length > 0 && (
              <span className="text-xs font-medium text-emerald-800">
                Đã tự nắm được: {checkedPoints.length}/{rubricItems.length} ý
              </span>
            )}
          </div>

          {!q.answer && rubricItems.length === 0 ? (
            <p className="text-sm text-slate-600">Tài liệu gốc chưa cung cấp đáp án mẫu cho câu hỏi này.</p>
          ) : rubricItems.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-emerald-200 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                    <th className="w-24 px-3 py-2.5 font-semibold">
                      {rubricItems.some((r) => r.score) ? 'Ý / Điểm' : 'Ý'}
                    </th>
                    <th className="px-3 py-2.5 font-semibold">Nội dung cần đạt / Luận điểm chính</th>
                    <th className="w-28 px-3 py-2.5 text-center font-semibold">Đã nắm ý</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rubricItems.map((it, idx) => {
                    const checked = checkedPoints.includes(idx);
                    return (
                      <motion.tr
                        key={idx}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.24, delay: idx * 0.04, ease: EASE_OUT }}
                        className={checked ? 'bg-emerald-50/50' : 'hover:bg-slate-50/70'}
                      >
                        <td className="px-3 py-2.5 text-xs font-bold text-slate-700">
                          Ý {idx + 1}
                          {it.score ? (
                            <span className="mt-0.5 block font-semibold text-emerald-700">{it.score}</span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5 leading-relaxed text-slate-800">{it.content}</td>
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePoint(idx)}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 text-emerald-600"
                            title="Tự đánh dấu đã nắm được luận điểm này"
                          />
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="whitespace-pre-line rounded-xl bg-white p-3.5 text-sm leading-relaxed text-slate-800">
              {q.answer}
            </p>
          )}
        </div>
      </ExpandCollapse>

      <ImageLightbox
        src={lightbox?.src}
        caption={lightbox?.caption}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}

export function GlobalSearchModal({ open, onClose }) {
  const {
    questions,
    knowledge,
    openTheoryLesson,
    openOutlineSection,
    openExtensionSection,
  } = useApp();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const nq = normalizeVi(query);
  const matchedLessons =
    nq.length >= 2
      ? knowledge.filter(
          (k) =>
            normalizeVi(k.code).includes(nq) ||
            normalizeVi(k.title).includes(nq) ||
            normalizeVi(k.quickReview).includes(nq) ||
            k.sections.some(
              (s) =>
                normalizeVi(s.title).includes(nq) ||
                normalizeVi(s.coreIdea).includes(nq) ||
                s.bullets.some((b) => normalizeVi(b).includes(nq))
            )
        )
      : [];

  const matchedQuestions =
    nq.length >= 2
      ? questions
          .filter(
            (q) =>
              normalizeVi(q.id).includes(nq) ||
              normalizeVi(q.question).includes(nq) ||
              normalizeVi(q.stimulus || '').includes(nq) ||
              normalizeVi(q.topic || '').includes(nq)
          )
          .slice(0, 24)
      : [];

  const handleOpenQuestion = (q) => {
    if (q.section === 'outline') {
      openOutlineSection({
        subTab: q.subSection,
        questionIds: q.questionType !== 'essay' ? [q.id] : undefined,
        focusEssayId: q.questionType === 'essay' ? q.id : undefined,
        title: `Tìm kiếm Đề cương: ${q.id}`,
      });
    } else {
      openExtensionSection({
        subTab: q.subSection,
        questionIds: q.questionType !== 'essay' ? [q.id] : undefined,
        focusEssayId: q.questionType === 'essay' ? q.id : undefined,
        title: `Tìm kiếm Mở rộng: ${q.id}`,
      });
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="no-print fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 p-4 pt-16 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
              <Search className="h-5 w-5 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm theo mã bài (LS6..DL12), câu hỏi, kiến thức (hỗ trợ không dấu)..."
                className="w-full text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
              <button
                onClick={onClose}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto p-4">
              {nq.length < 2 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  Nhập ít nhất 2 ký tự để tra cứu trên 7 bài Lý thuyết và{' '}
                  {questions.length.toLocaleString('vi-VN')} câu hỏi (Đề cương & Mở rộng).
                </p>
              ) : matchedLessons.length === 0 && matchedQuestions.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  Không tìm thấy kết quả phù hợp cho "{query}".
                </p>
              ) : (
                <div className="space-y-5">
                  {matchedLessons.length > 0 && (
                    <div>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Phân vùng 1: Lý thuyết ({matchedLessons.length})
                      </h4>
                      <div className="space-y-2">
                        {matchedLessons.map((k) => (
                          <button
                            key={k.id}
                            onClick={() => {
                              openTheoryLesson(k.id);
                              onClose();
                            }}
                            className="flex w-full items-start gap-3 rounded-xl border border-slate-200 p-3 text-left hover:border-sky-300 hover:bg-sky-50/40"
                          >
                            <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                            <div>
                              <div className="text-sm font-semibold text-slate-900">
                                {k.code} — {k.title}
                              </div>
                              <div className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                                {k.quickReview}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {matchedQuestions.length > 0 && (
                    <div>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Ngân hàng câu hỏi Đề cương & Mở rộng ({matchedQuestions.length} kết quả đầu)
                      </h4>
                      <div className="space-y-2">
                        {matchedQuestions.map((q) => (
                          <button
                            key={q.id}
                            onClick={() => handleOpenQuestion(q)}
                            className="flex w-full items-start gap-3 rounded-xl border border-slate-200 p-3 text-left hover:border-sky-300 hover:bg-sky-50/40"
                          >
                            <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                            <div className="min-w-0 flex-1">
                              <div className="mb-1 flex flex-wrap items-center gap-1.5">
                                <Badge variant={q.section === 'outline' ? 'indigo' : 'emerald'}>
                                  {SECTION_LABELS[q.section]}
                                </Badge>
                                <Badge variant="blue">{q.lessonId}</Badge>
                                <Badge variant="slate">{QUESTION_TYPE_LABELS[q.questionType]}</Badge>
                                <span className="text-[11px] text-slate-400">{q.sourceFile}</span>
                              </div>
                              <p className="line-clamp-2 text-sm text-slate-800">{q.question}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
