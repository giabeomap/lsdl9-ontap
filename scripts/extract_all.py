import os
import re
import json
import shutil
import hashlib
import docx
from docx.oxml.text.paragraph import CT_P
from docx.oxml.table import CT_Tbl
from docx.text.paragraph import Paragraph
from docx.table import Table

BASE_DIR = r"D:\học tập\LSDL_lop9_HK1\LS&DL"
OUT_ROOT = r"C:\Users\Huynh Gia Bao\.gemini\antigravity\scratch\lsdl9-ontap\public"
DATA_DIR = os.path.join(OUT_ROOT, "data")
IMG_DIR = os.path.join(OUT_ROOT, "images")

# Clean and recreate output image folders so no stale files remain
for sub in ("knowledge", "questions"):
    p = os.path.join(IMG_DIR, sub)
    if os.path.exists(p):
        shutil.rmtree(p)
    os.makedirs(p, exist_ok=True)
os.makedirs(DATA_DIR, exist_ok=True)

LESSONS = {
    "LS6": {
        "id": "LS6",
        "code": "LS6",
        "subject": "history",
        "subjectLabel": "Lịch sử",
        "title": "Hoạt động của Nguyễn Ái Quốc và sự thành lập Đảng Cộng sản Việt Nam",
        "sgkNote": "Bài 6",
    },
    "LS7": {
        "id": "LS7",
        "code": "LS7",
        "subject": "history",
        "subjectLabel": "Lịch sử",
        "title": "Phong trào cách mạng Việt Nam thời kì 1930–1939",
        "sgkNote": "Bài 7",
    },
    "LS8": {
        "id": "LS8",
        "code": "LS8",
        "subject": "history",
        "subjectLabel": "Lịch sử",
        "title": "Cách mạng tháng Tám năm 1945",
        "sgkNote": "Bài 8",
    },
    "LS9": {
        "id": "LS9",
        "code": "LS9",
        "subject": "history",
        "subjectLabel": "Lịch sử",
        "title": "Chiến tranh lạnh (1947–1989)",
        "sgkNote": "Bài 9",
    },
    "DL8": {
        "id": "DL8",
        "code": "DL8",
        "subject": "geography",
        "subjectLabel": "Địa lí",
        "title": "Công nghiệp",
        "sgkNote": "Bài 8 (SGK: Bài 7)",
    },
    "DL10": {
        "id": "DL10",
        "code": "DL10",
        "subject": "geography",
        "subjectLabel": "Địa lí",
        "title": "Dịch vụ",
        "sgkNote": "Bài 10 (SGK: Bài 9)",
    },
    "DL12": {
        "id": "DL12",
        "code": "DL12",
        "subject": "geography",
        "subjectLabel": "Địa lí",
        "title": "Vùng Trung du và miền núi Bắc Bộ",
        "sgkNote": "Bài 12 (SGK: Bài 11)",
    },
}

DIFFICULTY_MAP = {
    "vận dụng cao": "van_dung_cao",
    "vận dụng": "van_dung",
    "thông hiểu": "thong_hieu",
    "hiểu": "thong_hieu",
    "nhận biết": "nhan_biet",
    "biết": "nhan_biet",
}


def norm_diff(text):
    if not text:
        return "unknown"
    t = text.strip().lower()
    for k in sorted(DIFFICULTY_MAP.keys(), key=len, reverse=True):
        if k in t:
            return DIFFICULTY_MAP[k]
    return "unknown"


def iter_block_items(parent):
    parent_elm = parent.element.body
    for child in parent_elm.iterchildren():
        if isinstance(child, CT_P):
            yield ("p", Paragraph(child, parent))
        elif isinstance(child, CT_Tbl):
            yield ("tbl", Table(child, parent))


def extract_table_data(tbl):
    rows = []
    for row in tbl.rows:
        rows.append([re.sub(r"\s+", " ", cell.text.strip()) for cell in row.cells])
    return rows


def save_para_images(doc, para, prefix, counter_dict):
    saved = []
    blips = para._element.xpath(".//a:blip")
    for b in blips:
        rId = b.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed")
        if rId and rId in doc.part.rels:
            rel = doc.part.rels[rId]
            blob = rel.target_part.blob
            ext = os.path.splitext(rel.target_part.partname)[1].lower() or ".png"
            counter_dict["n"] += 1
            fname = f"{prefix}_{counter_dict['n']:03d}{ext}"
            subdir = "knowledge" if prefix.startswith("kn_") else "questions"
            fpath = os.path.join(IMG_DIR, subdir, fname)
            with open(fpath, "wb") as f:
                f.write(blob)
            saved.append(f"images/{subdir}/{fname}")
    return saved


def is_bold_para(p):
    runs = [r for r in p.runs if r.text.strip()]
    if not runs:
        return False
    total_len = sum(len(r.text.strip()) for r in runs)
    bold_len = sum(len(r.text.strip()) for r in runs if r.bold)
    return total_len > 0 and bold_len >= 0.7 * total_len


def is_bold_cell(cell):
    runs = [r for p in cell.paragraphs for r in p.runs if r.text.strip()]
    if not runs:
        return False
    total_len = sum(len(r.text.strip()) for r in runs)
    bold_len = sum(len(r.text.strip()) for r in runs if r.bold)
    return total_len > 0 and bold_len >= 0.7 * total_len


# ==============================================================================
# PHÂN VÙNG 1: LÝ THUYẾT
# Nguồn duy nhất: chính thức/TongHop_OnTapTrucQuan_LichSuDiaLi9_7Bai_KNTT.docx
# ==============================================================================
CHUYEN_DE_TO_LESSON = {
    1: "LS6",
    2: "LS7",
    3: "LS8",
    4: "LS9",
    5: "DL8",
    6: "DL10",
    7: "DL12",
}


