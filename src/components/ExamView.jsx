import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Grid,
  Play,
  Printer,
  Shuffle,
  Sliders,
  XCircle,
  Loader2,
  FileText,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  DIFFICULTY_LABELS,
  EXTENSION_ESSAY_LEVELS,
  EXTENSION_MC_LEVELS,
  LESSONS,
  LESSON_MAP,
  QUESTION_TYPE_LABELS,
  SECTION_LABELS,
  formatDurationText,
  formatDateCompact,
} from '../utils/helpers';
import { exportExamPaperDocx, exportAnswerKeyDocx } from '../utils/docxExporter';
import { Badge, DataTable, EmptyState } from './Common';
import { QuestionRunner } from './QuestionRunner';

const EXAM_PARTS = [
  { type: 'multiple_choice', roman: 'Phần I', label: 'Trắc nghiệm', defaultCount: 12 },
  { type: 'true_false', roman: 'Phần II', label: 'Đúng / Sai', defaultCount: 4 },
  { type: 'short_answer', roman: 'Phần III', label: 'Trả lời ngắn', defaultCount: 2 },
  { type: 'essay', roman: 'Phần IV', label: 'Tự luận', defaultCount: 2 },
];

/**
 * Clean A4 Print Sheet Component (visible during Print Preview & @media print)
 */
