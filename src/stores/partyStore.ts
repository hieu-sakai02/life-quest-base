import { create } from 'zustand';

import type { PartyErrorCode } from '@/domain/services/partyService';
import type {
  OccasionChallenge,
  Party,
  PartyBoardRow,
  PartyInvite,
  PartyOverview,
  PartySignal,
  PartyStreakStatus,
  PartyWeeklyBadge,
  PartyWeeklySummary,
  SeasonalCollectionItem,
  ShareSettings,
} from '@/domain/types';

interface ActivePartySnapshot {
  partyId: string;
  overview: PartyOverview;
  board: PartyBoardRow[];
  invites: PartyInvite[];
  signals: PartySignal[];
  badges: PartyWeeklyBadge[];
  streakStatus: PartyStreakStatus | null;
  momentUrls: Record<string, string>;
}

interface PartyState {
  parties: Party[];
  activePartyId: string | null;
  overview: PartyOverview | null;
  board: PartyBoardRow[];
  invites: PartyInvite[];
  shareSettings: ShareSettings | null;
  occasions: OccasionChallenge[];
  signals: PartySignal[];
  badges: PartyWeeklyBadge[];
  myBadges: PartyWeeklyBadge[];
  collection: SeasonalCollectionItem[];
  streakStatus: PartyStreakStatus | null;
  momentUrls: Record<string, string>;
  weeklySummary: PartyWeeklySummary | null;
  loading: boolean;
  errorCode: PartyErrorCode | null;
  setParties: (parties: Party[]) => void;
  setActivePartyId: (partyId: string | null) => void;
  setActivePartyData: (snapshot: ActivePartySnapshot) => void;
  setShareSettings: (settings: ShareSettings | null) => void;
  setOccasions: (occasions: OccasionChallenge[]) => void;
  setCollection: (items: SeasonalCollectionItem[]) => void;
  setMyBadges: (badges: PartyWeeklyBadge[]) => void;
  setWeeklySummary: (summary: PartyWeeklySummary | null) => void;
  setLoading: (loading: boolean) => void;
  setErrorCode: (errorCode: PartyErrorCode | null) => void;
  reset: () => void;
}

const initialState = {
  parties: [] as Party[],
  activePartyId: null as string | null,
  overview: null as PartyOverview | null,
  board: [] as PartyBoardRow[],
  invites: [] as PartyInvite[],
  shareSettings: null as ShareSettings | null,
  occasions: [] as OccasionChallenge[],
  signals: [] as PartySignal[],
  badges: [] as PartyWeeklyBadge[],
  myBadges: [] as PartyWeeklyBadge[],
  collection: [] as SeasonalCollectionItem[],
  streakStatus: null as PartyStreakStatus | null,
  momentUrls: {} as Record<string, string>,
  weeklySummary: null as PartyWeeklySummary | null,
  loading: false,
  errorCode: null as PartyErrorCode | null,
};

export const usePartyStore = create<PartyState>((set) => ({
  ...initialState,
  setParties: (parties) => set({ parties }),
  setActivePartyId: (activePartyId) => set({ activePartyId }),
  setActivePartyData: (snapshot) =>
    set({
      activePartyId: snapshot.partyId,
      overview: snapshot.overview,
      board: snapshot.board,
      invites: snapshot.invites,
      signals: snapshot.signals,
      badges: snapshot.badges,
      streakStatus: snapshot.streakStatus,
      momentUrls: snapshot.momentUrls,
      errorCode: null,
    }),
  setShareSettings: (shareSettings) => set({ shareSettings }),
  setOccasions: (occasions) => set({ occasions }),
  setCollection: (collection) => set({ collection }),
  setMyBadges: (myBadges) => set({ myBadges }),
  setWeeklySummary: (weeklySummary) => set({ weeklySummary }),
  setLoading: (loading) => set({ loading }),
  setErrorCode: (errorCode) => set({ errorCode }),
  reset: () => set(initialState),
}));