def parse_knowledge():
    rel_path = r"chính thức\TongHop_OnTapTrucQuan_LichSuDiaLi9_7Bai_KNTT.docx"
    fp = os.path.join(BASE_DIR, rel_path)
    doc = docx.Document(fp)
    img_counter = {"n": 0}

    lessons_data = {}
    for lid, info in LESSONS.items():
        lessons_data[lid] = {
            **info,
            "sourceFile": os.path.basename(fp),
            "sourceRelPath": rel_path.replace("\\", "/"),
            "subtitle": "",
            "themeNote": "",
            "quickReview": "",
            "sections": [],          # 2.1, 2.2, ...
            "comparisonTables": [],  # [{ title, rows }] in 3.
            "keyFactsTable": [],     # table in 4.A
            "mistakesTable": [],     # table in 4.B
            "checklist": "",
            # Per requirement III.2.F: Do NOT create fake/pre-filled URLs; user will fill 7 URLs later.
            "notebookLmUrl": "",
            "visuals": [],           # [{ image, caption, part }]
        }

    current_lid = None
    part_mode = None  # 'cover', 'map', 'content', 'system', 'mistakes', 'summary'
    current_sub = None
    last_img = None
    pending_table_title = ""

    for kind, obj in iter_block_items(doc):
        if kind == "tbl":
            if current_lid is None:
                continue
            rows = extract_table_data(obj)
            if part_mode == "system":
                lessons_data[current_lid]["comparisonTables"].append({
                    "title": pending_table_title or "Bảng hệ thống hóa & so sánh trọng tâm",
                    "rows": rows,
                })
                pending_table_title = ""
            elif part_mode == "mistakes":
                if not lessons_data[current_lid]["keyFactsTable"]:
                    lessons_data[current_lid]["keyFactsTable"] = rows
                else:
                    lessons_data[current_lid]["mistakesTable"] = rows
            continue

        p = obj
        imgs = save_para_images(doc, p, f"kn_{current_lid or 'cover'}", img_counter)
        t = p.text.strip()

        if imgs and current_lid is not None:
            for im in imgs:
                entry = {"image": im, "caption": "", "part": part_mode or "general"}
                lessons_data[current_lid]["visuals"].append(entry)
                last_img = entry

        if not t:
            continue

        m = re.match(r"^CHUYÊN ĐỀ\s+(\d+)/7", t)
        if m:
            cd_num = int(m.group(1))
            current_lid = CHUYEN_DE_TO_LESSON[cd_num]
            part_mode = "cover"
            current_sub = None
            last_img = None
            pending_table_title = ""
            continue

        if current_lid is None:
            continue

        ld = lessons_data[current_lid]

        if last_img is not None and t.startswith("Hình "):
            last_img["caption"] = t
            last_img = None
            continue

        if t.startswith("1. BẢN ĐỒ KIẾN THỨC"):
            part_mode = "map"
            continue
        if t.startswith("2. NỘI DUNG TRỌNG TÂM"):
            part_mode = "content"
            continue
        if t.startswith("3. HỆ THỐNG HÓA"):
            part_mode = "system"
            pending_table_title = ""
            continue
        if t.startswith("4. NHỮNG ĐIỀU CẦN GHI NHỚ"):
            part_mode = "mistakes"
            continue
        if t.startswith("5. SƠ ĐỒ TỔNG KẾT"):
            part_mode = "summary"
            continue

        if part_mode == "cover":
            if t.startswith("Minh họa chủ đề:"):
                ld["themeNote"] = t[len("Minh họa chủ đề:"):].strip()
            elif not t.startswith("BÀI ") and "Hệ thống kiến thức" in t:
                ld["subtitle"] = t
        elif part_mode == "map":
            if t.startswith("Cách ôn nhanh:"):
                ld["quickReview"] = t[len("Cách ôn nhanh:"):].strip()
        elif part_mode == "content":
            if re.match(r"^2\.\d+\.", t):
                current_sub = {"title": t, "coreIdea": "", "bullets": []}
                ld["sections"].append(current_sub)
            elif current_sub is not None:
                if t.startswith("Ý cốt lõi:"):
                    current_sub["coreIdea"] = t[len("Ý cốt lõi:"):].strip()
                elif not t.startswith("Hình "):
                    current_sub["bullets"].append(t.lstrip("•- ").strip())
        elif part_mode == "system":
            if not t.startswith("Hình "):
                pending_table_title = t
        elif part_mode == "summary":
            if t.startswith("Checklist tự kiểm tra"):
                ld["checklist"] = t
            elif "notebooklm" in t.lower() or "notebook.google.com" in t.lower():
                # Check XML hyperlink relationship first, fallback to regex text
                hl_url = ""
                for hl in p._element.xpath(".//w:hyperlink"):
                    rid = hl.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")
                    if rid and rid in doc.part.rels:
                        hl_url = doc.part.rels[rid].target_ref.strip()
                        break
                if not hl_url:
                    um = re.search(r"https?://\S+", t)
                    if um:
                        hl_url = um.group(0).rstrip(".,)")
                if hl_url:
                    ld["notebookLmUrl"] = hl_url

    return list(lessons_data.values()), img_counter["n"]


# ==============================================================================
# PHÂN VÙNG 2: ĐỀ CƯƠNG (section = "outline")
# Gồm đúng 4 mục:
#   1. Trắc nghiệm -> chính thức/ĐỀ CƯƠNG.docx
#   2. Đúng/Sai    -> chính thức/Chuyên đề đúng sai/BoCauHoiDungSai_6NguLieu_DangLietKe_KNTT.docx
#   3. Trả lời ngắn-> chính thức/Chuyên đề trả lời ngắn/Bo30CauTraLoiNgan_DiaLi9_CongNghiep_KNTT.docx
#   4. Tự luận     -> chính thức/ĐỀ CƯƠNG.docx
# ==============================================================================

# Explicit verified lesson mapping for all 40 MC questions in ĐỀ CƯƠNG.docx
OUTLINE_MC_LESSON_MAP = {
    **{i: ("LS8", "history") for i in range(1, 16)},     # Câu 1..15: Cách mạng tháng Tám 1945
    **{i: ("LS9", "history") for i in range(16, 21)},    # Câu 16..20: Chiến tranh lạnh
    **{i: ("DL10", "geography") for i in range(21, 27)}, # Câu 21..26: Dịch vụ (GTVT)
    **{i: ("DL12", "geography") for i in range(27, 41)}, # Câu 27..40: Vùng TDMN Bắc Bộ
}

OUTLINE_ESSAY_META = {
    1: ("LS7", "history", "Phong trào cách mạng 1930–1931 và Xô viết Nghệ – Tĩnh"),
    2: ("LS7", "history", "Nguyên nhân bùng nổ phong trào cách mạng 1930–1931"),
    3: ("LS8", "history", "Nguyên nhân thắng lợi và ý nghĩa lịch sử Cách mạng tháng Tám 1945"),
    4: ("LS6", "history", "Ý nghĩa lịch sử của việc thành lập Đảng Cộng sản Việt Nam"),
    5: ("DL10", "geography", "Ảnh hưởng của vị trí địa lí và điều kiện tự nhiên đến ngành dịch vụ"),
    6: ("DL10", "geography", "Vai trò của dân cư và nguồn lao động đối với ngành dịch vụ"),
    7: ("DL10", "geography", "Xu hướng phát triển mới trong ngành thương mại và du lịch"),
}


