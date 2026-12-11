import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Flame,
  PenTool,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  ExternalLink,
  ZoomIn,
  Volume2,
  VolumeX,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import {
  LESSONS,
  QUESTION_TYPE_LABELS,
  SECTION_LABELS,
  formatTime,
} from '../utils/helpers';
import { playWarningCue } from '../utils/sound';
import { Badge, DataTable, EmptyState, ImageLightbox } from './Common';
import { QuestionRunner } from './QuestionRunner';
import {
  AnimatedModal,
  CircularProgressRing,
  EASE_OUT,
  ExpandCollapse,
  StaggerGroup,
  StaggerItem,
} from './MotionPrimitives';

/**
 * Section XII.7.A — Pure Read-and-Think Countdown Essay Mode:
 * - Short focused transition screen on start
 * - Prominent CircularProgressRing + depleting bar (wall-clock accurate)
 * - Gentle warning state at <= 60 seconds
 * - Time-up notification banner when 00:00 is reached
 * - Sample answer reveals point-by-point (or all at once), NEVER before student submits or time ends!
 * - STRICTLY NO textarea / NO online essay writing / NO fake grading!
 */
function EssayThinkStudio({ mode = 'basic', initialQuestionId = null, onExit }) {
  const {
    questions,
    appState,
    toggleEssayStudied,
    addStudyTime,
    addActivity,
    openTheoryLesson,
    showToast,
    setUnsavedSession,
  } = useApp();
  const reduce = useReducedMotion();

  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [lessonFilter, setLessonFilter] = useState('ALL');
  const [skillFilter, setSkillFilter] = useState('ALL');

  const [durationChoice, setDurationChoice] = useState(mode === 'basic' ? '5' : '10');
  const [customMinutes, setCustomMinutes] = useState(12);

  const effectiveMinutes =
    mode === 'basic'
      ? 5
      : durationChoice === 'custom'
      ? Math.max(1, Number(customMinutes) || 10)
      : Number(durationChoice);

  const pool = useMemo(() => {
    const advKeywords = ['phân tích', 'so sánh', 'đánh giá', 'nhận xét', 'liên hệ', 'vận dụng', 'giải pháp', 'chứng minh'];
    return questions.filter((q) => {
      if (q.questionType !== 'essay') return false;
      if (sectionFilter !== 'ALL' && q.section !== sectionFilter) return false;
      if (lessonFilter !== 'ALL' && q.lessonId !== lessonFilter) return false;

      const combinedTxt = `${q.questionMeta || ''} ${q.question}`.toLowerCase();
      if (mode === 'advanced') {
        const isAdv = q.section === 'extension' || advKeywords.some((kw) => combinedTxt.includes(kw));
        if (!isAdv) return false;
        if (skillFilter !== 'ALL' && !combinedTxt.includes(skillFilter)) return false;
      }
      return true;
    });
  }, [questions, mode, sectionFilter, lessonFilter, skillFilter]);

  const [currentQ, setCurrentQ] = useState(null);
  const [phase, setPhase] = useState('setup'); // 'setup' | 'intro' | 'thinking'
  const [totalMs, setTotalMs] = useState(effectiveMinutes * 60 * 1000);
  const [remainingMs, setRemainingMs] = useState(effectiveMinutes * 60 * 1000);
  const deadlineRef = useRef(0);

  const [timeUpReached, setTimeUpReached] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [visiblePointsCount, setVisiblePointsCount] = useState(1); // Reveal point-by-point!
  const [lightbox, setLightbox] = useState(null);
  const [showExitModal, setShowExitModal] = useState(false);

  // Register guard while active essay think timer is running and not revealed yet
  useEffect(() => {
    if ((phase === 'thinking' || phase === 'intro') && !timeUpReached && !showAnswer && currentQ) {
      setUnsavedSession({ label: `Suy nghĩ tự luận (${currentQ.id})`, answeredCount: 0, totalCount: 1 });
    } else {
      setUnsavedSession(null);
    }
    return () => setUnsavedSession(null);
  }, [phase, timeUpReached, showAnswer, currentQ, setUnsavedSession]);

  const beginThinking = (picked) => {
    const durMs = effectiveMinutes * 60 * 1000;
    setCurrentQ(picked);
    setTotalMs(durMs);
    setRemainingMs(durMs);
    setTimeUpReached(false);
    setShowAnswer(false);
    setVisiblePointsCount(1);

    if (reduce) {
      deadlineRef.current = Date.now() + durMs;
      setPhase('thinking');
    } else {
      setPhase('intro');
    }
  };

  // Short transition screen auto-advances into thinking timer after 750ms
  useEffect(() => {
    if (phase !== 'intro') return;
    const t = setTimeout(() => {
      deadlineRef.current = Date.now() + totalMs;
      setPhase('thinking');
    }, 750);
    return () => clearTimeout(t);
  }, [phase, totalMs]);

  useEffect(() => {
    if (initialQuestionId) {
      const found = questions.find((q) => q.id === initialQuestionId && q.questionType === 'essay');
      if (found) beginThinking(found);
    }
  }, [initialQuestionId, questions]);

  // Real-time wall-clock countdown
  useEffect(() => {
    if (phase !== 'thinking' || timeUpReached) return;
    const t = setInterval(() => {
      const rem = Math.max(0, deadlineRef.current - Date.now());
      setRemainingMs(rem);
      if (rem <= 0) {
        clearInterval(t);
        setTimeUpReached(true);
        setShowAnswer(true);
        setVisiblePointsCount(1);
        addStudyTime(Math.round(totalMs / 1000));
        addActivity({
          title: `Suy nghĩ tự luận (${effectiveMinutes} phút): ${currentQ?.id || ''}`,
          detail: 'Hết giờ — Đối chiếu đáp án mẫu',
        });
      }
    }, 150);
    return () => clearInterval(t);
  }, [phase, timeUpReached, totalMs, effectiveMinutes, currentQ, addStudyTime, addActivity]);

  const handleFinishEarlyAndReveal = () => {
    const spentSec = Math.max(5, Math.round((totalMs - remainingMs) / 1000));
    if (!showAnswer && !timeUpReached) {
      addStudyTime(spentSec);
      addActivity({
        title: `Suy nghĩ tự luận: ${currentQ?.id || ''}`,
        detail: 'Đã hoàn thành suy nghĩ & mở đáp án',
      });
    }
    setShowAnswer(true);
    setVisiblePointsCount(1);
  };

  if (phase === 'setup' || !currentQ) {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <button
            onClick={onExit}
            className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Quay lại Study Mode
          </button>
          <h1 className="text-xl font-bold text-slate-900">
            {mode === 'basic'
              ? '1. Chế độ Tự luận cơ bản — Suy nghĩ 5 phút'
              : '2. Chế độ Tự luận nâng cao (Phân tích – So sánh – Đánh giá – Vận dụng)'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Đọc đề, tự lập dàn ý ra giấy theo vòng tròn tiến trình thời gian thực; khi hoàn thành hoặc hết giờ, mở lần lượt từng luận điểm đáp án mẫu để tự đối chiếu.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Nguồn câu hỏi</label>
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
              >
                <option value="ALL">Đề cương + Mở rộng</option>
                <option value="outline">Chỉ Đề cương</option>
                <option value="extension">Chỉ Mở rộng (chính thức/Bài/)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Bài học</label>
              <select
                value={lessonFilter}
                onChange={(e) => setLessonFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
              >
                <option value="ALL">Tất cả 7 bài</option>
                {LESSONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.code} — {l.shortTitle}
                  </option>
                ))}
              </select>
            </div>

            {mode === 'advanced' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Nhóm yêu cầu tư duy</label>
                  <select
                    value={skillFilter}
                    onChange={(e) => setSkillFilter(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
                  >
                    <option value="ALL">Tất cả câu nâng cao</option>
                    <option value="phân tích">Phân tích</option>
                    <option value="so sánh">So sánh</option>
                    <option value="đánh giá">Nhận xét / Đánh giá</option>
                    <option value="vận dụng">Liên hệ / Vận dụng thực tiễn</option>
                    <option value="giải thích">Giải thích</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Thời gian suy nghĩ</label>
                  <div className="flex gap-2">
                    <select
                      value={durationChoice}
                      onChange={(e) => setDurationChoice(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
                    >
                      <option value="5">5 phút</option>
                      <option value="10">10 phút</option>
                      <option value="15">15 phút</option>
                      <option value="custom">Tùy chỉnh</option>
                    </select>
                    {durationChoice === 'custom' && (
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={customMinutes}
                        onChange={(e) => setCustomMinutes(Math.max(1, Number(e.target.value)))}
                        className="w-20 rounded-xl border border-slate-300 px-2.5 py-2 text-sm font-semibold outline-none"
                      />
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <span className="text-xs text-slate-500">
              Có <strong>{pool.length}</strong> câu hỏi tự luận phù hợp • Đồng hồ suy nghĩ:{' '}
              <strong>{effectiveMinutes} phút</strong>
            </span>
            <button
              disabled={pool.length === 0}
              onClick={() => beginThinking(pool[Math.floor(Math.random() * pool.length)])}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
            >
              <Play className="h-4 w-4" />
              Chọn ngẫu nhiên 1 câu & Bắt đầu {effectiveMinutes} phút
            </button>
          </div>
        </div>

        {pool.length > 0 && (
          <StaggerGroup stagger={0.04} className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-500">
              Hoặc chọn trực tiếp một câu tự luận bên dưới để bắt đầu đồng hồ {effectiveMinutes} phút:
            </div>
            {pool.slice(0, 20).map((q) => (
              <StaggerItem
                key={q.id}
                onClick={() => beginThinking(q)}
                className="ed-card-interactive cursor-pointer rounded-xl border border-slate-200 bg-white p-4 hover:border-sky-300"
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="indigo">{SECTION_LABELS[q.section]}</Badge>
                    <Badge variant="blue">{q.lessonId}</Badge>
                    {q.questionMeta && <Badge variant="amber">{q.questionMeta}</Badge>}
                    {appState.essayProgress?.[q.id]?.studied && (
                      <Badge variant="emerald">Đã học</Badge>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400">{q.sourceFile}</span>
                </div>
                <p className="line-clamp-2 text-sm font-medium text-slate-800">{q.question}</p>
              </StaggerItem>
            ))}
          </StaggerGroup>
        )}
      </div>
    );
  }

  // Short Focused Intro Transition Screen (Section XII.7.A)
  if (phase === 'intro') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.28, ease: EASE_OUT }}
        className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-2xs"
      >
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-sm">
          <PenTool className="h-7 w-7" />
        </div>
        <Badge variant="blue">
          {currentQ.lessonId} • Chuẩn bị suy nghĩ {effectiveMinutes} phút
        </Badge>
        <h2 className="mt-3 text-lg font-bold text-slate-900">
          Chuẩn bị giấy nháp để tự lập dàn ý các luận điểm chính
        </h2>
        <p className="mt-1 text-xs text-slate-500">Đang mở đề bài và khởi động đồng hồ...</p>
      </motion.div>
    );
  }

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const progressPct = totalMs > 0 ? Math.max(0, Math.min(100, (remainingMs / totalMs) * 100)) : 0;
  const isWarning60 = !timeUpReached && secondsLeft > 0 && secondsLeft <= 60;

  const progress = appState.essayProgress?.[currentQ.id] || { studied: false, checkedPoints: [] };
  const isStudied = Boolean(progress.studied);
  const checkedPoints = progress.checkedPoints || [];

  const rubricItems =
    currentQ.rubric && currentQ.rubric.length > 0
      ? currentQ.rubric
      : (currentQ.answer || '')
          .split('\n')
          .filter((x) => x.trim())
          .map((x) => ({ score: '', content: x.trim() }));

  const togglePoint = (idx) => {
    const next = checkedPoints.includes(idx)
      ? checkedPoints.filter((x) => x !== idx)
      : [...checkedPoints, idx];
    toggleEssayStudied(currentQ.id, next);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT }}
      className="space-y-5"
    >
      {/* Top Countdown & Circular Progress Header */}
      <div
        className={`rounded-2xl border bg-white p-5 transition-colors ${
          isWarning60 ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (!timeUpReached && !showAnswer) {
                  playWarningCue();
                  setShowExitModal(true);
                } else {
                  setPhase('setup');
                }
              }}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="indigo">{SECTION_LABELS[currentQ.section]}</Badge>
                <Badge variant="blue">{currentQ.lessonId}</Badge>
                {currentQ.questionMeta && <Badge variant="amber">{currentQ.questionMeta}</Badge>}
                {isWarning60 && <Badge variant="amber">Còn dưới 60 giây!</Badge>}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Nguồn: {currentQ.sourceFile} ({currentQ.id})
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Circular Countdown Ring */}
            <CircularProgressRing
              percent={progressPct}
              size={76}
              strokeWidth={6}
              animateFromZero={false}
              strokeColor={timeUpReached ? '#059669' : isWarning60 ? '#d97706' : '#0284c7'}
            >
              <span
                className={`text-xs font-bold tabular-nums ${
                  isWarning60 ? 'text-amber-700' : 'text-slate-900'
                }`}
              >
                {formatTime(secondsLeft)}
              </span>
            </CircularProgressRing>

            <div className="flex flex-wrap gap-2">
              {!showAnswer ? (
                <button
                  onClick={handleFinishEarlyAndReveal}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Hoàn thành suy nghĩ & Xem đáp án
                </button>
              ) : (
                <button
                  onClick={() => setShowAnswer(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  Ẩn đáp án để tự nhớ lại
                </button>
              )}

              {pool.length > 1 && (
                <button
                  onClick={() => beginThinking(pool[Math.floor(Math.random() * pool.length)])}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Câu khác
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Depleting Linear Time Bar */}
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            style={{ width: `${progressPct}%`, transition: 'width 150ms linear' }}
            className={`h-full rounded-full ${
              timeUpReached ? 'bg-emerald-500' : isWarning60 ? 'bg-amber-500' : 'bg-sky-600'
            }`}
          />
        </div>

        {/* Time-Up Notification Banner */}
        <ExpandCollapse open={timeUpReached}>
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-emerald-900">
            <Clock className="h-4 w-4 text-emerald-600" />
            <span>
              Đã kết thúc {effectiveMinutes} phút suy nghĩ! Hãy mở lần lượt từng luận điểm bên dưới để đối chiếu với dàn ý trên giấy của bạn.
            </span>
          </div>
        </ExpandCollapse>
      </div>

      {/* Prompt Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="whitespace-pre-line text-base font-bold leading-relaxed text-slate-900">
          {currentQ.question}
        </h2>
        {currentQ.stimulus && (
          <div className="mt-3 whitespace-pre-line rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700">
            {currentQ.stimulus}
          </div>
        )}
        {currentQ.images?.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {currentQ.images.map((im, i) => (
              <div
                key={i}
                onClick={() => setLightbox({ src: `./${im}`, caption: currentQ.id })}
                className="group relative cursor-zoom-in rounded-xl border border-slate-200 bg-slate-50 p-2"
              >
                <img src={`./${im}`} alt="" className="max-h-56 w-full object-contain" />
                <div className="absolute right-2 top-2 rounded-lg bg-slate-900/75 p-1 text-white opacity-0 group-hover:opacity-100">
                  <ZoomIn className="h-4 w-4" />
                </div>
              </div>
            ))}
          </div>
        )}
        {currentQ.tables?.map((tbl, i) => <DataTable key={i} rows={tbl} />)}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-100 bg-sky-50/60 px-4 py-3 text-xs text-sky-950">
          <span>
            <strong>Quy trình:</strong> Tự suy nghĩ và trình bày dàn ý ra giấy nháp bên ngoài website. Đáp án chỉ mở khi hết giờ hoặc khi bạn chủ động nhấn xem.
          </span>
          <button
            onClick={() => openTheoryLesson(currentQ.lessonId)}
            className="inline-flex items-center gap-1 font-bold text-sky-700 hover:underline"
          >
            <BookOpen className="h-3.5 w-3.5" /> Lý thuyết {currentQ.lessonId}{' '}
            <ExternalLink className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Progressive Point-by-Point Sample Answer Comparison */}
      <ExpandCollapse open={showAnswer}>
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-emerald-950">
                Đáp án mẫu & Đối chiếu từng luận điểm ({Math.min(visiblePointsCount, rubricItems.length)}/{rubricItems.length} ý đang mở)
              </h3>
              <p className="text-xs text-slate-500">
                Đã tự đánh dấu nắm vững: {checkedPoints.length}/{rubricItems.length} ý.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {visiblePointsCount < rubricItems.length && (
                <>
                  <button
                    onClick={() => setVisiblePointsCount((c) => Math.min(rubricItems.length, c + 1))}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Mở ý tiếp theo ({visiblePointsCount + 1}/{rubricItems.length})
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setVisiblePointsCount(rubricItems.length)}
                    className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    Mở toàn bộ {rubricItems.length} ý
                  </button>
                </>
              )}

              <button
                onClick={() => {
                  toggleEssayStudied(currentQ.id);
                  showToast(
                    isStudied
                      ? `Đã bỏ đánh dấu học câu ${currentQ.id}`
                      : `Đã đánh dấu đã học câu ${currentQ.id}`
                  );
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                  isStudied
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {isStudied ? 'Đã đánh dấu học' : 'Đánh dấu đã học'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-700">
                  <th className="w-24 px-3.5 py-2.5 font-semibold">Ý</th>
                  <th className="px-3.5 py-2.5 font-semibold">Nội dung cần đạt</th>
                  <th className="w-32 px-3.5 py-2.5 text-center font-semibold">Đã nắm được</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rubricItems.slice(0, visiblePointsCount).map((it, idx) => {
                  const checked = checkedPoints.includes(idx);
                  return (
                    <motion.tr
                      key={idx}
                      initial={reduce ? { opacity: 1 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, ease: EASE_OUT }}
                      className={checked ? 'bg-emerald-50/50' : 'hover:bg-slate-50/60'}
                    >
                      <td className="px-3.5 py-2.5 text-xs font-bold text-slate-700">
                        {idx + 1}
                        {it.score ? (
                          <span className="mt-0.5 block font-semibold text-emerald-700">
                            ({it.score})
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3.5 py-2.5 leading-relaxed text-slate-800">{it.content}</td>
                      <td className="px-3.5 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePoint(idx)}
                          className="h-4 w-4 cursor-pointer rounded border-slate-300 text-emerald-600"
                        />
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </ExpandCollapse>

      <ImageLightbox
        src={lightbox?.src}
        caption={lightbox?.caption}
        onClose={() => setLightbox(null)}
      />

      <AnimatedModal open={showExitModal} onClose={() => setShowExitModal(false)}>
        <div className="flex items-center gap-3 text-rose-600">
          <AlertTriangle className="h-6 w-6 shrink-0" />
          <h3 className="text-base font-bold text-slate-900">Cảnh báo mất tiến trình suy nghĩ!</h3>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Đồng hồ suy nghĩ tự luận (còn <strong>{formatTime(secondsLeft)}</strong>) vẫn đang chạy. Nếu thoát lúc này, phiên tự luận đang làm sẽ bị hủy.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            onClick={() => setShowExitModal(false)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Tiếp tục suy nghĩ
          </button>
          <button
            onClick={() => {
              setShowExitModal(false);
              setUnsavedSession(null);
              setPhase('setup');
            }}
            className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Thoát & Hủy phiên
          </button>
        </div>
      </AnimatedModal>
    </motion.div>
  );
}

export function StudyModeView() {
  const { questions, appState, updatePreference, studyLaunch, resolveWrongQuestion } = useApp();

  const [subMode, setSubMode] = useState('hub');
  const [launchQuestionId, setLaunchQuestionId] = useState(null);
  const [runnerSession, setRunnerSession] = useState(null);

  // 3. Extreme Mode settings
  const [exSource, setExSource] = useState('ALL');
  const [exLesson, setExLesson] = useState('ALL');
  const [exPresetSec, setExPresetSec] = useState('15');
  const [exCustomSec, setExCustomSec] = useState(8);
  const [exCount, setExCount] = useState(20);
  const [exStrict, setExStrict] = useState(true);
  const soundEnabled = Boolean(appState.preferences?.extremeSoundEnabled);

  // 4. Wrong Bank filters
  const [wrongSection, setWrongSection] = useState('ALL');
  const [wrongSubject, setWrongSubject] = useState('ALL');
  const [wrongLesson, setWrongLesson] = useState('ALL');
  const [wrongType, setWrongType] = useState('ALL');

  // 5. Random Practice settings
  const [randSource, setRandSource] = useState('ALL');
  const [randSubject, setRandSubject] = useState('ALL');
  const [randLesson, setRandLesson] = useState('ALL');
  const [randType, setRandType] = useState('multiple_choice');
  const [randCount, setRandCount] = useState(20);
  const [randMinutes, setRandMinutes] = useState(0);

  useEffect(() => {
    if (!studyLaunch) return;
    if (studyLaunch.mode) setSubMode(studyLaunch.mode);
    setLaunchQuestionId(studyLaunch.questionId || null);
    setRunnerSession(null);
  }, [studyLaunch]);

  const allWrongObjective = useMemo(() => {
    return questions.filter((q) => {
      if (q.questionType === 'essay') return false;
      const w = appState.wrongBank?.[q.id];
      return w && !w.resolved;
    });
  }, [questions, appState.wrongBank]);

  const filteredWrongQuestions = useMemo(() => {
    return allWrongObjective.filter((q) => {
      if (wrongSection !== 'ALL' && q.section !== wrongSection) return false;
      if (wrongSubject !== 'ALL' && q.subject !== wrongSubject) return false;
      if (wrongLesson !== 'ALL' && q.lessonId !== wrongLesson) return false;
      if (wrongType !== 'ALL' && q.questionType !== wrongType) return false;
      return true;
    });
  }, [allWrongObjective, wrongSection, wrongSubject, wrongLesson, wrongType]);

  if (runnerSession) {
    return (
      <QuestionRunner
        title={runnerSession.title}
        items={runnerSession.items}
        mode={runnerSession.mode}
        isExtreme={Boolean(runnerSession.isExtreme)}
        totalSeconds={runnerSession.totalSeconds || 0}
        perQuestionSeconds={runnerSession.perQuestionSeconds || 0}
        strictNoBack={runnerSession.strictNoBack || false}
        onExit={() => setRunnerSession(null)}
      />
    );
  }

  if (subMode === 'essay_basic') {
    return (
      <EssayThinkStudio
        mode="basic"
        initialQuestionId={launchQuestionId}
        onExit={() => {
          setLaunchQuestionId(null);
          setSubMode('hub');
        }}
      />
    );
  }

  if (subMode === 'essay_adv') {
    return (
      <EssayThinkStudio
        mode="advanced"
        initialQuestionId={launchQuestionId}
        onExit={() => {
          setLaunchQuestionId(null);
          setSubMode('hub');
        }}
      />
    );
  }

  // 3. EXTREME MODE
  if (subMode === 'extreme') {
    const effectiveExSec =
      exPresetSec === 'custom' ? Math.max(2, Number(exCustomSec) || 10) : Number(exPresetSec);

    const mcPool = questions.filter((q) => {
      if (q.questionType !== 'multiple_choice') return false;
      if (q.tables?.length > 0 || (q.stimulus && q.stimulus.length > 220)) return false;
      if (exSource !== 'ALL' && q.section !== exSource) return false;
      if (exLesson !== 'ALL' && q.lessonId !== exLesson) return false;
      return true;
    });

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
        className="space-y-5"
      >
        <div className="rounded-2xl border border-amber-200 bg-white p-6">
          <button
            onClick={() => setSubMode('hub')}
            className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Quay lại Study Mode
          </button>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-amber-100 p-2.5 text-amber-700">
                <Flame className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  3. Extreme Mode — Luyện tốc độ phản xạ cực đoan
                </h1>
                <p className="text-sm text-slate-500">
                  Thanh thời gian giảm dần theo thời gian thực, cảnh báo trực quan khi còn ≤ 3 giây, theo dõi chuỗi câu đúng liên tiếp!
                </p>
              </div>
            </div>

            <button
              onClick={() => updatePreference('extremeSoundEnabled', !soundEnabled)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                soundEnabled
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              Âm thanh cảnh báo: {soundEnabled ? 'Bật' : 'Tắt (Mặc định)'}
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Nguồn câu hỏi</label>
              <select
                value={exSource}
                onChange={(e) => setExSource(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
              >
                <option value="ALL">Đề cương + Mở rộng</option>
                <option value="outline">Chỉ Đề cương</option>
                <option value="extension">Chỉ Mở rộng</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Bài học</label>
              <select
                value={exLesson}
                onChange={(e) => setExLesson(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
              >
                <option value="ALL">Tất cả 7 bài</option>
                {LESSONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.code} — {l.shortTitle}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Thời gian / câu</label>
              <div className="flex gap-2">
                <select
                  value={exPresetSec}
                  onChange={(e) => setExPresetSec(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
                >
                  <option value="15">15 giây / câu</option>
                  <option value="10">10 giây / câu</option>
                  <option value="5">5 giây / câu</option>
                  <option value="3">3 giây / câu</option>
                  <option value="custom">Tùy chỉnh</option>
                </select>
                {exPresetSec === 'custom' && (
                  <input
                    type="number"
                    min={2}
                    max={120}
                    value={exCustomSec}
                    onChange={(e) => setExCustomSec(Math.max(2, Number(e.target.value)))}
                    className="w-20 rounded-xl border border-slate-300 px-2.5 py-2 text-sm font-semibold outline-none"
                  />
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Số lượng câu</label>
              <input
                type="number"
                min={5}
                max={100}
                value={exCount}
                onChange={(e) => setExCount(Math.max(5, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={exStrict}
                onChange={(e) => setExStrict(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-amber-600"
              />
              Bật chế độ nghiêm ngặt (không cho phép quay lại câu trước)
            </label>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <span className="text-xs text-slate-500">
              Khả dụng: <strong>{mcPool.length}</strong> câu trắc nghiệm ngắn • Tốc độ:{' '}
              <strong>{effectiveExSec} giây/câu</strong>
            </span>
            <button
              disabled={mcPool.length === 0}
              onClick={() => {
                const picked = [...mcPool].sort(() => Math.random() - 0.5).slice(0, exCount);
                setRunnerSession({
                  title: `Extreme Mode — ${effectiveExSec}s/câu${exStrict ? ' (Nghiêm ngặt)' : ''}`,
                  items: picked,
                  mode: 'timed_per_q',
                  isExtreme: true,
                  perQuestionSeconds: effectiveExSec,
                  strictNoBack: exStrict,
                });
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-40"
            >
              <Flame className="h-4 w-4" />
              Bắt đầu Extreme Mode
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  // 4. WRONG QUESTIONS PRACTICE
  if (subMode === 'wrong') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <button
                onClick={() => setSubMode('hub')}
                className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Quay lại Study Mode
              </button>
              <h1 className="text-xl font-bold text-slate-900">
                4. Luyện tập các câu hỏi khách quan từng trả lời sai
              </h1>
              <p className="text-sm text-slate-500">
                Lọc linh hoạt theo Đề cương, Mở rộng, Lịch sử, Địa lí, từng bài và từng dạng câu hỏi.
              </p>
            </div>

            <button
              disabled={filteredWrongQuestions.length === 0}
              onClick={() =>
                setRunnerSession({
                  title: `Ôn tập câu sai (${filteredWrongQuestions.length} câu)`,
                  items: filteredWrongQuestions,
                  mode: 'normal',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Luyện ngay ({filteredWrongQuestions.length} câu)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 border-t border-slate-100 pt-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Phân vùng</label>
              <select
                value={wrongSection}
                onChange={(e) => setWrongSection(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
              >
                <option value="ALL">Tất cả (Đề cương + Mở rộng)</option>
                <option value="outline">Chỉ Đề cương</option>
                <option value="extension">Chỉ Mở rộng</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Phân môn</label>
              <select
                value={wrongSubject}
                onChange={(e) => setWrongSubject(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
              >
                <option value="ALL">Lịch sử & Địa lí</option>
                <option value="history">Lịch sử</option>
                <option value="geography">Địa lí</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Từng bài</label>
              <select
                value={wrongLesson}
                onChange={(e) => setWrongLesson(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
              >
                <option value="ALL">Tất cả 7 bài</option>
                {LESSONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.code} — {l.shortTitle}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Dạng câu hỏi</label>
              <select
                value={wrongType}
                onChange={(e) => setWrongType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
              >
                <option value="ALL">Tất cả dạng khách quan</option>
                <option value="multiple_choice">Trắc nghiệm</option>
                <option value="true_false">Đúng / Sai</option>
                <option value="short_answer">Trả lời ngắn</option>
              </select>
            </div>
          </div>
        </div>

        {filteredWrongQuestions.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="Không có câu sai nào trong phạm vi lọc"
            description="Hiện tại bạn không có câu hỏi khách quan nào chưa khắc phục khớp với bộ lọc trên."
          />
        ) : (
          <StaggerGroup stagger={0.04} className="space-y-2.5">
            {filteredWrongQuestions.map((q) => (
              <StaggerItem
                key={q.id}
                className="ed-card flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-white p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    <Badge variant="indigo">{SECTION_LABELS[q.section]}</Badge>
                    <Badge variant="blue">{q.lessonId}</Badge>
                    <Badge variant="slate">{QUESTION_TYPE_LABELS[q.questionType]}</Badge>
                    <Badge variant="rose">Sai {appState.wrongBank[q.id]?.wrongCount} lần</Badge>
                  </div>
                  <p className="line-clamp-2 text-sm font-medium text-slate-800">{q.question}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() =>
                      setRunnerSession({
                        title: `Ôn câu sai — ${q.id}`,
                        items: [q],
                        mode: 'normal',
                      })
                    }
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Làm lại
                  </button>
                  <button
                    onClick={() => resolveWrongQuestion(q.id)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Đã nắm vững
                  </button>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        )}
      </div>
    );
  }

  // 5. RANDOM PRACTICE
  if (subMode === 'random') {
    const pool = questions.filter((q) => {
      if (q.questionType === 'essay') return false;
      if (randSource !== 'ALL' && q.section !== randSource) return false;
      if (randSubject !== 'ALL' && q.subject !== randSubject) return false;
      if (randLesson !== 'ALL' && q.lessonId !== randLesson) return false;
      if (randType !== 'ALL' && q.questionType !== randType) return false;
      return true;
    });

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
        className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5"
      >
        <div>
          <button
            onClick={() => setSubMode('hub')}
            className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Quay lại Study Mode
          </button>
          <h1 className="text-xl font-bold text-slate-900">5. Luyện tập ngẫu nhiên tùy chỉnh</h1>
          <p className="text-sm text-slate-500">
            Trộn câu hỏi khách quan từ Chỉ Đề cương, Chỉ Mở rộng hoặc Kết hợp cả hai phân vùng.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Nguồn phân vùng</label>
            <select
              value={randSource}
              onChange={(e) => setRandSource(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
            >
              <option value="outline">Chỉ Đề cương</option>
              <option value="extension">Chỉ Mở rộng</option>
              <option value="ALL">Kết hợp cả hai (Đề cương + Mở rộng)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Phân môn</label>
            <select
              value={randSubject}
              onChange={(e) => setRandSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
            >
              <option value="ALL">Lịch sử & Địa lí</option>
              <option value="history">Lịch sử</option>
              <option value="geography">Địa lí</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Bài học</label>
            <select
              value={randLesson}
              onChange={(e) => setRandLesson(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
            >
              <option value="ALL">Tất cả 7 bài</option>
              {LESSONS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.code} — {l.shortTitle}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Dạng câu hỏi</label>
            <select
              value={randType}
              onChange={(e) => setRandType(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
            >
              <option value="ALL">Tất cả dạng khách quan</option>
              <option value="multiple_choice">Trắc nghiệm</option>
              <option value="true_false">Đúng / Sai</option>
              <option value="short_answer">Trả lời ngắn</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Số lượng câu</label>
            <input
              type="number"
              min={1}
              max={120}
              value={randCount}
              onChange={(e) => setRandCount(Math.max(1, Number(e.target.value)))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Tổng thời gian (phút, 0 = không giới hạn)
            </label>
            <input
              type="number"
              min={0}
              max={180}
              value={randMinutes}
              onChange={(e) => setRandMinutes(Math.max(0, Number(e.target.value)))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <span className="text-xs text-slate-500">
            Ngân hàng phù hợp: <strong>{pool.length}</strong> câu
          </span>
          <button
            disabled={pool.length === 0}
            onClick={() => {
              const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, randCount);
              setRunnerSession({
                title: `Luyện tập ngẫu nhiên (${
                  randSource === 'outline'
                    ? 'Chỉ Đề cương'
                    : randSource === 'extension'
                    ? 'Chỉ Mở rộng'
                    : 'Đề cương + Mở rộng'
                })`,
                items: picked,
                mode: randMinutes > 0 ? 'timed_total' : 'normal',
                totalSeconds: randMinutes * 60,
              });
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
          >
            <Shuffle className="h-4 w-4" />
            Bắt đầu luyện ngẫu nhiên
          </button>
        </div>
      </motion.div>
    );
  }

  // STUDY MODE HUB
  const cards = [
    {
      id: 'essay_basic',
      title: '1. Tự luận cơ bản — 5 phút',
      desc: 'Màn hình chuẩn bị ngắn, vòng tròn tiến trình 5 phút, cảnh báo khi còn 60 giây và mở đáp án mẫu lần lượt từng luận điểm.',
      icon: PenTool,
      color: 'bg-sky-50 text-sky-600',
    },
    {
      id: 'essay_adv',
      title: '2. Tự luận nâng cao (5 / 10 / 15 / Tùy chỉnh)',
      desc: 'Ưu tiên câu hỏi phân tích, so sánh, đánh giá, liên hệ và vận dụng thực tiễn với thời gian suy nghĩ linh hoạt và hướng dẫn chấm chi tiết.',
      icon: Sparkles,
      color: 'bg-indigo-50 text-indigo-600',
    },
    {
      id: 'extreme',
      title: '3. Extreme Mode (15s / 10s / 5s / 3s / Tùy chỉnh)',
      desc: 'Thanh thời gian thực giảm dần, cảnh báo trực quan khi còn ≤ 3 giây, đếm chuỗi câu đúng liên tiếp và âm thanh tùy chọn.',
      icon: Flame,
      color: 'bg-amber-50 text-amber-600',
    },
    {
      id: 'wrong',
      title: `4. Luyện tập câu sai (${allWrongObjective.length})`,
      desc: 'Tổng hợp các câu khách quan từng trả lời sai; hỗ trợ lọc theo Đề cương, Mở rộng, Lịch sử, Địa lí, từng bài và từng dạng câu.',
      icon: AlertCircle,
      color: 'bg-rose-50 text-rose-600',
    },
    {
      id: 'random',
      title: '5. Luyện tập ngẫu nhiên',
      desc: 'Bốc câu hỏi ngẫu nhiên từ Chỉ Đề cương, Chỉ Mở rộng hoặc Kết hợp cả hai theo số lượng và dạng câu hỏi tự chọn.',
      icon: Shuffle,
      color: 'bg-emerald-50 text-emerald-600',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <Badge variant="amber">STUDY MODE</Badge>
        <h1 className="mt-2 text-xl font-bold text-slate-900">
          Chế độ học tập & Rèn kỹ năng chuyên biệt
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Các công cụ bổ trợ rèn tư duy tự luận trên giấy, tốc độ phản xạ trắc nghiệm và khắc phục lỗ hổng kiến thức.
        </p>
      </div>

      <StaggerGroup stagger={0.06} className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <StaggerItem key={c.id}>
              <button
                onClick={() => setSubMode(c.id)}
                className="ed-card-interactive group flex h-full w-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left hover:border-sky-300"
              >
                <div>
                  <div className={`ed-card-icon inline-flex rounded-xl p-3 ${c.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-slate-900">{c.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{c.desc}</p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sky-600 transition-transform duration-200 group-hover:translate-x-1">
                  Mở chế độ này →
                </div>
              </button>
            </StaggerItem>
          );
        })}
      </StaggerGroup>
    </div>
  );
}
