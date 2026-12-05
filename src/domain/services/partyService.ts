import {
  PARTY_INVITE_CODE_LENGTH,
  PARTY_NAME_MAX,
  PARTY_NAME_MIN,
  PARTY_NICKNAME_MAX,
  PARTY_NICKNAME_MIN,
  PARTY_WEEKLY_GOAL_MAX,
  PARTY_WEEKLY_GOAL_MIN,
} from '@/domain/rules';
import {
  CHEER_EMOJIS,
  QUEST_CATEGORIES,
  type CheerEmoji,
  type OccasionChallenge,
  type QuestCategory,
} from '@/domain/types';

export const PARTY_ERROR_CODES = [
  'name_invalid',
  'nickname_invalid',
  'code_invalid',
  'goal_invalid',
  'category_invalid',
  'occasion_invalid',
  'too_many_parties',
  'not_a_member',
  'invite_invalid',
  'invite_used_up',
  'party_full',
  'only_owner',
  'not_authenticated',
  'recovery_unavailable',
  'vouch_unavailable',
  'invalid_moment_path',
  'invalid_emoji',
  'cannot_self_interact',
  'cheer_limit_reached',
  'nudges_disabled',
  'already_checked_in',
  'nudge_limit_reached',
  'moment_upload_failed',
  'unknown',
] as const;

export type PartyErrorCode = (typeof PARTY_ERROR_CODES)[number];

export class PartyError extends Error {
  readonly code: PartyErrorCode;

  constructor(code: PartyErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PartyError';
    this.code = code;
  }
}

const INVITE_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/;
const INVITE_CODE_INLINE_PATTERN = /[A-HJ-NP-Z2-9]{8}/;

export function normalizePartyName(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length < PARTY_NAME_MIN || trimmed.length > PARTY_NAME_MAX) {
    throw new PartyError('name_invalid');
  }
  return trimmed;
}

export function normalizePartyNickname(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length < PARTY_NICKNAME_MIN || trimmed.length > PARTY_NICKNAME_MAX) {
    throw new PartyError('nickname_invalid');
  }
  return trimmed;
}

/**
 * Extracts an 8-character invite code from plain text or a deep link / QR payload
 * such as `lifequest://party/join?code=ABCD2345`.
 */
export function extractInviteCode(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return '';
  }

  const queryMatch = /[?&]code=([A-Za-z0-9]+)/i.exec(trimmed);
  if (queryMatch?.[1]) {
    return queryMatch[1].trim().toUpperCase();
  }

  const upper = trimmed.toUpperCase();
  if (INVITE_CODE_PATTERN.test(upper)) {
    return upper;
  }

  const inline = INVITE_CODE_INLINE_PATTERN.exec(upper);
  return inline?.[0] ?? upper;
}

export function normalizeInviteCode(raw: string): string {
  const normalized = extractInviteCode(raw);
  if (normalized.length !== PARTY_INVITE_CODE_LENGTH || !INVITE_CODE_PATTERN.test(normalized)) {
    throw new PartyError('code_invalid');
  }
  return normalized;
}

export function validateGoalCategory(category: QuestCategory | null): QuestCategory | null {
  if (category === null) {
    return null;
  }
  if (!QUEST_CATEGORIES.includes(category)) {
    throw new PartyError('category_invalid');
  }
  return category;
}

export function validateWeeklyGoal(goal: number | null): number | null {
  if (goal === null) {
    return null;
  }
  if (!Number.isInteger(goal) || goal < PARTY_WEEKLY_GOAL_MIN || goal > PARTY_WEEKLY_GOAL_MAX) {
    throw new PartyError('goal_invalid');
  }
  return goal;
}

export function validateCheerEmoji(emoji: string): CheerEmoji {
  if (!CHEER_EMOJIS.includes(emoji as CheerEmoji)) {
    throw new PartyError('invalid_emoji');
  }
  return emoji as CheerEmoji;
}

export function isOccasionSuggestedForMonth(
  occasion: OccasionChallenge,
  month: number,
): boolean {
  return occasion.suggestedMonths.includes(month);
}

export function sortOccasionsByMonth(
  occasions: readonly OccasionChallenge[],
  month: number,
): OccasionChallenge[] {
  return [...occasions].sort((a, b) => {
    const aMatch = isOccasionSuggestedForMonth(a, month) ? 0 : 1;
    const bMatch = isOccasionSuggestedForMonth(b, month) ? 0 : 1;
    if (aMatch !== bMatch) {
      return aMatch - bMatch;
    }
    return a.id.localeCompare(b.id);
  });
}

export function buildMomentStoragePath(
  partyId: string,
  userId: string,
  date: Date = new Date(),
): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const stamp = date.getTime();
  return `${partyId}/${userId}/${year}-${month}-${day}-${stamp}.jpg`;
}

const RPC_ERROR_TOKENS: readonly PartyErrorCode[] = [
  'occasion_invalid',
  'too_many_parties',
  'not_a_member',
  'invite_invalid',
  'invite_used_up',
  'party_full',
  'only_owner',
  'not_authenticated',
  'recovery_unavailable',
  'vouch_unavailable',
  'invalid_moment_path',
  'invalid_emoji',
  'cannot_self_interact',
  'cheer_limit_reached',
  'nudges_disabled',
  'already_checked_in',
  'nudge_limit_reached',
];

export function mapPartyRpcError(message: string): PartyErrorCode {
  for (const token of RPC_ERROR_TOKENS) {
    if (message.includes(token)) {
      return token;
    }
  }
  return 'unknown';
}
