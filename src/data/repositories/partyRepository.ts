import { requireUserId, supabase } from '@/data/supabase/client';
import {
  parseOccasionChallenge,
  parseParty,
  parsePartyBoardRow,
  parsePartyInvite,
  parsePartyOverview,
  parsePartySignal,
  parsePartyStreakStatus,
  parsePartyWeeklyBadge,
  parseSeasonalCollectionItem,
  parseShareSettings,
} from '@/domain/schemas';
import { mapPartyRpcError, PartyError } from '@/domain/services/partyService';
import type { PartyWeeklySummaryInput } from '@/domain/services/partySummaryService';
import type {
  CheerEmoji,
  OccasionChallenge,
  Party,
  PartyBoardRow,
  PartyInvite,
  PartyOverview,
  PartySignal,
  PartyStreakStatus,
  PartyWeeklyBadge,
  QuestCategory,
  SeasonalCollectionItem,
  ShareSettings,
} from '@/domain/types';

interface PartyRow {
  id: string;
  name: string;
  owner_id: string;
  goal_category: string | null;
  occasion_id?: string | null;
  max_members: number;
  weekly_goal: number | null;
  created_at: string;
}

interface PartyBoardRowRaw {
  user_id: string;
  nickname: string;
  is_me: boolean;
  class_id: string | null;
  level: number | null;
  today_done: number | null;
  week_active_days: number | null;
  week_done: number | null;
  week_rank: number | null;
  streak_days?: number | null;
  can_recover_streak?: boolean;
  can_be_vouched?: boolean;
  today_moment_path?: string | null;
  today_cheer_count?: number;
  allow_nudges?: boolean;
  nudged_by_me_today?: boolean;
}

interface PartyOverviewRowRaw {
  name: string;
  goal_category: string | null;
  occasion_id?: string | null;
  member_count: number;
  max_members: number;
  weekly_goal: number | null;
  team_week_done: number;
  my_invite_count: number;
  is_owner: boolean;
  weekly_badge_key?: string | null;
  unity_today?: boolean;
}

interface PartyInviteRow {
  code: string;
  party_id: string;
  created_by: string;
  max_uses: number;
  uses: number;
  expires_at: string;
  created_at: string;
}

interface ShareSettingsRow {
  user_id: string;
  share_today: boolean;
  share_week: boolean;
  share_character: boolean;
  show_rank: boolean;
  share_streak?: boolean;
  allow_nudges?: boolean;
  updated_at: string;
}

interface OccasionChallengeRow {
  id: string;
  title_key: string;
  description_key: string;
  badge_key: string;
  suggested_months: number[];
  default_category: string | null;
  target_quests: number;
  min_active_days: number;
  icon: string;
  accent_color: string;
}

interface PartyWeeklyBadgeRow {
  party_id: string;
  party_name: string;
  week_start: string;
  badge_key: string;
  occasion_id: string | null;
  goal_target: number;
  earned_at: string;
}

interface SeasonalCollectionRow {
  item_id: string;
  season_key: string;
  sort_order: number;
  title_key: string;
  drop_source: string;
  item_kind: string;
  icon: string;
  accent_color: string;
  earned_day: string | null;
  earned_at: string | null;
}

interface PartyStreakStatusRow {
  party_id: string;
  current_streak: number;
  best_streak: number;
  last_active_day: string | null;
  season_key: string;
  recoveries_left: number;
  max_recoveries: number;
  next_recovery_in_days: number;
  can_recover: boolean;
  vouched_this_season: boolean;
}

interface PartySignalRow {
  id: number;
  kind: string;
  emoji_code: string | null;
  from_nickname: string;
  to_nickname: string;
  is_for_me: boolean;
  created_at: string;
}

export interface ShareSettingsInput {
  shareToday: boolean;
  shareWeek: boolean;
  shareCharacter: boolean;
  showRank: boolean;
  shareStreak: boolean;
  allowNudges: boolean;
}

const MOMENTS_BUCKET = 'party-moments';
const MOMENT_SIGNED_URL_SECONDS = 3600;

function throwIfPartyError(error: { message: string } | null, fallback: string): void {
  if (!error) {
    return;
  }
  const code = mapPartyRpcError(error.message);
  throw new PartyError(code, error.message || fallback);
}

