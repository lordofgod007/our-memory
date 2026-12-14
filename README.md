# OUR MEMORY — A Journey to Us

เว็บไซต์ขอเป็นแฟนธีมเรือล่องทะเลแห่งความทรงจำ สร้างด้วย React + Vite + Supabase

## 1) ติดตั้งและเปิดเว็บ
ต้องมี Node.js LTS

```bash
npm install
npm run dev
```

## 2) เชื่อม Supabase
1. สร้างโปรเจกต์ที่ https://supabase.com/
2. เปิด SQL Editor แล้วรันไฟล์ `supabase/schema.sql`
3. ไปที่ Storage สร้าง bucket ชื่อ `memories` และตั้งเป็น Public
4. ตั้ง Storage policies ให้ทุกคนอ่านได้ และเฉพาะผู้ใช้ที่ login แล้วเพิ่ม/แก้ไข/ลบไฟล์ได้
5. ไปที่ Project Settings → API แล้วคัดลอก Project URL และ anon/public key
6. คัดลอก `.env.example` เป็น `.env` แล้วใส่ค่า:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

7. สร้างผู้ดูแลที่ Authentication → Users (หรือเปิด Email sign-up ชั่วคราวแล้วสมัคร จากนั้นปิดการสมัคร)
8. รีสตาร์ต `npm run dev`

## 3) การใช้งาน
- หน้าแรก `/` เป็นประสบการณ์ของผู้รับลิงก์
- หน้า `/admin` สำหรับผู้ดูแล (กดไอคอนเฟือง หรือเปิด URL โดยตรง)
- เพิ่มรูปพร้อมชื่อ คำบรรยาย และวันที่
- ใส่ URL ไฟล์เสียงที่เข้าถึงได้โดยตรง เช่น `.mp3` ในการตั้งค่าเพลง
- เพลงจะเริ่มหลังผู้ชมกด “เริ่มออกเดินทาง” เนื่องจากเบราว์เซอร์บล็อก autoplay ที่ไม่มีการโต้ตอบ

## 4) ก่อนเผยแพร่จริง
- เปลี่ยนภาพตัวอย่างในฐานข้อมูลเป็นภาพของคุณ
- ตั้งรหัสผ่านผู้ดูแลที่คาดเดายาก และอย่าแชร์บัญชี admin
- ตรวจสอบ Storage policies ให้ตรงตามคำแนะนำ
- หากต้องการป้องกันหน้าเว็บด้วยรหัสผ่านสำหรับผู้รับ ให้เพิ่มระบบ access code/server-side validation ก่อนเผยแพร่ (เวอร์ชันนี้เป็นลิงก์ที่เปิดดูได้)
- ใช้ URL เพลงที่อนุญาตให้ฝัง/เล่นจากเว็บของคุณได้ การวางลิงก์หน้า YouTube/Spotify ไม่ใช่ direct audio URL

## หมายเหตุความปลอดภัย
อย่านำ `service_role` key ไปใส่ในไฟล์ `.env` ฝั่ง Vite หรือโค้ดหน้าเว็บเด็ดขาด ใช้เฉพาะ anon/public key และ RLS policies เท่านั้น.


## Premium visual update
- Animated couple-on-boat welcome scene and voyage scene
- Scrapbook/Polaroid-style memory presentation
- Extra ambient lantern, moonlight, sparkle, and proposal glow effects
- Animated progress caption


## Admin memory manager update
The Admin memory list now supports:
- Delete memory row and its Storage object (the row is deleted first; if Storage deletion is denied, the UI reports the leftover object path).
- Edit title, caption, and date.
- Replace image: uploads the new image, updates the row, then removes the old Storage object.
- Move memories up/down by swapping `sort_order` values.
- Browser confirmation before deleting.

The app uses `our_memory_settings` (not `site_settings`) to avoid colliding with an existing project table.

### Required Supabase permissions
Run the updated `supabase/schema.sql` in SQL Editor. The current user must be authenticated for Admin operations. For Storage, the `memories` bucket needs authenticated INSERT, UPDATE and DELETE policies scoped to `bucket_id = 'memories'`, plus public read because the bucket is public.

Note: Supabase Database and Storage are separate services, so a cross-service delete cannot be a single atomic transaction. The UI deletes the database row first and then removes the Storage object; if Storage removal fails, it reports the remaining file path so it can be cleaned up.
