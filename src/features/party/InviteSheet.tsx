import * as Linking from 'expo-linking';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import QRCode from 'react-native-qrcode-svg';

import { AppText, Badge, Button, InlineFeedback, Panel } from '@/components/ui';
import { formatNumber } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

interface InviteSheetProps {
  visible: boolean;
  partyName: string;
  inviteCode: string | null;
  myInviteCount: number;
  generating: boolean;
  error: string | null;
  onGenerate: () => Promise<void>;
  onClose: () => void;
}

export function InviteSheet({
  visible,
  partyName,
  inviteCode,
  myInviteCount,
  generating,
  error,
  onGenerate,
  onClose,
}: InviteSheetProps) {
  const { t } = useTranslation();
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  // Web: https://<site>/party/join?code=XXXX, so any phone camera opens the join screen
  // with the code filled in. Native: a lifequest:// deep link; the in-app scanner reads
  // the code from either form via extractInviteCode.
  const inviteLink = useMemo(
    () =>
      inviteCode ? Linking.createURL('/party/join', { queryParams: { code: inviteCode } }) : null,
    [inviteCode],
  );

  useEffect(() => {
    if (!visible) {
      setCopiedNotice(null);
    }
  }, [visible]);

  const handleCopy = async () => {
    if (!inviteCode) {
      return;
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(inviteCode);
        setCopiedNotice(t('party.inviteSheet.copied'));
        return;
      }
      await Share.share({ message: inviteCode });
    } catch {
      setCopiedNotice(t('party.inviteSheet.copiedFallback', { code: inviteCode }));
    }
  };

  const handleCopyLink = async () => {
    if (!inviteCode) {
      return;
    }
    const target = inviteLink ?? inviteCode;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(target);
        setCopiedNotice(t('party.inviteSheet.linkCopied'));
        return;
      }
      await Share.share({ message: target });
    } catch {
      setCopiedNotice(t('party.inviteSheet.copiedFallback', { code: inviteCode }));
    }
  };

  const handleShare = async () => {
    if (!inviteCode) {
      return;
    }
    const message = t('party.inviteSheet.shareMessage', {
      name: partyName,
      code: inviteCode,
      link: inviteLink ?? '',
    });
    try {
      await Share.share({ message });
    } catch {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(message).catch(() => undefined);
        setCopiedNotice(t('party.inviteSheet.copied'));
      }
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.dialog} onPress={() => undefined}>
          <Panel style={styles.panel}>
            <View style={styles.header}>
              <AppText variant="heading">{t('party.inviteSheet.title')}</AppText>
              <AppText variant="caption" color={colors.parchmentDim}>
                {t('party.inviteSheet.subtitle')}
              </AppText>
            </View>

            <Badge
              label={t('party.inviteSheet.invitedCount', {
                count: formatNumber(myInviteCount),
              })}
              color={colors.goldBright}
            />

            {inviteCode ? (
              <View style={styles.qrBlock}>
                <View style={styles.qrFrame}>
                  <QRCode
                    value={inviteLink || inviteCode}
                    size={176}
                    backgroundColor={colors.ivory}
                    color={colors.background}
                  />
                </View>
                <AppText variant="stat" color={colors.goldBright} style={styles.codeText}>
                  {inviteCode}
                </AppText>
              </View>
            ) : null}

            <InlineFeedback message={copiedNotice} tone="success" />
            <InlineFeedback message={error} tone="danger" />

            <View style={styles.actions}>
              {inviteCode ? (
                <>
                  <Button
                    label={t('party.inviteSheet.copyLink')}
                    onPress={() => {
                      void handleCopyLink();
                    }}
                  />
                  <View style={styles.sharePair}>
                    <View style={styles.halfButton}>
                      <Button
                        tone="secondary"
                        label={t('party.inviteSheet.copy')}
                        onPress={() => {
                          void handleCopy();
                        }}
                      />
                    </View>
                    <View style={styles.halfButton}>
                      <Button
                        tone="secondary"
                        label={t('party.inviteSheet.share')}
                        onPress={() => {
                          void handleShare();
                        }}
                      />
                    </View>
                  </View>
                </>
              ) : null}
              <Button
                tone={inviteCode ? 'secondary' : 'primary'}
                label={
                  generating
                    ? t('party.inviteSheet.generating')
                    : t('party.inviteSheet.generate')
                }
                disabled={generating}
                onPress={() => {
                  setCopiedNotice(null);
                  void onGenerate();
                }}
              />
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
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
  },
  panel: {
    borderColor: colors.goldDeep,
  },
  header: {
    gap: spacing.xs,
  },
  qrBlock: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  qrFrame: {
    padding: spacing.md,
    backgroundColor: colors.ivory,
    borderRadius: radius.sm,
  },
  codeText: {
    letterSpacing: 3,
  },
  actions: {
    gap: spacing.sm,
  },
  sharePair: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  halfButton: {
    flex: 1,
  },
});
