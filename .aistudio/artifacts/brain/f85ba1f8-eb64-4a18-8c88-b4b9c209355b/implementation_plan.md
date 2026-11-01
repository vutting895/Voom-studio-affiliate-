# ระบบคิดคอนเทนต์อัตโนมัติครบวงจร (AI Auto-Content Ideation & Batch Pipeline Engine)

ยกระดับแพลตฟอร์ม **voom** ด้วยเครื่องยนต์คิดคอนเทนต์ปักตะกร้าอัตโนมัติที่ผสานข้อมูลเทรนด์ขายดีรายวันจาก Shopee, Lazada และ TikTok เข้ากับการวิเคราะห์ต่อยอดคลิปเดิมที่ทำผลงานดี และการค้นหาเทรนด์ไวรัลแบบเรียลไทม์ผ่าน Google Search เพื่อสร้างสคริปต์ เรนเดอร์วิดีโอแนวตั้ง 9:16 และจัดคิวโพสต์ลงทั้ง 4 ช่องทาง (TikTok, YouTube Shorts, Instagram Reels, Facebook Page) อัตโนมัติครบวงจร

### User Review & Critical Decisions

> [!IMPORTANT]
> รายการด้านล่างสรุปแนวทางที่คุณได้ยืนยันไว้จากคำถามก่อนหน้า พร้อมค่าเริ่มต้นที่แนะนำสำหรับการทำงานร่วมกับระบบคิวโพสต์เดิม

- **Confirmed Decision 1 — แหล่งที่มาของไอเดียคอนเทนต์ (Multi-Source Ideation)**: ผสานทั้ง 3 แหล่งข้อมูลเข้าด้วยกัน ได้แก่ (1) เทรนด์สินค้าขายดีรายวันจาก Shopee, Lazada และ TikTok Shop, (2) การวิเคราะห์ต่อยอดมุมมองใหม่ (Angle Remix) จากโปรเจกต์ `VideoProject` เดิมในระบบ และ (3) การค้นหาเทรนด์ไวรัลแบบเรียลไทม์ด้วย Google Search Grounding (`gemini-3.8-flash`)
- **Confirmed Decision 2 — การทำงานครบวงจรอัตโนมัติ (Full-Cycle Execution)**: เมื่อ AI คิดหัวข้อและมุมขายเสร็จ ระบบจะสร้างสคริปต์ 4 ฉาก คำพากย์ แคปชันแยก 4 แพลตฟอร์ม เรนเดอร์วิดีโอพร้อมใช้งาน (`status: 'ready'`) และสร้างรายการลงตารางคิวโพสต์ (`ScheduledPost` สถานะ `'queued'`) ให้ครบทั้ง 4 ช่องทางโดยอัตโนมัติ
- **Confirmed Decision 3 — จังหวะการทำงานและการสั่งสร้างแบบชุด (Daily Schedule + 1-Click Batch)**: รองรับทั้งการตั้งเวลาคิดและผลิตคอนเทนต์อัตโนมัติรายวัน (กำหนดรอบเวลาและจำนวนคลิปต่อวันได้) และปุ่มสั่งสร้างคอนเทนต์แบบชุด (1-Click Batch Ideation: เลือกสร้างครั้งละ 1, 3 หรือ 5 คอนเทนต์พร้อมกันในคลิกเดียว)

---

### 1. Overview & Core Concept

- **What It Does**: ระบบคิดคอนเทนต์อัตโนมัติทำหน้าที่เป็น Content Strategist และ Producer ประจำช่อง โดยสแกนหาไอเดียสินค้าที่กำลังติดเทรนด์ คิดประโยคเปิดคลิป (3-Second Viral Hook) ที่หยุดนิ้วคนดู วางโครงเรื่อง 4 ฉาก สร้างคลิปวิดีโอ และกระจายเวลาโพสต์ลงคิวอัตโนมัติในช่วงเวลา Prime Time ของประเทศไทย (เช่น `12:00`, `18:30`, `20:30`, `21:45`)
- **Target Audience / Persona**: ครีเอเตอร์สายปักตะกร้า นายหน้า TikTok Affiliate และผู้ดูแลระบบที่ต้องการให้ช่องมีคลิปคุณภาพสูงลงสม่ำเสมอทุกวันโดยไม่ต้องนั่งหาสินค้าหรือเขียนสคริปต์เองทีละคลิป
- **Key Value**: ลดเวลาคิดคอนเทนต์และเตรียมคลิปจากหลายชั่วโมงเหลือเพียงคลิกเดียว หรือปล่อยให้ระบบทำงานเองตามตารางรายวัน พร้อมเชื่อมต่อกับฟังก์ชัน `publishDuePosts` เพื่อโพสต์ออกสู่ทั้ง 4 แพลตฟอร์มเมื่อถึงเวลาที่กำหนด

