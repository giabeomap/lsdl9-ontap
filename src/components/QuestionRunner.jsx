import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  RotateCcw,
  Send,
  XCircle,
  AlertTriangle,
  ZoomIn,
  Check,
  FileText,
  Printer,
  Download,
  BookOpen,
  Flame,
  Volume2,
  VolumeX,
  Award,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import {
  DIFFICULTY_LABELS,
  LESSON_MAP,
  QUESTION_TYPE_LABELS,
  SECTION_LABELS,
  checkShortAnswer,
  formatTime,
  formatDurationText,
} from '../utils/helpers';
import {
  playUrgentTick,
  playCorrectCue,
  playTimeoutOrWrongCue,
  playTapSfx,
  playSelectSfx,
  playWarningCue,
  playCompleteCue,
} from '../utils/sound';
import { Badge, DataTable, ImageLightbox } from './Common';
import {
  AnimatedCountUp,
  AnimatedModal,
  AnimatedProgressBar,
  CircularProgressRing,
  EASE_OUT,
  ExpandCollapse,
  SlidingTabs,
  StaggerGroup,
  StaggerItem,
} from './MotionPrimitives';

const EXAM_PART_LABELS = {
  multiple_choice: 'Phần I — Trắc nghiệm',
  true_false: 'Phần II — Đúng / Sai',
  short_answer: 'Phần III — Trả lời ngắn',
  essay: 'Phần IV — Tự luận',
};

