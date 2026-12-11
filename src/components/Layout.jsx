import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  FileCheck2,
  Layers,
  FileSpreadsheet,
  BarChart3,
  Flame,
  Database,
  Settings,
  Search,
  Menu,
  X,
  GraduationCap,
  ChevronRight,
  Music,
  Volume2,
  VolumeX,
  Play,
  Pause,
  AlertTriangle,
  Smartphone,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { GlobalSearchModal, ToastBanner, SourceMaterialButtons } from './Common';
import { EASE_OUT, AnimatedModal, AnimatedProgressBar } from './MotionPrimitives';
import {
  SOUNDTRACK_PRESETS,
  subscribeSoundtrack,
  toggleSoundtrack,
  startSoundtrack,
  playTapSfx,
} from '../utils/sound';

const MAIN_NAV_ITEMS = [
  { id: 'dashboard', label: 'Trang chủ', shortLabel: 'Trang chủ', icon: LayoutDashboard, group: 'home' },
  { id: 'theory', label: 'Lý thuyết', shortLabel: 'Lý thuyết', icon: BookOpen, group: 'partition', badgeText: '7 bài' },
  { id: 'outline', label: 'Đề cương', shortLabel: 'Đề cương', icon: FileCheck2, group: 'partition', badgeText: '4 mục' },
  { id: 'extension', label: 'Mở rộng', shortLabel: 'Mở rộng', icon: Layers, group: 'partition', badgeText: '3 mục' },
  { id: 'exam', label: 'Thi thử', shortLabel: 'Thi thử', icon: FileSpreadsheet, group: 'system' },
  { id: 'analytics', label: 'Thống kê học tập', shortLabel: 'Thống kê', icon: BarChart3, group: 'system' },
];

const EXTRA_LABELS = {
  study: 'Chế độ học tập (Study Mode)',
  audit: 'Kiểm tra chất lượng dữ liệu',
  settings: 'Cấu hình NotebookLM & Sao lưu',
};