function toParty(row: PartyRow): Party {
  return parseParty({
    id: row.id,
    name: row.name,
    ownerId: row.owner_id,
    goalCategory: row.goal_category,
    occasionId: row.occasion_id ?? null,
    maxMembers: row.max_members,
    weeklyGoal: row.weekly_goal,
    createdAt: row.created_at,
  });
}

function toBoardRow(row: PartyBoardRowRaw): PartyBoardRow {
  return parsePartyBoardRow({
    userId: row.user_id,
    nickname: row.nickname,
    isMe: row.is_me,
    classId: row.class_id,
    level: row.level,
    todayDone: row.today_done,
    weekActiveDays: row.week_active_days,
    weekDone: row.week_done,
    weekRank: row.week_rank,
    streakDays: row.streak_days ?? null,
    canRecoverStreak: row.can_recover_streak ?? false,
    canBeVouched: row.can_be_vouched ?? false,
    todayMomentPath: row.today_moment_path ?? null,
    todayCheerCount: row.today_cheer_count ?? 0,
    allowNudges: row.allow_nudges ?? true,
    nudgedByMeToday: row.nudged_by_me_today ?? false,
  });
}

function toOverview(row: PartyOverviewRowRaw): PartyOverview {
  return parsePartyOverview({
    name: row.name,
    goalCategory: row.goal_category,
    occasionId: row.occasion_id ?? null,
    memberCount: row.member_count,
    maxMembers: row.max_members,
    weeklyGoal: row.weekly_goal,
    teamWeekDone: row.team_week_done,
    myInviteCount: row.my_invite_count,
    isOwner: row.is_owner,
    weeklyBadgeKey: row.weekly_badge_key ?? null,
    unityToday: row.unity_today ?? false,
  });
}

function toInvite(row: PartyInviteRow): PartyInvite {
  return parsePartyInvite({
    code: row.code,
    partyId: row.party_id,
    createdBy: row.created_by,
    maxUses: row.max_uses,
    uses: row.uses,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  });
}

function toShareSettings(row: ShareSettingsRow): ShareSettings {
  return parseShareSettings({
    userId: row.user_id,
    shareToday: row.share_today,
    shareWeek: row.share_week,
    shareCharacter: row.share_character,
    showRank: row.show_rank,
    shareStreak: row.share_streak ?? true,
    allowNudges: row.allow_nudges ?? true,
    updatedAt: row.updated_at,
  });
}

function toOccasion(row: OccasionChallengeRow): OccasionChallenge {
  return parseOccasionChallenge({
    id: row.id,
    titleKey: row.title_key,
    descriptionKey: row.description_key,
    badgeKey: row.badge_key,
    suggestedMonths: row.suggested_months,
    defaultCategory: row.default_category,
    targetQuests: row.target_quests,
    minActiveDays: row.min_active_days,
    icon: row.icon,
    accentColor: row.accent_color,
  });
}

function toWeeklyBadge(row: PartyWeeklyBadgeRow): PartyWeeklyBadge {
  return parsePartyWeeklyBadge({
    partyId: row.party_id,
    partyName: row.party_name,
    weekStart: row.week_start,
    badgeKey: row.badge_key,
    occasionId: row.occasion_id,
    goalTarget: row.goal_target,
    earnedAt: row.earned_at,
  });
}

function toCollectionItem(row: SeasonalCollectionRow): SeasonalCollectionItem {
  return parseSeasonalCollectionItem({
    itemId: row.item_id,
    seasonKey: row.season_key,
    sortOrder: row.sort_order,
    titleKey: row.title_key,
    dropSource: row.drop_source,
    itemKind: row.item_kind,
    icon: row.icon,
    accentColor: row.accent_color,
    earnedDay: row.earned_day,
    earnedAt: row.earned_at,
  });
}

function toStreakStatus(row: PartyStreakStatusRow): PartyStreakStatus {
  return parsePartyStreakStatus({
    partyId: row.party_id,
    currentStreak: row.current_streak,
    bestStreak: row.best_streak,
    lastActiveDay: row.last_active_day,
    seasonKey: row.season_key,
    recoveriesLeft: row.recoveries_left,
    maxRecoveries: row.max_recoveries,
    nextRecoveryInDays: row.next_recovery_in_days,
    canRecover: row.can_recover,
    vouchedThisSeason: row.vouched_this_season,
  });
}

