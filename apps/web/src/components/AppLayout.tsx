'use client';

import React from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/constants/routes';
import { useLayout } from './LayoutProvider';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { hasSignInCookie, useAuth } from '@/context/AuthContext';
import { OnboardingWizard } from './OnboardingWizard';

interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout = ({ children }: AppLayoutProps) => {
  const { sidebarOpen } = useLayout();
  const { user, loading: isSignInLoading } = useAuth();
  const t = useTranslations('common');
  const [mounted, setMounted] = React.useState(false);
  const pathname = usePathname();
  const router = useRouter();
  // A missing user alone does not mean signed out: when the session could not be restored, the cookie is still there and
  // the page is shown. The server cannot read the cookie, so this waits for the mounting.
  const isSignedOut = mounted && !user && !hasSignInCookie();

  // Crucial: Only render the interactive shell after mounting to avoid hydration mismatches
  React.useEffect(() => {
    setMounted(true);
  }, []);

  // The Back button can open a page again after a sign-out, without asking the server.
  React.useEffect(() => {
    if (isSignedOut && !isSignInLoading && pathname !== ROUTES.LOGIN) router.replace(ROUTES.LOGIN);
  }, [isSignedOut, isSignInLoading, pathname, router]);

  if (pathname === ROUTES.LOGIN) {
    return <>{children}</>;
  }

  if (!mounted) {
    return <div className="flex min-h-screen bg-background opacity-0">{/* Placeholder to maintain layout during load */}</div>;
  }

  // A page sends its requests as soon as it is rendered, so it waits until the API clients have the sign-in. It also stays
  // away at the end of a sign-out, when it is still open for a moment before the login page appears.
  const canShowPage = !isSignInLoading && !isSignedOut;

  return (
    <div className="flex min-h-screen bg-background transition-colors duration-500">
      <Sidebar />
      <div className={cn('flex flex-col flex-1 min-w-0 transition-all duration-300', sidebarOpen ? 'lg:ml-64' : 'lg:ml-0')}>
        <TopBar />
        <main className="flex-1 overflow-y-auto">
          {canShowPage ? (
            children
          ) : (
            <p role="status" className="py-12 text-center text-sm text-foreground">
              {t('loading')}
            </p>
          )}
        </main>
      </div>
      {canShowPage && <OnboardingWizard />}
    </div>
  );
};
