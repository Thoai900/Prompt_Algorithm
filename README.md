# Prompt Algorithm — Mô hình lai Thuật toán × AI

Một trang web công nghệ hiện đại, tương tác, minh hoạ một **mô hình lai (hybrid)**
để tạo prompt chất lượng cao:

1. **Pha 1 — Thuật toán** (tất định, chạy ngay trên trình duyệt): phân loại ý
   định, suy ra vai trò & giọng điệu, **chấm điểm chất lượng đầu vào** theo 5
   tiêu chí, và lắp ráp một prompt có cấu trúc theo khuôn mẫu. Không gọi mạng,
   không AI — cùng một đầu vào luôn cho cùng một đầu ra.
2. **Pha 2 — AI** (Claude của Anthropic): nhận prompt do thuật toán dựng và
   **tinh chỉnh** cho sắc bén hơn, kết quả được **stream** trực tiếp về giao diện.

> Thiết kế theo đúng yêu cầu: **thuật toán trước, AI sau.**

## Vì sao lại lai?

| | Thuật toán (Pha 1) | AI (Pha 2) |
|---|---|---|
| Tốc độ | Tức thời, 0ms mạng | Phụ thuộc API |
| Tính ổn định | Tất định, dễ kiểm thử | Sáng tạo, linh hoạt |
| Chi phí | Miễn phí | Tính theo token |
| Vai trò | Dựng khung, chấm điểm, bắt thiếu sót | Mài giũa ngôn từ, bổ sung tinh tế |

Thuật toán đảm bảo *cấu trúc và tính nhất quán*; AI mang lại *chất lượng và sắc thái*.
Nếu chưa cấu hình API key, trang vẫn hoạt động đầy đủ ở chế độ chỉ-thuật-toán.

## Cài đặt & chạy

```bash
npm install
cp .env.example .env      # rồi điền ANTHROPIC_API_KEY (tuỳ chọn)
npm start
```

Mở http://localhost:3000

- **Có** `ANTHROPIC_API_KEY` → bật cả hai pha.
- **Không** có key → vẫn chạy, chỉ hiển thị kết quả Pha thuật toán.

## Cấu trúc dự án

```
.
├── server.js              # Express + endpoint AI (/api/refine) stream qua SSE
├── public/
│   ├── index.html         # Giao diện
│   ├── styles.css         # Giao diện tối, hiệu ứng chuyển động
│   ├── algorithm.js       # PHA 1 — thuật toán tất định (chạy ở trình duyệt)
│   └── app.js             # Điều phối: nối Pha 1 → Pha 2, xử lý stream
├── .env.example
└── package.json
```

## Pha AI dùng gì?

- Mô hình: `claude-opus-4-8`
- SDK chính thức: [`@anthropic-ai/sdk`](https://www.npmjs.com/package/@anthropic-ai/sdk)
- Bật *adaptive thinking* và **stream** kết quả về client qua Server-Sent Events.

## Phím tắt

- `Ctrl/⌘ + Enter` trong ô nhập để chạy nhanh mô hình lai.
