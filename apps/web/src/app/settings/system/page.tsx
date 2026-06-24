"use client";

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useLayout } from '@/components/LayoutProvider';
import { useTranslations } from 'next-intl';

export default function SystemSettingsPage() {
  const { locale, setLocale } = useLayout();
  const t = useTranslations();

  const supportedLocales = [
    { code: 'en', label: 'English (US)' },
    { code: 'es', label: 'Español' },
    { code: 'fr', label: 'Français' },
    { code: 'hi', label: 'हिंदी (Hindi)' },
    { code: 'bn', label: 'বাংলা (Bengali)' },
    { code: 'te', label: 'తెలుగు (Telugu)' },
    { code: 'si', label: 'සිංහල (Sinhala)' },
  ];

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white font-heading">
          {t('settings.title')} - System & Region
        </h1>
        <p className="text-muted-foreground text-sm mt-1">Manage language, region, and global application behavior.</p>
      </div>

      <Card className="glass border-border">
        <CardHeader>
          <CardTitle className="text-white">{t('settings.language')}</CardTitle>
          <CardDescription>Select the display language for the application interface.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {(Array.isArray(supportedLocales) ? supportedLocales : (supportedLocales?.data && Array.isArray(supportedLocales.data) ? supportedLocales.data : [])).map(lang => (
              <Button
                key={lang.code}
                variant={locale === lang.code ? 'default' : 'outline'}
                className={locale === lang.code ? 'bg-primary text-primary-foreground' : 'glass border-border text-white'}
                onClick={() => setLocale(lang.code)}
              >
                {lang.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