function toSignal(row: PartySignalRow): PartySignal {
  return parsePartySignal({
    id: row.id,
    kind: row.kind,
    emojiCode: row.emoji_code,
    fromNickname: row.from_nickname,
    toNickname: row.to_nickname,
    isForMe: row.is_for_me,
    createdAt: row.created_at,
  });
}

export async function listMyParties(): Promise<Party[]> {
  const { data, error } = await supabase
    .from('parties')
    .select('id, name, owner_id, goal_category, occasion_id, max_members, weekly_goal, created_at')
    .order('created_at', { ascending: false });

  if (error && error.message.includes('occasion_id')) {
    const fallback = await supabase
      .from('parties')
      .select('id, name, owner_id, goal_category, max_members, weekly_goal, created_at')
      .order('created_at', { ascending: false });
    throwIfPartyError(fallback.error, 'Could not load parties.');
    return (fallback.data ?? []).map((row) => toParty(row as PartyRow));
  }

  throwIfPartyError(error, 'Could not load parties.');
  return (data ?? []).map((row) => toParty(row as PartyRow));
}

export async function listPartyInvites(partyId: string): Promise<PartyInvite[]> {
  const { data, error } = await supabase
    .from('party_invites')
    .select('code, party_id, created_by, max_uses, uses, expires_at, created_at')
    .eq('party_id', partyId)
    .order('created_at', { ascending: false });
  throwIfPartyError(error, 'Could not load party invites.');
  return (data ?? []).map((row) => toInvite(row as PartyInviteRow));
}

export async function listOccasionChallenges(): Promise<OccasionChallenge[]> {
  const { data, error } = await supabase
    .from('occasion_challenges')
    .select(
      'id, title_key, description_key, badge_key, suggested_months, default_category, target_quests, min_active_days, icon, accent_color',
    )
    .eq('active', true);
  if (error) {
    return [];
  }
  return (data ?? []).map((row) => toOccasion(row as OccasionChallengeRow));
}

export async function rpcCreateParty(
  name: string,
  nickname: string,
  goalCategory: QuestCategory | null,
  weeklyGoal: number | null = null,
  occasionId: string | null = null,
): Promise<string> {
  const params =
    weeklyGoal !== null || occasionId !== null
      ? {
          p_name: name,
          p_nickname: nickname,
          p_goal_category: goalCategory,
          p_weekly_goal: weeklyGoal,
          p_occasion_id: occasionId,
        }
      : {
          p_name: name,
          p_nickname: nickname,
          p_goal_category: goalCategory,
        };
  const { data, error } = await supabase.rpc('create_party', params);
  throwIfPartyError(error, 'Could not create party.');
  const raw: unknown = data;
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new PartyError('unknown', 'Invalid party id returned.');
  }
  return raw;
}

export async function rpcCreateInvite(partyId: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_invite', {
    p_party: partyId,
  });
  throwIfPartyError(error, 'Could not create invite.');
  const raw: unknown = data;
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new PartyError('unknown', 'Invalid invite code returned.');
  }
  return raw;
}

export async function rpcJoinParty(code: string, nickname: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_party', {
    p_code: code,
    p_nickname: nickname,
  });
  throwIfPartyError(error, 'Could not join party.');
  const raw: unknown = data;
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new PartyError('unknown', 'Invalid party id returned.');
  }
  return raw;
}

export async function rpcLeaveParty(partyId: string): Promise<void> {
  const { error } = await supabase.rpc('leave_party', {
    p_party: partyId,
  });
  throwIfPartyError(error, 'Could not leave party.');
}

export async function rpcSetWeeklyGoal(
  partyId: string,
  goal: number | null,
  occasionId: string | null = null,
): Promise<void> {
  const params =
    occasionId !== null
      ? {
          p_party: partyId,
          p_goal: goal,
          p_occasion_id: occasionId,
        }
      : {
          p_party: partyId,
          p_goal: goal,
        };
  const { error } = await supabase.rpc('set_weekly_goal', params);
  throwIfPartyError(error, 'Could not set weekly goal.');
}