export function QuestionRunner({
  title,
  items,
  mode = 'normal', // 'normal' | 'timed_total' | 'timed_per_q' | 'exam'
  isExtreme = false,
  totalSeconds = 0,
  perQuestionSeconds = 0,
  strictNoBack = false,
  onExit,
  onCompleteExam = null,
  onPrintExam = null,
  onExportExamDocx = null,
  onExportAnswerDocx = null,
}) {
  const {
    appState,
    updatePreference,
    recordAnswer,
    addStudyTime,
    addActivity,
    openTheoryLesson,
    setUnsavedSession,
  } = useApp();
  const reduce = useReducedMotion();

  const soundEnabled = Boolean(appState.preferences?.extremeSoundEnabled);
  const sfxEnabled = appState.preferences?.interactiveSfxEnabled ?? true;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [slideDir, setSlideDir] = useState(1); // 1: forward, -1: backward
  const [isTransitioning, setIsTransitioning] = useState(false);

  const [answers, setAnswers] = useState({});
  const [checkedInstant, setCheckedInstant] = useState({});
  const [recordedInstant, setRecordedInstant] = useState({});
  const [tfExpandedExp, setTfExpandedExp] = useState({}); // { [qId_stKey]: boolean }
  const [saRefOpen, setSaRefOpen] = useState({}); // { [qId]: boolean } toggle a1, a2 reference answers
  const [flagged, setFlagged] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState(null);
  const [reviewFilter, setReviewFilter] = useState('all');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Extreme Mode live streak & interim counters (Section XII.7.B)
  const [liveStreak, setLiveStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [liveCompleted, setLiveCompleted] = useState(0);
  const [liveCorrect, setLiveCorrect] = useState(0);

  // Wall-clock drift-free deadline reference (Section XII.8)
  const sessionKey = useMemo(
    () => `web_lsdl9_timer_${title}_${items.length}_${mode}_${totalSeconds}`,
    [title, items.length, mode, totalSeconds]
  );

  const activeDurationMs =
    mode === 'timed_total' || mode === 'exam'
      ? totalSeconds * 1000
      : mode === 'timed_per_q'
      ? perQuestionSeconds * 1000
      : 0;

  const deadlineRef = useRef(0);
  const lastTickSecondRef = useRef(null);

  const initDeadline = (durMs, persistSession = false) => {
    if (durMs <= 0) return 0;
    if (persistSession) {
      try {
        const saved = sessionStorage.getItem(sessionKey);
        if (saved && Number(saved) > Date.now()) {
          return Number(saved);
        }
        const nextEnd = Date.now() + durMs;
        sessionStorage.setItem(sessionKey, String(nextEnd));
        return nextEnd;
      } catch {
        return Date.now() + durMs;
      }
    }
    return Date.now() + durMs;
  };

  const [remainingMs, setRemainingMs] = useState(() => {
    const end = initDeadline(activeDurationMs, mode === 'timed_total' || mode === 'exam');
    deadlineRef.current = end;
    return end > 0 ? Math.max(0, end - Date.now()) : 0;
  });

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const timeProgressPct =
    activeDurationMs > 0 ? Math.max(0, Math.min(100, (remainingMs / activeDurationMs) * 100)) : 100;

  const startTimeRef = useRef(Date.now());
  const submittedRef = useRef(false);
  const [elapsedFinal, setElapsedFinal] = useState(0);

  const currentQ = items[currentIndex];
  const answersRef = useRef(answers);
  answersRef.current = answers;

  // Accidental-click guard during slide transition (Section XII.6.C)
  const navigateToQuestion = (nextIdx, dir = 1) => {
    if (nextIdx < 0 || nextIdx >= items.length || nextIdx === currentIndex) return;
    playTapSfx();
    setSlideDir(dir);
    setIsTransitioning(true);
    setCurrentIndex(nextIdx);
    setTimeout(() => setIsTransitioning(false), 210);
  };

  // Grade a single objective question; essays are strictly NOT auto-graded!
  const gradeQuestion = (q, ans) => {
    if (q.questionType === 'essay') {
      return { isObjective: false, answered: false, isCorrect: null, scoreRatio: 0 };
    }
    if (q.questionType === 'multiple_choice') {
      const answered = Boolean(ans);
      const isCorrect = answered && ans === q.answer;
      return { isObjective: true, answered, isCorrect, scoreRatio: isCorrect ? 1 : 0 };
    }
    if (q.questionType === 'true_false') {
      const map = ans || {};
      const stCount = q.statements.length;
      const answeredCount = q.statements.filter((st) => typeof map[st.key] === 'boolean').length;
      const correctCount = q.statements.filter((st) => map[st.key] === st.answer).length;
      const answered = answeredCount > 0;
      const isCorrect = stCount > 0 && answeredCount === stCount && correctCount === stCount;
      let scoreRatio = 0;
      if (stCount === 4) {
        if (correctCount === 1) scoreRatio = 0.1;
        else if (correctCount === 2) scoreRatio = 0.25;
        else if (correctCount === 3) scoreRatio = 0.5;
        else if (correctCount === 4) scoreRatio = 1.0;
      } else {
        scoreRatio = stCount > 0 ? correctCount / stCount : 0;
      }
      return {
        isObjective: true,
        answered,
        isCorrect,
        scoreRatio,
        correctCount,
        totalStatements: stCount,
      };
    }
    if (q.questionType === 'short_answer') {
      if (q.subItems?.b1 && q.subItems?.b2) {
        const obj = typeof ans === 'object' && ans !== null ? ans : {};
        const v1 = String(obj.b1 ?? '').trim();
        const v2 = String(obj.b2 ?? '').trim();
        const answered = v1 !== '' || v2 !== '';
        const b1Ok = v1 !== '' && checkShortAnswer(v1, q.subItems.b1.answer);
        const b2Ok = v2 !== '' && checkShortAnswer(v2, q.subItems.b2.answer);
        const correctCount = (b1Ok ? 1 : 0) + (b2Ok ? 1 : 0);
        return {
          isObjective: true,
          answered,
          isCorrect: b1Ok && b2Ok,
          scoreRatio: correctCount / 2,
          b1Ok,
          b2Ok,
          correctCount,
          totalNumeric: 2,
        };
      }
      const answered = Boolean(ans !== undefined && ans !== null && String(ans).trim() !== '');
      const isCorrect = answered && checkShortAnswer(ans, q.answer);
      return { isObjective: true, answered, isCorrect, scoreRatio: isCorrect ? 1 : 0 };
    }
    return { isObjective: true, answered: false, isCorrect: false, scoreRatio: 0 };
  };

  const evaluatePerQuestionStep = (qIdx) => {
    const q = items[qIdx];
    if (!q || q.questionType === 'essay') return;
    const g = gradeQuestion(q, answersRef.current[q.id]);
    setLiveCompleted((c) => c + 1);
    if (g.isCorrect) {
      setLiveCorrect((c) => c + 1);
      setLiveStreak((s) => {
        const ns = s + 1;
        setBestStreak((b) => Math.max(b, ns));
        return ns;
      });
      if (isExtreme) playCorrectCue(soundEnabled);
    } else {
      setLiveStreak(0);
      if (isExtreme) playTimeoutOrWrongCue(soundEnabled);
    }
  };

  const handleInstantCheck = (q) => {
    if (q.questionType === 'essay') return;
    const ans = answers[q.id];
    const g = gradeQuestion(q, ans);
    if (g.isCorrect) playCorrectCue(sfxEnabled);
    else playTimeoutOrWrongCue(sfxEnabled);
    setCheckedInstant((prev) => ({ ...prev, [q.id]: true }));
    if (q.questionType === 'true_false') {
      const nextExp = {};
      q.statements.forEach((st) => {
        nextExp[`${q.id}_${st.key}`] = true;
      });
      setTfExpandedExp((prev) => ({ ...prev, ...nextExp }));
    }
    if (!recordedInstant[q.id] && g.answered) {
      recordAnswer(q.id, g.isCorrect, ans);
      setRecordedInstant((prev) => ({ ...prev, [q.id]: true }));
    }
  };

  const handleSubmit = (auto = false) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitted(true);
    setShowConfirmModal(false);
    setShowExitModal(false);
    setUnsavedSession(null);
    playCompleteCue();

    try {
      sessionStorage.removeItem(sessionKey);
    } catch {
      // ignore
    }

    const elapsedSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    setElapsedFinal(elapsedSec);
    addStudyTime(elapsedSec);

    let objectiveTotal = 0;
    let objectiveCorrect = 0;
    let objectiveWrong = 0;
    let objectiveBlank = 0;
    let essayCount = 0;
    let totalScoreUnits = 0;
    let maxScoreUnits = 0;

    const breakdownByLesson = {};
    const breakdownByType = {};
    const itemResults = [];
    const curAnswers = answersRef.current;

    for (const q of items) {
      const ans = curAnswers[q.id];
      const g = gradeQuestion(q, ans);

      if (q.questionType === 'essay') {
        essayCount += 1;
      } else {
        objectiveTotal += 1;
        const unitWeight =
          q.questionType === 'true_false' ? 1.0 : q.questionType === 'short_answer' ? 0.5 : 0.25;
        maxScoreUnits += unitWeight;
        totalScoreUnits += g.scoreRatio * unitWeight;

        if (!g.answered) objectiveBlank += 1;
        else if (g.isCorrect) objectiveCorrect += 1;
        else objectiveWrong += 1;

        if (!recordedInstant[q.id] && (g.answered || mode === 'timed_per_q')) {
          recordAnswer(q.id, Boolean(g.isCorrect), ans ?? null);
        }

        if (!breakdownByLesson[q.lessonId]) {
          breakdownByLesson[q.lessonId] = { total: 0, correct: 0 };
        }
        breakdownByLesson[q.lessonId].total += 1;
        if (g.isCorrect) breakdownByLesson[q.lessonId].correct += 1;

        if (!breakdownByType[q.questionType]) {
          breakdownByType[q.questionType] = { total: 0, correct: 0 };
        }
        breakdownByType[q.questionType].total += 1;
        if (g.isCorrect) breakdownByType[q.questionType].correct += 1;
      }

      itemResults.push({
        id: q.id,
        lessonId: q.lessonId,
        section: q.section,
        questionType: q.questionType,
        userAnswer: q.questionType === 'essay' ? null : ans ?? null,
        isCorrect: g.isCorrect,
        answered: g.answered,
        scoreRatio: g.scoreRatio,
      });
    }

    const autoScore10 =
      maxScoreUnits > 0 ? Number(((totalScoreUnits / maxScoreUnits) * 10).toFixed(2)) : 0;

    addActivity({
      title: `${title}${auto ? ' (Hết giờ)' : ''}`,
      detail: `${objectiveCorrect}/${objectiveTotal} câu khách quan đúng`,
    });

    if (onCompleteExam) {
      onCompleteExam({
        createdAt: new Date().toISOString(),
        durationSec: totalSeconds,
        timeSpentSec: elapsedSec,
        autoScore: autoScore10,
        autoMaxScore: 10,
        rawEarnedPoints: Number(totalScoreUnits.toFixed(2)),
        rawMaxPoints: Number(maxScoreUnits.toFixed(2)),
        objectiveTotal,
        objectiveCorrect,
        objectiveWrong,
        objectiveBlank,
        essayCount,
        breakdownByLesson,
        breakdownByType,
        items: itemResults,
      });
    }
  };

  // Real-time Wall-Clock Timer Effect (100ms precision, immune to render lag)
  useEffect(() => {
    if (submitted || mode === 'normal') return;

    const timer = setInterval(() => {
      const now = Date.now();
      const rem = Math.max(0, deadlineRef.current - now);
      setRemainingMs(rem);

      const secCeil = Math.ceil(rem / 1000);
      if (
        mode === 'timed_per_q' &&
        isExtreme &&
        secCeil >= 1 &&
        secCeil <= 3 &&
        lastTickSecondRef.current !== secCeil
      ) {
        lastTickSecondRef.current = secCeil;
        playUrgentTick(soundEnabled);
      }

      if (rem <= 0) {
        if (mode === 'timed_total' || mode === 'exam') {
          clearInterval(timer);
          handleSubmit(true);
        } else if (mode === 'timed_per_q') {
          evaluatePerQuestionStep(currentIndex);
          if (currentIndex < items.length - 1) {
            lastTickSecondRef.current = null;
            deadlineRef.current = Date.now() + perQuestionSeconds * 1000;
            setRemainingMs(perQuestionSeconds * 1000);
            navigateToQuestion(currentIndex + 1, 1);
          } else {
            clearInterval(timer);
            handleSubmit(true);
          }
        }
      }
    }, 100);

    return () => clearInterval(timer);
  }, [submitted, mode, currentIndex, items.length, perQuestionSeconds, isExtreme, soundEnabled]);

  const goNext = () => {
    if (currentIndex < items.length - 1) {
      if (mode === 'timed_per_q') {
        evaluatePerQuestionStep(currentIndex);
        lastTickSecondRef.current = null;
        deadlineRef.current = Date.now() + perQuestionSeconds * 1000;
        setRemainingMs(perQuestionSeconds * 1000);
      }
      navigateToQuestion(currentIndex + 1, 1);
    }
  };

  const goPrev = () => {
    if (strictNoBack) return;
    if (currentIndex > 0) {
      navigateToQuestion(currentIndex - 1, -1);
    }
  };

  const isAnswered = (q) => {
    if (q.questionType === 'essay') return false;
    const a = answers[q.id];
    if (q.questionType === 'multiple_choice') return Boolean(a);
    if (q.questionType === 'short_answer') {
      if (q.subItems?.b1 && q.subItems?.b2) {
        return Boolean(
          a &&
            typeof a === 'object' &&
            String(a.b1 ?? '').trim() !== '' &&
            String(a.b2 ?? '').trim() !== ''
        );
      }
      return Boolean(a !== undefined && a !== null && String(a).trim() !== '');
    }
    if (q.questionType === 'true_false') {
      return a && q.statements.every((st) => typeof a[st.key] === 'boolean');
    }
    return false;
  };

  const objectiveItems = useMemo(() => items.filter((q) => q.questionType !== 'essay'), [items]);
  const unansweredObjectiveCount = objectiveItems.filter((q) => !isAnswered(q)).length;
  const answeredObjectiveCount = objectiveItems.length - unansweredObjectiveCount;

  // Register active unsubmitted session guard so switching tabs or exiting warns the user
  useEffect(() => {
    if (!submitted && items.length > 0) {
      setUnsavedSession({
        label: title,
        answeredCount: answeredObjectiveCount,
        totalCount: objectiveItems.length,
      });
    } else {
      setUnsavedSession(null);
    }
    return () => setUnsavedSession(null);
  }, [submitted, items.length, title, answeredObjectiveCount, objectiveItems.length, setUnsavedSession]);

  const requestExitWithWarning = () => {
    if (submitted) {
      onExit();
      return;
    }
    playWarningCue();
    setShowExitModal(true);
  };

  const groupedExamParts = useMemo(() => {
    if (mode !== 'exam') return null;
    const rawGroups = [
      { type: 'multiple_choice', baseLabel: 'Trắc nghiệm', list: [] },
      { type: 'true_false', baseLabel: 'Đúng / Sai', list: [] },
      { type: 'short_answer', baseLabel: 'Trả lời ngắn', list: [] },
      { type: 'essay', baseLabel: 'Tự luận (Đọc đề)', list: [] },
    ];
    items.forEach((q, idx) => {
      const grp = rawGroups.find((g) => g.type === q.questionType);
      if (grp) grp.list.push({ q, idx });
    });
    const ROMAN = ['I', 'II', 'III', 'IV'];
    return rawGroups
      .filter((g) => g.list.length > 0)
      .map((g, gi) => ({
        ...g,
        label: `Phần ${ROMAN[gi]}. ${g.baseLabel}`,
      }));
  }, [items, mode]);

  // ===========================================================================
  // SUBMITTED RESULT & ANIMATED REVIEW SCREEN (Section XII.9)
  // ===========================================================================
  if (submitted) {
    const results = items.map((q) => ({ q, g: gradeQuestion(q, answers[q.id]) }));
    const objResults = results.filter((r) => r.q.questionType !== 'essay');
    const essayResults = results.filter((r) => r.q.questionType === 'essay');

    const correctCount = objResults.filter((r) => r.g.isCorrect).length;
    const wrongOrBlankObj = objResults.filter((r) => !r.g.isCorrect);
    const accuracyPct =
      objResults.length > 0 ? Math.round((correctCount / objResults.length) * 100) : 0;

    let earnedUnits = 0;
    let maxUnits = 0;
    for (const r of objResults) {
      const w =
        r.q.questionType === 'true_false' ? 1.0 : r.q.questionType === 'short_answer' ? 0.5 : 0.25;
      maxUnits += w;
      earnedUnits += r.g.scoreRatio * w;
    }
    const autoScoreNum = maxUnits > 0 ? Number(((earnedUnits / maxUnits) * 10).toFixed(2)) : 0;

    const byLessonSummary = {};
    for (const r of objResults) {
      if (!byLessonSummary[r.q.lessonId]) byLessonSummary[r.q.lessonId] = { total: 0, correct: 0 };
      byLessonSummary[r.q.lessonId].total += 1;
      if (r.g.isCorrect) byLessonSummary[r.q.lessonId].correct += 1;
    }

    const weakLessonsInRun = Object.entries(byLessonSummary)
      .filter(([, st]) => st.total > 0 && st.correct / st.total < 0.75)
      .map(([lid, st]) => ({ lid, ...st, pct: Math.round((st.correct / st.total) * 100) }));

    const filteredResults = results.filter((r) => {
      if (reviewFilter === 'wrong') return r.q.questionType !== 'essay' && !r.g.isCorrect;
      if (reviewFilter === 'correct') return r.q.questionType !== 'essay' && r.g.isCorrect;
      if (reviewFilter === 'essay') return r.q.questionType === 'essay';
      return true;
    });

    const filterTabs = [
      { id: 'all', label: `Tất cả (${results.length})` },
      { id: 'wrong', label: `Câu cần ôn lại (${wrongOrBlankObj.length})` },
      { id: 'correct', label: `Câu đúng (${correctCount})` },
      ...(essayResults.length > 0 ? [{ id: 'essay', label: `Tự luận (${essayResults.length})` }] : []),
    ];

    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, ease: EASE_OUT }}
        className="space-y-6"
      >
        {/* 1. Overview Score & Accuracy Ring Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          {/* Subtle congratulatory banner when accuracy >= 80% (no garish confetti!) */}
          {accuracyPct >= 80 && objResults.length >= 3 && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.15, ease: EASE_OUT }}
              className="mb-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs font-semibold text-emerald-900"
            >
              <Award className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                Kết quả rất ấn tượng! Bạn đạt {accuracyPct}% độ chính xác trên các câu hỏi khách quan.
              </span>
            </motion.div>
          )}

          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="blue">
                  {mode === 'exam' ? 'Kết quả bài thi thử' : 'Kết quả hoàn thành luyện tập'}
                </Badge>
                <Badge variant="slate">Thời gian hoàn thành: {formatDurationText(elapsedFinal)}</Badge>
                {isExtreme && bestStreak > 0 && (
                  <Badge variant="amber">Chuỗi đúng cao nhất: {bestStreak} câu</Badge>
                )}
              </div>
              <h1 className="text-xl font-bold text-slate-900">{title}</h1>
              <p className="text-sm text-slate-600">
                Phần chấm tự động:{' '}
                <strong className="text-emerald-700">
                  {correctCount}/{objResults.length}
                </strong>{' '}
                câu đúng hoàn toàn • Sai/Bỏ trống:{' '}
                <strong className="text-rose-600">{wrongOrBlankObj.length}</strong> câu
              </p>
              {essayResults.length > 0 && (
                <p className="text-xs font-medium text-amber-800">
                  * Phần IV — Tự luận ({essayResults.length} câu): Trạng thái{' '}
                  <strong>Chưa chấm trực tuyến</strong> (học sinh tự đối chiếu với đáp án mẫu & hướng dẫn chấm bên dưới; không tính gộp điểm giả vào tổng điểm).
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-5">
              {/* Progressive SVG Accuracy Ring */}
              <CircularProgressRing
                percent={accuracyPct}
                size={104}
                strokeWidth={8}
                strokeColor={accuracyPct >= 80 ? '#059669' : accuracyPct >= 50 ? '#0284c7' : '#e11d48'}
              >
                <div className="text-lg font-bold text-slate-900">
                  <AnimatedCountUp value={accuracyPct} suffix="%" />
                </div>
                <div className="text-[10px] font-semibold text-slate-500">Chính xác</div>
              </CircularProgressRing>

              {/* Count-up Score Card */}
              <div className="rounded-2xl bg-slate-900 px-6 py-4 text-center text-white shadow-sm">
                <div className="text-[11px] uppercase tracking-wider text-slate-300">
                  Điểm phần chấm tự động
                </div>
                <div className="mt-1 text-2xl font-bold">
                  <AnimatedCountUp value={autoScoreNum} decimals={2} /> / 10
                </div>
                {mode === 'exam' && (
                  <div className="mt-0.5 text-[11px] text-sky-300">
                    ({earnedUnits.toFixed(2)}/{maxUnits.toFixed(2)} đ gốc khách quan)
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 2. Sequential Per-lesson Breakdown Bars */}
          {Object.keys(byLessonSummary).length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.18, ease: EASE_OUT }}
              className="mt-5 border-t border-slate-100 pt-4"
            >
              <div className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                Thống kê độ chính xác theo từng bài học
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(byLessonSummary).map(([lid, st]) => {
                  const pct = Math.round((st.correct / st.total) * 100);
                  return (
                    <div
                      key={lid}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                    >
                      <div className="mb-1.5 flex items-center justify-between font-semibold">
                        <span className="text-slate-900">{lid}</span>
                        <span className="text-slate-600">
                          {st.correct}/{st.total} ({pct}%)
                        </span>
                      </div>
                      <AnimatedProgressBar
                        percent={pct}
                        barClassName={pct >= 80 ? 'bg-emerald-500' : pct >= 50 ? 'bg-sky-600' : 'bg-rose-500'}
                        trackClassName="h-1.5 bg-slate-200"
                      />
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* 3. Weakness Analysis (appears after overview per Section XII.9) */}
          {weakLessonsInRun.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.32, ease: EASE_OUT }}
              className="mt-4 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs text-amber-950"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>Phân tích điểm cần củng cố:</strong> Các bài có tỉ lệ đúng dưới 75% trong lượt này:{' '}
                  {weakLessonsInRun.map((w) => `${w.lid} (${w.pct}%)`).join(', ')}.
                </span>
                <button
                  onClick={() => openTheoryLesson(weakLessonsInRun[0].lid)}
                  className="inline-flex items-center gap-1 font-bold text-sky-700 hover:underline"
                >
                  <BookOpen className="h-3.5 w-3.5" /> Ôn Lý thuyết {weakLessonsInRun[0].lid}
                </button>
              </div>
            </motion.div>
          )}

          {/* Action Toolbar */}
          <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
            <button
              onClick={onExit}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Quay lại
            </button>

            <button
              onClick={() => {
                setAnswers({});
                setCheckedInstant({});
                setRecordedInstant({});
                setFlagged({});
                setCurrentIndex(0);
                setLiveStreak(0);
                setBestStreak(0);
                setLiveCompleted(0);
                setLiveCorrect(0);
                startTimeRef.current = Date.now();
                submittedRef.current = false;
                setSubmitted(false);
                const nextEnd = initDeadline(activeDurationMs, false);
                deadlineRef.current = nextEnd;
                setRemainingMs(activeDurationMs);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <RotateCcw className="h-4 w-4" />
              Làm lại đề / lượt này
            </button>

            {onPrintExam && (
              <button
                onClick={onPrintExam}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5 text-sky-600" />
                In đề A4
              </button>
            )}

            {onExportExamDocx && (
              <button
                onClick={onExportExamDocx}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <Download className="h-3.5 w-3.5" />
                Xuất Đề (.docx)
              </button>
            )}

            {onExportAnswerDocx && (
              <button
                onClick={onExportAnswerDocx}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <Download className="h-3.5 w-3.5" />
                Xuất Đáp án (.docx)
              </button>
            )}

            <div className="ml-auto">
              <SlidingTabs
                tabs={filterTabs}
                activeId={reviewFilter}
                onChange={setReviewFilter}
                layoutGroupId="result-review-tabs"
              />
            </div>
          </div>
        </div>

        {/* 4. Staggered Detailed Question Review */}
        <StaggerGroup stagger={0.04} className="space-y-4">
          {filteredResults.map(({ q, g }) => {
            const origIndex = items.findIndex((x) => x.id === q.id);
            const isEssay = q.questionType === 'essay';
            return (
              <StaggerItem
                key={q.id}
                className={`ed-card rounded-2xl border bg-white p-5 ${
                  isEssay
                    ? 'border-amber-200'
                    : g.isCorrect
                    ? 'border-emerald-200'
                    : 'border-rose-200'
                }`}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isEssay ? (
                      <Badge variant="amber">Phần Tự luận — Tự đối chiếu đáp án mẫu</Badge>
                    ) : (
                      <Badge variant={g.isCorrect ? 'emerald' : 'rose'}>
                        {g.isCorrect ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" /> Đúng
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3 w-3" /> Cần ôn lại
                          </>
                        )}
                      </Badge>
                    )}
                    <Badge variant="blue">{q.lessonId}</Badge>
                    <Badge variant="indigo">{SECTION_LABELS[q.section]}</Badge>
                    <Badge variant="slate">{QUESTION_TYPE_LABELS[q.questionType]}</Badge>
                  </div>
                  <span className="text-xs text-slate-400">
                    Câu #{origIndex + 1} • Nguồn: {q.sourceFile} ({q.id})
                  </span>
                </div>

                {q.stimulus && (
                  <div className="mb-3 whitespace-pre-line rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700">
                    {q.stimulus}
                    {q.stimulusSource && (
                      <div className="mt-2 text-xs text-slate-500">Nguồn: {q.stimulusSource}</div>
                    )}
                  </div>
                )}

                {q.images?.length > 0 && (
                  <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {q.images.map((im, i) => (
                      <div
                        key={i}
                        onClick={() => setLightboxSrc(`./${im}`)}
                        className="cursor-zoom-in rounded-xl border border-slate-200 bg-slate-50 p-2"
                      >
                        <img src={`./${im}`} alt="" className="max-h-52 w-full object-contain" />
                      </div>
                    ))}
                  </div>
                )}

                <p className="whitespace-pre-line text-sm font-semibold leading-relaxed text-slate-900">
                  {q.question}
                </p>

                {q.tables?.map((tbl, ti) => <DataTable key={ti} rows={tbl} />)}

                {q.questionType === 'multiple_choice' && (
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {Object.entries(q.options || {}).map(([k, val]) => {
                      const isUser = answers[q.id] === k;
                      const isAns = q.answer === k;
                      return (
                        <div
                          key={k}
                          className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
                            isAns
                              ? 'border-emerald-400 bg-emerald-50 font-medium text-emerald-950'
                              : isUser
                              ? 'border-rose-400 bg-rose-50 text-rose-900'
                              : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          {isAns ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          ) : isUser ? (
                            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                          ) : null}
                          <div>
                            <span className="font-bold">{k}.</span> {val}
                            {isAns && (
                              <span className="ml-2 text-xs font-bold text-emerald-700">
                                (Đáp án đúng)
                              </span>
                            )}
                            {isUser && !isAns && (
                              <span className="ml-2 text-xs font-bold text-rose-700">
                                (Bạn chọn)
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {q.questionType === 'true_false' && (
                  <div className="mt-3 space-y-2">
                    {q.statements.map((st) => {
                      const userVal = answers[q.id]?.[st.key];
                      const ok = userVal === st.answer;
                      return (
                        <div
                          key={st.key}
                          className={`rounded-xl border p-3 text-sm ${
                            ok
                              ? 'border-emerald-200 bg-emerald-50/50'
                              : 'border-rose-200 bg-rose-50/50'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex-1 text-slate-800">
                              <span className="font-bold">{st.key})</span> {st.text}
                              {st.origIndex && (
                                <span className="ml-1.5 text-[11px] text-slate-400">
                                  (Ý gốc #{st.origIndex})
                                </span>
                              )}
                            </div>
                            <div className="flex shrink-0 items-center gap-2 text-xs font-semibold">
                              <span className="text-slate-500">
                                Bạn chọn:{' '}
                                {userVal === true ? 'Đúng' : userVal === false ? 'Sai' : 'Bỏ trống'}
                              </span>
                              <Badge variant={st.answer ? 'emerald' : 'amber'}>
                                Đáp án: {st.answer ? 'Đúng' : 'Sai'}
                              </Badge>
                            </div>
                          </div>
                          {st.explanation && (
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                              <strong>Giải thích:</strong> {st.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {q.questionType === 'short_answer' && (
                  <div className="mt-3 space-y-3">
                    {q.subItems ? (
                      <>
                        {/* Reference answers for a1, a2 */}
                        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 text-xs space-y-2">
                          <div className="font-bold text-indigo-950">
                            Câu a (Ý a1, a2) — Đáp án tham khảo đối chiếu (Không chấm tự động theo câu chữ):
                          </div>
                          {['a1', 'a2'].map((ak) => {
                            const si = q.subItems[ak];
                            if (!si) return null;
                            return (
                              <div key={ak} className="rounded-lg border border-indigo-100 bg-white p-2.5">
                                <div className="text-slate-700">
                                  <strong>Ý {ak}:</strong> {si.prompt}
                                </div>
                                <div className="mt-1 font-bold text-indigo-800">
                                  → Đáp án gợi ý: {si.answer}
                                </div>
                                {si.explanation && (
                                  <div className="mt-0.5 text-slate-600">{si.explanation}</div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Auto-graded numeric answers for b1, b2 */}
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {['b1', 'b2'].map((bk) => {
                            const si = q.subItems[bk];
                            const uVal = answers[q.id]?.[bk];
                            const isOk = bk === 'b1' ? g.b1Ok : g.b2Ok;
                            return (
                              <div
                                key={bk}
                                className={`rounded-xl border p-3 text-xs ${
                                  isOk
                                    ? 'border-emerald-200 bg-emerald-50/50'
                                    : 'border-rose-200 bg-rose-50/50'
                                }`}
                              >
                                <div className="mb-1 flex items-center justify-between font-bold">
                                  <span className="text-slate-900">Ý {bk} (Tính toán)</span>
                                  <Badge variant={isOk ? 'emerald' : 'rose'}>
                                    {isOk ? 'Đúng' : 'Chưa đúng'}
                                  </Badge>
                                </div>
                                <div className="text-slate-700">{si.prompt}</div>
                                <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-2">
                                  <span className="text-slate-500">Bạn nhập:</span>
                                  <strong className="text-slate-900">
                                    {uVal !== undefined && String(uVal).trim() !== '' ? uVal : '(Bỏ trống)'}
                                  </strong>
                                  <span className="text-slate-300">|</span>
                                  <span className="text-slate-500">Đáp án chuẩn:</span>
                                  <strong className="text-emerald-700">
                                    {si.answer} {si.unit ? `(${si.unit})` : ''}
                                  </strong>
                                </div>
                                {si.explanation && (
                                  <div className="mt-1 text-slate-600">
                                    <strong>Công thức:</strong> {si.explanation}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-slate-500">Bạn trả lời:</span>
                          <span className="font-semibold text-slate-900">
                            {answers[q.id] !== undefined && String(answers[q.id]).trim() !== ''
                              ? answers[q.id]
                              : '(Bỏ trống)'}
                          </span>
                          <span className="mx-1 text-slate-300">|</span>
                          <span className="text-slate-500">Đáp án chuẩn:</span>
                          <span className="font-bold text-emerald-700">
                            {q.answer} {q.unit ? `(${q.unit})` : ''}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {q.questionType === 'essay' && (
                  <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 text-sm">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                        Đáp án mẫu & Hướng dẫn chấm (Tự đối chiếu với bài viết trên giấy)
                      </span>
                      {q.maxScore && (
                        <Badge variant="emerald">Thang điểm gốc: {q.maxScore} điểm</Badge>
                      )}
                    </div>
                    {q.rubric && q.rubric.length > 0 ? (
                      <div className="overflow-x-auto rounded-lg border border-emerald-200 bg-white">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50">
                              <th className="w-24 px-3 py-2 font-semibold text-slate-700">
                                Ý / Điểm
                              </th>
                              <th className="px-3 py-2 font-semibold text-slate-700">
                                Nội dung cần đạt
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {q.rubric.map((r, ri) => (
                              <tr key={ri}>
                                <td className="px-3 py-2 font-semibold text-emerald-800">
                                  Ý {ri + 1} {r.score ? `(${r.score})` : ''}
                                </td>
                                <td className="px-3 py-2 text-sm leading-relaxed text-slate-800">
                                  {r.content}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="whitespace-pre-line text-slate-800">
                        {q.answer || 'Tài liệu gốc chưa kèm đáp án mẫu cho câu hỏi này.'}
                      </p>
                    )}
                  </div>
                )}

                {q.explanation &&
                  q.questionType !== 'true_false' &&
                  q.questionType !== 'essay' &&
                  !(q.questionType === 'short_answer' && q.subItems) && (
                  <div className="mt-3 rounded-xl bg-sky-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-sky-950">
                    <span className="font-semibold">Lời giải / Giải thích: </span>
                    {q.explanation}
                  </div>
                )}

                {!g.isCorrect && !isEssay && (
                  <div className="mt-3 flex justify-end">
                    <button
                      onClick={() => openTheoryLesson(q.lessonId)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline"
                    >
                      <BookOpen className="h-3.5 w-3.5" /> Ôn lại Lý thuyết bài {q.lessonId}
                    </button>
                  </div>
                )}
              </StaggerItem>
            );
          })}
        </StaggerGroup>

        <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
      </motion.div>
    );
  }

  if (!currentQ) return null;

  const isCritical3Sec = mode === 'timed_per_q' && secondsLeft <= 3;
  const isWarningTime =
    (mode === 'timed_per_q' && secondsLeft <= 5) ||
    ((mode === 'timed_total' || mode === 'exam') && secondsLeft <= 60);

  const instantRevealed = Boolean(checkedInstant[currentQ.id]);
  const instantGrade = instantRevealed ? gradeQuestion(currentQ, answers[currentQ.id]) : null;

  return (
    <div className="space-y-4">
      {/* Top Runner Header — Sticky on mobile so countdown & submit remain reachable */}
      <div
        className={`sticky top-[52px] z-20 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border bg-white/95 px-3.5 py-2.5 shadow-2xs backdrop-blur-xs transition-colors sm:static sm:gap-3 sm:bg-white sm:px-5 sm:py-3.5 ${
          isCritical3Sec ? 'border-rose-400 ring-2 ring-rose-500/20' : 'border-slate-200'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            onClick={requestExitWithWarning}
            className="shrink-0 rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
            title="Thoát phiên làm bài"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h2 className="truncate text-xs font-bold text-slate-900 sm:text-base">{title}</h2>
              {mode === 'exam' && (
                <Badge variant="navy">{EXAM_PART_LABELS[currentQ.questionType]}</Badge>
              )}
              {isExtreme && (
                <Badge variant="amber">
                  <Flame className="h-3 w-3" /> Chuỗi đúng: {liveStreak} • {liveCorrect}/
                  {liveCompleted}
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-slate-500 sm:text-xs">
              Câu <strong className="tabular-nums text-slate-800">{currentIndex + 1}</strong>/
              {items.length} • Đã làm:{' '}
              {objectiveItems.length - unansweredObjectiveCount}/{objectiveItems.length}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
          {/* Quick Question Jumper Toggle on Mobile (< lg) */}
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 lg:hidden"
          >
            <span>DS câu</span>
            {mobileNavOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          {isExtreme && (
            <button
              onClick={() => updatePreference('extremeSoundEnabled', !soundEnabled)}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold sm:px-3 sm:py-2 ${
                soundEnabled
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
              }`}
              title={soundEnabled ? 'Tắt âm thanh cảnh báo' : 'Bật âm thanh cảnh báo'}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{soundEnabled ? 'Âm báo: Bật' : 'Âm báo: Tắt'}</span>
            </button>
          )}

          {onPrintExam && (
            <button
              onClick={onPrintExam}
              className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
              title="In đề A4"
            >
              <Printer className="h-3.5 w-3.5 text-sky-600" />
              In đề
            </button>
          )}
          {onExportExamDocx && (
            <button
              onClick={onExportExamDocx}
              className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 sm:gap-1.5 sm:px-3 sm:py-2"
              title="Xuất đề ra file Word .docx"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Xuất DOCX</span>
              <span className="sm:hidden">DOCX</span>
            </button>
          )}

          {mode !== 'normal' && (
            <div
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold tabular-nums transition-colors sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm ${
                isCritical3Sec
                  ? 'animate-urgent bg-rose-600 text-white shadow-sm'
                  : isWarningTime
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-900 text-white'
              }`}
            >
              <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>{formatTime(secondsLeft)}</span>
              {isCritical3Sec && <span className="hidden text-[11px] uppercase sm:inline">Sắp hết!</span>}
            </div>
          )}

          <button
            onClick={() => {
              if (unansweredObjectiveCount > 0) setShowConfirmModal(true);
              else handleSubmit(false);
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 sm:gap-1.5 sm:px-4 sm:py-2"
          >
            <Send className="h-3.5 w-3.5" />
            Nộp bài
          </button>
        </div>
      </div>

      {/* Collapsible Quick Question Grid on Mobile (< lg) */}
      <ExpandCollapse open={mobileNavOpen} className="lg:hidden">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-700">
            <span>Chọn nhanh câu hỏi ({items.length} câu)</span>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="text-sky-600 hover:underline"
            >
              Thu gọn
            </button>
          </div>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
            {items.map((q, idx) => {
              const done = isAnswered(q);
              const isFlg = flagged[q.id];
              const isCur = idx === currentIndex;
              const isEs = q.questionType === 'essay';
              return (
                <button
                  key={q.id}
                  disabled={strictNoBack && idx < currentIndex}
                  onClick={() => {
                    if (!strictNoBack || idx >= currentIndex) {
                      navigateToQuestion(idx, idx >= currentIndex ? 1 : -1);
                      setMobileNavOpen(false);
                    }
                  }}
                  className={`relative flex h-9 items-center justify-center rounded-lg text-xs font-semibold ${
                    isCur
                      ? 'bg-slate-900 text-white ring-2 ring-sky-500'
                      : isEs
                      ? 'border border-amber-200 bg-amber-50 text-amber-800'
                      : done
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-100 text-slate-600'
                  } disabled:opacity-40`}
                >
                  {idx + 1}
                  {isFlg && (
                    <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-500 ring-1 ring-white" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </ExpandCollapse>

      {/* Dual Progress Bars: Question Index Progress + Real-time Countdown Bar (for timed/Extreme modes) */}
      <div className="space-y-1.5">
        <AnimatedProgressBar
          percent={((currentIndex + 1) / items.length) * 100}
          barClassName="bg-sky-600"
          trackClassName="h-2 bg-slate-200"
          duration={0.28}
        />
        {mode === 'timed_per_q' && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              style={{
                width: `${timeProgressPct}%`,
                transition: 'width 100ms linear, background-color 200ms ease',
              }}
              className={`h-full rounded-full ${
                isCritical3Sec ? 'bg-rose-600' : isWarningTime ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
            />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
        {/* Main Question Card with Smooth Directional Slide & Click Guard */}
        <div className="space-y-4 lg:col-span-3">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentQ.id}
              initial={reduce ? { opacity: 1 } : { opacity: 0, x: slideDir * 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -slideDir * 14 }}
              transition={{ duration: reduce ? 0.05 : 0.21, ease: EASE_OUT }}
              className={`rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 ${
                isTransitioning ? 'pointer-events-none' : ''
              }`}
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={LESSON_MAP[currentQ.lessonId]?.subject === 'history' ? 'amber' : 'blue'}>
                    {currentQ.lessonId} • {LESSON_MAP[currentQ.lessonId]?.subjectLabel}
                  </Badge>
                  <Badge variant="indigo">{SECTION_LABELS[currentQ.section]}</Badge>
                  <Badge variant="slate">{QUESTION_TYPE_LABELS[currentQ.questionType]}</Badge>
                  {currentQ.difficulty && currentQ.difficulty !== 'unknown' && (
                    <Badge variant="amber">{DIFFICULTY_LABELS[currentQ.difficulty]}</Badge>
                  )}
                  <span className="text-[11px] text-slate-400">Nguồn: {currentQ.sourceFile}</span>
                </div>

                <button
                  onClick={() =>
                    setFlagged((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))
                  }
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                    flagged[currentQ.id]
                      ? 'border-amber-300 bg-amber-50 text-amber-700'
                      : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {flagged[currentQ.id] ? 'Đã đánh dấu' : 'Đánh dấu xem lại'}
                </button>
              </div>

              {/* Stimulus */}
              {currentQ.stimulus && (
                <motion.div
                  initial={reduce ? { opacity: 1 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: 0.03, ease: EASE_OUT }}
                  className="mb-4 whitespace-pre-line rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800"
                >
                  <div className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Ngữ liệu / Tư liệu
                  </div>
                  {currentQ.stimulus}
                  {currentQ.stimulusSource && (
                    <div className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-500">
                      Nguồn: {currentQ.stimulusSource}
                    </div>
                  )}
                </motion.div>
              )}

              {/* Images */}
              {currentQ.images?.length > 0 && (
                <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {currentQ.images.map((im, i) => (
                    <div
                      key={i}
                      onClick={() => setLightboxSrc(`./${im}`)}
                      className="group relative cursor-zoom-in overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2"
                    >
                      <img src={`./${im}`} alt="" className="max-h-60 w-full object-contain" />
                      <div className="absolute right-2 top-2 rounded-lg bg-slate-900/70 p-1 text-white opacity-0 group-hover:opacity-100">
                        <ZoomIn className="h-4 w-4" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Tables */}
              {currentQ.tables?.map((tbl, i) => (
                <DataTable
                  key={i}
                  rows={tbl}
                  caption={currentQ.stimulusSource ? `Nguồn số liệu: ${currentQ.stimulusSource}` : undefined}
                />
              ))}

              {/* Question Stem */}
              <h3 className="whitespace-pre-line text-base font-semibold leading-relaxed text-slate-900">
                {currentQ.questionType === 'short_answer' && currentQ.subItems
                  ? `Bộ ${String(currentQ.setNumber || '').padStart(2, '0')} — Cho bảng số liệu: ${currentQ.title}`
                  : currentQ.question}
              </h3>

              {/* 1. MULTIPLE CHOICE with Sequential Stagger & Icon Feedback */}
              {currentQ.questionType === 'multiple_choice' && (
                <div className="mt-4 space-y-2.5">
                  {Object.entries(currentQ.options || {}).map(([key, val], optIdx) => {
                    const selected = answers[currentQ.id] === key;
                    const isAns = currentQ.answer === key;
                    let cls =
                      'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50';
                    if (instantRevealed) {
                      if (isAns) cls = 'border-emerald-500 bg-emerald-50 font-medium text-emerald-950';
                      else if (selected) cls = 'border-rose-400 bg-rose-50 text-rose-900';
                    } else if (selected) {
                      cls = 'border-sky-500 bg-sky-50 font-medium text-sky-950 ring-1 ring-sky-500';
                    }

                    return (
                      <motion.button
                        key={key}
                        initial={reduce ? { opacity: 1 } : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.22,
                          delay: reduce ? 0 : 0.04 + optIdx * 0.04,
                          ease: EASE_OUT,
                        }}
                        disabled={instantRevealed || isTransitioning}
                        onClick={() => {
                          playSelectSfx();
                          setAnswers((prev) => ({ ...prev, [currentQ.id]: key }));
                        }}
                        className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left text-sm transition-colors duration-200 ${cls}`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition-colors ${
                              instantRevealed && isAns
                                ? 'bg-emerald-600 text-white'
                                : instantRevealed && selected && !isAns
                                ? 'bg-rose-600 text-white'
                                : selected
                                ? 'bg-sky-600 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {key}
                          </span>
                          <span className="pt-0.5 leading-relaxed">{val}</span>
                        </div>
                        {instantRevealed && isAns && (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        )}
                        {instantRevealed && selected && !isAns && (
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {/* 2. TRUE / FALSE with Sequential Result Reveal & Independent Explanations */}
              {currentQ.questionType === 'true_false' && (
                <div className="mt-4 space-y-3">
                  {currentQ.statements.map((st, stIdx) => {
                    const val = answers[currentQ.id]?.[st.key];
                    const ok = val === st.answer;
                    const expKey = `${currentQ.id}_${st.key}`;
                    const expOpen = Boolean(tfExpandedExp[expKey]);

                    return (
                      <motion.div
                        key={st.key}
                        initial={reduce ? { opacity: 1 } : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.24,
                          delay: reduce ? 0 : 0.04 + stIdx * 0.05,
                          ease: EASE_OUT,
                        }}
                        className={`rounded-xl border p-3.5 transition-colors duration-200 ${
                          instantRevealed
                            ? ok
                              ? 'border-emerald-300 bg-emerald-50/40'
                              : 'border-rose-300 bg-rose-50/40'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                          <div className="text-sm leading-relaxed text-slate-800">
                            <span className="font-bold text-slate-900">{st.key}) </span>
                            {st.text}
                          </div>
                          <div className="grid w-full shrink-0 grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
                            {[
                              { b: true, label: 'Đúng' },
                              { b: false, label: 'Sai' },
                            ].map((opt) => (
                              <button
                                key={String(opt.b)}
                                disabled={instantRevealed || isTransitioning}
                                onClick={() => {
                                  playSelectSfx();
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [currentQ.id]: {
                                      ...(prev[currentQ.id] || {}),
                                      [st.key]: opt.b,
                                    },
                                  }));
                                }}
                                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition sm:py-1.5 ${
                                  val === opt.b
                                    ? opt.b
                                      ? 'border-emerald-600 bg-emerald-600 text-white'
                                      : 'border-rose-600 bg-rose-600 text-white'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {instantRevealed && (
                          <motion.div
                            initial={reduce ? { opacity: 1 } : { opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.22, delay: reduce ? 0 : stIdx * 0.07 }}
                            className="mt-2.5 border-t border-slate-200/70 pt-2 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                                {ok ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <XCircle className="h-3.5 w-3.5 text-rose-600" />
                                )}
                                Đáp án chuẩn:{' '}
                                <span className="text-emerald-700">
                                  {st.answer ? 'Đúng' : 'Sai'}
                                </span>
                              </span>

                              {st.explanation && (
                                <button
                                  onClick={() =>
                                    setTfExpandedExp((p) => ({ ...p, [expKey]: !p[expKey] }))
                                  }
                                  className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline"
                                >
                                  {expOpen ? 'Thu gọn giải thích' : 'Xem giải thích'}
                                  {expOpen ? (
                                    <ChevronUp className="h-3.5 w-3.5" />
                                  ) : (
                                    <ChevronDown className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              )}
                            </div>

                            <ExpandCollapse open={expOpen && Boolean(st.explanation)}>
                              <p className="mt-1.5 leading-relaxed text-slate-700">
                                {st.explanation}
                              </p>
                            </ExpandCollapse>
                          </motion.div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {/* 3. SHORT ANSWER (4-part structure: a1, a2 show answer only; b1, b2 numeric auto-graded) */}
              {currentQ.questionType === 'short_answer' && (
                <div className="mt-4 space-y-4">
                  {currentQ.subItems ? (
                    <>
                      {/* Part A: a1, a2 Reference Phrase Observation (No forced input!) */}
                      <div className="rounded-xl border border-indigo-200 bg-indigo-50/35 p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-indigo-950">
                              {currentQ.partAHeader ||
                                'a. Nhận xét bảng số liệu (trả lời ngắn gọn bằng cụm từ):'}
                            </div>
                            <div className="mt-0.5 text-[11px] text-indigo-700">
                              * Phần a1, a2 không bắt nhập chấm máy vì văn phong mỗi người khác nhau — hãy tự suy nghĩ rồi mở đáp án chuẩn để đối chiếu.
                            </div>
                          </div>

                          {mode !== 'exam' && (
                            <button
                              onClick={() =>
                                setSaRefOpen((p) => ({
                                  ...p,
                                  [currentQ.id]: !p[currentQ.id],
                                }))
                              }
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-50"
                            >
                              {saRefOpen[currentQ.id] || instantRevealed ? (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" /> Ẩn đáp án a1, a2
                                </>
                              ) : (
                                <>
                                  <Eye className="h-3.5 w-3.5" /> Hiện đáp án a1, a2
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        <div className="space-y-2">
                          {['a1', 'a2'].map((ak) => {
                            const si = currentQ.subItems[ak];
                            if (!si) return null;
                            const showRef =
                              mode !== 'exam' && Boolean(saRefOpen[currentQ.id] || instantRevealed);
                            return (
                              <div
                                key={ak}
                                className="rounded-xl border border-indigo-100 bg-white p-3 text-sm"
                              >
                                <div className="text-slate-800">
                                  <strong className="text-indigo-950">Ý {ak}:</strong> {si.prompt}
                                </div>
                                <ExpandCollapse open={showRef}>
                                  <div className="mt-2 border-t border-indigo-100 pt-2 text-xs">
                                    <div className="font-bold text-emerald-700">
                                      Đáp án trả lời ngắn: {si.answer}
                                    </div>
                                    {si.explanation && (
                                      <div className="mt-0.5 leading-relaxed text-slate-600">
                                        {si.explanation}
                                      </div>
                                    )}
                                  </div>
                                </ExpandCollapse>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Part B: b1, b2 Quantitative Calculation Inputs */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                        <div className="text-xs font-bold text-slate-900">
                          {currentQ.partBHeader || 'b. Tính toán các chỉ tiêu theo bảng số liệu:'}
                        </div>

                        <div className="grid grid-cols-1 gap-3">
                          {['b1', 'b2'].map((bk) => {
                            const si = currentQ.subItems[bk];
                            if (!si) return null;
                            const val = answers[currentQ.id]?.[bk] ?? '';
                            const isSubOk =
                              instantRevealed &&
                              (bk === 'b1' ? instantGrade?.b1Ok : instantGrade?.b2Ok);

                            return (
                              <div
                                key={bk}
                                className={`rounded-xl border bg-white p-3.5 transition-colors ${
                                  instantRevealed
                                    ? isSubOk
                                      ? 'border-emerald-400 bg-emerald-50/30'
                                      : 'border-rose-300 bg-rose-50/30'
                                    : 'border-slate-200'
                                }`}
                              >
                                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-sm font-medium text-slate-900">
                                    <strong className="text-sky-800">Ý {bk}:</strong> {si.prompt}
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {si.unit && <Badge variant="blue">Đơn vị: {si.unit}</Badge>}
                                    {si.roundingRule && (
                                      <Badge variant="amber">{si.roundingRule}</Badge>
                                    )}
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2.5">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    disabled={instantRevealed}
                                    value={val}
                                    onChange={(e) => {
                                      const nextVal = e.target.value;
                                      setAnswers((prev) => ({
                                        ...prev,
                                        [currentQ.id]: {
                                          ...(typeof prev[currentQ.id] === 'object' &&
                                          prev[currentQ.id] !== null
                                            ? prev[currentQ.id]
                                            : {}),
                                          [bk]: nextVal,
                                        },
                                      }));
                                    }}
                                    placeholder="Nhập kết quả số (VD: 101,1)"
                                    className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold transition-all duration-150 outline-none focus:border-sky-500 focus:ring-3 focus:ring-sky-500/20 disabled:bg-slate-100"
                                  />
                                  {si.unit && (
                                    <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                                      {si.unit}
                                    </span>
                                  )}
                                </div>

                                <ExpandCollapse open={instantRevealed}>
                                  <div className="mt-2.5 border-t border-slate-200/70 pt-2 text-xs">
                                    <span className="font-bold text-emerald-700">
                                      Đáp án chuẩn {bk}: {si.answer} {si.unit || ''}
                                    </span>
                                    {si.explanation && (
                                      <span className="ml-2 text-slate-600">
                                        — Công thức: {si.explanation}
                                      </span>
                                    )}
                                  </div>
                                </ExpandCollapse>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="text"
                        disabled={instantRevealed}
                        value={answers[currentQ.id] ?? ''}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, [currentQ.id]: e.target.value }))
                        }
                        placeholder="Nhập câu trả lời"
                        className="w-full max-w-sm rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold outline-none focus:border-sky-500"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* 4. ESSAY IN EXAM ROOM (READ-ONLY — STRICTLY NO TEXTAREA!) */}
              {currentQ.questionType === 'essay' && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950">
                  <div className="flex items-start gap-2.5">
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div className="space-y-1">
                      <div className="font-bold">
                        Phần IV — Tự luận (Trình bày trên giấy / bên ngoài website)
                      </div>
                      <p className="text-xs leading-relaxed text-amber-900">
                        Hãy đọc kĩ đề bài và tự trình bày bài làm ra giấy. Hệ thống không tạo ô nhập bài tự luận trực tuyến và không chấm điểm tự luận giả. Sau khi nộp bài thi, bạn sẽ xem được đầy đủ đáp án mẫu và hướng dẫn chấm để tự đối chiếu.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Smooth Expandable Instant Check Result Box (Practice Mode) */}
              {mode !== 'exam' && mode !== 'timed_per_q' && currentQ.questionType !== 'essay' && (
                <div className="mt-4">
                  {!instantRevealed && (
                    <button
                      onClick={() => handleInstantCheck(currentQ)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Kiểm tra đáp án câu này
                    </button>
                  )}

                  <ExpandCollapse open={instantRevealed}>
                    <div
                      className={`mt-2 rounded-xl border p-3.5 text-xs leading-relaxed ${
                        instantGrade?.isCorrect
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                          : 'border-rose-200 bg-rose-50 text-rose-950'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold">
                        {instantGrade?.isCorrect ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                        )}
                        <span>
                          {instantGrade?.isCorrect
                            ? 'Chính xác hoàn toàn!'
                            : currentQ.questionType === 'short_answer'
                            ? currentQ.subItems
                              ? `Đúng ${instantGrade?.correctCount || 0}/2 ý tính toán (b1: ${currentQ.subItems.b1.answer}; b2: ${currentQ.subItems.b2.answer})`
                              : `Chưa chính xác — Đáp án chuẩn: ${currentQ.answer} ${currentQ.unit || ''}`
                            : currentQ.questionType === 'multiple_choice'
                            ? `Chưa chính xác — Đáp án đúng là: ${currentQ.answer}`
                            : `Đúng ${instantGrade?.correctCount}/${instantGrade?.totalStatements} nhận định`}
                        </span>
                      </div>
                      {currentQ.explanation &&
                        currentQ.questionType !== 'true_false' &&
                        !(currentQ.questionType === 'short_answer' && currentQ.subItems) && (
                        <p className="mt-1.5 text-slate-700">
                          <strong>Giải thích / Lời giải:</strong> {currentQ.explanation}
                        </p>
                      )}
                    </div>
                  </ExpandCollapse>
                </div>
              )}

              {/* Navigation Footer — Large 1-hand thumb targets on mobile */}
              <div className="mt-6 flex items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
                <button
                  onClick={goPrev}
                  disabled={currentIndex === 0 || strictNoBack || isTransitioning}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-initial sm:py-2"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Câu trước
                </button>

                {currentIndex < items.length - 1 ? (
                  <button
                    disabled={isTransitioning}
                    onClick={goNext}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 sm:flex-initial sm:py-2"
                  >
                    Câu tiếp theo
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      if (unansweredObjectiveCount > 0) setShowConfirmModal(true);
                      else handleSubmit(false);
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 sm:flex-initial sm:py-2"
                  >
                    <Send className="h-4 w-4" />
                    Hoàn thành & Nộp bài
                  </button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Question Navigator Sidebar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Danh sách câu hỏi ({items.length})
          </h4>

          {groupedExamParts ? (
            <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
              {groupedExamParts.map((grp) => (
                <div key={grp.type}>
                  <div className="mb-1.5 text-[11px] font-bold text-slate-600">{grp.label}</div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {grp.list.map(({ q, idx }, localIdx) => {
                      const done = isAnswered(q);
                      const isFlg = flagged[q.id];
                      const isCur = idx === currentIndex;
                      const isEs = q.questionType === 'essay';
                      return (
                        <button
                          key={q.id}
                          onClick={() => navigateToQuestion(idx, idx >= currentIndex ? 1 : -1)}
                          className={`relative flex h-9 items-center justify-center rounded-lg text-xs font-semibold transition-all duration-150 ${
                            isCur
                              ? 'bg-slate-900 text-white ring-2 ring-sky-500'
                              : isEs
                              ? 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                              : done
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                          title={`Câu ${idx + 1} (${q.lessonId})`}
                        >
                          {localIdx + 1}
                          {isFlg && (
                            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid max-h-80 grid-cols-5 gap-1.5 overflow-y-auto pr-1">
              {items.map((q, idx) => {
                const done = isAnswered(q);
                const isFlg = flagged[q.id];
                const isCur = idx === currentIndex;
                return (
                  <button
                    key={q.id}
                    disabled={strictNoBack && idx < currentIndex}
                    onClick={() => {
                      if (!strictNoBack || idx >= currentIndex) {
                        navigateToQuestion(idx, idx >= currentIndex ? 1 : -1);
                      }
                    }}
                    className={`relative flex h-9 items-center justify-center rounded-lg text-xs font-semibold transition-all duration-150 ${
                      isCur
                        ? 'bg-slate-900 text-white ring-2 ring-sky-500'
                        : done
                        ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    } disabled:opacity-40`}
                  >
                    {idx + 1}
                    {isFlg && (
                      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-xs bg-emerald-200" /> Đã trả lời
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-xs bg-slate-200" /> Chưa trả lời
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-amber-500" /> Đánh dấu cần xem lại
            </div>
          </div>
        </div>
      </div>

      {/* Animated Submit Confirmation Modal */}
      <AnimatedModal open={showConfirmModal} onClose={() => setShowConfirmModal(false)}>
        <div className="flex items-center gap-3 text-amber-600">
          <AlertTriangle className="h-6 w-6 shrink-0" />
          <h3 className="text-base font-bold text-slate-900">Xác nhận nộp bài?</h3>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          Bạn vẫn còn <strong>{unansweredObjectiveCount}</strong> câu hỏi khách quan chưa hoàn thành đầy đủ. Bạn có chắc chắn muốn nộp bài ngay không?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={() => setShowConfirmModal(false)}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Tiếp tục làm bài
          </button>
          <button
            onClick={() => handleSubmit(false)}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            Nộp bài ngay
          </button>
        </div>
      </AnimatedModal>

      {/* Exit Progress-Loss Warning Modal */}
      <AnimatedModal open={showExitModal} onClose={() => setShowExitModal(false)}>
        <div className="flex items-center gap-3 text-rose-600">
          <AlertTriangle className="h-6 w-6 shrink-0" />
          <h3 className="text-base font-bold text-slate-900">Cảnh báo mất tiến trình bài đang làm!</h3>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Bạn đang làm dở phiên <strong>{title}</strong> (đã trả lời{' '}
          <strong>
            {answeredObjectiveCount}/{objectiveItems.length}
          </strong>{' '}
          câu khách quan). Nếu thoát ra ngay bây giờ, toàn bộ tiến trình câu trả lời hiện tại sẽ bị mất và không được ghi nhận.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            onClick={() => setShowExitModal(false)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Ở lại tiếp tục làm
          </button>
          {!isExtreme && objectiveItems.length > 0 && (
            <button
              onClick={() => handleSubmit(false)}
              className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Nộp bài & Lưu kết quả
            </button>
          )}
          <button
            onClick={() => {
              setUnsavedSession(null);
              setShowExitModal(false);
              onExit();
            }}
            className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Thoát & Hủy tiến trình
          </button>
        </div>
      </AnimatedModal>

      <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
    </div>
  );
}
