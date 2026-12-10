import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  ImageRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { formatDateCompact } from './helpers';

const FONT_NAME = 'Times New Roman';
const BASE_SIZE = 24; // 12pt in half-points
const SMALL_SIZE = 21; // 10.5pt

const THIN_BORDER = {
  top: { style: BorderStyle.SINGLE, size: 4, color: '64748B' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: '64748B' },
  left: { style: BorderStyle.SINGLE, size: 4, color: '64748B' },
  right: { style: BorderStyle.SINGLE, size: 4, color: '64748B' },
};

const NO_BORDER = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

async function loadImageBufferAndDimensions(relPath) {
  try {
    const url = `./${relPath.replace(/^\.?\//, '')}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    const ext = relPath.toLowerCase().endsWith('.jpg') || relPath.toLowerCase().endsWith('.jpeg') ? 'jpg' : 'png';

    // Measure image natural dimensions in browser
    const dims = await new Promise((resolve) => {
      const blob = new Blob([buf]);
      const objUrl = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || 420;
        const h = img.naturalHeight || 240;
        URL.revokeObjectURL(objUrl);
        resolve({ width: w, height: h });
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        resolve({ width: 420, height: 240 });
      };
      img.src = objUrl;
    });

    const maxW = 440;
    const maxH = 250;
    const ratio = Math.min(1, maxW / dims.width, maxH / dims.height);
    return {
      data: new Uint8Array(buf),
      type: ext,
      width: Math.max(120, Math.round(dims.width * ratio)),
      height: Math.max(80, Math.round(dims.height * ratio)),
    };
  } catch {
    return null;
  }
}

function pText(text, opts = {}) {
  const lines = String(text || '').split('\n');
  const runs = [];
  lines.forEach((ln, idx) => {
    if (idx > 0) runs.push(new TextRun({ break: 1 }));
    runs.push(
      new TextRun({
        text: ln,
        font: FONT_NAME,
        size: opts.size || BASE_SIZE,
        bold: Boolean(opts.bold),
        italics: Boolean(opts.italics),
        color: opts.color || '000000',
      })
    );
  });

  return new Paragraph({
    alignment: opts.alignment || AlignmentType.LEFT,
    spacing: {
      before: opts.before ?? 60,
      after: opts.after ?? 60,
      line: 276, // 1.15x line spacing
    },
    indent: opts.indent,
    keepNext: Boolean(opts.keepNext),
    children: runs,
  });
}

function buildDataTable(rows) {
  if (!rows || rows.length === 0) return null;
  const colCount = Math.max(1, rows[0].length);
  const colPct = Math.floor(100 / colCount);

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map((row, rIdx) => {
      const isHeader = rIdx === 0;
      return new TableRow({
        tableHeader: isHeader,
        cantSplit: true,
        children: row.map((cellTxt) => {
          return new TableCell({
            width: { size: colPct, type: WidthType.PERCENTAGE },
            borders: THIN_BORDER,
            shading: isHeader
              ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' }
              : undefined,
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [
              pText(cellTxt, {
                bold: isHeader,
                size: SMALL_SIZE,
                alignment: isHeader ? AlignmentType.CENTER : AlignmentType.LEFT,
                before: 20,
                after: 20,
              }),
            ],
          });
        }),
      });
    }),
  });
}

function buildExamHeaderBlock(exam, isAnswerDoc = false, activePartCount = 4) {
  const examCode = String(exam.examNumber || 1).padStart(2, '0');
  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 44, type: WidthType.PERCENTAGE },
            borders: NO_BORDER,
            children: [
              pText('TRƯỜNG THCS ............................', {
                bold: true,
                size: SMALL_SIZE,
                alignment: AlignmentType.CENTER,
                before: 0,
                after: 20,
              }),
              pText(`ĐỀ THI THỬ SỐ ${examCode}`, {
                bold: true,
                size: BASE_SIZE,
                alignment: AlignmentType.CENTER,
                before: 20,
                after: 20,
              }),
              pText(`(Đề gồm có 0${activePartCount} phần)`, {
                italics: true,
                size: SMALL_SIZE,
                alignment: AlignmentType.CENTER,
                before: 0,
                after: 40,
              }),
            ],
          }),
          new TableCell({
            width: { size: 56, type: WidthType.PERCENTAGE },
            borders: NO_BORDER,
            children: [
              pText(
                isAnswerDoc
                  ? 'ĐÁP ÁN VÀ HƯỚNG DẪN CHẤM ĐỀ THI THỬ'
                  : (exam.title || 'ĐỀ KIỂM TRA LỊCH SỬ VÀ ĐỊA LÍ 9').toUpperCase(),
                {
                  bold: true,
                  size: BASE_SIZE,
                  alignment: AlignmentType.CENTER,
                  before: 0,
                  after: 20,
                }
              ),
              pText('MÔN: LỊCH SỬ VÀ ĐỊA LÍ — LỚP 9 (KẾT NỐI TRI THỨC)', {
                bold: true,
                size: SMALL_SIZE,
                alignment: AlignmentType.CENTER,
                before: 20,
                after: 20,
              }),
              pText(
                `Thời gian làm bài: ${exam.durationMinutes || 45} phút (không kể thời gian phát đề)`,
                {
                  italics: true,
                  size: SMALL_SIZE,
                  alignment: AlignmentType.CENTER,
                  before: 0,
                  after: 40,
                }
              ),
            ],
          }),
        ],
      }),
    ],
  });

  const blocks = [headerTable];

  if (!isAnswerDoc) {
    blocks.push(
      new Paragraph({
        spacing: { before: 140, after: 160 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 6, color: '334155', space: 6 },
        },
        children: [
          new TextRun({
            text: 'Họ và tên học sinh: ...........................................................................   Lớp: ....................',
            font: FONT_NAME,
            size: BASE_SIZE,
            bold: true,
          }),
        ],
      })
    );
  } else {
    blocks.push(
      new Paragraph({
        spacing: { before: 100, after: 160 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 6, color: '334155', space: 6 },
        },
        children: [
          new TextRun({
            text: `Tài liệu đối chiếu đáp án và hướng dẫn chấm chính thức cho Đề số ${examCode}.`,
            font: FONT_NAME,
            size: SMALL_SIZE,
            italics: true,
          }),
        ],
      })
    );
  }

  return blocks;
}

async function appendStimulusTablesAndImages(children, q) {
  if (q.stimulus) {
    children.push(
      pText(q.stimulus, {
        italics: true,
        indent: { left: 280, right: 140 },
        before: 60,
        after: 40,
      })
    );
    if (q.stimulusSource) {
      children.push(
        pText(`(Nguồn: ${q.stimulusSource})`, {
          italics: true,
          size: SMALL_SIZE,
          alignment: AlignmentType.RIGHT,
          before: 0,
          after: 60,
        })
      );
    }
  }

  if (q.tables?.length) {
    for (const tblRows of q.tables) {
      const t = buildDataTable(tblRows);
      if (t) {
        children.push(t);
        if (q.stimulusSource && !q.stimulus) {
          children.push(
            pText(`(Nguồn số liệu: ${q.stimulusSource})`, {
              italics: true,
              size: SMALL_SIZE,
              alignment: AlignmentType.RIGHT,
              before: 20,
              after: 60,
            })
          );
        }
      }
    }
  }

  if (q.images?.length) {
    for (const imPath of q.images) {
      const imgObj = await loadImageBufferAndDimensions(imPath);
      if (imgObj) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 80, after: 80 },
            children: [
              new ImageRun({
                data: imgObj.data,
                type: imgObj.type,
                transformation: {
                  width: imgObj.width,
                  height: imgObj.height,
                },
              }),
            ],
          })
        );
      }
    }
  }
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * 1. Export Clean Exam Paper (.docx) WITHOUT answers, with writing space for Part III & Part IV.
 * Automatic filename: DeThi_LichSu_DiaLi_9_[Ngay]_[SoDe].docx
 */
export async function exportExamPaperDocx(exam, items) {
  const part1 = items.filter((q) => q.questionType === 'multiple_choice');
  const part2 = items.filter((q) => q.questionType === 'true_false');
  const part3 = items.filter((q) => q.questionType === 'short_answer');
  const part4 = items.filter((q) => q.questionType === 'essay');

  const ROMAN = ['I', 'II', 'III', 'IV'];
  const activeCount = [part1, part2, part3, part4].filter((arr) => arr.length > 0).length || 1;
  let partIdx = 0;

  const examCode = `De${String(exam.examNumber || 1).padStart(2, '0')}`;
  const dateStr = formatDateCompact(exam.createdAt || new Date());
  const filename = `DeThi_LichSu_DiaLi_9_${dateStr}_${examCode}.docx`;

  const children = [...buildExamHeaderBlock(exam, false, activeCount)];

  // PHẦN TRẮC NGHIỆM
  if (part1.length > 0) {
    const roman = ROMAN[partIdx++];
    children.push(
      pText(
        `PHẦN ${roman}. TRẮC NGHIỆM NHIỀU LỰA CHỌN (${part1.length} câu). Thí sinh chọn một phương án đúng nhất A, B, C hoặc D.`,
        { bold: true, before: 140, after: 80, keepNext: true }
      )
    );

    for (let i = 0; i < part1.length; i++) {
      const q = part1[i];
      children.push(
        new Paragraph({
          spacing: { before: 100, after: 40, line: 276 },
          keepNext: true,
          children: [
            new TextRun({ text: `Câu ${i + 1}. `, font: FONT_NAME, size: BASE_SIZE, bold: true }),
            new TextRun({ text: q.question, font: FONT_NAME, size: BASE_SIZE }),
          ],
        })
      );
      await appendStimulusTablesAndImages(children, q);

      for (const key of ['A', 'B', 'C', 'D']) {
        if (q.options?.[key]) {
          children.push(
            new Paragraph({
              spacing: { before: 20, after: 20, line: 276 },
              indent: { left: 280 },
              children: [
                new TextRun({ text: `${key}. `, font: FONT_NAME, size: BASE_SIZE, bold: true }),
                new TextRun({ text: q.options[key], font: FONT_NAME, size: BASE_SIZE }),
              ],
            })
          );
        }
      }
    }
  }

  // PHẦN ĐÚNG / SAI
  if (part2.length > 0) {
    const roman = ROMAN[partIdx++];
    children.push(
      pText(
        `PHẦN ${roman}. TRẮC NGHIỆM ĐÚNG / SAI (${part2.length} câu). Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn Đúng hoặc Sai.`,
        { bold: true, before: 200, after: 80, keepNext: true }
      )
    );

    for (let i = 0; i < part2.length; i++) {
      const q = part2[i];
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 40, line: 276 },
          keepNext: true,
          children: [
            new TextRun({ text: `Câu ${i + 1}. `, font: FONT_NAME, size: BASE_SIZE, bold: true }),
            new TextRun({
              text: 'Đọc tư liệu / bảng số liệu dưới đây và xác định Đúng hoặc Sai cho mỗi nhận định:',
              font: FONT_NAME,
              size: BASE_SIZE,
            }),
          ],
        })
      );
      await appendStimulusTablesAndImages(children, q);

      const stmtTableRows = [
        new TableRow({
          tableHeader: true,
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 76, type: WidthType.PERCENTAGE },
              borders: THIN_BORDER,
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' },
              margins: { top: 60, bottom: 60, left: 100, right: 100 },
              children: [pText('Nhận định', { bold: true, size: SMALL_SIZE, alignment: AlignmentType.CENTER })],
            }),
            new TableCell({
              width: { size: 12, type: WidthType.PERCENTAGE },
              borders: THIN_BORDER,
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' },
              margins: { top: 60, bottom: 60, left: 60, right: 60 },
              children: [pText('Đúng', { bold: true, size: SMALL_SIZE, alignment: AlignmentType.CENTER })],
            }),
            new TableCell({
              width: { size: 12, type: WidthType.PERCENTAGE },
              borders: THIN_BORDER,
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' },
              margins: { top: 60, bottom: 60, left: 60, right: 60 },
              children: [pText('Sai', { bold: true, size: SMALL_SIZE, alignment: AlignmentType.CENTER })],
            }),
          ],
        }),
        ...q.statements.map(
          (st) =>
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 76, type: WidthType.PERCENTAGE },
                  borders: THIN_BORDER,
                  margins: { top: 60, bottom: 60, left: 100, right: 100 },
                  children: [pText(`${st.key}) ${st.text}`, { size: BASE_SIZE, before: 20, after: 20 })],
                }),
                new TableCell({
                  width: { size: 12, type: WidthType.PERCENTAGE },
                  borders: THIN_BORDER,
                  children: [pText('☐', { alignment: AlignmentType.CENTER, before: 20, after: 20 })],
                }),
                new TableCell({
                  width: { size: 12, type: WidthType.PERCENTAGE },
                  borders: THIN_BORDER,
                  children: [pText('☐', { alignment: AlignmentType.CENTER, before: 20, after: 20 })],
                }),
              ],
            })
        ),
      ];

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: stmtTableRows,
        })
      );
    }
  }

  // PHẦN TRẢ LỜI NGẮN (4 ý a1, a2, b1, b2 mỗi bộ)
  if (part3.length > 0) {
    const roman = ROMAN[partIdx++];
    children.push(
      pText(
        `PHẦN ${roman}. TRẮC NGHIỆM TRẢ LỜI NGẮN (${part3.length} câu). Thí sinh điền cụm từ ngắn gọn (a1, a2) và tính toán ghi kết quả đúng đơn vị, quy tắc làm tròn (b1, b2).`,
        { bold: true, before: 200, after: 80, keepNext: true }
      )
    );

    for (let i = 0; i < part3.length; i++) {
      const q = part3[i];
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 40, line: 276 },
          keepNext: true,
          children: [
            new TextRun({ text: `Câu ${i + 1}. `, font: FONT_NAME, size: BASE_SIZE, bold: true }),
            new TextRun({
              text: q.title ? `Cho bảng số liệu: ${q.title}` : q.question,
              font: FONT_NAME,
              size: BASE_SIZE,
            }),
          ],
        })
      );
      await appendStimulusTablesAndImages(children, q);

      if (q.subItems) {
        if (q.partAHeader) {
          children.push(pText(q.partAHeader, { bold: true, before: 40, after: 20 }));
        }
        children.push(
          pText(
            `- Ý a1: ${q.subItems.a1.prompt}  → Trả lời ngắn: ......................................................`,
            { indent: { left: 200 }, before: 20, after: 20 }
          )
        );
        children.push(
          pText(
            `- Ý a2: ${q.subItems.a2.prompt}  → Trả lời ngắn: ......................................................`,
            { indent: { left: 200 }, before: 20, after: 40 }
          )
        );
        if (q.partBHeader) {
          children.push(pText(q.partBHeader, { bold: true, before: 40, after: 20 }));
        }
        children.push(
          pText(
            `- Ý b1: ${q.subItems.b1.prompt}  → Trả lời: .......................... ${
              q.subItems.b1.unit ? `(${q.subItems.b1.unit})` : ''
            }`,
            { indent: { left: 200 }, before: 20, after: 20 }
          )
        );
        children.push(
          pText(
            `- Ý b2: ${q.subItems.b2.prompt}  → Trả lời: .......................... ${
              q.subItems.b2.unit ? `(${q.subItems.b2.unit})` : ''
            }`,
            { indent: { left: 200 }, before: 20, after: 100 }
          )
        );
      } else {
        children.push(
          pText(
            `Đáp số: ............................................. ${q.unit ? `(Đơn vị: ${q.unit})` : ''}`,
            { bold: true, before: 40, after: 100 }
          )
        );
      }
    }
  }

  // PHẦN TỰ LUẬN (Kèm dòng kẻ chấm để học sinh viết bài trên giấy)
  if (part4.length > 0) {
    const roman = ROMAN[partIdx++];
    children.push(
      pText(
        `PHẦN ${roman}. TỰ LUẬN (${part4.length} câu). Thí sinh trình bày bài làm vào phần giấy kẻ dưới mỗi câu hỏi.`,
        { bold: true, before: 200, after: 80, keepNext: true }
      )
    );

    const DOTTED_LINE =
      '......................................................................................................................................................................';

    for (let i = 0; i < part4.length; i++) {
      const q = part4[i];
      const scoreTag = q.maxScore ? ` (${q.maxScore} điểm)` : '';
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 40, line: 276 },
          keepNext: true,
          children: [
            new TextRun({
              text: `Câu ${i + 1}${scoreTag}. `,
              font: FONT_NAME,
              size: BASE_SIZE,
              bold: true,
            }),
            new TextRun({ text: q.question, font: FONT_NAME, size: BASE_SIZE }),
          ],
        })
      );
      await appendStimulusTablesAndImages(children, q);

      children.push(pText('Bài làm:', { bold: true, italics: true, before: 60, after: 20 }));
      for (let ln = 0; ln < 9; ln++) {
        children.push(pText(DOTTED_LINE, { color: '64748B', before: 50, after: 50 }));
      }
    }
  }

  children.push(
    pText('—————— HẾT ——————', {
      bold: true,
      alignment: AlignmentType.CENTER,
      before: 220,
      after: 60,
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // Standard A4 in twips
            margin: { top: 1134, bottom: 1134, left: 1418, right: 1134 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${exam.title || 'Đề thi thử Lịch sử & Địa lí 9'} — Mã đề: ${examCode}`,
                    font: FONT_NAME,
                    size: 18,
                    italics: true,
                    color: '64748B',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: 'WEB LỊCH SỬ VÀ ĐỊA LÍ 9 • Trang ', font: FONT_NAME, size: 18, color: '64748B' }),
                  new TextRun({ children: [PageNumber.CURRENT], font: FONT_NAME, size: 18, color: '64748B' }),
                  new TextRun({ text: ' / ', font: FONT_NAME, size: 18, color: '64748B' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT_NAME, size: 18, color: '64748B' }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, filename);
  return filename;
}