export async function rpcGetPartyBoard(partyId: string): Promise<PartyBoardRow[]> {
  const { data, error } = await supabase.rpc('get_party_board', {
    p_party: partyId,
  });
  throwIfPartyError(error, 'Could not load party board.');
  const raw: unknown = data;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.map((row) => toBoardRow(row as PartyBoardRowRaw));
}

export async function rpcGetPartyOverview(partyId: string): Promise<PartyOverview> {
  const { data, error } = await supabase.rpc('get_party_overview', {
    p_party: partyId,
  });
  throwIfPartyError(error, 'Could not load party overview.');
  const raw: unknown = data;
  const rows = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const first = rows[0] as PartyOverviewRowRaw | undefined;
  if (!first) {
    throw new PartyError('not_a_member', 'Party overview was empty.');
  }
  return toOverview(first);
}

export async function rpcGetMySeasonalCollection(
  seasonKey: string | null = null,
): Promise<SeasonalCollectionItem[]> {
  const { data, error } = await supabase.rpc('get_my_seasonal_collection', {
    p_season_key: seasonKey,
  });
  if (error) {
    return [];
  }
  const raw: unknown = data;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.map((row) => toCollectionItem(row as SeasonalCollectionRow));
}

export async function rpcGetMyStreakStatus(partyId: string): Promise<PartyStreakStatus | null> {
  const { data, error } = await supabase.rpc('get_my_streak_status', {
    p_party: partyId,
  });
  if (error) {
    return null;
  }
  const raw: unknown = data;
  const rows = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const first = rows[0] as PartyStreakStatusRow | undefined;
  return first ? toStreakStatus(first) : null;
}

export async function rpcRecoverMyStreak(partyId: string): Promise<number> {
  const { data, error } = await supabase.rpc('recover_my_streak', {
    p_party: partyId,
  });
  throwIfPartyError(error, 'Could not recover streak.');
  return typeof data === 'number' ? data : 0;
}

export async function rpcVouchTeammateStreak(
  partyId: string,
  targetUserId: string,
): Promise<number> {
  const { data, error } = await supabase.rpc('vouch_teammate_streak', {
    p_party: partyId,
    p_target: targetUserId,
  });
  throwIfPartyError(error, 'Could not vouch teammate streak.');
  return typeof data === 'number' ? data : 0;
}

export async function rpcSendPartyCheer(
  partyId: string,
  toUserId: string,
  emoji: CheerEmoji,
): Promise<void> {
  const { error } = await supabase.rpc('send_party_cheer', {
    p_party: partyId,
    p_to_user: toUserId,
    p_emoji: emoji,
  });
  throwIfPartyError(error, 'Could not send cheer.');
}

export async function rpcSendPartyNudge(partyId: string, toUserId: string): Promise<void> {
  const { error } = await supabase.rpc('send_party_nudge', {
    p_party: partyId,
    p_to_user: toUserId,
  });
  throwIfPartyError(error, 'Could not send nudge.');
}

export async function rpcGetPartySignals(partyId: string): Promise<PartySignal[]> {
  const { data, error } = await supabase.rpc('get_party_signals', {
    p_party: partyId,
  });
  if (error) {
    return [];
  }
  const raw: unknown = data;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.map((row) => toSignal(row as PartySignalRow));
}

export async function rpcGetPartyBadges(
  partyId: string | null = null,
): Promise<PartyWeeklyBadge[]> {
  const { data, error } = await supabase.rpc('get_party_badges', {
    p_party: partyId,
  });
  if (error) {
    return [];
  }
  const raw: unknown = data;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.map((row) => toWeeklyBadge(row as PartyWeeklyBadgeRow));
}

export async function uploadMomentObject(
  storagePath: string,
  body: Blob | ArrayBuffer,
  contentType: string,
): Promise<void> {
  const { error } = await supabase.storage.from(MOMENTS_BUCKET).upload(storagePath, body, {
    contentType,
    upsert: true,
  });
  if (error) {
    throw new PartyError('moment_upload_failed', error.message || 'Moment upload failed.');
  }
}

