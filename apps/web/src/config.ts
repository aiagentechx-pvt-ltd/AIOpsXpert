export const locales = ['en', 'hi', 'bn', 'te', 'si', 'es', 'fr'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';
