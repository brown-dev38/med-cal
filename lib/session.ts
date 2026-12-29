import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const SECURE = process.env.NODE_ENV === "production";
// Browsers only accept a __Host- cookie from this exact host, so a sibling site cannot plant one.
const COOKIE = SECURE ? "__Host-med_cal_session" : "med_cal_session";
const MAX_AGE = 8 * 60 * 60;

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32)
    throw new Error("SESSION_SECRET ต้องมีอย่างน้อย 32 ตัวอักษร");
  return new TextEncoder().encode(secret);
}

export interface SessionKey {
  id: number;
  sessionVersion: number;
}

export async function createSession({ id, sessionVersion }: SessionKey) {
  const token = await new SignJWT({ v: sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(id))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: SECURE,
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  // Browsers ignore changes to a __Host- cookie that are not marked Secure, deleting included.
  (await cookies()).set(COOKIE, "", { httpOnly: true, secure: SECURE, path: "/", maxAge: 0 });
}

export async function readSession(): Promise<SessionKey | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const secret = key();
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
    return { id: Number(payload.sub), sessionVersion: Number(payload.v) };
  } catch {
    return null; // expired or tampered
  }
}