export async function rpcRecordPartyMoment(partyId: string, storagePath: string): Promise<string> {
  const { data, error } = await supabase.rpc('record_party_moment', {
    p_party: partyId,
    p_storage_path: storagePath,
  });
  throwIfPartyError(error, 'Could not save moment.');
  const raw: unknown = data;
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new PartyError('unknown', 'Invalid moment id returned.');
  }
  return raw;
}

export async function rpcDeletePartyMoment(partyId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_party_moment', {
    p_party: partyId,
  });
  throwIfPartyError(error, 'Could not delete moment.');
}

export async function createSignedMomentUrls(
  paths: readonly string[],
): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((path) => path.length > 0))];
  if (unique.length === 0) {
    return {};
  }

  const { data, error } = await supabase.storage
    .from(MOMENTS_BUCKET)
    .createSignedUrls(unique, MOMENT_SIGNED_URL_SECONDS);
  if (error || !data) {
    return {};
  }

  const mapped: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) {
      mapped[item.path] = item.signedUrl;
    }
  }
  return mapped;
}

export async function getShareSettings(): Promise<ShareSettings | null> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from('share_settings')
    .select(
      'user_id, share_today, share_week, share_character, show_rank, share_streak, allow_nudges, updated_at',
    )
    .eq('user_id', userId)
    .maybeSingle();

  if (error && error.message.includes('share_streak')) {
    const fallback = await supabase
      .from('share_settings')
      .select('user_id, share_today, share_week, share_character, show_rank, updated_at')
      .eq('user_id', userId)
      .maybeSingle();
    throwIfPartyError(fallback.error, 'Could not load share settings.');
    return fallback.data ? toShareSettings(fallback.data as ShareSettingsRow) : null;
  }

  throwIfPartyError(error, 'Could not load share settings.');
  return data ? toShareSettings(data as ShareSettingsRow) : null;
}

export async function saveShareSettings(input: ShareSettingsInput): Promise<ShareSettings> {
  const userId = await requireUserId();
  const payload = {
    user_id: userId,
    share_today: input.shareToday,
    share_week: input.shareWeek,
    share_character: input.shareCharacter,
    show_rank: input.showRank,
    share_streak: input.shareStreak,
    allow_nudges: input.allowNudges,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from('share_settings')
    .upsert(payload, { onConflict: 'user_id' })
    .select(
      'user_id, share_today, share_week, share_character, show_rank, share_streak, allow_nudges, updated_at',
    )
    .single();

  if (error && error.message.includes('share_streak')) {
    const fallback = await supabase
      .from('share_settings')
      .upsert(
        {
          user_id: userId,
          share_today: input.shareToday,
          share_week: input.shareWeek,
          share_character: input.shareCharacter,
          show_rank: input.showRank,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      )
      .select('user_id, share_today, share_week, share_character, show_rank, updated_at')
      .single();
    throwIfPartyError(fallback.error, 'Could not save share settings.');
    return toShareSettings(fallback.data as ShareSettingsRow);
  }

  throwIfPartyError(error, 'Could not save share settings.');
  return toShareSettings(data as ShareSettingsRow);
}

export async function insertPartyEvent(name: 'app_open' | 'board_viewed'): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase.from('app_events').insert({
    user_id: userId,
    name,
  });
  throwIfPartyError(error, 'Could not record event.');
}

export async function invokeWeeklySummaryFunction(
  metrics: PartyWeeklySummaryInput,
  language: 'en' | 'vi',
): Promise<unknown> {
  try {
    const { data, error } = await supabase.functions.invoke('party-weekly-summary', {
      body: { metrics, language },
    });
    if (error || !data || typeof data !== 'object') {
      return null;
    }
    const candidate = (data as { summary?: unknown }).summary;
    return candidate ?? null;
  } catch {
    return null;
  }
}

export async function currentPartyUserId(): Promise<string> {
  return requireUserId();
}

let pingSubscriptionSeq = 0;

export function subscribePartyPings(partyId: string, onPing: () => void): () => void {
  pingSubscriptionSeq += 1;
  const channel = supabase
    .channel(`party-pings:${partyId}:${pingSubscriptionSeq}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'party_pings',
        filter: `party_id=eq.${partyId}`,
      },
      () => {
        onPing();
      },
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
