import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Badge, Button, InlineFeedback, Panel, ProgressBar } from '@/components/ui';
import { TextField } from '@/components/ui/TextField';
import { PARTY_WEEKLY_CONTRIBUTION_DIVISOR } from '@/domain/rules';
import {
  isOccasionSuggestedForMonth,
  PartyError,
  sortOccasionsByMonth,
} from '@/domain/services/partyService';
import type { OccasionChallenge, PartyOverview } from '@/domain/types';
import { formatNumber } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

interface ChallengeBarProps {
  overview: PartyOverview;
  occasions: readonly OccasionChallenge[];
  onSaveGoal: (goal: number, occasionId: string | null) => Promise<void>;
}

export function ChallengeBar({ overview, occasions, onSaveGoal }: ChallengeBarProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [goalText, setGoalText] = useState(
    overview.weeklyGoal !== null ? String(overview.weeklyGoal) : '',
  );
  const [selectedOccasionId, setSelectedOccasionId] = useState<string | null>(
    overview.occasionId,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentMonth = new Date().getMonth() + 1;
  const orderedOccasions = useMemo(
    () => sortOccasionsByMonth(occasions, currentMonth),
    [occasions, currentMonth],
  );
  const activeOccasion = useMemo(
    () => occasions.find((item) => item.id === overview.occasionId) ?? null,
    [occasions, overview.occasionId],
  );

  const weeklyGoal = overview.weeklyGoal;
  const reached = weeklyGoal !== null && overview.teamWeekDone >= weeklyGoal;
  const memberCap =
    weeklyGoal !== null ? Math.ceil(weeklyGoal / PARTY_WEEKLY_CONTRIBUTION_DIVISOR) : null;

  const handleApplyOccasion = (occasion: OccasionChallenge) => {
    if (selectedOccasionId === occasion.id) {
      setSelectedOccasionId(null);
      return;
    }
    setSelectedOccasionId(occasion.id);
    setGoalText(String(occasion.targetQuests));
    setError(null);
  };

  const handleSave = async () => {
    const parsed = Number(goalText.trim());
    if (!Number.isInteger(parsed) || parsed < 1) {
      setError(t('party.errors.goal_invalid'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSaveGoal(parsed, selectedOccasionId);
      setEditing(false);
    } catch (err: unknown) {
      if (err instanceof PartyError) {
        setError(t(`party.errors.${err.code}`));
      } else {
        setError(t('party.errors.unknown'));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel>
      <View style={styles.header}>
        <AppText variant="heading">{t('party.challenge.title')}</AppText>
        <View style={styles.badgeRow}>
          {activeOccasion ? (
            <Badge label={t(activeOccasion.titleKey)} color={activeOccasion.accentColor} />
          ) : null}
          {overview.unityToday ? (
            <Badge label={t('party.challenge.unityToday')} color={colors.sage} />
          ) : null}
          {reached ? <Badge label={t('party.challenge.reached')} color={colors.goldBright} /> : null}
        </View>
      </View>

      {activeOccasion ? (
        <AppText variant="caption" color={colors.parchmentDim}>
          {t(activeOccasion.descriptionKey)}
        </AppText>
      ) : null}

      {overview.weeklyBadgeKey ? (
        <View style={styles.badgeBanner}>
          <Ionicons name="medal" size={16} color={colors.goldBright} />
          <AppText variant="caption" color={colors.goldBright} style={styles.badgeBannerText}>
            {t('party.challenge.badgeEarned', {
              badge: t(`party.badges.${overview.weeklyBadgeKey}`, {
                defaultValue: overview.weeklyBadgeKey,
              }),
            })}
          </AppText>
        </View>
      ) : null}

      {weeklyGoal !== null ? (
        <View style={styles.progressBlock}>
          <ProgressBar
            value={overview.teamWeekDone}
            max={weeklyGoal}
            fill={reached ? colors.sage : colors.gold}
          />
          <View style={styles.progressFooter}>
            <AppText variant="caption" color={colors.ivory}>
              {t('party.challenge.progress', {
                current: formatNumber(overview.teamWeekDone),
                goal: formatNumber(weeklyGoal),
              })}
            </AppText>
            {memberCap !== null ? (
              <AppText variant="caption" color={colors.muted}>
                {t('party.challenge.capHint', { cap: formatNumber(memberCap) })}
              </AppText>
            ) : null}
          </View>
        </View>
      ) : (
        <AppText variant="caption" color={colors.parchmentDim}>
          {t('party.challenge.unset')}
        </AppText>
      )}

      {overview.isOwner && !editing ? (
        <View style={styles.actions}>
          <Button
            tone="secondary"
            label={t('party.challenge.setGoal')}
            onPress={() => {
              setGoalText(weeklyGoal !== null ? String(weeklyGoal) : '');
              setSelectedOccasionId(overview.occasionId);
              setError(null);
              setEditing(true);
            }}
          />
        </View>
      ) : null}

      {overview.isOwner && editing ? (
        <View style={styles.editor}>
          {orderedOccasions.length > 0 ? (
            <View style={styles.presetBlock}>
              <AppText variant="label">{t('party.occasions.presetsLabel')}</AppText>
              <View style={styles.presetGrid}>
                {orderedOccasions.map((occasion) => {
                  const selected = selectedOccasionId === occasion.id;
                  const suggested = isOccasionSuggestedForMonth(occasion, currentMonth);
                  return (
                    <Pressable
                      key={occasion.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        handleApplyOccasion(occasion);
                      }}
                      style={({ pressed }) => [
                        styles.presetChip,
                        selected ? { borderColor: occasion.accentColor, backgroundColor: colors.surface } : null,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <AppText
                        variant="caption"
                        color={selected ? colors.goldBright : colors.parchmentDim}
                      >
                        {t(occasion.titleKey)} · {formatNumber(occasion.targetQuests)}
                        {suggested ? ` (${t('party.occasions.thisMonthShort')})` : ''}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <TextField
            label={t('party.challenge.setGoal')}
            value={goalText}
            onChangeText={(value) => {
              setGoalText(value);
            }}
            placeholder={t('party.challenge.goalPlaceholder')}
            keyboardType="number-pad"
            error={error}
          />
          <InlineFeedback message={error} tone="danger" />
          <View style={styles.editorButtons}>
            <Button
              label={saving ? t('party.challenge.savingGoal') : t('party.challenge.saveGoal')}
              disabled={saving}
              onPress={() => {
                void handleSave();
              }}
            />
            <Button
              tone="secondary"
              label={t('party.inviteSheet.close')}
              disabled={saving}
              onPress={() => {
                setEditing(false);
                setError(null);
              }}
            />
          </View>
        </View>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  badgeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.goldDeep,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceMuted,
  },
  badgeBannerText: {
    flex: 1,
  },
  progressBlock: {
    gap: spacing.sm,
  },
  progressFooter: {
    gap: spacing.xs,
  },
  actions: {
    alignItems: 'flex-start',
  },
  editor: {
    gap: spacing.sm,
  },
  presetBlock: {
    gap: spacing.xs,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  presetChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceMuted,
  },
  pressed: {
    opacity: 0.78,
  },
  editorButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