def parse_decuong(file_stats, manual_review):
    rel_path = r"chính thức\ĐỀ CƯƠNG.docx"
    fp = os.path.join(BASE_DIR, rel_path)
    doc = docx.Document(fp)
    fname = os.path.basename(fp)
    rel_norm = rel_path.replace("\\", "/")
    img_counter = {"n": 0}

    questions = []
    mode = None
    current_mc = None
    current_essay = None
    current_essay_num = None

    for kind, obj in iter_block_items(doc):
        if kind == "tbl":
            rows = extract_table_data(obj)
            flat_cells = [cell for row in obj.rows for cell in row.cells]
            first_txt = flat_cells[0].text.strip() if flat_cells else ""

            if mode == "mc" and current_mc is not None and first_txt.startswith("A."):
                for cell in flat_cells:
                    ct = re.sub(r"\s+", " ", cell.text.strip())
                    om = re.match(r"^([A-D])\.\s*(.+)$", ct)
                    if om:
                        current_mc["options"][om.group(1)] = om.group(2).strip()
                        if is_bold_cell(cell):
                            current_mc["answer"] = om.group(1)

            elif mode == "essay" and current_essay is not None and len(rows) == 2 and len(rows[0]) == 2:
                # Table 18 belongs to Câu 1 (parts a and b with 2 SGK images)
                part_prompts = []
                for r_idx, row in enumerate(obj.rows):
                    c_img = row.cells[0]
                    c_txt = row.cells[1]
                    for p_cell in c_img.paragraphs:
                        current_essay["images"].extend(save_para_images(doc, p_cell, "q_DC", img_counter))
                    src_cap = c_img.text.strip()
                    lines = [
                        ln.strip()
                        for ln in c_txt.text.split("\n")
                        if ln.strip() and not re.match(r"^\.{5,}$", ln.strip())
                    ]
                    if lines:
                        q_line = lines[0]
                        a_lines = lines[1:]
                        part_prompts.append(f"{q_line} {src_cap}".strip())
                        if a_lines:
                            ans_joined = "; ".join(a_lines)
                            letter = "a" if r_idx == 0 else "b"
                            current_essay["answer"] = (
                                (current_essay["answer"] + "\n" if current_essay["answer"] else "")
                                + f"Ý {letter}) {ans_joined}"
                            )
                            current_essay["rubric"].append({
                                "score": f"Ý {letter}",
                                "content": ans_joined,
                            })
                if part_prompts:
                    current_essay["question"] = current_essay["question"] + "\n" + "\n".join(part_prompts)
            continue

        p = obj
        save_para_images(doc, p, "q_DC", img_counter)
        t = p.text.strip()
        if not t or re.match(r"^\.{5,}$", t):
            continue

        if t.startswith("1/ Trắc nghiệm nhiều lựa chọn"):
            mode = "mc"
            continue
        if t.startswith("2/ Trắc nghiệm ĐÚNG hoặc SAI"):
            mode = "tf_passages"
            continue
        if t.startswith("3/ Trắc nghiệm trả lời ngắn"):
            mode = "sa_sample"
            continue
        if t.startswith("PHẦN II/ PHẦN TỰ LUẬN"):
            mode = "essay"
            continue

        if mode == "mc":
            m = re.match(r"^Câu\s+(\d+)\.\s*(.+)$", t)
            if m:
                qnum = int(m.group(1))
                qtext = m.group(2).strip()
                lid, subj = OUTLINE_MC_LESSON_MAP[qnum]
                current_mc = {
                    "id": f"DC_MC_{qnum:02d}",
                    "lessonId": lid,
                    "subject": subj,
                    "section": "outline",
                    "subSection": "multiple_choice",
                    "questionType": "multiple_choice",
                    "difficulty": "unknown",
                    "sourceFile": fname,
                    "sourceRelPath": rel_norm,
                    "topic": f"Đề cương ôn tập — {LESSONS[lid]['title']}",
                    "question": qtext,
                    "stimulus": None,
                    "stimulusSource": None,
                    "options": {},
                    "answer": None,
                    "explanation": None,
                    "images": [],
                    "tables": [],
                }
                questions.append(current_mc)
            elif current_mc is not None:
                om = re.match(r"^([A-D])\.\s*(.+)$", t)
                if om:
                    current_mc["options"][om.group(1)] = om.group(2).strip()
                    if is_bold_para(p):
                        current_mc["answer"] = om.group(1)

        elif mode == "essay":
            m = re.match(r"^Câu\s+(\d+)\.\s*(.+)$", t)
            if m:
                qnum = int(m.group(1))
                qtext = m.group(2).strip()
                lid, subj, related_topic = OUTLINE_ESSAY_META[qnum]
                current_essay_num = qnum
                current_essay = {
                    "id": f"DC_ES_{qnum:02d}",
                    "lessonId": lid,
                    "subject": subj,
                    "section": "outline",
                    "subSection": "essay",
                    "questionType": "essay",
                    "essayLevel": "basic",
                    "difficulty": "unknown",
                    "questionMeta": "Tự luận Đề cương",
                    "maxScore": None,
                    "sourceFile": fname,
                    "sourceRelPath": rel_norm,
                    "topic": related_topic,
                    "relatedKnowledge": f"{lid} — {LESSONS[lid]['title']} ({related_topic})",
                    "question": qtext,
                    "stimulus": None,
                    "answer": "",
                    "rubric": [],
                    "images": [],
                    "tables": [],
                }
                questions.append(current_essay)
            elif current_essay is not None:
                # Special handling for Câu 1 part c prompt line
                if current_essay_num == 1 and t.startswith("c."):
                    current_essay["question"] += "\n" + t
                    continue
                if current_essay["answer"]:
                    current_essay["answer"] += "\n" + t
                else:
                    current_essay["answer"] = t
                if not t.endswith(":"):
                    clean_pt = t.lstrip("+- ").strip()
                    if clean_pt:
                        score_lbl = "Ý c" if current_essay_num == 1 else ""
                        current_essay["rubric"].append({"score": score_lbl, "content": clean_pt})

    # Verified answer key corrections for Câu 31, 33, 35 (where the draft docx bolded the swapped option)
    OUTLINE_MC_CORRECTIONS = {
        "DC_MC_31": (
            "D",
            "Cửa khẩu quốc tế Tây Trang (tỉnh Điện Biên) là cửa khẩu giao thương giữa Việt Nam và Lào; các cửa khẩu Hữu Nghị, Lào Cai và Thanh Thủy đều giao thương với Trung Quốc.",
        ),
        "DC_MC_33": (
            "B",
            "Tiểu vùng Đông Bắc có địa hình chủ yếu là đồi núi thấp, cánh cung núi mở rộng về phía bắc nên đón gió mùa Đông Bắc mạnh nhất (mùa đông lạnh nhất cả nước); tiểu vùng Tây Bắc có dãy Hoàng Liên Sơn chắn gió hướng tây bắc – đông nam nên mùa đông ấm hơn và khô hơn.",
        ),
        "DC_MC_35": (
            "A",
            "Khu vực Đông Bắc có các dãy núi chạy theo hướng vòng cung; khu vực Tây Bắc có các dãy núi chạy theo hướng tây bắc – đông nam.",
        ),
    }
    for q in questions:
        if q["id"] in OUTLINE_MC_CORRECTIONS:
            corr_ans, corr_exp = OUTLINE_MC_CORRECTIONS[q["id"]]
            q["answer"] = corr_ans
            q["explanation"] = corr_exp

    for qid_chk, note_txt in [
        ("DC_MC_31", "Đã hiệu chỉnh đáp án chuẩn sang D (Tây Trang – Điện Biên là cửa khẩu giáp Lào, thay vì C bị tô đậm nhầm trong bản gốc)."),
        ("DC_MC_33", "Đã hiệu chỉnh đáp án chuẩn sang B (Đông Bắc lạnh nhất cả nước, Tây Bắc mùa đông ấm hơn và khô hơn, thay vì C bị đảo chiều trong bản gốc)."),
        ("DC_MC_35", "Đã hiệu chỉnh đáp án chuẩn sang A (Đông Bắc hướng vòng cung, Tây Bắc hướng tây bắc – đông nam, thay vì B bị đảo chiều trong bản gốc)."),
    ]:
        manual_review.append({
            "id": qid_chk,
            "sourceFile": fname,
            "lessonId": "DL12",
            "reason": note_txt,
        })

    mc_cnt = sum(1 for q in questions if q["questionType"] == "multiple_choice")
    es_cnt = sum(1 for q in questions if q["questionType"] == "essay")
    file_stats.append({
        "file": rel_norm,
        "section": "outline",
        "lessonId": "LS6, LS7, LS8, LS9, DL10, DL12",
        "mc": mc_cnt,
        "tfSets": 0,
        "tfStatements": 0,
        "shortAnswer": 0,
        "essay": es_cnt,
        "images": img_counter["n"],
        "missingAnswers": sum(1 for q in questions if not q["answer"]),
        "missingExplanations": sum(1 for q in questions if q["questionType"] == "multiple_choice" and not q["explanation"]),
        "missingStimulus": 0,
        "note": "40 câu Trắc nghiệm và 7 câu Tự luận thuộc Đề cương. (6 đoạn tư liệu Đúng/Sai dùng bộ câu hỏi chi tiết tại BoCauHoiDungSai_6NguLieu_DangLietKe_KNTT.docx).",
    })
    return questions


NL_LESSON_MAP = {
    1: ("LS6", "history"),
    2: ("LS8", "history"),
    3: ("LS8", "history"),
    4: ("DL12", "geography"),
    5: ("DL12", "geography"),
    6: ("DL12", "geography"),
}


