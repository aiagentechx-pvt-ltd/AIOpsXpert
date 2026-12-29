import { ApiRequestError } from '@aiopsxpert/api-client';
import type { AssetResponseDto, UpdateCalibrationScheduleDto } from '@aiopsxpert/api-contracts';
import { CalibrationIntervalType, type CalibrationSchedule } from '@aiopsxpert/domain';
import * as z from 'zod';

const INTERVAL_MESSAGE = 'Interval must be a whole number of at least 1';

/** The rules of the form. A number field gives the text that was typed, so the interval is read from text. */
export const calibrationScheduleSchema = z.object({
  assetId: z.string().min(1, 'Asset is required'),
  intervalType: z.nativeEnum(CalibrationIntervalType),
  intervalValue: z.coerce.number<string | number>(INTERVAL_MESSAGE).int(INTERVAL_MESSAGE).min(1, INTERVAL_MESSAGE),
  standardReference: z.string().min(2, 'Standard reference is required'),
  responsibleRole: z.string().min(2, 'Responsible role is required'),
  tolerance: z.string().optional(),
  autoCreateWorkOrder: z.boolean(),
});

export type CalibrationScheduleValues = z.output<typeof calibrationScheduleSchema>;

/** The API sends its result inside `data`, but several clients type the whole answer as the result. Other pages use this too. */
export function readAnswer<Result>(answer: Result & { data?: Result }): Result | undefined {
  return answer.data;
}

export function readCalibrationAssets(answer: AssetResponseDto[]): AssetResponseDto[] {
  const assets = readAnswer(answer) ?? [];
  return assets.filter((asset) => asset.requiresCalibration);
}

/** The API's own message when it refused the values that were sent; `generalText` for any other failure. */
export function readScheduleSaveMessage(error: unknown, generalText: string): string {
  return error instanceof ApiRequestError && error.status === 400 ? error.message : generalText;
}

/** The values the form starts with for a saved schedule. */
export function readScheduleValues(schedule: CalibrationSchedule): CalibrationScheduleValues {
  const { assetId, intervalType, intervalValue, standardReference, responsibleRole, tolerance, autoCreateWorkOrder } = schedule;
  // The API sends null for a schedule without a tolerance, which the form would refuse.
  return {
    assetId,
    intervalType,
    intervalValue,
    standardReference,
    responsibleRole,
    tolerance: tolerance ?? '',
    autoCreateWorkOrder,
  };
}

/**
 * The request that changes a schedule. The asset of a schedule cannot change, so it is left out. A cleared tolerance
 * goes out as an empty text, because the API keeps the old one when the field is missing.
 */
export function toScheduleChange({ assetId: _assetId, ...change }: CalibrationScheduleValues): UpdateCalibrationScheduleDto {
  return change;
}

/** `null` when no schedule has this id. Fails when the schedule cannot be read. */
export async function findSchedule(
  id: string,
  getSchedule: (id: string) => Promise<CalibrationSchedule>,
): Promise<CalibrationSchedule | null> {
  // The API answers 500, not 404, when the id is not a UUID.
  if (!z.guid().safeParse(id).success) return null;
  try {
    const schedule = readAnswer(await getSchedule(id));
    if (!schedule) throw new Error(`The answer has no calibration schedule for id ${id}`);
    return schedule;
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return null;
    throw error;
  }
}
