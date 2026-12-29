'use client';

import React from 'react';
import { Menu, Maximize, Minimize, Sun, Moon, Search, Command, LogOut, User } from 'lucide-react';
import { useLayout } from './LayoutProvider';
import { useTheme } from 'next-themes';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { NotificationBell } from './notifications/NotificationBell';
import { useAuth } from '@/context/AuthContext';

export const TopBar = () => {
  const { sidebarOpen, setSidebarOpen, topBarVisible, isFullScreen, toggleFullScreen, locale, setLocale } = useLayout();

  // The theme on the screen: the saved choice can be "system".
  const { resolvedTheme, setTheme } = useTheme();
  const t = useTranslations();
  const { user, logout } = useAuth();
  const [mounted, setMounted] = React.useState(false);

  // Avoid hydration mismatch by waiting for mount
  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!topBarVisible) return null;

  const isDarkTheme = resolvedTheme === 'dark';
  const accountName = user?.fullName || user?.email || t('topBar.account');

  return (
    <header className="h-16 border-b bg-card/80 backdrop-blur-md sticky top-0 z-40 px-6 flex items-center justify-between transition-all">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          aria-label={sidebarOpen ? t('topBar.closeSidebar') : t('topBar.openSidebar')}
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="text-muted-foreground hover:text-foreground"
        >
          <Menu size={20} />
        </Button>

        <div
          onClick={() => {}}
          className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-muted/50 rounded-full border border-border/50 text-muted-foreground hover:bg-muted transition-colors cursor-pointer group"
        >
          <Search size={14} className="group-hover:text-primary transition-colors" />
          <span className="text-xs font-medium">{t('common.search')}...</span>
          <div className="flex items-center gap-1 ml-4 bg-background px-1.5 py-0.5 rounded border border-border text-[10px] font-bold">
            <Command size={10} /> K
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Language Switcher */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="text-xs font-bold uppercase gap-2">
              {locale}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="glass">
            <DropdownMenuItem onClick={() => setLocale('en')} className="cursor-pointer">
              English (EN)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLocale('hi')} className="cursor-pointer">
              Hindi (HI)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLocale('te')} className="cursor-pointer">
              Telugu (TE)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLocale('bn')} className="cursor-pointer">
              Bangla (BN)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLocale('si')} className="cursor-pointer">
              Sinhala (SI)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant="ghost"
          size="icon"
          aria-label={isFullScreen ? t('topBar.leaveFullScreen') : t('topBar.enterFullScreen')}
          onClick={toggleFullScreen}
          className="text-muted-foreground hover:text-foreground hidden sm:flex"
        >
          {isFullScreen ? <Minimize size={20} /> : <Maximize size={20} />}
        </Button>

        <Button
          variant="ghost"
          size="icon"
          aria-label={isDarkTheme ? t('topBar.useLightTheme') : t('topBar.useDarkTheme')}
          onClick={() => setTheme(isDarkTheme ? 'light' : 'dark')}
          className="text-muted-foreground hover:text-foreground"
        >
          {mounted && (isDarkTheme ? <Sun size={20} /> : <Moon size={20} />)}
          {!mounted && <div className="w-5 h-5" />}
        </Button>

        <NotificationBell />

        <div className="h-8 w-[1px] bg-border mx-2 hidden sm:block"></div>

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-2 h-9 px-2" aria-label={accountName}>
              <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center">
                <span className="text-xs font-bold text-primary">
                  {user?.fullName ? user.fullName[0].toUpperCase() : <User size={14} />}
                </span>
              </div>
              <span className="hidden sm:block text-xs font-medium max-w-[120px] truncate">{accountName}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52 glass">
            {user && (
              <>
                <div className="px-3 py-2">
                  <p className="text-xs font-semibold truncate">{user.fullName || user.email}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{user.email}</p>
                  {user.roles.length > 0 && <p className="text-[10px] text-primary/70 mt-0.5 capitalize">{user.roles[0]}</p>}
                </div>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem
              className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive gap-2"
              onClick={logout}
            >
              <LogOut size={14} />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};
