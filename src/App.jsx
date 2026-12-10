import React from 'react';
import { AlertCircle } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { KnowledgeView } from './components/KnowledgeView';
import { OutlineView } from './components/OutlineView';
import { ExtensionView } from './components/ExtensionView';
import { ExamView } from './components/ExamView';
import { StudyModeView } from './components/StudyModeView';
import { AnalyticsView } from './components/AnalyticsView';
import { DataAuditView } from './components/DataAuditView';
import { SettingsView } from './components/SettingsView';
import { AppSkeletonScreen, PageTransition, EASE_OUT } from './components/MotionPrimitives';

function MainRouter() {
  const { activeTab, loading, loadError, appState } = useApp();
  const rmPref = appState.preferences?.reducedMotion || 'system';
  const framerReducedMotion = rmPref === 'always' ? 'always' : rmPref === 'never' ? 'never' : 'user';

  return (
    <MotionConfig reducedMotion={framerReducedMotion}>
      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div
            key="skeleton-loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
          >
            <AppSkeletonScreen />
          </motion.div>
        ) : loadError ? (
          <motion.div
            key="load-error"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex min-h-screen items-center justify-center bg-slate-50 p-4"
          >
            <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
              <AlertCircle className="mx-auto h-10 w-10 text-rose-600" />
              <h2 className="mt-3 text-base font-bold text-slate-900">Không thể tải dữ liệu</h2>
              <p className="mt-1 text-sm text-slate-600">{loadError}</p>
              <p className="mt-3 text-xs text-slate-500">
                Lưu ý: Hãy khởi động website bằng tệp <code>start.bat</code> hoặc chạy lệnh{' '}
                <code>npm run dev</code> / <code>npm run preview</code> để trình duyệt đọc dữ liệu JSON cục bộ.
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="app-loaded"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.26, ease: EASE_OUT }}
          >
            <Layout>
              <PageTransition pageKey={activeTab}>
                {activeTab === 'dashboard' && <Dashboard />}
                {activeTab === 'theory' && <KnowledgeView />}
                {activeTab === 'outline' && <OutlineView />}
                {activeTab === 'extension' && <ExtensionView />}
                {activeTab === 'exam' && <ExamView />}
                {activeTab === 'analytics' && <AnalyticsView />}
                {activeTab === 'study' && <StudyModeView />}
                {activeTab === 'audit' && <DataAuditView />}
                {activeTab === 'settings' && <SettingsView />}
              </PageTransition>
            </Layout>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainRouter />
    </AppProvider>
  );
}
