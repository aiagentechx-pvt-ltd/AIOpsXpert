import { ApiRequestError } from '@aiopsxpert/api-client';
import type { BreakdownReasonResponse } from '@aiopsxpert/api-contracts';
import { readRequestFailure, type RequestFailure } from './breakdown-sla-form';

/**
 * The same as in `libs/api-contracts`, whose own constant a browser cannot load: it comes with
 * the request classes, whose decorators need `reflect-metadata`. The spec keeps the two equal.
 */
export const REASON_NAME_MAX_LENGTH = 100;

/** The name the user typed without surrounding spaces, or `null` when it is empty or too long. */
export function parseReasonName(text: string): string | null {
  const name = text.trim();
  return name.length >= 1 && name.length <= REASON_NAME_MAX_LENGTH ? name : null;
}

/** What to tell the user about a save that was refused. */
export function readSaveFailure(error: unknown): RequestFailure | 'nameTaken' {
  // The API has no code of its own for a used name. The form checks everything else first, so only that is left.
  if (error instanceof ApiRequestError && error.intlCode === 'ERROR_VALIDATION') return 'nameTaken';
  return readRequestFailure(error);
}

/** Loaded and saved lists are both ordered here, because the database orders capitals and accents differently. */
export function sortReasonsByName(reasons: BreakdownReasonResponse[]): BreakdownReasonResponse[] {
  return [...reasons].sort((first, second) => first.name.localeCompare(second.name));
}

/** The list with a new or changed reason in it, ordered by name. */
export function withSavedReason(reasons: BreakdownReasonResponse[], saved: BreakdownReasonResponse): BreakdownReasonResponse[] {
  const others = reasons.filter((reason) => reason.id !== saved.id);
  return sortReasonsByName([...others, saved]);
}
