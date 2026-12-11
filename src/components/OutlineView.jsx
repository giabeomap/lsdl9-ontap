import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Calculator,
  FileText,
  Filter,
  ListChecks,
  Play,
  Shuffle,
  FileCheck2,
  Clock,
  History,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LESSONS, QUESTION_TYPE_LABELS } from '../utils/helpers';
import { Badge, DataTable, EmptyState, EssayStudyCard, SourceMaterialButtons } from './Common';
import { QuestionRunner } from './QuestionRunner';
import { PageTransition, StaggerGroup, StaggerItem } from './MotionPrimitives';

const OUTLINE_TABS = [
  {
    id: 'multiple_choice',
    label: '1. Trắc nghiệm',
    source: 'ĐỀ CƯƠNG.docx',
    desc: 'Luyện các câu hỏi trắc nghiệm 4 phương án A/B/C/D trọng tâm trong đề cương.',
    icon: ListChecks,
  },
  {
    id: 'true_false',
    label: '2. Đúng / Sai',
    source: 'BoCauHoiDungSai_6NguLieu_DangLietKe_KNTT.docx',
    desc: '60 bộ câu hỏi a, b, c, d (240 nhận định) khai thác sâu 6 ngữ liệu thuộc đề cương.',
    icon: CheckSquare,
  },
  {
    id: 'short_answer',
    label: '3. Trả lời ngắn',
    source: 'Bo30BoTraLoiNgan_4Y_DapAnNgan_DiaLi9_CongNghiep_KNTT.docx',
    desc: '30 bộ (120 ý): Ý a1, a2 hiện đáp án đối chiếu; Ý b1, b2 nhập số tính toán chuẩn đơn vị.',
    icon: Calculator,
  },
  {
    id: 'essay',
    label: '4. Tự luận',
    source: 'ĐỀ CƯƠNG.docx',
    desc: 'Đọc đề, suy nghĩ triển khai ý và đối chiếu đáp án mẫu / luận điểm chính (không nhập bài trực tuyến).',
    icon: FileText,
  },
];

