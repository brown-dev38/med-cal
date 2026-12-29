"use server";

import { refresh } from "next/cache";
import { updateAccount } from "@/lib/account";
import { writeAudit } from "@/lib/audit";
import { getCurrentUser, getActor, signIn } from "@/lib/auth";
import { db } from "@/lib/db";
import { requestIp } from "@/lib/request-ip";
import { runAction } from "@/lib/respond";
import { loginSchema, type AccountInput } from "@/lib/schemas";
import { createSession, destroySession } from "@/lib/session";

const clientIp = async () => (await requestIp()) ?? "local";

export async function login(input: { email: string; password: string }) {
  return runAction(async () => {
    const { email, password } = loginSchema.parse(input);
    await createSession(await signIn(email, password, await clientIp()));
  });
}

export async function saveAccount(payload: AccountInput) {
  return runAction(async () => {
    const session = await updateAccount(await getActor(), payload, await clientIp());
    if (session) await createSession(session);
    refresh(); // the header shows the name
  });
}

export async function logout() {
  return runAction(async () => {
    const user = await getCurrentUser();
    await destroySession();
    if (user)
      await writeAudit(db, user.id, {
        action: "LOGOUT", entityType: "USER", entityId: user.id, label: user.email,
      });
  });
}
