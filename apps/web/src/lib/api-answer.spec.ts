import { describe, expect, it } from 'vitest';
import { readAnswer, readAuditLogs, readList, readPmDates, readReports } from './api-answer';

const rows = [{ id: 'row-1' }, { id: 'row-2' }];

/** The API puts every result into this envelope. */
function answerWith(data?: unknown) {
  return { success: true, data, intlCode: 'SUCCESS_OK' };
}

describe('the lists in the answers of the API', () => {
  it.each([
    { case: 'a list', data: rows, result: 'its rows' },
    { case: 'an empty list', data: [], result: 'no rows' },
  ])('#511 TC1 an answer that is $case gives $result', ({ data }) => {
    expect(readList(answerWith(data))).toEqual(data);
  });

  it.each([
    { case: 'an envelope without a result', answer: answerWith() },
    { case: 'an object', answer: answerWith({ id: 'row-1' }) },
    { case: 'a list without its envelope', answer: rows },
    { case: 'nothing', answer: undefined },
  ])('#511 TC1 an answer that is $case gives a failure', ({ answer }) => {
    expect(() => readList(answer)).toThrow('no list');
  });

  // This proves how each page's answer is read. The pages themselves are opened by hand (TC3).
  it.each([
    { page: '/audit', read: readAuditLogs, wrap: (list: unknown) => ({ items: list, total: 2 }) },
    { page: '/automations', read: readList, wrap: (list: unknown) => list },
    { page: '/invoices', read: readList, wrap: (list: unknown) => list },
    { page: '/oee', read: readList, wrap: (list: unknown) => list },
    { page: '/oee/downtime', read: readList, wrap: (list: unknown) => list },
    { page: '/payments', read: readList, wrap: (list: unknown) => list },
    {
      page: '/preventive-maintenance/calendar',
      read: readPmDates,
      wrap: (list: unknown) => ({ pmDates: list, shutdowns: [], holidays: [] }),
    },
    { page: '/pricing', read: readList, wrap: (list: unknown) => list },
    { page: '/procedures', read: readList, wrap: (list: unknown) => list },
    { page: '/reports', read: readReports, wrap: (list: unknown) => ({ success: true, data: list }) },
    { page: '/settings/escalation', read: readList, wrap: (list: unknown) => list },
  ])('#511 TC2 $page shows the rows of the answer', ({ read, wrap }) => {
    expect(read(answerWith(wrap(rows)))).toEqual(rows);
    expect(read(answerWith(wrap([])))).toEqual([]);
    expect(() => read(answerWith(wrap(undefined)))).toThrow('no list');
    expect(() => read(answerWith())).toThrow('no list');
  });

  it('#511 a single result is read from its envelope', () => {
    expect(readAnswer(answerWith({ id: 'row-1' }))).toEqual({ id: 'row-1' });
  });
});
