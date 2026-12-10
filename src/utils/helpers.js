export const LESSONS = [
  {
    id: 'LS6',
    code: 'LS6',
    subject: 'history',
    subjectLabel: 'Lịch sử',
    title: 'Hoạt động của Nguyễn Ái Quốc và sự thành lập Đảng Cộng sản Việt Nam',
    shortTitle: 'Nguyễn Ái Quốc & Thành lập Đảng',
    sgkNote: 'Bài 6',
    hasExtensionBank: true,
  },
  {
    id: 'LS7',
    code: 'LS7',
    subject: 'history',
    subjectLabel: 'Lịch sử',
    title: 'Phong trào cách mạng Việt Nam thời kì 1930–1939',
    shortTitle: 'Phong trào cách mạng 1930–1939',
    sgkNote: 'Bài 7',
    hasExtensionBank: true,
  },
  {
    id: 'LS8',
    code: 'LS8',
    subject: 'history',
    subjectLabel: 'Lịch sử',
    title: 'Cách mạng tháng Tám năm 1945',
    shortTitle: 'Cách mạng tháng Tám 1945',
    sgkNote: 'Bài 8',
    hasExtensionBank: true,
  },
  {
    id: 'LS9',
    code: 'LS9',
    subject: 'history',
    subjectLabel: 'Lịch sử',
    title: 'Chiến tranh lạnh (1947–1989)',
    shortTitle: 'Chiến tranh lạnh (1947–1989)',
    sgkNote: 'Bài 9',
    hasExtensionBank: true,
  },
  {
    id: 'DL8',
    code: 'DL8',
    subject: 'geography',
    subjectLabel: 'Địa lí',
    title: 'Công nghiệp',
    shortTitle: 'Công nghiệp',
    sgkNote: 'Bài 8 (SGK: Bài 7)',
    hasExtensionBank: false,
  },
  {
    id: 'DL10',
    code: 'DL10',
    subject: 'geography',
    subjectLabel: 'Địa lí',
    title: 'Dịch vụ',
    shortTitle: 'Dịch vụ',
    sgkNote: 'Bài 10 (SGK: Bài 9)',
    hasExtensionBank: true,
  },
  {
    id: 'DL12',
    code: 'DL12',
    subject: 'geography',
    subjectLabel: 'Địa lí',
    title: 'Vùng Trung du và miền núi Bắc Bộ',
    shortTitle: 'Trung du & miền núi Bắc Bộ',
    sgkNote: 'Bài 12 (SGK: Bài 11)',
    hasExtensionBank: true,
  },
];

export const LESSON_MAP = Object.fromEntries(LESSONS.map((l) => [l.id, l]));

export const DIFFICULTY_LABELS = {
  nhan_biet: 'Nhận biết',
  thong_hieu: 'Thông hiểu',
  van_dung: 'Vận dụng',
  van_dung_cao: 'Vận dụng cao',
  ap_dung_thuc_tien: 'Áp dụng thực tiễn',
  mixed: 'Tổng hợp (4 mức độ)',
  unknown: 'Chưa phân loại',
};

export const EXTENSION_MC_LEVELS = [
  { id: 'nhan_biet', label: 'Nhận biết' },
  { id: 'thong_hieu', label: 'Thông hiểu' },
  { id: 'van_dung', label: 'Vận dụng' },
  { id: 'van_dung_cao', label: 'Vận dụng cao' },
];

export const EXTENSION_ESSAY_LEVELS = [
  { id: 'nhan_biet', label: 'Nhận biết', badgeVariant: 'sky' },
  { id: 'thong_hieu', label: 'Thông hiểu', badgeVariant: 'blue' },
  { id: 'van_dung', label: 'Vận dụng', badgeVariant: 'amber' },
  { id: 'ap_dung_thuc_tien', label: 'Áp dụng thực tiễn', badgeVariant: 'emerald' },
];

export const ESSAY_SKILL_LABELS = {
  trinh_bay: 'Trình bày / Hệ thống hóa',
  phan_tich: 'Phân tích',
  giai_thich: 'Giải thích',
  so_sanh: 'So sánh',
  danh_gia: 'Đánh giá / Phản biện',
  tinh_toan_bieu_do: 'Tính toán & Biểu đồ',
  tong_hop: 'Tổng hợp / Chứng minh',
  van_dung_thuc_te: 'Vận dụng thực tế',
};

export const QUESTION_TYPE_LABELS = {
  multiple_choice: 'Trắc nghiệm',
  true_false: 'Đúng / Sai',
  short_answer: 'Trả lời ngắn',
  essay: 'Tự luận',
};

export const SECTION_LABELS = {
  outline: 'Đề cương',
  extension: 'Mở rộng',
};

/** Remove Vietnamese diacritics for accent-insensitive search */
export function normalizeVi(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function formatDurationText(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  if (s === 0) return '0 phút';
  if (s < 60) return `${s} giây`;
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const remM = m % 60;
  if (h > 0) return `${h} giờ ${remM} phút`;
  return `${m} phút ${s % 60} giây`;
}

/** Check numeric or text short answer with Vietnamese comma/dot tolerance */
export function checkShortAnswer(userInput, expectedRaw) {
  if (userInput === null || userInput === undefined || expectedRaw === null || expectedRaw === undefined) {
    return false;
  }
  const rawU = String(userInput).trim();
  const rawE = String(expectedRaw).trim();
  if (!rawU || !rawE) return false;

  const cleanUser = rawU.replace(/%/g, '').replace(',', '.').replace(/\s+/g, '');
  const cleanExp = rawE.replace(/%/g, '').replace(',', '.').replace(/\s+/g, '');

  if (cleanUser.toLowerCase() === cleanExp.toLowerCase()) return true;
  if (normalizeVi(rawU) === normalizeVi(rawE)) return true;

  // Numeric comparison only if both entire cleaned strings are valid numbers
  if (/^-?\d+(\.\d+)?$/.test(cleanUser) && /^-?\d+(\.\d+)?$/.test(cleanExp)) {
    const uNum = parseFloat(cleanUser);
    const eNum = parseFloat(cleanExp);
    return Math.abs(uNum - eNum) <= 0.05;
  }
  return false;
}

/** Format date YYYYMMDD for file export naming */
export function formatDateCompact(dateInput = new Date()) {
  const d = new Date(dateInput);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}
