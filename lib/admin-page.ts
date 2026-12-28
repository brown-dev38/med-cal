import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser } from "./auth";

/** For admin pages. The data functions check the role again themselves. */
export async function requireAdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/calendar");
  return user;
}
