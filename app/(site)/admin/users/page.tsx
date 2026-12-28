import { UsersAdmin } from "@/components/admin/users-admin";
import { requireAdminPage } from "@/lib/admin-page";
import { listUnits, listUsers } from "@/lib/master-data";

export default async function UsersPage() {
  const user = await requireAdminPage();
  const [rows, units] = await Promise.all([listUsers(user), listUnits(user)]);
  return <UsersAdmin rows={rows} units={units} />;
}
