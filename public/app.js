// ============================================================================
//  Bộ điều phối giao diện — nối Pha 1 (thuật toán) với Pha 2 (AI).
// ============================================================================
import { runAlgorithm } from "./algorithm.js";

const $ = (id) => document.getElementById(id);

const ideaInput = $("ideaInput");
const runBtn = $("runBtn");
const pipeline = $("pipeline");

let aiAvailable = false;
let lastResult = null;

// --- Kiểm tra pha AI có sẵn không -----------------------------------------
async function checkStatus() {
  try {
    const r = await fetch("/api/status");
    const data = await r.json();
    aiAvailable = Boolean(data.aiAvailable);
    setStatus(
      aiAvailable,
      aiAvailable ? `AI sẵn sàng · ${data.model}` : "AI tắt — chỉ chạy thuật toán"
    );
  } catch {
    aiAvailable = false;
    setStatus(false, "Không kết nối được máy chủ");
  }
}

function setStatus(on, text) {
  $("aiDot").classList.toggle("on", on);
  $("aiStatusText").textContent = text;
}

// --- Ví dụ nhanh -----------------------------------------------------------
document.querySelectorAll(".chip").forEach((chip) =>
  chip.addEventListener("click", () => {
    ideaInput.value = chip.dataset.example;
    ideaInput.focus();
  })
);

// --- Nút sao chép ----------------------------------------------------------
document.querySelectorAll("[data-copy]").forEach((btn) =>
  btn.addEventListener("click", async () => {
    const el = $(btn.dataset.copy);
    const text = el?.innerText?.trim();
    if (!text) return;
    await navigator.clipboard.writeText(text);
    const old = btn.textContent;
    btn.textContent = "Đã chép ✓";
    setTimeout(() => (btn.textContent = old), 1400);
  })
);

// --- Chạy mô hình lai ------------------------------------------------------
runBtn.addEventListener("click", run);
ideaInput.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") run();
});

async function run() {
  const raw = ideaInput.value.trim();
  const result = runAlgorithm(raw);
  if (!result.ok) {
    ideaInput.focus();
    ideaInput.classList.add("shake");
    setTimeout(() => ideaInput.classList.remove("shake"), 500);
    return;
  }

  lastResult = result;
  pipeline.hidden = false;
  renderAlgorithm(result);
  pipeline.scrollIntoView({ behavior: "smooth", block: "start" });

  // Pha 2 — chỉ chạy nếu AI bật.
  if (aiAvailable) {
    await refineWithAI(result.prompt, raw);
  } else {
    showAIDisabled();
  }
}

// --- Render Pha 1 ----------------------------------------------------------
function renderAlgorithm(r) {
  // Các bước thuật toán
  const steps = $("steps");
  steps.innerHTML = "";
  r.steps.forEach((s, i) => {
    const row = document.createElement("div");
    row.className = "step";
    row.style.animationDelay = `${i * 70}ms`;
    row.innerHTML = `<span class="step-label">${s.label}</span><span class="step-value">${escapeHtml(s.value)}</span>`;
    steps.appendChild(row);
  });

  // Điểm chất lượng
  $("qScore").textContent = `${r.quality.total}/100`;
  $("qScore").className = "quality-score " + scoreClass(r.quality.total);

  const bars = $("qBars");
  bars.innerHTML = "";
  r.quality.dims.forEach((d, i) => {
    const pct = (d.score / 20) * 100;
    const bar = document.createElement("div");
    bar.className = "qbar";
    bar.innerHTML = `
      <span class="qbar-name">${d.name}</span>
      <span class="qbar-track"><span class="qbar-fill" style="width:0%"></span></span>`;
    bars.appendChild(bar);
    requestAnimationFrame(() =>
      setTimeout(() => (bar.querySelector(".qbar-fill").style.width = `${pct}%`), 60 + i * 60)
    );
  });

  // Gợi ý cải thiện
  const sug = $("suggestions");
  sug.innerHTML = "";
  if (r.quality.suggestions.length === 0) {
    sug.innerHTML = `<li class="good">✓ Đầu vào đã khá đầy đủ.</li>`;
  } else {
    r.quality.suggestions.forEach((s) => {
      const li = document.createElement("li");
      li.textContent = s;
      sug.appendChild(li);
    });
  }

  // Prompt thuật toán
  $("algoOut").textContent = r.prompt;
}

function scoreClass(n) {
  if (n >= 75) return "high";
  if (n >= 45) return "mid";
  return "low";
}

// --- Pha 2: gọi AI qua SSE -------------------------------------------------
async function refineWithAI(algorithmPrompt, rawInput) {
  const out = $("aiOut");
  const sub = $("aiSub");
  const usage = $("aiUsage");
  out.innerHTML = "";
  usage.textContent = "";
  sub.innerHTML = `<span class="thinking">Claude đang tinh chỉnh…</span>`;
  $("phase2").classList.add("streaming");

  try {
    const resp = await fetch("/api/refine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ algorithmPrompt, rawInput }),
    });

    if (!resp.ok || !resp.body) {
      const err = await resp.json().catch(() => ({}));
      throw new Error(err.message || "Yêu cầu thất bại");
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let acc = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      // Tách từng khối SSE (ngăn bởi dòng trống).
      const blocks = buffer.split("\n\n");
      buffer = blocks.pop() || "";
      for (const block of blocks) {
        const { event, data } = parseSSE(block);
        if (!event) continue;
        if (event === "delta") {
          acc += data.text;
          out.textContent = acc;
        } else if (event === "done") {
          sub.textContent = "Hoàn tất ✓";
          if (data.usage) {
            usage.textContent = `Mô hình: ${data.model} · token vào ${data.usage.input_tokens} · token ra ${data.usage.output_tokens}`;
          }
        } else if (event === "error") {
          throw new Error(data.message);
        }
      }
    }
  } catch (e) {
    out.innerHTML = `<span class="error">⚠ ${escapeHtml(e.message)}</span>\n\nBạn vẫn có thể dùng prompt của thuật toán ở bên trái.`;
    sub.textContent = "Có lỗi xảy ra";
  } finally {
    $("phase2").classList.remove("streaming");
  }
}

function parseSSE(block) {
  let event = null;
  let data = {};
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) {
      try {
        data = JSON.parse(line.slice(5).trim());
      } catch {
        /* ignore */
      }
    }
  }
  return { event, data };
}

function showAIDisabled() {
  $("aiSub").textContent = "Pha AI đang tắt";
  $("aiOut").innerHTML = `<span class="placeholder">Đặt biến môi trường <code>ANTHROPIC_API_KEY</code> rồi khởi động lại máy chủ để bật pha AI.\nHiện tại bạn có thể dùng trực tiếp prompt của thuật toán bên trái.</span>`;
  $("aiUsage").textContent = "";
}

function escapeHtml(s) {
  return String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
}

checkStatus();
