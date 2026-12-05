import { usePathname, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { InlineFeedback } from '@/components/ui/InlineFeedback';
import { Panel } from '@/components/ui/Panel';
import { SoftFade } from '@/components/ui/SoftFade';
import { PartyError } from '@/domain/services/partyService';
import { questTitle } from '@/features/quests/questText';
import { captureAndUploadMoment } from '@/game/commands/party';
import { useLayoutMode } from '@/layout/useLayoutMode';
import { formatNumber } from '@/lib/format';
import { usePartyStore } from '@/stores/partyStore';
import { useRewardNoticeStore } from '@/stores/rewardNoticeStore';
import { colors, spacing } from '@/theme';

const READABLE_DELAY_MS = 450;

export function RewardNotice() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isMobile } = useLayoutMode();
  const notice = useRewardNoticeStore((state) => state.notice);
  const dismiss = useRewardNoticeStore((state) => state.dismiss);
  const parties = usePartyStore((state) => state.parties);
  const activePartyId = usePartyStore((state) => state.activePartyId);

  const [ready, setReady] = useState(false);
  const [uploadingMoment, setUploadingMoment] = useState(false);
  const [momentDone, setMomentDone] = useState(false);
  const [momentFeedback, setMomentFeedback] = useState<{
    tone: 'success' | 'danger';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!notice) {
      setReady(false);
      setUploadingMoment(false);
      setMomentDone(false);
      setMomentFeedback(null);
      return;
    }
    setReady(false);
    setUploadingMoment(false);
    setMomentDone(false);
    setMomentFeedback(null);
    const timer = setTimeout(() => {
      setReady(true);
    }, READABLE_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [notice]);

  const matchingParty = useMemo(() => {
    if (!notice || notice.source !== 'quest') {
      return null;
    }
    const questCategory = notice.quest.category;
    const eligible = parties.filter(
      (party) => party.goalCategory === null || party.goalCategory === questCategory,
    );
    return (
      eligible.find((party) => party.id === activePartyId) ??
      eligible[0] ??
      null
    );
  }, [notice, parties, activePartyId]);

  if (!notice || pathname.startsWith('/onboarding')) {
    return null;
  }

  const completion = notice.source === 'quest' ? notice.completion : null;
  const points = formatNumber(notice.pointsEarned);
  const levelMessage =
    notice.levelsGained > 1
      ? t('character.levelUpMany', { count: formatNumber(notice.levelsGained), points })
      : t('character.levelUpSingle', { points });

  const handleCaptureMoment = async (mode: 'camera' | 'library') => {
    if (!matchingParty) {
      return;
    }
    setUploadingMoment(true);
    setMomentFeedback(null);
    try {
      const uploaded = await captureAndUploadMoment(matchingParty.id, mode);
      if (uploaded) {
        setMomentDone(true);
        setMomentFeedback({
          tone: 'success',
          text: t('party.moments.uploadedForParty', { name: matchingParty.name }),
        });
      }
    } catch (err: unknown) {
      // Moment upload errors NEVER block or revert quest completion.
      if (err instanceof PartyError) {
        setMomentFeedback({ tone: 'danger', text: t(`party.errors.${err.code}`) });
      } else {
        setMomentFeedback({ tone: 'danger', text: t('party.errors.moment_upload_failed') });
      }
    } finally {
      setUploadingMoment(false);
    }
  };

  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <Pressable accessibilityElementsHidden importantForAccessibility="no" style={styles.backdrop} />
      <SoftFade
        key={`${notice.source}-${notice.level}-${notice.milestones.map((item) => item.milestoneId).join('-')}`}
        rise={isMobile ? 16 : 8}
        style={[
          styles.frame,
          isMobile ? styles.sheet : styles.dialog,
          isMobile ? { paddingBottom: Math.max(insets.bottom, spacing.lg) } : null,
        ]}
      >
        <Panel style={styles.panel}>
          {completion && notice.source === 'quest' ? (
            <>
              <AppText variant="label">{t('quests.notice.title')}</AppText>
              <AppText variant="heading">{questTitle(notice.quest, t)}</AppText>
              <RewardLine label={t('quests.notice.base')} value={t('quests.notice.exp', { exp: formatNumber(completion.baseExperience) })} />
              {completion.bonusLines.map((line, index) => (
                <RewardLine
                  key={`${completion.id}-${line.skillId}-${index}`}
                  label={t(`skills.${line.skillId}.name`)}
                  tone="bonus"
                  value={t('quests.notice.bonus', { exp: formatNumber(line.experience) })}
                />
              ))}
              <View style={styles.total}>
                <RewardLine
                  label={t('quests.notice.total')}
                  tone="total"
                  value={t('quests.notice.exp', { exp: formatNumber(completion.experienceAwarded) })}
                />
                <RewardLine
                  label={t('quests.notice.gold')}
                  value={t('quests.notice.goldValue', {
                    gold: formatNumber(completion.goldAwarded),
                    goldLabel: t('common.gold'),
                  })}
                />
              </View>
            </>
          ) : (
            <AppText variant="label">{t('achievements.noticeTitle')}</AppText>
          )}
          {notice.milestones.length > 0 ? (
            <View style={styles.total}>
              <AppText variant="label">{t('achievements.noticeSection')}</AppText>
              {notice.milestones.map((grant) => (
                <RewardLine
                  key={grant.milestoneId}
                  label={t('achievements.noticeLine', {
                    name: t(`achievements.items.${grant.achievementId}.title`),
                    tier: formatNumber(grant.tier),
                  })}
                  value={t('achievements.noticeReward', {
                    gold: formatNumber(grant.gold),
                    exp: formatNumber(grant.experience),
                  })}
                />
              ))}
            </View>
          ) : null}
          {notice.levelsGained > 0 ? (
            <View style={styles.level}>
              <AppText variant="label">{t('character.levelUpTitle', { level: formatNumber(notice.level) })}</AppText>
              <AppText variant="caption">{levelMessage}</AppText>
            </View>
          ) : null}
          {matchingParty ? (
            <View style={styles.momentSection}>
              <AppText variant="label">{t('party.moments.optionalLabel')}</AppText>
              <AppText variant="caption" color={colors.parchmentDim}>
                {t('party.moments.optionalHint', { name: matchingParty.name })}
              </AppText>
              <InlineFeedback
                message={momentFeedback?.text ?? null}
                tone={momentFeedback?.tone ?? 'success'}
              />
              {!momentDone ? (
                <View style={styles.momentActions}>
                  <Button
                    tone="secondary"
                    disabled={uploadingMoment}
                    label={
                      uploadingMoment
                        ? t('party.moments.uploading')
                        : Platform.OS === 'web'
                          ? t('party.moments.choosePhoto')
                          : t('party.moments.takePhoto')
                    }
                    onPress={() => {
                      void handleCaptureMoment(Platform.OS === 'web' ? 'library' : 'camera');
                    }}
                  />
                  {Platform.OS !== 'web' ? (
                    <Button
                      tone="secondary"
                      disabled={uploadingMoment}
                      label={t('party.moments.choosePhoto')}
                      onPress={() => {
                        void handleCaptureMoment('library');
                      }}
                    />
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}
          <View style={styles.actions}>
            <Button disabled={!ready} label={t('quests.notice.continue')} onPress={dismiss} />
            {notice.levelsGained > 0 ? (
              <Button
                disabled={!ready}
                label={t('character.levelUpAction')}
                onPress={() => {
                  dismiss();
                  router.push('/character');
                }}
                tone="secondary"
              />
            ) : null}
          </View>
        </Panel>
      </SoftFade>
    </View>
  );
}

function RewardLine({
  label,
  value,
  tone = 'plain',
}: {
  label: string;
  value: string;
  tone?: 'plain' | 'bonus' | 'total';
}) {
  const valueColor = tone === 'total' ? colors.goldBright : tone === 'bonus' ? colors.gold : colors.parchment;
  return (
    <View style={styles.line}>
      <AppText variant={tone === 'total' ? 'heading' : 'caption'} color={tone === 'bonus' ? colors.gold : colors.parchment} style={styles.lineLabel}>
        {label}
      </AppText>
      <AppText variant={tone === 'total' ? 'stat' : 'caption'} color={valueColor}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 20,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(8, 7, 5, 0.72)',
  },
  frame: {
    paddingHorizontal: spacing.lg,
  },
  sheet: {
    paddingTop: spacing.lg,
  },
  dialog: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  panel: {
    width: '100%',
    maxWidth: 440,
    borderColor: colors.lineStrong,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  lineLabel: {
    flex: 1,
  },
  total: {
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: spacing.sm,
  },
  level: {
    gap: spacing.xs,
  },
  momentSection: {
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: spacing.sm,
  },
  momentActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
});
