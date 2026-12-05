import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  AppText,
  Badge,
  Button,
  InlineFeedback,
  Panel,
  Screen,
  ScreenHeader,
} from '@/components/ui';
import { TextField } from '@/components/ui/TextField';
import {
  isOccasionSuggestedForMonth,
  PartyError,
  sortOccasionsByMonth,
} from '@/domain/services/partyService';
import {
  QUEST_CATEGORIES,
  type OccasionChallenge,
  type QuestCategory,
} from '@/domain/types';
import { createParty, loadOccasionChallenges } from '@/game/commands/party';
import { formatNumber } from '@/lib/format';
import { usePartyStore } from '@/stores/partyStore';
import { usePlayerStore } from '@/stores/playerStore';
import { colors, radius, spacing } from '@/theme';

const CATEGORY_OPTIONS: readonly (QuestCategory | null)[] = [null, ...QUEST_CATEGORIES];

export function CreatePartyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const character = usePlayerStore((state) => state.character);
  const occasions = usePartyStore((state) => state.occasions);

  const [name, setName] = useState('');
  const [nickname, setNickname] = useState(character?.name ?? '');
  const [goalCategory, setGoalCategory] = useState<QuestCategory | null>('learning');
  const [selectedOccasionId, setSelectedOccasionId] = useState<string | null>(null);
  const [weeklyGoal, setWeeklyGoal] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentMonth = new Date().getMonth() + 1;

  useEffect(() => {
    if (occasions.length === 0) {
      void loadOccasionChallenges().catch(() => undefined);
    }
  }, [occasions.length]);

  const orderedOccasions = useMemo(
    () => sortOccasionsByMonth(occasions, currentMonth),
    [occasions, currentMonth],
  );

  const handleToggleOccasion = (occasion: OccasionChallenge) => {
    if (selectedOccasionId === occasion.id) {
      setSelectedOccasionId(null);
      setWeeklyGoal(null);
      return;
    }
    setSelectedOccasionId(occasion.id);
    setWeeklyGoal(occasion.targetQuests);
    setGoalCategory(occasion.defaultCategory);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await createParty({
        name,
        nickname,
        goalCategory,
        weeklyGoal,
        occasionId: selectedOccasionId,
      });
      router.replace('/party');
    } catch (err: unknown) {
      if (err instanceof PartyError) {
        setError(t(`party.errors.${err.code}`));
      } else {
        setError(t('party.errors.unknown'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        eyebrow={t('party.eyebrow')}
        title={t('party.createForm.title')}
        subtitle={t('party.createForm.subtitle')}
      />

      <Panel>
        <TextField
          label={t('party.createForm.nameLabel')}
          value={name}
          onChangeText={setName}
          placeholder={t('party.createForm.namePlaceholder')}
        />

        <TextField
          label={t('party.createForm.nicknameLabel')}
          value={nickname}
          onChangeText={setNickname}
          placeholder={t('party.createForm.nicknamePlaceholder')}
        />

        <View style={styles.categoryBlock}>
          <AppText variant="label">{t('party.createForm.categoryLabel')}</AppText>
          <View style={styles.categoryGrid}>
            {CATEGORY_OPTIONS.map((category) => {
              const selected = goalCategory === category;
              const label =
                category === null ? t('party.goalAll') : t(`quests.categories.${category}`);
              return (
                <Pressable
                  key={category ?? 'all'}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setGoalCategory(category);
                  }}
                  style={({ pressed }) => [
                    styles.categoryChip,
                    selected ? styles.categoryChipActive : null,
                    pressed ? styles.categoryChipPressed : null,
                  ]}
                >
                  <AppText
                    variant="caption"
                    color={selected ? colors.goldBright : colors.parchmentDim}
                  >
                    {label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {orderedOccasions.length > 0 ? (
          <View style={styles.occasionBlock}>
            <View style={styles.occasionHeader}>
              <AppText variant="label">{t('party.createForm.occasionLabel')}</AppText>
              <AppText variant="caption" color={colors.muted}>
                {t('party.createForm.occasionHint')}
              </AppText>
            </View>
            <View style={styles.occasionList}>
              {orderedOccasions.map((occasion) => {
                const selected = selectedOccasionId === occasion.id;
                const suggested = isOccasionSuggestedForMonth(occasion, currentMonth);
                return (
                  <Pressable
                    key={occasion.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      handleToggleOccasion(occasion);
                    }}
                    style={({ pressed }) => [
                      styles.occasionCard,
                      selected ? { borderColor: occasion.accentColor, backgroundColor: colors.surface } : null,
                      pressed ? styles.categoryChipPressed : null,
                    ]}
                  >
                    <View style={styles.occasionTop}>
                      <View style={styles.occasionTitleRow}>
                        <Ionicons
                          name={occasion.icon as keyof typeof Ionicons.glyphMap}
                          size={16}
                          color={selected ? occasion.accentColor : colors.parchmentDim}
                        />
                        <AppText
                          variant="heading"
                          color={selected ? colors.goldBright : colors.ivory}
                        >
                          {t(occasion.titleKey)}
                        </AppText>
                      </View>
                      <View style={styles.occasionBadges}>
                        {suggested ? (
                          <Badge label={t('party.occasions.thisMonth')} color={colors.sage} />
                        ) : null}
                        <Badge
                          label={t('party.occasions.targetBadge', {
                            count: formatNumber(occasion.targetQuests),
                          })}
                          color={occasion.accentColor}
                        />
                      </View>
                    </View>
                    <AppText variant="caption" color={colors.parchmentDim}>
                      {t(occasion.descriptionKey)}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <InlineFeedback message={error} tone="danger" />

        <View style={styles.actions}>
          <Button
            label={
              submitting ? t('party.createForm.submitting') : t('party.createForm.submit')
            }
            disabled={submitting}
            onPress={() => {
              void handleSubmit();
            }}
          />
          <Button
            tone="secondary"
            label={t('onboarding.back')}
            disabled={submitting}
            onPress={() => {
              router.back();
            }}
          />
        </View>
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  categoryBlock: {
    gap: spacing.sm,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  categoryChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceMuted,
  },
  categoryChipActive: {
    borderColor: colors.gold,
    backgroundColor: colors.surface,
  },
  categoryChipPressed: {
    opacity: 0.78,
  },
  occasionBlock: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  occasionHeader: {
    gap: 2,
  },
  occasionList: {
    gap: spacing.sm,
  },
  occasionCard: {
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
    gap: spacing.xs,
  },
  occasionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  occasionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  occasionBadges: {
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
