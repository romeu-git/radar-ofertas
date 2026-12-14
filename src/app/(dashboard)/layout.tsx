import { requirePageUser } from "@/lib/auth/guards";
import { getEnvConfig } from "@/lib/env";
import { AppShell } from "@/components/layout/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageUser();
  const { useMockScrapers } = getEnvConfig();

  return (
    <AppShell user={user} useMockScrapers={useMockScrapers}>
      {children}
    </AppShell>
  );
}
