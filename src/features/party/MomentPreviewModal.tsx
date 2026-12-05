import { Ionicons } from '@expo/vector-icons';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Badge, Button, Panel } from '@/components/ui';
import { CHEER_EMOJIS, type CheerEmoji, type PartyBoardRow } from '@/domain/types';
import { formatNumber } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

interface MomentPreviewModalProps {
  visible: boolean;
  row: PartyBoardRow | null;
  imageUrl: string | null;
  busy: boolean;
  onCheer: (toUserId: string, emoji: CheerEmoji) => Promise<void>;
  onDeleteOwn: () => Promise<void>;
  onClose: () => void;
}

const CHEER_ICONS: Record<CheerEmoji, keyof typeof Ionicons.glyphMap> = {
  clap: 'thumbs-up',
  fire: 'flame',
  star: 'star',
};

export function MomentPreviewModal({
  visible,
  row,
  imageUrl,
  busy,
  onCheer,
  onDeleteOwn,
  onClose,
}: MomentPreviewModalProps) {
  const { t } = useTranslation();

  if (!row || !imageUrl) {
    return null;
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.dialog} onPress={() => undefined}>
          <Panel style={styles.panel}>
            <View style={styles.header}>
              <View style={styles.titleBlock}>
                <AppText variant="label">{t('party.moments.title')}</AppText>
                <AppText variant="heading">{row.nickname}</AppText>
              </View>
              {row.todayCheerCount > 0 ? (
                <Badge
                  label={t('party.interactions.cheerCount', {
                    count: formatNumber(row.todayCheerCount),
                  })}
                  color={colors.goldBright}
                />
              ) : null}
            </View>

            <View style={styles.imageFrame}>
              <Image source={{ uri: imageUrl }} style={styles.image} resizeMode="cover" />
            </View>

            <AppText variant="caption" color={colors.muted}>
              {t('party.moments.privacyNote')}
            </AppText>

            {!row.isMe ? (
              <View style={styles.cheerRow}>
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
                      styles.cheerBtn,
                      pressed ? styles.pressed : null,
                      busy ? styles.disabled : null,
                    ]}
                  >
                    <Ionicons name={CHEER_ICONS[emoji]} size={16} color={colors.goldBright} />
                    <AppText variant="caption" color={colors.ivory}>
                      {t(`party.interactions.cheers.${emoji}`)}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            ) : null}

            <View style={styles.actions}>
              {row.isMe ? (
                <Button
                  tone="secondary"
                  label={t('party.moments.delete')}
                  disabled={busy}
                  onPress={() => {
                    void onDeleteOwn().then(onClose);
                  }}
                />
              ) : null}
              <Button tone="secondary" label={t('party.inviteSheet.close')} onPress={onClose} />
            </View>
          </Panel>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 460,
  },
  panel: {
    borderColor: colors.goldDeep,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleBlock: {
    gap: 2,
    flex: 1,
  },
  imageFrame: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: colors.background,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  cheerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  cheerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceMuted,
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.45,
  },
  actions: {
    gap: spacing.sm,
  },
});
