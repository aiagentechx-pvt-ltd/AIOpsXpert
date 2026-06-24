"use client";

import React from 'react';
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { cn } from "@/lib/utils";
import { useLayout } from "./LayoutProvider";
import { usePathname } from 'next/navigation';
import { OnboardingWizard } from "./OnboardingWizard";

interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout = ({ children }: AppLayoutProps) => {
  const { sidebarOpen } = useLayout();
  const [mounted, setMounted] = React.useState(false);
  const pathname = usePathname();

  // Crucial: Only render the interactive shell after mounting to avoid hydration mismatches
  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (pathname === '/login') {
    return <>{children}</>;
  }

  if (!mounted) {
    return (
      <div className="flex min-h-screen bg-background opacity-0">
        {/* Placeholder to maintain layout during load */}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background transition-colors duration-500">
      <Sidebar />
      <div className={cn(
        "flex flex-col flex-1 min-w-0 transition-all duration-300",
        sidebarOpen ? "lg:ml-64" : "lg:ml-0"
      )}>
        <TopBar />
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
      <OnboardingWizard />
    </div>
  );
};
