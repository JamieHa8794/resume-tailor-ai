export const MAX_RESUME_LENGTH = 32_000;
export const MAX_JOB_DESCRIPTION_LENGTH = 24_000;
export const MAX_CLARIFICATION_RESPONSE_LENGTH = 8_000;
export const MAX_CLARIFICATION_QUESTION_LENGTH = 4_000;

export function isWithinLength(value: string, maxLength: number): boolean {
  return value.length <= maxLength;
}
