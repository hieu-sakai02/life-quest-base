import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Badge, Button, Panel } from '@/components/ui';
import { formatNumber } from '@/lib/format';
import { usePartyStore } from '@/stores/partyStore';
import { colors, spacing } from '@/theme';

export function PartyCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const overview = usePartyStore((state) => state.overview);
  const streakStatus = usePartyStore((state) => state.streakStatus);
  const collection = usePartyStore((state) => state.collection);

  const unlockedCount = collection.filter((item) => item.earnedAt !== null).length;

  if (overview) {
    const goalLabel = overview.goalCategory
      ? t('party.goalLabel', {
          category: t(`quests.categories.${overview.goalCategory}`),
        })
      : t('party.goalAll');

    return (
      <Panel style={styles.panel}>
        <View style={styles.header}>
          <View style={styles.titleBlock}>
            <AppText variant="label">{t('party.homeCard.title')}</AppText>
            <AppText variant="heading" numberOfLines={1}>
              {overview.name}
            </AppText>
          </View>
          <View style={styles.badges}>
            <Badge label={goalLabel} color={colors.goldBright} />
            {streakStatus && streakStatus.currentStreak > 0 ? (
              <Badge
                label={t('party.streak.badge', {
                  days: formatNumber(streakStatus.currentStreak),
                })}
                color={colors.gold}
              />
            ) : null}
          </View>
        </View>

        <AppText variant="caption" color={colors.parchmentDim}>
          {t('party.homeCard.summary', {
            members: formatNumber(overview.memberCount),
            max: formatNumber(overview.maxMembers),
            done: formatNumber(overview.teamWeekDone),
          })}
        </AppText>

        <View style={styles.actions}>
          <Button
            label={t('party.homeCard.open')}
            onPress={() => {
              router.push('/party');
            }}
          />
          <Button
            tone="secondary"
            label={
              collection.length > 0
                ? t('party.collectionButtonCount', {
                    unlocked: formatNumber(unlockedCount),
                    total: formatNumber(collection.length),
                  })
                : t('party.collectionButton')
            }
            onPress={() => {
              router.push('/party/collection');
            }}
          />
        </View>
      </Panel>
    );
  }

  return (
    <Panel style={styles.panel}>
      <View style={styles.titleBlock}>
        <AppText variant="label">{t('party.homeCard.title')}</AppText>
        <AppText variant="caption" color={colors.parchmentDim}>
          {t('party.homeCard.emptyBody')}
        </AppText>
      </View>

      <View style={styles.actions}>
        <Button
          label={t('party.create')}
          onPress={() => {
            router.push('/party/create');
          }}
        />
        <Button
          tone="secondary"
          label={t('party.join')}
          onPress={() => {
            router.push('/party/join');
          }}
        />
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderColor: colors.lineStrong,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  titleBlock: {
    flex: 1,
    gap: spacing.xs,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