---

### 2. User Experience & Visual Design

- **Key User Flows**:
  1. **การเลือกโหมดแหล่งไอเดีย (Ideation Source Selector)**: ผู้ใช้สามารถเลือกเปิดใช้แหล่งไอเดียทั้ง 3 รูปแบบพร้อมกัน หรือเน้นเฉพาะโหมดที่ต้องการ (เทรนด์ขายดี Shopee/Lazada/TikTok, ต่อยอดจากโปรเจกต์ยอดนิยมในระบบ, หรือค้นหาเทรนด์สดจาก Google Search พร้อมระบุหมวดหมู่/คีย์เวิร์ดเสริมได้)
  2. **สั่งสร้างคอนเทนต์แบบชุดในคลิกเดียว (1-Click Batch Content Generator)**: เลือกจำนวนคอนเทนต์ที่ต้องการผลิตต่อรอบ (เช่น 1, 3 หรือ 5 คลิป) และช่องทางปลายทาง (ค่าเริ่มต้นเลือกครบทั้ง TikTok, YouTube, Instagram, Facebook) เมื่อกดปุ่มสั่งงาน ระบบจะแสดงสถานะการทำงานแบบเรียลไทม์ตั้งแต่ขั้นดึงเทรนด์ คิดสคริปต์ เรนเดอร์คลิป ไปจนถึงส่งเข้าคิวโพสต์
  3. **ตัวตั้งเวลาคิดคอนเทนต์รายวันอัตโนมัติ (Daily Ideation Scheduler)**: สวิตช์เปิด-ปิดโหมดคิดคอนเทนต์รายวัน กำหนดเวลาทำงานประจำวัน (เช่น `08:30` และ `17:00` ตามเวลาไทย) กำหนดจำนวนคลิปต่อวัน และแสดงเวลารันรอบถัดไปพร้อมนับถอยหลัง
  4. **ตารางผลลัพธ์และคลังไอเดียที่ผลิตแล้ว (Generated Content Ideation Feed)**: แสดงการ์ดและตารางรายการคอนเทนต์ที่ AI คิดและผลิตเสร็จแล้ว พร้อมแสดงแหล่งที่มาของไอเดีย (Trend Source), คะแนนความน่าสนใจของ Hook, สคริปต์ 4 ฉาก, ตัวอย่างวิดีโอ และเวลาที่ถูกจัดลงคิวโพสต์ใน `ScheduledPost`
- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Dark-Mode Creative Studio & High-Craft Operational Workspace ที่สอดคล้องกับเอกลักษณ์ของ **voom**
  - *Color Palette & Mood*: พื้นหลังหลักโทนเข้ม `#0E0E11` (Carbon Obsidian), พื้นผิวการ์ด `#141419` พร้อมเส้นขอบบาง `1px solid rgba(255,255,255,0.08)` และใช้สีเขียวมะนาว `#C6F24E` (Acid Lime) สำหรับปุ่มคำสั่งหลักและสถานะการทำงานที่สำเร็จ
  - *Typography & Hierarchy*: ใช้ฟอนต์หัวข้อ `Plus Jakarta Sans` คู่กับฟอนต์เนื้อหาภาษาไทย `IBM Plex Sans Thai` และใช้ฟอนต์ตัวเลข `JetBrains Mono` (`tabular-nums`) สำหรับเวลานับถอยหลัง เวลาคิวโพสต์ และสถิติจำนวนคลิปทั้งหมด
  - *Component Styling & Layout*: จัดวางพื้นที่ทำงานแบบ 12-Column Split บนหน้าจอ Desktop (`max-w-[1280px]`) โดยฝั่งซ้ายเป็นแผงควบคุมแหล่งไอเดียและการสั่งสร้างแบบชุด/ตั้งเวลารายวัน ส่วนฝั่งขวาเป็นฟีดแสดงรายการคอนเทนต์ที่ AI คิดและส่งเข้าคิวโพสต์แบบเรียลไทม์ ใช้การแสดงข้อมูล Metadata แบบข้อความสะอาดคั่นด้วย `·` (Zero-Pill Discipline)
