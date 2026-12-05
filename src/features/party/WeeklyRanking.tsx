import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Badge, Panel } from '@/components/ui';
import type { PartyBoardRow } from '@/domain/types';
import { formatNumber } from '@/lib/format';
import { colors, spacing } from '@/theme';

interface WeeklyRankingProps {
  board: PartyBoardRow[];
}

export function WeeklyRanking({ board }: WeeklyRankingProps) {
  const { t } = useTranslation();
  const rankedRows = board.filter((row) => row.weekRank !== null);

  return (
    <Panel>
      <View style={styles.header}>
        <AppText variant="heading">{t('party.rankingTitle')}</AppText>
        <AppText variant="caption" color={colors.muted}>
          {t('party.rankingHint')}
        </AppText>
      </View>

      {rankedRows.length === 0 ? (
        <AppText variant="caption" color={colors.parchmentDim}>
          {t('party.rankingEmpty')}
        </AppText>
      ) : (
        <View style={styles.list}>
          {rankedRows.map((row) => (
            <View key={row.userId} style={styles.row}>
              <AppText
                variant="stat"
                color={row.weekRank === 1 ? colors.goldBright : colors.parchment}
                style={styles.rank}
              >
                #{row.weekRank}
              </AppText>
              <View style={styles.nameBlock}>
                <View style={styles.nameRow}>
                  <AppText variant="heading" numberOfLines={1} style={styles.nickname}>
                    {row.nickname}
                  </AppText>
                  {row.isMe ? <Badge label={t('party.youBadge')} color={colors.goldBright} /> : null}
                </View>
                <AppText variant="caption" color={colors.parchmentDim}>
                  {t('party.weekDaysLabel')}: {formatNumber(row.weekActiveDays ?? 0)} ·{' '}
                  {t('party.weekQuestsLabel')}: {formatNumber(row.weekDone ?? 0)}
                </AppText>
              </View>
            </View>
          ))}
        </View>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  list: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  rank: {
    minWidth: 36,
  },
  nameBlock: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  nickname: {
    flexShrink: 1,
  },
});