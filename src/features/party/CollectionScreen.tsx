import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  AppText,
  Badge,
  Button,
  EmptyState,
  InlineFeedback,
  Metric,
  Panel,
  ProgressBar,
  Screen,
  ScreenHeader,
  SectionHeader,
} from '@/components/ui';
import { PartyError } from '@/domain/services/partyService';
import {
  loadMyParties,
  loadMyPartyBadges,
  loadSeasonalCollection,
  recoverMyStreak,
} from '@/game/commands/party';
import { formatNumber } from '@/lib/format';
import { usePartyStore } from '@/stores/partyStore';
import { colors, radius, spacing } from '@/theme';

export function CollectionScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const activePartyId = usePartyStore((state) => state.activePartyId);
  const overview = usePartyStore((state) => state.overview);
  const collection = usePartyStore((state) => state.collection);
  const streakStatus = usePartyStore((state) => state.streakStatus);
  const myBadges = usePartyStore((state) => state.myBadges);

  const [recovering, setRecovering] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; text: string } | null>(
    null,
  );

  useFocusEffect(
    useCallback(() => {
      void Promise.all([
        loadMyParties().catch(() => undefined),
        loadSeasonalCollection().catch(() => undefined),
        loadMyPartyBadges().catch(() => undefined),
      ]);
    }, []),
  );

  const unlockedCount = collection.filter((item) => item.earnedAt !== null).length;
  const totalCount = collection.length;

  const handleRecover = async () => {
    if (!activePartyId) {
      return;
    }
    setRecovering(true);
    setFeedback(null);
    try {
      const preserved = await recoverMyStreak(activePartyId);
      setFeedback({
        tone: 'success',
        text: t('party.streak.recoveredSuccess', { days: formatNumber(preserved) }),
      });
    } catch (err: unknown) {
      if (err instanceof PartyError) {
        setFeedback({ tone: 'danger', text: t(`party.errors.${err.code}`) });
      } else {
        setFeedback({ tone: 'danger', text: t('party.errors.unknown') });
      }
    } finally {
      setRecovering(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        eyebrow={t('party.collection.eyebrow')}
        title={t('party.collection.title')}
        subtitle={t('party.collection.subtitle')}
      />

      <InlineFeedback message={feedback?.text ?? null} tone={feedback?.tone ?? 'success'} />

      {streakStatus && overview ? (
        <Panel style={styles.streakPanel}>
          <View style={styles.streakHeader}>
            <View style={styles.titleBlock}>
              <AppText variant="label">{t('party.streak.sectionLabel')}</AppText>
              <AppText variant="heading">{overview.name}</AppText>
            </View>
            <Badge
              label={t('party.streak.seasonTag', { season: streakStatus.seasonKey })}
              color={colors.goldBright}
            />
          </View>

          <View style={styles.metrics}>
            <Metric
              label={t('party.streak.current')}
              value={t('party.streakValue', { count: formatNumber(streakStatus.currentStreak) })}
            />
            <Metric
              label={t('party.streak.best')}
              value={t('party.streakValue', { count: formatNumber(streakStatus.bestStreak) })}
            />
            <Metric
              label={t('party.streak.recoveries')}
              value={`${formatNumber(streakStatus.recoveriesLeft)}/${formatNumber(streakStatus.maxRecoveries)}`}
            />
          </View>

          <AppText variant="caption" color={colors.parchmentDim}>
            {t('party.streak.recoveryRule', {
              days: formatNumber(streakStatus.nextRecoveryInDays),
            })}
          </AppText>

          <AppText variant="caption" color={colors.muted}>
            {t('party.streak.vouchHint')}
          </AppText>

          {streakStatus.canRecover ? (
            <View style={styles.actionStart}>
              <Button
                label={
                  recovering ? t('party.streak.recovering') : t('party.streak.recoverAction')
                }
                disabled={recovering}
                onPress={() => {
                  void handleRecover();
                }}
              />
            </View>
          ) : null}
        </Panel>
      ) : null}

      <Panel>
        <View style={styles.collectionHeader}>
          <View style={styles.titleBlock}>
            <AppText variant="heading">{t('party.collection.seasonTitle')}</AppText>
            <AppText variant="caption" color={colors.parchmentDim}>
              {t('party.collection.cosmeticNote')}
            </AppText>
          </View>
          <Badge
            label={`${formatNumber(unlockedCount)} / ${formatNumber(totalCount)}`}
            color={colors.goldBright}
          />
        </View>

        {totalCount > 0 ? <ProgressBar value={unlockedCount} max={totalCount} /> : null}

        {totalCount === 0 ? (
          <EmptyState
            icon="gift-outline"
            title={t('party.collection.emptyTitle')}
            message={t('party.collection.emptyMessage')}
          />
        ) : (
          <View style={styles.grid}>
            {collection.map((item) => {
              const unlocked = item.earnedAt !== null;
              return (
                <View
                  key={item.itemId}
                  style={[
                    styles.itemCard,
                    unlocked
                      ? { borderColor: item.accentColor, backgroundColor: colors.surface }
                      : styles.itemLocked,
                  ]}
                >
                  <View style={styles.itemTop}>
                    <View
                      style={[
                        styles.iconCircle,
                        {
                          borderColor: unlocked ? item.accentColor : colors.line,
                        },
                      ]}
                    >
                      <Ionicons
                        name={item.icon as keyof typeof Ionicons.glyphMap}
                        size={22}
                        color={unlocked ? item.accentColor : colors.muted}
                      />
                    </View>
                    {!unlocked ? (
                      <Ionicons name="lock-closed-outline" size={14} color={colors.muted} />
                    ) : (
                      <Ionicons name="checkmark-circle" size={16} color={colors.sage} />
                    )}
                  </View>

                  <AppText
                    variant="heading"
                    color={unlocked ? colors.ivory : colors.muted}
                    numberOfLines={2}
                    style={styles.itemTitle}
                  >
                    {t(item.titleKey)}
                  </AppText>

                  <View style={styles.itemMeta}>
                    <Badge
                      label={t(`party.collection.sources.${item.dropSource}`)}
                      color={unlocked ? item.accentColor : colors.muted}
                    />
                    <AppText variant="caption" color={colors.muted}>
                      {t(`party.collection.kinds.${item.itemKind}`)}
                    </AppText>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </Panel>

      <View style={styles.badgesSection}>
        <SectionHeader
          title={t('party.collection.badgesTitle')}
          aside={formatNumber(myBadges.length)}
        />
        {myBadges.length === 0 ? (
          <Panel>
            <AppText variant="caption" color={colors.parchmentDim}>
              {t('party.collection.badgesEmpty')}
            </AppText>
          </Panel>
        ) : (
          <Panel>
            <View style={styles.badgeList}>
              {myBadges.map((badge) => (
                <View key={`${badge.partyId}-${badge.weekStart}`} style={styles.badgeItem}>
                  <Ionicons name="medal" size={18} color={colors.goldBright} />
                  <View style={styles.badgeText}>
                    <AppText variant="heading">
                      {t(`party.badges.${badge.badgeKey}`, { defaultValue: badge.badgeKey })}
                    </AppText>
                    <AppText variant="caption" color={colors.parchmentDim}>
                      {badge.partyName} · {badge.weekStart} ·{' '}
                      {t('party.occasions.targetBadge', {
                        count: formatNumber(badge.goalTarget),
                      })}
                    </AppText>
                  </View>
                </View>
              ))}
            </View>
          </Panel>
        )}
      </View>

      <View style={styles.actionStart}>
        <Button
          tone="secondary"
          label={t('onboarding.back')}
          onPress={() => {
            router.back();
          }}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  streakPanel: {
    borderColor: colors.goldDeep,
  },
  streakHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  collectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  itemCard: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 150,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
    gap: spacing.sm,
  },
  itemLocked: {
    opacity: 0.48,
    backgroundColor: colors.backgroundRaised,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  itemTitle: {
    fontSize: 15,
    lineHeight: 20,
  },
  itemMeta: {
    gap: spacing.xs,
    alignItems: 'flex-start',
  },
  badgesSection: {
    gap: spacing.sm,
  },
  badgeList: {
    gap: spacing.sm,
  },
  badgeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  badgeText: {
    flex: 1,
    gap: 2,
  },
  actionStart: {
    alignItems: 'flex-start',
  },
});
