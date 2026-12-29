/** The API sends its result inside `data`, but several clients type the whole answer as the result. */
export function readAnswer<Result>(answer: Result & { data?: Result }): Result | undefined {
  return answer.data;
}

/** The rows of an answer whose result is a list. Fails for any other result, so that it is not taken for an empty list. */
export function readList<Row>(answer: unknown): Row[] {
  return requireList(readResult(answer));
}

/** The audit trail comes in parts, so its list stands beside a total. */
export function readAuditLogs<Row>(answer: unknown): Row[] {
  const part = readResult(answer) as { items?: unknown } | undefined;
  return requireList(part?.items);
}

/** The route for reports puts its list into a second frame. */
export function readReports<Row>(answer: unknown): Row[] {
  return readList(readResult(answer));
}

/** The maintenance calendar also holds shutdowns and holidays. */
export function readPmDates<Row>(answer: unknown): Row[] {
  const calendar = readResult(answer) as { pmDates?: unknown } | undefined;
  return requireList(calendar?.pmDates);
}

function readResult(answer: unknown): unknown {
  return (answer as { data?: unknown } | undefined)?.data;
}

function requireList<Row>(value: unknown): Row[] {
  if (!Array.isArray(value)) throw new Error('The answer of the API has no list');
  return value;
}
