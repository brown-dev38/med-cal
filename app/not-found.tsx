import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto my-16 max-w-md px-4 text-center">
      <h1 className="text-xl font-bold text-slate-900">ไม่พบหน้านี้</h1>
      <p className="mt-2 text-sm text-slate-600">ลิงก์อาจไม่ถูกต้องหรือหน้านี้ถูกย้ายไปแล้ว</p>
      <Link
        href="/calendar"
        className="mt-5 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
      >
        ไปที่ปฏิทิน
      </Link>
    </div>
  );
}
