"use client";

import React from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { useLayout } from './LayoutProvider';
import enMessages from '../locales/en.json';
import hiMessages from '../locales/hi.json';
import teMessages from '../locales/te.json';
import bnMessages from '../locales/bn.json';
import siMessages from '../locales/si.json';
import esMessages from '../locales/es.json';
import frMessages from '../locales/fr.json';

const messages: Record<string, any> = {
  en: enMessages,
  hi: hiMessages,
  te: teMessages,
  bn: bnMessages,
  si: siMessages,
  es: esMessages,
  fr: frMessages,
};

export const IntlWrapper = ({ children }: { children: React.ReactNode }) => {
  const { locale } = useLayout();

  const mergedMessages = {
    ...enMessages,
    ...(messages[locale] || {})
  };

  return (
    <NextIntlClientProvider 
      locale={locale} 
      messages={mergedMessages}
      timeZone="UTC"
    >
      {children}
    </NextIntlClientProvider>
  );
};
