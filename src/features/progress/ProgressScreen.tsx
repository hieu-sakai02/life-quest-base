import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { DestinationHeader } from '@/components/layout/DestinationHeader';
import { ResponsiveColumns } from '@/components/layout/ResponsiveColumns';
import { Badge, Button, Metric, Panel, ProgressBar, Screen, SectionHeader } from '@/components/ui';
import { RewardHistory } from '@/features/quests/RewardHistory';
import { AppText } from '@/components/ui/AppText';
import { AchievementBoard } from '@/features/progress/AchievementBoard';
import { ActivityCalendar } from '@/features/progress/ActivityCalendar';
import {
  achievementProgress,
  milestoneTotals,
  occupiedSlotCount,
  pointsSpent,
  recentUnlocks,
} from '@/domain/services/achievementService';
import { experienceToAdvance } from '@/domain/services/levelService';
import { loadMyPartyBadges, loadSeasonalCollection } from '@/game/commands/party';
import { formatNumber } from '@/lib/format';
import { useInventoryStore } from '@/stores/inventoryStore';
import { usePartyStore } from '@/stores/partyStore';
import { usePlayerStore } from '@/stores/playerStore';
import { useProgressStore } from '@/stores/progressStore';
import { useQuestStore } from '@/stores/questStore';
import { useSkillStore } from '@/stores/skillStore';
import { colors, spacing } from '@/theme';

export function ProgressScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const player = usePlayerStore((state) => state.player);
  const character = usePlayerStore((state) => state.character);
  const quests = useQuestStore((state) => state.quests);
  const occurrences = useQuestStore((state) => state.occurrences);
  const completions = useQuestStore((state) => state.completions);
  const unlocked = useProgressStore((state) => state.unlocked);
  const skills = useSkillStore((state) => state.skills);
  const inventory = useInventoryStore((state) => state.inventory);
  const myBadges = usePartyStore((state) => state.myBadges);
  const collection = usePartyStore((state) => state.collection);

  useFocusEffect(
    useCallback(() => {
      void Promise.all([
        loadMyPartyBadges().catch(() => undefined),
        loadSeasonalCollection().catch(() => undefined),
      ]);
    }, []),
  );

  if (!player || !character) {
    return (
      <Screen>
        <DestinationHeader
          eyebrow={t('progress.eyebrow')}
          title={t('progress.title')}
          subtitle={t('character.saveNotReady')}
        />
      </Screen>
    );
  }

  const required = experienceToAdvance(character.level);
  const completed =
    quests.filter((quest) => quest.status === 'completed').length +
    occurrences.filter((occurrence) => occurrence.status === 'completed').length;
  const totals = milestoneTotals(unlocked);
  const unlockedSeasonCount = collection.filter((item) => item.earnedAt !== null).length;

  const progress = achievementProgress(
    {
      facts: completions.map((completion) => ({
        questId: completion.questId,
        questType: completion.recordedQuestType,
        category: completion.recordedCategory,
        periodKey: completion.recordedPeriodKey,
      })),
      level: character.level,
      lifetimeGoldEarned: player.lifetimeGoldEarned,
      pointsSpent: pointsSpent(character.stats),
      skillsUnlocked: skills.length,
      ownedItemIds: inventory?.entries.map((entry) => entry.itemId) ?? [],
      equippedSlots: inventory
        ? occupiedSlotCount([
            inventory.equipment.weaponItemId,
            inventory.equipment.armorItemId,
            inventory.equipment.accessoryItemId,
          ])
        : 0,
      today: new Date(),
    },
    unlocked,
  );

  const summary = (
    <Panel>
      <View style={styles.levelRow}>
        <AppText variant="label">{t('progress.level')}</AppText>
        <AppText variant="stat">{character.level}</AppText>
      </View>
      <ProgressBar value={character.experience} max={required} />
      <AppText variant="caption">
        {t('progress.expToNext', {
          current: formatNumber(character.experience),
          required: formatNumber(required),
        })}
      </AppText>
      <View style={styles.metrics}>
        <Metric label={t('progress.quests')} value={formatNumber(completed)} />
        <Metric label={t('progress.goldEarned')} value={formatNumber(player.lifetimeGoldEarned)} />
        <Metric
          label={t('progress.achievements')}
          value={t('progress.count', {
            open: formatNumber(totals.unlockedCount),
            total: formatNumber(totals.totalCount),
          })}
        />
        <Metric label={t('achievements.percentLabel')} value={t('achievements.percent', { percent: formatNumber(totals.percent) })} />
      </View>
    </Panel>
  );

  const partyBadgesPanel = (
    <Panel>
      <View style={styles.levelRow}>
        <AppText variant="heading">{t('party.collection.progressPanelTitle')}</AppText>
        {collection.length > 0 ? (
          <Badge
            label={`${formatNumber(unlockedSeasonCount)}/${formatNumber(collection.length)}`}
            color={colors.goldBright}
          />
        ) : null}
      </View>
      {myBadges.length === 0 ? (
        <AppText variant="caption" color={colors.parchmentDim}>
          {t('party.collection.badgesEmpty')}
        </AppText>
      ) : (
        <View style={styles.badgeList}>
          {myBadges.slice(0, 4).map((badge) => (
            <View key={`${badge.partyId}-${badge.weekStart}`} style={styles.badgeRow}>
              <Ionicons name="medal" size={16} color={colors.goldBright} />
              <AppText variant="caption" color={colors.ivory} style={styles.badgeLabel}>
                {t(`party.badges.${badge.badgeKey}`, { defaultValue: badge.badgeKey })} ·{' '}
                {badge.partyName} ({badge.weekStart})
              </AppText>
            </View>
          ))}
        </View>
      )}
      <View style={styles.actionStart}>
        <Button
          tone="secondary"
          label={t('party.collectionButton')}
          onPress={() => {
            router.push('/party/collection');
          }}
        />
      </View>
    </Panel>
  );

  return (
    <Screen>
      <DestinationHeader
        eyebrow={t('progress.eyebrow')}
        title={t('progress.title')}
        subtitle={t('progress.subtitle')}
      />
      <ResponsiveColumns
        aside={
          <View style={styles.section}>
            {partyBadgesPanel}
            <SectionHeader title={t('quests.rewardHistory')} />
            {completions.length === 0 ? (
              <AppText variant="caption">{t('quests.empty.completed')}</AppText>
            ) : (
              <RewardHistory completions={completions} occurrences={occurrences} quests={quests} showQuestTitle />
            )}
          </View>
        }
        main={
          <>
            {summary}
            <ActivityCalendar />
            <AchievementBoard progress={progress} unlocked={unlocked} recent={recentUnlocks(unlocked)} />
          </>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  levelRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  section: {
    gap: spacing.md,
  },
  badgeList: {
    gap: spacing.xs,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  badgeLabel: {
    flex: 1,
  },
  actionStart: {
    alignItems: 'flex-start',
  },
});
