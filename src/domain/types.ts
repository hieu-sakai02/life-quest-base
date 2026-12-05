export const CHARACTER_CLASS_IDS = ['warrior', 'mage', 'assassin', 'ranger'] as const;
export type CharacterClassId = (typeof CHARACTER_CLASS_IDS)[number];

/** Older saves may still store these. They are not offered during onboarding. */
export const LEGACY_CLASS_IDS = ['rogue', 'cleric'] as const;
export type LegacyClassId = (typeof LEGACY_CLASS_IDS)[number];

export const STORED_CLASS_IDS = [...CHARACTER_CLASS_IDS, ...LEGACY_CLASS_IDS] as const;
export type StoredClassId = (typeof STORED_CLASS_IDS)[number];

export const AVATAR_IDS = ['crest', 'wolf', 'raven', 'flame', 'moon', 'stag'] as const;
export type AvatarId = (typeof AVATAR_IDS)[number];

export const STAT_KEYS = ['strength', 'vitality', 'intelligence', 'agility', 'wisdom'] as const;
export type StatKey = (typeof STAT_KEYS)[number];

export type CharacterStats = Record<StatKey, number>;

export interface CharacterClass {
  id: CharacterClassId;
  primaryStats: readonly [StatKey, StatKey];
  skillId: string;
}

