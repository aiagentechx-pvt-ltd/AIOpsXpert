import { describe, expect, it } from 'vitest';
import bn from '../locales/bn.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import hi from '../locales/hi.json';
import si from '../locales/si.json';
import te from '../locales/te.json';

describe('Work-order page texts', () => {
  it.each(Object.entries({ bn, es, fr, hi, si, te }))('#86 every text of the breakdown reason exists in language "%s"', (_language, texts) => {
    expect(Object.keys(texts.workOrderDetail).sort()).toEqual(Object.keys(en.workOrderDetail).sort());
  });
});
