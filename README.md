# voom — AI Affiliate Short-Video Studio & 4-Channel Auto-Publisher

ระบบสร้างคลิปสั้นปักตะกร้าอัตโนมัติครบวงจร (Shopee / Lazada / TikTok Affiliate) พร้อม **AI Auto-Content Ideation Engine** คิดหัวข้อคอนเทนต์ไวรัลรายวัน เขียนสคริปต์ภาษาไทย เรนเดอร์วิดีโอแนวตั้ง 9:16 และตั้งคิวโพสต์อัตโนมัติลง **TikTok, YouTube Shorts, Instagram Reels และ Facebook Page** เชื่อมต่อฐานข้อมูล **VOOM self-hosted REST API**

---

## สารบัญ (Table of Contents)

1. [ฟีเจอร์หลัก (Core Features)](#1-ฟีเจอร์หลัก-core-features)
2. [สถาปัตยกรรมระบบ (System Architecture)](#2-สถาปัตยกรรมระบบ-system-architecture)
3. [VOOM API Data Models & REST Specification](#3-voom-api-data-models--rest-specification)
   - [`VideoProject` Schema & Endpoints](#videoproject)
   - [`ScheduledPost` Schema & Endpoints](#scheduledpost)
   - [`User` Schema & Endpoints](#user)
4. [Backend Functions & Automated Workflows](#4-backend-functions--automated-workflows)
5. [การตั้งค่า Environment Variables (`.env`)](#5-การตั้งค่า-environment-variables-env)
6. [การรันในเครื่องและการ Deploy ขึ้น Production](#6-การรันในเครื่องและการ-deploy-ขึ้น-production)

---

## 1. ฟีเจอร์หลัก (Core Features)

* **AI Auto-Content Ideation Engine (`ideateContentBatch` & `ideationScheduler`)**:
  * ดึงไอเดียจาก **3 แหล่งข้อมูลอัจฉริยะ**:
    1. **Marketplace Trends**: สินค้าขายดีรายวันจาก Shopee, Lazada และ TikTok Shop
    2. **Project Remix**: วิเคราะห์และต่อยอดมุมมองใหม่จากโปรเจกต์เดิมที่ทำยอดวิวได้ดี
    3. **Google Search Grounding**: ค้นหาเทรนด์ไวรัลเรียลไทม์จากเว็บด้วย Gemini Search Grounding
  * สั่งสร้างแบบชุด (**1-Click Batch Pipeline**: 1–5 โปรเจกต์ต่อรอบ) และตั้งเวลาคิดคอนเทนต์อัตโนมัติรายวัน (`07:30`, `11:30`, `19:00` น. เวลาไทย UTC+7)
* **Pipeline Studio (Affiliate Link → 9:16 Video)**:
  * วิเคราะห์ลิงก์สินค้า Shopee / Lazada สกัดจุดเด่น ราคา กลุ่มเป้าหมาย และแต่งสคริปต์พากย์ไทยพร้อม Hook 3 วินาทีแรก
  * สร้างวิดีโอสั้นแนวตั้ง 9:16 และแคปชันแยกเฉพาะสำหรับทั้ง 4 แพลตฟอร์ม
* **4-Channel Auto-Publisher (`publishDuePosts`)**:
  * รองรับการล็อกอินเชื่อมต่อบัญชีจริงผ่าน OAuth 2.0 Popup และการโพสต์อัตโนมัติลง **TikTok**, **YouTube Shorts**, **Instagram Reels**, และ **Facebook Page**
* **3D Product Stage & Bioscience Verifier**:
  * จัดฉากสินค้า 3 มิติและตรวจสอบคำโฆษณาอาหารเสริม/สกินแคร์ตามเกณฑ์ อย.
* **Google Drive Asset Manager**:
  * เชื่อมต่อ Google Drive OAuth เพื่อนำเข้าฟุตเทจและสำรองไฟล์วิดีโอที่เรนเดอร์เสร็จแล้ว

---

## 2. สถาปัตยกรรมระบบ (System Architecture)

* **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + Three.js (`@react-three/fiber`) + Motion
* **Backend**: Node.js + Express (`server.ts`) + `@google/genai` SDK + VOOM self-hosted REST API
* **Persistence status**: Current Express store is in-memory and does not survive restarts. Durable Supabase/Postgres storage, RLS, and migration of existing records are separate required work before Production.

---

## 3. VOOM API Data Models & REST Specification

### `VideoProject`

#### Schema

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `product_link` | `string` | **Yes** | ลิงก์สินค้า Affiliate (Shopee / Lazada / TikTok) |
| `marketplace` | `shopee`, `lazada` | | แพลตฟอร์มแหล่งที่มาของสินค้า |
| `product_name` | `string` | | ชื่อสินค้า |
| `brand` | `string` | | แบรนด์หรือชื่อร้านค้า |
| `price` | `string` | | ราคาสินค้า |
| `key_benefits` | `array` | | จุดเด่นสินค้า (Key selling points) |
| `target_audience` | `string` | | กลุ่มเป้าหมายของคลิป |
| `tone` | `string` | | โทนการเล่าเรื่องและเสียงพากย์ |
| `hook` | `string` | | ประโยคเปิดคลิปหยุดนิ้วใน 3 วินาทีแรก |
| `voiceover_text` | `string` | | บทพากย์เสียงภาษาไทยฉบับเต็ม |
| `video_prompt` | `string` | | Prompt สำหรับสร้างวิดีโอแนวตั้ง 9:16 |
| `script_scenes` | `array` | | รายละเอียดซีนย่อยของวิดีโอ |
| `caption_tiktok` | `string` | | แคปชันสำหรับ TikTok |
| `caption_youtube` | `string` | | แคปชันสำหรับ YouTube Shorts |
| `caption_instagram` | `string` | | แคปชันสำหรับ Instagram Reels |
| `caption_facebook` | `string` | | แคปชันสำหรับ Facebook Page |
| `hashtags` | `array` | | แฮชแท็กสำหรับโปรโมทคลิป |
| `video_url` | `string` | | URL วิดีโอ 9:16 ที่เรนเดอร์เสร็จแล้ว |
| `channels` | `array` | | ช่องทางโซเชียลเป้าหมาย (`tiktok`, `youtube`, `instagram`, `facebook`) |
| `auto_post` | `boolean` | | เปิด/ปิดการส่งเข้าคิวโพสต์อัตโนมัติทันทีที่คลิปพร้อม |
| `status` | `analyzing`, `script_ready`, `rendering`, `ready`, `failed` | **Yes** | สถานะของโปรเจกต์วิดีโอ |
| `error` | `string` | | ข้อความแจ้งเตือนกรณีเกิดข้อผิดพลาด |
| `id` | `string` | | Unique record identifier |
| `created_date` | `string` | | Record creation timestamp |
| `updated_date` | `string` | | Record last update timestamp |
| `created_by_id` | `string` | | ID of the user who created the record |

#### Endpoints (`VideoProject`)

* `GET /entities/VideoProject` — `fetch("/api/entities/VideoProject")`
* `POST /entities/VideoProject` — `fetch("/api/entities/VideoProject", { method: "POST", body: JSON.stringify(data) })`
* `DELETE /entities/VideoProject` — `fetch("/api/entities/VideoProject", { method: "DELETE", body: JSON.stringify(filter) })`
* `POST /entities/VideoProject/bulk` — `fetch("/api/entities/VideoProject/bulk", { method: "POST" })`
* `PUT /entities/VideoProject/bulk` — Bulk update records via REST API
* `PATCH /entities/VideoProject/update-many` — Update many records by query via REST API
* `GET /entities/VideoProject/{VideoProject_id}` — `fetch(`/api/entities/VideoProject/${recordId}`)`
* `PUT /entities/VideoProject/{VideoProject_id}` — `fetch(`/api/entities/VideoProject/${recordId}`, { method: "PUT", body: JSON.stringify(data) })`
* `DELETE /entities/VideoProject/{VideoProject_id}` — `fetch(`/api/entities/VideoProject/${recordId}`, { method: "DELETE" })`
* `PUT /entities/VideoProject/{VideoProject_id}/restore` — `fetch(`/api/entities/VideoProject/${recordId}/restore`, { method: "PUT" })`

---

### `ScheduledPost`

#### Schema

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `project_id` | `string` | **Yes** | รหัสโปรเจกต์ `VideoProject` ต้นทาง |
| `product_name` | `string` | | ชื่อสินค้าที่โพสต์ |
| `platform` | `tiktok`, `youtube`, `instagram`, `facebook` | **Yes** | แพลตฟอร์มปลายทาง |
| `caption` | `string` | | แคปชันและแฮชแท็กที่ใช้โพสต์ |
| `video_url` | `string` | | URL ไฟล์วิดีโอสำหรับอัปโหลด |
| `scheduled_at` | `string` | | เวลาที่ตั้งคิวโพสต์ (`HH:mm` ตามเวลาไทย หรือ ISO-8601) |
| `status` | `queued`, `posted`, `failed`, `needs_connection` | **Yes** | สถานะคิวโพสต์ |
| `published_url` | `string` | | ลิงก์โพสต์จริงบนแพลตฟอร์มหลังอัปโหลดสำเร็จ |
| `error` | `string` | | สาเหตุกรณีโพสต์ไม่สำเร็จหรือยังไม่เชื่อมต่อบัญชี |
| `id` | `string` | | Unique record identifier |
| `created_date` | `string` | | Record creation timestamp |
| `updated_date` | `string` | | Record last update timestamp |
| `created_by_id` | `string` | | ID of the user who created the record |

#### Endpoints (`ScheduledPost`)

* `GET /entities/ScheduledPost` — `fetch("/api/entities/ScheduledPost")`
* `POST /entities/ScheduledPost` — `fetch("/api/entities/ScheduledPost", { method: "POST", body: JSON.stringify(data) })`
* `DELETE /entities/ScheduledPost` — `fetch("/api/entities/ScheduledPost", { method: "DELETE", body: JSON.stringify(filter) })`
* `POST /entities/ScheduledPost/bulk` — `fetch("/api/entities/ScheduledPost/bulk", { method: "POST" })`
* `PUT /entities/ScheduledPost/bulk` — Bulk update records via REST API
* `PATCH /entities/ScheduledPost/update-many` — Update many records by query via REST API
* `GET /entities/ScheduledPost/{ScheduledPost_id}` — `fetch(`/api/entities/ScheduledPost/${recordId}`)`
* `PUT /entities/ScheduledPost/{ScheduledPost_id}` — `fetch(`/api/entities/ScheduledPost/${recordId}`, { method: "PUT", body: JSON.stringify(data) })`
* `DELETE /entities/ScheduledPost/{ScheduledPost_id}` — `fetch(`/api/entities/ScheduledPost/${recordId}`, { method: "DELETE" })`
* `PUT /entities/ScheduledPost/{ScheduledPost_id}/restore` — `fetch(`/api/entities/ScheduledPost/${recordId}/restore`, { method: "PUT" })`

---

### `User`

#### Schema

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `email` | `string` | **Yes** | The email of the user |
| `full_name` | `string` | **Yes** | The full name of the user |
| `role` | `admin`, `user` | **Yes** | The role of the user in the app |
| `id` | `string` | | Unique record identifier |
| `created_date` | `string` | | Record creation timestamp |
| `updated_date` | `string` | | Record last update timestamp |
| `created_by_id` | `string` | | ID of the user who created the record |

#### Endpoints (`User`)

* `GET /entities/User` — `fetch("/api/entities/User")`
* `POST /entities/User` — `fetch("/api/entities/User", { method: "POST", body: JSON.stringify(data) })`
* `GET /entities/User/{User_id}` — `fetch(`/api/entities/User/${recordId}`)`
* `PUT /entities/User/{User_id}` — `fetch(`/api/entities/User/${recordId}`, { method: "PUT", body: JSON.stringify(data) })`
* `DELETE /entities/User/{User_id}` — `fetch(`/api/entities/User/${recordId}`, { method: "DELETE" })`

---

## 4. Backend Functions & Automated Workflows

| Function / Endpoint | Method | Description |
| --- | --- | --- |
| `/api/functions/publishDuePosts` | `POST` | ตรวจสอบรายการ `ScheduledPost` ที่ `status === "queued"` และถึงเวลาโพสต์ (`scheduled_at <= เวลาปัจจุบัน`) เพื่อยิง API โพสต์จริงลง TikTok, YouTube Shorts, Instagram Reels และ Facebook Page |
| `/api/functions/ideateContentBatch` | `POST` | ให้ AI คิดหัวข้อคอนเทนต์อัตโนมัติจาก 3 แหล่งข้อมูล (เทรนด์สินค้าขายดี, ต่อยอดโปรเจกต์เดิม, Google Search Grounding) พร้อมสร้าง `VideoProject` เรนเดอร์คลิป และตั้งคิว `ScheduledPost` 4 ช่องทางครบวงจร |
| `/api/functions/ideationScheduler` | `GET / POST` | ตั้งค่าและตรวจสอบตารางเวลาคิดคอนเทนต์อัตโนมัติรายวัน (`07:30`, `11:30`, `19:00` น.) |
| `/api/functions/runAutoPilotCycle` | `POST` | รันวงจรสร้างโปรเจกต์เดี่ยวแบบอัตโนมัติเต็มรูปแบบ (End-to-End Auto-Pilot) |
| `/api/functions/channelStatus` | `POST` | เชื่อมต่อ ทดสอบ หรือสลับสถานะบัญชีโซเชียลทั้ง 4 แพลตฟอร์ม |

---

## 5. การตั้งค่า Environment Variables (`.env`)

คัดลอกไฟล์ `.env.example` เป็น `.env` และกำหนดค่าดังนี้:

```env
# Gemini API Key (สำหรับ AI คิดคอนเทนต์ ค้นหาเทรนด์เว็บ สคริปต์ และเรนเดอร์วิดีโอ)
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

# URL ของระบบเมื่อขึ้น Production
APP_URL="https://your-production-domain.run.app"

# OAuth 2.0 Credentials สำหรับเชื่อมต่อ 4 ช่องทางโซเชียลจริง
TIKTOK_CLIENT_KEY=""
TIKTOK_CLIENT_SECRET=""
TIKTOK_ACCESS_TOKEN=""

YOUTUBE_CLIENT_ID=""
YOUTUBE_CLIENT_SECRET=""
YOUTUBE_ACCESS_TOKEN=""

INSTAGRAM_CLIENT_ID=""
INSTAGRAM_CLIENT_SECRET=""
INSTAGRAM_ACCESS_TOKEN=""

FACEBOOK_CLIENT_ID=""
FACEBOOK_CLIENT_SECRET=""
FACEBOOK_ACCESS_TOKEN=""
```

---

## 6. การรันในเครื่องและการ Deploy ขึ้น Production

### รันในเครื่อง (Local Development)

```bash
npm install
npm run dev
```

เปิดเบราว์เซอร์ที่ `http://localhost:3000`

### คำสั่ง Build และ Start สำหรับ Production (Google Cloud Run / Fly.io / Railway / Render)

```bash
# 1. Build ไฟล์ Frontend เข้าสู่โฟลเดอร์ dist/
npm run build

# 2. รัน Full-Stack Express Server + Scheduled Workflows บนพอร์ต 3000
npm run start
```

---

## 7. การเชื่อมต่อ Gemini MCP Server (`fly-mcp`) และ Deploy ขึ้น Fly.io

โปรเจกต์นี้ตั้งค่า **Fly.io Model Context Protocol (`fly-mcp`)** ไว้ที่ไฟล์ `.gemini/settings.json` พร้อมไฟล์ `fly.toml` และ `Dockerfile` สำหรับการ Deploy ขึ้น **Fly.io** (โซน `sin` - Singapore ใกล้ประเทศไทย)

### 7.1 เพิ่ม `fly-mcp` เข้าสู่ Gemini CLI และตั้งค่าสิทธิ์แบบ Read-Only เท่านั้น

```bash
gemini mcp add --transport http --scope user fly-mcp https://mcp.fly.io
/mcp auth fly-mcp
```

**นโยบายสิทธิ์ที่อนุมัติ (Strict Read-Only Policy):**
- **Apps / Machines**: `Read` (`apps:read`, `machines:read`)
- **Volumes**: `Read` (`volumes:read`)
- **Secrets**: `Read metadata` (`secrets:read_metadata` — อ่านเฉพาะชื่อและ digest ไม่เปิดเผยค่าจริง)
- **Network / Certificates**: `Read` (`network:read`, `certificates:read`)
- **Organization**: อ่านข้อมูลระบุตัวตน (`org:read`)
- **ไม่อนุมัติสิทธิ์ (Blocked)**: `Write`, `Delete`, `Start`, `Stop`, `Restart`, `Deploy` และ `Machine Sensitive Configuration` (บล็อกด้วย `includeTools`/`excludeTools` ใน `.gemini/settings.json` และตัวกรอง HTTP 403 ที่ `/api/mcp/fly/tools/call`)

### 7.2 ขั้นตอนการ Deploy ขึ้น Fly.io (`fly.toml`)

```bash
# 1. ล็อกอินเข้าสู่ระบบ Fly.io
fly auth login

# 2. สร้างแอปโดยใช้ค่าจากไฟล์ fly.toml ในโปรเจกต์
fly launch --copy-config --no-deploy

# 3. ตั้งค่า Environment Secrets บน Fly.io
fly secrets set GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

# 4. สั่ง Deploy ขึ้น Production
fly deploy
```


## Supabase persistence

The Express API persists its core business entities through the server-only
Supabase table `public.affiliate_state_snapshots`. The first database-backed
startup starts with empty business collections; the bundled in-memory demo
records are not imported as customer data.

Configure these variables in the runtime environment (never in frontend code
or committed secrets):

```env
SUPABASE_URL=https://rovhmjeowracayicbqij.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<server-side secret>
```

The service-role key is used only by the Express backend. The database table has
RLS enabled and access revoked from `anon` and `authenticated`; only
`service_role` has table privileges. Do not store social OAuth tokens, Fly.io
tokens, API secrets, or other provider credentials in the state snapshot.

`GET /api/health/persistence` checks Supabase connectivity and whether the core snapshot exists; it returns HTTP 503 when the configured database cannot be reached.
Production startup fails closed if the Supabase settings are missing. Local
development can still run with the bundled in-memory demo data when the
variables are absent.

VideoProject, ScheduledPost, and User entity CRUD mutations, plus the
`analyzeProduct` result, are acknowledged only after the Supabase snapshot
write succeeds. A failed write returns HTTP 503 with
`PERSISTENCE_WRITE_FAILED`. This snapshot adapter preserves the current API
shape while the entity model is being migrated; it is not a Base44 data import.
Legacy Base44 export/import remains a separate, explicit operation.


### Base44 export import (guarded)

The old Base44 workspace has not been exported or connected in this workflow, so
no legacy customer records have been claimed as migrated. After obtaining a
Base44 export, convert/review it into this explicit canonical JSON shape:

```json
{
  "videoProjects": [],
  "scheduledPosts": [],
  "users": []
}
```

Run a dry-run first:

```bash
npm run migrate:base44-export -- ./base44-export.json
```

Only after reviewing the checksum and record counts, apply it:

```bash
npm run migrate:base44-export -- ./base44-export.json --apply
```

The importer refuses to overwrite a non-empty Affiliate snapshot unless
`--replace-existing` is explicitly supplied. Keep the export and checksum as
migration evidence. Do not put OAuth tokens or provider secrets in the export.


Snapshot writes are serialized within one Node.js process and detached at the time each mutation is acknowledged. This prevents overlapping requests in a single instance from completing writes out of order. It does not provide cross-instance transactions or conflict detection; keep the service to a single writer until the persistence layer is upgraded to a transactional multi-writer design.

Run the persistence adapter tests with `bun run test`. The CI workflow runs these tests in addition to typecheck and frontend build.