export function Layout({ children }) {
  const {
    activeTab,
    setActiveTab,
    summaryStats,
    appState,
    updatePreference,
    showToast,
    unsavedSession,
    pendingLeaveAction,
    confirmLeaveSession,
    cancelLeaveSession,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [bgState, setBgState] = useState({ playing: false, trackId: 'lofi_synth', volume: 0.35 });

  useEffect(() => {
    return subscribeSoundtrack(setBgState);
  }, []);

  const sfxEnabled = appState.preferences?.interactiveSfxEnabled ?? true;
  const savedTrackId = appState.preferences?.soundtrackId || 'lofi_synth';

  const currentLabel =
    MAIN_NAV_ITEMS.find((n) => n.id === activeTab)?.label ||
    EXTRA_LABELS[activeTab] ||
    'Trang chủ';

  const overallObjPct =
    summaryStats.totalObjectiveQuestions > 0
      ? Math.round((summaryStats.attemptedCount / summaryStats.totalObjectiveQuestions) * 100)
      : 0;

  const SidebarContent = ({ layoutNamespace = 'desktop' }) => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      {/* Brand Header */}
      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
        className="flex items-center gap-3 border-b border-slate-800 px-5 py-4"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500 text-white shadow-sm">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-xs font-bold uppercase tracking-wider text-white">
            WEB LỊCH SỬ VÀ ĐỊA LÍ
          </div>
          <div className="truncate text-[11px] text-slate-400">Lớp 9 • Kết nối tri thức</div>
        </div>
      </motion.div>

      {/* Main 6 Navigation Items with Sliding Active Indicator */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
        {MAIN_NAV_ITEMS.map((item, index) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const showPartitionHeading = index === 1;
          const showSystemHeading = index === 4;

          return (
            <React.Fragment key={item.id}>
              {showPartitionHeading && (
                <div className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  3 Phân vùng chính
                </div>
              )}
              {showSystemHeading && (
                <div className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  Thi thử & Theo dõi
                </div>
              )}
              <button
                onClick={() => {
                  playTapSfx();
                  setActiveTab(item.id);
                  setMobileOpen(false);
                }}
                className={`group relative flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active ? 'text-white' : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`sidebar-active-bg-${layoutNamespace}`}
                    transition={{ type: 'spring', stiffness: 420, damping: 35 }}
                    className="absolute inset-0 rounded-xl bg-sky-600 shadow-xs"
                  />
                )}
                <span className="relative z-10 flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                      active ? 'scale-105 text-white' : 'text-slate-400 group-hover:scale-105 group-hover:text-slate-200'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.badgeText && (
                  <span
                    className={`relative z-10 rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {item.badgeText}
                  </span>
                )}
              </button>
            </React.Fragment>
          );
        })}
      </nav>

      {/* Compact Utility & Animated Real Progress Footer */}
      <div className="space-y-2.5 border-t border-slate-800 p-4 text-xs text-slate-400">
        <SourceMaterialButtons compact />
        <div className="grid grid-cols-3 gap-1.5">
          <button
            onClick={() => {
              setActiveTab('study');
              setMobileOpen(false);
            }}
            className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
              activeTab === 'study'
                ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                : 'border-slate-800 bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title="Study Mode & Extreme Mode"
          >
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            <span>Study</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('audit');
              setMobileOpen(false);
            }}
            className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
              activeTab === 'audit'
                ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                : 'border-slate-800 bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title="Kiểm tra chất lượng dữ liệu nội bộ"
          >
            <Database className="h-3.5 w-3.5 text-sky-400" />
            <span>Dữ liệu</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('settings');
              setMobileOpen(false);
            }}
            className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
              activeTab === 'settings'
                ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                : 'border-slate-800 bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title="Cấu hình NotebookLM & Sao lưu dữ liệu"
          >
            <Settings className="h-3.5 w-3.5 text-slate-300" />
            <span>Cài đặt</span>
          </button>
        </div>

        <div className="space-y-2 rounded-xl bg-slate-800/60 p-2.5">
          <div className="flex items-center justify-between">
            <span>Tổng ngân hàng</span>
            <span className="font-semibold text-slate-200">
              {summaryStats.totalQuestions.toLocaleString('vi-VN')} câu
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Khách quan đã làm</span>
            <span className="font-semibold text-sky-400">
              {summaryStats.attemptedCount}/{summaryStats.totalObjectiveQuestions}
            </span>
          </div>
          <AnimatedProgressBar
            percent={overallObjPct}
            barClassName="bg-sky-500"
            trackClassName="h-1.5 bg-slate-700"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent layoutNamespace="desktop" />
        </div>
      </aside>

      {/* Animated Mobile Drawer with Slide-in & Blurred Backdrop (Section XII.3) */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="no-print fixed inset-0 z-40 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
              className="relative z-50 w-64 max-w-[82vw] shadow-2xl"
            >
              <SidebarContent layoutNamespace="mobile" />
            </motion.div>
            <motion.button
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileOpen(false)}
              className="relative z-50 m-3 h-9 w-9 rounded-full bg-white/95 p-2 text-slate-800 shadow-md"
              aria-label="Đóng menu"
            >
              <X className="h-5 w-5" />
            </motion.button>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <motion.header
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE_OUT }}
          className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur-xs sm:gap-3 sm:px-4 sm:py-3 lg:px-6"
        >
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="shrink-0 rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-1.5 text-sm text-slate-500">
              <span className="hidden font-semibold text-slate-700 sm:inline">WEB LỊCH SỬ VÀ ĐỊA LÍ</span>
              <ChevronRight className="hidden h-4 w-4 sm:inline" />
              <span className="truncate font-bold text-slate-900">{currentLabel}</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Quick Interactive Audio / Soundtrack Popover */}
            <div className="relative">
              <button
                onClick={() => {
                  playTapSfx();
                  setMusicOpen((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                  bgState.playing
                    ? 'border-sky-400 bg-sky-50 text-sky-800 ring-1 ring-sky-400/40'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
                title="Nhạc nền ôn tập & Âm thanh/Rung tương tác"
              >
                <Music className={`h-4 w-4 ${bgState.playing ? 'text-sky-600' : 'text-slate-500'}`} />
                <span className="hidden xl:inline">{bgState.playing ? 'Đang phát nhạc' : 'Soundtrack'}</span>
              </button>

              {musicOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMusicOpen(false)} />
                  <div className="fixed right-3 top-14 z-50 w-72 max-w-[90vw] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xl sm:absolute sm:right-0 sm:top-11">
                    <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-bold text-slate-900">Nhạc nền & Tương tác</span>
                      <button
                        onClick={() => setMusicOpen(false)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Play/Pause + Track selector */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          onClick={async () => {
                            await toggleSoundtrack(savedTrackId, (msg) => showToast(msg, 'info'));
                          }}
                          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold ${
                            bgState.playing
                              ? 'bg-sky-600 text-white hover:bg-sky-700'
                              : 'bg-slate-900 text-white hover:bg-slate-800'
                          }`}
                        >
                          {bgState.playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          {bgState.playing ? 'Tạm dừng nhạc nền' : 'Phát nhạc tập trung'}
                        </button>
                      </div>

                      <div className="space-y-1">
                        {SOUNDTRACK_PRESETS.map((tr) => {
                          const isCur = (bgState.playing ? bgState.trackId : savedTrackId) === tr.id;
                          return (
                            <button
                              key={tr.id}
                              onClick={async () => {
                                updatePreference('soundtrackId', tr.id);
                                await startSoundtrack(tr.id, (msg) => showToast(msg, 'info'));
                              }}
                              className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${
                                isCur
                                  ? 'border-sky-400 bg-sky-50 font-semibold text-sky-900'
                                  : 'border-slate-100 bg-slate-50 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <div>
                                <div>{tr.label}</div>
                                <div className="text-[10px] text-slate-400">{tr.sourceLabel}</div>
                              </div>
                              {isCur && bgState.playing && (
                                <span className="text-[10px] font-bold text-sky-600">Đang phát</span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-600">
                        <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <input
                          type="range"
                          min={0.05}
                          max={1}
                          step={0.05}
                          value={appState.preferences?.soundtrackVolume ?? 0.35}
                          onChange={(e) => updatePreference('soundtrackVolume', Number(e.target.value))}
                          className="w-full accent-sky-600"
                        />
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700">
                          <Smartphone className="h-3.5 w-3.5 text-slate-400" /> Âm thanh & Rung phím
                        </span>
                        <button
                          onClick={() => {
                            const next = !sfxEnabled;
                            updatePreference('interactiveSfxEnabled', next);
                            updatePreference('hapticEnabled', next);
                            if (next) playTapSfx(true);
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            sfxEnabled
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {sfxEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
                          {sfxEnabled ? 'Bật' : 'Tắt'}
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500 transition-colors hover:border-slate-300 hover:bg-white sm:w-64"
            >
              <Search className="h-4 w-4 text-slate-400" />
              <span className="hidden truncate sm:inline">Tìm câu hỏi, bài học...</span>
            </button>

            <button
              onClick={() => setActiveTab('study')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                activeTab === 'study'
                  ? 'border-amber-500 bg-amber-500 text-white'
                  : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
              title="Mở Chế độ học tập (Tự luận 5p, Extreme Mode, Câu sai, Ngẫu nhiên)"
            >
              <Flame className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Study Mode</span>
              {summaryStats.activeWrongCount > 0 && (
                <span className="rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                  {summaryStats.activeWrongCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
              title="Cấu hình NotebookLM, Chuyển động & Sao lưu dữ liệu"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </motion.header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-3 pb-24 sm:p-4 sm:pb-24 lg:p-6 lg:pb-6">
          {children}
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar (1-thumb access to core partitions on phone) */}
      <nav
        aria-label="Điều hướng nhanh trên điện thoại"
        className="no-print pb-safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-5">
          {MAIN_NAV_ITEMS.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileOpen(false);
                }}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition-colors ${
                  active ? 'text-sky-600' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-bottom-nav-indicator"
                    transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-sky-600"
                  />
                )}
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.9]'}`} />
                <span className="truncate max-w-full px-1">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ToastBanner />

      {/* Global Navigation Guard Warning Modal */}
      <AnimatedModal open={Boolean(pendingLeaveAction)} onClose={cancelLeaveSession}>
        <div className="flex items-center gap-3 text-rose-600">
          <AlertTriangle className="h-6 w-6 shrink-0" />
          <h3 className="text-base font-bold text-slate-900">Cảnh báo mất tiến trình đang làm!</h3>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Bạn đang làm dở phiên <strong>{unsavedSession?.label || 'ôn tập'}</strong>. Nếu rời sang trang khác ngay bây giờ, toàn bộ đáp án chưa nộp ở phiên này sẽ bị mất.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            onClick={cancelLeaveSession}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Ở lại tiếp tục làm
          </button>
          <button
            onClick={confirmLeaveSession}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Rời trang & Hủy tiến trình
          </button>
        </div>
      </AnimatedModal>
    </div>
  );
}
