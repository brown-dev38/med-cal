"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { updateAccount } from "@/lib/account";
import { getActor, verifyCredentials } from "@/lib/auth";
import { runAction } from "@/lib/respond";
import { loginSchema, type AccountInput } from "@/lib/schemas";
import { createSession, destroySession } from "@/lib/session";

async function clientIp() {
  const forwarded = (await headers()).get("x-forwarded-for");
  return forwarded?.split(",")[0].trim() ?? "local";
}

export async function login(input: { email: string; password: string }) {
  return runAction(async () => {
    const { email, password } = loginSchema.parse(input);
    await createSession(await verifyCredentials(email, password, await clientIp()));
  });
}

export async function saveAccount(payload: AccountInput) {
  return runAction(async () => {
    await updateAccount(await getActor(), payload, await clientIp());
    refresh(); // the header shows the name
  });
}

export async function logout() {
  return runAction(destroySession);
}
