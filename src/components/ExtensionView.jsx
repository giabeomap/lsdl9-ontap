import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  FileText,
  Filter,
  Layers,
  ListChecks,
  Play,
  Shuffle,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  DIFFICULTY_LABELS,
  ESSAY_SKILL_LABELS,
  EXTENSION_ESSAY_LEVELS,
  LESSONS,
  QUESTION_TYPE_LABELS,
} from '../utils/helpers';
import { Badge, EmptyState, EssayStudyCard } from './Common';
import { QuestionRunner } from './QuestionRunner';
import { PageTransition } from './MotionPrimitives';

const EXTENSION_TABS = [
  {
    id: 'multiple_choice',
    label: '1. Trắc nghiệm',
    desc: 'Ngân hàng câu hỏi trắc nghiệm nhiều lựa chọn theo từng bài học từ thư mục chính thức/Bài/.',
    icon: ListChecks,
  },
  {
    id: 'true_false',
    label: '2. Đúng / Sai',
    desc: 'Các bộ ngữ liệu, bảng số liệu và nhận định a, b, c, d chính thức trong 6 file ngân hàng bài học.',
    icon: CheckSquare,
  },
  {
    id: 'essay',
    label: '3. Tự luận nâng cao',
    desc: 'Câu hỏi tự luận phân tích, so sánh, đánh giá, vận dụng kèm hướng dẫn chấm (không nhập bài trực tuyến).',
    icon: FileText,
  },
];