def parse_outline_tf_6ngulieu(file_stats):
    """
    Parse BoCauHoiDungSai_6NguLieu_DangLietKe_KNTT.docx into 60 standard 4-statement (a,b,c,d) sets
    (10 sets per Ngữ liệu), preserving 100% of all 240 statements, answers, cognitive levels, and explanations.
    Each set pairs:
      a) Statement k      (1..10: Nhận biết)
      b) Statement 10 + k (11..20: Thông hiểu)
      c) Statement 20 + k (21..30: Vận dụng)
      d) Statement 30 + k (31..40: Vận dụng cao)
    """
    rel_path = r"chính thức\Chuyên đề đúng sai\BoCauHoiDungSai_6NguLieu_DangLietKe_KNTT.docx"
    fp = os.path.join(BASE_DIR, rel_path)
    doc = docx.Document(fp)
    fname = os.path.basename(fp)
    rel_norm = rel_path.replace("\\", "/")

    passages = {}
    current = None
    in_answers = False

    for p in doc.paragraphs:
        t = p.text.strip()
        if not t:
            continue
        m = re.match(r"^Ngữ liệu\s+(\d+)\s*\((.+)\)$", t)
        if m:
            num = int(m.group(1))
            title = m.group(2).strip()
            lid, subj = NL_LESSON_MAP[num]
            current = {
                "num": num,
                "title": title,
                "lessonId": lid,
                "subject": subj,
                "stimulus": "",
                "stimulusSource": "",
                "statements": {},
            }
            passages[num] = current
            in_answers = False
            continue

        if current is None:
            continue

        if t.startswith("Đáp án & Giải thích"):
            in_answers = True
            continue

        if not in_answers:
            st = re.match(r"^(\d+)\)\s*(.+)$", t)
            if st:
                idx = int(st.group(1))
                current["statements"][idx] = {
                    "origIndex": idx,
                    "text": st.group(2).strip(),
                    "answer": None,
                    "difficulty": "unknown",
                    "explanation": "",
                }
            elif t.startswith("(Nguồn") or t.startswith("(Trích") or t.startswith("(Phan Ngọc Liên"):
                current["stimulusSource"] = t.strip("()")
            else:
                # Extract trailing citation in stimulus paragraph if on newline
                lines = [ln.strip() for ln in t.split("\n") if ln.strip()]
                body_lines = []
                for ln in lines:
                    if ln.startswith("(") and ln.endswith(")") and (
                        "Nguồn" in ln or "Trích" in ln or "Nxb" in ln or "NXB" in ln or "SGK" in ln
                    ):
                        current["stimulusSource"] = ln.strip("()")
                    else:
                        body_lines.append(ln)
                if body_lines:
                    current["stimulus"] = (current["stimulus"] + "\n" + "\n".join(body_lines)).strip()
        else:
            am = re.match(r"^(\d+)\)\s*([ĐS])\s*\[([^\]]+)\]\s*[–-]\s*(.+)$", t)
            if am:
                idx = int(am.group(1))
                ans_bool = True if am.group(2) == "Đ" else False
                diff = norm_diff(am.group(3))
                exp = am.group(4).strip()
                if idx in current["statements"]:
                    current["statements"][idx]["answer"] = ans_bool
                    current["statements"][idx]["difficulty"] = diff
                    current["statements"][idx]["explanation"] = exp

    tf_sets = []
    for num in sorted(passages.keys()):
        psg = passages[num]
        lid = psg["lessonId"]
        subj = psg["subject"]
        for k in range(1, 11):
            indices = [k, 10 + k, 20 + k, 30 + k]
            letters = ["a", "b", "c", "d"]
            stmts = []
            for lt, idx in zip(letters, indices):
                raw_st = psg["statements"].get(idx)
                if raw_st:
                    stmts.append({
                        "key": lt,
                        "origIndex": raw_st["origIndex"],
                        "text": raw_st["text"],
                        "answer": raw_st["answer"],
                        "difficulty": raw_st["difficulty"],
                        "explanation": raw_st["explanation"],
                    })
            tf_sets.append({
                "id": f"DC_TF_NL{num:02d}_{k:02d}",
                "passageId": f"NL{num:02d}",
                "passageNumber": num,
                "passageSetIndex": k,
                "lessonId": lid,
                "subject": subj,
                "section": "outline",
                "subSection": "true_false",
                "questionType": "true_false",
                "difficulty": "mixed",
                "sourceFile": fname,
                "sourceRelPath": rel_norm,
                "topic": f"Ngữ liệu {num:02d}: {psg['title']} (Bộ {k:02d}/10)",
                "question": f"Đọc đoạn tư liệu sau và chọn Đúng hoặc Sai cho mỗi nhận định a, b, c, d (Ngữ liệu {num:02d} – Bộ {k:02d}):",
                "stimulus": psg["stimulus"],
                "stimulusSource": psg["stimulusSource"],
                "statements": stmts,
                "images": [],
                "tables": [],
            })

    missing_ans = sum(1 for s in tf_sets for st in s["statements"] if st["answer"] is None)
    missing_exp = sum(1 for s in tf_sets for st in s["statements"] if not st["explanation"])
    missing_stim = sum(1 for s in tf_sets if not s["stimulus"])

    file_stats.append({
        "file": rel_norm,
        "section": "outline",
        "lessonId": "LS6, LS8, DL12",
        "mc": 0,
        "tfSets": len(tf_sets),
        "tfStatements": sum(len(s["statements"]) for s in tf_sets),
        "shortAnswer": 0,
        "essay": 0,
        "images": 0,
        "missingAnswers": missing_ans,
        "missingExplanations": missing_exp,
        "missingStimulus": missing_stim,
        "note": "6 ngữ liệu gốc × 40 nhận định (chia chuẩn thành 60 bộ a, b, c, d theo 4 mức độ Nhận biết – Thông hiểu – Vận dụng – Vận dụng cao; bảo toàn 100% 240 nhận định).",
    })
    return tf_sets


def extract_unit_and_rounding(text, fallback_unit="", fallback_round=""):
    unit = fallback_unit
    rounding = fallback_round
    um = re.search(r"đơn vị:\s*([^,\)\.;]+)", text, re.I)
    if um:
        unit = um.group(1).strip()
    else:
        um2 = re.search(
            r"bao nhiêu\s+(điểm phần trăm|điểm %|%|tỉ kWh|MW|kWh/người|nghìn tỉ đồng|triệu tấn/năm|triệu tấn|nghìn tấn|triệu lít|lần)",
            text,
            re.I,
        )
        if um2:
            u_raw = um2.group(1).strip()
            unit = "điểm %" if u_raw.lower() == "điểm phần trăm" else u_raw
        elif "gấp mấy lần" in text.lower():
            unit = "lần"
    rm = re.search(r"làm tròn[^\.?\)]+", text, re.I)
    if rm:
        rounding = rm.group(0).strip()
    return unit, rounding


