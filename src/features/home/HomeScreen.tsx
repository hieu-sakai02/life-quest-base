import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { CharacterMark } from '@/components/character/CharacterMark';
import { ResponsiveColumns } from '@/components/layout/ResponsiveColumns';
import { DestinationHeader } from '@/components/layout/DestinationHeader';
import {
  CoinMark,
  EmptyState,
  Metric,
  Panel,
  ProgressBar,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { AppText } from '@/components/ui/AppText';
import { experienceToAdvance } from '@/domain/services/levelService';
import { ActivityOverview } from '@/features/home/ActivityOverview';
import { PartyCard } from '@/features/home/PartyCard';
import { loadMyParties, recordPartyEvent } from '@/game/commands/party';
import { QuestCard } from '@/features/quests/QuestCard';
import { assignSystemQuests } from '@/game/commands/assignSystemQuests';
import { questEntries } from '@/domain/services/questService';
import { formatNumber } from '@/lib/format';
import { usePlayerStore } from '@/stores/playerStore';
import { useProgressStore } from '@/stores/progressStore';
import { useQuestStore } from '@/stores/questStore';
import { colors, spacing } from '@/theme';

export function HomeScreen() {
  const { t } = useTranslation();
  const player = usePlayerStore((state) => state.player);
  const character = usePlayerStore((state) => state.character);
  const quests = useQuestStore((state) => state.quests);
  const occurrences = useQuestStore((state) => state.occurrences);
  const unlocked = useProgressStore((state) => state.unlocked);

  useFocusEffect(
    useCallback(() => {
      assignSystemQuests().catch(() => undefined);
      loadMyParties().catch(() => undefined);
      void recordPartyEvent('app_open');
    }, []),
  );

  if (!player || !character) {
    return (
      <Screen>
        <DestinationHeader
          eyebrow={t('home.eyebrow')}
          title={t('home.title')}
          subtitle={t('character.saveNotReady')}
        />
      </Screen>
    );
  }

  const activeQuests = questEntries(quests, occurrences, 'all', '', new Date())
    .filter((entry) =>
      entry.quest.recurrence === 'none'
        ? entry.quest.status === 'active'
        : entry.occurrence?.status !== 'completed',
    )
    .slice(0, 3);
  const completedQuests =
    quests.filter((quest) => quest.status === 'completed').length +
    occurrences.filter((occurrence) => occurrence.status === 'completed').length;
  const required = experienceToAdvance(character.level);
  const className = character.classId
    ? t(`classes.${character.classId}.name`)
    : t('character.unchosen');

  const identity = (
    <Panel style={styles.identityPanel}>
      <View style={styles.identity}>
        <CharacterMark avatarId={character.avatarId} name={character.name} />
        <View style={styles.identityText}>
          <AppText variant="heading" numberOfLines={2}>
            {character.name}
          </AppText>
          <AppText variant="caption">{className}</AppText>
        </View>
        <View style={styles.level}>
          <AppText variant="label">{t('character.levelShort')}</AppText>
          <AppText variant="stat">{character.level}</AppText>
        </View>
      </View>
      <ProgressBar value={character.experience} max={required} />
      <View style={styles.footer}>
        <AppText variant="caption">
          {t('character.expProgress', {
            current: formatNumber(character.experience),
            required: formatNumber(required),
          })}
        </AppText>
        <View style={styles.gold} accessibilityLabel={t('rewards.goldLabel', { amount: player.gold })}>
          <CoinMark />
          <AppText variant="caption" color={colors.goldBright}>
            {formatNumber(player.gold)}
          </AppText>
        </View>
      </View>
    </Panel>
  );

  const metrics = (
    <Panel>
      <View style={styles.metrics}>
        <Metric label={t('home.quests')} value={formatNumber(completedQuests)} />
        <Metric label={t('home.achievements')} value={formatNumber(unlocked.length)} />
        <Metric label={t('home.unspent')} value={formatNumber(character.unspentStatPoints)} />
      </View>
    </Panel>
  );

  const questLog = (
    <View style={styles.section}>
      <SectionHeader title={t('home.activeQuests')} aside={formatNumber(activeQuests.length)} />
        {activeQuests.length === 0 ? (
          <Panel>
            <EmptyState
              icon="book-outline"
              title={t('home.quietTitle')}
              message={t('home.quietMessage')}
            />
          </Panel>
        ) : (
          activeQuests.map((entry) => (
            <QuestCard entry={entry} key={entry.occurrence?.id ?? entry.quest.id} />
          ))
        )}
    </View>
  );

  return (
    <Screen>
      <DestinationHeader
        eyebrow={t('home.eyebrow')}
        title={t('home.title')}
        subtitle={t('home.subtitle')}
      />
      <ResponsiveColumns
        main={
          <>
            {identity}
            <PartyCard />
            <ActivityOverview />
            {questLog}
          </>
        }
        aside={metrics}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  identityPanel: {
    borderColor: colors.lineStrong,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  identityText: {
    flex: 1,
    flexShrink: 1,
    gap: spacing.xs,
  },
  level: {
    alignItems: 'flex-end',
    gap: 2,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  gold: {
    flexDirection: 'row',
    alignItems: 'center',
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
});
