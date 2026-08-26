import { redirect } from "next/navigation";
import LoginForm from "./LoginForm";
import { isAdminAuthenticated } from "@/lib/cmsAuth";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  if (await isAdminAuthenticated()) redirect("/admin");
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b0b0b] px-5 py-10 font-sans">
      <LoginForm />
    </main>
  );
}