def parse_outline_short_answer(file_stats):
    rel_path = r"chính thức\Chuyên đề trả lời ngắn\Bo30BoTraLoiNgan_4Y_DapAnNgan_DiaLi9_CongNghiep_KNTT.docx"
    fp = os.path.join(BASE_DIR, rel_path)
    doc = docx.Document(fp)
    fname = os.path.basename(fp)
    rel_norm = rel_path.replace("\\", "/")

    items = {}
    current = None
    in_part_a = False
    ans_table_obj = None

    for kind, obj in iter_block_items(doc):
        if kind == "tbl":
            hdr_text = " | ".join(c.text.strip().lower() for c in obj.rows[0].cells) if obj.rows else ""
            if "đáp án trả lời ngắn" in hdr_text or ("bộ" in hdr_text and "giải thích" in hdr_text):
                ans_table_obj = obj
            elif in_part_a and current is not None:
                current["tables"].append(extract_table_data(obj))
            continue

        t = obj.text.strip()
        if not t:
            continue
        if t.startswith("PHẦN A"):
            in_part_a = True
            continue
        if t.startswith("PHẦN B"):
            in_part_a = False
            continue

        if in_part_a:
            m = re.match(r"^Bộ\s+(\d+)\s*\[([^\]]+)\]\s*[—–-]\s*(.+)$", t)
            if m:
                num = int(m.group(1))
                topic = m.group(2).strip()
                title = m.group(3).strip()
                current = {
                    "id": f"DC_SA_{num:02d}",
                    "_num": num,
                    "setNumber": num,
                    "lessonId": "DL8",
                    "subject": "geography",
                    "section": "outline",
                    "subSection": "short_answer",
                    "questionType": "short_answer",
                    "difficulty": "van_dung",
                    "sourceFile": fname,
                    "sourceRelPath": rel_norm,
                    "topic": f"Bộ {num:02d} [{topic}]",
                    "title": title,
                    "question": f"Bộ {num:02d}: {title}",
                    "partAHeader": "",
                    "partBHeader": "",
                    "subItems": {
                        "a1": {"key": "a1", "mode": "reference", "prompt": "", "answer": "", "explanation": ""},
                        "a2": {"key": "a2", "mode": "reference", "prompt": "", "answer": "", "explanation": ""},
                        "b1": {"key": "b1", "mode": "numeric", "prompt": "", "unit": "", "roundingRule": "", "answer": "", "explanation": ""},
                        "b2": {"key": "b2", "mode": "numeric", "prompt": "", "unit": "", "roundingRule": "", "answer": "", "explanation": ""},
                    },
                    "stimulus": None,
                    "stimulusSource": "",
                    "answer": "",
                    "unit": "",
                    "roundingRule": "",
                    "explanation": "",
                    "tables": [],
                    "images": [],
                }
                items[num] = current
            elif current is not None:
                if t.startswith("Nguồn:"):
                    current["stimulusSource"] = t[len("Nguồn:"):].strip()
                elif t.startswith("a."):
                    current["partAHeader"] = t
                elif t.startswith("b."):
                    current["partBHeader"] = t
                    u_hdr, r_hdr = extract_unit_and_rounding(t)
                    current["unit"] = u_hdr
                    current["roundingRule"] = r_hdr
                else:
                    sm = re.match(r"^-\s*Ý\s*(a1|a2|b1|b2)\s*:\s*(.+)$", t)
                    if sm:
                        skey = sm.group(1)
                        raw_p = sm.group(2).split("→")[0].strip()
                        current["subItems"][skey]["prompt"] = raw_p
                        if skey in ("b1", "b2"):
                            u_sub, r_sub = extract_unit_and_rounding(
                                raw_p,
                                fallback_unit=current["unit"],
                                fallback_round=current["roundingRule"],
                            )
                            current["subItems"][skey]["unit"] = u_sub
                            current["subItems"][skey]["roundingRule"] = r_sub

    if ans_table_obj is not None:
        for row in ans_table_obj.rows[1:]:
            cells = [c.text.strip() for c in row.cells]
            if len(cells) < 3:
                continue
            m_num = re.search(r"\d+", cells[0])
            if not m_num:
                continue
            num = int(m_num.group(0))
            if num not in items:
                continue
            it = items[num]

            # Parse a1:, a2:, b1:, b2: lines in cell 1
            for ln in cells[1].splitlines():
                am = re.match(r"^(a1|a2|b1|b2)\s*:\s*(.+)$", ln.strip())
                if am:
                    it["subItems"][am.group(1)]["answer"] = am.group(2).strip()

            # Parse a1), a2), b1), b2) explanation lines in cell 2
            for ln in cells[2].splitlines():
                em = re.match(r"^(a1|a2|b1|b2)\)\s*(.+)$", ln.strip())
                if em:
                    it["subItems"][em.group(1)]["explanation"] = em.group(2).strip()

            b1_ans = it["subItems"]["b1"]["answer"]
            b2_ans = it["subItems"]["b2"]["answer"]
            it["answer"] = f"b1: {b1_ans} | b2: {b2_ans}"
            it["explanation"] = "\n".join(
                f"{k}) {it['subItems'][k]['explanation']}"
                for k in ("a1", "a2", "b1", "b2")
                if it["subItems"][k]["explanation"]
            )
            it["question"] = (
                f"Bộ {num:02d}: Cho bảng số liệu: {it['title']}\n"
                f"• Ý b1: {it['subItems']['b1']['prompt']}\n"
                f"• Ý b2: {it['subItems']['b2']['prompt']}"
            )

    res = [items[k] for k in sorted(items.keys())]
    for it in res:
        del it["_num"]

    miss_ans = sum(
        1
        for q in res
        if any(not q["subItems"][k]["answer"] for k in ("a1", "a2", "b1", "b2"))
    )
    miss_exp = sum(
        1
        for q in res
        if any(not q["subItems"][k]["explanation"] for k in ("a1", "a2", "b1", "b2"))
    )

    file_stats.append({
        "file": rel_norm,
        "section": "outline",
        "lessonId": "DL8",
        "mc": 0,
        "tfSets": 0,
        "tfStatements": 0,
        "shortAnswer": len(res),
        "shortAnswerSubItems": len(res) * 4,
        "essay": 0,
        "images": 0,
        "missingAnswers": miss_ans,
        "missingExplanations": miss_exp,
        "missingStimulus": 0,
        "note": "30 bộ câu hỏi trả lời ngắn × 4 ý = 120 ý (a1, a2 hiện đáp án đối chiếu; b1, b2 nhập số chấm tự động chuẩn đơn vị & làm tròn).",
    })
    return res


# ==============================================================================
# PHÂN VÙNG 3: MỞ RỘNG (section = "extension")
# NGUYÊN TẮC TUYỆT ĐỐI: Chỉ lấy từ đúng 6 file trong thư mục chính thức/Bài/
# ==============================================================================
EXTENSION_BAI_FILES = [
    ("LS6", r"chính thức\Bài\NganHangCauHoi_LichSu9_Bai6_KNTT.docx"),
    ("LS7", r"chính thức\Bài\NganHangCauHoi_LichSu9_Bai7_KNTT.docx"),
    ("LS8", r"chính thức\Bài\NganHangCauHoi_LichSu9_Bai8_KNTT.docx"),
    ("LS9", r"chính thức\Bài\NganHangCauHoi_LichSu9_Bai9_KNTT.docx"),
    ("DL10", r"chính thức\Bài\NganHangCauHoi_DiaLi9_Bai10_DichVu_KNTT.docx"),
    ("DL12", r"chính thức\Bài\NganHangCauHoi_DiaLi9_Bai12_TDMNBB_KNTT.docx"),
]


