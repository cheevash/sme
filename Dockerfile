# ใช้ Node.js version ล่าสุด (LTS) เป็น base image
FROM node:18-alpine AS base

# 1. ติดตั้ง dependencies ที่จำเป็น
FROM base AS deps
# เช็คว่ามี libc6-compat ไหม เพราะบาง package ต้องการ
RUN apk add --no-cache libc6-compat
WORKDIR /app

# คัดลอกเฉพาะไฟล์ที่เกี่ยวกับ dependency เพื่อใช้ประโยชน์จาก Docker cache
COPY package.json package-lock.json* ./
RUN npm ci

# 2. Build โค้ด
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# สร้าง production build (ใน next.config.ts ต้องตั้งค่า output: "standalone" ด้วย)
RUN npm run build

# 3. นำไปรันใช้งานจริง (Production Image)
FROM base AS runner
WORKDIR /app

ENV NODE_ENV production
# ปิด Telemetry ของ Next.js
ENV NEXT_TELEMETRY_DISABLED 1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# คัดลอกโฟลเดอร์ public เพื่อให้เสิร์ฟ static files ได้
COPY --from=builder /app/public ./public

# คัดลอกเฉพาะโฟลเดอร์ standalone ที่ผ่านการ build แบบลดขนาดแล้ว
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT 3000

# รัน server
CMD ["node", "server.js"]
