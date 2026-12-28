import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DisplayBoard } from "@/components/display/display-board";

export const metadata: Metadata = { title: "จอแสดงกิจกรรมงานวิชาการ" };

export default function DisplayPage() {
  return (
    <Suspense>
      <Board />
    </Suspense>
  );
}

async function Board() {
  return <DisplayBoard initialNow={await requestTime()} />;
}

async function requestTime() {
  await connection();
  return Date.now();
}
