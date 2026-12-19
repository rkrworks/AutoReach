import { getSessionStatus } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { DashboardShell } from "@/components/DashboardShell";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const initialAuth = await getSessionStatus();
  return (
    <div className="min-h-screen bg-obsidian">
      <Navbar active="dashboard" />
      <DashboardShell initialAuth={initialAuth} />
    </div>
  );
}