- **Interactive Feedback & Motion**:
  - แถบแสดงความคืบหน้า 4 ขั้นตอนแบบเรียลไทม์ (`ค้นหาเทรนด์ & วิเคราะห์โปรเจกต์เดิม` → `สร้าง Hook & สคริปต์ 4 ฉาก` → `เรนเดอร์วิดีโอ 9:16` → `จัดตารางคิวโพสต์ 4 ช่องทาง`)
  - ปุ่มดูรายละเอียดสคริปต์ เปิดเล่นวิดีโอตัวอย่าง และปุ่มสั่งโพสต์ทันทีหรือแก้ไขเวลาคิวโพสต์ได้โดยตรงจากรายการที่สร้างเสร็จ

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: การผสาน 3 แหล่งข้อมูลไอเดียเข้าด้วยกันในคำสั่งเดียว (Hybrid Multi-Source Ideation)**
  - *Chosen Approach*: ให้ Backend รวบรวมข้อมูลจาก (1) แคตตาล็อกสินค้าขายดีประจำวันของ Shopee/Lazada/TikTok, (2) ข้อมูลโปรเจกต์ `VideoProject` เดิมในระบบเพื่อหามุมขายใหม่ที่ไม่ซ้ำเดิม และ (3) การค้นหาเทรนด์สดผ่าน Gemini Search Grounding (`gemini-3.8-flash` พร้อม `googleSearch`) ก่อนสรุปเป็นชุดคอนเทนต์ที่พร้อมผลิตจริง
  - *Why*: ได้ทั้งความแม่นยำของข้อมูลเทรนด์จริงในไทยและมีระบบสำรองข้อมูลอัตโนมัติ ทำให้สร้างคอนเทนต์ได้รวดเร็วและไม่สะดุดแม้ในจังหวะที่สั่งสร้างแบบชุดหลายรายการพร้อมกัน
- **Decision 2: การจัดสรรเวลาโพสต์อัตโนมัติแบบเหลื่อมเวลา (Smart Staggered Queueing)**
  - *Chosen Approach*: เมื่อสั่งสร้างคอนเทนต์แบบชุด (เช่น 3 คลิป x 4 ช่องทาง = 12 รายการคิวโพสต์) ระบบจะคำนวณเวลา `scheduled_at` แบบเหลื่อมช่วงเวลาขายดีอัตโนมัติ หรือตั้งเป็นเวลาปัจจุบันเพื่อให้ `publishDuePosts` ทยอยโพสต์ออกทันทีตามการตั้งค่าของผู้ใช้
  - *Why*: ป้องกันการโพสต์ซ้ำซ้อนในวินาทีเดียวกัน และช่วยให้บัญชีโซเชียลทั้ง 4 ช่องทางดูมีความเคลื่อนไหวอย่างเป็นธรรมชาติตลอดทั้งวัน

---

