# Website Ôn tập & Luyện thi Lịch sử – Địa lí 9 (Kết nối tri thức)

## 1. Cách chạy website trên máy tính cá nhân

Do trình duyệt web hiện đại chặn lệnh `fetch('./data/questions.json')` khi mở trực tiếp qua giao thức `file://`, bạn có thể chạy ứng dụng chỉ với **1 cú nhấp đúp** hoặc **1 lệnh**:

### Cách 1 (Nhanh nhất trên Windows):
Nhấp đúp vào file `start.bat` trong thư mục dự án. Trình duyệt sẽ tự động mở tại `http://localhost:4173`.

### Cách 2 (Qua dòng lệnh):
```bash
npm run preview
```
Hoặc chạy ở chế độ phát triển:
```bash
npm run dev
```

## 2. Cấu trúc thư mục
- `public/data/questions.json`: Toàn bộ 1.624 mục câu hỏi đã chuẩn hóa.
- `public/data/knowledge.json`: Nội dung ôn tập trực quan 7 bài học + 7 liên kết NotebookLM.
- `public/data/audit.json`: Báo cáo đối soát số lượng & chất lượng trích xuất từng file DOCX.
- `public/images/`: Toàn bộ 62 hình ảnh (41 ảnh trực quan 7 bài + 21 ảnh biểu đồ/di tích trong câu hỏi).
- `scripts/extract_all.py`: Script Python trích xuất & chuẩn hóa dữ liệu từ 18 file DOCX gốc.
- `src/components/`: Các phân vùng giao diện (Dashboard, KnowledgeView, PracticeView, ExamView, StudyModeView, AnalyticsView, DataAuditView, SettingsView).

## 3. Hướng dẫn thêm hoặc sửa liên kết NotebookLM
1. Trên giao diện website, vào **Cài đặt & Sao lưu** (hoặc nhấn biểu tượng cây bút cạnh nút **Mở bài học trên NotebookLM** trong từng bài học).
2. Dán URL NotebookLM mới vào ô tương ứng và nhấn **Lưu URL**.
3. Hoặc chỉnh sửa trực tiếp trường `"notebookLmUrl"` trong `public/data/knowledge.json`.
