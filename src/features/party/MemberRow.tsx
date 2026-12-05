import { Ionicons } from '@expo/vector-icons';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Badge, Metric, Panel } from '@/components/ui';
import { PARTY_STREAK_VOUCH_MIN_TODAY_QUESTS } from '@/domain/rules';
import { CHEER_EMOJIS, type CheerEmoji, type PartyBoardRow } from '@/domain/types';
import { formatNumber } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

interface MemberRowProps {
  row: PartyBoardRow;
  myTodayDone: number;
  momentUrl: string | null;
  busy: boolean;
  onCheer: (toUserId: string, emoji: CheerEmoji) => Promise<void>;
  onNudge: (toUserId: string) => Promise<void>;
  onRecoverStreak: () => Promise<void>;
  onVouchStreak: (targetUserId: string) => Promise<void>;
  onCaptureMoment: (mode: 'camera' | 'library') => Promise<void>;
  onOpenMoment: (row: PartyBoardRow) => void;
}

const CHEER_ICONS: Record<CheerEmoji, keyof typeof Ionicons.glyphMap> = {
  clap: 'thumbs-up-outline',
  fire: 'flame-outline',
  star: 'star-outline',
};

export function MemberRow({
  row,
  myTodayDone,
  momentUrl,
  busy,
  onCheer,
  onNudge,
  onRecoverStreak,
  onVouchStreak,
  onCaptureMoment,
  onOpenMoment,
}: MemberRowProps) {
  const { t } = useTranslation();

  const characterMeta = (() => {
    if (row.level === null) {
      return t('party.hidden');
    }
    if (row.classId) {
      return t('party.levelClass', {
        level: row.level,
        className: t(`classes.${row.classId}.name`),
      });
    }
    return t('party.levelOnly', { level: row.level });
  })();

  const todayText = row.todayDone === null ? t('party.hidden') : formatNumber(row.todayDone);
  const daysText =
    row.weekActiveDays === null ? t('party.hidden') : formatNumber(row.weekActiveDays);
  const weekText = row.weekDone === null ? t('party.hidden') : formatNumber(row.weekDone);
  const streakText =
    row.streakDays === null
      ? t('party.hidden')
      : t('party.streakValue', { count: formatNumber(row.streakDays) });
  const rankText = row.weekRank === null ? t('party.noRank') : `#${row.weekRank}`;

  const checkedInToday = row.todayDone !== null && row.todayDone > 0;
  const canShowCheers = !row.isMe && (checkedInToday || momentUrl !== null);
  const canShowNudge = !row.isMe && row.todayDone === 0 && row.allowNudges;
  const canVouchNow = row.canBeVouched && myTodayDone >= PARTY_STREAK_VOUCH_MIN_TODAY_QUESTS;

  return (
    <Panel style={row.isMe ? styles.mePanel : undefined}>
      <View style={styles.header}>
        <View style={styles.identity}>
          <View style={styles.nameRow}>
            <View
              style={[
                styles.presenceDot,
                checkedInToday ? styles.presenceActive : styles.presenceIdle,
              ]}
            />
            <AppText variant="heading" numberOfLines={1} style={styles.nickname}>
              {row.nickname}
            </AppText>
            {row.isMe ? <Badge label={t('party.youBadge')} color={colors.goldBright} /> : null}
            {row.todayCheerCount > 0 ? (
              <Badge
                label={t('party.interactions.cheerCount', {
                  count: formatNumber(row.todayCheerCount),
                })}
                color={colors.gold}
              />
            ) : null}
          </View>
          <AppText variant="caption" color={colors.parchmentDim}>
            {characterMeta}
          </AppText>
        </View>

        {momentUrl ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('party.moments.openPhoto', { name: row.nickname })}
            onPress={() => {
              onOpenMoment(row);
            }}
            style={({ pressed }) => [styles.thumbWrap, pressed ? styles.pressed : null]}
          >
            <Image source={{ uri: momentUrl }} style={styles.thumb} resizeMode="cover" />
          </Pressable>
        ) : null}

        <View style={styles.rankBox}>
          <AppText variant="label" color={colors.muted}>
            {t('party.rankLabel')}
          </AppText>
          <AppText variant="stat" color={row.weekRank === 1 ? colors.goldBright : colors.ivory}>
            {rankText}
          </AppText>
        </View>
      </View>

      <View style={styles.metrics}>
        <Metric label={t('party.todayLabel')} value={todayText} />
        <Metric label={t('party.weekDaysLabel')} value={daysText} />
        <Metric label={t('party.weekQuestsLabel')} value={weekText} />
        <Metric label={t('party.streakLabel')} value={streakText} />
      </View>

      <View style={styles.interactionBar}>
        {canShowCheers ? (
          <View style={styles.cheerGroup}>
            {CHEER_EMOJIS.map((emoji) => (
              <Pressable
                key={emoji}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={t(`party.interactions.cheers.${emoji}`)}
                onPress={() => {
                  void onCheer(row.userId, emoji);
                }}
                style={({ pressed }) => [
                  styles.actionChip,
                  pressed ? styles.pressed : null,
                  busy ? styles.disabled : null,
                ]}
              >
                <Ionicons name={CHEER_ICONS[emoji]} size={14} color={colors.goldBright} />
                <AppText variant="caption" color={colors.parchment}>
                  {t(`party.interactions.cheers.${emoji}`)}
                </AppText>
              </Pressable>
            ))}
          </View>
        ) : null}

        {canShowNudge ? (
          <Pressable
            disabled={busy || row.nudgedByMeToday}
            accessibilityRole="button"
            onPress={() => {
              void onNudge(row.userId);
            }}
            style={({ pressed }) => [
              styles.actionChip,
              row.nudgedByMeToday ? styles.chipMuted : styles.chipHighlight,
              pressed ? styles.pressed : null,
              busy ? styles.disabled : null,
            ]}
          >
            <Ionicons
              name={row.nudgedByMeToday ? 'checkmark' : 'notifications-outline'}
              size={14}
              color={row.nudgedByMeToday ? colors.muted : colors.goldBright}
            />
            <AppText
              variant="caption"
              color={row.nudgedByMeToday ? colors.muted : colors.goldBright}
            >
              {row.nudgedByMeToday
                ? t('party.interactions.nudged')
                : t('party.interactions.nudge')}
            </AppText>
          </Pressable>
        ) : null}

        {row.isMe && row.canRecoverStreak ? (
          <Pressable
            disabled={busy}
            accessibilityRole="button"
            onPress={() => {
              void onRecoverStreak();
            }}
            style={({ pressed }) => [
              styles.actionChip,
              styles.chipHighlight,
              pressed ? styles.pressed : null,
              busy ? styles.disabled : null,
            ]}
          >
            <Ionicons name="shield-checkmark" size={14} color={colors.goldBright} />
            <AppText variant="caption" color={colors.goldBright}>
              {t('party.streak.recoverAction')}
            </AppText>
          </Pressable>
        ) : null}

        {!row.isMe && row.canBeVouched ? (
          <Pressable
            disabled={busy || !canVouchNow}
            accessibilityRole="button"
            onPress={() => {
              void onVouchStreak(row.userId);
            }}
            style={({ pressed }) => [
              styles.actionChip,
              canVouchNow ? styles.chipHighlight : styles.chipMuted,
              pressed ? styles.pressed : null,
              busy ? styles.disabled : null,
            ]}
          >
            <Ionicons
              name="heart-outline"
              size={14}
              color={canVouchNow ? colors.sage : colors.muted}
            />
            <AppText variant="caption" color={canVouchNow ? colors.sage : colors.muted}>
              {canVouchNow
                ? t('party.streak.vouchAction')
                : t('party.streak.vouchRequirement')}
            </AppText>
          </Pressable>
        ) : null}

        {row.isMe && checkedInToday ? (
          <Pressable
            disabled={busy}
            accessibilityRole="button"
            onPress={() => {
              void onCaptureMoment(Platform.OS === 'web' ? 'library' : 'camera');
            }}
            style={({ pressed }) => [
              styles.actionChip,
              pressed ? styles.pressed : null,
              busy ? styles.disabled : null,
            ]}
          >
            <Ionicons name="camera-outline" size={14} color={colors.goldBright} />
            <AppText variant="caption" color={colors.parchment}>
              {momentUrl ? t('party.moments.replace') : t('party.moments.capture')}
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  mePanel: {
    borderColor: colors.goldDeep,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  identity: {
    flex: 1,
    gap: spacing.xs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  presenceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  presenceActive: {
    backgroundColor: colors.sage,
  },
  presenceIdle: {
    backgroundColor: colors.faint,
  },
  nickname: {
    flexShrink: 1,
  },
  thumbWrap: {
    width: 52,
    height: 52,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.goldDeep,
    overflow: 'hidden',
    backgroundColor: colors.background,
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  rankBox: {
    alignItems: 'flex-end',
    gap: 2,
  },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  interactionBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  cheerGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceMuted,
  },
  chipHighlight: {
    borderColor: colors.goldDeep,
  },
  chipMuted: {
    borderColor: colors.line,
    opacity: 0.72,
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.45,
  },
});
