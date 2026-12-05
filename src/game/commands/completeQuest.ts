import { getDatabase } from '@/data/db/client';
import {
  getCharacterByPlayerId,
  listCharacterSkills,
  saveCharacter,
} from '@/data/repositories/characterRepository';
import { getPlayer, savePlayer } from '@/data/repositories/playerRepository';
import {
  countCompletedQuests,
  getQuestById,
  insertOccurrence,
  insertQuest,
  insertQuestCompletion,
  listQuestCompletions,
  listOccurrences,
  listQuests,
  saveOccurrence,
  saveQuest,
} from '@/data/repositories/questRepository';
import { DomainError } from '@/domain/errors';
import { questRewardNotice, type QuestRewardNotice } from '@/domain/services/rewardNotice';
import { settleAchievements } from '@/game/achievements/settleAchievements';
import { loadMyParties } from '@/game/commands/party';
import { periodKey } from '@/domain/services/recurrence';
import { resolveQuestCompletion } from '@/domain/services/questService';
import { planSystemQuestChanges } from '@/domain/services/systemQuestService';
import type { CharacterSkill, QuestOccurrence, UnlockedAchievement } from '@/domain/types';
import type { MilestoneGrant } from '@/domain/services/achievementService';
import { createId } from '@/lib/id';
import { nowIso } from '@/lib/time';
import { usePlayerStore } from '@/stores/playerStore';
import { useRewardNoticeStore } from '@/stores/rewardNoticeStore';
import { useSkillNoticeStore, useSkillStore } from '@/stores/skillStore';
import { useProgressStore } from '@/stores/progressStore';
import { useQuestStore } from '@/stores/questStore';

/**
 * Completes an active quest, or today's/this week's occurrence of a recurring quest.
 * Rewards, the completion row, and the character are written in one transaction.
 */
export async function completeQuest(questId: string): Promise<QuestRewardNotice> {
  const db = await getDatabase();
  const completedAt = nowIso();
  const now = new Date();
  const published: {
    outcome: {
      result: ReturnType<typeof resolveQuestCompletion>;
      player: ReturnType<typeof resolveQuestCompletion>['player'];
      character: ReturnType<typeof resolveQuestCompletion>['character'];
      unlocks: UnlockedAchievement[];
      grants: MilestoneGrant[];
      skills: CharacterSkill[];
      newSkillIds: string[];
      achievementLevels: number;
    } | null;
  } = { outcome: null };

  await db.withTransactionAsync(async () => {
    const player = await getPlayer();
    const character = await getCharacterByPlayerId(player.id);
    const quest = await getQuestById(questId);
    if (!quest) {
      throw new DomainError('not_found');
    }
    const quests = await listQuests();
    const occurrences = await listOccurrences();
    let occurrence: QuestOccurrence | null = null;

    if (quest.recurrence !== 'none') {
      const key = periodKey(quest.recurrence, now);
      occurrence =
        occurrences.find((item) => item.questId === quest.id && item.periodKey === key) ?? null;
      if (!occurrence) {
        occurrence = {
          id: createId(),
          questId: quest.id,
          periodKey: key,
          status: 'active',
          experienceReward: quest.experienceReward,
          goldReward: quest.goldReward,
          createdAt: completedAt,
          completedAt: null,
        };
        await insertOccurrence(occurrence);
      }
    }

    const ownedSkills = await listCharacterSkills(character.id);
    const questsCompletedBefore = await countCompletedQuests();
    const completions = await listQuestCompletions();
    const result = resolveQuestCompletion({
      quest,
      player,
      character,
      completionId: createId(),
      completedAt,
      unlockedAchievementIds: [],
      questsCompletedBefore,
      quests,
      occurrence,
      skillLevels: Object.fromEntries(ownedSkills.map((row) => [row.skillId, row.level])),
      occurrences,
    });

    await savePlayer(result.player);
    await saveCharacter(result.character);
    await saveQuest(result.quest);
    if (result.occurrence) {
      await saveOccurrence(result.occurrence);
    }
    await insertQuestCompletion(result.completion);
    const withCompletion = quests.map((item) => (item.id === result.quest.id ? result.quest : item));
    const plan = planSystemQuestChanges(withCompletion, now, completedAt, createId);
    for (const created of plan.created) {
      await insertQuest(created);
    }
    for (const updated of plan.updated) {
      await saveQuest(updated);
    }
    const settlement = await settleAchievements({
      player: result.player,
      character: result.character,
      completions: [...completions, result.completion],
      skills: ownedSkills,
      ownedItemIds: [],
      equippedSlots: 0,
      scope: 'quest',
      now,
      unlockedAt: completedAt,
    });
    published.outcome = {
      result,
      player: settlement.player,
      character: settlement.character,
      unlocks: settlement.unlocks,
      grants: settlement.grants,
      skills: settlement.skills,
      newSkillIds: settlement.newSkillIds,
      achievementLevels: settlement.levelsGained,
    };
  });

  const outcome = published.outcome;
  if (!outcome) {
    throw new DomainError('not_found');
  }

  usePlayerStore.getState().setProfile(outcome.player, outcome.character);
  useSkillStore.getState().setSkills(outcome.skills);
  if (outcome.newSkillIds.length > 0) {
    useSkillNoticeStore.getState().show(outcome.newSkillIds);
  }
  useProgressStore.getState().addUnlocked(outcome.unlocks);
  const [nextQuests, nextOccurrences, nextCompletions] = await Promise.all([
    listQuests(),
    listOccurrences(),
    listQuestCompletions(),
  ]);
  useQuestStore.getState().setLog(nextQuests, nextOccurrences, nextCompletions);
  const notice = questRewardNotice(
    { ...outcome.result, character: outcome.character },
    outcome.grants,
    outcome.achievementLevels,
    outcome.character.level,
  );
  useRewardNoticeStore.getState().show(notice);
  // Best-effort refresh of party board, streak, badges, and seasonal collection after server trigger.
  void loadMyParties().catch(() => undefined);
  return notice;
}