/**
 * 2. Export Separate Answer Key & Scoring Rubric (.docx)
 * Filename: DeThi_LichSu_DiaLi_9_[Ngay]_[SoDe]_DapAn_HDC.docx
 */
export async function exportAnswerKeyDocx(exam, items) {
  const part1 = items.filter((q) => q.questionType === 'multiple_choice');
  const part2 = items.filter((q) => q.questionType === 'true_false');
  const part3 = items.filter((q) => q.questionType === 'short_answer');
  const part4 = items.filter((q) => q.questionType === 'essay');

  const examCode = `De${String(exam.examNumber || 1).padStart(2, '0')}`;
  const dateStr = formatDateCompact(exam.createdAt || new Date());
  const filename = `DeThi_LichSu_DiaLi_9_${dateStr}_${examCode}_DapAn_HDC.docx`;

  const ROMAN = ['I', 'II', 'III', 'IV'];
  const activeCount = [part1, part2, part3, part4].filter((arr) => arr.length > 0).length || 1;
  let partIdx = 0;

  const children = [...buildExamHeaderBlock(exam, true, activeCount)];

  // PHẦN TRẮC NGHIỆM
  if (part1.length > 0) {
    const roman = ROMAN[partIdx++];
    children.push(
      pText(`PHẦN ${roman}. ĐÁP ÁN TRẮC NGHIỆM NHIỀU LỰA CHỌN (${part1.length} câu)`, {
        bold: true,
        before: 140,
        after: 80,
      })
    );
    const mcRows = [
      ['Câu', 'Mã bài', 'Đáp án', 'Giải thích / Nguồn'],
      ...part1.map((q, idx) => [
        `Câu ${idx + 1}`,
        q.lessonId,
        q.answer || '—',
        q.explanation || `Trích từ ${q.sourceFile}`,
      ]),
    ];
    children.push(buildDataTable(mcRows));
  }

  // PHẦN ĐÚNG / SAI
  if (part2.length > 0) {
    const roman = ROMAN[partIdx++];
    children.push(
      pText(`PHẦN ${roman}. ĐÁP ÁN VÀ GIẢI THÍCH ĐÚNG / SAI (${part2.length} câu)`, {
        bold: true,
        before: 180,
        after: 80,
      })
    );
    for (let i = 0; i < part2.length; i++) {
      const q = part2[i];
      children.push(
        pText(`Câu ${i + 1} (${q.lessonId} — Nguồn: ${q.sourceFile}):`, {
          bold: true,
          before: 80,
          after: 40,
        })
      );
      const tfRows = [
        ['Ý', 'Đáp án', 'Giải thích chi tiết'],
        ...q.statements.map((st) => [
          `${st.key})`,
          st.answer ? 'Đúng' : 'Sai',
          st.explanation || 'Theo nội dung ngữ liệu và kiến thức bài học.',
        ]),
      ];
      children.push(buildDataTable(tfRows));
    }
  }

  // PHẦN TRẢ LỜI NGẮN
  if (part3.length > 0) {
    const roman = ROMAN[partIdx++];
    children.push(
      pText(`PHẦN ${roman}. ĐÁP ÁN VÀ LỜI GIẢI TRẢ LỜI NGẮN (${part3.length} câu)`, {
        bold: true,
        before: 180,
        after: 80,
      })
    );
    for (let i = 0; i < part3.length; i++) {
      const q = part3[i];
      children.push(
        pText(`Câu ${i + 1} (${q.title || q.id}):`, { bold: true, before: 80, after: 40 })
      );
      if (q.subItems) {
        const saRows = [
          ['Ý', 'Đáp án trả lời ngắn', 'Đơn vị', 'Giải thích đối chiếu & Công thức tính'],
          ...['a1', 'a2', 'b1', 'b2'].map((k) => {
            const si = q.subItems[k];
            return [k, si.answer || '—', si.unit || 'Cụm từ', si.explanation || ''];
          }),
        ];
        children.push(buildDataTable(saRows));
      } else {
        children.push(pText(`Đáp án: ${q.answer} — ${q.explanation || ''}`));
      }
    }
  }

  // PHẦN TỰ LUẬN
  if (part4.length > 0) {
    const roman = ROMAN[partIdx++];
    children.push(
      pText(`PHẦN ${roman}. ĐÁP ÁN MẪU VÀ HƯỚNG DẪN CHẤM TỰ LUẬN (${part4.length} câu)`, {
        bold: true,
        before: 180,
        after: 80,
      })
    );
    for (let i = 0; i < part4.length; i++) {
      const q = part4[i];
      children.push(
        pText(
          `Câu ${i + 1} (${q.lessonId}${q.maxScore ? ` — ${q.maxScore} điểm` : ''} — Nguồn: ${q.sourceFile}): ${q.question}`,
          { bold: true, before: 100, after: 40 }
        )
      );
      if (q.rubric && q.rubric.length > 0) {
        const rubRows = [
          ['Ý / Thang điểm', 'Nội dung cần đạt / Tiêu chí chấm'],
          ...q.rubric.map((r, ri) => [r.score ? `${r.score}` : `Ý ${ri + 1}`, r.content]),
        ];
        children.push(buildDataTable(rubRows));
      } else {
        children.push(pText(q.answer || 'Tài liệu gốc chưa cung cấp đáp án mẫu.', { before: 40, after: 80 }));
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1134, bottom: 1134, left: 1418, right: 1134 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: 'ĐÁP ÁN & HDC • Trang ', font: FONT_NAME, size: 18, color: '64748B' }),
                  new TextRun({ children: [PageNumber.CURRENT], font: FONT_NAME, size: 18, color: '64748B' }),
                  new TextRun({ text: ' / ', font: FONT_NAME, size: 18, color: '64748B' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT_NAME, size: 18, color: '64748B' }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, filename);
  return filename;
}
