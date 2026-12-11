import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Flame,
  History,
  Globe2,
  Play,
  Target,
  TrendingUp,
  AlertCircle,
  ArrowRight,
  FileCheck2,
  Layers,
  PenTool,
  Shuffle,
  Award,
  ListChecks,
  Zap,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { LESSONS, formatDurationText } from '../utils/helpers';
import { playTapSfx } from '../utils/sound';
import { Badge, EmptyState, SourceMaterialButtons } from './Common';
import {
  AnimatedCountUp,
  AnimatedProgressBar,
  EASE_OUT,
  StaggerGroup,
  StaggerItem,
} from './MotionPrimitives';

export function Dashboard() {
  const {
    summaryStats,
    appState,
    setActiveTab,
    openTheoryLesson,
    openOutlineSection,
    openExtensionSection,
    openStudyMode,
  } = useApp();

  const historyLessons = LESSONS.filter((l) => l.subject === 'history');
  const geoLessons = LESSONS.filter((l) => l.subject === 'geography');

  const handleContinueStudy = () => {
    playTapSfx();
    const last = appState.lastStudyContext;
    if (last?.tab === 'theory') {
      openTheoryLesson(last.lessonId || null);
    } else {
      openOutlineSection({
        subTab: last?.tab === 'outline' && last?.subTab ? last.subTab : 'multiple_choice',
      });
    }
  };

  const handleStart40Mc20Min = () => {
    playTapSfx();
    openOutlineSection({
      subTab: 'multiple_choice',
      autoStartFixed40: true,
      totalSeconds: 20 * 60,
      title: 'Đề cương — 40 câu Trắc nghiệm cố định (20 phút)',
    });
  };

  const getOutlineSubTabForLesson = (lessonId) => {
    if (lessonId === 'DL8') return 'short_answer';
    if (lessonId === 'LS6') return 'true_false';
    if (lessonId === 'LS7') return 'essay';
    return 'multiple_choice';
  };

  const kpis = [
    {
      label: 'Tổng câu hỏi trong hệ thống',
      numValue: summaryStats.totalQuestions,
      suffix: '',
      fallbackText: null,
      sub: `${summaryStats.outlineStats.total} Đề cương • ${summaryStats.extensionStats.total} Mở rộng`,
      icon: Target,
      color: 'text-sky-600 bg-sky-50',
    },
    {
      label: 'Tổng số câu đã luyện tập',
      numValue: summaryStats.attemptedCount,
      suffix: '',
      fallbackText: null,
      sub: `${summaryStats.totalObjectiveQuestions > 0 ? Math.round((summaryStats.attemptedCount / summaryStats.totalObjectiveQuestions) * 100) : 0}% câu khách quan • ${summaryStats.essayStudiedCount} tự luận đã học`,
      icon: CheckCircle2,
      color: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Tỉ lệ trả lời đúng',
      numValue: summaryStats.accuracy,
      suffix: '%',
      fallbackText: 'Chưa có',
      sub:
        summaryStats.totalAttempts > 0
          ? `${summaryStats.totalCorrect}/${summaryStats.totalAttempts} lượt trả lời đúng`
          : 'Bắt đầu làm bài để ghi nhận',
      icon: TrendingUp,
      color: 'text-amber-600 bg-amber-50',
    },
    {
      label: 'Số đề thi đã hoàn thành',
      numValue: appState.examHistory.length,
      suffix: '',
      fallbackText: null,
      sub: `Thời gian học: ${formatDurationText(appState.totalStudySeconds)}`,
      icon: Award,
      color: 'text-indigo-600 bg-indigo-50',
    },
  ];

  const partitions = [
    {
      num: 'PHÂN VÙNG 1',
      title: 'LÝ THUYẾT',
      desc: 'Hệ thống kiến thức trực quan 7 bài Lịch sử & Địa lí 9: đề mục trọng tâm, sơ đồ tư duy vẽ nhánh động, timeline & quan hệ, bảng tổng hợp, lỗi dễ mắc và 7 liên kết NotebookLM có sẵn.',
      meta: `Đã ôn: ${summaryStats.theoryReviewedCount}/7 bài học`,
      pct: Math.round((summaryStats.theoryReviewedCount / 7) * 100),
      barColor: 'bg-sky-600',
      icon: BookOpen,
      accent: 'border-sky-200 hover:border-sky-400',
      iconBg: 'bg-sky-600 text-white',
      onClick: () => openTheoryLesson(null),
      cta: 'Mở Lý thuyết',
    },
    {
      num: 'PHÂN VÙNG 2',
      title: 'ĐỀ CƯƠNG',
      desc: 'Ôn tập bám sát trọng tâm gồm đúng 4 mục: Trắc nghiệm (40 câu), Đúng/Sai 6 ngữ liệu (60 bộ), Trả lời ngắn Công nghiệp (30 bộ × 4 ý = 120 ý) và Tự luận đề cương (7 câu).',
      meta: `Đã luyện: ${summaryStats.outlineStats.objectiveDone}/${summaryStats.outlineStats.objectiveTotal} câu khách quan`,
      pct: summaryStats.outlineStats.progressPct,
      barColor: 'bg-indigo-600',
      icon: FileCheck2,
      accent: 'border-indigo-200 hover:border-indigo-400',
      iconBg: 'bg-indigo-600 text-white',
      onClick: () => openOutlineSection({ subTab: 'multiple_choice' }),
      cta: 'Mở Đề cương',
    },
    {
      num: 'PHÂN VÙNG 3',
      title: 'MỞ RỘNG',
      desc: 'Khai thác chuyên sâu 6 ngân hàng câu hỏi theo bài học (chính thức/Bài/): Trắc nghiệm (720 câu), Đúng/Sai (180 bộ) và Tự luận nâng cao có hướng dẫn chấm (180 câu).',
      meta: `Đã luyện: ${summaryStats.extensionStats.objectiveDone}/${summaryStats.extensionStats.objectiveTotal} câu khách quan`,
      pct: summaryStats.extensionStats.progressPct,
      barColor: 'bg-emerald-600',
      icon: Layers,
      accent: 'border-emerald-200 hover:border-emerald-400',
      iconBg: 'bg-emerald-600 text-white',
      onClick: () => openExtensionSection({ subTab: 'multiple_choice' }),
      cta: 'Mở Mở rộng',
    },
  ];

  const renderLessonCard = (lesson) => {
    const st = summaryStats.byLesson[lesson.id] || {
      objectiveTotal: 0,
      objectiveDone: 0,
      progressPct: 0,
      accuracy: null,
      essayStudied: 0,
      essayTotal: 0,
      theoryReviewed: false,
    };

    return (
      <StaggerItem
        key={lesson.id}
        className="ed-card-interactive flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 hover:border-sky-300"
      >
        <div>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <Badge variant={lesson.subject === 'history' ? 'amber' : 'blue'}>
              {lesson.code} • {lesson.subjectLabel}
            </Badge>
            {st.theoryReviewed && (
              <Badge variant="emerald">
                <CheckCircle2 className="h-3 w-3" /> Đã ôn lý thuyết
              </Badge>
            )}
          </div>
          <h3 className="text-sm font-bold leading-snug text-slate-900">{lesson.title}</h3>
          <p className="mt-1 text-xs text-slate-500">
            {lesson.sgkNote} • {st.objectiveTotal} câu khách quan • {st.essayTotal} câu tự luận
          </p>

          <div className="mt-3.5">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-slate-600">
                Đã làm: {st.objectiveDone}/{st.objectiveTotal}
              </span>
              <span className="font-semibold text-slate-800">{st.progressPct}%</span>
            </div>
            <AnimatedProgressBar
              percent={st.progressPct}
              barClassName={lesson.subject === 'history' ? 'bg-amber-500' : 'bg-sky-600'}
            />
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>Độ chính xác:</span>
              <span className="font-semibold text-slate-700">
                {st.accuracy !== null ? `${st.accuracy}%` : 'Chưa làm'}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3.5">
          <button
            onClick={() => openTheoryLesson(lesson.id)}
            className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Lý thuyết
          </button>
          <button
            onClick={() => {
              playTapSfx();
              openOutlineSection({
                subTab: getOutlineSubTabForLesson(lesson.id),
                lessonId: lesson.id,
              });
            }}
            className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-slate-900 px-2.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            title={`Ôn tập bài ${lesson.code} trong phân vùng Đề cương`}
          >
            <Play className="h-3.5 w-3.5" />
            Ôn tập
          </button>
        </div>
      </StaggerItem>
    );
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner: Fade-in + Slide-up (Section XII.2) */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, ease: EASE_OUT }}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
              Bộ sách Kết nối tri thức với cuộc sống • Lớp 9
            </div>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Chào mừng bạn đến với WEB LỊCH SỬ VÀ ĐỊA LÍ
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Nền tảng ôn tập kiến thức – luyện đề cương – mở rộng nâng cao – thi thử 4 phần chuẩn định dạng và xuất đề Word (.docx).
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              onClick={handleContinueStudy}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-sky-700 sm:flex-initial sm:text-sm"
            >
              <Play className="h-4 w-4 shrink-0" />
              Tiếp tục ôn tập
            </button>
            <button
              onClick={() => setActiveTab('exam')}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 sm:flex-initial sm:text-sm"
            >
              <FileSpreadsheet className="h-4 w-4 text-sky-400" />
              Tạo đề thi thử
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <span className="text-xs font-semibold text-slate-500">
            Tài liệu học tập gốc đính kèm:
          </span>
          <SourceMaterialButtons />
        </div>
      </motion.div>

      {/* Real-data KPI Cards with Count-Up Animation (2×2 compact grid on mobile, 4 cols on desktop) */}
      <StaggerGroup stagger={0.06} className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <StaggerItem
              key={k.label}
              className="ed-card-interactive rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5"
            >
              <div className="flex items-start justify-between gap-1.5">
                <span className="text-[11px] font-medium leading-snug text-slate-500 sm:text-xs">{k.label}</span>
                <div className={`ed-card-icon shrink-0 rounded-xl p-1.5 sm:p-2 ${k.color}`}>
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <div className="mt-1.5 text-xl font-bold text-slate-900 sm:mt-2 sm:text-2xl">
                {k.numValue !== null && k.numValue !== undefined ? (
                  <AnimatedCountUp value={k.numValue} suffix={k.suffix} />
                ) : (
                  <span>{k.fallbackText}</span>
                )}
              </div>
              <div className="mt-1 text-[11px] leading-snug text-slate-500 sm:text-xs">{k.sub}</div>
            </StaggerItem>
          );
        })}
      </StaggerGroup>

      {/* Center Spotlight: 2 Large Recommended Quick-Launch Action Cards */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.06, ease: EASE_OUT }}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant="navy">ĐỀ XUẤT ÔN TẬP NHANH</Badge>
            <span className="text-xs font-medium text-slate-500">
              Chọn nhanh 1 trong 2 chế độ luyện tập trọng tâm
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {/* Option 1: 40 Fixed Outline MCQs in 20 minutes */}
          <button
            onClick={handleStart40Mc20Min}
            className="ed-card-interactive group flex w-full items-center justify-between gap-4 rounded-2xl border-2 border-indigo-500/80 bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 p-5 text-left text-white shadow-sm hover:border-indigo-400"
          >
            <div className="flex items-start gap-3.5">
              <div className="ed-card-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25">
                <ListChecks className="h-6 w-6" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-100">
                  <Clock className="h-3 w-3" /> 20 Phút • Đề cương cố định
                </div>
                <h2 className="mt-1.5 text-base font-bold leading-snug sm:text-lg">
                  Làm 40 câu Trắc nghiệm cố định
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-indigo-100/90">
                  Toàn bộ 40 câu trắc nghiệm chuẩn Đề cương trong 20 phút, chấm điểm và giải thích chi tiết sau khi nộp.
                </p>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-indigo-200 transition-transform duration-200 group-hover:translate-x-1" />
          </button>

          {/* Option 2: Extreme Mode */}
          <button
            onClick={() => {
              playTapSfx();
              openStudyMode({ mode: 'extreme' });
            }}
            className="ed-card-interactive group flex w-full items-center justify-between gap-4 rounded-2xl border-2 border-amber-500/80 bg-gradient-to-br from-amber-500 via-orange-600 to-rose-700 p-5 text-left text-white shadow-sm hover:border-amber-300"
          >
            <div className="flex items-start gap-3.5">
              <div className="ed-card-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25">
                <Zap className="h-6 w-6" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-50">
                  <Flame className="h-3 w-3" /> 3s–15s / câu • Phản xạ tốc độ
                </div>
                <h2 className="mt-1.5 text-base font-bold leading-snug sm:text-lg">
                  Extreme Mode — Luyện cực hạn
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-amber-50/95">
                  Rèn phản xạ chọn đáp án nhanh dưới áp lực đồng hồ đếm ngược từng giây, giữ chuỗi đúng liên tiếp.
                </p>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-amber-100 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </div>
      </motion.div>

      {/* 3 Core Partitions Staggered Cards (Lý thuyết -> Đề cương -> Mở rộng) */}
      <StaggerGroup stagger={0.075} delayChildren={0.08} className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {partitions.map((p) => {
          const Icon = p.icon;
          return (
            <StaggerItem
              key={p.title}
              onClick={p.onClick}
              className={`ed-card-interactive group flex cursor-pointer flex-col justify-between rounded-2xl border bg-white p-5 ${p.accent}`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {p.num}
                  </span>
                  <div className={`ed-card-icon rounded-xl p-2.5 shadow-2xs ${p.iconBg}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <h2 className="mt-2 text-lg font-bold text-slate-900">{p.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{p.desc}</p>
              </div>
              <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3.5">
                <AnimatedProgressBar percent={p.pct} barClassName={p.barColor} trackClassName="h-1.5 bg-slate-100" />
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">{p.meta}</span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-600 transition-transform duration-200 group-hover:translate-x-1">
                    {p.cta} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </StaggerItem>
          );
        })}
      </StaggerGroup>

      {/* Study Mode Quick Strip */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.16, ease: EASE_OUT }}
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/50 px-5 py-3.5"
      >
        <div className="flex items-center gap-2.5">
          <Flame className="h-5 w-5 text-amber-600" />
          <div>
            <span className="text-sm font-bold text-slate-900">Study Mode chuyên sâu:</span>{' '}
            <span className="text-xs text-slate-600">
              Rèn tư duy tự luận 5 phút, phản xạ Extreme Mode và khắc phục câu sai.
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => openStudyMode({ mode: 'essay_basic' })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <PenTool className="h-3.5 w-3.5 text-sky-600" /> Tự luận 5 phút
          </button>
          <button
            onClick={() => openStudyMode({ mode: 'extreme' })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
          >
            <Flame className="h-3.5 w-3.5" /> Extreme Mode
          </button>
          <button
            onClick={() => openStudyMode({ mode: 'random' })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Shuffle className="h-3.5 w-3.5 text-emerald-600" /> Luyện ngẫu nhiên
          </button>
          {summaryStats.activeWrongCount > 0 && (
            <button
              onClick={() => openStudyMode({ mode: 'wrong' })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <AlertCircle className="h-3.5 w-3.5" /> Luyện câu sai ({summaryStats.activeWrongCount})
            </button>
          )}
        </div>
      </motion.div>

      {/* Progress per Lesson (4 History + 3 Geography) */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-amber-600" />
          <h2 className="text-base font-bold text-slate-900">Tiến độ phân môn Lịch sử 9 (4 bài)</h2>
        </div>
        <StaggerGroup stagger={0.05} className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {historyLessons.map(renderLessonCard)}
        </StaggerGroup>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Globe2 className="h-5 w-5 text-sky-600" />
          <h2 className="text-base font-bold text-slate-900">Tiến độ phân môn Địa lí 9 (3 bài)</h2>
        </div>
        <StaggerGroup stagger={0.05} className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {geoLessons.map(renderLessonCard)}
        </StaggerGroup>
      </div>

      {/* Recent Practice Activities & Exam History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="ed-card rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Lịch sử luyện tập gần đây</h3>
            <Clock className="h-4 w-4 text-slate-400" />
          </div>
          {appState.recentActivities.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="Chưa có lịch sử luyện tập"
              description="Khi bạn hoàn thành các lượt luyện tập trong Đề cương, Mở rộng hoặc Study Mode, kết quả thực tế sẽ hiển thị tại đây."
            />
          ) : (
            <div className="space-y-2.5">
              {appState.recentActivities.slice(0, 6).map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition-colors hover:bg-slate-100/70"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-800">{act.title}</div>
                    <div className="text-xs text-slate-500">
                      {new Date(act.timestamp).toLocaleString('vi-VN')}
                    </div>
                  </div>
                  {act.detail && <Badge variant="slate">{act.detail}</Badge>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="ed-card rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Đề thi thử đã hoàn thành</h3>
            <button
              onClick={() => setActiveTab('exam')}
              className="text-xs font-semibold text-sky-600 hover:underline"
            >
              Mở phòng thi →
            </button>
          </div>
          {appState.examHistory.length === 0 ? (
            <EmptyState
              icon={FileSpreadsheet}
              title="Chưa hoàn thành đề thi thử nào"
              description="Tạo đề thi đủ 4 phần (chế độ Đề cương hoặc Kết hợp) để thi thử trực tuyến, in khổ A4 hoặc xuất file Word .docx."
              action={
                <button
                  onClick={() => setActiveTab('exam')}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Tạo đề thi thử ngay
                </button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {appState.examHistory.slice(0, 6).map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition-colors hover:bg-slate-100/70"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-800">{ex.title}</div>
                    <div className="text-xs text-slate-500">
                      {new Date(ex.createdAt).toLocaleString('vi-VN')} • {ex.objectiveCorrect}/
                      {ex.objectiveTotal} câu khách quan đúng
                    </div>
                  </div>
                  <Badge variant={ex.autoScore >= 8 ? 'emerald' : ex.autoScore >= 5 ? 'blue' : 'rose'}>
                    {ex.autoScore}/10 (Khách quan)
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
