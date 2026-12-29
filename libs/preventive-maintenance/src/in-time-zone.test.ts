// Shared by the specs here. The `.test.ts` name keeps this file out of the build (tsconfig.app.json of the API), and the test runner collects only `*.spec.ts`.

/** Runs the check with the process in the given time zone, as on a server that is set to it. */
export function inTimeZone(timeZone: string, check: () => void): void {
  const processZone = process.env.TZ;
  process.env.TZ = timeZone;
  try {
    check();
  } finally {
    if (processZone === undefined) delete process.env.TZ;
    else process.env.TZ = processZone;
  }
}
