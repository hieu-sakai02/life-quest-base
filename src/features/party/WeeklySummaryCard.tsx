import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Badge, Button, Panel } from '@/components/ui';
import type { PartyWeeklySummary } from '@/domain/types';
import { colors, spacing } from '@/theme';

interface WeeklySummaryCardProps {
  summary: PartyWeeklySummary | null;
  onGenerate: (language: 'en' | 'vi') => Promise<void>;
}

export function WeeklySummaryCard({ summary, onGenerate }: WeeklySummaryCardProps) {
  const { t, i18n } = useTranslation();
  const [generating, setGenerating] = useState(false);

  const language: 'en' | 'vi' = i18n.language.startsWith('vi') ? 'vi' : 'en';

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await onGenerate(language);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Panel>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="sparkles-outline" size={16} color={colors.goldBright} />
          <AppText variant="heading">{t('party.summary.title')}</AppText>
        </View>
        {summary ? (
          <Badge
            label={
              summary.source === 'ai'
                ? t('party.summary.sourceAi')
                : t('party.summary.sourceTemplate')
            }
            color={summary.source === 'ai' ? colors.goldBright : colors.parchmentDim}
          />
        ) : null}
      </View>

      <AppText variant="caption" color={colors.muted}>
        {t('party.summary.privacyHint')}
      </AppText>

      {summary ? (
        <AppText variant="body" color={colors.ivory}>
          {summary.text}
        </AppText>
      ) : null}

      <View style={styles.actions}>
        <Button
          tone="secondary"
          label={
            generating
              ? t('party.summary.generating')
              : summary
                ? t('party.summary.refresh')
                : t('party.summary.generate')
          }
          disabled={generating}
          onPress={() => {
            void handleGenerate();
          }}
        />
      </View>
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actions: {
    alignItems: 'flex-start',
  },
});