export function ExtensionView() {
  const { questions, appState, extensionLaunch } = useApp();

  const [subTab, setSubTab] = useState('multiple_choice');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [lessonFilter, setLessonFilter] = useState('ALL');
  const [diffFilter, setDiffFilter] = useState('ALL');
  const [essayDiffFilter, setEssayDiffFilter] = useState('ALL');
  const [essaySkillFilter, setEssaySkillFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | UNANSWERED | DONE | WRONG
  const [limitCount, setLimitCount] = useState(20);

  // Timer settings
  const [timerMode, setTimerMode] = useState('normal');
  const [totalMinutes, setTotalMinutes] = useState(20);
  const [perQSeconds, setPerQSeconds] = useState(30);

  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  const [activeSession, setActiveSession] = useState(null);

  // STRICT RULE: Only items with section === 'extension' (100% from chính thức/Bài/)
  const extensionQuestions = useMemo(
    () => questions.filter((q) => q.section === 'extension'),
    [questions]
  );

  useEffect(() => {
    if (!extensionLaunch) return;
    if (extensionLaunch.subTab) setSubTab(extensionLaunch.subTab);
    if (extensionLaunch.lessonId) setLessonFilter(extensionLaunch.lessonId);
    else setLessonFilter('ALL');
    setSubjectFilter('ALL');
    setDiffFilter('ALL');
    setEssayDiffFilter('ALL');
    setEssaySkillFilter('ALL');
    setStatusFilter('ALL');
    setPage(1);

    if (extensionLaunch.questionIds?.length) {
      const picked = extensionQuestions.filter((q) => extensionLaunch.questionIds.includes(q.id));
      if (picked.length > 0) {
        setActiveSession({
          title: extensionLaunch.title || 'Luyện tập Mở rộng',
          items: picked,
          mode: 'normal',
          totalSeconds: 0,
          perQuestionSeconds: 0,
        });
      }
    } else {
      setActiveSession(null);
    }
  }, [extensionLaunch, extensionQuestions]);

  const countsBySubTab = useMemo(() => {
    return {
      multiple_choice: extensionQuestions.filter((q) => q.subSection === 'multiple_choice').length,
      true_false: extensionQuestions.filter((q) => q.subSection === 'true_false').length,
      essay: extensionQuestions.filter((q) => q.subSection === 'essay').length,
    };
  }, [extensionQuestions]);

  // Classification counts specifically for Extension Essays (respecting subject & lesson filters)
  const essayCategoryCounts = useMemo(() => {
    const base = extensionQuestions.filter((q) => {
      if (q.subSection !== 'essay') return false;
      if (subjectFilter !== 'ALL' && q.subject !== subjectFilter) return false;
      if (lessonFilter !== 'ALL' && q.lessonId !== lessonFilter) return false;
      return true;
    });
    const counts = { ALL: base.length };
    for (const lv of EXTENSION_ESSAY_LEVELS) {
      counts[lv.id] = base.filter((q) => q.difficulty === lv.id).length;
    }
    return counts;
  }, [extensionQuestions, subjectFilter, lessonFilter]);

  const filteredQuestions = useMemo(() => {
    return extensionQuestions.filter((q) => {
      if (q.subSection !== subTab) return false;
      if (subjectFilter !== 'ALL' && q.subject !== subjectFilter) return false;
      if (lessonFilter !== 'ALL' && q.lessonId !== lessonFilter) return false;
      if (subTab === 'multiple_choice' && diffFilter !== 'ALL' && q.difficulty !== diffFilter) {
        return false;
      }
      if (subTab === 'essay') {
        if (essayDiffFilter !== 'ALL' && q.difficulty !== essayDiffFilter) return false;
        if (essaySkillFilter !== 'ALL' && q.essaySkill !== essaySkillFilter) return false;
      }

      if (q.questionType !== 'essay') {
        const st = appState.questionStats?.[q.id];
        const wr = appState.wrongBank?.[q.id];
        if (statusFilter === 'UNANSWERED' && st?.attempts > 0) return false;
        if (statusFilter === 'DONE' && (!st || !st.attempts)) return false;
        if (statusFilter === 'WRONG' && (!wr || wr.resolved)) return false;
      } else {
        const es = appState.essayProgress?.[q.id];
        if (statusFilter === 'UNANSWERED' && es?.studied) return false;
        if (statusFilter === 'DONE' && !es?.studied) return false;
      }
      return true;
    });
  }, [
    extensionQuestions,
    subTab,
    subjectFilter,
    lessonFilter,
    diffFilter,
    essayDiffFilter,
    essaySkillFilter,
    statusFilter,
    appState.questionStats,
    appState.wrongBank,
    appState.essayProgress,
  ]);

  if (activeSession) {
    return (
      <QuestionRunner
        title={activeSession.title}
        items={activeSession.items}
        mode={activeSession.mode}
        totalSeconds={activeSession.totalSeconds}
        perQuestionSeconds={activeSession.perQuestionSeconds}
        onExit={() => setActiveSession(null)}
      />
    );
  }

  const currentTabMeta = EXTENSION_TABS.find((t) => t.id === subTab) || EXTENSION_TABS[0];

  const startPractice = (shuffle = false, onlyWrong = false) => {
    let pool = [...filteredQuestions];
    if (onlyWrong) {
      pool = extensionQuestions.filter((q) => {
        if (q.subSection !== subTab) return false;
        if (lessonFilter !== 'ALL' && q.lessonId !== lessonFilter) return false;
        const wr = appState.wrongBank?.[q.id];
        return wr && !wr.resolved;
      });
    }
    if (shuffle) {
      pool.sort(() => Math.random() - 0.5);
    }
    const picked = limitCount === 'ALL' ? pool : pool.slice(0, Number(limitCount));
    if (picked.length === 0) return;
    setActiveSession({
      title: `Mở rộng — ${currentTabMeta.label.replace(/^\d+\.\s*/, '')}${
        lessonFilter !== 'ALL' ? ` (${lessonFilter})` : ''
      }${shuffle ? ' — Ngẫu nhiên' : ''}`,
      items: picked,
      mode: timerMode,
      totalSeconds: totalMinutes * 60,
      perQuestionSeconds: perQSeconds,
    });
  };

  const wrongInCurrent = extensionQuestions.filter((q) => {
    if (q.subSection !== subTab || q.questionType === 'essay') return false;
    if (lessonFilter !== 'ALL' && q.lessonId !== lessonFilter) return false;
    const wr = appState.wrongBank?.[q.id];
    return wr && !wr.resolved;
  }).length;

  // Check if selected lesson simply has no file in chính thức/Bài/ (i.e. DL8)
  const lessonHasNoBankInBaiFolder =
    lessonFilter !== 'ALL' &&
    extensionQuestions.filter((q) => q.lessonId === lessonFilter && q.subSection === subTab).length === 0;

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedList = filteredQuestions.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      {/* Partition Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge variant="emerald">PHÂN VÙNG 3 — MỞ RỘNG</Badge>
            <h1 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
              Ngân hàng câu hỏi Mở rộng theo từng bài học
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              100% câu hỏi tại phân vùng này được trích xuất độc lập từ 6 file trong thư mục{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">chính thức/Bài/</code> (không trộn câu hỏi từ Đề cương hay các thư mục khác).
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-right text-xs">
            <div className="text-emerald-700">Nguồn dữ liệu bắt buộc</div>
            <div className="mt-0.5 font-bold text-emerald-950">chính thức/Bài/*.docx (6 file)</div>
          </div>
        </div>

        {/* 3 Required Tabs */}
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
          {EXTENSION_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setSubTab(tab.id);
                  setStatusFilter('ALL');
                  setPage(1);
                }}
                className={`ed-card-interactive flex flex-col justify-between rounded-2xl border p-4 text-left ${
                  active
                    ? 'border-emerald-500 bg-emerald-50/60 ring-1 ring-emerald-500'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div
                      className={`ed-card-icon rounded-xl p-2 ${
                        active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <Badge variant={active ? 'emerald' : 'slate'}>
                      {countsBySubTab[tab.id]} {tab.id === 'true_false' ? 'bộ' : 'câu'}
                    </Badge>
                  </div>
                  <div className="mt-2.5 text-sm font-bold text-slate-900">{tab.label}</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{tab.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter & Launch Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Filter className="h-4 w-4 text-emerald-600" />
            Chọn bài học & Bộ lọc ({currentTabMeta.label.replace(/^\d+\.\s*/, '')})
          </div>

          {/* Quick Lesson Pills — Horizontal swipe rail on mobile */}
          <div className="no-scrollbar flex max-w-full flex-nowrap gap-1.5 overflow-x-auto py-0.5 sm:flex-wrap">
            <button
              onClick={() => {
                setLessonFilter('ALL');
                setPage(1);
              }}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                lessonFilter === 'ALL'
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Tất cả 7 bài
            </button>
            {LESSONS.map((l) => (
              <button
                key={l.id}
                onClick={() => {
                  setLessonFilter(l.id);
                  setPage(1);
                }}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  lessonFilter === l.id
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {l.code}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Phân môn</label>
            <select
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            >
              <option value="ALL">Tất cả phân môn</option>
              <option value="history">Lịch sử</option>
              <option value="geography">Địa lí</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Bài học</label>
            <select
              value={lessonFilter}
              onChange={(e) => {
                setLessonFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            >
              <option value="ALL">Toàn bộ 7 bài</option>
              {LESSONS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.code} — {l.shortTitle} {!l.hasExtensionBank ? '(Chưa có file trong Bài/)' : ''}
                </option>
              ))}
            </select>
          </div>

          {subTab === 'multiple_choice' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Mức độ (Trắc nghiệm)</label>
              <select
                value={diffFilter}
                onChange={(e) => {
                  setDiffFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              >
                <option value="ALL">Tất cả mức độ</option>
                <option value="nhan_biet">Nhận biết</option>
                <option value="thong_hieu">Thông hiểu</option>
                <option value="van_dung">Vận dụng</option>
                <option value="van_dung_cao">Vận dụng cao</option>
              </select>
            </div>
          )}

          {subTab === 'essay' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Kỹ năng tự luận</label>
              <select
                value={essaySkillFilter}
                onChange={(e) => {
                  setEssaySkillFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              >
                <option value="ALL">Tất cả dạng kỹ năng</option>
                {Object.entries(ESSAY_SKILL_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Trạng thái</label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            >
              <option value="ALL">Tất cả</option>
              <option value="UNANSWERED">{subTab === 'essay' ? 'Chưa đánh dấu học' : 'Chưa làm'}</option>
              <option value="DONE">{subTab === 'essay' ? 'Đã đánh dấu học' : 'Đã làm'}</option>
              {subTab !== 'essay' && <option value="WRONG">Câu sai cần luyện lại</option>}
            </select>
          </div>
        </div>

        {/* Dedicated Essay Classification Bar (ONLY for Extension Essays) */}
        {subTab === 'essay' && (
          <div className="mt-4 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                Phân loại câu hỏi Tự luận Mở rộng theo mức độ
              </span>
              <span className="text-[11px] text-emerald-700">
                Tổng theo phạm vi bài đã chọn: {essayCategoryCounts.ALL} câu
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => {
                  setEssayDiffFilter('ALL');
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  essayDiffFilter === 'ALL'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Tất cả mức độ ({essayCategoryCounts.ALL})
              </button>
              {EXTENSION_ESSAY_LEVELS.map((lv) => {
                const active = essayDiffFilter === lv.id;
                const count = essayCategoryCounts[lv.id] || 0;
                return (
                  <button
                    key={lv.id}
                    onClick={() => {
                      setEssayDiffFilter(lv.id);
                      setPage(1);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-2xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/60'
                    }`}
                  >
                    <span>{lv.label}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Objective Practice Controls */}
        {subTab !== 'essay' && (
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Số lượng câu mỗi lượt</label>
                <select
                  value={limitCount}
                  onChange={(e) => setLimitCount(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
                >
                  <option value={10}>10 câu / bộ</option>
                  <option value={20}>20 câu / bộ</option>
                  <option value={40}>40 câu / bộ</option>
                  <option value="ALL">Toàn bộ ({filteredQuestions.length})</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Giới hạn thời gian</label>
                <select
                  value={timerMode}
                  onChange={(e) => setTimerMode(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
                >
                  <option value="normal">Không giới hạn</option>
                  <option value="timed_total">Tổng thời gian cả lượt</option>
                  <option value="timed_per_q">Thời gian cho mỗi câu</option>
                </select>
              </div>

              {timerMode === 'timed_total' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">Số phút</label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={totalMinutes}
                    onChange={(e) => setTotalMinutes(Math.max(1, Number(e.target.value)))}
                    className="w-24 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
                  />
                </div>
              )}

              {timerMode === 'timed_per_q' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">Giây / câu</label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={perQSeconds}
                    onChange={(e) => setPerQSeconds(Math.max(5, Number(e.target.value)))}
                    className="w-24 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {wrongInCurrent > 0 && (
                <button
                  onClick={() => startPractice(false, true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Luyện câu sai ({wrongInCurrent})
                </button>
              )}
              <button
                disabled={filteredQuestions.length === 0}
                onClick={() => startPractice(false)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
              >
                <Play className="h-4 w-4" />
                Luyện theo thứ tự ({filteredQuestions.length})
              </button>
              <button
                disabled={filteredQuestions.length === 0}
                onClick={() => startPractice(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
              >
                <Shuffle className="h-4 w-4" />
                Luyện ngẫu nhiên
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Results / Honest No-Data State */}
      <PageTransition pageKey={`ext-${subTab}-${safePage}-${lessonFilter}-${diffFilter}-${essayDiffFilter}-${essaySkillFilter}-${statusFilter}`}>
      {filteredQuestions.length === 0 ? (
        <EmptyState
          icon={lessonHasNoBankInBaiFolder ? AlertCircle : Layers}
          title={
            lessonHasNoBankInBaiFolder
              ? `Chưa có dữ liệu Mở rộng cho bài ${lessonFilter}`
              : 'Không có câu hỏi nào khớp với bộ lọc hiện tại'
          }
          description={
            lessonHasNoBankInBaiFolder
              ? `Thư mục nguồn "chính thức/Bài/" hiện có 6 file ngân hàng câu hỏi (LS6, LS7, LS8, LS9, DL10, DL12) và chưa có tài liệu ngân hàng cho bài ${lessonFilter}. Theo đúng nguyên tắc dữ liệu, hệ thống không tự tạo câu hỏi giả để lấp chỗ trống.`
              : 'Hãy chọn bài học khác hoặc đặt lại bộ lọc độ khó / trạng thái.'
          }
          action={
            <button
              onClick={() => {
                setLessonFilter('ALL');
                setSubjectFilter('ALL');
                setDiffFilter('ALL');
                setEssayDiffFilter('ALL');
                setEssaySkillFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Xem toàn bộ bài có dữ liệu
            </button>
          }
        />
      ) : subTab === 'essay' ? (
        /* 3. TỰ LUẬN NÂNG CAO (Read-only cards, no online essay input!) */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Hiển thị {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredQuestions.length)} trên tổng số{' '}
              <strong>{filteredQuestions.length}</strong> câu tự luận nâng cao:
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 disabled:opacity-40"
                >
                  Trước
                </button>
                <span className="px-2 font-semibold text-slate-700">
                  Trang {safePage}/{totalPages}
                </span>
                <button
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            )}
          </div>

          {pagedList.map((q, idx) => (
            <EssayStudyCard
              key={q.id}
              q={q}
              indexLabel={`Câu ${(safePage - 1) * PAGE_SIZE + idx + 1}`}
            />
          ))}
        </div>
      ) : (
        /* Objective Questions List */
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Hiển thị {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredQuestions.length)} trên tổng số{' '}
              <strong>{filteredQuestions.length}</strong> câu hỏi (nhấn vào một câu để làm riêng câu đó):
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 disabled:opacity-40"
                >
                  Trước
                </button>
                <span className="px-2 font-semibold text-slate-700">
                  Trang {safePage}/{totalPages}
                </span>
                <button
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            )}
          </div>

          {pagedList.map((q) => {
            const st = appState.questionStats?.[q.id];
            return (
              <div
                key={q.id}
                onClick={() =>
                  setActiveSession({
                    title: `Mở rộng — ${q.id}`,
                    items: [q],
                    mode: 'normal',
                    totalSeconds: 0,
                    perQuestionSeconds: 0,
                  })
                }
                className="ed-card-interactive cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 hover:border-emerald-300"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="blue">{q.lessonId}</Badge>
                    <Badge variant="slate">{QUESTION_TYPE_LABELS[q.questionType]}</Badge>
                    {q.difficulty && q.difficulty !== 'unknown' && (
                      <Badge variant="amber">{DIFFICULTY_LABELS[q.difficulty]}</Badge>
                    )}
                    {st?.attempts > 0 && (
                      <Badge variant={st.lastCorrect ? 'emerald' : 'rose'}>
                        {st.lastCorrect ? 'Đã làm đúng' : 'Đang sai'} ({st.correct}/{st.attempts})
                      </Badge>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400" title={q.sourceRelPath}>
                    Nguồn: chính thức/Bài/{q.sourceFile} • {q.id}
                  </span>
                </div>
                <p className="line-clamp-2 text-sm font-semibold text-slate-800">{q.question}</p>
              </div>
            );
          })}
        </div>
      )}
      </PageTransition>
    </div>
  );
}
