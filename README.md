# VOOM Studio Affiliate

ระบบเตรียมคอนเทนต์ Affiliate และจัดการโปรเจกต์สื่อวิดีโอ โดยแยกส่วน Frontend, API, ระบบยืนยันตัวตน และบริการภายนอกให้ตรวจสอบได้

> **สถานะปัจจุบัน: ยังไม่พร้อม Production**
>
> เอกสารนี้อธิบายความสามารถของ `main` ตามโค้ดที่ตรวจสอบได้ ไม่ถือว่า PR ที่ยังเปิดอยู่หรือผล CI เพียงอย่างเดียวเป็นหลักฐานว่า Runtime, ฐานข้อมูล หรือ Provider ใช้งานจริงแล้ว

## สถานะและขอบเขตที่ยืนยันได้

- **Repository:** [vutting895/Voom-studio-affiliate-](https://github.com/vutting895/Voom-studio-affiliate-)
- **Frontend / API:** React + TypeScript + Vite และ Express
- **Authentication:** Supabase Auth พร้อมขอบเขต Workspace แบบ Single-owner ในระยะเริ่มต้น โดยใช้ `SUPABASE_OWNER_USER_ID` ฝั่งเซิร์ฟเวอร์
- **Persistence:** มีโค้ดเชื่อม Supabase สำหรับ core-state snapshot แต่การเก็บข้อมูลโดเมนให้ทนต่อ restart, การจัดการ concurrent writes และการแยก tenant ยังต้องผ่านการตรวจสอบและทดสอบบน staging ก่อน
- **Marketplace:** ห้ามแสดงราคา ค่าคอมมิชชัน อันดับ หรือข้อมูลเทรนด์ตัวอย่างเป็นข้อมูลตลาดจริง ต้องแสดงว่าไม่ทราบเมื่อไม่มีแหล่งข้อมูลที่ตรวจสอบได้
- **AI / Video:** การเรียก AI ต้องใช้ Provider และการตั้งค่าที่ตรวจสอบได้ การตอบกลับจาก API หรือ URL ตัวอย่างไม่ใช่หลักฐานว่ามีไฟล์วิดีโอที่สร้างเสร็จแล้ว
- **Social OAuth / Publishing / Auto-Pilot:** ปิดไว้จนกว่าจะผ่านการตรวจสอบ OAuth, การจัดเก็บ token, owner scope และการทดสอบ end-to-end บน Provider จริง
- **Deployment:** ต้องยืนยัน Host, TLS, SHA ที่ deploy จริง, login, API authorization, persistence, backup/restore และ monitoring ก่อนประกาศพร้อมใช้งาน

### ข้อจำกัดที่ต้องคงไว้

1. เริ่มจาก Single-owner เท่านั้น จนกว่าจะพิสูจน์ tenant isolation ได้
2. ห้ามใช้ mock หรือ seeded data เพื่ออ้างว่าเชื่อม Marketplace, Social Account, AI renderer หรือ Provider จริงแล้ว
3. ห้ามเปิด Auto-Publish, Social Publishing หรือ Auto-Pilot โดยอัตโนมัติ
4. ห้ามบันทึก token, client secret, service-role key หรือ API key ลง Git, browser bundle, log หรือ issue comment
5. Integration กับ NOVA ให้เชื่อมผ่าน API boundary ที่ระบุชัดเท่านั้น โดย Affiliate ยังคงเป็น Repository และ Runtime แยกจาก NOVA

## เทคโนโลยี

- Node.js 22
- React 19, TypeScript, Vite
- Express 4
- Supabase Auth และ PostgREST
- Google Gemini SDK สำหรับงานที่มีการตั้งค่า Provider ที่ถูกต้อง

## เริ่มต้นพัฒนา

ต้องใช้ Node.js และ npm ตามเวอร์ชันที่โปรเจกต์รองรับ

```bash
npm install
cp .env.example .env
npm run dev
```

คำสั่งตรวจสอบก่อนเปิด Pull Request:

```bash
npm run lint
npm run test
npm run build
```

อย่าใช้ข้อมูลลูกค้าจริงหรือ Production secrets ใน local test และอย่า commit ไฟล์ `.env`

## Environment variables

ตั้งค่าผ่าน Secret/Environment manager ของ Runtime ที่ได้รับอนุมัติเท่านั้น:

| Variable | ขอบเขต | หมายเหตุ |
| --- | --- | --- |
| `SUPABASE_URL` | Server | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Server | Public key ที่ใช้กับ Supabase Auth verification |
| `SUPABASE_SERVICE_ROLE_KEY` | Server secret | ใช้เฉพาะฝั่งเซิร์ฟเวอร์ ห้ามใส่ใน `VITE_*` |
| `SUPABASE_OWNER_USER_ID` | Server | UUID ของ Workspace owner; ห้ามใส่ใน source, log หรือ issue |
| `VITE_SUPABASE_URL` | Browser build | Public Supabase URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser build | Public publishable key เท่านั้น |
| `GEMINI_API_KEY` | Server secret | ใช้เฉพาะเมื่อมี Provider และงบประมาณที่ได้รับอนุมัติ |

ค่าของ `VITE_*` จะถูกฝังใน Frontend bundle จึงต้องเป็นข้อมูลสาธารณะเท่านั้น ห้ามใส่ service-role key, OAuth client secret หรือ bearer token ในตัวแปรเหล่านี้

ตัวแปร OAuth และ Affiliate ID ใน `.env.example` เป็นเพียงตัวอย่างการตั้งค่า ไม่ได้หมายความว่า Provider เชื่อมต่อหรือผ่านการทดสอบแล้ว

## แนวทาง Git และการปล่อยเวอร์ชัน

- `main` คือ Source of Truth; ตรวจ SHA ปัจจุบันก่อนเริ่มงานทุกครั้ง
- การเปลี่ยนโค้ดทำผ่าน Branch และ Pull Request เท่านั้น ห้ามแก้ `main` โดยตรง
- ตรวจ PR head/base SHA, mergeability, exact-head CI, review threads และ dependency ก่อนตัดสินใจ
- ใช้ Cloud / Linux / Container Runtime เท่านั้น ไม่ใช้ Windows workflow สำหรับโปรเจกต์นี้
- ห้าม merge, deploy, เปลี่ยน Production schema/secrets, เปิด OAuth/Publishing หรือใช้ทรัพยากรที่มีค่าใช้จ่ายโดยไม่มีการอนุมัติแยก
- CI success เป็นหลักฐานของขั้นตอน build/test ที่ CI รันเท่านั้น ไม่ใช่หลักฐานว่า Runtime หรือ Production พร้อมใช้งาน

## Production readiness checklist

ก่อนประกาศพร้อมใช้งาน ต้องมีหลักฐานครบอย่างน้อยดังนี้:

- [ ] Owner login ใช้งานจริง และ API ตอบ 401/403/503/200 ตามกรณีบน Host ที่ deploy
- [ ] Persistence อยู่บน active code path และข้อมูลคงอยู่หลัง restart
- [ ] Concurrent writes / idempotency / recovery ผ่าน integration tests
- [ ] Two-user staging tests ยืนยันว่า tenant A อ่านหรือเขียนข้อมูลของ tenant B ไม่ได้
- [ ] Marketplace data มาจาก Official API หรือแสดงเป็น unknown อย่างชัดเจน
- [ ] Video output มาจาก Renderer จริงและมี artifact ที่ตรวจสอบได้
- [ ] OAuth, token encryption, refresh, revoke และ Provider E2E ผ่านก่อนเปิด Publishing
- [ ] Backup/restore, monitoring, Terms และ Privacy สอดคล้องกับระบบจริง
- [ ] ไม่มี secret รั่วใน repository, browser bundle, logs หรือ artifacts

ติดตามเกณฑ์และหลักฐานจาก [Issue #18 — Production readiness](https://github.com/vutting895/Voom-studio-affiliate-/issues/18)

---

**หมายเหตุ:** การเปิด PR, ผ่าน CI หรือมี Environment variables ครบ ไม่ได้แปลว่าเปิดใช้งาน Production แล้ว ทุกสถานะต้องอ้างอิง SHA, test result และหลักฐานจาก Runtime ที่ตรวจสอบได้