export interface Player {
  id: string;
  displayName: string;
  gold: number;
  lifetimeGoldEarned: number;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Character {
  id: string;
  playerId: string;
  name: string;
  classId: StoredClassId | null;
  avatarId: AvatarId | null;
  level: number;
  experience: number;
  unspentStatPoints: number;
  unspentSkillPoints: number;
  stats: CharacterStats;
  createdAt: string;
  updatedAt: string;
}

export const QUEST_CATEGORIES = [
  'health',
  'fitness',
  'learning',
  'work',
  'mindfulness',
  'social',
  'creative',
  'exploration',
  'home',
] as const;
export type QuestCategory = (typeof QUEST_CATEGORIES)[number];

export const QUEST_DIFFICULTIES = [
  'trivial',
  'easy',
  'normal',
  'hard',
  'epic',
  'legendary',
] as const;
export type QuestDifficulty = (typeof QUEST_DIFFICULTIES)[number];

export const QUEST_STATUSES = ['active', 'completed'] as const;
export type QuestStatus = (typeof QUEST_STATUSES)[number];

export const QUEST_TYPES = ['main', 'side', 'daily', 'weekly'] as const;
export type QuestType = (typeof QUEST_TYPES)[number];

export const QUEST_SOURCES = ['system', 'custom'] as const;
export type QuestSource = (typeof QUEST_SOURCES)[number];

export const QUEST_RECURRENCES = ['none', 'daily', 'weekly'] as const;
export type QuestRecurrence = (typeof QUEST_RECURRENCES)[number];

export interface Quest {
  id: string;
  title: string;
  description: string;
  category: QuestCategory;
  questType: QuestType;
  source: QuestSource;
  templateId: string | null;
  assignedPeriod: string | null;
  difficulty: QuestDifficulty;
  status: QuestStatus;
  parentQuestId: string | null;
  dueOn: string | null;
  recurrence: QuestRecurrence;
  required: boolean;
  experienceReward: number;
  goldReward: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  archivedAt: string | null;
}

export interface QuestOccurrence {
  id: string;
  questId: string;
  periodKey: string;
  status: QuestStatus;
  experienceReward: number;
  goldReward: number;
  createdAt: string;
  completedAt: string | null;
}

export interface PassiveExperienceShare {
  skillId: string;
  experience: number;
}

export interface QuestCompletion {
  id: string;
  questId: string;
  playerId: string;
  occurrenceId: string | null;
  /** Experience copied from the quest or occurrence when it was completed. */
  baseExperience: number;
  /** Sum of the skill shares stored on this completion. */
  bonusExperience: number;
  bonusLines: PassiveExperienceShare[];
  /** Base experience plus the passive bonus. Progression reads this field. */
  experienceAwarded: number;
  goldAwarded: number;
  completedAt: string;
  /** Quest type copied at completion. Later edits do not change it. */
  recordedQuestType: QuestType | null;
  /** Category copied at completion. Later edits do not change it. */
  recordedCategory: QuestCategory | null;
  /** Occurrence period copied at completion, when the quest is daily or weekly. */
  recordedPeriodKey: string | null;
}

export const ITEM_RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;
export type ItemRarity = (typeof ITEM_RARITIES)[number];

export const EQUIPMENT_SLOTS = ['weapon', 'armor', 'accessory'] as const;
export type EquipmentSlot = (typeof EQUIPMENT_SLOTS)[number];

export interface Item {
  id: string;
  name: string;
  description: string;
  rarity: ItemRarity;
  slot: EquipmentSlot | null;
  statBonuses: CharacterStats;
  goldValue: number;
}

export interface InventoryEntry {
  id: string;
  playerId: string;
  itemId: string;
  quantity: number;
  acquiredAt: string;
}

export interface Equipment {
  playerId: string;
  weaponItemId: string | null;
  armorItemId: string | null;
  accessoryItemId: string | null;
}

export interface PlayerInventory {
  playerId: string;
  entries: InventoryEntry[];
  equipment: Equipment;
}

export const SKILL_CATEGORIES = ['adventure', 'passive', 'active', 'stat'] as const;
export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export interface Skill {
  id: string;
  classId: CharacterClassId;
  category: SkillCategory;
  maxLevel: number;
  /** Layout cell on the branching skill tree (adventure skills ignore these). */
  gridX: number;
  gridY: number;
  /** Adventure skills unlock automatically at this character level. Null for tree skills. */
  requiredLevel: number | null;
  requiresSkillId: string | null;
  /** For stat nodes: which attribute rises per rank. */
  statKey: StatKey | null;
  /** For stat nodes: attribute points granted per rank. */
  statPerRank: number;
}

export interface CharacterSkill {
  characterId: string;
  skillId: string;
  level: number;
  unlockedAt: string;
}

export const ACHIEVEMENT_CATEGORIES = [
  'quest_completion',
  'category_mastery',
  'character_progression',
  'consistency',
  'exploration',
  'collection',
] as const;
export type AchievementCategory = (typeof ACHIEVEMENT_CATEGORIES)[number];

export type MilestoneRequirement =
  | { type: 'quests_completed'; count: number }
  | { type: 'quest_type_completed'; questType: QuestType; count: number }
  | { type: 'category_completed'; category: QuestCategory; count: number }
  | { type: 'level_reached'; level: number }
  | { type: 'points_spent'; count: number }
  | { type: 'skills_unlocked'; count: number }
  | { type: 'daily_streak'; days: number }
  | { type: 'weekly_streak'; weeks: number }
  | { type: 'exploration_completed'; count: number }
  | { type: 'exploration_distinct'; count: number }
  | { type: 'items_owned'; count: number }
  | { type: 'slots_equipped'; count: number }
  | { type: 'gold_earned'; amount: number };

export interface AchievementMilestone {
  id: string;
  requirement: MilestoneRequirement;
  reward: {
    gold: number;
    experience: number;
  };
}

export interface Achievement {
  id: string;
  category: AchievementCategory;
  icon: string;
  milestones: readonly AchievementMilestone[];
}

export interface UnlockedAchievement {
  playerId: string;
  achievementId: string;
  milestoneId: string;
  unlockedAt: string;
  goldAwarded: number;
  experienceAwarded: number;
}

export interface AchievementStreak {
  playerId: string;
  dailyStreak: number;
  dailyLastPeriod: string | null;
  weeklyStreak: number;
  weeklyLastPeriod: string | null;
}

export interface Reward {
  experience: number;
  gold: number;
  itemIds: readonly string[];
}

export const CAMPAIGN_ACTIONS = ['attack', 'skill', 'run'] as const;
export type CampaignAction = (typeof CAMPAIGN_ACTIONS)[number];

export const CAMPAIGN_BATTLE_OUTCOMES = ['ongoing', 'victory', 'defeat', 'fled'] as const;
export type CampaignBattleOutcome = (typeof CAMPAIGN_BATTLE_OUTCOMES)[number];

export interface CampaignEnemy {
  nameKey: string;
  maxHp: number;
  attack: number;
  defense: number;
}

export interface CampaignStage {
  id: string;
  chapterIndex: number;
  stageIndex: number;
  enemy: CampaignEnemy;
  experienceReward: number;
  goldReward: number;
  defeatGoldLoss: number;
  lootChance: number;
}

export interface CampaignChapter {
  index: number;
  id: string;
  stageCount: number;
  stages: readonly CampaignStage[];
}

export interface CampaignProgress {
  playerId: string;
  chapterIndex: number;
  stagesCleared: number;
  updatedAt: string;
}

export interface CampaignCombatant {
  nameKey: string;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  attack: number;
  magic: number;
  defense: number;
  agility: number;
}

export interface CampaignBattleState {
  chapterIndex: number;
  stageIndex: number;
  stageId: string;
  player: CampaignCombatant;
  enemy: CampaignCombatant;
  outcome: CampaignBattleOutcome;
  log: readonly string[];
  turn: number;
}

export interface CampaignBattleRewards {
  experience: number;
  gold: number;
  lootItemId: string | null;
  goldLost: number;
}
export const PARTY_ROLES = ['owner', 'member'] as const;
export type PartyRole = (typeof PARTY_ROLES)[number];

export const CHEER_EMOJIS = ['clap', 'fire', 'star'] as const;
export type CheerEmoji = (typeof CHEER_EMOJIS)[number];

export const SEASONAL_DROP_SOURCES = ['daily', 'unity', 'weekly'] as const;
export type SeasonalDropSource = (typeof SEASONAL_DROP_SOURCES)[number];

export const SEASONAL_ITEM_KINDS = ['frame', 'badge', 'theme'] as const;
export type SeasonalItemKind = (typeof SEASONAL_ITEM_KINDS)[number];

export const PARTY_SIGNAL_KINDS = ['cheer', 'nudge', 'vouch'] as const;
export type PartySignalKind = (typeof PARTY_SIGNAL_KINDS)[number];

export interface Party {
  id: string;
  name: string;
  ownerId: string;
  goalCategory: QuestCategory | null;
  occasionId: string | null;
  maxMembers: number;
  weeklyGoal: number | null;
  createdAt: string;
}

export interface PartyMember {
  partyId: string;
  userId: string;
  nickname: string;
  role: PartyRole;
  invitedBy: string | null;
  joinedAt: string;
}

export interface PartyBoardRow {
  userId: string;
  nickname: string;
  isMe: boolean;
  classId: StoredClassId | null;
  level: number | null;
  todayDone: number | null;
  weekActiveDays: number | null;
  weekDone: number | null;
  weekRank: number | null;
  streakDays: number | null;
  canRecoverStreak: boolean;
  canBeVouched: boolean;
  todayMomentPath: string | null;
  todayCheerCount: number;
  allowNudges: boolean;
  nudgedByMeToday: boolean;
}

export interface PartyOverview {
  name: string;
  goalCategory: QuestCategory | null;
  occasionId: string | null;
  memberCount: number;
  maxMembers: number;
  weeklyGoal: number | null;
  teamWeekDone: number;
  myInviteCount: number;
  isOwner: boolean;
  weeklyBadgeKey: string | null;
  unityToday: boolean;
}

export interface ShareSettings {
  userId: string;
  shareToday: boolean;
  shareWeek: boolean;
  shareCharacter: boolean;
  showRank: boolean;
  shareStreak: boolean;
  allowNudges: boolean;
  updatedAt: string;
}

export interface PartyInvite {
  code: string;
  partyId: string;
  createdBy: string;
  maxUses: number;
  uses: number;
  expiresAt: string;
  createdAt: string;
}

export interface OccasionChallenge {
  id: string;
  titleKey: string;
  descriptionKey: string;
  badgeKey: string;
  suggestedMonths: readonly number[];
  defaultCategory: QuestCategory | null;
  targetQuests: number;
  minActiveDays: number;
  icon: string;
  accentColor: string;
}

export interface PartyWeeklyBadge {
  partyId: string;
  partyName: string;
  weekStart: string;
  badgeKey: string;
  occasionId: string | null;
  goalTarget: number;
  earnedAt: string;
}

export interface SeasonalCollectionItem {
  itemId: string;
  seasonKey: string;
  sortOrder: number;
  titleKey: string;
  dropSource: SeasonalDropSource;
  itemKind: SeasonalItemKind;
  icon: string;
  accentColor: string;
  earnedDay: string | null;
  earnedAt: string | null;
}

export interface PartyStreakStatus {
  partyId: string;
  currentStreak: number;
  bestStreak: number;
  lastActiveDay: string | null;
  seasonKey: string;
  recoveriesLeft: number;
  maxRecoveries: number;
  nextRecoveryInDays: number;
  canRecover: boolean;
  vouchedThisSeason: boolean;
}

export interface PartySignal {
  id: number;
  kind: PartySignalKind;
  emojiCode: CheerEmoji | null;
  fromNickname: string;
  toNickname: string;
  isForMe: boolean;
  createdAt: string;
}

export interface PartyWeeklySummary {
  text: string;
  source: 'ai' | 'template';
  generatedAt: string;
}