function ExamA4PrintSheet({ exam, items }) {
  const part1 = items.filter((q) => q.questionType === 'multiple_choice');
  const part2 = items.filter((q) => q.questionType === 'true_false');
  const part3 = items.filter((q) => q.questionType === 'short_answer');
  const part4 = items.filter((q) => q.questionType === 'essay');
  const examCode = String(exam.examNumber || 1).padStart(2, '0');
  const activeCount = [part1, part2, part3, part4].filter((arr) => arr.length > 0).length || 1;
  const ROMAN = ['I', 'II', 'III', 'IV'];
  const romanOf = {
    multiple_choice: part1.length > 0 ? ROMAN.shift() : null,
    true_false: part2.length > 0 ? ROMAN.shift() : null,
    short_answer: part3.length > 0 ? ROMAN.shift() : null,
    essay: part4.length > 0 ? ROMAN.shift() : null,
  };

  return (
    <div className="print-exam-sheet rounded-2xl border border-slate-300 bg-white p-4 text-black shadow-xs sm:p-8">
      {/* Formal A4 Exam Header */}
      <div className="grid grid-cols-1 gap-2.5 border-b-2 border-slate-800 pb-4 text-center sm:grid-cols-12 sm:gap-4 print:grid-cols-12">
        <div className="sm:col-span-5 print:col-span-5">
          <div className="text-xs font-bold uppercase">TRƯỜNG THCS ............................</div>
          <div className="mt-1 text-sm font-bold">ĐỀ THI THỬ SỐ {examCode}</div>
          <div className="mt-0.5 text-xs italic">(Đề thi gồm 0{activeCount} phần)</div>
        </div>
        <div className="sm:col-span-7 print:col-span-7">
          <div className="text-sm font-bold uppercase">
            {exam.title || 'ĐỀ KIỂM TRA LỊCH SỬ VÀ ĐỊA LÍ 9'}
          </div>
          <div className="mt-1 text-xs font-bold">
            MÔN: LỊCH SỬ VÀ ĐỊA LÍ 9 (BỘ KẾT NỐI TRI THỨC)
          </div>
          <div className="mt-0.5 text-xs italic">
            Thời gian làm bài: {exam.durationMinutes} phút (không kể thời gian phát đề)
          </div>
        </div>
      </div>

      {/* Student Identification */}
      <div className="mt-3 flex flex-wrap justify-between gap-4 border-b border-slate-300 pb-3 text-sm font-semibold">
        <span>Họ và tên thí sinh: ..............................................................................</span>
        <span>Lớp: ............................</span>
      </div>

      {/* PHẦN TRẮC NGHIỆM */}
      {part1.length > 0 && (
        <div className="mt-5 space-y-3">
          <div className="print-section-header text-sm font-bold uppercase">
            PHẦN {romanOf.multiple_choice}. TRẮC NGHIỆM NHIỀU LỰA CHỌN ({part1.length} câu) — Chọn một phương án đúng nhất A, B, C hoặc D.
          </div>
          {part1.map((q, idx) => (
            <div key={q.id} className="print-avoid-break space-y-1.5 text-sm">
              <div>
                <strong>Câu {idx + 1}.</strong> {q.question}
              </div>
              {q.images?.map((im, ii) => (
                <div key={ii} className="my-2 flex justify-center">
                  <img src={`./${im}`} alt="" className="max-h-48 object-contain" />
                </div>
              ))}
              {q.tables?.map((tbl, ti) => <DataTable key={ti} rows={tbl} />)}
              <div className="grid grid-cols-1 gap-1 pl-4 sm:grid-cols-2">
                {['A', 'B', 'C', 'D'].map(
                  (k) =>
                    q.options?.[k] && (
                      <div key={k}>
                        <strong>{k}.</strong> {q.options[k]}
                      </div>
                    )
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PHẦN ĐÚNG / SAI */}
      {part2.length > 0 && (
        <div className="mt-6 space-y-4">
          <div className="print-section-header text-sm font-bold uppercase">
            PHẦN {romanOf.true_false}. TRẮC NGHIỆM ĐÚNG / SAI ({part2.length} câu) — Trong mỗi ý a), b), c), d), chọn Đúng hoặc Sai.
          </div>
          {part2.map((q, idx) => (
            <div key={q.id} className="print-avoid-break space-y-2 text-sm">
              <div>
                <strong>Câu {idx + 1}.</strong> Đọc tư liệu / dữ liệu sau và đánh dấu (X) vào ô Đúng hoặc Sai:
              </div>
              {q.stimulus && (
                <div className="whitespace-pre-line rounded border border-slate-300 bg-slate-50/50 p-3 text-sm italic leading-relaxed">
                  {q.stimulus}
                  {q.stimulusSource && (
                    <div className="mt-1 text-right text-xs not-italic">
                      (Nguồn: {q.stimulusSource})
                    </div>
                  )}
                </div>
              )}
              {q.images?.map((im, ii) => (
                <div key={ii} className="my-2 flex justify-center">
                  <img src={`./${im}`} alt="" className="max-h-48 object-contain" />
                </div>
              ))}
              {q.tables?.map((tbl, ti) => <DataTable key={ti} rows={tbl} />)}
              <table className="w-full border-collapse border border-slate-400 text-sm">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-400 px-2.5 py-1.5 text-left">Nhận định</th>
                    <th className="w-16 border border-slate-400 px-2 py-1.5 text-center">Đúng</th>
                    <th className="w-16 border border-slate-400 px-2 py-1.5 text-center">Sai</th>
                  </tr>
                </thead>
                <tbody>
                  {q.statements.map((st) => (
                    <tr key={st.key}>
                      <td className="border border-slate-400 px-2.5 py-1.5">
                        <strong>{st.key})</strong> {st.text}
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5 text-center">☐</td>
                      <td className="border border-slate-400 px-2 py-1.5 text-center">☐</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {/* PHẦN TRẢ LỜI NGẮN */}
      {part3.length > 0 && (
        <div className="mt-6 space-y-4">
          <div className="print-section-header text-sm font-bold uppercase">
            PHẦN {romanOf.short_answer}. TRẮC NGHIỆM TRẢ LỜI NGẮN ({part3.length} bộ) — Điền cụm từ ngắn gọn (a1, a2) và tính toán kết quả đúng đơn vị, quy tắc làm tròn (b1, b2).
          </div>
          {part3.map((q, idx) => (
            <div key={q.id} className="print-avoid-break space-y-2 text-sm">
              <div>
                <strong>Câu {idx + 1}.</strong>{' '}
                {q.title ? `Cho bảng số liệu: ${q.title}` : q.question}
              </div>
              {q.tables?.map((tbl, ti) => (
                <DataTable
                  key={ti}
                  rows={tbl}
                  caption={q.stimulusSource ? `Nguồn: ${q.stimulusSource}` : undefined}
                />
              ))}
              {q.subItems ? (
                <div className="space-y-1.5 pl-1">
                  {q.partAHeader && <div className="font-semibold">{q.partAHeader}</div>}
                  <div>
                    - <strong>Ý a1:</strong> {q.subItems.a1.prompt} → Trả lời ngắn: ......................................................
                  </div>
                  <div>
                    - <strong>Ý a2:</strong> {q.subItems.a2.prompt} → Trả lời ngắn: ......................................................
                  </div>
                  {q.partBHeader && <div className="pt-1 font-semibold">{q.partBHeader}</div>}
                  <div>
                    - <strong>Ý b1:</strong> {q.subItems.b1.prompt} → Đáp số: ..........................{' '}
                    {q.subItems.b1.unit ? `(${q.subItems.b1.unit})` : ''}
                  </div>
                  <div>
                    - <strong>Ý b2:</strong> {q.subItems.b2.prompt} → Đáp số: ..........................{' '}
                    {q.subItems.b2.unit ? `(${q.subItems.b2.unit})` : ''}
                  </div>
                </div>
              ) : (
                <div className="pt-1 font-semibold">
                  Đáp số: ........................................................{' '}
                  {q.unit ? `(Đơn vị: ${q.unit})` : ''}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* PHẦN TỰ LUẬN */}
      {part4.length > 0 && (
        <div className="mt-6 space-y-5">
          <div className="print-section-header text-sm font-bold uppercase">
            PHẦN {romanOf.essay}. TỰ LUẬN ({part4.length} câu) — Trình bày bài làm vào khoảng trống bên dưới mỗi câu.
          </div>
          {part4.map((q, idx) => (
            <div key={q.id} className="print-avoid-break space-y-2 text-sm">
              <div className="whitespace-pre-line">
                <strong>
                  Câu {idx + 1}
                  {q.maxScore ? ` (${q.maxScore} điểm)` : ''}.
                </strong>{' '}
                {q.question}
              </div>
              {q.stimulus && (
                <div className="whitespace-pre-line rounded border border-slate-300 p-2.5 text-xs italic">
                  {q.stimulus}
                </div>
              )}
              {q.images?.map((im, ii) => (
                <div key={ii} className="my-2 flex justify-center">
                  <img src={`./${im}`} alt="" className="max-h-48 object-contain" />
                </div>
              ))}
              {q.tables?.map((tbl, ti) => <DataTable key={ti} rows={tbl} />)}
              <div className="pt-1 text-xs font-bold italic">Bài làm:</div>
              <div className="space-y-3 pt-1 text-slate-400">
                {Array.from({ length: 8 }).map((_, li) => (
                  <div key={li} className="border-b border-dotted border-slate-400 h-5" />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-8 text-center text-xs font-bold uppercase">
        —————— HẾT ——————
      </div>
    </div>
  );
}

export function ExamView() {
  const {
    questions,
    questionMap,
    appState,
    saveGeneratedExam,
    saveExamResult,
    showToast,
  } = useApp();

  // Source Mode: 'outline_only' (Chế độ A: Chỉ Đề cương) | 'combined' (Chế độ B: Kết hợp Đề cương + Mở rộng)
  const [sourceMode, setSourceMode] = useState('combined');
  // Config Method: 'quick' (Cấu hình nhanh & Tỉ lệ) | 'matrix' (Ma trận đề thi Bài × 4 Phần)
  const [configMethod, setConfigMethod] = useState('quick');

  const [examTitle, setExamTitle] = useState('Đề thi thử Lịch sử và Địa lí 9');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [selectedLessons, setSelectedLessons] = useState(LESSONS.map((l) => l.id));

  // Extension-only filters (strictly applied ONLY when sourceMode === 'combined' and q.section === 'extension')
  const [enabledParts, setEnabledParts] = useState({
    multiple_choice: true,
    true_false: true,
    short_answer: true,
    essay: true,
  });
  const [extMcLevels, setExtMcLevels] = useState(['nhan_biet', 'thong_hieu', 'van_dung', 'van_dung_cao']);
  const [extTfLevels, setExtTfLevels] = useState(['nhan_biet', 'thong_hieu', 'van_dung', 'van_dung_cao']);
  const [extEssayLevels, setExtEssayLevels] = useState(['nhan_biet', 'thong_hieu', 'van_dung', 'ap_dung_thuc_tien']);

  // Subject balance option for quick mode ('AUTO' | '50_50' | 'HISTORY_ONLY' | 'GEO_ONLY' | 'CUSTOM')
  const [subjectRatioMode, setSubjectRatioMode] = useState('AUTO');
  const [historyPct, setHistoryPct] = useState(50);

  // Outline vs Extension percentage in Mode B (Combined) for Parts I, II, IV
  const [outlineRatioPct, setOutlineRatioPct] = useState(40);
  const [autoFallbackSource, setAutoFallbackSource] = useState(true);

  // Part counts (MUST ALL BE >= 1!)
  const [partCounts, setPartCounts] = useState({
    multiple_choice: 12,
    true_false: 4,
    short_answer: 2,
    essay: 2,
  });

  // Matrix counts: { [lessonId]: { multiple_choice, true_false, short_answer, essay } }
  const [matrix, setMatrix] = useState(() => {
    const init = {};
    for (const l of LESSONS) {
      init[l.id] = {
        multiple_choice: l.id === 'DL8' ? 0 : 2,
        true_false: ['LS6', 'LS8', 'DL10', 'DL12'].includes(l.id) ? 1 : 0,
        short_answer: l.id === 'DL8' ? 2 : 0,
        essay: ['LS7', 'DL10'].includes(l.id) ? 1 : 0,
      };
    }
    return init;
  });

  const [errorMsg, setErrorMsg] = useState('');
  const [generatedBlueprint, setGeneratedBlueprint] = useState(null); // { exam, items }
  const [takingOnline, setTakingOnline] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [viewingHistoryRecord, setViewingHistoryRecord] = useState(null);

  // Recently used IDs from last 4 generated/completed exams to minimize repetition
  const recentUsedIds = useMemo(() => {
    const set = new Set();
    for (const bp of (appState.savedExams || []).slice(0, 4)) {
      for (const id of bp.questionIds || []) set.add(id);
    }
    return set;
  }, [appState.savedExams]);

  // Filtered candidate pool: Extension cognitive-level filters apply STRICTLY ONLY to q.section === 'extension'
  const eligiblePool = useMemo(() => {
    return questions.filter((q) => {
      if (sourceMode === 'outline_only' && q.section !== 'outline') return false;
      // Rule VIII.2: Short answer ALWAYS comes strictly from Outline's short answer topic
      if (q.questionType === 'short_answer' && q.section !== 'outline') return false;

      if (sourceMode === 'combined' && q.section === 'extension') {
        if (q.questionType === 'multiple_choice' && extMcLevels.length > 0 && !extMcLevels.includes(q.difficulty)) {
          return false;
        }
        if (q.questionType === 'true_false' && extTfLevels.length > 0) {
          const hasMatchedStmt = q.statements?.some((st) => extTfLevels.includes(st.difficulty));
          if (!hasMatchedStmt) return false;
        }
        if (q.questionType === 'essay' && extEssayLevels.length > 0 && !extEssayLevels.includes(q.difficulty)) {
          return false;
        }
      }
      return true;
    });
  }, [questions, sourceMode, extMcLevels, extTfLevels, extEssayLevels]);

  const toggleMulti = (setter, id) => {
    setter((prev) => (prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]));
  };

  const activePartsList = useMemo(() => {
    if (sourceMode === 'outline_only') return EXAM_PARTS;
    return EXAM_PARTS.filter((p) => enabledParts[p.type]);
  }, [sourceMode, enabledParts]);

  const matrixAvail = useMemo(() => {
    const res = {};
    for (const l of LESSONS) {
      res[l.id] = {};
      for (const p of EXAM_PARTS) {
        res[l.id][p.type] = eligiblePool.filter(
          (q) => q.lessonId === l.id && q.questionType === p.type
        ).length;
      }
    }
    return res;
  }, [eligiblePool]);

  // Live availability of Extension Essays & MC per level across selected lessons (MUST remain above early returns!)
  const extEssayStats = useMemo(() => {
    const scope = questions.filter(
      (q) => q.section === 'extension' && q.questionType === 'essay' && selectedLessons.includes(q.lessonId)
    );
    return Object.fromEntries(
      EXTENSION_ESSAY_LEVELS.map((lv) => [lv.id, scope.filter((q) => q.difficulty === lv.id).length])
    );
  }, [questions, selectedLessons]);

  const extMcStats = useMemo(() => {
    const scope = questions.filter(
      (q) => q.section === 'extension' && q.questionType === 'multiple_choice' && selectedLessons.includes(q.lessonId)
    );
    return Object.fromEntries(
      EXTENSION_MC_LEVELS.map((lv) => [lv.id, scope.filter((q) => q.difficulty === lv.id).length])
    );
  }, [questions, selectedLessons]);

  const pickFreshRandom = (pool, count, avoidSamePassage = false) => {
    const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
    const ordered = [
      ...shuffle(pool.filter((q) => !recentUsedIds.has(q.id))),
      ...shuffle(pool.filter((q) => recentUsedIds.has(q.id))),
    ];
    if (!avoidSamePassage) return ordered.slice(0, count);

    // Prefer distinct passageId first so an exam doesn't repeat the same stimulus twice
    const picked = [];
    const usedPassages = new Set();
    const deferred = [];
    for (const q of ordered) {
      if (picked.length >= count) break;
      const pid = q.passageId || q.id;
      if (!usedPassages.has(pid)) {
        usedPassages.add(pid);
        picked.push(q);
      } else {
        deferred.push(q);
      }
    }
    for (const q of deferred) {
      if (picked.length >= count) break;
      picked.push(q);
    }
    return picked;
  };

  const pickForTypeWithRatios = (poolForType, reqCount, qType) => {
    const avoidSamePsg = qType === 'true_false';

    // Apply History / Geography ratio if configured and feasible (Note: Short answer is Geography DL8 only)
    const selectFromSubPool = (subPool, count) => {
      if (count <= 0) return [];
      if (sourceMode === 'outline_only' || qType === 'short_answer') {
        return pickFreshRandom(subPool, count, avoidSamePsg);
      }
      // Mode B: Split by Outline vs Extension ratio
      const outlineSub = subPool.filter((q) => q.section === 'outline');
      const extSub = subPool.filter((q) => q.section === 'extension');

      let wantOutline = Math.round((count * outlineRatioPct) / 100);
      let wantExt = count - wantOutline;

      if (autoFallbackSource) {
        if (outlineSub.length < wantOutline) {
          wantExt += wantOutline - outlineSub.length;
          wantOutline = outlineSub.length;
        }
        if (extSub.length < wantExt) {
          wantOutline = Math.min(outlineSub.length, wantOutline + (wantExt - extSub.length));
          wantExt = extSub.length;
        }
      } else {
        if (outlineSub.length < wantOutline || extSub.length < wantExt) {
          return null; // signal shortage
        }
      }

      const pOut = pickFreshRandom(outlineSub, wantOutline, avoidSamePsg);
      const pExt = pickFreshRandom(extSub, wantExt, avoidSamePsg);
      return [...pOut, ...pExt];
    };

    if (qType !== 'short_answer' && (subjectRatioMode === '50_50' || subjectRatioMode === 'CUSTOM')) {
      const targetHistPct = subjectRatioMode === '50_50' ? 50 : historyPct;
      const histPool = poolForType.filter((q) => q.subject === 'history');
      const geoPool = poolForType.filter((q) => q.subject === 'geography');
      let wantHist = Math.round((reqCount * targetHistPct) / 100);
      let wantGeo = reqCount - wantHist;

      if (histPool.length < wantHist) {
        wantGeo += wantHist - histPool.length;
        wantHist = histPool.length;
      }
      if (geoPool.length < wantGeo) {
        wantHist = Math.min(histPool.length, wantHist + (wantGeo - geoPool.length));
        wantGeo = geoPool.length;
      }

      const hPicked = selectFromSubPool(histPool, wantHist);
      const gPicked = selectFromSubPool(geoPool, wantGeo);
      if (!hPicked || !gPicked) return null;
      return [...hPicked, ...gPicked];
    }

    return selectFromSubPool(poolForType, reqCount);
  };

  const handleGenerateExam = () => {
    setErrorMsg('');

    let chosenByPart = {
      multiple_choice: [],
      true_false: [],
      short_answer: [],
      essay: [],
    };

    if (configMethod === 'quick') {
      if (activePartsList.length === 0) {
        setErrorMsg('Vui lòng chọn ít nhất 1 loại câu hỏi để tạo đề.');
        return;
      }
      for (const p of activePartsList) {
        const req = Number(partCounts[p.type] || 0);
        if (req < 1) {
          setErrorMsg(
            `Mục đang bật "${p.roman} — ${p.label}" phải có ít nhất 1 câu.`
          );
          return;
        }
      }

      let activeLessonIds = [...selectedLessons];
      if (subjectRatioMode === 'HISTORY_ONLY') {
        activeLessonIds = activeLessonIds.filter((id) => LESSON_MAP[id]?.subject === 'history');
      } else if (subjectRatioMode === 'GEO_ONLY') {
        activeLessonIds = activeLessonIds.filter((id) => LESSON_MAP[id]?.subject === 'geography');
      }

      if (activeLessonIds.length === 0) {
        setErrorMsg('Vui lòng chọn ít nhất 1 bài học trong phạm vi tạo đề.');
        return;
      }

      const scopedPool = eligiblePool.filter((q) => activeLessonIds.includes(q.lessonId));

      for (const p of activePartsList) {
        const req = Number(partCounts[p.type]);
        const tPool = scopedPool.filter((q) => q.questionType === p.type);
        if (tPool.length < req) {
          const extraHint =
            p.type === 'short_answer' && !activeLessonIds.includes('DL8')
              ? ' (Lưu ý: Chuyên đề Trả lời ngắn thuộc bài DL8 – Công nghiệp; hãy bật bài DL8 hoặc bỏ chọn Trả lời ngắn nếu chỉ tạo đề từ Mở rộng).'
              : '';
          setErrorMsg(
            `Không đủ câu hỏi cho ${p.roman} (${p.label}): Yêu cầu ${req} câu nhưng kho hiện tại theo bộ lọc chỉ có ${tPool.length} câu (thiếu ${req - tPool.length} câu).${extraHint} Hệ thống không tự tạo câu hỏi giả.`
          );
          return;
        }

        const picked = pickForTypeWithRatios(tPool, req, p.type);
        if (!picked || picked.length < req) {
          setErrorMsg(
            `${p.roman} (${p.label}) không đủ số lượng theo tỉ lệ Đề cương / Mở rộng cố định đã chọn. Hãy bật "Tự động bù nguồn" hoặc điều chỉnh tỉ lệ.`
          );
          return;
        }
        chosenByPart[p.type] = picked;
      }
    } else {
      // MATRIX MODE
      if (activePartsList.length === 0) {
        setErrorMsg('Vui lòng bật ít nhất 1 loại câu hỏi để tạo đề theo ma trận.');
        return;
      }
      for (const p of activePartsList) {
        const sumPart = LESSONS.reduce((s, l) => s + Number(matrix[l.id]?.[p.type] || 0), 0);
        if (sumPart < 1) {
          setErrorMsg(
            `"${p.roman} — ${p.label}" đang được bật nhưng có tổng 0 câu trong ma trận (hãy nhập ít nhất 1 câu hoặc tắt loại câu hỏi này).`
          );
          return;
        }
      }

      for (const l of LESSONS) {
        for (const p of activePartsList) {
          const req = Number(matrix[l.id]?.[p.type] || 0);
          if (req <= 0) continue;
          const avail = matrixAvail[l.id][p.type];
          if (avail < req) {
            setErrorMsg(
              `Ô ma trận [${l.code} × ${p.label}] yêu cầu ${req} câu nhưng chỉ có ${avail} câu khả dụng (thiếu ${req - avail} câu).`
            );
            return;
          }
          const cellPool = eligiblePool.filter(
            (q) => q.lessonId === l.id && q.questionType === p.type
          );
          const picked = pickForTypeWithRatios(cellPool, req, p.type);
          if (!picked || picked.length < req) {
            setErrorMsg(
              `Ô [${l.code} × ${p.label}] không đủ tỉ lệ Đề cương/Mở rộng nghiêm ngặt. Hãy bật tự động bù nguồn.`
            );
            return;
          }
          chosenByPart[p.type].push(...picked);
        }
      }
    }

    const orderedItems = [
      ...chosenByPart.multiple_choice,
      ...chosenByPart.true_false,
      ...chosenByPart.short_answer,
      ...chosenByPart.essay,
    ];

    const nextExamNum = (appState.savedExams?.length || 0) + 1;
    const blueprint = {
      id: `EXAM_${Date.now()}`,
      examNumber: nextExamNum,
      title: examTitle.trim() || `Đề thi thử Lịch sử và Địa lí 9 — Đề số ${String(nextExamNum).padStart(2, '0')}`,
      mode: sourceMode,
      durationMinutes,
      createdAt: new Date().toISOString(),
      questionIds: orderedItems.map((q) => q.id),
      partCounts: {
        multiple_choice: chosenByPart.multiple_choice.length,
        true_false: chosenByPart.true_false.length,
        short_answer: chosenByPart.short_answer.length,
        essay: chosenByPart.essay.length,
      },
    };

    const activeCount = [
      chosenByPart.multiple_choice,
      chosenByPart.true_false,
      chosenByPart.short_answer,
      chosenByPart.essay,
    ].filter((a) => a.length > 0).length;

    saveGeneratedExam(blueprint);
    setGeneratedBlueprint({ exam: blueprint, items: orderedItems });
    setTakingOnline(false);
    showToast(`Đã tạo thành công Đề số ${String(nextExamNum).padStart(2, '0')} (${activeCount}/4 phần)!`);
  };

  const reopenSavedBlueprint = (bp) => {
    const items = (bp.questionIds || []).map((id) => questionMap[id]).filter(Boolean);
    if (items.length === 0) {
      showToast('Không tìm thấy danh sách câu hỏi của đề cũ này.', 'error');
      return;
    }
    setGeneratedBlueprint({ exam: bp, items });
    setTakingOnline(false);
  };

  const handleExportPaper = async (exam, items) => {
    try {
      setExportingDocx(true);
      const fname = await exportExamPaperDocx(exam, items);
      showToast(`Đã xuất file Word đề thi: ${fname}`);
    } catch (err) {
      showToast(`Lỗi xuất DOCX: ${err.message}`, 'error');
    } finally {
      setExportingDocx(false);
    }
  };

  const handleExportAnswer = async (exam, items) => {
    try {
      setExportingDocx(true);
      const fname = await exportAnswerKeyDocx(exam, items);
      showToast(`Đã xuất file Word đáp án & HDC: ${fname}`);
    } catch (err) {
      showToast(`Lỗi xuất đáp án DOCX: ${err.message}`, 'error');
    } finally {
      setExportingDocx(false);
    }
  };

  // ===========================================================================
  // VIEW A: ONLINE EXAM ROOM
  // ===========================================================================
  if (generatedBlueprint && takingOnline) {
    const { exam, items } = generatedBlueprint;
    return (
      <>
        <div className="no-print">
          <QuestionRunner
            title={`${exam.title} (Đề số ${String(exam.examNumber || 1).padStart(2, '0')})`}
            items={items}
            mode="exam"
            totalSeconds={(exam.durationMinutes || 45) * 60}
            onPrintExam={() => window.print()}
            onExportExamDocx={() => handleExportPaper(exam, items)}
            onExportAnswerDocx={() => handleExportAnswer(exam, items)}
            onCompleteExam={(resultPayload) => {
              saveExamResult({
                id: `ATT_${Date.now()}`,
                examId: exam.id,
                examNumber: exam.examNumber,
                title: exam.title,
                mode: exam.mode,
                questionIds: exam.questionIds,
                ...resultPayload,
              });
            }}
            onExit={() => setTakingOnline(false)}
          />
        </div>
        {/* Hidden on screen, visible when window.print() is triggered */}
        <div className="print-only hidden">
          <ExamA4PrintSheet exam={exam} items={items} />
        </div>
      </>
    );
  }

  // ===========================================================================
  // VIEW B: GENERATED EXAM BLUEPRINT + A4 PREVIEW + PRINT + DOCX EXPORT
  // ===========================================================================
  if (generatedBlueprint && !takingOnline) {
    const { exam, items } = generatedBlueprint;
    const examCode = String(exam.examNumber || 1).padStart(2, '0');
    const outlineCnt = items.filter((q) => q.section === 'outline').length;
    const extCnt = items.filter((q) => q.section === 'extension').length;

    return (
      <div className="space-y-5">
        {/* Control Bar (Hidden when printing) */}
        <div className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <button
                onClick={() => setGeneratedBlueprint(null)}
                className="mb-1.5 inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Quay lại cấu hình tạo đề
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">
                  {exam.title} (Đề số {examCode})
                </h1>
                <Badge variant={exam.mode === 'outline_only' ? 'indigo' : 'emerald'}>
                  {exam.mode === 'outline_only' ? 'Chế độ A: Chỉ Đề cương' : 'Chế độ B: Đề kết hợp'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Tổng {items.length} câu (
                {
                  [
                    items.filter((q) => q.questionType === 'multiple_choice').length,
                    items.filter((q) => q.questionType === 'true_false').length,
                    items.filter((q) => q.questionType === 'short_answer').length,
                    items.filter((q) => q.questionType === 'essay').length,
                  ].filter((n) => n > 0).length
                }
                /4 phần — Trắc nghiệm:{' '}
                {exam.partCounts?.multiple_choice ?? items.filter((q) => q.questionType === 'multiple_choice').length} • Đúng/Sai:{' '}
                {exam.partCounts?.true_false ?? items.filter((q) => q.questionType === 'true_false').length} • Trả lời ngắn:{' '}
                {exam.partCounts?.short_answer ?? items.filter((q) => q.questionType === 'short_answer').length} • Tự luận:{' '}
                {exam.partCounts?.essay ?? items.filter((q) => q.questionType === 'essay').length}) • Nguồn: {outlineCnt} Đề cương / {extCnt} Mở rộng • File xuất:{' '}
                <code>
                  DeThi_LichSu_DiaLi_9_{formatDateCompact(exam.createdAt)}_De{examCode}.docx
                </code>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => setTakingOnline(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Play className="h-4 w-4 text-sky-400" />
                Vào phòng thi trực tuyến ({exam.durationMinutes} phút)
              </button>

              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4 text-sky-600" />
                In đề A4
              </button>

              <button
                disabled={exportingDocx}
                onClick={() => handleExportPaper(exam, items)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {exportingDocx ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Xuất Đề (.docx)
              </button>

              <button
                disabled={exportingDocx}
                onClick={() => handleExportAnswer(exam, items)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
              >
                <FileText className="h-4 w-4" />
                Xuất Đáp án & HDC (.docx)
              </button>

              <button
                onClick={handleGenerateExam}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                title="Sinh tổ hợp câu hỏi ngẫu nhiên mới theo cùng cấu hình"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Đổi tổ hợp đề mới
              </button>
            </div>
          </div>
        </div>

        {/* Live A4 Paper Preview & Print Target */}
        <div className="mx-auto max-w-4xl">
          <ExamA4PrintSheet exam={exam} items={items} />
        </div>
      </div>
    );
  }

  // ===========================================================================
  // VIEW C: COMPLETED EXAM ATTEMPT RECORD REVIEW
  // ===========================================================================
  if (viewingHistoryRecord) {
    const ex = viewingHistoryRecord;
    const savedItems = (ex.questionIds || []).map((id) => questionMap[id]).filter(Boolean);
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <button
              onClick={() => setViewingHistoryRecord(null)}
              className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Quay lại hệ thống Thi thử
            </button>
            <h1 className="text-xl font-bold text-slate-900">{ex.title}</h1>
            <p className="text-xs text-slate-500">
              Hoàn thành lúc: {new Date(ex.createdAt).toLocaleString('vi-VN')} • Thời gian làm:{' '}
              {formatDurationText(ex.timeSpentSec)} • Phần tự luận ({ex.essayCount || 0} câu): Tự đối chiếu riêng
            </p>
          </div>
          <div className="flex items-center gap-3">
            {savedItems.length > 0 && (
              <button
                onClick={() => {
                  setViewingHistoryRecord(null);
                  setGeneratedBlueprint({
                    exam: {
                      id: ex.examId || ex.id,
                      examNumber: ex.examNumber || 1,
                      title: ex.title,
                      mode: ex.mode || 'combined',
                      durationMinutes: Math.round((ex.durationSec || 2700) / 60),
                      createdAt: ex.createdAt,
                      questionIds: ex.questionIds,
                      partCounts: {
                        multiple_choice: savedItems.filter((q) => q.questionType === 'multiple_choice').length,
                        true_false: savedItems.filter((q) => q.questionType === 'true_false').length,
                        short_answer: savedItems.filter((q) => q.questionType === 'short_answer').length,
                        essay: savedItems.filter((q) => q.questionType === 'essay').length,
                      },
                    },
                    items: savedItems,
                  });
                }}
                className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100"
              >
                Mở lại đề này để In / Xuất DOCX / Thi lại
              </button>
            )}
            <div className="rounded-2xl bg-slate-900 px-5 py-3 text-center text-white">
              <div className="text-[11px] text-slate-300">Điểm chấm tự động</div>
              <div className="text-2xl font-bold">
                {ex.autoScore}/{ex.autoMaxScore}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {(ex.items || []).map((it, idx) => {
            const q = questionMap[it.id];
            const isEssay = it.questionType === 'essay';
            return (
              <div
                key={it.id}
                className={`rounded-xl border bg-white p-4 ${
                  isEssay
                    ? 'border-amber-200'
                    : it.isCorrect
                    ? 'border-emerald-200'
                    : 'border-rose-200'
                }`}
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isEssay ? (
                      <Badge variant="amber">Phần IV. Tự luận — Tự đánh giá</Badge>
                    ) : (
                      <Badge variant={it.isCorrect ? 'emerald' : 'rose'}>
                        {it.isCorrect ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" /> Đúng
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3 w-3" /> Chưa đúng
                          </>
                        )}
                      </Badge>
                    )}
                    <Badge variant="blue">{it.lessonId}</Badge>
                    {q && <Badge variant="indigo">{SECTION_LABELS[q.section]}</Badge>}
                    <span className="text-xs text-slate-400">Câu #{idx + 1}</span>
                  </div>
                  {q && <span className="text-[11px] text-slate-400">{q.sourceFile}</span>}
                </div>
                <p className="whitespace-pre-line text-sm font-medium text-slate-900">
                  {q?.question || it.id}
                </p>
                {isEssay && q?.answer && (
                  <div className="mt-2 whitespace-pre-line rounded-lg bg-emerald-50/50 p-3 text-xs text-slate-800">
                    <strong>Đáp án mẫu / HDC:</strong>
                    {'\n'}
                    {q.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ===========================================================================
  // VIEW D: EXAM GENERATOR & MATRIX BUILDER
  // ===========================================================================
  const toggleLesson = (id) => {
    setSelectedLessons((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const totalQuickCount = activePartsList.reduce((a, p) => a + Number(partCounts[p.type] || 0), 0);
  const totalMatrixCount = LESSONS.reduce(
    (sum, l) => sum + activePartsList.reduce((s2, p) => s2 + Number(matrix[l.id]?.[p.type] || 0), 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Header & Source Mode Selector (Chế độ A vs Chế độ B) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-5 sm:p-6">
        <div>
          <Badge variant="navy">HỆ THỐNG TẠO ĐỀ THI THỬ 4 PHẦN</Badge>
          <h1 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
            Tạo đề thi thử • Phòng thi trực tuyến • In khổ A4 • Xuất Word (.docx)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Mỗi đề thi luôn bắt buộc có đầy đủ 4 phần: Phần I (Trắc nghiệm), Phần II (Đúng/Sai), Phần III (Trả lời ngắn) và Phần IV (Tự luận).
          </p>
        </div>

        {/* Chế độ A vs Chế độ B */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <button
            onClick={() => {
              setSourceMode('outline_only');
              setErrorMsg('');
            }}
            className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
              sourceMode === 'outline_only'
                ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <Badge variant="indigo">CHẾ ĐỘ A</Badge>
                <span className="text-xs font-semibold text-slate-500">137 mục chuẩn Đề cương</span>
              </div>
              <div className="mt-2 text-base font-bold text-slate-900">
                Chỉ dùng câu hỏi thuộc phân vùng Đề cương
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Phần I & IV từ <code>ĐỀ CƯƠNG.docx</code> • Phần II từ 6 ngữ liệu chuyên đề Đúng/Sai • Phần III từ 30 câu chuyên đề Trả lời ngắn. Tuyệt đối không lấy câu Mở rộng.
              </p>
            </div>
          </button>

          <button
            onClick={() => {
              setSourceMode('combined');
              setErrorMsg('');
            }}
            className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
              sourceMode === 'combined'
                ? 'border-emerald-500 bg-emerald-50/60 ring-1 ring-emerald-500'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <Badge variant="emerald">CHẾ ĐỘ B</Badge>
                <span className="text-xs font-semibold text-slate-500">1.217 mục Đề cương + Mở rộng</span>
              </div>
              <div className="mt-2 text-base font-bold text-slate-900">
                Đề kết hợp (Xen lẫn Đề cương & Mở rộng)
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Phần I, II, IV kết hợp câu hỏi từ Đề cương và 6 ngân hàng <code>chính thức/Bài/</code> theo tỉ lệ tùy chỉnh • Phần III lấy từ chuyên đề Trả lời ngắn Đề cương.
              </p>
            </div>
          </button>
        </div>

        {/* Config Method Tabs: Quick Config vs Matrix */}
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          <button
            onClick={() => {
              setConfigMethod('quick');
              setErrorMsg('');
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              configMethod === 'quick'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Tạo đề ngẫu nhiên theo cấu hình & tỉ lệ
          </button>
          <button
            onClick={() => {
              setConfigMethod('matrix');
              setErrorMsg('');
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              configMethod === 'matrix'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            Thiết lập Ma trận đề thi (7 bài × 4 phần)
          </button>
        </div>

        {/* Common Exam Parameters */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-slate-600">Tên đề thi</label>
            <input
              type="text"
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Thời gian làm bài (phút)
            </label>
            <input
              type="number"
              min={10}
              max={180}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Math.max(10, Number(e.target.value)))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Mode B Ratio Controls & Exclusive Extension Level/Type Builder */}
        {sourceMode === 'combined' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-emerald-950">
                  Tỉ lệ nguồn câu hỏi ở Trắc nghiệm, Đúng/Sai, Tự luận: {outlineRatioPct}% Đề cương — {100 - outlineRatioPct}% Mở rộng
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOutlineRatioPct(0)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      outlineRatioPct === 0
                        ? 'bg-emerald-700 text-white'
                        : 'border border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    100% Mở rộng
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutlineRatioPct(50)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      outlineRatioPct === 50
                        ? 'bg-emerald-700 text-white'
                        : 'border border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    50% / 50%
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-emerald-900">
                    <input
                      type="checkbox"
                      checked={autoFallbackSource}
                      onChange={(e) => setAutoFallbackSource(e.target.checked)}
                      className="h-4 w-4 rounded border-emerald-300 text-emerald-600"
                    />
                    Tự động bù nguồn
                  </label>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={10}
                value={outlineRatioPct}
                onChange={(e) => setOutlineRatioPct(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
              <div className="flex justify-between text-[11px] text-emerald-800">
                <span>0% Đề cương (100% Mở rộng cho TN, Đ/S, TL)</span>
                <span>50% / 50% Cân bằng</span>
                <span>100% Đề cương</span>
              </div>
            </div>

            {/* Dedicated Extension-Only Builder: Types + Cognitive Levels */}
            <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-100 pb-2.5">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-950">
                    Tùy chỉnh chuyên biệt cho nguồn MỞ RỘNG (chỉ duy nhất phần Mở rộng)
                  </div>
                  <p className="mt-0.5 text-[11px] text-sky-800">
                    Các bộ lọc mức độ dưới đây chỉ lọc riêng câu hỏi thuộc phân vùng Mở rộng, hoàn toàn không ảnh hưởng câu hỏi Đề cương.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setExtMcLevels(['nhan_biet', 'thong_hieu', 'van_dung', 'van_dung_cao']);
                      setExtTfLevels(['nhan_biet', 'thong_hieu', 'van_dung', 'van_dung_cao']);
                      setExtEssayLevels(['nhan_biet', 'thong_hieu', 'van_dung', 'ap_dung_thuc_tien']);
                    }}
                    className="rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100"
                  >
                    Chọn tất cả mức độ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExtMcLevels(['van_dung', 'van_dung_cao']);
                      setExtTfLevels(['van_dung', 'van_dung_cao']);
                      setExtEssayLevels(['van_dung', 'ap_dung_thuc_tien']);
                    }}
                    className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    Ưu tiên Vận dụng & Thực tiễn
                  </button>
                </div>
              </div>

              {/* 1. Question Types Selector */}
              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    1. Chọn loại câu hỏi đưa vào đề ({activePartsList.length}/4 dạng):
                  </span>
                  {activePartsList.length < 4 && (
                    <span className="text-[11px] font-semibold text-amber-700">
                      Đang chọn đề tùy biến ({activePartsList.length}/4 phần; bật đủ 4 dạng nếu muốn đề chuẩn 4 phần)
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {EXAM_PARTS.map((p) => {
                    const checked = enabledParts[p.type];
                    return (
                      <label
                        key={p.type}
                        className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-xs transition ${
                          checked
                            ? 'border-sky-400 bg-white shadow-2xs'
                            : 'border-slate-200 bg-slate-100/70 text-slate-500'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setEnabledParts((prev) => ({
                              ...prev,
                              [p.type]: !prev[p.type],
                            }))
                          }
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600"
                        />
                        <div>
                          <div className="font-bold text-slate-900">{p.label}</div>
                          <div className="text-[10px] text-slate-500">
                            {p.type === 'short_answer'
                              ? 'Từ chuyên đề Đề cương DL8 (Mở rộng chưa có)'
                              : 'Hỗ trợ lọc mức độ từ Mở rộng'}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* 2. Cognitive Levels per Extension Type */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                {/* Extension MC Levels */}
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="mb-2 text-xs font-bold text-slate-900">
                    2. Mức độ Trắc nghiệm (Mở rộng)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {EXTENSION_MC_LEVELS.map((lv) => {
                      const active = extMcLevels.includes(lv.id);
                      return (
                        <button
                          key={lv.id}
                          type="button"
                          onClick={() => toggleMulti(setExtMcLevels, lv.id)}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'border-sky-600 bg-sky-600 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {lv.label} ({extMcStats[lv.id] || 0})
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Extension TF Statement Focus */}
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="mb-2 text-xs font-bold text-slate-900">
                    3. Mức độ Đúng / Sai (Mở rộng)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {EXTENSION_MC_LEVELS.map((lv) => {
                      const active = extTfLevels.includes(lv.id);
                      return (
                        <button
                          key={lv.id}
                          type="button"
                          onClick={() => toggleMulti(setExtTfLevels, lv.id)}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {lv.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Extension Essay Levels */}
                <div className="rounded-xl border border-emerald-200 bg-white p-3">
                  <div className="mb-2 text-xs font-bold text-emerald-950">
                    4. Mức độ Tự luận (chỉ Mở rộng)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {EXTENSION_ESSAY_LEVELS.map((lv) => {
                      const active = extEssayLevels.includes(lv.id);
                      return (
                        <button
                          key={lv.id}
                          type="button"
                          onClick={() => toggleMulti(setExtEssayLevels, lv.id)}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {lv.label} ({extEssayStats[lv.id] || 0})
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* QUICK CONFIG PANEL */}
        {configMethod === 'quick' && (
          <div className="space-y-4 border-t border-slate-100 pt-4">
            {/* Subject Balance */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold text-slate-700">Tỉ lệ Lịch sử / Địa lí:</span>
              {[
                { id: 'AUTO', label: 'Ngẫu nhiên theo phạm vi bài' },
                { id: '50_50', label: 'Cân bằng 50% Sử – 50% Địa' },
                { id: 'CUSTOM', label: 'Tùy chỉnh % Sử – Địa' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setSubjectRatioMode(opt.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    subjectRatioMode === opt.id
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              {subjectRatioMode === 'CUSTOM' && (
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <span>Sử:</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={historyPct}
                    onChange={(e) =>
                      setHistoryPct(Math.min(100, Math.max(0, Number(e.target.value))))
                    }
                    className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-center"
                  />
                  <span>% — Địa: {100 - historyPct}%</span>
                </div>
              )}
            </div>

            {/* Lesson Selection */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Chọn bài học đưa vào đề ({selectedLessons.length}/7 bài)
                </span>
                <div className="flex gap-3">
                  <button
                    onClick={() => setSelectedLessons(LESSONS.map((l) => l.id))}
                    className="text-xs font-semibold text-sky-600 hover:underline"
                  >
                    Chọn cả 7 bài
                  </button>
                  <button
                    onClick={() =>
                      setSelectedLessons([
                        ...LESSONS.filter((l) => l.subject === 'history').map((l) => l.id),
                        'DL8', // Keep DL8 for Part III Short Answer feasibility
                      ])
                    }
                    className="text-xs font-semibold text-amber-600 hover:underline"
                  >
                    Trọng tâm Sử (+ DL8 cho Phần III)
                  </button>
                  <button
                    onClick={() =>
                      setSelectedLessons(
                        LESSONS.filter((l) => l.subject === 'geography').map((l) => l.id)
                      )
                    }
                    className="text-xs font-semibold text-emerald-600 hover:underline"
                  >
                    Chỉ 3 bài Địa lí
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {LESSONS.map((l) => {
                  const active = selectedLessons.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      onClick={() => toggleLesson(l.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {l.code}: {l.shortTitle}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Parts Quantity Inputs */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {EXAM_PARTS.map((p) => {
                const isPartActive = sourceMode === 'outline_only' || enabledParts[p.type];
                const avail = eligiblePool.filter(
                  (q) => selectedLessons.includes(q.lessonId) && q.questionType === p.type
                ).length;
                const val = partCounts[p.type];
                const invalid = isPartActive && (val < 1 || val > avail);
                return (
                  <div
                    key={p.type}
                    className={`rounded-xl border p-3.5 transition ${
                      !isPartActive
                        ? 'border-slate-200 bg-slate-100/70 opacity-60'
                        : invalid
                        ? 'border-rose-300 bg-rose-50/50'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">
                        {p.roman} — {p.label}
                      </span>
                      <Badge variant={!isPartActive ? 'slate' : avail > 0 ? 'blue' : 'rose'}>
                        {!isPartActive ? 'Đã tắt' : `Kho: ${avail}`}
                      </Badge>
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, avail)}
                      disabled={!isPartActive}
                      value={isPartActive ? val : 0}
                      onChange={(e) =>
                        setPartCounts((prev) => ({
                          ...prev,
                          [p.type]: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold outline-none focus:border-sky-500 disabled:bg-slate-100"
                    />
                    <span className="mt-1 block text-[11px] text-slate-500">
                      {isPartActive
                        ? `Bắt buộc ≥ 1 • Khả dụng: ${avail} ${p.type === 'true_false' ? 'bộ' : 'câu'}`
                        : 'Không đưa vào đề lần này'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* MATRIX CONFIG PANEL */}
        {configMethod === 'matrix' && (
          <div className="overflow-x-auto border-t border-slate-100 pt-4">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-3 py-2.5 font-bold text-slate-800">Bài học</th>
                  {EXAM_PARTS.map((p) => (
                    <th key={p.type} className="px-3 py-2.5 font-bold text-slate-800">
                      {p.roman}: {p.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {LESSONS.map((l) => (
                  <tr key={l.id}>
                    <td className="px-3 py-2 font-semibold text-slate-800">
                      {l.code} — {l.shortTitle}
                    </td>
                    {EXAM_PARTS.map((p) => {
                      const isPartActive = sourceMode === 'outline_only' || enabledParts[p.type];
                      const avail = isPartActive ? matrixAvail[l.id]?.[p.type] || 0 : 0;
                      const val = isPartActive ? matrix[l.id]?.[p.type] || 0 : 0;
                      const invalid = isPartActive && val > avail;
                      return (
                        <td key={p.type} className={`px-3 py-2 ${!isPartActive ? 'opacity-40' : ''}`}>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={avail}
                              disabled={!isPartActive || (avail === 0 && val === 0)}
                              value={val}
                              onChange={(e) =>
                                setMatrix((prev) => ({
                                  ...prev,
                                  [l.id]: {
                                    ...prev[l.id],
                                    [p.type]: Math.max(0, Number(e.target.value)),
                                  },
                                }))
                              }
                              className={`w-16 rounded-lg border px-2 py-1 text-xs font-semibold outline-none ${
                                invalid
                                  ? 'border-rose-500 bg-rose-50 text-rose-700'
                                  : avail === 0
                                  ? 'border-slate-200 bg-slate-100 text-slate-400'
                                  : 'border-slate-300 bg-white'
                              }`}
                            />
                            <span className="text-[11px] text-slate-400">/{avail}</span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold">
                  <td className="px-3 py-2.5 text-slate-900">Tổng từng phần (Mỗi phần ≥ 1)</td>
                  {EXAM_PARTS.map((p) => {
                    const isPartActive = sourceMode === 'outline_only' || enabledParts[p.type];
                    const sum = isPartActive
                      ? LESSONS.reduce((s, l) => s + Number(matrix[l.id]?.[p.type] || 0), 0)
                      : 0;
                    return (
                      <td
                        key={p.type}
                        className={`px-3 py-2.5 ${
                          !isPartActive ? 'text-slate-400' : sum < 1 ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {!isPartActive ? 'Đã tắt' : `${sum} ${p.type === 'true_false' ? 'bộ' : 'câu'} ${sum < 1 ? '(Thiếu!)' : '✓'}`}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="text-sm text-slate-600">
            Tổng quy mô đề:{' '}
            <strong className="text-slate-900">
              {configMethod === 'matrix' ? totalMatrixCount : totalQuickCount} câu / bộ ({activePartsList.length}/4 phần)
            </strong>{' '}
            • Tự động lưu danh sách ID câu hỏi & hạn chế lặp lại đề gần đây
          </div>
          <button
            onClick={handleGenerateExam}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-xs hover:bg-slate-800 sm:w-auto sm:py-2.5"
          >
            <Shuffle className="h-4 w-4 text-sky-400" />
            Tạo đề thi mới (Xem đề / Thi thử / In / Xuất DOCX)
          </button>
        </div>
      </div>

      {/* Saved Generated Exam Blueprints & Completed Attempts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Saved Blueprints */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-base font-bold text-slate-900">
            Kho đề đã tạo ({appState.savedExams?.length || 0})
          </h2>
          {!appState.savedExams?.length ? (
            <EmptyState
              icon={FileSpreadsheet}
              title="Chưa có đề nào được tạo"
              description="Mỗi đề bạn tạo sẽ được lưu chính xác danh sách ID câu hỏi tại đây để mở lại, in A4 hoặc xuất file Word .docx bất kỳ lúc nào."
            />
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {appState.savedExams.map((bp) => (
                <div
                  key={bp.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="navy">
                        Đề {String(bp.examNumber || 1).padStart(2, '0')}
                      </Badge>
                      <span className="truncate text-sm font-bold text-slate-900">{bp.title}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {new Date(bp.createdAt).toLocaleString('vi-VN')} • {bp.questionIds?.length || 0} câu (
                      {bp.partCounts
                        ? `${Object.values(bp.partCounts).filter((n) => n > 0).length}/4 phần`
                        : '4 phần'}
                      ) • {bp.mode === 'outline_only' ? 'Chế độ A (Đề cương)' : 'Chế độ B (Kết hợp)'}
                    </div>
                  </div>
                  <button
                    onClick={() => reopenSavedBlueprint(bp)}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Mở đề / In / DOCX
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Completed Exam History */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-base font-bold text-slate-900">
            Lịch sử bài thi đã nộp ({appState.examHistory.length})
          </h2>
          {appState.examHistory.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="Chưa có kết quả thi trực tuyến"
              description="Sau khi nộp bài trong phòng thi trực tuyến, điểm phần khách quan và chi tiết đáp án từng câu sẽ lưu tại đây."
            />
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {appState.examHistory.map((ex) => (
                <div
                  key={ex.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-slate-900">{ex.title}</div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {new Date(ex.createdAt).toLocaleString('vi-VN')} • Đúng {ex.objectiveCorrect}/
                      {ex.objectiveTotal} khách quan • {formatDurationText(ex.timeSpentSec)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        ex.autoScore >= 8 ? 'emerald' : ex.autoScore >= 5 ? 'blue' : 'rose'
                      }
                    >
                      {ex.autoScore}/10
                    </Badge>
                    <button
                      onClick={() => setViewingHistoryRecord(ex)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Eye className="h-3.5 w-3.5" /> Xem lại
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
