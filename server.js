// Prompt Algorithm — backend server
// Serves the static frontend and exposes the AI refinement phase.
//
// Kiến trúc mô hình lai (hybrid):
//   1. THUẬT TOÁN  -> chạy hoàn toàn ở trình duyệt (public/algorithm.js), tất định.
//   2. AI          -> endpoint /api/refine ở đây, gọi Claude để tinh chỉnh kết quả.
//
// Nếu không có ANTHROPIC_API_KEY, server vẫn chạy và báo cho frontend biết để
// dùng riêng kết quả của thuật toán (graceful fallback).

import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const MODEL = "claude-opus-4-8";

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

// Khởi tạo client Anthropic chỉ khi có API key.
const apiKey = process.env.ANTHROPIC_API_KEY;
const client = apiKey ? new Anthropic({ apiKey }) : null;

// Trạng thái: frontend hỏi xem pha AI có sẵn sàng không.
app.get("/api/status", (_req, res) => {
  res.json({ aiAvailable: Boolean(client), model: MODEL });
});

const SYSTEM_PROMPT = `Bạn là chuyên gia kỹ thuật prompt (prompt engineering).
Người dùng đã chạy một THUẬT TOÁN tất định để dựng sẵn một prompt có cấu trúc.
Nhiệm vụ của bạn — pha AI — là TINH CHỈNH prompt đó để nó sắc bén, rõ ràng và hiệu quả hơn,
nhưng vẫn giữ nguyên ý định gốc và bố cục có cấu trúc.

Yêu cầu đầu ra:
- Trả về DUY NHẤT prompt đã cải tiến, viết bằng tiếng Việt (trừ khi ý định gốc là ngôn ngữ khác).
- Giữ các phần có nhãn rõ ràng (Vai trò, Bối cảnh, Nhiệm vụ, Ràng buộc, Định dạng đầu ra).
- Bổ sung chi tiết còn thiếu một cách hợp lý, loại bỏ phần thừa, làm câu chữ chính xác.
- Không thêm lời dẫn kiểu "Đây là prompt..." — trả thẳng nội dung prompt.`;

app.post("/api/refine", async (req, res) => {
  if (!client) {
    res.status(503).json({
      error: "ai_unavailable",
      message: "Chưa cấu hình ANTHROPIC_API_KEY. Đang dùng kết quả thuật toán.",
    });
    return;
  }

  const { algorithmPrompt, rawInput } = req.body ?? {};
  if (!algorithmPrompt || typeof algorithmPrompt !== "string") {
    res.status(400).json({ error: "bad_request", message: "Thiếu algorithmPrompt." });
    return;
  }

  // Stream kết quả về client qua Server-Sent Events cho cảm giác tương tác.
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const send = (event, data) =>
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  try {
    const userMessage = [
      "Ý tưởng gốc của người dùng:",
      "```",
      (rawInput || "(không có)").trim(),
      "```",
      "",
      "Prompt do thuật toán dựng sẵn:",
      "```",
      algorithmPrompt.trim(),
      "```",
      "",
      "Hãy tinh chỉnh và trả về phiên bản tốt hơn.",
    ].join("\n");

    const stream = client.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userMessage }],
    });

    stream.on("text", (delta) => send("delta", { text: delta }));

    const final = await stream.finalMessage();
    send("done", {
      model: final.model,
      usage: final.usage,
      stopReason: final.stop_reason,
    });
  } catch (err) {
    const message =
      err instanceof Anthropic.APIError
        ? `Lỗi API (${err.status}): ${err.message}`
        : `Lỗi: ${err?.message || err}`;
    send("error", { message });
  } finally {
    res.end();
  }
});

app.listen(PORT, () => {
  console.log(`\n  Prompt Algorithm đang chạy:  http://localhost:${PORT}`);
  console.log(`  Pha AI (${MODEL}):           ${client ? "BẬT" : "TẮT (đặt ANTHROPIC_API_KEY để bật)"}\n`);
});
