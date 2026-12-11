import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { loadState, saveState, DEFAULT_STATE, DEFAULT_NOTEBOOK_URLS } from '../utils/storage';
import { LESSONS } from '../utils/helpers';
import { setFeedbackConfig } from '../utils/sound';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [questions, setQuestions] = useState([]);
  const [knowledge, setKnowledge] = useState([]);
  const [audit, setAudit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [appState, setAppState] = useState(() => loadState());
  const [toast, setToast] = useState(null);

  const [activeTab, setActiveTabRaw] = useState('dashboard');
  const [selectedKnowledgeLesson, setSelectedKnowledgeLesson] = useState(null);
  const [outlineLaunch, setOutlineLaunch] = useState(null);
  const [extensionLaunch, setExtensionLaunch] = useState(null);
  const [studyLaunch, setStudyLaunch] = useState(null);
  const [unsavedSession, setUnsavedSession] = useState(null); // { label, answeredCount, totalCount } when inside active quiz/study session
  const [pendingLeaveAction, setPendingLeaveAction] = useState(null); // () => void queued when user tries switching tab mid-session

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(t);
  }, [toast]);

  // Sync audio & haptic settings globally + reduced-motion class
  useEffect(() => {
    setFeedbackConfig({
      sfxEnabled: appState.preferences?.interactiveSfxEnabled ?? true,
      hapticEnabled: appState.preferences?.hapticEnabled ?? true,
      soundtrackVolume: appState.preferences?.soundtrackVolume ?? 0.35,
    });
    const mode = appState.preferences?.reducedMotion || 'system';
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('reduce-motion', mode === 'always');
    }
  }, [
    appState.preferences?.reducedMotion,
    appState.preferences?.interactiveSfxEnabled,
    appState.preferences?.hapticEnabled,
    appState.preferences?.soundtrackVolume,
  ]);

  // Browser reload / close warning while an unsubmitted practice/exam/study session is active
  useEffect(() => {
    if (!unsavedSession) return;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = 'Tiến trình bài ôn tập đang làm chưa được lưu và sẽ bị mất.';
      return e.returnValue;
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [unsavedSession]);

  const runWithSessionGuard = useCallback(
    (actionFn) => {
      if (unsavedSession) {
        setPendingLeaveAction(() => actionFn);
        return false;
      }
      actionFn();
      return true;
    },
    [unsavedSession]
  );

  const confirmLeaveSession = useCallback(() => {
    const fn = pendingLeaveAction;
    setUnsavedSession(null);
    setPendingLeaveAction(null);
    if (fn) fn();
  }, [pendingLeaveAction]);

  const cancelLeaveSession = useCallback(() => {
    setPendingLeaveAction(null);
  }, []);

  const setActiveTab = useCallback(
    (tab) => {
      if (tab === activeTab) return;
      runWithSessionGuard(() => {
        setActiveTabRaw(tab);
        if (['theory', 'outline', 'extension'].includes(tab)) {
          setAppState((prev) => ({
            ...prev,
            lastStudyContext: { tab, updatedAt: new Date().toISOString() },
          }));
        }
      });
    },
    [activeTab, runWithSessionGuard]
  );

  useEffect(() => {
    let cancelled = false;
    async function fetchAll() {
      try {
        const [qRes, kRes, aRes] = await Promise.all([
          fetch('./data/questions.json'),
          fetch('./data/knowledge.json'),
          fetch('./data/audit.json'),
        ]);
        if (!qRes.ok || !kRes.ok || !aRes.ok) {
          throw new Error('Không thể tải dữ liệu học tập từ thư mục data/.');
        }
        const [qData, kData, aData] = await Promise.all([qRes.json(), kRes.json(), aRes.json()]);
        if (!cancelled) {
          setQuestions(qData);
          setKnowledge(kData);
          setAudit(aData);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err.message || 'Lỗi tải dữ liệu');
          setLoading(false);
        }
      }
    }
    fetchAll();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    saveState(appState);
  }, [appState]);

  const recordAnswer = useCallback((questionId, isCorrect, userAnswer) => {
    setAppState((prev) => {
      const existing = prev.questionStats[questionId] || {
        attempts: 0,
        correct: 0,
        streakCorrect: 0,
        history: [],
      };
      const newStreak = isCorrect ? (existing.streakCorrect || 0) + 1 : 0;
      const nowIso = new Date().toISOString();
      const nextHistory = [
        { answer: userAnswer, isCorrect, at: nowIso },
        ...(existing.history || []),
      ].slice(0, 10);

      const nextStats = {
        ...prev.questionStats,
        [questionId]: {
          attempts: (existing.attempts || 0) + 1,
          correct: (existing.correct || 0) + (isCorrect ? 1 : 0),
          lastCorrect: isCorrect,
          lastAnswer: userAnswer,
          lastAttemptAt: nowIso,
          streakCorrect: newStreak,
          history: nextHistory,
        },
      };

      const nextWrong = { ...prev.wrongBank };
      if (!isCorrect) {
        const w = nextWrong[questionId] || { wrongCount: 0, resolved: false };
        nextWrong[questionId] = {
          wrongCount: (w.wrongCount || 0) + 1,
          lastWrongAt: nowIso,
          resolved: false,
        };
      } else if (nextWrong[questionId] && newStreak >= 2) {
        nextWrong[questionId] = {
          ...nextWrong[questionId],
          resolved: true,
        };
      }

      return {
        ...prev,
        questionStats: nextStats,
        wrongBank: nextWrong,
      };
    });
  }, []);

  const resolveWrongQuestion = useCallback((questionId) => {
    setAppState((prev) => {
      if (!prev.wrongBank[questionId]) return prev;
      return {
        ...prev,
        wrongBank: {
          ...prev.wrongBank,
          [questionId]: { ...prev.wrongBank[questionId], resolved: true },
        },
      };
    });
  }, []);

  const toggleEssayStudied = useCallback((questionId, checkedPoints = null) => {
    setAppState((prev) => {
      const cur = prev.essayProgress?.[questionId] || { studied: false, checkedPoints: [] };
      const nextStudied = checkedPoints !== null ? cur.studied : !cur.studied;
      const nextPoints = checkedPoints !== null ? checkedPoints : cur.checkedPoints || [];
      return {
        ...prev,
        essayProgress: {
          ...(prev.essayProgress || {}),
          [questionId]: {
            studied: nextStudied,
            studiedAt: nextStudied ? new Date().toISOString() : null,
            checkedPoints: nextPoints,
          },
        },
      };
    });
  }, []);

  const addStudyTime = useCallback((seconds) => {
    if (!seconds || seconds <= 0) return;
    setAppState((prev) => ({
      ...prev,
      totalStudySeconds: (prev.totalStudySeconds || 0) + Math.round(seconds),
    }));
  }, []);

  const addActivity = useCallback((activity) => {
    setAppState((prev) => ({
      ...prev,
      recentActivities: [
        { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, timestamp: new Date().toISOString(), ...activity },
        ...(prev.recentActivities || []),
      ].slice(0, 40),
    }));
  }, []);

  const saveGeneratedExam = useCallback((examBlueprint) => {
    setAppState((prev) => {
      const exists = (prev.savedExams || []).some((e) => e.id === examBlueprint.id);
      const nextSaved = exists
        ? prev.savedExams.map((e) => (e.id === examBlueprint.id ? { ...e, ...examBlueprint } : e))
        : [examBlueprint, ...(prev.savedExams || [])].slice(0, 50);
      return {
        ...prev,
        savedExams: nextSaved,
      };
    });
  }, []);

  const saveExamResult = useCallback((examRecord) => {
    setAppState((prev) => {
      const nextHistory = [examRecord, ...(prev.examHistory || [])];
      const nextSaved = (prev.savedExams || []).map((e) =>
        e.id === examRecord.examId ? { ...e, lastScore: examRecord.autoScore, lastCompletedAt: examRecord.createdAt } : e
      );
      return {
        ...prev,
        examHistory: nextHistory,
        savedExams: nextSaved,
      };
    });
  }, []);

  const updateNotebookLmUrl = useCallback((lessonId, url) => {
    const cleaned = (url || '').trim();
    setAppState((prev) => ({
      ...prev,
      notebookLmUrls: {
        ...(prev.notebookLmUrls || {}),
        [lessonId]: cleaned || DEFAULT_NOTEBOOK_URLS[lessonId] || '',
      },
    }));
  }, []);

  const restoreDefaultNotebookUrls = useCallback(() => {
    setAppState((prev) => ({
      ...prev,
      notebookLmUrls: { ...DEFAULT_NOTEBOOK_URLS },
    }));
  }, []);

  const updatePreference = useCallback((key, val) => {
    setAppState((prev) => ({
      ...prev,
      preferences: {
        ...(prev.preferences || DEFAULT_STATE.preferences),
        [key]: val,
      },
    }));
  }, []);

  const toggleKnowledgeReviewed = useCallback((lessonId) => {
    setAppState((prev) => {
      const cur = prev.knowledgeProgress?.[lessonId];
      const next = { ...(prev.knowledgeProgress || {}) };
      if (cur?.reviewed) {
        next[lessonId] = { ...cur, reviewed: false };
      } else {
        next[lessonId] = { ...(cur || {}), reviewed: true, reviewedAt: new Date().toISOString() };
      }
      return { ...prev, knowledgeProgress: next };
    });
  }, []);

  const importBackup = useCallback((newState) => {
    setAppState(newState);
  }, []);

  const resetProgress = useCallback(() => {
    const fresh = JSON.parse(JSON.stringify(DEFAULT_STATE));
    setAppState(fresh);
  }, []);

  const questionMap = useMemo(() => {
    return Object.fromEntries(questions.map((q) => [q.id, q]));
  }, [questions]);

  const summaryStats = useMemo(() => {
    const totalQuestions = questions.length;
    const objectiveQuestions = questions.filter((q) => q.questionType !== 'essay');
    const essayQuestions = questions.filter((q) => q.questionType === 'essay');

    const calcSegment = (qList) => {
      const objList = qList.filter((q) => q.questionType !== 'essay');
      const esList = qList.filter((q) => q.questionType === 'essay');
      let doneObj = 0;
      let attempts = 0;
      let correct = 0;
      for (const q of objList) {
        const st = appState.questionStats?.[q.id];
        if (st && st.attempts > 0) {
          doneObj += 1;
          attempts += st.attempts;
          correct += st.correct || 0;
        }
      }
      let studiedEssays = 0;
      for (const q of esList) {
        if (appState.essayProgress?.[q.id]?.studied) studiedEssays += 1;
      }
      return {
        total: qList.length,
        objectiveTotal: objList.length,
        objectiveDone: doneObj,
        attempts,
        correct,
        wrong: Math.max(0, attempts - correct),
        accuracy: attempts > 0 ? Math.round((correct / attempts) * 100) : null,
        progressPct: objList.length > 0 ? Math.round((doneObj / objList.length) * 100) : 0,
        essayTotal: esList.length,
        essayStudied: studiedEssays,
      };
    };

    const overall = calcSegment(questions);
    const outlineStats = calcSegment(questions.filter((q) => q.section === 'outline'));
    const extensionStats = calcSegment(questions.filter((q) => q.section === 'extension'));
    const historyStats = calcSegment(questions.filter((q) => q.subject === 'history'));
    const geographyStats = calcSegment(questions.filter((q) => q.subject === 'geography'));

    const byLesson = {};
    for (const l of LESSONS) {
      byLesson[l.id] = {
        ...calcSegment(questions.filter((q) => q.lessonId === l.id)),
        theoryReviewed: Boolean(appState.knowledgeProgress?.[l.id]?.reviewed),
      };
    }

    const byType = {
      multiple_choice: calcSegment(questions.filter((q) => q.questionType === 'multiple_choice')),
      true_false: calcSegment(questions.filter((q) => q.questionType === 'true_false')),
      short_answer: calcSegment(questions.filter((q) => q.questionType === 'short_answer')),
      essay: {
        total: essayQuestions.length,
        studied: essayQuestions.filter((q) => appState.essayProgress?.[q.id]?.studied).length,
      },
    };

    const theoryReviewedCount = LESSONS.filter((l) => appState.knowledgeProgress?.[l.id]?.reviewed).length;
    const activeWrongCount = objectiveQuestions.filter((q) => {
      const w = appState.wrongBank?.[q.id];
      return w && !w.resolved;
    }).length;

    return {
      totalLessons: LESSONS.length,
      totalQuestions,
      totalObjectiveQuestions: objectiveQuestions.length,
      totalEssayQuestions: essayQuestions.length,
      attemptedCount: overall.objectiveDone,
      totalAttempts: overall.attempts,
      totalCorrect: overall.correct,
      totalWrong: overall.wrong,
      accuracy: overall.accuracy,
      essayStudiedCount: overall.essayStudied,
      theoryReviewedCount,
      outlineStats,
      extensionStats,
      historyStats,
      geographyStats,
      byLesson,
      byType,
      activeWrongCount,
    };
  }, [questions, appState.questionStats, appState.wrongBank, appState.essayProgress, appState.knowledgeProgress]);

  // Always auto-resolves to the extracted DOCX NotebookLM URL!
  const getNotebookUrl = useCallback(
    (lessonId) => {
      const custom = (appState.notebookLmUrls?.[lessonId] || '').trim();
      if (custom) return custom;
      const knItem = knowledge.find((k) => k.id === lessonId);
      if (knItem?.notebookLmUrl) return knItem.notebookLmUrl;
      return DEFAULT_NOTEBOOK_URLS[lessonId] || '';
    },
    [appState.notebookLmUrls, knowledge]
  );

  const openTheoryLesson = useCallback(
    (lessonId = null) => {
      runWithSessionGuard(() => {
        setSelectedKnowledgeLesson(lessonId);
        setActiveTabRaw('theory');
        setAppState((prev) => ({
          ...prev,
          lastStudyContext: { tab: 'theory', lessonId, updatedAt: new Date().toISOString() },
        }));
      });
    },
    [runWithSessionGuard]
  );

  const openOutlineSection = useCallback(
    (config = {}) => {
      runWithSessionGuard(() => {
        setOutlineLaunch({ ...config, _ts: Date.now() });
        setActiveTabRaw('outline');
        setAppState((prev) => ({
          ...prev,
          lastStudyContext: { tab: 'outline', ...config, updatedAt: new Date().toISOString() },
        }));
      });
    },
    [runWithSessionGuard]
  );

  const openExtensionSection = useCallback(
    (config = {}) => {
      runWithSessionGuard(() => {
        setExtensionLaunch({ ...config, _ts: Date.now() });
        setActiveTabRaw('extension');
        setAppState((prev) => ({
          ...prev,
          lastStudyContext: { tab: 'extension', ...config, updatedAt: new Date().toISOString() },
        }));
      });
    },
    [runWithSessionGuard]
  );

  const openStudyMode = useCallback(
    (config = {}) => {
      runWithSessionGuard(() => {
        setStudyLaunch({ ...config, _ts: Date.now() });
        setActiveTabRaw('study');
      });
    },
    [runWithSessionGuard]
  );

  const value = {
    questions,
    questionMap,
    knowledge,
    audit,
    loading,
    loadError,
    appState,
    summaryStats,
    toast,
    showToast,
    dismissToast: () => setToast(null),
    activeTab,
    setActiveTab,
    selectedKnowledgeLesson,
    setSelectedKnowledgeLesson,
    outlineLaunch,
    extensionLaunch,
    studyLaunch,
    unsavedSession,
    setUnsavedSession,
    pendingLeaveAction,
    confirmLeaveSession,
    cancelLeaveSession,
    recordAnswer,
    resolveWrongQuestion,
    toggleEssayStudied,
    addStudyTime,
    addActivity,
    saveGeneratedExam,
    saveExamResult,
    updateNotebookLmUrl,
    restoreDefaultNotebookUrls,
    updatePreference,
    toggleKnowledgeReviewed,
    importBackup,
    resetProgress,
    getNotebookUrl,
    openTheoryLesson,
    openOutlineSection,
    openExtensionSection,
    openStudyMode,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