export function OutlineView() {
  const { questions, appState, outlineLaunch } = useApp();

  const [subTab, setSubTab] = useState('multiple_choice');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [lessonFilter, setLessonFilter] = useState('ALL');
  const [passageFilter, setPassageFilter] = useState('ALL'); // For 6 Ngữ liệu in Đúng/Sai
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | UNANSWERED | DONE | WRONG
  const [limitCount, setLimitCount] = useState('ALL');

  // Timer configuration for objective sections
  const [timerMode, setTimerMode] = useState('normal'); // normal | timed_total | timed_per_q
  const [totalMinutes, setTotalMinutes] = useState(15);
  const [perQSeconds, setPerQSeconds] = useState(30);

  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  const [activeSession, setActiveSession] = useState(null);

  const outlineQuestions = useMemo(
    () => questions.filter((q) => q.section === 'outline'),
    [questions]
  );

  // Handle cross-view launch
  useEffect(() => {
    if (!outlineLaunch) return;
    if (outlineLaunch.subTab) setSubTab(outlineLaunch.subTab);
    if (outlineLaunch.lessonId) setLessonFilter(outlineLaunch.lessonId);
    else setLessonFilter('ALL');
    setSubjectFilter('ALL');
    setStatusFilter('ALL');
    setPassageFilter('ALL');
    setPage(1);

    if (outlineLaunch.autoStartFixed40) {
      const mc40 = outlineQuestions.filter((q) => q.subSection === 'multiple_choice');
      if (mc40.length > 0) {
        setSubTab('multiple_choice');
        setActiveSession({
          title: outlineLaunch.title || 'Đề cương — 40 câu Trắc nghiệm cố định (20 phút)',
          items: mc40,
          mode: 'timed_total',
          totalSeconds: outlineLaunch.totalSeconds || 1200,
          perQuestionSeconds: 0,
        });
        return;
      }
    }

    if (outlineLaunch.questionIds?.length) {
      const picked = outlineQuestions.filter((q) => outlineLaunch.questionIds.includes(q.id));
      if (picked.length > 0) {
        setActiveSession({
          title: outlineLaunch.title || 'Luyện tập Đề cương',
          items: picked,
          mode: outlineLaunch.mode || 'normal',
          totalSeconds: outlineLaunch.totalSeconds || 0,
          perQuestionSeconds: 0,
        });
      }
    } else {
      setActiveSession(null);
    }
  }, [outlineLaunch, outlineQuestions]);

  const countsBySubTab = useMemo(() => {
    return {
      multiple_choice: outlineQuestions.filter((q) => q.subSection === 'multiple_choice').length,
      true_false: outlineQuestions.filter((q) => q.subSection === 'true_false').length,
      short_answer: outlineQuestions.filter((q) => q.subSection === 'short_answer').length,
      essay: outlineQuestions.filter((q) => q.subSection === 'essay').length,
    };
  }, [outlineQuestions]);

  const filteredQuestions = useMemo(() => {
    return outlineQuestions.filter((q) => {
      if (q.subSection !== subTab) return false;
      if (subjectFilter !== 'ALL' && q.subject !== subjectFilter) return false;
      if (lessonFilter !== 'ALL' && q.lessonId !== lessonFilter) return false;
      if (subTab === 'true_false' && passageFilter !== 'ALL' && q.passageId !== passageFilter) {
        return false;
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
    outlineQuestions,
    subTab,
    subjectFilter,
    lessonFilter,
    passageFilter,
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

  const currentTabMeta = OUTLINE_TABS.find((t) => t.id === subTab) || OUTLINE_TABS[0];

  const startPractice = (shuffle = false, onlyWrong = false) => {
    let pool = [...filteredQuestions];
    if (onlyWrong) {
      pool = outlineQuestions.filter((q) => {
        if (q.subSection !== subTab) return false;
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
      title: `Đề cương — ${currentTabMeta.label.replace(/^\d+\.\s*/, '')}${shuffle ? ' (Ngẫu nhiên)' : ''}`,
      items: picked,
      mode: timerMode,
      totalSeconds: totalMinutes * 60,
      perQuestionSeconds: perQSeconds,
    });
  };

  const wrongInCurrentSubTab = outlineQuestions.filter((q) => {
    if (q.subSection !== subTab || q.questionType === 'essay') return false;
    const wr = appState.wrongBank?.[q.id];
    return wr && !wr.resolved;
  }).length;

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedList = filteredQuestions.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      {/* Partition Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge variant="indigo">PHÂN VÙNG 2 — ĐỀ CƯƠNG</Badge>
            <h1 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
              Ôn tập trọng tâm theo Đề cương & Chuyên đề bổ trợ
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Tổ chức đúng 4 mục: Trắc nghiệm, Đúng/Sai (6 ngữ liệu), Trả lời ngắn (30 bộ × 4 ý Công nghiệp) và Tự luận đề cương.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-right text-xs">
            <div className="text-slate-500">Nguồn dữ liệu mục đang chọn</div>
            <div className="mt-0.5 font-bold text-slate-900">{currentTabMeta.source}</div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
          <span className="text-xs font-semibold text-slate-500">
            Tải trực tiếp tài liệu gốc:
          </span>
          <SourceMaterialButtons />
        </div>

        {/* 4 Required Tabs */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {OUTLINE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setSubTab(tab.id);
                  setStatusFilter('ALL');
                  setPassageFilter('ALL');
                  setPage(1);
                }}
                className={`ed-card-interactive flex flex-col justify-between rounded-2xl border p-4 text-left ${
                  active
                    ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div
                      className={`ed-card-icon rounded-xl p-2 ${
                        active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <Badge variant={active ? 'indigo' : 'slate'}>
                      {countsBySubTab[tab.id]} {tab.id === 'true_false' || tab.id === 'short_answer' ? 'bộ' : 'câu'}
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

      {/* Filters & Practice Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-3.5 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Filter className="h-4 w-4 text-indigo-600" />
          Bộ lọc {currentTabMeta.label.replace(/^\d+\.\s*/, '')}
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
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500"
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
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="ALL">Tất cả bài học</option>
              {LESSONS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.code} — {l.shortTitle}
                </option>
              ))}
            </select>
          </div>

          {subTab === 'true_false' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Chọn ngữ liệu (6 ngữ liệu)</label>
              <select
                value={passageFilter}
                onChange={(e) => {
                  setPassageFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                <option value="ALL">Tất cả 6 ngữ liệu (60 bộ)</option>
                <option value="NL01">Ngữ liệu 01 — Đường cách mệnh 1927 (LS6)</option>
                <option value="NL02">Ngữ liệu 02 — Mít tinh 17/8 & Khởi nghĩa Hà Nội (LS8)</option>
                <option value="NL03">Ngữ liệu 03 — Diễn biến Tổng khởi nghĩa tháng Tám (LS8)</option>
                <option value="NL04">Ngữ liệu 04 — Mật độ dân số & thành thị – nông thôn (DL12)</option>
                <option value="NL05">Ngữ liệu 05 — Quy mô dân số & thành phần dân tộc (DL12)</option>
                <option value="NL06">Ngữ liệu 06 — Cải thiện đời sống vùng TDMN Bắc Bộ (DL12)</option>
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
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="ALL">Tất cả</option>
              <option value="UNANSWERED">{subTab === 'essay' ? 'Chưa đánh dấu học' : 'Chưa làm'}</option>
              <option value="DONE">{subTab === 'essay' ? 'Đã đánh dấu học' : 'Đã làm'}</option>
              {subTab !== 'essay' && <option value="WRONG">Câu đang sai cần ôn lại</option>}
            </select>
          </div>
        </div>

        {/* Objective Practice Runner Launcher (hidden for Essay!) */}
        {subTab !== 'essay' && (
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Số lượng mỗi lượt</label>
                <select
                  value={limitCount}
                  onChange={(e) => setLimitCount(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none"
                >
                  <option value={10}>10 câu / bộ</option>
                  <option value={20}>20 câu / bộ</option>
                  <option value={30}>30 câu / bộ</option>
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
              {wrongInCurrentSubTab > 0 && (
                <button
                  onClick={() => startPractice(false, true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Luyện lại câu sai ({wrongInCurrentSubTab})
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
              >
                <Shuffle className="h-4 w-4" />
                Luyện ngẫu nhiên
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Content List */}
      <PageTransition pageKey={`outline-${subTab}-${safePage}-${lessonFilter}-${statusFilter}`}>
      {filteredQuestions.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="Chưa có câu hỏi phù hợp với bộ lọc hiện tại"
          description={
            lessonFilter !== 'ALL'
              ? `Tài liệu "${currentTabMeta.source}" không có câu hỏi thuộc bài ${lessonFilter} ở mục này. Hãy chọn "Tất cả bài học" hoặc chuyển sang bài khác.`
              : 'Hãy điều chỉnh lại trạng thái hoặc phân môn để hiển thị danh sách câu hỏi.'
          }
          action={
            <button
              onClick={() => {
                setLessonFilter('ALL');
                setSubjectFilter('ALL');
                setStatusFilter('ALL');
                setPassageFilter('ALL');
              }}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Đặt lại bộ lọc
            </button>
          }
        />
      ) : subTab === 'essay' ? (
        /* 4. TỰ LUẬN ĐỀ CƯƠNG (Read-only cards, no online essay input!) */
        <div className="space-y-4">
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs leading-relaxed text-sky-950">
            <strong>Hướng dẫn ôn Tự luận Đề cương:</strong> Đọc đề bài, tự suy nghĩ và lập dàn ý ra giấy trước khi bấm{' '}
            <em>Hiện đáp án & luận điểm chính</em>. Bạn cũng có thể bật <em>Chế độ suy nghĩ 5 phút</em> để tự rèn tốc độ phản xạ.
          </div>
          {filteredQuestions.map((q, idx) => (
            <EssayStudyCard key={q.id} q={q} indexLabel={`Câu ${idx + 1}`} />
          ))}
        </div>
      ) : (
        /* Objective Questions Preview & Individual Launch List */
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Hiển thị {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredQuestions.length)} trên tổng số{' '}
              <strong>{filteredQuestions.length}</strong> mục (nhấn vào một mục để luyện riêng mục đó):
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
                    title: `Đề cương — ${q.id}`,
                    items: [q],
                    mode: 'normal',
                    totalSeconds: 0,
                    perQuestionSeconds: 0,
                  })
                }
                className="ed-card-interactive cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 hover:border-indigo-300"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="blue">{q.lessonId}</Badge>
                    <Badge variant="slate">{QUESTION_TYPE_LABELS[q.questionType]}</Badge>
                    {q.topic && <span className="text-xs font-medium text-slate-500">{q.topic}</span>}
                    {q.unit && <Badge variant="amber">Đơn vị: {q.unit}</Badge>}
                    {st?.attempts > 0 && (
                      <Badge variant={st.lastCorrect ? 'emerald' : 'rose'}>
                        {st.lastCorrect ? 'Lần gần nhất: Đúng' : 'Lần gần nhất: Sai'} ({st.correct}/{st.attempts})
                      </Badge>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {q.sourceFile} • {q.id}
                  </span>
                </div>

                <p className="line-clamp-2 text-sm font-semibold text-slate-800">{q.question}</p>

                {q.questionType === 'short_answer' && st?.history?.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <History className="h-3.5 w-3.5" />
                    <span>Lịch sử trả lời gần nhất:</span>
                    {st.history.slice(0, 3).map((h, hi) => {
                      const fmtAns =
                        typeof h.answer === 'object' && h.answer !== null
                          ? `b1: ${h.answer.b1 || '—'} | b2: ${h.answer.b2 || '—'}`
                          : String(h.answer || '');
                      return (
                        <span
                          key={hi}
                          className={`rounded-md px-2 py-0.5 font-medium ${
                            h.isCorrect ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          "{fmtAns}" ({h.isCorrect ? 'Đúng' : 'Sai'})
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      </PageTransition>
    </div>
  );
}
