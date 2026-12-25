import type { Metadata } from "next";
import "./globals.css";
import { LayoutProvider } from "@/components/LayoutProvider";
import { IntlWrapper } from "@/components/IntlWrapper";
import { ThemeProvider } from "next-themes";
import { AppLayout } from "@/components/AppLayout";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/context/AuthContext";

// All routes in this app are authenticated and user-specific; static pre-rendering
// is harmful here because Next.js 14's static generation uses a different React
// dispatcher than the dev renderer, causing useContext calls to fail.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "AIOpsXpert | Intelligent Infrastructure",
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
                <Toaster />
              </IntlWrapper>
            </LayoutProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
