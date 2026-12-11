const STORAGE_KEY = 'web_lsdl9_kntt_state_v2';

// Extracted directly from TongHop_OnTapTrucQuan_LichSuDiaLi9_7Bai_KNTT.docx
export const DEFAULT_NOTEBOOK_URLS = {
  LS6: 'https://notebook.google.com/notebook/a5589b51-6567-46a0-89b9-63d3ce718aac',
  LS7: 'https://notebook.google.com/notebook/9db7f856-0508-4a71-b283-ff141ee66aef',
  LS8: 'https://notebook.google.com/notebook/d6dc9c7f-39e4-4815-a533-9d3421950c8e',
  LS9: 'https://notebook.google.com/notebook/e54b42ba-3e7c-4771-897b-f14f9aeeec4f',
  DL8: 'https://notebook.google.com/notebook/a7b72f3b-e692-4069-b72a-bf55391deb5d',
  DL10: 'https://notebook.google.com/notebook/c3113b0e-7d71-4ed2-9b5b-09efa058dd93',
  DL12: 'https://notebook.google.com/notebook/a7d02cea-49ba-47cf-8420-57807aad30bd',
};

export const DEFAULT_STATE = {
  questionStats: {},
  wrongBank: {},
  essayProgress: {},
  savedExams: [],
  examHistory: [],
  recentActivities: [],
  lastStudyContext: null,
  totalStudySeconds: 0,
  notebookLmUrls: { ...DEFAULT_NOTEBOOK_URLS },
  knowledgeProgress: {},
  // Accessibility & UX preferences
  preferences: {
    reducedMotion: 'system', // 'system' | 'always' | 'never'
    extremeSoundEnabled: false, // Default OFF per Section XII.7.B
    interactiveSfxEnabled: true, // Tactile UI sound effects on click / answer / complete
    hapticEnabled: true, // Mobile vibration feedback via navigator.vibrate
    soundtrackId: 'lofi_synth', // 'lofi_synth' | 'coffee_shop' | 'warm_evening' | 'forest_bonfire'
    soundtrackVolume: 0.35,
  },
};

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
    const parsed = JSON.parse(raw);

    // Ensure all 7 NotebookLM URLs fall back to the official extracted DOCX URLs if empty
    const mergedUrls = { ...DEFAULT_NOTEBOOK_URLS };
    if (parsed.notebookLmUrls && typeof parsed.notebookLmUrls === 'object') {
      for (const [k, v] of Object.entries(parsed.notebookLmUrls)) {
        if (v && String(v).trim() !== '') {
          mergedUrls[k] = String(v).trim();
        }
      }
    }

    return {
      ...DEFAULT_STATE,
      ...parsed,
      notebookLmUrls: mergedUrls,
      preferences: {
        ...DEFAULT_STATE.preferences,
        ...(parsed.preferences || {}),
      },
    };
  } catch {
    return JSON.parse(JSON.stringify(DEFAULT_STATE));
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Failed to save state to localStorage:', e);
  }
}

export function exportBackupJson(state) {
  const payload = {
    app: 'web-lich-su-va-dia-li-9',
    version: 2,
    exportedAt: new Date().toISOString(),
    data: state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SaoLuu_LichSu_DiaLi_9_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function validateBackupJson(text) {
  const parsed = JSON.parse(text);
  const data = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  if (!data || typeof data !== 'object' || !('questionStats' in data)) {
    throw new Error('Tệp sao lưu không đúng định dạng dữ liệu của hệ thống.');
  }
  const mergedUrls = { ...DEFAULT_NOTEBOOK_URLS };
  if (data.notebookLmUrls && typeof data.notebookLmUrls === 'object') {
    for (const [k, v] of Object.entries(data.notebookLmUrls)) {
      if (v && String(v).trim() !== '') mergedUrls[k] = String(v).trim();
    }
  }
  return {
    ...DEFAULT_STATE,
    ...data,
    notebookLmUrls: mergedUrls,
    preferences: {
      ...DEFAULT_STATE.preferences,
      ...(data.preferences || {}),
    },
  };
}
