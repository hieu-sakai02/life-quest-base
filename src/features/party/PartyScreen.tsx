import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { DestinationHeader } from '@/components/layout/DestinationHeader';
import { ResponsiveColumns } from '@/components/layout/ResponsiveColumns';
import {
  AppText,
  Badge,
  Button,
  EmptyState,
  InlineFeedback,
  Panel,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { PartyError } from '@/domain/services/partyService';
import type { CheerEmoji, PartyBoardRow } from '@/domain/types';
import { ChallengeBar } from '@/features/party/ChallengeBar';
import { InviteSheet } from '@/features/party/InviteSheet';
import { MemberRow } from '@/features/party/MemberRow';
import { MomentPreviewModal } from '@/features/party/MomentPreviewModal';
import { PrivacySheet, type ShareSettingsDraft } from '@/features/party/PrivacySheet';
import { usePartyFallbackPolling, usePartyRealtime } from '@/features/party/usePartyRealtime';
import { WeeklyRanking } from '@/features/party/WeeklyRanking';
import { WeeklySummaryCard } from '@/features/party/WeeklySummaryCard';
import {
  captureAndUploadMoment,
  createInvite,
  generateWeeklySummary,
  leaveParty,
  loadMyParties,
  recordPartyEvent,
  recoverMyStreak,
  refreshParty,
  removeTodayMoment,
  selectParty,
  sendCheer,
  sendNudge,
  setWeeklyGoal,
  updateShareSettings,
  vouchTeammateStreak,
} from '@/game/commands/party';
import { formatNumber } from '@/lib/format';
import { usePartyStore } from '@/stores/partyStore';
import { colors, radius, spacing } from '@/theme';

export function PartyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const parties = usePartyStore((state) => state.parties);
  const activePartyId = usePartyStore((state) => state.activePartyId);
  const overview = usePartyStore((state) => state.overview);
  const board = usePartyStore((state) => state.board);
  const invites = usePartyStore((state) => state.invites);
  const shareSettings = usePartyStore((state) => state.shareSettings);
  const occasions = usePartyStore((state) => state.occasions);
  const signals = usePartyStore((state) => state.signals);
  const collection = usePartyStore((state) => state.collection);
  const streakStatus = usePartyStore((state) => state.streakStatus);
  const momentUrls = usePartyStore((state) => state.momentUrls);
  const weeklySummary = usePartyStore((state) => state.weeklySummary);
  const loading = usePartyStore((state) => state.loading);
  const errorCode = usePartyStore((state) => state.errorCode);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [previewUserId, setPreviewUserId] = useState<string | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{
    tone: 'success' | 'danger';
    text: string;
  } | null>(null);

  usePartyRealtime(activePartyId);
  usePartyFallbackPolling(activePartyId);

  useFocusEffect(
    useCallback(() => {
      void loadMyParties().catch(() => undefined);
      void recordPartyEvent('board_viewed');
    }, []),
  );

  const activeInviteCode = useMemo(() => {
    if (generatedCode) {
      return generatedCode;
    }
    const nowMs = Date.now();
    const usable = invites.find(
      (item) => new Date(item.expiresAt).getTime() > nowMs && item.uses < item.maxUses,
    );
    return usable?.code ?? null;
  }, [generatedCode, invites]);

  const myRow = useMemo(() => board.find((row) => row.isMe) ?? null, [board]);
  const myTodayDone = myRow?.todayDone ?? 0;

  const previewRow = useMemo(
    () => (previewUserId ? (board.find((row) => row.userId === previewUserId) ?? null) : null),
    [board, previewUserId],
  );
  const previewUrl =
    previewRow?.todayMomentPath ? (momentUrls[previewRow.todayMomentPath] ?? null) : null;

  const unlockedCollectionCount = useMemo(
    () => collection.filter((item) => item.earnedAt !== null).length,
    [collection],
  );

  const showError = (err: unknown) => {
    if (err instanceof PartyError) {
      setActionFeedback({ tone: 'danger', text: t(`party.errors.${err.code}`) });
    } else {
      setActionFeedback({ tone: 'danger', text: t('party.errors.unknown') });
    }
  };

  const handleOpenInvite = () => {
    setInviteError(null);
    setInviteOpen(true);
    if (!activeInviteCode && activePartyId) {
      void handleGenerateInvite();
    }
  };

  const handleGenerateInvite = async () => {
    if (!activePartyId) {
      return;
    }
    setGeneratingInvite(true);
    setInviteError(null);
    try {
      const code = await createInvite(activePartyId);
      setGeneratedCode(code);
    } catch (err: unknown) {
      if (err instanceof PartyError) {
        setInviteError(t(`party.errors.${err.code}`));
      } else {
        setInviteError(t('party.errors.unknown'));
      }
    } finally {
      setGeneratingInvite(false);
    }
  };

  const handleRefresh = async () => {
    if (!activePartyId) {
      return;
    }
    setRefreshing(true);
    setActionFeedback(null);
    try {
      await refreshParty(activePartyId);
    } catch {
      // Error code is stored in partyStore.
    } finally {
      setRefreshing(false);
    }
  };

  const handleConfirmLeave = async () => {
    if (!activePartyId) {
      return;
    }
    setLeaving(true);
    setActionFeedback(null);
    try {
      await leaveParty(activePartyId);
      setGeneratedCode(null);
      setLeaveConfirmOpen(false);
    } catch (err: unknown) {
      showError(err);
    } finally {
      setLeaving(false);
    }
  };

  const handleSavePrivacy = async (draft: ShareSettingsDraft) => {
    await updateShareSettings(draft);
  };

  const handleCheer = async (toUserId: string, emoji: CheerEmoji) => {
    if (!activePartyId) {
      return;
    }
    setActionBusy(true);
    setActionFeedback(null);
    try {
      await sendCheer(activePartyId, toUserId, emoji);
      setActionFeedback({ tone: 'success', text: t('party.interactions.cheerSent') });
    } catch (err: unknown) {
      showError(err);
    } finally {
      setActionBusy(false);
    }
  };

  const handleNudge = async (toUserId: string) => {
    if (!activePartyId) {
      return;
    }
    setActionBusy(true);
    setActionFeedback(null);
    try {
      await sendNudge(activePartyId, toUserId);
      setActionFeedback({ tone: 'success', text: t('party.interactions.nudgeSent') });
    } catch (err: unknown) {
      showError(err);
    } finally {
      setActionBusy(false);
    }
  };

  const handleRecoverStreak = async () => {
    if (!activePartyId) {
      return;
    }
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const days = await recoverMyStreak(activePartyId);
      setActionFeedback({
        tone: 'success',
        text: t('party.streak.recoveredSuccess', { days: formatNumber(days) }),
      });
    } catch (err: unknown) {
      showError(err);
    } finally {
      setActionBusy(false);
    }
  };

  const handleVouchStreak = async (targetUserId: string) => {
    if (!activePartyId) {
      return;
    }
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const days = await vouchTeammateStreak(activePartyId, targetUserId);
      setActionFeedback({
        tone: 'success',
        text: t('party.streak.vouchedSuccess', { days: formatNumber(days) }),
      });
    } catch (err: unknown) {
      showError(err);
    } finally {
      setActionBusy(false);
    }
  };

  const handleCaptureMoment = async (mode: 'camera' | 'library') => {
    if (!activePartyId) {
      return;
    }
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const uploaded = await captureAndUploadMoment(activePartyId, mode);
      if (uploaded) {
        setActionFeedback({ tone: 'success', text: t('party.moments.uploaded') });
      }
    } catch (err: unknown) {
      showError(err);
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteOwnMoment = async () => {
    if (!activePartyId) {
      return;
    }
    setActionBusy(true);
    setActionFeedback(null);
    try {
      await removeTodayMoment(activePartyId);
      setActionFeedback({ tone: 'success', text: t('party.moments.deleted') });
    } catch (err: unknown) {
      showError(err);
    } finally {
      setActionBusy(false);
    }
  };

  const handleSelectParty = (partyId: string) => {
    setGeneratedCode(null);
    setActionFeedback(null);
    void selectParty(partyId).catch(() => undefined);
  };

  const errorMessage = errorCode ? t(`party.errors.${errorCode}`) : null;

  const topActions = (
    <View style={styles.actionRow}>
      <Button
        label={t('party.create')}
        onPress={() => {
          router.push('/party/create');
        }}
      />
      <Button
        tone="secondary"
        label={t('party.join')}
        onPress={() => {
          router.push('/party/join');
        }}
      />
      <Button
        tone="secondary"
        label={
          collection.length > 0
            ? t('party.collectionButtonCount', {
                unlocked: formatNumber(unlockedCollectionCount),
                total: formatNumber(collection.length),
              })
            : t('party.collectionButton')
        }
        onPress={() => {
          router.push('/party/collection');
        }}
      />
    </View>
  );

  const partySwitcher =
    parties.length > 1 ? (
      <View style={styles.switcher}>
        {parties.map((item) => {
          const selected = item.id === activePartyId;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                handleSelectParty(item.id);
              }}
              style={({ pressed }) => [
                styles.chip,
                selected ? styles.chipActive : null,
                pressed ? styles.chipPressed : null,
              ]}
            >
              <AppText
                variant="caption"
                color={selected ? colors.goldBright : colors.parchmentDim}
              >
                {item.name}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    ) : null;

  if (!loading && (!activePartyId || !overview)) {
    return (
      <Screen>
        <DestinationHeader
          eyebrow={t('party.eyebrow')}
          title={t('party.title')}
          subtitle={t('party.subtitle')}
        />
        <InlineFeedback message={errorMessage} tone="danger" />
        <Panel>
          <EmptyState
            icon="people-outline"
            title={t('party.emptyTitle')}
            message={t('party.emptyMessage')}
          />
          {topActions}
        </Panel>
      </Screen>
    );
  }

  const goalLabel = overview?.goalCategory
    ? t('party.goalLabel', {
        category: t(`quests.categories.${overview.goalCategory}`),
      })
    : t('party.goalAll');

  const summaryPanel = overview ? (
    <Panel style={styles.summaryPanel}>
      <View style={styles.summaryHeader}>
        <View style={styles.summaryText}>
          <AppText variant="heading">{overview.name}</AppText>
          <View style={styles.badgeRow}>
            <Badge label={goalLabel} color={colors.goldBright} />
            <Badge
              label={t('party.membersCount', {
                count: overview.memberCount,
                max: overview.maxMembers,
              })}
              color={colors.parchment}
            />
            {overview.isOwner ? (
              <Badge label={t('party.ownerBadge')} color={colors.sage} />
            ) : null}
            {streakStatus && streakStatus.currentStreak > 0 ? (
              <Badge
                label={t('party.streak.badge', {
                  days: formatNumber(streakStatus.currentStreak),
                })}
                color={colors.gold}
              />
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.actionRow}>
        <Button label={t('party.invite')} onPress={handleOpenInvite} />
        <Button
          tone="secondary"
          label={t('party.privacy')}
          onPress={() => {
            setPrivacyOpen(true);
          }}
        />
        <Button
          tone="secondary"
          label={t('party.refresh')}
          disabled={refreshing}
          onPress={() => {
            void handleRefresh();
          }}
        />
        <Button
          tone="secondary"
          label={leaving ? t('party.leaving') : t('party.leave')}
          disabled={leaving}
          onPress={() => {
            setLeaveConfirmOpen(true);
          }}
        />
      </View>
    </Panel>
  ) : null;

  const signalsPanel =
    signals.length > 0 ? (
      <Panel style={styles.signalsPanel}>
        <AppText variant="label">{t('party.interactions.signalsTitle')}</AppText>
        <View style={styles.signalList}>
          {signals.slice(0, 4).map((signal) => {
            const text =
              signal.kind === 'nudge'
                ? t('party.interactions.signalNudge', {
                    from: signal.fromNickname,
                    to: signal.toNickname,
                  })
                : signal.kind === 'vouch'
                  ? t('party.interactions.signalVouch', {
                      from: signal.fromNickname,
                      to: signal.toNickname,
                    })
                  : t('party.interactions.signalCheer', {
                      from: signal.fromNickname,
                      to: signal.toNickname,
                      cheer: signal.emojiCode
                        ? t(`party.interactions.cheers.${signal.emojiCode}`)
                        : '',
                    });
            return (
              <View key={signal.id} style={styles.signalRow}>
                <Ionicons
                  name={
                    signal.kind === 'nudge'
                      ? 'notifications-outline'
                      : signal.kind === 'vouch'
                        ? 'heart'
                        : 'flame-outline'
                  }
                  size={14}
                  color={signal.isForMe ? colors.goldBright : colors.parchmentDim}
                />
                <AppText
                  variant="caption"
                  color={signal.isForMe ? colors.ivory : colors.parchmentDim}
                  style={styles.signalText}
                >
                  {text}
                </AppText>
              </View>
            );
          })}
        </View>
      </Panel>
    ) : null;

  const boardSection = (
    <View style={styles.section}>
      <SectionHeader title={t('party.boardTitle')} aside={formatNumber(board.length)} />
      {board.map((row) => (
        <MemberRow
          key={row.userId}
          row={row}
          myTodayDone={myTodayDone}
          momentUrl={row.todayMomentPath ? (momentUrls[row.todayMomentPath] ?? null) : null}
          busy={actionBusy}
          onCheer={handleCheer}
          onNudge={handleNudge}
          onRecoverStreak={handleRecoverStreak}
          onVouchStreak={handleVouchStreak}
          onCaptureMoment={handleCaptureMoment}
          onOpenMoment={(selectedRow: PartyBoardRow) => {
            setPreviewUserId(selectedRow.userId);
          }}
        />
      ))}
    </View>
  );

  const asideSection = (
    <View style={styles.section}>
      {overview && activePartyId ? (
        <ChallengeBar
          overview={overview}
          occasions={occasions}
          onSaveGoal={(goal, occasionId) => setWeeklyGoal(activePartyId, goal, occasionId)}
        />
      ) : null}
      <WeeklyRanking board={board} />
      {overview ? (
        <WeeklySummaryCard
          summary={weeklySummary}
          onGenerate={async (language) => {
            await generateWeeklySummary(language);
          }}
        />
      ) : null}
    </View>
  );

  return (
    <Screen>
      <DestinationHeader
        eyebrow={t('party.eyebrow')}
        title={t('party.title')}
        subtitle={t('party.subtitle')}
      />
      {topActions}
      {partySwitcher}
      <InlineFeedback message={errorMessage} tone="danger" />
      <InlineFeedback
        message={actionFeedback?.text ?? null}
        tone={actionFeedback?.tone ?? 'success'}
      />
      <ResponsiveColumns
        main={
          <View style={styles.section}>
            {summaryPanel}
            {signalsPanel}
            {boardSection}
          </View>
        }
        aside={asideSection}
      />

      {overview ? (
        <InviteSheet
          visible={inviteOpen}
          partyName={overview.name}
          inviteCode={activeInviteCode}
          myInviteCount={overview.myInviteCount}
          generating={generatingInvite}
          error={inviteError}
          onGenerate={handleGenerateInvite}
          onClose={() => {
            setInviteOpen(false);
          }}
        />
      ) : null}

      <PrivacySheet
        visible={privacyOpen}
        settings={shareSettings}
        onSave={handleSavePrivacy}
        onClose={() => {
          setPrivacyOpen(false);
        }}
      />

      <MomentPreviewModal
        visible={previewRow !== null && previewUrl !== null}
        row={previewRow}
        imageUrl={previewUrl}
        busy={actionBusy}
        onCheer={handleCheer}
        onDeleteOwn={handleDeleteOwnMoment}
        onClose={() => {
          setPreviewUserId(null);
        }}
      />

      <Modal
        visible={leaveConfirmOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setLeaveConfirmOpen(false);
        }}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => {
            setLeaveConfirmOpen(false);
          }}
        >
          <Pressable style={styles.dialog} onPress={() => undefined}>
            <Panel style={styles.confirmPanel}>
              <AppText variant="heading">{t('party.leaveConfirm.title')}</AppText>
              <AppText variant="caption" color={colors.parchmentDim}>
                {overview?.isOwner
                  ? t('party.leaveConfirm.ownerBody', { name: overview.name })
                  : t('party.leaveConfirm.memberBody', { name: overview?.name ?? '' })}
              </AppText>
              <View style={styles.actionRow}>
                <Button
                  label={leaving ? t('party.leaving') : t('party.leaveConfirm.confirm')}
                  disabled={leaving}
                  onPress={() => {
                    void handleConfirmLeave();
                  }}
                />
                <Button
                  tone="secondary"
                  label={t('party.inviteSheet.close')}
                  disabled={leaving}
                  onPress={() => {
                    setLeaveConfirmOpen(false);
                  }}
                />
              </View>
            </Panel>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  switcher: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.xs,
    backgroundColor: colors.surface,
  },
  chipActive: {
    borderColor: colors.gold,
    backgroundColor: colors.surfaceMuted,
  },
  chipPressed: {
    opacity: 0.78,
  },
  summaryPanel: {
    borderColor: colors.lineStrong,
  },
  summaryHeader: {
    gap: spacing.sm,
  },
  summaryText: {
    gap: spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  signalsPanel: {
    borderColor: colors.line,
    backgroundColor: colors.surfaceMuted,
  },
  signalList: {
    gap: spacing.xs,
  },
  signalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  signalText: {
    flex: 1,
  },
  section: {
    gap: spacing.md,
  },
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
  confirmPanel: {
    borderColor: colors.danger,
  },
});