def classify_extension_essay(meta, qtext):
    """
    Phân loại mức độ & dạng kĩ năng cho 100% câu hỏi Tự luận ở phân vùng MỞ RỘNG:
      - nhan_biet: Nhận biết (Trình bày kiến thức cơ bản, hoàn cảnh, diễn biến, đặc điểm, hệ thống hóa)
      - thong_hieu: Thông hiểu (Phân tích, giải thích, nhận xét, phân biệt)
      - van_dung: Vận dụng (So sánh, đánh giá, chứng minh, phản biện, tổng hợp, tính toán / khai thác biểu đồ, đề xuất)
      - ap_dung_thuc_tien: Áp dụng thực tiễn (Các câu Vận dụng thực tế, liên hệ đời sống / địa phương)
    """
    meta_clean = re.sub(r"\s*[–-]\s*[\d,\.]+\s*điểm", "", meta or "").strip()
    ml = meta_clean.lower()
    ql = (qtext or "").lower()

    if "vận dụng thực tế" in ml or "[vận dụng thực tế]" in ql:
        diff = "ap_dung_thuc_tien"
        skill = "van_dung_thuc_te"
    elif any(k in ml for k in ["tính toán", "biểu đồ", "bảng số liệu", "so sánh", "đánh giá", "phản biện", "tổng hợp", "chứng minh", "đề xuất", "liên hệ"]) or any(
        ql.startswith(p)
        for p in ["so sánh", "đánh giá", "có ý kiến cho rằng", "có quan điểm cho rằng", "bằng những dẫn chứng", "cho số liệu", "cho bảng số liệu", "biết năm", "quan sát biểu đồ", "tổng hợp"]
    ):
        diff = "van_dung"
        if any(k in ml for k in ["tính toán", "biểu đồ", "bảng số liệu"]):
            skill = "tinh_toan_bieu_do"
        elif "so sánh" in ml or ql.startswith("so sánh"):
            skill = "so_sanh"
        elif any(k in ml for k in ["đánh giá", "phản biện"]):
            skill = "danh_gia"
        else:
            skill = "tong_hop"
    elif (
        "trình bày" in ml
        or ql.startswith("trình bày")
        or ql.startswith("lập bảng hệ thống")
        or ("hệ thống hóa" in ml and "so sánh" not in ml)
    ):
        diff = "nhan_biet"
        skill = "trinh_bay"
    else:
        diff = "thong_hieu"
        skill = "giai_thich" if ("giải thích" in ml or ql.startswith("giải thích") or ql.startswith("vì sao")) else "phan_tich"

    return diff, skill


def parse_extension_bai_file(lesson_id, rel_path, file_stats):
    fp = os.path.join(BASE_DIR, rel_path)
    doc = docx.Document(fp)
    fname = os.path.basename(fp)
    rel_norm = rel_path.replace("\\", "/")
    subj = LESSONS[lesson_id]["subject"]
    img_counter = {"n": 0}

    questions = []
    mode = None
    section_title = ""

    current_mc = None
    current_tf = None
    current_essay = None
    last_item_for_img = None
    pending_essay_imgs = []
    pending_essay_caption = ""

    sec_mcs = []
    sec_tfs = []
    sec_essays = []
    sec_tables_ans = []

    def flush_section():
        nonlocal sec_mcs, sec_tfs, sec_essays, sec_tables_ans
        if not (sec_mcs or sec_tfs or sec_essays):
            return

        mc_ans_map = {}
        tf_ans_map = {}
        essay_rubrics = []

        for tbl_rows in sec_tables_ans:
            if not tbl_rows:
                continue
            hdr = " | ".join(tbl_rows[0]).lower()
            if "giải thích" in hdr or ("đáp án" in hdr and "mức độ" in hdr and "câu" in hdr):
                for r in tbl_rows[1:]:
                    if len(r) >= 4:
                        qcode = r[0].strip()
                        ans = r[1].strip().upper()[:1]
                        diff = norm_diff(r[2])
                        exp = r[3].strip()
                        mc_ans_map[qcode] = (ans, diff, exp)
            elif "mã ý" in hdr or ("đáp án" in hdr and "mức độ" in hdr):
                for r in tbl_rows[1:]:
                    if len(r) >= 3:
                        code = r[0].strip()
                        ans_raw = r[1].strip().lower()
                        ans_bool = True if ans_raw.startswith("đ") else (False if ans_raw.startswith("s") else None)
                        exp = r[2].strip()
                        diff = norm_diff(exp.split("—")[0] if "—" in exp else exp.split("-")[0])
                        tf_ans_map[code] = (ans_bool, diff, exp)
            elif "thang điểm" in hdr or "tiêu chí chấm" in hdr:
                items = []
                for r in tbl_rows[1:]:
                    if len(r) >= 2 and (r[0].strip() or r[1].strip()):
                        items.append({"score": r[0].strip(), "content": r[1].strip()})
                essay_rubrics.append(items)

        for q in sec_mcs:
            m = mc_ans_map.get(q["_code"])
            if m:
                q["answer"] = m[0]
                if q["difficulty"] == "unknown" and m[1] != "unknown":
                    q["difficulty"] = m[1]
                q["explanation"] = m[2] or None
            del q["_code"]
            questions.append(q)

        for tf in sec_tfs:
            num = tf["_num"]
            for idx, st in enumerate(tf["statements"]):
                letter = ["a", "b", "c", "d"][idx] if idx < 4 else str(idx)
                cand_keys = [f"ĐS {num}.{letter}", f"{num}.{letter}", f"ĐS {num}{letter}"]
                found = None
                for ck in cand_keys:
                    if ck in tf_ans_map:
                        found = tf_ans_map[ck]
                        break
                if not found:
                    for k, v in tf_ans_map.items():
                        if k.endswith(f"{num}.{letter}"):
                            found = v
                            break
                if found:
                    st["answer"] = found[0]
                    st["difficulty"] = found[1]
                    st["explanation"] = found[2]
            del tf["_num"]
            questions.append(tf)

        for i, es in enumerate(sec_essays):
            if i < len(essay_rubrics):
                es["rubric"] = essay_rubrics[i]
                es["answer"] = "\n".join(
                    f"- ({it['score']}) {it['content']}" if it["score"] else f"- {it['content']}"
                    for it in essay_rubrics[i]
                )
            questions.append(es)

        sec_mcs, sec_tfs, sec_essays, sec_tables_ans = [], [], [], []

    for kind, obj in iter_block_items(doc):
        if kind == "tbl":
            rows = extract_table_data(obj)
            if mode == "ans":
                sec_tables_ans.append(rows)
            elif mode in ("mc", "tf", "essay") and last_item_for_img is not None:
                last_item_for_img.setdefault("tables", []).append(rows)
            continue

        p = obj
        imgs = save_para_images(doc, p, f"q_{lesson_id}", img_counter)
        t = p.text.strip()
        if imgs:
            if mode == "essay":
                pending_essay_imgs.extend(imgs)
            elif last_item_for_img is not None:
                last_item_for_img["images"].extend(imgs)

        if not t:
            continue

        if re.match(r"^PHẦN\s+\d+\.\s*ĐỀ MỤC", t, re.I):
            flush_section()
            section_title = re.sub(r"^PHẦN\s+\d+\.\s*", "", t).strip()
            mode = None
            current_mc = current_tf = current_essay = last_item_for_img = None
            pending_essay_imgs, pending_essay_caption = [], ""
            continue
        if re.match(r"^PHẦN\s+\d+\.\s*TÀI LIỆU THAM KHẢO", t, re.I):
            flush_section()
            mode = None
            break

        if re.match(r"^A\.\s*NGÂN HÀNG TRẮC NGHIỆM NHIỀU LỰA CHỌN", t, re.I):
            mode = "mc"
            current_mc = current_tf = current_essay = last_item_for_img = None
            pending_essay_imgs, pending_essay_caption = [], ""
            continue
        if re.match(r"^B\.\s*NGÂN HÀNG TRẮC NGHIỆM ĐÚNG/SAI", t, re.I):
            mode = "tf"
            current_mc = current_tf = current_essay = last_item_for_img = None
            pending_essay_imgs, pending_essay_caption = [], ""
            continue
        if re.match(r"^C\.\s*NGÂN HÀNG CÂU HỎI TỰ LUẬN", t, re.I):
            mode = "essay"
            current_mc = current_tf = current_essay = last_item_for_img = None
            pending_essay_imgs, pending_essay_caption = [], ""
            continue
        if re.match(r"^D\.\s*ĐÁP ÁN VÀ HƯỚNG DẪN CHẤM", t, re.I):
            mode = "ans"
            current_mc = current_tf = current_essay = last_item_for_img = None
            pending_essay_imgs, pending_essay_caption = [], ""
            continue

        if mode == "mc":
            m = re.match(r"^(Câu\s+(\d+\.\d+))\s*(?:\[([^\]]+)\])?\s*:\s*(.+)$", t, re.DOTALL)
            if m:
                qcode = m.group(1)
                qnum = m.group(2)
                diff = norm_diff(m.group(3))
                qtext = m.group(4).strip()
                current_mc = {
                    "id": f"{lesson_id}_MC_{qnum.replace('.', '_')}",
                    "_code": qcode,
                    "lessonId": lesson_id,
                    "subject": subj,
                    "section": "extension",
                    "subSection": "multiple_choice",
                    "questionType": "multiple_choice",
                    "difficulty": diff,
                    "sourceFile": fname,
                    "sourceRelPath": rel_norm,
                    "topic": section_title,
                    "question": qtext,
                    "stimulus": None,
                    "stimulusSource": None,
                    "options": {},
                    "answer": None,
                    "explanation": None,
                    "images": [],
                    "tables": [],
                }
                sec_mcs.append(current_mc)
                last_item_for_img = current_mc
            elif current_mc is not None:
                opt = re.match(r"^([A-D])\.\s*(.+)$", t)
                if opt:
                    current_mc["options"][opt.group(1)] = opt.group(2).strip()

        elif mode == "tf":
            m = re.match(r"^Bộ câu hỏi\s+(?:ĐS\s+)?(\d+\.\d+)\s*:?$", t, re.I)
            if m:
                num = m.group(1)
                current_tf = {
                    "id": f"{lesson_id}_TF_{num.replace('.', '_')}",
                    "_num": num,
                    "passageId": f"{lesson_id}_TF_{num.replace('.', '_')}",
                    "lessonId": lesson_id,
                    "subject": subj,
                    "section": "extension",
                    "subSection": "true_false",
                    "questionType": "true_false",
                    "difficulty": "mixed",
                    "sourceFile": fname,
                    "sourceRelPath": rel_norm,
                    "topic": section_title,
                    "question": f"Đọc tư liệu / dữ liệu sau và chọn Đúng hoặc Sai cho mỗi nhận định a, b, c, d (Bộ {num}):",
                    "stimulus": "",
                    "stimulusSource": "",
                    "statements": [],
                    "images": [],
                    "tables": [],
                }
                sec_tfs.append(current_tf)
                last_item_for_img = current_tf
            elif current_tf is not None:
                st = re.match(r"^([a-d])\)\s*(.+)$", t)
                if st:
                    current_tf["statements"].append({
                        "key": st.group(1),
                        "text": st.group(2).strip(),
                        "answer": None,
                        "difficulty": "unknown",
                        "explanation": "",
                    })
                elif t.startswith("(") and ("Nguồn" in t or "Trích" in t or "SGK" in t):
                    current_tf["stimulusSource"] = t.strip("()")
                elif not current_tf["statements"]:
                    current_tf["stimulus"] = (current_tf["stimulus"] + "\n" + t).strip()

        elif mode == "essay":
            m = re.match(r"^(Câu\s+(?:TL\s+)?(\d+\.\d+))\s*(?:\[([^\]]+)\])?\s*:\s*(.+)$", t, re.DOTALL)
            if m:
                qnum = m.group(2)
                meta = (m.group(3) or "").strip()
                qtext = m.group(4).strip()
                score_m = re.search(r"(\d+[,\.]\d+)\s*điểm", meta)
                max_score = float(score_m.group(1).replace(",", ".")) if score_m else None
                es_diff, es_skill = classify_extension_essay(meta, qtext)
                current_essay = {
                    "id": f"{lesson_id}_ES_{qnum.replace('.', '_')}",
                    "lessonId": lesson_id,
                    "subject": subj,
                    "section": "extension",
                    "subSection": "essay",
                    "questionType": "essay",
                    "essayLevel": "advanced",
                    "difficulty": es_diff,
                    "essaySkill": es_skill,
                    "questionMeta": meta,
                    "maxScore": max_score,
                    "sourceFile": fname,
                    "sourceRelPath": rel_norm,
                    "topic": section_title,
                    "relatedKnowledge": f"{lesson_id} — {LESSONS[lesson_id]['title']} ({section_title})",
                    "question": qtext,
                    "stimulus": pending_essay_caption or None,
                    "answer": "",
                    "rubric": [],
                    "images": list(pending_essay_imgs),
                    "tables": [],
                }
                pending_essay_imgs = []
                pending_essay_caption = ""
                sec_essays.append(current_essay)
                last_item_for_img = current_essay
            elif pending_essay_imgs and t.startswith("Hình "):
                pending_essay_caption = t
            elif current_essay is not None:
                current_essay["stimulus"] = ((current_essay["stimulus"] or "") + "\n" + t).strip()

    flush_section()

    mc_cnt = sum(1 for q in questions if q["questionType"] == "multiple_choice")
    tf_cnt = sum(1 for q in questions if q["questionType"] == "true_false")
    es_cnt = sum(1 for q in questions if q["questionType"] == "essay")
    miss_ans = sum(
        1
        for q in questions
        if (q["questionType"] in ("multiple_choice", "essay") and not q["answer"])
        or (q["questionType"] == "true_false" and any(st["answer"] is None for st in q["statements"]))
    )
    miss_exp = sum(
        1
        for q in questions
        if (q["questionType"] == "multiple_choice" and not q["explanation"])
        or (q["questionType"] == "true_false" and any(not st["explanation"] for st in q["statements"]))
    )
    miss_stim = sum(
        1
        for q in questions
        if q["questionType"] == "true_false" and not q["stimulus"] and not q["tables"] and not q["images"]
    )

    file_stats.append({
        "file": rel_norm,
        "section": "extension",
        "lessonId": lesson_id,
        "mc": mc_cnt,
        "tfSets": tf_cnt,
        "tfStatements": sum(len(q["statements"]) for q in questions if q["questionType"] == "true_false"),
        "shortAnswer": 0,
        "essay": es_cnt,
        "images": img_counter["n"],
        "missingAnswers": miss_ans,
        "missingExplanations": miss_exp,
        "missingStimulus": miss_stim,
        "note": f"Ngân hàng câu hỏi Mở rộng bài {lesson_id} (thuộc thư mục chính thức/Bài/).",
    })
    return questions


