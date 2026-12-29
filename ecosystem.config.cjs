// pm2 อ่านไฟล์นี้ตอนสั่ง start ค่าลับอยู่ใน .env ซึ่ง Next.js อ่านเอง
module.exports = {
  apps: [
    {
      name: "med-cal",
      cwd: __dirname,
      script: "node_modules/next/dist/bin/next",
      // รับเฉพาะจากเครื่องนี้ คนนอกจึงต้องผ่าน IIS ที่มี HTTPS เสมอ
      args: `start -H 127.0.0.1 -p ${process.env.MED_CAL_PORT || 3000}`,
      // ตัวนับการล็อกอินผิดอยู่ในหน่วยความจำ ถ้ารันหลาย instance จะนับไม่ตรงกัน
      exec_mode: "fork",
      instances: 1,
      env: { NODE_ENV: "production" },
      max_memory_restart: "1G",
      // ถ้าเปิดไม่ขึ้น ให้เว้นช่วงนานขึ้นเรื่อย ๆ (สูงสุด 15 วินาที) แทนการวนเปิดถี่ ๆ
      exp_backoff_restart_delay: 500,
      time: true,
    },
  ],
};
