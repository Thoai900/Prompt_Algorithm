// ============================================================================
//  PHA 1 — THUẬT TOÁN (tất định, chạy hoàn toàn trên trình duyệt)
// ============================================================================
//  Nhận một ý tưởng thô của người dùng và biến nó thành một prompt có cấu trúc
//  bằng các quy tắc cố định: phân loại ý định, trích từ khoá, chấm điểm chất
//  lượng, suy luận các phần còn thiếu, rồi lắp ráp theo khuôn mẫu.
//
//  Không gọi mạng, không AI — cùng một đầu vào luôn cho cùng một đầu ra.
// ============================================================================

// Từ khoá nhận diện ý định. Mỗi ý định có vai trò & định dạng mặc định.
const INTENTS = [
  {
    id: "code",
    label: "Lập trình",
    keywords: ["code", "hàm", "function", "bug", "lỗi", "api", "thuật toán",
      "react", "python", "js", "java", "sql", "regex", "script", "deploy",
      "component", "test", "refactor", "lập trình", "phần mềm"],
    role: "một kỹ sư phần mềm cấp cao",
    format: "Mã nguồn có chú thích, kèm giải thích ngắn gọn các quyết định kỹ thuật.",
  },
  {
    id: "write",
    label: "Viết nội dung",
    keywords: ["viết", "bài", "blog", "email", "kịch bản", "story", "content",
      "caption", "quảng cáo", "slogan", "thơ", "essay", "tóm tắt", "summary",
      "dịch", "translate", "biên tập"],
    role: "một cây bút chuyên nghiệp",
    format: "Văn bản hoàn chỉnh, có tiêu đề và bố cục rõ ràng.",
  },
  {
    id: "analyze",
    label: "Phân tích",
    keywords: ["phân tích", "so sánh", "đánh giá", "analyze", "compare",
      "data", "dữ liệu", "thống kê", "xu hướng", "insight", "research",
      "nghiên cứu", "ưu nhược", "swot"],
    role: "một chuyên gia phân tích",
    format: "Phân tích có cấu trúc: luận điểm chính, bằng chứng, kết luận.",
  },
  {
    id: "design",
    label: "Thiết kế / Ý tưởng",
    keywords: ["thiết kế", "design", "ui", "ux", "ý tưởng", "brainstorm",
      "sáng tạo", "logo", "màu", "layout", "concept", "đặt tên", "name"],
    role: "một nhà thiết kế sáng tạo",
    format: "Danh sách ý tưởng kèm mô tả ngắn và lý do đề xuất.",
  },
  {
    id: "explain",
    label: "Giải thích / Học tập",
    keywords: ["giải thích", "explain", "là gì", "cách", "how", "hướng dẫn",
      "tutorial", "học", "dạy", "khái niệm", "ví dụ", "tại sao", "why"],
    role: "một người thầy giỏi giải thích",
    format: "Giải thích từ cơ bản đến nâng cao, kèm ví dụ minh hoạ cụ thể.",
  },
];

const DEFAULT_INTENT = {
  id: "general",
  label: "Tổng quát",
  role: "một trợ lý AI thông thái và cẩn thận",
  format: "Câu trả lời rõ ràng, có cấu trúc, đi thẳng vào trọng tâm.",
};

// Gợi ý giọng điệu suy ra từ ngữ cảnh.
const TONE_HINTS = [
  { kw: ["chuyên nghiệp", "trang trọng", "formal", "doanh nghiệp"], tone: "chuyên nghiệp, trang trọng" },
  { kw: ["thân thiện", "casual", "gần gũi", "vui"], tone: "thân thiện, gần gũi" },
  { kw: ["ngắn gọn", "súc tích", "tóm tắt", "concise"], tone: "ngắn gọn, súc tích" },
  { kw: ["chi tiết", "đầy đủ", "kỹ", "detailed"], tone: "chi tiết, đầy đủ" },
];

function normalize(text) {
  return text.toLowerCase().normalize("NFC");
}

// --- Bước 1: phân loại ý định bằng cách đếm từ khoá khớp ------------------
function detectIntent(text) {
  const t = normalize(text);
  let best = DEFAULT_INTENT;
  let bestScore = 0;
  for (const intent of INTENTS) {
    const score = intent.keywords.reduce(
      (n, kw) => (t.includes(kw) ? n + 1 : n),
      0
    );
    if (score > bestScore) {
      bestScore = score;
      best = intent;
    }
  }
  return { intent: best, confidence: bestScore };
}

