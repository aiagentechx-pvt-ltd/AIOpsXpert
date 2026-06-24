import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";
import { LayoutProvider } from "@/components/LayoutProvider";
import { IntlWrapper } from "@/components/IntlWrapper";
import { ThemeProvider } from "next-themes";
import { AppLayout } from "@/components/AppLayout";
import { AuthProvider } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "AIAgentX MMS | Intelligent Infrastructure",
  description: "Next-generation industrial maintenance orchestration.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased font-sans selection:bg-primary/30" suppressHydrationWarning>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <AuthProvider>
            <LayoutProvider>
              <IntlWrapper>
                <AppLayout>{children}</AppLayout>
              </IntlWrapper>
            </LayoutProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
