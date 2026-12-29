import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';
import bn from '../locales/bn.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import hi from '../locales/hi.json';
import si from '../locales/si.json';
import te from '../locales/te.json';

const TEXTS_BY_LANGUAGE = Object.entries({ bn, en, es, fr, hi, si, te });

describe('Top bar texts', () => {
  it.each(TEXTS_BY_LANGUAGE)('#373 TC1 every language file has the top bar texts: %s', (_language, texts) => {
    expect(Object.keys(texts.topBar).sort()).toEqual(Object.keys(en.topBar).sort());
  });

  it.each(TEXTS_BY_LANGUAGE)('#373 the name of the notifications button has the number of unread ones: %s', (language, texts) => {
    const t = createTranslator({ locale: language, messages: texts, namespace: 'topBar' });

    // Bengali writes its own digits.
    expect(t('notifications', { count: 3 })).toContain(new Intl.NumberFormat(language).format(3));
    expect(t('notifications', { count: 0 })).not.toMatch(/[0০]|topBar/);
  });
});