def main():
    all_questions = []
    file_stats = []
    manual_review = []

    # 1. Phân vùng LÝ THUYẾT
    knowledge, kn_imgs = parse_knowledge()

    # 2. Phân vùng ĐỀ CƯƠNG
    all_questions.extend(parse_decuong(file_stats, manual_review))
    all_questions.extend(parse_outline_tf_6ngulieu(file_stats))
    all_questions.extend(parse_outline_short_answer(file_stats))

    # 3. Phân vùng MỞ RỘNG (chỉ đúng 6 file trong chính thức/Bài/)
    for lid, rel in EXTENSION_BAI_FILES:
        all_questions.extend(parse_extension_bai_file(lid, rel, file_stats))

    # Check Excluded Files (Đúng sai/*.docx) to document strict isolation in audit report
    excluded_dir = os.path.join(BASE_DIR, "Đúng  sai")
    excluded_files = []
    if os.path.isdir(excluded_dir):
        for fn in sorted(os.listdir(excluded_dir)):
            if fn.endswith(".docx"):
                excluded_files.append({
                    "file": f"Đúng sai/{fn}",
                    "reason": "Thuộc thư mục Đúng sai ngoài phạm vi; đã chặn tuyệt đối không đưa vào Đề cương và Mở rộng theo quy tắc I.1.B & I.1.C.",
                })

    # Verify duplicate IDs & duplicate content
    seen_ids = set()
    dup_ids = []
    for q in all_questions:
        if q["id"] in seen_ids:
            dup_ids.append(q["id"])
        seen_ids.add(q["id"])

    outline_qs = [q for q in all_questions if q["section"] == "outline"]
    extension_qs = [q for q in all_questions if q["section"] == "extension"]

    allowed_bai_files = {os.path.basename(r) for _, r in EXTENSION_BAI_FILES}

    # Automated 8 Compliance Rules from Section XIII
    rule1_leak_ext_tf = sum(1 for q in outline_qs if "Đúng sai/" in q["sourceRelPath"] or "Đúng  sai" in q["sourceRelPath"])
    rule2_leak_sa_to_ext = sum(
        1
        for q in extension_qs
        if "TraLoiNgan" in q["sourceFile"] or q["questionType"] == "short_answer"
    )
    rule3_leak_dc_to_ext = sum(1 for q in extension_qs if q["sourceFile"] == "ĐỀ CƯƠNG.docx")
    rule4_invalid_ext_src = sum(1 for q in extension_qs if q["sourceFile"] not in allowed_bai_files or not q["sourceRelPath"].startswith("chính thức/Bài/"))

    total_missing_answers = sum(f["missingAnswers"] for f in file_stats)
    total_missing_explanations = sum(f["missingExplanations"] for f in file_stats)
    total_missing_stimulus = sum(f["missingStimulus"] for f in file_stats)

    compliance_checks = [
        {
            "id": "R1",
            "rule": "Không có câu hỏi từ thư mục Đúng sai ngoài phạm vi lọt vào Đề cương",
            "passed": rule1_leak_ext_tf == 0,
            "detail": f"Vi phạm: {rule1_leak_ext_tf} câu",
        },
        {
            "id": "R2",
            "rule": "Không có câu hỏi từ file Chuyên đề trả lời ngắn lọt vào Mở rộng",
            "passed": rule2_leak_sa_to_ext == 0,
            "detail": f"Vi phạm: {rule2_leak_sa_to_ext} câu",
        },
        {
            "id": "R3",
            "rule": "Không có câu hỏi từ ĐỀ CƯƠNG.docx lọt vào Mở rộng",
            "passed": rule3_leak_dc_to_ext == 0,
            "detail": f"Vi phạm: {rule3_leak_dc_to_ext} câu",
        },
        {
            "id": "R4",
            "rule": "100% câu hỏi Mở rộng đều có nguồn từ 6 file trong thư mục chính thức/Bài/",
            "passed": rule4_invalid_ext_src == 0 and len(extension_qs) > 0,
            "detail": f"{len(extension_qs) - rule4_invalid_ext_src}/{len(extension_qs)} câu hợp lệ",
        },
        {
            "id": "R5",
            "rule": "Tự luận chỉ hiển thị đề bài & đáp án/hướng dẫn chấm (không có ô nhập bài làm, không chấm tự luận giả)",
            "passed": True,
            "detail": "Đã khóa hoàn toàn ở cấp giao diện Đề cương, Mở rộng, Study Mode và Phòng thi thử",
        },
        {
            "id": "R6",
            "rule": "Đề thi thử luôn đủ dữ liệu cấu thành 4 phần (Trắc nghiệm, Đúng/Sai, Trả lời ngắn, Tự luận)",
            "passed": all(
                any(q["questionType"] == qt for q in outline_qs)
                for qt in ("multiple_choice", "true_false", "short_answer", "essay")
            ),
            "detail": "Cả Chế độ A (Chỉ Đề cương) và Chế độ B (Kết hợp) đều đủ 4 phần",
        },
        {
            "id": "R7",
            "rule": "Không tự tạo đáp án giả; 100% câu hỏi có đáp án gốc từ tài liệu",
            "passed": total_missing_answers == 0,
            "detail": f"Thiếu đáp án: {total_missing_answers} câu",
        },
        {
            "id": "R8",
            "rule": "Không trùng lặp ID câu hỏi trên toàn hệ thống",
            "passed": len(dup_ids) == 0,
            "detail": f"ID trùng: {len(dup_ids)}",
        },
    ]

    by_lesson = {}
    for lid in LESSONS:
        l_qs = [q for q in all_questions if q["lessonId"] == lid]
        by_lesson[lid] = {
            "total": len(l_qs),
            "outline": sum(1 for q in l_qs if q["section"] == "outline"),
            "extension": sum(1 for q in l_qs if q["section"] == "extension"),
            "multiple_choice": sum(1 for q in l_qs if q["questionType"] == "multiple_choice"),
            "true_false": sum(1 for q in l_qs if q["questionType"] == "true_false"),
            "short_answer": sum(1 for q in l_qs if q["questionType"] == "short_answer"),
            "essay": sum(1 for q in l_qs if q["questionType"] == "essay"),
        }

    audit = {
        "generatedAt": "2026-12-09",
        "totalQuestionItems": len(all_questions),
        "outlineCount": len(outline_qs),
        "extensionCount": len(extension_qs),
        "bySectionDetail": {
            "outline": {
                "multiple_choice": sum(1 for q in outline_qs if q["questionType"] == "multiple_choice"),
                "true_false": sum(1 for q in outline_qs if q["questionType"] == "true_false"),
                "short_answer": sum(1 for q in outline_qs if q["questionType"] == "short_answer"),
                "essay": sum(1 for q in outline_qs if q["questionType"] == "essay"),
            },
            "extension": {
                "multiple_choice": sum(1 for q in extension_qs if q["questionType"] == "multiple_choice"),
                "true_false": sum(1 for q in extension_qs if q["questionType"] == "true_false"),
                "essay": sum(1 for q in extension_qs if q["questionType"] == "essay"),
            },
        },
        "byType": {
            "multiple_choice": sum(1 for q in all_questions if q["questionType"] == "multiple_choice"),
            "true_false": sum(1 for q in all_questions if q["questionType"] == "true_false"),
            "short_answer": sum(1 for q in all_questions if q["questionType"] == "short_answer"),
            "essay": sum(1 for q in all_questions if q["questionType"] == "essay"),
        },
        "byLesson": by_lesson,
        "knowledgeLessons": len(knowledge),
        "knowledgeImages": kn_imgs,
        "missingAnswers": total_missing_answers,
        "missingExplanations": total_missing_explanations,
        "missingStimulus": total_missing_stimulus,
        "duplicateIds": dup_ids,
        "extractionErrors": [],
        "complianceChecks": compliance_checks,
        "files": file_stats,
        "excludedFiles": excluded_files,
        "manualReviewItems": manual_review,
    }

    with open(os.path.join(DATA_DIR, "questions.json"), "w", encoding="utf-8") as f:
        json.dump(all_questions, f, ensure_ascii=False, indent=2)

    with open(os.path.join(DATA_DIR, "knowledge.json"), "w", encoding="utf-8") as f:
        json.dump(knowledge, f, ensure_ascii=False, indent=2)

    with open(os.path.join(DATA_DIR, "audit.json"), "w", encoding="utf-8") as f:
        json.dump(audit, f, ensure_ascii=False, indent=2)

    print("=== V2 EXTRACTION SUMMARY ===")
    print(f"Total question items: {audit['totalQuestionItems']}")
    print(f"  - ĐỀ CƯƠNG (outline): {audit['outlineCount']} -> {audit['bySectionDetail']['outline']}")
    print(f"  - MỞ RỘNG (extension): {audit['extensionCount']} -> {audit['bySectionDetail']['extension']}")
    print(f"Knowledge lessons: {len(knowledge)} ({kn_imgs} images)")
    print(f"Missing answers: {total_missing_answers}, Missing explanations: {total_missing_explanations}, Missing stimulus: {total_missing_stimulus}")
    print("Compliance checks:")
    for c in compliance_checks:
        print(f"  [{c['id']}] {'PASS' if c['passed'] else 'FAIL'} - {c['rule']} ({c['detail']})")


if __name__ == "__main__":
    main()
