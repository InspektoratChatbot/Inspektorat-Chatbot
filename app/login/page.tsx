import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { LoginForm } from "@/components/LoginForm";
import {
  getRoleFromSession,
  getServerSession,
  isAuthConfigured,
} from "@/lib/security/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getServerSession();
  if (session) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader role={getRoleFromSession(session)} username={null} />
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <LoginForm authConfigured={isAuthConfigured()} />
      </main>
    </div>
  );
}