// --- Bước 2: suy ra giọng điệu --------------------------------------------
function detectTone(text) {
  const t = normalize(text);
  for (const h of TONE_HINTS) {
    if (h.kw.some((kw) => t.includes(kw))) return h.tone;
  }
  return "rõ ràng, trung tính";
}

// --- Bước 3: chấm điểm chất lượng đầu vào (0–100) --------------------------
//  Năm tiêu chí, mỗi tiêu chí 20 điểm. Cũng sinh ra danh sách gợi ý cải thiện.
function scoreInput(text) {
  const t = normalize(text);
  const words = t.split(/\s+/).filter(Boolean);
  const dims = [];
  const suggestions = [];

  // Độ dài / độ cụ thể
  const lengthScore = Math.min(20, Math.round((words.length / 25) * 20));
  dims.push({ name: "Độ cụ thể", score: lengthScore });
  if (words.length < 8) suggestions.push("Mô tả chi tiết hơn — yêu cầu hiện còn quá ngắn.");

  // Có nêu bối cảnh không
  const hasContext = /vì|để|cho|khi|trong|with|for|context|bối cảnh|dự án/.test(t);
  dims.push({ name: "Bối cảnh", score: hasContext ? 20 : 6 });
  if (!hasContext) suggestions.push("Bổ sung bối cảnh: dùng để làm gì, cho ai, trong tình huống nào.");

  // Có nêu đối tượng không
  const hasAudience = /người dùng|khách hàng|học sinh|sinh viên|trẻ em|chuyên gia|audience|đối tượng|cho ai/.test(t);
  dims.push({ name: "Đối tượng", score: hasAudience ? 20 : 8 });
  if (!hasAudience) suggestions.push("Chỉ rõ đối tượng người đọc/người dùng mục tiêu.");

  // Có nêu ràng buộc không
  const hasConstraint = /không|phải|tối đa|tối thiểu|trong vòng|giới hạn|chỉ|must|limit|từ|đến|số/.test(t);
  dims.push({ name: "Ràng buộc", score: hasConstraint ? 20 : 8 });
  if (!hasConstraint) suggestions.push("Thêm ràng buộc cụ thể: độ dài, công nghệ, điều cần tránh…");

  // Có nêu định dạng đầu ra mong muốn không
  const hasFormat = /dạng|định dạng|bảng|danh sách|json|markdown|bullet|format|liệt kê|đoạn văn/.test(t);
  dims.push({ name: "Định dạng", score: hasFormat ? 20 : 10 });
  if (!hasFormat) suggestions.push("Nêu định dạng đầu ra mong muốn (bảng, danh sách, JSON…).");

  const total = dims.reduce((s, d) => s + d.score, 0);
  return { total, dims, suggestions };
}

// --- Bước 4: lắp ráp prompt có cấu trúc -----------------------------------
function buildPrompt({ raw, intent, tone }) {
  const idea = raw.trim().replace(/\s+/g, " ");
  return [
    `# Vai trò`,
    `Bạn là ${intent.role}.`,
    ``,
    `# Bối cảnh`,
    `Người dùng cần: ${idea}`,
    ``,
    `# Nhiệm vụ`,
    `Thực hiện yêu cầu trên một cách kỹ lưỡng. Nếu thiếu thông tin, hãy nêu giả định hợp lý thay vì bỏ qua.`,
    ``,
    `# Ràng buộc`,
    `- Giọng điệu: ${tone}.`,
    `- Đi thẳng vào trọng tâm, tránh lan man.`,
    `- Đảm bảo chính xác; nếu không chắc, nói rõ mức độ chắc chắn.`,
    ``,
    `# Định dạng đầu ra`,
    intent.format,
  ].join("\n");
}

// --- Hàm chính: chạy toàn bộ pha thuật toán --------------------------------
export function runAlgorithm(rawInput) {
  const raw = (rawInput || "").trim();
  if (!raw) {
    return { ok: false, message: "Hãy nhập ý tưởng của bạn trước." };
  }

  const { intent, confidence } = detectIntent(raw);
  const tone = detectTone(raw);
  const quality = scoreInput(raw);
  const prompt = buildPrompt({ raw, intent, tone });

  // Các bước hiển thị để minh hoạ "thuật toán đang làm gì".
  const steps = [
    { label: "Phân loại ý định", value: `${intent.label}${confidence ? ` (${confidence} từ khoá khớp)` : " (mặc định)"}` },
    { label: "Vai trò gán", value: intent.role },
    { label: "Giọng điệu suy ra", value: tone },
    { label: "Điểm chất lượng đầu vào", value: `${quality.total}/100` },
  ];

  return {
    ok: true,
    intent,
    tone,
    quality,
    prompt,
    steps,
  };
}
