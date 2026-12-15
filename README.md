# 🐴 Cờ Cá Ngựa Party 2D (2–8 Người)

Game web Cờ Cá Ngựa 2D chơi online realtime cho **2–8 người**, hỗ trợ bàn **4 người cổ điển** và **8 người bát giác**, tích hợp **Bot AI**, **Chat realtime**, **Emote khịa nhanh**, hiệu ứng âm thanh Web Audio và lưu trạng thái phòng bằng **Upstash Redis**.

## 🚀 Chạy thử trên máy (Local)

```bash
npm install
npm start
```

Mở trình duyệt tại `http://localhost:3000`.  
*(Không cần cấu hình Redis vẫn chạy được ngay ở local nhờ chế độ RAM dự phòng.)*

## ☁️ Deploy lên Render + Upstash Redis

1. **Tạo Redis miễn phí trên Upstash:**
   - Truy cập [upstash.com](https://upstash.com) → tạo database Redis mới (chọn region gần Việt Nam như Singapore).
   - Copy 2 biến: `UPSTASH_REDIS_REST_URL` và `UPSTASH_REDIS_REST_TOKEN`.

2. **Deploy lên Render:**
   - Đẩy thư mục này lên GitHub repo của bạn.
   - Trên [render.com](https://render.com), chọn **New → Web Service** (hoặc **Blueprint** dùng sẵn file `render.yaml`).
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Vào mục **Environment** thêm 2 biến:
     - `UPSTASH_REDIS_REST_URL`
     - `UPSTASH_REDIS_REST_TOKEN`
   - Deploy xong là có link chia sẻ cho nhóm bạn 8 người cùng chơi!

## ✨ Tính năng chính
- **Bàn cờ động:** 2–4 người dùng bàn vuông cổ điển; 6–8 người tự chuyển bàn **Bát Giác 8 màu**.
- **Server-authoritative:** Tung xí ngầu, kiểm tra nước đi, đá quân, đếm ngược lượt AFK đều chạy trên Node.js.
- **Chat & Emote realtime:** Khung chat trong phòng chờ + trong trận, nút chat nhanh 1 chạm, bong bóng thoại nổi trực tiếp trên bàn cờ.
- **Upstash Redis Snapshot:** Lưu trạng thái phòng với TTL 2 giờ, giữ hot state trong RAM để tiết kiệm quota Upstash.
