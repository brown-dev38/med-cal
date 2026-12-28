"use server";

import { headers } from "next/headers";
import { verifyCredentials } from "@/lib/auth";
import { runAction } from "@/lib/respond";
import { loginSchema } from "@/lib/schemas";
import { createSession, destroySession } from "@/lib/session";

export async function login(input: { email: string; password: string }) {
  return runAction(async () => {
    const { email, password } = loginSchema.parse(input);
    const forwarded = (await headers()).get("x-forwarded-for");
    const client = forwarded?.split(",")[0].trim() ?? "local";
    await createSession(await verifyCredentials(email, password, client));
  });
}

export async function logout() {
  return runAction(destroySession);
}
