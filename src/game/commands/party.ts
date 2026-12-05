import {
  createSignedMomentUrls,
  currentPartyUserId,
  getShareSettings,
  insertPartyEvent,
  invokeWeeklySummaryFunction,
  listMyParties,
  listOccasionChallenges,
  listPartyInvites,
  rpcCreateInvite,
  rpcCreateParty,
  rpcDeletePartyMoment,
  rpcGetMySeasonalCollection,
  rpcGetMyStreakStatus,
  rpcGetPartyBadges,
  rpcGetPartyBoard,
  rpcGetPartyOverview,
  rpcGetPartySignals,
  rpcJoinParty,
  rpcLeaveParty,
  rpcRecordPartyMoment,
  rpcRecoverMyStreak,
  rpcSendPartyCheer,
  rpcSendPartyNudge,
  rpcSetWeeklyGoal,
  rpcVouchTeammateStreak,
  saveShareSettings,
  subscribePartyPings,
  uploadMomentObject,
  type ShareSettingsInput,
} from '@/data/repositories/partyRepository';
import {
  buildMomentStoragePath,
  normalizeInviteCode,
  normalizePartyName,
  normalizePartyNickname,
  PartyError,
  validateCheerEmoji,
  validateGoalCategory,
  validateWeeklyGoal,
} from '@/domain/services/partyService';
import {
  buildAnonymizedSummaryInput,
  resolveWeeklySummary,
} from '@/domain/services/partySummaryService';
import type {
  CheerEmoji,
  OccasionChallenge,
  Party,
  PartyWeeklyBadge,
  PartyWeeklySummary,
  QuestCategory,
  SeasonalCollectionItem,
  ShareSettings,
} from '@/domain/types';
import { pickMomentPhoto } from '@/lib/momentPhoto';
import { usePartyStore } from '@/stores/partyStore';

function toPartyError(error: unknown): PartyError {
  if (error instanceof PartyError) {
    return error;
  }
  const message = error instanceof Error ? error.message : 'Unexpected party error.';
  return new PartyError('unknown', message);
}

