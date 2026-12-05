import type { QuestDifficulty } from '@/domain/types';

/** Experience required to leave a level uses round(base * level ^ exponent). */
export const LEVEL_EXPERIENCE_BASE = 100;
export const LEVEL_EXPERIENCE_EXPONENT = 1.5;

/** Unspent attribute points granted each time the character gains a level. */
export const STAT_POINTS_PER_LEVEL = 3;

/** Skill-tree points granted each time the character gains a level. */
export const SKILL_POINTS_PER_LEVEL = 2;

/** Highest rank a skill can reach in the tree. */
export const SKILL_MAX_LEVEL = 5;

/** Active skills that may be equipped for Story combat at once. */
export const MAX_EQUIPPED_ACTIVE_SKILLS = 5;

/** Added to each of a class's primary attributes. It is not stored on the character. */
export const CLASS_PRIMARY_STAT_BONUS = 3;

export const CHARACTER_NAME_MIN = 2;
export const CHARACTER_NAME_MAX = 24;

/** Every new character starts with this value in each attribute. */
export const BASE_STAT_VALUE = 5;

/** Guards applyExperience against a runaway level loop. */
export const MAX_LEVELS_PER_GRANT = 100;

/**
 * Share of a quest's base experience added by one matching passive skill.
 * Each matching skill rounds its own share, then the shares are added.
 */
export const PASSIVE_EXPERIENCE_RATE = 0.1;

export const QUEST_EXPERIENCE: Record<QuestDifficulty, number> = {
  trivial: 15,
  easy: 30,
  normal: 60,
  hard: 110,
  epic: 200,
  legendary: 360,
};

export const QUEST_GOLD: Record<QuestDifficulty, number> = {
  trivial: 5,
  easy: 12,
  normal: 25,
  hard: 50,
  epic: 100,
  legendary: 200,
};

/** Campaign combat stays a side loop. Daily quests remain the main EXP source. */
export const CAMPAIGN_CHAPTER_STAGE_COUNTS = [5, 10, 15, 15, 15] as const;
export const CAMPAIGN_SKILL_MP_COST = 8;
export const CAMPAIGN_RUN_BASE_CHANCE = 0.35;
export const CAMPAIGN_RUN_AGILITY_FACTOR = 0.02;
export const CAMPAIGN_RUN_MAX_CHANCE = 0.8;
/** Party (small-group accountability) limits. Kept separate from core RPG EXP/gold. */
export const PARTY_DEFAULT_MAX_MEMBERS = 5;
export const PARTY_MIN_MEMBERS = 2;
export const PARTY_MAX_MEMBERS_LIMIT = 30;
export const PARTY_MAX_PER_USER = 3;
export const PARTY_NAME_MIN = 1;
export const PARTY_NAME_MAX = 40;
export const PARTY_NICKNAME_MIN = 1;
export const PARTY_NICKNAME_MAX = 24;
export const PARTY_INVITE_CODE_LENGTH = 8;
export const PARTY_INVITE_EXPIRY_DAYS = 7;
export const PARTY_INVITE_MAX_USES = 10;
export const PARTY_DAILY_QUEST_CAP = 10;
export const PARTY_WEEKLY_GOAL_MIN = 1;
export const PARTY_WEEKLY_GOAL_MAX = 500;
export const PARTY_WEEKLY_CONTRIBUTION_DIVISOR = 3;
export const PARTY_COMPLETION_CLOCK_SKEW_SECONDS = 600;
export const PARTY_STREAK_BASE_RECOVERIES = 1;
export const PARTY_STREAK_RECOVERY_INTERVAL_DAYS = 7;
export const PARTY_STREAK_MAX_RECOVERIES_PER_SEASON = 3;
export const PARTY_STREAK_VOUCH_MIN_TODAY_QUESTS = 2;
export const PARTY_MOMENT_EXPIRY_DAYS = 7;
export const PARTY_MOMENT_MAX_BYTES = 2 * 1024 * 1024;
export const PARTY_CHEER_DAILY_CAP = 3;
export const PARTY_NUDGE_DAILY_CAP = 1;
export const PARTY_SUMMARY_MIN_LENGTH = 20;
export const PARTY_SUMMARY_MAX_LENGTH = 260;
export const PARTY_SEASON_ITEM_COUNT = 12;