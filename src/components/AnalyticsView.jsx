import React, { useMemo } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Play,
  Target,
  TrendingUp,
  Layers,
  FileCheck2,
  History,
  Globe2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LESSONS, QUESTION_TYPE_LABELS, formatDurationText } from '../utils/helpers';
import { Badge, EmptyState } from './Common';
import { AnimatedCountUp, AnimatedProgressBar, StaggerGroup, StaggerItem } from './MotionPrimitives';

export function AnalyticsView() {
  const {
    appState,
    summaryStats,
    openTheoryLesson,
    openOutlineSection,
    openExtensionSection,
    openStudyMode,
  } = useApp();

  const avgAutoExamScore = useMemo(() => {
    const exs = (appState.examHistory || []).filter((e) => (e.objectiveTotal ?? 1) > 0);
    if (exs.length === 0) return null;
    const sum = exs.reduce(
      (acc, e) => acc + ((e.autoScore ?? e.score ?? 0) / (e.autoMaxScore || 10)) * 10,
      0
    );
    return (sum / exs.length).toFixed(2);
  }, [appState.examHistory]);

  // Weak lessons (< 75% accuracy)
  const weakLessons = useMemo(() => {
    return LESSONS.filter((l) => {
      const st = summaryStats.byLesson[l.id];
      return st && st.attempts > 0 && st.accuracy !== null && st.accuracy < 75;
    });
  }, [summaryStats.byLesson]);

  // Weak objective question types (< 75% accuracy)
  const weakTypes = useMemo(() => {
    return ['multiple_choice', 'true_false', 'short_answer']
      .map((t) => ({
        type: t,
        label: QUESTION_TYPE_LABELS[t],
        ...summaryStats.byType[t],
      }))
      .filter((t) => t.attempts > 0 && t.accuracy !== null && t.accuracy < 75);
  }, [summaryStats.byType]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <Badge variant="blue">THỐNG KÊ & THEO DÕI HỌC TẬP</Badge>
        <h1 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
          Phân tích tiến độ & Độ chính xác thực tế
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Toàn bộ chỉ số được tính trực tiếp từ dữ liệu làm bài thực tế của bạn. Lưu ý: việc đánh dấu "Đã học" ở câu hỏi Tự luận được thống kê độc lập, không tính gộp vào số câu trả lời đúng.
        </p>
      </div>

      {/* Top KPI Cards */}
      <StaggerGroup stagger={0.06} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StaggerItem className="ed-card-interactive rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Số câu đã làm / Tổng lượt</span>
            <Target className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            <AnimatedCountUp value={summaryStats.attemptedCount} />{' '}
            <span className="text-sm font-medium text-slate-400">
              / {summaryStats.totalObjectiveQuestions} câu
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Tổng {summaryStats.totalAttempts} lượt • Đúng:{' '}
            <strong className="text-emerald-600">{summaryStats.totalCorrect}</strong> • Sai:{' '}
            <strong className="text-rose-600">{summaryStats.totalWrong}</strong>
          </div>
        </StaggerItem>

        <StaggerItem className="ed-card-interactive rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Tỉ lệ chính xác khách quan</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {summaryStats.accuracy !== null ? (
              <AnimatedCountUp value={summaryStats.accuracy} suffix="%" />
            ) : (
              'Chưa có'
            )}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Câu sai đang cần ôn lại: <strong>{summaryStats.activeWrongCount}</strong>
          </div>
        </StaggerItem>

        <StaggerItem className="ed-card-interactive rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Đề thi & Điểm TB tự động</span>
            <BarChart3 className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {avgAutoExamScore !== null ? (
              <>
                <AnimatedCountUp value={Number(avgAutoExamScore)} decimals={2} />/10
              </>
            ) : (
              'Chưa thi'
            )}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Đã hoàn thành <strong>{appState.examHistory.length}</strong> đề thi thử
          </div>
        </StaggerItem>

        <StaggerItem className="ed-card-interactive rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Thời gian học tích lũy</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {formatDurationText(appState.totalStudySeconds)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Tự luận đã đánh dấu học: <strong>{summaryStats.essayStudiedCount}/{summaryStats.totalEssayQuestions}</strong>
          </div>
        </StaggerItem>
      </StaggerGroup>

      {/* Breakdown by 3 Core Partitions & 2 Subjects */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* By Partition: Lý thuyết - Đề cương - Mở rộng */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            Phân tích theo 3 Phân vùng chính
          </h2>

          <div className="space-y-3">
            {/* Lý thuyết */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-sm font-bold text-slate-900">
                <span className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-sky-600" />
                  1. Phân vùng Lý thuyết
                </span>
                <span>{summaryStats.theoryReviewedCount} / 7 bài đã ôn</span>
              </div>
              <div className="mt-2">
                <AnimatedProgressBar
                  percent={Math.round((summaryStats.theoryReviewedCount / 7) * 100)}
                  barClassName="bg-sky-600"
                  trackClassName="h-2 bg-slate-200"
                />
              </div>
            </div>

            {/* Đề cương */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-slate-900">
                <span className="flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4 text-indigo-600" />
                  2. Phân vùng Đề cương
                </span>
                <span>
                  {summaryStats.outlineStats.objectiveDone}/
                  {summaryStats.outlineStats.objectiveTotal} câu khách quan • Chính xác:{' '}
                  {summaryStats.outlineStats.accuracy !== null
                    ? `${summaryStats.outlineStats.accuracy}%`
                    : '—'}
                </span>
              </div>
              <div className="mt-2">
                <AnimatedProgressBar
                  percent={summaryStats.outlineStats.progressPct}
                  barClassName="bg-indigo-600"
                  trackClassName="h-2 bg-slate-200"
                />
              </div>
              <div className="mt-1.5 text-xs text-slate-500">
                Đúng {summaryStats.outlineStats.correct}/{summaryStats.outlineStats.attempts} lượt • Tự luận đã học:{' '}
                {summaryStats.outlineStats.essayStudied}/{summaryStats.outlineStats.essayTotal} câu
              </div>
            </div>

            {/* Mở rộng */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-slate-900">
                <span className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-emerald-600" />
                  3. Phân vùng Mở rộng
                </span>
                <span>
                  {summaryStats.extensionStats.objectiveDone}/
                  {summaryStats.extensionStats.objectiveTotal} câu khách quan • Chính xác:{' '}
                  {summaryStats.extensionStats.accuracy !== null
                    ? `${summaryStats.extensionStats.accuracy}%`
                    : '—'}
                </span>
              </div>
              <div className="mt-2">
                <AnimatedProgressBar
                  percent={summaryStats.extensionStats.progressPct}
                  barClassName="bg-emerald-600"
                  trackClassName="h-2 bg-slate-200"
                />
              </div>
              <div className="mt-1.5 text-xs text-slate-500">
                Đúng {summaryStats.extensionStats.correct}/{summaryStats.extensionStats.attempts} lượt • Tự luận nâng cao đã học:{' '}
                {summaryStats.extensionStats.essayStudied}/{summaryStats.extensionStats.essayTotal} câu
              </div>
            </div>
          </div>
        </div>

        {/* By Subject (Lịch sử vs Địa lí) & Question Types */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h2 className="mb-3 text-base font-bold text-slate-900">
              Phân tích theo Phân môn (Lịch sử & Địa lí)
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  label: 'Phân môn Lịch sử',
                  icon: History,
                  color: 'text-amber-600',
                  bar: 'bg-amber-500',
                  st: summaryStats.historyStats,
                },
                {
                  label: 'Phân môn Địa lí',
                  icon: Globe2,
                  color: 'text-sky-600',
                  bar: 'bg-sky-600',
                  st: summaryStats.geographyStats,
                },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div key={s.label} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Icon className={`h-4 w-4 ${s.color}`} />
                      {s.label}
                    </div>
                    <div className="mt-2 text-xs text-slate-600">
                      Đã làm: <strong>{s.st.objectiveDone}/{s.st.objectiveTotal}</strong> câu khách quan
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      Tỉ lệ đúng:{' '}
                      <strong>{s.st.accuracy !== null ? `${s.st.accuracy}%` : 'Chưa làm'}</strong>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div className={`h-full rounded-full ${s.bar}`} style={{ width: `${s.st.progressPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="mb-3 text-sm font-bold text-slate-900">
              Phân tích theo từng dạng câu hỏi
            </h3>
            <div className="space-y-2.5">
              {['multiple_choice', 'true_false', 'short_answer'].map((qt) => {
                const st = summaryStats.byType[qt];
                return (
                  <div
                    key={qt}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-bold text-slate-800">{QUESTION_TYPE_LABELS[qt]}</span>
                    <span className="text-slate-600">
                      Đã làm: {st.objectiveDone}/{st.objectiveTotal} • Lượt đúng: {st.correct}/{st.attempts} •{' '}
                      <strong>
                        {st.accuracy !== null ? `${st.accuracy}% chính xác` : 'Chưa có lượt làm'}
                      </strong>
                    </span>
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-100 bg-amber-50/50 px-3.5 py-2.5 text-xs">
                <span className="font-bold text-amber-950">Tự luận (Đề cương & Mở rộng)</span>
                <span className="text-amber-900">
                  Đã đánh dấu học: <strong>{summaryStats.byType.essay.studied}/{summaryStats.byType.essay.total}</strong> câu (Không tính vào tỉ lệ đúng khách quan)
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Per-Lesson Progress Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="mb-4 text-base font-bold text-slate-900">Tiến độ chi tiết 7 bài học thống nhất</h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Mã & Tên bài</th>
                <th className="py-2.5 pr-4 font-semibold">Phân môn</th>
                <th className="py-2.5 pr-4 font-semibold">Lý thuyết</th>
                <th className="py-2.5 pr-4 text-right font-semibold">Khách quan đã làm</th>
                <th className="py-2.5 pr-4 text-right font-semibold">Tỉ lệ đúng</th>
                <th className="py-2.5 pr-4 text-right font-semibold">Tự luận đã học</th>
                <th className="py-2.5 font-semibold">Đánh giá</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {LESSONS.map((l) => {
                const st = summaryStats.byLesson[l.id];
                return (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-semibold text-slate-800">
                      {l.code} — {l.shortTitle}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">{l.subjectLabel}</td>
                    <td className="py-3 pr-4">
                      {st.theoryReviewed ? (
                        <Badge variant="emerald">Đã ôn</Badge>
                      ) : (
                        <Badge variant="slate">Chưa ôn</Badge>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-right text-xs font-medium text-slate-700">
                      {st.objectiveDone} / {st.objectiveTotal} ({st.progressPct}%)
                    </td>
                    <td className="py-3 pr-4 text-right text-xs font-bold text-slate-900">
                      {st.accuracy !== null ? `${st.accuracy}%` : '—'}
                    </td>
                    <td className="py-3 pr-4 text-right text-xs text-slate-600">
                      {st.essayStudied} / {st.essayTotal}
                    </td>
                    <td className="py-3">
                      {st.objectiveDone === 0 ? (
                        <Badge variant="slate">Chưa luyện</Badge>
                      ) : st.accuracy >= 80 ? (
                        <Badge variant="emerald">Vững vàng</Badge>
                      ) : st.accuracy >= 65 ? (
                        <Badge variant="blue">Cần củng cố</Badge>
                      ) : (
                        <Badge variant="rose">Tỉ lệ thấp</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Automatic Weakness Detection & Recommendations */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="mb-4 text-base font-bold text-slate-900">
          Phát hiện tự động điểm yếu & Gợi ý ôn tập
        </h2>
        {summaryStats.totalAttempts === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="Chưa có dữ liệu trả lời để chẩn đoán điểm yếu"
            description="Sau khi bạn thực hiện các lượt luyện tập hoặc thi thử, hệ thống sẽ tự động phát hiện bài học hoặc dạng câu hỏi có độ chính xác thấp để gợi ý ôn tập."
          />
        ) : weakLessons.length === 0 && weakTypes.length === 0 && summaryStats.activeWrongCount === 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Phong độ rất tốt! Tất cả bài học và dạng câu hỏi bạn đã làm đều đạt từ 75% độ chính xác trở lên.
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {weakLessons.map((l) => {
              const st = summaryStats.byLesson[l.id];
              return (
                <div
                  key={l.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-2.5 text-sm">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <div className="font-bold text-amber-950">
                        Bài {l.code} ({l.title}) đang có tỉ lệ chính xác thấp ({st.accuracy}%).
                      </div>
                      <p className="mt-0.5 text-xs text-amber-800">
                        Gợi ý: Ôn lại sơ đồ và bảng lỗi dễ mắc trong Lý thuyết, sau đó luyện lại câu hỏi của bài {l.code}.
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      onClick={() => openTheoryLesson(l.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-amber-100"
                    >
                      <BookOpen className="h-3.5 w-3.5" /> Lý thuyết {l.code}
                    </button>
                    <button
                      onClick={() =>
                        l.hasExtensionBank
                          ? openExtensionSection({ lessonId: l.id, subTab: 'multiple_choice' })
                          : openOutlineSection({ lessonId: l.id, subTab: 'short_answer' })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      <Play className="h-3.5 w-3.5" /> Luyện {l.code}
                    </button>
                  </div>
                </div>
              );
            })}

            {weakTypes.map((wt) => (
              <div
                key={wt.type}
                className="flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/50 p-4 sm:flex-row sm:items-center"
              >
                <div className="text-sm text-rose-950">
                  <strong>Dạng "{wt.label}"</strong> đang có độ chính xác thấp ({wt.accuracy}% — đúng {wt.correct}/{wt.attempts} lượt).
                </div>
                <button
                  onClick={() => openOutlineSection({ subTab: wt.type })}
                  className="shrink-0 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Luyện chuyên sâu dạng {wt.label}
                </button>
              </div>
            ))}

            {summaryStats.activeWrongCount > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                <span className="font-medium text-slate-700">
                  Bạn đang có <strong>{summaryStats.activeWrongCount} câu hỏi</strong> trong danh sách câu sai cần khắc phục.
                </span>
                <button
                  onClick={() => openStudyMode({ mode: 'wrong' })}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
                >
                  Mở chế độ Luyện câu sai
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
