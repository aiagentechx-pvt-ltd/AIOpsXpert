import { describe, expect, it } from 'vitest';
import bn from '../locales/bn.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import hi from '../locales/hi.json';
import si from '../locales/si.json';
import te from '../locales/te.json';
import { formatMinutes, formatPeriod } from './breakdown-format';

describe('breakdown figures', () => {
  it('#105 TC1 minutes are shown with one decimal and empty means as a dash', () => {
    expect(formatMinutes(70.25, 'en')).toBe('70.3');
    expect(formatMinutes(1234, 'en')).toBe('1,234.0');
    expect(formatMinutes(0, 'en')).toBe('0.0');
    expect(formatMinutes(70.25, 'es')).toBe('70,3');
    expect(formatMinutes(null, 'en')).toBe('—');
  });

  it('#105 the period names its first and last day in the time zone of the tenant', () => {
    const sevenDays = { from: '2026-03-04T18:30:00Z', to: '2026-03-11T18:30:00Z', timeZone: 'Asia/Kolkata' };

    // Intl puts thin spaces around the dash.
    expect(formatPeriod(sevenDays, 'en').replace(/\s/g, ' ')).toBe('Mar 5 – 11, 2026');
  });

  it('#105 a period of one day names that day once', () => {
    const oneDay = { from: '2026-03-10T18:30:00Z', to: '2026-03-11T18:30:00Z', timeZone: 'Asia/Kolkata' };

    expect(formatPeriod(oneDay, 'en')).toBe('Mar 11, 2026');
  });

  it.each(Object.entries({ bn, es, fr, hi, si, te }))('#105 %s has the same screen and KPI texts as English', (_, texts) => {
    const translated = texts.breakdownControlCenter;
    const english = en.breakdownControlCenter;

    expect(Object.keys(translated)).toEqual(Object.keys(english));
    expect(Object.keys(translated.kpi)).toEqual(Object.keys(english.kpi));
  });
});
