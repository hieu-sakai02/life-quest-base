import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState, type AppStateStatus, Platform } from 'react-native';

import { refreshParty, watchPartyPings } from '@/game/commands/party';

const PING_DEBOUNCE_MS = 400;
export const PARTY_FALLBACK_POLL_MS = 20_000;

function isAppVisible(appState: string | null | undefined = AppState.currentState): boolean {
  if (Platform.OS === 'web') {
    return typeof document === 'undefined' || document.visibilityState === 'visible';
  }
  return appState === 'active';
}

export function usePartyRealtime(partyId: string | null): void {
  useFocusEffect(
    useCallback(() => {
      if (!partyId) {
        return undefined;
      }

      let timer: ReturnType<typeof setTimeout> | null = null;

      const unsubscribe = watchPartyPings(partyId, () => {
        if (timer) {
          clearTimeout(timer);
        }
        timer = setTimeout(() => {
          timer = null;
          void refreshParty(partyId).catch(() => undefined);
        }, PING_DEBOUNCE_MS);
      });

      return () => {
        if (timer) {
          clearTimeout(timer);
        }
        unsubscribe();
      };
    }, [partyId]),
  );
}

/**
 * Fallback polling while PartyScreen is focused and the app is visible.
 * Calls the `refreshParty` command every 20 seconds and stops on blur/unmount
 * or while the app/tab is hidden in the background.
 */
export function usePartyFallbackPolling(partyId: string | null): void {
  useFocusEffect(
    useCallback(() => {
      if (!partyId) {
        return undefined;
      }

      let cancelled = false;
      let inFlight = false;
      let currentState: string | null | undefined = AppState.currentState;
      let intervalId: ReturnType<typeof setInterval> | null = null;

      const stopPolling = () => {
        if (intervalId !== null) {
          clearInterval(intervalId);
          intervalId = null;
        }
      };

      const startPolling = () => {
        if (cancelled || intervalId !== null || !isAppVisible(currentState)) {
          return;
        }
        intervalId = setInterval(() => {
          if (cancelled || inFlight || !isAppVisible(currentState)) {
            return;
          }
          inFlight = true;
          void refreshParty(partyId)
            .catch(() => undefined)
            .finally(() => {
              inFlight = false;
            });
        }, PARTY_FALLBACK_POLL_MS);
      };

      const handleAppStateChange = (nextState: AppStateStatus) => {
        currentState = nextState;
        if (isAppVisible(nextState)) {
          startPolling();
        } else {
          stopPolling();
        }
      };

      const appStateSub = AppState.addEventListener('change', handleAppStateChange);

      const handleVisibilityChange = () => {
        if (isAppVisible(currentState)) {
          startPolling();
        } else {
          stopPolling();
        }
      };

      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', handleVisibilityChange);
      }

      if (isAppVisible(currentState)) {
        startPolling();
      }

      return () => {
        cancelled = true;
        stopPolling();
        appStateSub.remove();
        if (Platform.OS === 'web' && typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', handleVisibilityChange);
        }
      };
    }, [partyId]),
  );
}
