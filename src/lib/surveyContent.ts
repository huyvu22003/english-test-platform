// Nội dung phiếu khảo sát chức năng thi Nghe — tách riêng để trang chỉ lo render.
// Mỗi lựa chọn gắn nhãn cho biết app đã hỗ trợ sẵn hay còn phải phát triển.

export type OptionTag = "have" | "build" | "warn";

export interface SurveyOption {
  label: string;
  note?: string;
  tag?: OptionTag;
}

export interface SurveyField {
  id: string;
  ask: string;
  kind: "one" | "many" | "text" | "longtext";
  options?: SurveyOption[];
  placeholder?: string;
}

export interface SurveySection {
  num: string;
  title: string;
  note?: string;
  fields: SurveyField[];
}

export const SURVEY_KEY = "listening-exam";

export const SURVEY_SECTIONS: SurveySection[] = [
  {
    num: "01",
    title: "Quy trình 3 file",
    note: "Cô muốn up 3 phần: file audio, file đề, file đáp án. Phần này làm rõ từng file.",
    fields: [
      {
        id: "audio-chia",
        ask: "File audio chia thế nào?",
        kind: "one",
        options: [
          { label: "1 file duy nhất cho cả bài 40 câu", note: "app đã có", tag: "have" },
          { label: "4 file, mỗi file 1 section", note: "app đã có", tag: "have" },
          { label: "Tuỳ đề, lúc 1 lúc 4" },
        ],
      },
      {
        id: "dinh-dang-de",
        ask: "File đề cô có sẵn ở dạng nào?",
        kind: "many",
        options: [{ label: "PDF" }, { label: "Word (.docx)" }, { label: "Ảnh chụp / scan" }],
      },
      {
        id: "hien-de-goc",
        ask: "Học viên có cần nhìn thấy nguyên bản file đề không?",
        kind: "one",
        options: [
          {
            label: "Không cần — hệ thống hiện câu hỏi gõ lại cho sạch, dễ đọc trên điện thoại",
            note: "app đã có",
            tag: "have",
          },
          { label: "Có — phải thấy đúng bản gốc (giữ form, bảng biểu)", note: "cần phát triển", tag: "build" },
        ],
      },
      {
        id: "dinh-dang-dap-an",
        ask: "File đáp án ở dạng nào?",
        kind: "many",
        options: [
          { label: "PDF / Word (danh sách 1–40)" },
          { label: "Ảnh chụp" },
          { label: "Cô gõ tay trực tiếp vào hệ thống cũng được", note: "app đã có", tag: "have" },
        ],
      },
    ],
  },
  {
    num: "02",
    title: "Dạng câu hỏi trong đề",
    note: "Tick tất cả dạng đề của cô hay dùng.",
    fields: [
      {
        id: "dang-cau-hoi",
        ask: "Những dạng nào xuất hiện trong đề của cô?",
        kind: "many",
        options: [
          { label: "Điền từ vào chỗ trống (form / note completion)", note: "app đã có", tag: "have" },
          { label: "Trắc nghiệm chọn 1 đáp án A/B/C", note: "app đã có", tag: "have" },
          { label: "Trắc nghiệm chọn nhiều đáp án", note: "app đã có", tag: "have" },
          { label: "True / False / Not Given", note: "app đã có", tag: "have" },
          { label: "Label bản đồ / sơ đồ (chọn chữ cái A–I, có ảnh)", note: "cần phát triển", tag: "build" },
          { label: "Nối thông tin (matching)", note: "cần phát triển", tag: "build" },
          { label: "Hoàn thành bảng / flow-chart", note: "cần phát triển", tag: "build" },
        ],
      },
      {
        id: "dang-khac",
        ask: "Dạng khác chưa có trong danh sách?",
        kind: "text",
        placeholder: "Ví dụ: chọn 2 đáp án trong 5 lựa chọn…",
      },
    ],
  },
  {
    num: "03",
    title: "Quy tắc chấm điểm",
    note: "Phần quan trọng nhất — quyết định học viên đúng hay sai.",
    fields: [
      {
        id: "hoa-thuong",
        ask: "Học viên viết hoa/thường khác đáp án thì sao?",
        kind: "one",
        options: [{ label: "Vẫn tính đúng", note: "app đã có", tag: "have" }, { label: "Phải đúng y hệt" }],
      },
      {
        id: "nhieu-cach-viet",
        ask: "Một câu có nhiều cách viết đều đúng (“two weeks” và “2 weeks”)?",
        kind: "one",
        options: [
          { label: "Có, cần chấp nhận nhiều cách viết", note: "app đã có", tag: "have" },
          { label: "Không, mỗi câu chỉ 1 đáp án duy nhất" },
        ],
      },
      {
        id: "sai-chinh-ta",
        ask: "Sai chính tả nhẹ (thừa/thiếu 1 chữ cái) tính thế nào?",
        kind: "one",
        options: [
          { label: "Sai là sai, chấm như thi thật" },
          { label: "Cho đúng, nhưng báo học viên biết đã viết sai", note: "cần phát triển", tag: "build" },
          { label: "Đánh dấu “cần cô xem lại” để cô quyết", note: "cần phát triển", tag: "build" },
        ],
      },
      {
        id: "gioi-han-tu",
        ask: "Đề ghi “NO MORE THAN TWO WORDS” — hệ thống có cần tự kiểm tra không?",
        kind: "one",
        options: [
          { label: "Có — viết quá số từ thì tính sai", note: "cần phát triển", tag: "build" },
          { label: "Có — chỉ cảnh báo lúc làm bài, không trừ điểm", note: "cần phát triển", tag: "build" },
          { label: "Không cần kiểm tra" },
        ],
      },
      {
        id: "thang-diem",
        ask: "Kết quả hiển thị theo thang nào?",
        kind: "many",
        options: [
          { label: "Số câu đúng / 40", note: "app đã có", tag: "have" },
          { label: "Quy đổi ra band IELTS", note: "app đã có", tag: "have" },
          { label: "Quy đổi ra trình độ CEFR (A1–C2)", note: "app đã có", tag: "have" },
        ],
      },
    ],
  },
  {
    num: "04",
    title: "Audio chỉ nghe 1 lần",
    note: "Phần cơ bản đã làm xong, đây là chi tiết.",
    fields: [
      {
        id: "cho-tam-dung",
        ask: "Học viên có được bấm tạm dừng giữa chừng không?",
        kind: "one",
        options: [
          { label: "Không — chạy liền mạch như thi thật", note: "cần chỉnh nhẹ", tag: "build" },
          { label: "Được tạm dừng, nhưng không tua lùi, không nghe lại", note: "app đã có", tag: "have" },
        ],
      },
      {
        id: "nghi-giua-section",
        ask: "Giữa 4 section có cho nghỉ không?",
        kind: "one",
        options: [
          { label: "Chạy thẳng một mạch cả 4 section" },
          { label: "Mỗi section bấm bắt đầu riêng", note: "cần phát triển", tag: "build" },
        ],
      },
      {
        id: "mat-mang",
        ask: "Nếu học viên mất mạng hoặc máy lỗi giữa bài thì sao?",
        kind: "one",
        options: [
          { label: "Mất là mất — đúng như thi thật" },
          { label: "Cô có quyền mở lại lượt nghe cho học viên đó", note: "cần phát triển", tag: "build" },
        ],
      },
    ],
  },
  {
    num: "05",
    title: "Thời gian làm bài",
    fields: [
      {
        id: "thoi-gian",
        ask: "Tổng thời gian cho bài Nghe?",
        kind: "one",
        options: [
          { label: "Đúng bằng độ dài audio, hết audio là nộp" },
          { label: "30 phút như thi thật", note: "app đã có", tag: "have" },
          { label: "Audio + thêm 10 phút chuyển đáp án", note: "app đã có", tag: "have" },
        ],
      },
      {
        id: "het-gio",
        ask: "Hết giờ thì sao?",
        kind: "one",
        options: [
          { label: "Tự động nộp bài", note: "app đã có", tag: "have" },
          { label: "Cảnh báo nhưng vẫn cho làm tiếp" },
        ],
      },
    ],
  },
  {
    num: "06",
    title: "Sau khi nộp bài",
    fields: [
      {
        id: "thay-gi-sau-nop",
        ask: "Ngay sau khi nộp, học viên được thấy gì?",
        kind: "many",
        options: [
          { label: "Điểm tổng", note: "app đã có", tag: "have" },
          { label: "Từng câu đúng/sai", note: "cần phát triển", tag: "build" },
          { label: "Đáp án đúng của câu làm sai", note: "cần phát triển", tag: "build" },
          { label: "Transcript (lời thoại audio)", note: "cần phát triển", tag: "build" },
          { label: "Chỗ trong audio chứa đáp án, bấm nghe lại được", note: "cần phát triển", tag: "build" },
          { label: "Chưa thấy gì cả — chờ cô duyệt rồi mới mở", note: "cần phát triển", tag: "build" },
        ],
      },
      {
        id: "co-duyet",
        ask: "Bài Nghe chấm tự động — cô có cần duyệt lại trước khi vào học bạ không?",
        kind: "one",
        options: [
          { label: "Không cần, máy chấm là xong", note: "app đã có", tag: "have" },
          { label: "Cần cô duyệt, giống bài Writing", note: "cần phát triển", tag: "build" },
        ],
      },
    ],
  },
  {
    num: "07",
    title: "AI đọc file đáp án",
    note: "Mục tiêu: cô khỏi gõ tay 40 câu cho mỗi đề.",
    fields: [
      {
        id: "cach-nhap-dap-an",
        ask: "Cô muốn nhập đáp án kiểu nào?",
        kind: "one",
        options: [
          {
            label: "AI đọc file đáp án, điền sẵn, cô chỉ soát lại rồi duyệt",
            note: "việc chính của đợt này",
            tag: "build",
          },
          {
            label: "AI đọc cả file đề lẫn file đáp án, tự tạo luôn 40 câu",
            note: "nhiều hơn, dễ sai hơn",
            tag: "build",
          },
          { label: "Cô tự gõ, không cần AI", note: "app đã có", tag: "have" },
        ],
      },
      {
        id: "ai-boc-sai",
        ask: "Nếu AI đọc sai một vài đáp án?",
        kind: "one",
        options: [
          { label: "Cô sửa tay trong hệ thống là được" },
          { label: "Phải cảnh báo rõ câu nào AI không chắc", note: "cần phát triển", tag: "build" },
        ],
      },
    ],
  },
  {
    num: "08",
    title: "Quy mô & ưu tiên",
    fields: [
      {
        id: "so-de-moi-thang",
        ask: "Khoảng bao nhiêu đề Nghe mới mỗi tháng?",
        kind: "one",
        options: [{ label: "Dưới 5 đề" }, { label: "5–20 đề" }, { label: "Trên 20 đề" }],
      },
      {
        id: "muc-dich",
        ask: "Dùng chủ yếu cho việc gì?",
        kind: "many",
        options: [
          { label: "Thi xếp lớp đầu vào" },
          { label: "Kiểm tra định kỳ trong khoá" },
          { label: "Học viên tự luyện ở nhà" },
        ],
      },
      {
        id: "nguon-tai-lieu",
        ask: "Nguồn audio và đề lấy từ đâu?",
        kind: "one",
        options: [
          { label: "Trung tâm tự soạn / tự thu âm" },
          { label: "Sách Cambridge và nguồn ngoài", note: "cân nhắc bản quyền", tag: "warn" },
        ],
      },
      {
        id: "uu-tien-nhat",
        ask: "Nếu chỉ được làm 1 thứ trước, cô chọn gì?",
        kind: "text",
        placeholder: "Ví dụ: AI đọc đáp án để khỏi gõ tay…",
      },
      {
        id: "ghi-chu",
        ask: "Còn gì cô muốn nói thêm?",
        kind: "longtext",
        placeholder: "Bất cứ điều gì chưa có trong phiếu…",
      },
    ],
  },
];
