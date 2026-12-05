import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Button, InlineFeedback, Panel } from '@/components/ui';
import { PartyError } from '@/domain/services/partyService';
import type { ShareSettings } from '@/domain/types';
import { colors, spacing } from '@/theme';

export interface ShareSettingsDraft {
  shareToday: boolean;
  shareWeek: boolean;
  shareCharacter: boolean;
  showRank: boolean;
  shareStreak: boolean;
  allowNudges: boolean;
}

interface PrivacySheetProps {
  visible: boolean;
  settings: ShareSettings | null;
  onSave: (draft: ShareSettingsDraft) => Promise<void>;
  onClose: () => void;
}

const DEFAULT_DRAFT: ShareSettingsDraft = {
  shareToday: true,
  shareWeek: true,
  shareCharacter: true,
  showRank: true,
  shareStreak: true,
  allowNudges: true,
};

function toDraft(settings: ShareSettings | null): ShareSettingsDraft {
  if (!settings) {
    return DEFAULT_DRAFT;
  }
  return {
    shareToday: settings.shareToday,
    shareWeek: settings.shareWeek,
    shareCharacter: settings.shareCharacter,
    showRank: settings.showRank,
    shareStreak: settings.shareStreak,
    allowNudges: settings.allowNudges,
  };
}

export function PrivacySheet({ visible, settings, onSave, onClose }: PrivacySheetProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<ShareSettingsDraft>(() => toDraft(settings));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; text: string } | null>(
    null,
  );

  useEffect(() => {
    if (visible) {
      setDraft(toDraft(settings));
      setFeedback(null);
    }
  }, [visible, settings]);

  const handleToggleWeek = (value: boolean) => {
    setDraft((prev) => ({
      ...prev,
      shareWeek: value,
      showRank: value ? prev.showRank : false,
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await onSave(draft);
      setFeedback({ tone: 'success', text: t('party.privacySheet.saved') });
    } catch (err: unknown) {
      if (err instanceof PartyError) {
        setFeedback({ tone: 'danger', text: t(`party.errors.${err.code}`) });
      } else {
        setFeedback({ tone: 'danger', text: t('party.errors.unknown') });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.dialog} onPress={() => undefined}>
          <Panel style={styles.panel}>
            <View style={styles.header}>
              <AppText variant="heading">{t('party.privacySheet.title')}</AppText>
              <AppText variant="caption" color={colors.parchmentDim}>
                {t('party.privacySheet.subtitle')}
              </AppText>
            </View>

            <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
              <ToggleRow
                title={t('party.privacySheet.shareToday')}
                description={t('party.privacySheet.shareTodayDesc')}
                value={draft.shareToday}
                onValueChange={(value) => {
                  setDraft((prev) => ({ ...prev, shareToday: value }));
                }}
              />
              <ToggleRow
                title={t('party.privacySheet.shareWeek')}
                description={t('party.privacySheet.shareWeekDesc')}
                value={draft.shareWeek}
                onValueChange={handleToggleWeek}
              />
              <ToggleRow
                title={t('party.privacySheet.shareCharacter')}
                description={t('party.privacySheet.shareCharacterDesc')}
                value={draft.shareCharacter}
                onValueChange={(value) => {
                  setDraft((prev) => ({ ...prev, shareCharacter: value }));
                }}
              />
              <ToggleRow
                title={t('party.privacySheet.shareStreak')}
                description={t('party.privacySheet.shareStreakDesc')}
                value={draft.shareStreak}
                onValueChange={(value) => {
                  setDraft((prev) => ({ ...prev, shareStreak: value }));
                }}
              />
              <ToggleRow
                title={t('party.privacySheet.showRank')}
                description={t('party.privacySheet.showRankDesc')}
                value={draft.showRank}
                disabled={!draft.shareWeek}
                onValueChange={(value) => {
                  setDraft((prev) => ({ ...prev, showRank: value }));
                }}
              />
              <ToggleRow
                title={t('party.privacySheet.allowNudges')}
                description={t('party.privacySheet.allowNudgesDesc')}
                value={draft.allowNudges}
                onValueChange={(value) => {
                  setDraft((prev) => ({ ...prev, allowNudges: value }));
                }}
              />
            </ScrollView>

            <InlineFeedback message={feedback?.text ?? null} tone={feedback?.tone ?? 'success'} />

            <View style={styles.actions}>
              <Button
                label={saving ? t('party.privacySheet.saving') : t('party.privacySheet.save')}
                disabled={saving}
                onPress={() => {
                  void handleSave();
                }}
              />
              <Button
                tone="secondary"
                label={t('party.privacySheet.close')}
                disabled={saving}
                onPress={onClose}
              />
            </View>
          </Panel>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ToggleRow({
  title,
  description,
  value,
  disabled = false,
  onValueChange,
}: {
  title: string;
  description: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <AppText variant="body">{title}</AppText>
        <AppText variant="caption" color={colors.parchmentDim}>
          {description}
        </AppText>
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
        trackColor={{ false: colors.track, true: colors.goldDeep }}
        thumbColor={value ? colors.goldBright : colors.muted}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '90%',
  },
  panel: {
    borderColor: colors.goldDeep,
  },
  header: {
    gap: spacing.xs,
  },
  scroll: {
    maxHeight: 380,
  },
  list: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  actions: {
    gap: spacing.sm,
  },
});
