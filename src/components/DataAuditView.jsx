import React from 'react';
import {
  CheckCircle2,
  Database,
  ShieldCheck,
  AlertCircle,
  FileWarning,
  Ban,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LESSONS, SECTION_LABELS } from '../utils/helpers';
import { Badge } from './Common';

export function DataAuditView() {
  const { audit } = useApp();

  if (!audit) return null;

  return (
    <div className="space-y-6">
      {/* Summary Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-sky-50 p-2.5 text-sky-600">
            <Database className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Trang kiểm tra chất lượng & Phân vùng dữ liệu nội bộ
            </h1>
            <p className="text-sm text-slate-500">
              Đối soát toàn bộ tài liệu Word nguồn, kiểm định 8 quy tắc cách ly dữ liệu giữa Đề cương và Mở rộng.
            </p>
          </div>
        </div>

        {/* Key Data Audit Metrics */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">Tổng câu hỏi</div>
            <div className="mt-1 text-lg font-bold text-slate-900">{audit.totalQuestionItems}</div>
          </div>
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
            <div className="text-[11px] text-indigo-700">Thuộc Đề cương</div>
            <div className="mt-1 text-lg font-bold text-indigo-950">{audit.outlineCount}</div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
            <div className="text-[11px] text-emerald-700">Thuộc Mở rộng</div>
            <div className="mt-1 text-lg font-bold text-emerald-950">{audit.extensionCount}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">Trắc nghiệm</div>
            <div className="mt-1 text-lg font-bold text-slate-900">{audit.byType.multiple_choice}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">Đúng / Sai</div>
            <div className="mt-1 text-lg font-bold text-slate-900">{audit.byType.true_false}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">TLN / Tự luận</div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {audit.byType.short_answer} / {audit.byType.essay}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">Thiếu đáp án</div>
            <div className={`mt-1 text-lg font-bold ${audit.missingAnswers === 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {audit.missingAnswers}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">Thiếu ngữ liệu / Lỗi</div>
            <div className="mt-1 text-lg font-bold text-emerald-600">
              {audit.missingStimulus} / {audit.extractionErrors?.length || 0}
            </div>
          </div>
        </div>
      </div>

      {/* 8 Mandatory Compliance Rules Verification */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          <h2 className="text-base font-bold text-slate-900">
            Kiểm định 8 quy tắc phân loại nguồn dữ liệu bắt buộc
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {(audit.complianceChecks || []).map((chk) => (
            <div
              key={chk.id}
              className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                chk.passed
                  ? 'border-emerald-200 bg-emerald-50/40 text-slate-800'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              <div className="flex items-start gap-2">
                {chk.passed ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                )}
                <div>
                  <div className="font-bold">
                    [{chk.id}] {chk.rule}
                  </div>
                  <div className="mt-0.5 text-slate-500">{chk.detail}</div>
                </div>
              </div>
              <Badge variant={chk.passed ? 'emerald' : 'rose'}>
                {chk.passed ? 'ĐẠT' : 'LỖI'}
              </Badge>
            </div>
          ))}
        </div>
      </div>

      {/* Breakdown by Lesson */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="mb-3 text-base font-bold text-slate-900">
          Số lượng câu hỏi theo từng bài học (7 bài thống nhất)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-2.5 font-semibold">Mã bài</th>
                <th className="px-3 py-2.5 text-right font-semibold">Đề cương</th>
                <th className="px-3 py-2.5 text-right font-semibold">Mở rộng</th>
                <th className="px-3 py-2.5 text-right font-semibold">Trắc nghiệm</th>
                <th className="px-3 py-2.5 text-right font-semibold">Đúng / Sai</th>
                <th className="px-3 py-2.5 text-right font-semibold">Trả lời ngắn</th>
                <th className="px-3 py-2.5 text-right font-semibold">Tự luận</th>
                <th className="px-3 py-2.5 text-right font-semibold">Tổng cộng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {LESSONS.map((l) => {
                const st = audit.byLesson?.[l.id] || {};
                return (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-semibold text-slate-800">
                      {l.code} — {l.shortTitle}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-indigo-700">{st.outline || 0}</td>
                    <td className="px-3 py-2.5 text-right font-medium text-emerald-700">{st.extension || 0}</td>
                    <td className="px-3 py-2.5 text-right">{st.multiple_choice || 0}</td>
                    <td className="px-3 py-2.5 text-right">{st.true_false || 0}</td>
                    <td className="px-3 py-2.5 text-right">{st.short_answer || 0}</td>
                    <td className="px-3 py-2.5 text-right">{st.essay || 0}</td>
                    <td className="px-3 py-2.5 text-right font-bold text-slate-900">{st.total || 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Per-File Extraction Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="mb-3 text-base font-bold text-slate-900">
          Số lượng câu hỏi theo từng file Word đã nạp ({audit.files.length} file câu hỏi + 1 file Lý thuyết {audit.knowledgeImages} hình)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-2.5 font-semibold">Tệp nguồn</th>
                <th className="px-3 py-2.5 font-semibold">Phân vùng</th>
                <th className="px-3 py-2.5 text-right font-semibold">TN</th>
                <th className="px-3 py-2.5 text-right font-semibold">Đ/S (ý)</th>
                <th className="px-3 py-2.5 text-right font-semibold">TLN</th>
                <th className="px-3 py-2.5 text-right font-semibold">Tự luận</th>
                <th className="px-3 py-2.5 text-right font-semibold">Ảnh</th>
                <th className="px-3 py-2.5 text-right font-semibold">Thiếu ĐA</th>
                <th className="px-3 py-2.5 text-right font-semibold">Thiếu GT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {audit.files.map((f, i) => (
                <tr key={i} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 font-medium text-slate-800">
                    <div>{f.file}</div>
                    {f.note && <div className="mt-0.5 text-[11px] text-slate-500">{f.note}</div>}
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge variant={f.section === 'outline' ? 'indigo' : 'emerald'}>
                      {SECTION_LABELS[f.section] || f.section}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-right">{f.mc}</td>
                  <td className="px-3 py-2.5 text-right">
                    {f.tfSets} ({f.tfStatements})
                  </td>
                  <td className="px-3 py-2.5 text-right">{f.shortAnswer}</td>
                  <td className="px-3 py-2.5 text-right">{f.essay}</td>
                  <td className="px-3 py-2.5 text-right">{f.images}</td>
                  <td className="px-3 py-2.5 text-right font-bold text-emerald-600">{f.missingAnswers}</td>
                  <td className="px-3 py-2.5 text-right text-slate-500">{f.missingExplanations}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          * Ghi chú "Thiếu GT" (40 câu ở <code>ĐỀ CƯƠNG.docx</code>): Tài liệu gốc chỉ đánh dấu in đậm phương án đúng, không kèm đoạn giải thích. Hệ thống giữ nguyên <code>explanation: null</code> trung thực, không tự sinh giải thích giả.
        </p>
      </div>

      {/* Excluded Files & Manual Review Queue */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <Ban className="h-4 w-4 text-rose-600" />
            Danh sách file ngoài phạm vi đã chặn cách ly ({audit.excludedFiles?.length || 0} file)
          </div>
          <div className="space-y-2 text-xs">
            {(audit.excludedFiles || []).map((ef, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="font-semibold text-slate-800">{ef.file}</div>
                <div className="mt-0.5 text-slate-500">{ef.reason}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-white p-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-900">
            <FileWarning className="h-4 w-4 text-amber-600" />
            Danh sách lưu ý đối chiếu thủ công ({audit.manualReviewItems?.length || 0} mục)
          </div>
          <div className="space-y-2.5 text-xs">
            {(audit.manualReviewItems || []).map((item, idx) => (
              <div key={idx} className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
                <div className="flex items-center gap-2 font-bold text-amber-950">
                  <Badge variant="amber">{item.id}</Badge>
                  <span>
                    {item.lessonId} • {item.sourceFile}
                  </span>
                </div>
                <p className="mt-1 leading-relaxed text-amber-900">{item.reason}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
