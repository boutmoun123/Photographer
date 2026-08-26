import { redirect } from "next/navigation";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { isAdminAuthenticated } from "@/lib/cmsAuth";
import { readContent } from "@/lib/cmsData";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dashboard | Yazan Hamarneh",
  robots: { index: false, follow: false }
};

export default async function AdminPage() {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");
  const content = await readContent();
  return <AdminDashboard initialContent={content} />;
}