export async function refreshParty(partyId?: string): Promise<void> {
  const store = usePartyStore.getState();
  const targetId = partyId ?? store.activePartyId;
  if (!targetId) {
    return;
  }

  try {
    const [overview, board, invites, signals, badges, streakStatus] = await Promise.all([
      rpcGetPartyOverview(targetId),
      rpcGetPartyBoard(targetId),
      listPartyInvites(targetId),
      rpcGetPartySignals(targetId),
      rpcGetPartyBadges(targetId),
      rpcGetMyStreakStatus(targetId),
    ]);

    const momentPaths = board
      .map((row) => row.todayMomentPath)
      .filter((path): path is string => typeof path === 'string' && path.length > 0);
    const momentUrls = await createSignedMomentUrls(momentPaths);

    usePartyStore.getState().setActivePartyData({
      partyId: targetId,
      overview,
      board,
      invites,
      signals,
      badges,
      streakStatus,
      momentUrls,
    });
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function loadOccasionChallenges(): Promise<OccasionChallenge[]> {
  const occasions = await listOccasionChallenges();
  usePartyStore.getState().setOccasions(occasions);
  return occasions;
}

export async function loadSeasonalCollection(): Promise<SeasonalCollectionItem[]> {
  const items = await rpcGetMySeasonalCollection();
  usePartyStore.getState().setCollection(items);
  return items;
}

export async function loadMyPartyBadges(): Promise<PartyWeeklyBadge[]> {
  const badges = await rpcGetPartyBadges(null);
  usePartyStore.getState().setMyBadges(badges);
  return badges;
}

export async function loadMyParties(): Promise<Party[]> {
  usePartyStore.getState().setLoading(true);
  usePartyStore.getState().setErrorCode(null);

  try {
    const [parties, shareSettings, occasions, collection, myBadges] = await Promise.all([
      listMyParties(),
      getShareSettings(),
      listOccasionChallenges(),
      rpcGetMySeasonalCollection(),
      rpcGetPartyBadges(null),
    ]);
    const currentActiveId = usePartyStore.getState().activePartyId;
    const stillMember = parties.some((item) => item.id === currentActiveId);
    const nextActiveId = stillMember ? currentActiveId : (parties[0]?.id ?? null);

    usePartyStore.getState().setParties(parties);
    usePartyStore.getState().setShareSettings(shareSettings);
    usePartyStore.getState().setOccasions(occasions);
    usePartyStore.getState().setCollection(collection);
    usePartyStore.getState().setMyBadges(myBadges);
    usePartyStore.getState().setActivePartyId(nextActiveId);

    if (nextActiveId) {
      await refreshParty(nextActiveId);
    } else {
      usePartyStore.setState({
        overview: null,
        board: [],
        invites: [],
        signals: [],
        badges: [],
        streakStatus: null,
        momentUrls: {},
        weeklySummary: null,
      });
    }
    return parties;
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  } finally {
    usePartyStore.getState().setLoading(false);
  }
}

export async function selectParty(partyId: string): Promise<void> {
  usePartyStore.getState().setActivePartyId(partyId);
  usePartyStore.getState().setWeeklySummary(null);
  await refreshParty(partyId);
}

export async function createParty(input: {
  name: string;
  nickname: string;
  goalCategory: QuestCategory | null;
  weeklyGoal?: number | null;
  occasionId?: string | null;
}): Promise<string> {
  try {
    const name = normalizePartyName(input.name);
    const nickname = normalizePartyNickname(input.nickname);
    const goalCategory = validateGoalCategory(input.goalCategory);
    const weeklyGoal = validateWeeklyGoal(input.weeklyGoal ?? null);
    const occasionId = input.occasionId?.trim() || null;

    const partyId = await rpcCreateParty(name, nickname, goalCategory, weeklyGoal, occasionId);
    const parties = await listMyParties();
    usePartyStore.getState().setParties(parties);
    usePartyStore.getState().setActivePartyId(partyId);
    await refreshParty(partyId);
    return partyId;
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function joinPartyByCode(input: {
  code: string;
  nickname: string;
}): Promise<string> {
  try {
    const code = normalizeInviteCode(input.code);
    const nickname = normalizePartyNickname(input.nickname);

    const partyId = await rpcJoinParty(code, nickname);
    const parties = await listMyParties();
    usePartyStore.getState().setParties(parties);
    usePartyStore.getState().setActivePartyId(partyId);
    await refreshParty(partyId);
    return partyId;
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function createInvite(partyId: string): Promise<string> {
  try {
    const code = await rpcCreateInvite(partyId);
    await refreshParty(partyId);
    return code;
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function leaveParty(partyId: string): Promise<void> {
  try {
    await rpcLeaveParty(partyId);
    const parties = await listMyParties();
    const nextActiveId = parties[0]?.id ?? null;
    usePartyStore.getState().setParties(parties);
    usePartyStore.getState().setActivePartyId(nextActiveId);
    usePartyStore.getState().setWeeklySummary(null);
    if (nextActiveId) {
      await refreshParty(nextActiveId);
    } else {
      usePartyStore.setState({
        overview: null,
        board: [],
        invites: [],
        signals: [],
        badges: [],
        streakStatus: null,
        momentUrls: {},
      });
    }
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function setWeeklyGoal(
  partyId: string,
  goal: number | null,
  occasionId: string | null = null,
): Promise<void> {
  try {
    const validGoal = validateWeeklyGoal(goal);
    await rpcSetWeeklyGoal(partyId, validGoal, occasionId);
    await refreshParty(partyId);
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function updateShareSettings(input: ShareSettingsInput): Promise<ShareSettings> {
  try {
    const saved = await saveShareSettings(input);
    usePartyStore.getState().setShareSettings(saved);
    const activePartyId = usePartyStore.getState().activePartyId;
    if (activePartyId) {
      await refreshParty(activePartyId);
    }
    return saved;
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function sendCheer(
  partyId: string,
  toUserId: string,
  emoji: CheerEmoji,
): Promise<void> {
  try {
    const validEmoji = validateCheerEmoji(emoji);
    await rpcSendPartyCheer(partyId, toUserId, validEmoji);
    await refreshParty(partyId);
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function sendNudge(partyId: string, toUserId: string): Promise<void> {
  try {
    await rpcSendPartyNudge(partyId, toUserId);
    await refreshParty(partyId);
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function recoverMyStreak(partyId: string): Promise<number> {
  try {
    const preserved = await rpcRecoverMyStreak(partyId);
    await refreshParty(partyId);
    return preserved;
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function vouchTeammateStreak(partyId: string, targetUserId: string): Promise<number> {
  try {
    const preserved = await rpcVouchTeammateStreak(partyId, targetUserId);
    await refreshParty(partyId);
    return preserved;
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

/**
 * Captures or selects a compressed moment photo, uploads it to the private
 * `party-moments` bucket under `<party_id>/<user_id>/...`, and registers it via RPC.
 * Returns `true` if uploaded, `false` if cancelled. Never blocks quest completion.
 */
export async function captureAndUploadMoment(
  partyId: string,
  mode: 'camera' | 'library' = 'camera',
): Promise<boolean> {
  const prepared = await pickMomentPhoto(mode);
  if (!prepared) {
    return false;
  }

  try {
    const userId = await currentPartyUserId();
    const path = buildMomentStoragePath(partyId, userId);
    await uploadMomentObject(path, prepared.body, prepared.contentType);
    await rpcRecordPartyMoment(partyId, path);
    await refreshParty(partyId);
    return true;
  } catch (error: unknown) {
    throw toPartyError(error);
  }
}

export async function removeTodayMoment(partyId: string): Promise<void> {
  try {
    await rpcDeletePartyMoment(partyId);
    await refreshParty(partyId);
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function generateWeeklySummary(language: 'en' | 'vi'): Promise<PartyWeeklySummary | null> {
  const { overview, board } = usePartyStore.getState();
  if (!overview) {
    return null;
  }

  const anonymizedInput = buildAnonymizedSummaryInput(overview, board);
  const aiCandidate = await invokeWeeklySummaryFunction(anonymizedInput, language);
  const summary = resolveWeeklySummary(aiCandidate, anonymizedInput, language);
  usePartyStore.getState().setWeeklySummary(summary);
  return summary;
}

export async function recordPartyEvent(name: 'app_open' | 'board_viewed'): Promise<void> {
  try {
    await insertPartyEvent(name);
  } catch {
    // Best-effort analytics; never block user flow.
  }
}

export function watchPartyPings(partyId: string, onPing: () => void): () => void {
  return subscribePartyPings(partyId, onPing);
}
