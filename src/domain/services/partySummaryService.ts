import { z } from 'zod';

import { PARTY_SUMMARY_MAX_LENGTH, PARTY_SUMMARY_MIN_LENGTH } from '@/domain/rules';
import type { PartyBoardRow, PartyOverview, PartyWeeklySummary } from '@/domain/types';

export interface AnonymizedMemberMetric {
  label: string;
  activeDays: number;
  weekQuests: number;
}

export interface PartyWeeklySummaryInput {
  memberCount: number;
  activeMemberCount: number;
  totalWeekQuests: number;
  totalActiveDays: number;
  topActiveDays: number;
  weeklyGoal: number | null;
  teamWeekDone: number;
  goalReached: boolean;
  unityToday: boolean;
  members: readonly AnonymizedMemberMetric[];
}

const URL_OR_EMAIL_PATTERN = /(https?:\/\/|www\.|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|\b[a-z0-9-]+\.(com|net|org|vn|io|app|co)\b)/i;
const MARKDOWN_LINK_PATTERN = /\[[^\]]+\]\([^)]+\)/;

const aiSummaryTextSchema = z
  .string()
  .trim()
  .min(PARTY_SUMMARY_MIN_LENGTH)
  .max(PARTY_SUMMARY_MAX_LENGTH)
  .refine((value) => !URL_OR_EMAIL_PATTERN.test(value), 'No URLs or emails allowed.')
  .refine((value) => !MARKDOWN_LINK_PATTERN.test(value), 'No links allowed.');

/**
 * Strips all nicknames, user IDs, emails, and quest details so only anonymous
 * aggregate numbers ever leave the client or feed a weekly recap.
 */
export function buildAnonymizedSummaryInput(
  overview: PartyOverview,
  board: readonly PartyBoardRow[],
): PartyWeeklySummaryInput {
  const visibleMembers = board.filter(
    (row) => row.weekActiveDays !== null && row.weekDone !== null,
  );
  const members: AnonymizedMemberMetric[] = visibleMembers.map((row, index) => ({
    label: `Member ${index + 1}`,
    activeDays: row.weekActiveDays ?? 0,
    weekQuests: row.weekDone ?? 0,
  }));

  const activeMemberCount = members.filter((member) => member.weekQuests > 0).length;
  const totalWeekQuests = members.reduce((sum, member) => sum + member.weekQuests, 0);
  const totalActiveDays = members.reduce((sum, member) => sum + member.activeDays, 0);
  const topActiveDays = members.reduce((best, member) => Math.max(best, member.activeDays), 0);
  const goalReached =
    overview.weeklyGoal !== null && overview.teamWeekDone >= overview.weeklyGoal;

  return {
    memberCount: overview.memberCount,
    activeMemberCount,
    totalWeekQuests,
    totalActiveDays,
    topActiveDays,
    weeklyGoal: overview.weeklyGoal,
    teamWeekDone: overview.teamWeekDone,
    goalReached,
    unityToday: overview.unityToday,
    members,
  };
}

export function allowedSummaryNumbers(input: PartyWeeklySummaryInput): Set<number> {
  const allowed = new Set<number>([
    input.memberCount,
    input.activeMemberCount,
    input.totalWeekQuests,
    input.totalActiveDays,
    input.topActiveDays,
    input.teamWeekDone,
    7,
  ]);
  if (input.weeklyGoal !== null) {
    allowed.add(input.weeklyGoal);
    allowed.add(Math.max(0, input.weeklyGoal - input.teamWeekDone));
    const percent = Math.min(100, Math.round((input.teamWeekDone / input.weeklyGoal) * 100));
    allowed.add(percent);
  }
  input.members.forEach((member, index) => {
    allowed.add(index + 1);
    allowed.add(member.activeDays);
    allowed.add(member.weekQuests);
  });
  return allowed;
}

/**
 * Validates an AI-generated summary with Zod + strict numeric grounding:
 * every number in the output must come from the anonymized input metrics,
 * and no URLs, emails, or markdown links are permitted.
 */
export function validateAiWeeklySummary(
  candidate: unknown,
  input: PartyWeeklySummaryInput,
): string | null {
  const parsed = aiSummaryTextSchema.safeParse(candidate);
  if (!parsed.success) {
    return null;
  }

  const text = parsed.data.replace(/\s+/g, ' ');
  const allowed = allowedSummaryNumbers(input);
  const foundNumbers = text.match(/\d+/g) ?? [];
  for (const token of foundNumbers) {
    const value = Number(token);
    if (!Number.isInteger(value) || !allowed.has(value)) {
      return null;
    }
  }
  return text;
}

export function buildTemplateWeeklySummary(
  input: PartyWeeklySummaryInput,
  language: 'en' | 'vi',
): string {
  if (input.totalWeekQuests === 0) {
    return language === 'vi'
      ? `Tổ đội có ${input.memberCount} thành viên và chưa ghi nhận quest nào trong tuần này. Hoàn thành quest đầu tiên hôm nay để khởi động nhịp chung.`
      : `Your party of ${input.memberCount} has not logged a quest yet this week. Complete one today to spark the weekly rhythm.`;
  }

  if (language === 'vi') {
    const lead = `Tuần này có ${input.activeMemberCount}/${input.memberCount} thành viên hoạt động với tổng ${input.totalWeekQuests} quest (cao nhất ${input.topActiveDays}/7 ngày).`;
    if (input.weeklyGoal === null) {
      return `${lead} Đặt mục tiêu tuần để cả đội có đích ngắm chung.`;
    }
    if (input.goalReached) {
      return `${lead} Cả đội đã vượt thử thách tuần (${input.teamWeekDone}/${input.weeklyGoal} quest).`;
    }
    const remaining = Math.max(0, input.weeklyGoal - input.teamWeekDone);
    return `${lead} Tiến độ thử thách đạt ${input.teamWeekDone}/${input.weeklyGoal} quest, chỉ còn ${remaining} quest nữa.`;
  }

  const lead = `This week ${input.activeMemberCount}/${input.memberCount} members logged ${input.totalWeekQuests} quests (top streak pace: ${input.topActiveDays}/7 active days).`;
  if (input.weeklyGoal === null) {
    return `${lead} Set a weekly challenge to give the party a shared milestone.`;
  }
  if (input.goalReached) {
    return `${lead} The party cleared its weekly challenge (${input.teamWeekDone}/${input.weeklyGoal} quests).`;
  }
  const remaining = Math.max(0, input.weeklyGoal - input.teamWeekDone);
  return `${lead} Weekly challenge is at ${input.teamWeekDone}/${input.weeklyGoal} quests, with ${remaining} to go.`;
}

export function resolveWeeklySummary(
  aiCandidate: unknown,
  input: PartyWeeklySummaryInput,
  language: 'en' | 'vi',
  generatedAt: string = new Date().toISOString(),
): PartyWeeklySummary {
  const validated = validateAiWeeklySummary(aiCandidate, input);
  if (validated) {
    return {
      text: validated,
      source: 'ai',
      generatedAt,
    };
  }

  return {
    text: buildTemplateWeeklySummary(input, language),
    source: 'template',
    generatedAt,
  };
}
