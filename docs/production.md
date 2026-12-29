# คู่มือขึ้น production (Windows Server + IIS + pm2)

สำหรับผู้ดูแลเซิร์ฟเวอร์ คำสั่งทั้งหมดรันใน **PowerShell แบบ Run as administrator**

```
เบราว์เซอร์ ──HTTPS──> IIS (443) ──> Next.js 127.0.0.1:3000 (pm2) ──> MySQL
                        └─ แสดงหน้าปิดปรับปรุง เมื่อสั่งปิด หรือเมื่อแอปไม่ตอบ
```

ตัวอย่างในเอกสารใช้ค่าเหล่านี้ ให้เปลี่ยนตามเครื่องจริง

| สิ่งที่ใช้ | ค่าในตัวอย่าง |
|---|---|
| โฟลเดอร์แอป | `C:\apps\med-cal` |
| โฟลเดอร์เว็บไซต์ IIS | `C:\inetpub\med-cal` |
| ชื่อโดเมน | `calendar.example.ac.th` |
| ฐานข้อมูล | `med_cal` |

- [1. เตรียมเครื่อง](#1-เตรียมเครื่อง)
- [2. ฐานข้อมูล](#2-ฐานข้อมูล)
- [3. ติดตั้งแอป](#3-ติดตั้งแอป)
- [4. pm2 และการเริ่มเองเมื่อเปิดเครื่อง](#4-pm2-และการเริ่มเองเมื่อเปิดเครื่อง)
- [5. IIS](#5-iis)
- [6. ตรวจรับก่อนเปิดใช้](#6-ตรวจรับก่อนเปิดใช้)
- [7. งานประจำ](#7-งานประจำ): ปิดปรับปรุง อัปเดต ย้อนกลับ สำรองข้อมูล
- [8. แก้ปัญหา](#8-แก้ปัญหา)
- [9. ความปลอดภัย](#9-ความปลอดภัย)

## 1. เตรียมเครื่อง

1. **Node.js 24 LTS** ติดตั้งด้วยไฟล์ `.msi` ให้อยู่ใน `C:\Program Files\nodejs` อย่าใช้ nvm เพราะ Node.js จะไปอยู่ในโฟลเดอร์ผู้ใช้ ซึ่งบัญชีที่รันแอปเข้าไม่ถึง
2. **Git** และ **MySQL 8.4** ขึ้นไป ตั้ง MySQL เป็น Windows service แบบ Automatic
3. **IIS**
   ```powershell
   Install-WindowsFeature Web-Server -IncludeManagementTools
   ```
4. ติดตั้งส่วนเสริม IIS จาก iis.net ตามลำดับ: **URL Rewrite 2.1** แล้วจึง **Application Request Routing 3.0**
5. **ใบรับรอง HTTPS** ของโดเมน ติดตั้งไว้ใน Local Computer > Personal

ตอน build เครื่องต้องออกอินเทอร์เน็ตไปที่ `registry.npmjs.org`, `binaries.prisma.sh`, `fonts.googleapis.com` และ `fonts.gstatic.com` ได้ ตอนใช้งานจริงไม่ต้องใช้

ไฟร์วอลล์เปิดเฉพาะพอร์ต 80 และ 443 อย่าเปิด 3000 และ 3306

> อย่าตั้ง `NODE_ENV=production` ไว้ทั้งเครื่อง เพราะ `npm ci` จะไม่ติดตั้งเครื่องมือที่ใช้ build ไฟล์ pm2 ตั้งค่านี้ให้แอปเองแล้ว

## 2. ฐานข้อมูล

แยกบัญชีเป็นสองบัญชี บัญชีของแอปแก้โครงสร้างตารางไม่ได้ ถ้าแอปถูกเจาะ ความเสียหายจะจำกัดกว่า

```sql
CREATE DATABASE med_cal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- บัญชีที่แอปใช้
CREATE USER 'medcal_app'@'localhost' IDENTIFIED BY 'รหัสผ่านที่ 1';
GRANT SELECT, INSERT, UPDATE, DELETE ON med_cal.* TO 'medcal_app'@'localhost';

-- บัญชีสำหรับปรับโครงสร้างตารางและสำรองข้อมูล
CREATE USER 'medcal_admin'@'localhost' IDENTIFIED BY 'รหัสผ่านที่ 2';
GRANT ALL PRIVILEGES ON med_cal.* TO 'medcal_admin'@'localhost';
GRANT PROCESS ON *.* TO 'medcal_admin'@'localhost';
```

## 3. ติดตั้งแอป

```powershell
New-Item -ItemType Directory -Force C:\apps
git clone <ที่อยู่ repository> C:\apps\med-cal
Set-Location C:\apps\med-cal
Copy-Item .env.example .env
notepad .env
```

ค่าใน `.env` ของ production

| ค่า | ต้องใส่ |
|---|---|
| `DATABASE_URL` | `mysql://medcal_app:รหัสผ่านที่ 1@localhost:3306/med_cal?allowPublicKeyRetrieval=true` อักขระพิเศษในรหัสผ่านต้องเข้ารหัส เช่น `@` → `%40` |
| `SESSION_SECRET` | สุ่มใหม่ ห้ามใช้ค่าเดียวกับเครื่องพัฒนา `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `TEST_DATABASE_URL`, `SEED_PASSWORD` | ลบทิ้ง ไม่ใช้ใน production |

ติดตั้ง สร้างตาราง และ build

```powershell
npm ci

# ใช้บัญชี medcal_admin เฉพาะคำสั่งนี้
$env:DATABASE_URL = "mysql://medcal_admin:รหัสผ่านที่ 2@localhost:3306/med_cal?allowPublicKeyRetrieval=true"
npx prisma migrate deploy
Remove-Item Env:DATABASE_URL

npm run build
```

สร้างผู้ดูแลระบบคนแรก ระบบจะแสดงรหัสผ่านชั่วคราวครั้งเดียว ให้เข้าไปเปลี่ยนที่ "บัญชีของฉัน" ทันที

```powershell
npm run admin:create -- somchai@example.ac.th "สมชาย ใจดี"
```

คำสั่งเดียวกันใช้**กู้บัญชี**เมื่อผู้ดูแลทุกคนลืมรหัสผ่านได้ โดยใส่อีเมลเดิม

อย่ารัน `npm run db:seed` เพราะเป็นข้อมูลตัวอย่าง งาน สถานที่ และช่องทางออนไลน์ให้เพิ่มจากหน้าเว็บ

## 4. pm2 และการเริ่มเองเมื่อเปิดเครื่อง

ติดตั้ง pm2 ไว้ในที่ที่ทุกบัญชีอ่านได้ (ถ้าใช้ `npm install -g` ปกติ จะไปอยู่ในโฟลเดอร์ผู้ใช้)

```powershell
npm install -g pm2@7.1.4 --prefix "C:\Program Files\pm2"
```

ตั้งให้เริ่มเองเมื่อเปิดเครื่อง

```powershell
powershell -ExecutionPolicy Bypass -File C:\apps\med-cal\deploy\install-startup.ps1
```

**ปิดหน้าต่างแล้วเปิด PowerShell ใหม่** เพื่อให้เห็นค่าที่เพิ่งตั้ง จากนั้นเริ่มแอป

```powershell
Start-ScheduledTask "MedCal pm2"
pm2 list
Invoke-WebRequest http://127.0.0.1:3000/api/master-data -UseBasicParsing | Select-Object StatusCode
```

ต้องเห็น `med-cal` เป็น `online` และ `StatusCode` เป็น 200

### สคริปต์นี้ทำอะไร

- สร้างงานชื่อ **MedCal pm2** ใน Task Scheduler ให้รัน `pm2 startOrRestart ecosystem.config.cjs` ตอนเปิดเครื่อง โดยไม่ต้องมีใครล็อกอิน และลองซ้ำได้ 5 ครั้งถ้าคำสั่งล้มเหลว
- รันด้วยบัญชี **LOCAL SERVICE** ซึ่งสิทธิ์ต่ำและไม่มีรหัสผ่านให้หมดอายุ
- จำกัดสิทธิ์โฟลเดอร์แอปให้เฉพาะ Administrators, SYSTEM และ LOCAL SERVICE เพราะ `.env` มีรหัสผ่านฐานข้อมูล แอปเขียนได้เฉพาะ `storage` และ `.next`
- ตั้ง `PM2_HOME` ของเครื่องเป็น `C:\ProgramData\pm2`

ไม่ต้องใช้ `pm2 save` หรือ `pm2 startup` เพราะงานนี้อ่าน `ecosystem.config.cjs` โดยตรงทุกครั้ง

| เหตุการณ์ | สิ่งที่เกิดขึ้น |
|---|---|
| Restart server หรือไฟดับ | Windows รัน `pm2 start` ให้ทันทีที่ระบบขึ้น |
| แอปล่ม | pm2 เปิดใหม่เอง |
| แอปใช้หน่วยความจำเกิน 1 GB | pm2 restart ให้ |
| แอปเปิดก่อน MySQL พร้อม | หน้าเว็บแจ้งว่าโหลดข้อมูลไม่ได้ และใช้ได้เองเมื่อ MySQL ขึ้น |

> **ต้องทดสอบจริงหนึ่งครั้ง** รัน `Restart-Computer` รอเครื่องขึ้นโดย**ไม่ต้องล็อกอิน** แล้วเปิดเว็บจากเครื่องอื่น

### คำสั่ง pm2 ที่ใช้บ่อย

| คำสั่ง | ใช้ทำอะไร |
|---|---|
| `pm2 list` | ดูสถานะ |
| `pm2 logs med-cal --lines 100` | ดู log |
| `pm2 stop med-cal` | หยุดแอป |
| `Start-ScheduledTask "MedCal pm2"` | เริ่มหรือ restart แอป |
| `pm2 flush` | ล้าง log |

ให้เริ่มแอปด้วย `Start-ScheduledTask` เสมอ ถ้า pm2 ยังไม่ทำงานแล้วสั่ง `pm2 start` เอง แอปจะรันด้วยสิทธิ์ผู้ดูแลเครื่อง หากพลาดไป ให้รัน `pm2 kill` แล้วเริ่มใหม่ด้วย `Start-ScheduledTask`

**ห้ามเพิ่มจำนวน `instances`** ตัวนับการล็อกอินผิดอยู่ในหน่วยความจำของแอป

## 5. IIS

### เปิดใช้ reverse proxy

```powershell
$appcmd = "$env:windir\system32\inetsrv\appcmd.exe"
& $appcmd set config -section:system.webServer/proxy /enabled:"True" /preserveHostHeader:"True" /reverseRewriteHostInResponseHeaders:"False" /commit:apphost
```

`preserveHostHeader` **จำเป็น** ถ้าไม่เปิด การเข้าสู่ระบบและการบันทึกทุกอย่างจะไม่ผ่าน เพราะแอปตรวจว่าคำขอมาจากโดเมนของตัวเอง

### สร้างเว็บไซต์

```powershell
New-Item -ItemType Directory -Force C:\inetpub\med-cal
Copy-Item C:\apps\med-cal\deploy\iis\* C:\inetpub\med-cal\

Import-Module WebAdministration
New-WebAppPool "med-cal"
Set-ItemProperty IIS:\AppPools\med-cal managedRuntimeVersion ""
New-Website -Name "med-cal" -PhysicalPath C:\inetpub\med-cal -ApplicationPool "med-cal" -HostHeader calendar.example.ac.th -Port 80
New-WebBinding -Name "med-cal" -Protocol https -Port 443 -HostHeader calendar.example.ac.th -SslFlags 1
```

จากนั้นเปิด IIS Manager > Sites > med-cal > **Bindings** > แก้รายการ https แล้วเลือกใบรับรอง

โฟลเดอร์เว็บไซต์มีเพียง `web.config` กับ `maintenance.html` อย่าชี้ไปที่โฟลเดอร์ของแอป เพราะมี `.env` และไฟล์แนบ

`web.config` ทำหน้าที่ดังนี้
- ส่ง HTTP ไป HTTPS (เว้น `/.well-known/` ให้ระบบต่ออายุใบรับรอง)
- ส่งคำขอทั้งหมดไปที่ `127.0.0.1:3000` ถ้าเปลี่ยนพอร์ตของแอป ต้องแก้ที่นี่ด้วย
- รับคำขอได้ไม่เกิน 11 MB
- แสดงหน้าปิดปรับปรุงเมื่อมีไฟล์ `maintenance.flag` หรือเมื่อแอปไม่ตอบ (502, 503, 504)

## 6. ตรวจรับก่อนเปิดใช้

ทำจาก**เครื่องอื่น** ไม่ใช่บนเซิร์ฟเวอร์

- [ ] `http://` ส่งไป `https://` เอง และไม่มีคำเตือนใบรับรอง
- [ ] เข้าสู่ระบบได้ จองกิจกรรม แนบ PDF ใกล้ 10 MB และเปิดไฟล์ได้
- [ ] เมนู "บันทึกการใช้งาน" แสดง IP ของเครื่องผู้ใช้จริง ไม่ใช่ `127.0.0.1` หรือ IP เดียวกันทุกคน
- [ ] `curl.exe -i https://calendar.example.ac.th/api/bookings/queue` ได้สถานะ **401 พร้อมข้อความ JSON** "กรุณาเข้าสู่ระบบ" ถ้าได้หน้า HTML ของ IIS ดู[หัวข้อ 8](#8-แก้ปัญหา)
- [ ] สร้าง `maintenance.flag` แล้วเห็นหน้าปิดปรับปรุง ลบแล้วหน้ากลับมาเองใน 1 นาที
- [ ] `pm2 stop med-cal` แล้วเห็นหน้าปิดปรับปรุง จากนั้นเริ่มแอปใหม่
- [ ] เปิด `http://IP-เซิร์ฟเวอร์:3000` จากเครื่องอื่น**ไม่ได้**
- [ ] Restart server แล้วเว็บกลับมาเองโดยไม่ต้องล็อกอิน
- [ ] สำรองข้อมูลและลองกู้คืนลงฐานข้อมูลอื่นแล้วอย่างน้อยหนึ่งครั้ง

## 7. งานประจำ

### เปิดและปิดโหมดปรับปรุง

```powershell
New-Item C:\inetpub\med-cal\maintenance.flag      # เปิด
Remove-Item C:\inetpub\med-cal\maintenance.flag   # ปิด
```

![หน้าปิดปรับปรุง](images/maintenance.png)

มีผลทันทีโดยไม่ต้อง restart ระหว่างนี้ยังเปิดเว็บจากตัวเซิร์ฟเวอร์เองเพื่อทดสอบได้ แก้ข้อความได้ใน `maintenance.html` ส่วน `<main>`

### อัปเดตเวอร์ชัน

สำรองข้อมูลก่อนทุกครั้ง แล้วทำตามลำดับ ต้องหยุดแอปก่อน `npm ci` เพราะ Windows ไม่ยอมให้ลบไฟล์ที่ใช้งานอยู่

```powershell
New-Item C:\inetpub\med-cal\maintenance.flag
Set-Location C:\apps\med-cal
git rev-parse --short HEAD          # จดไว้ใช้ย้อนกลับ
pm2 stop med-cal

git pull
npm ci
npm run build
$env:DATABASE_URL = "mysql://medcal_admin:รหัสผ่านที่ 2@localhost:3306/med_cal?allowPublicKeyRetrieval=true"
npx prisma migrate deploy
Remove-Item Env:DATABASE_URL
Copy-Item deploy\iis\* C:\inetpub\med-cal\ -Force

Start-ScheduledTask "MedCal pm2"
Invoke-WebRequest http://127.0.0.1:3000/api/master-data -UseBasicParsing | Select-Object StatusCode
Remove-Item C:\inetpub\med-cal\maintenance.flag
```

ถ้าคำสั่งใดผิดพลาด ให้หยุดและแก้ก่อน อย่าเพิ่งปิดโหมดปรับปรุง ถ้าเคยแก้ `web.config` หรือ `maintenance.html` บนเซิร์ฟเวอร์ ให้ข้ามบรรทัด `Copy-Item`

### ย้อนกลับ

```powershell
New-Item C:\inetpub\med-cal\maintenance.flag
pm2 stop med-cal
git checkout <รหัส commit ที่จดไว้>
npm ci
npm run build
Start-ScheduledTask "MedCal pm2"
Remove-Item C:\inetpub\med-cal\maintenance.flag
```

การย้อนโค้ดไม่ได้ย้อนโครงสร้างฐานข้อมูล ถ้าเวอร์ชันใหม่ลบหรือเปลี่ยนคอลัมน์ ต้องกู้ฐานข้อมูลจากชุดที่สำรองไว้ด้วย

### สำรองข้อมูล

ต้องเก็บ**สองส่วนคู่กัน** คือฐานข้อมูลและไฟล์แนบใน `storage\uploads` เก็บ `.env` แยกไว้ในที่ปลอดภัยด้วย

สร้าง `C:\ProgramData\medcal-backup\my.cnf` และจำกัดสิทธิ์ให้เฉพาะผู้ดูแลอ่านได้

```ini
[client]
user=medcal_admin
password="รหัสผ่านที่ 2"
```

```powershell
$to = "D:\backup\med-cal\$(Get-Date -Format yyyyMMdd-HHmm)"
New-Item -ItemType Directory -Force $to
& "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqldump.exe" --defaults-extra-file=C:\ProgramData\medcal-backup\my.cnf --single-transaction --result-file="$to\med_cal.sql" med_cal
robocopy C:\apps\med-cal\storage\uploads "$to\uploads" /E
```

บันทึกเป็นไฟล์ `.ps1` แล้วตั้งใน Task Scheduler ให้รันทุกคืน และคัดลอกไปเก็บนอกเครื่องนี้ด้วย

กู้คืน (**เขียนทับข้อมูลปัจจุบัน** ให้เปิดโหมดปรับปรุงและหยุดแอปก่อน)

```powershell
& "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe" --defaults-extra-file=C:\ProgramData\medcal-backup\my.cnf med_cal -e "source D:/backup/med-cal/<วันที่>/med_cal.sql"
robocopy D:\backup\med-cal\<วันที่>\uploads C:\apps\med-cal\storage\uploads /E
```

### ตารางดูแล

| ความถี่ | งาน |
|---|---|
| ทุกสัปดาห์ | ดู `pm2 list` ถ้าตัวเลข ↺ เพิ่มขึ้นเรื่อย ๆ ให้ดู log และตรวจว่ามีไฟล์สำรองใหม่ |
| ทุกเดือน | Windows Update, `npm audit`, ข่าวความปลอดภัยของ Next.js |
| ทุกปี | เพิ่มวันหยุดปีถัดไป ลองกู้คืนข้อมูล ตรวจรายชื่อผู้ใช้ที่ลาออก |

## 8. แก้ปัญหา

| อาการ | สาเหตุและวิธีแก้ |
|---|---|
| เห็นหน้าปิดปรับปรุงทั้งที่ไม่ได้สั่ง | แอปไม่ตอบ ดู `pm2 list` และ `pm2 logs med-cal` |
| หลัง restart เครื่องแล้วแอปไม่ขึ้น | เปิด Task Scheduler ดู "Last Run Result" ของ MedCal pm2 (ปกติคือ 0x0) ถ้าย้าย Node.js หรือโฟลเดอร์ ให้รัน `install-startup.ps1` ใหม่ |
| `pm2 list` ว่าง ทั้งที่เว็บใช้ได้ | เปิด PowerShell แบบ administrator และเปิดใหม่หลังติดตั้ง ตรวจว่า `$env:PM2_HOME` เป็น `C:\ProgramData\pm2` |
| เข้าสู่ระบบหรือบันทึกไม่ได้ log มีคำว่า `Invalid Server Actions request` | ยังไม่ได้เปิด `preserveHostHeader` ([หัวข้อ 5](#5-iis)) |
| เข้าสู่ระบบสำเร็จแต่กลับมาเป็นผู้เยี่ยมชม | เปิดผ่าน `http://` คุกกี้ของระบบทำงานเฉพาะ HTTPS |
| ข้อผิดพลาดแสดงเป็นหน้า IIS แทนข้อความของระบบ | ใน `web.config` เปลี่ยน `existingResponse="Auto"` เป็น `"PassThrough"` แล้วทดสอบหน้าปิดปรับปรุงซ้ำทั้งสองแบบ |
| 500.19 หรือ 500.52 จาก IIS | ยังไม่ได้ติดตั้ง URL Rewrite หรือส่วนของ `web.config` ถูกล็อก ข้อความในหน้าจะบอกบรรทัดที่มีปัญหา |
| แนบไฟล์แล้วได้ 404.13 | ไฟล์ใหญ่กว่า `maxAllowedContentLength` |
| `npm ci` ขึ้น `EPERM` หรือ `EBUSY` | แอปยังทำงานอยู่ รัน `pm2 stop med-cal` ก่อน |
| build ไม่ผ่านที่ฟอนต์ | เครื่องออกไปที่ Google Fonts ไม่ได้ |
| ทุกคนมี IP เดียวกันในบันทึก | มี proxy หรือ load balancer อีกชั้นหน้า IIS ระบบเชื่อเฉพาะ IP ที่ติดต่อ IIS โดยตรง และทุกคนจะใช้โควตาล็อกอินผิดร่วมกัน (50 ครั้งต่อ 10 นาที) ต้องปรับ `lib/request-headers.ts` |

## 9. ความปลอดภัย

**สิ่งที่ระบบทำให้แล้ว**
- ตรวจสิทธิ์ที่เซิร์ฟเวอร์ทุกคำขอ รวมถึงไฟล์แนบ
- จำกัดการเดารหัสผ่าน 5 ครั้งต่อบัญชี และ 50 ครั้งต่อ IP ใน 10 นาที
- เปลี่ยนรหัสผ่านหรือปิดบัญชีแล้ว session เดิมใช้ไม่ได้ทันที
- ส่ง CSP, HSTS, `X-Frame-Options` และ header ป้องกันอื่น จึงฝังหน้าเว็บนี้ใน iframe ของเว็บอื่นไม่ได้
- ปฏิเสธคำขอแก้ข้อมูลที่ส่งมาจากเว็บอื่น

**สิ่งที่ผู้ดูแลต้องทำ**
- HSTS ทำให้เบราว์เซอร์ที่เคยเข้าใช้ HTTPS เท่านั้นเป็นเวลา 1 ปี อย่าปล่อยให้ใบรับรองหมดอายุ
- ถ้าสงสัยว่า `SESSION_SECRET` รั่ว ให้เปลี่ยนค่าแล้วรัน `Start-ScheduledTask "MedCal pm2"` ทุกคนจะถูกให้ออกจากระบบ
- ระบบไม่สแกนไวรัสในไฟล์แนบ ควรเปิด Microsoft Defender ให้ครอบคลุม `storage\uploads`

**ข้อจำกัดที่ทราบ**
- pm2 7.1.4 มีคำเตือนระดับปานกลางใน `npm audit` จาก `semver` (GHSA-rfgr-cjwv-66j6) แอปไม่ได้ส่งข้อมูลจากผู้ใช้เข้า pm2 ความเสี่ยงจึงต่ำ ให้อัปเดตเมื่อมีรุ่นแก้
- CSP ยังอนุญาตสคริปต์ในหน้า (`'unsafe-inline'`) เพราะ Next.js และ Ant Design ต้องใช้ การปิดทำได้ แต่ทุกหน้าจะต้องสร้างใหม่ทุกครั้งและช้าลง