### 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                        voom Top Navigation & Workspace                       │
│         [Video Studio]  [คิวโพสต์อัตโนมัติ]  [Auto-Pilot & คิดคอนเทนต์ AI]        │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│             Auto-Content Ideation & Batch Pipeline Hub (Frontend)            │
│  ┌────────────────────────────────────┐  ┌────────────────────────────────┐  │
│  │ 1. Ideation Source & Batch Control │  │ 2. Daily Ideation Scheduler    │  │
│  │  • Shopee/Lazada/TikTok Trends     │  │  • Enable/Disable Daily Cron   │  │
│  │  • Remix Top VideoProject Angles   │  │  • Daily Time Slots (TH Time)  │  │
│  │  • Live Google Search Grounding    │  │  • Target Videos Per Day       │  │
│  │  • Batch Size (1 / 3 / 5 Videos)   │  └────────────────────────────────┘  │
│  │  • 1-Click Full Pipeline Trigger   │  ┌────────────────────────────────┐  │
│  └────────────────────────────────────┘  │ 3. Generated Content Ideas Log │  │
│                                          │  • Trend Source & Viral Hook   │  │
│                                          │  • 4-Scene Script & Video Preview│
│                                          │  • Linked ScheduledPost Status │  │
│                                          └────────────────────────────────┘  │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │
                        POST /api/functions/ideateContentBatch
                        POST /api/functions/ideationScheduler
                                       │
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                   Express + VOOM self-hosted API & Gemini Server Engine                    │
│  ┌─────────────────────────┐   ┌────────────────────────┐   ┌─────────────┐  │
│  │ Multi-Source Gatherer   │──▶│ Gemini 3.8 Flash +     │──▶│ Full-Cycle  │  │
│  │ • Daily Trend Catalog   │   │ Google Search Grounding│   │ Producer    │  │
│  │ • Existing VideoProject │   │ • Viral Hook & Angle   │   │ • Render MP4│  │
│  │   Performance Analyzer  │   │ • 4-Scene Storyboard   │   │ • Save to   │  │
│  └─────────────────────────┘   │ • 4-Platform Captions  │   │ VideoProject│  │
│                                └────────────────────────┘   │ & Queue 4ch │  │
│                                                             └──────┬──────┘  │
└────────────────────────────────────────────────────────────────────┼─────────┘
                                                                     │
                                                                     ▼
                                                    ┌──────────────────────────┐
                                                    │ publishDuePosts Workflow │
                                                    │ Auto-Dispatches Queued   │
                                                    │ Posts to 4 Platforms     │
                                                    └──────────────────────────┘
```

- **Data Model & State**:
  - **`ContentIdeaRecord`**: เก็บประวัติไอเดียที่ AI คิดขึ้น (`id`, `source_type`: `'daily_trend' | 'project_remix' | 'google_search'`, `trend_keyword`, `product_name`, `marketplace`, `viral_hook`, `angle_rationale`, `project_id`, `queued_post_ids`, `created_at`)
  - **`ContentIdeationSchedule`**: สถานะการตั้งเวลาคิดคอนเทนต์รายวัน (`enabled`, `daily_run_times`: เช่น `["09:00", "18:00"]`, `batch_size_per_run`, `sources_enabled`, `target_channels`, `auto_publish_immediately`, `last_run_at`, `next_run_at`, `total_ideas_generated`, `recent_ideas`: `ContentIdeaRecord[]`)
  - เชื่อมโยงโดยตรงกับเอนทิตี **`VideoProject`** และ **`ScheduledPost`** ของ VOOM self-hosted API เพื่อให้ทุกคอนเทนต์ที่คิดขึ้นถูกบันทึกเป็นโปรเจกต์จริงและเข้าคิวโพสต์จริงทั้ง 4 แพลตฟอร์ม
- **Interactive Component & State Mapping**:
  - **ปุ่มสั่งคิดและสร้างคอนเทนต์แบบชุด (1-Click Batch Ideate & Queue)**: เรียก `POST /api/functions/ideateContentBatch` พร้อมรายการแหล่งข้อมูลที่เลือก จำนวนคลิป (1–5 คลิป) คำค้นหาเสริม และช่องทางปลายทาง ระบบสร้าง `VideoProject` และ `ScheduledPost` ครบทุกช่องทางแล้วอัปเดตหน้าจอทันที
  - **แผงตั้งเวลาคิดคอนเทนต์อัตโนมัติรายวัน (Daily Ideation Schedule Controls)**: เรียก `POST /api/functions/ideationScheduler` เพื่อเปิด/ปิดการทำงานอัตโนมัติ เปลี่ยนรอบเวลาทำงานรายวัน ปรับจำนวนคลิปต่อรอบ และรองรับการกดรันรอบรายวันทันที
  - **การ์ดรายการคอนเทนต์ที่คิดแล้ว (Generated Idea Cards)**: แสดงที่มาของไอเดีย (`เทรนด์ขายดีรายวัน`, `ต่อยอดโปรเจกต์เดิม`, หรือ `Google Search Trend`), ประโยคเปิดคลิป (Hook), เหตุผลที่มุมขายนี้น่าสนใจ และปุ่มเปิดดูคลิป/สคริปต์หรือสั่งโพสต์คิวที่เกี่ยวข้องทันที
