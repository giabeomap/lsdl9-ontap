import React, { useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  Save,
  Trash2,
  Upload,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Music,
  Smartphone,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LESSONS } from '../utils/helpers';
import { exportBackupJson, validateBackupJson, DEFAULT_NOTEBOOK_URLS } from '../utils/storage';
import {
  SOUNDTRACK_PRESETS,
  isHapticSupported,
  playCorrectCue,
  playTapSfx,
  startSoundtrack,
} from '../utils/sound';
import { Badge } from './Common';
import { AnimatedModal } from './MotionPrimitives';

export function SettingsView() {
  const {
    appState,
    getNotebookUrl,
    updateNotebookLmUrl,
    restoreDefaultNotebookUrls,
    updatePreference,
    importBackup,
    resetProgress,
    showToast,
  } = useApp();

  const [urls, setUrls] = useState(() =>
    Object.fromEntries(LESSONS.map((l) => [l.id, getNotebookUrl(l.id)]))
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef(null);

  const handleSaveAllUrls = () => {
    for (const l of LESSONS) {
      updateNotebookLmUrl(l.id, urls[l.id] || '');
    }
    showToast('Đã lưu danh sách 7 liên kết NotebookLM!');
  };

  const handleRestoreDefaultUrls = () => {
    restoreDefaultNotebookUrls();
    setUrls({ ...DEFAULT_NOTEBOOK_URLS });
    showToast('Đã khôi phục 7 liên kết NotebookLM gốc từ tài liệu!');
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = validateBackupJson(reader.result);
        importBackup(parsed);
        setUrls(
          Object.fromEntries(
            LESSONS.map((l) => [l.id, parsed.notebookLmUrls?.[l.id] || DEFAULT_NOTEBOOK_URLS[l.id]])
          )
        );
        showToast('Đã phục hồi toàn bộ tiến độ, lịch sử đề và cấu hình hệ thống!');
      } catch (err) {
        showToast(`Lỗi phục hồi: ${err.message}`, 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const rmMode = appState.preferences?.reducedMotion || 'system';
  const soundEnabled = Boolean(appState.preferences?.extremeSoundEnabled);
  const sfxEnabled = appState.preferences?.interactiveSfxEnabled ?? true;
  const hapticEnabled = appState.preferences?.hapticEnabled ?? true;
  const soundtrackId = appState.preferences?.soundtrackId || 'lofi_synth';

  return (
    <div className="space-y-6">
      {/* Motion & Accessibility Preferences (Section XII.7.B & XII.13) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-5 w-5 text-sky-600" />
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Chuyển động (Motion Design), Khả năng tiếp cận & Âm thanh
            </h2>
            <p className="text-xs text-slate-500">
              Hệ thống tự động tôn trọng thiết lập <code>prefers-reduced-motion</code> của hệ điều hành hoặc tùy chỉnh trực tiếp bên dưới.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <label className="block text-xs font-bold text-slate-800">
              Chế độ chuyển động giao diện (Reduced Motion)
            </label>
            <select
              value={rmMode}
              onChange={(e) => {
                updatePreference('reducedMotion', e.target.value);
                showToast('Đã cập nhật chế độ chuyển động giao diện.');
              }}
              className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-sky-500"
            >
              <option value="system">Tự động theo hệ điều hành (Khuyên dùng)</option>
              <option value="never">Luôn bật đầy đủ chuyển động mượt mà</option>
              <option value="always">Giảm tối đa chuyển động (Reduced Motion)</option>
            </select>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <div className="text-xs font-bold text-slate-800">
                Âm thanh cảnh báo trong Extreme Mode
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Mặc định tắt. Khi bật sẽ phát âm báo nhẹ lúc còn ≤ 3 giây và khi chuyển câu.
              </div>
            </div>
            <button
              onClick={() => {
                updatePreference('extremeSoundEnabled', !soundEnabled);
                showToast(!soundEnabled ? 'Đã bật âm thanh Extreme Mode' : 'Đã tắt âm thanh Extreme Mode');
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                soundEnabled
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {soundEnabled ? 'Đang bật' : 'Đang tắt'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <div className="text-xs font-bold text-slate-800">
                Hiệu ứng âm thanh tương tác & Rung điện thoại
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Phát tiếng nhấn nút, đúng/sai và rung nhẹ trên điện thoại hỗ trợ ({isHapticSupported() ? 'Thiết bị hỗ trợ rung' : 'Trình duyệt desktop'}).
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                onClick={() => playCorrectCue(true)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                Thử
              </button>
              <button
                onClick={() => {
                  const next = !sfxEnabled;
                  updatePreference('interactiveSfxEnabled', next);
                  updatePreference('hapticEnabled', next);
                  if (next) playTapSfx(true);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold ${
                  sfxEnabled
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                {sfxEnabled && hapticEnabled ? 'Đang bật' : 'Đang tắt'}
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Music className="h-3.5 w-3.5 text-sky-600" /> Nhạc nền tập trung (Soundtrack mặc định)
              </div>
              <select
                value={soundtrackId}
                onChange={async (e) => {
                  const id = e.target.value;
                  updatePreference('soundtrackId', id);
                  await startSoundtrack(id, (msg) => showToast(msg, 'info'));
                  showToast('Đã phát nhạc nền ôn tập mới!');
                }}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold outline-none focus:border-sky-500"
              >
                {SOUNDTRACK_PRESETS.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.label} — {tr.sourceLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* 7 Auto-configured NotebookLM URLs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900">
                7 liên kết NotebookLM của 7 bài học
              </h1>
              <Badge variant="emerald">Đã tự động cấu hình từ tài liệu gốc</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Hệ thống đã tự động trích xuất sẵn cả 7 URL NotebookLM từ tệp{' '}
              <code>TongHop_OnTapTrucQuan_LichSuDiaLi9_7Bai_KNTT.docx</code>. Bạn có thể sử dụng ngay mà không cần tự nhập.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRestoreDefaultUrls}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Khôi phục mặc định
            </button>
            <button
              onClick={handleSaveAllUrls}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Save className="h-3.5 w-3.5" />
              Lưu thay đổi
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {LESSONS.map((l) => {
            const val = (urls[l.id] || '').trim();
            return (
              <div
                key={l.id}
                className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="w-52 shrink-0">
                  <div className="flex items-center gap-2">
                    <Badge variant={l.subject === 'history' ? 'amber' : 'blue'}>{l.code}</Badge>
                    <Badge variant="emerald">Sẵn sàng</Badge>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-800">{l.shortTitle}</div>
                </div>
                <input
                  type="url"
                  value={urls[l.id] || ''}
                  onChange={(e) => setUrls((prev) => ({ ...prev, [l.id]: e.target.value }))}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-sky-500"
                />
                {val && (
                  <a
                    href={val}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Mở NotebookLM
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Backup & Restore */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Sao lưu & Phục hồi dữ liệu học tập</h2>
          <p className="mt-1 text-sm text-slate-600">
            Lưu trữ toàn bộ tiến độ làm bài, danh sách câu sai, kho đề thi đã tạo, kết quả thi và tùy chọn cá nhân ra tệp <code>.json</code>.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => {
              exportBackupJson(appState);
              showToast('Đã xuất tệp sao lưu dữ liệu (.json)!');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Download className="h-4 w-4" />
            Sao lưu dữ liệu (.json)
          </button>

          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            Phục hồi từ tệp sao lưu (.json)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImport}
            className="hidden"
          />

          <button
            onClick={() => setConfirmReset(true)}
            className="ml-auto inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-4 w-4" />
            Đặt lại toàn bộ dữ liệu
          </button>
        </div>
      </div>

      <AnimatedModal open={confirmReset} onClose={() => setConfirmReset(false)}>
        <div className="flex items-center gap-3 text-rose-600">
          <AlertTriangle className="h-6 w-6 shrink-0" />
          <h3 className="text-base font-bold text-slate-900">Xác nhận đặt lại toàn bộ dữ liệu?</h3>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          Thao tác này sẽ xóa toàn bộ tiến độ làm bài, kho đề đã tạo và kết quả thi trên trình duyệt này (7 liên kết NotebookLM gốc từ tài liệu vẫn được giữ sẵn sàng).
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={() => setConfirmReset(false)}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            onClick={() => {
              resetProgress();
              setUrls({ ...DEFAULT_NOTEBOOK_URLS });
              setConfirmReset(false);
              showToast('Đã đặt lại tiến độ học tập về trạng thái ban đầu.');
            }}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Xác nhận xóa
          </button>
        </div>
      </AnimatedModal>
    </div>
  );
}
