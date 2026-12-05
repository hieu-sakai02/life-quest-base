import 'react-native-gesture-handler';
import 'react-native-reanimated';
import '@/i18n';

import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useTranslation } from 'react-i18next';

import { AppShell } from '@/components/layout/AppShell';
import { BootMessage } from '@/components/ui/BootMessage';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { bootstrapGame, resetBootstrap } from '@/game/bootstrap';
import { initAuthListener, useAuthStore } from '@/stores/authStore';
import { useSessionStore } from '@/stores/sessionStore';
import { fontAssets } from '@/theme/fonts';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.backgroundRaised,
    primary: colors.gold,
    text: colors.ivory,
    border: colors.line,
    notification: colors.gold,
  },
};

export default function RootLayout() {
  const { t } = useTranslation();
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const authReady = useAuthStore((state) => state.ready);
  const session = useAuthStore((state) => state.session);
  const [booted, setBooted] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (Platform.OS === 'web') {
      document.body.style.backgroundColor = colors.background;
    }
  }, []);

  useEffect(() => {
    void initAuthListener();
  }, []);

  useEffect(() => {
    if (!authReady || !session) {
      setBooted(false);
      setBootError(null);
      return;
    }

    let active = true;
    resetBootstrap();
    bootstrapGame()
      .then(() => {
        if (active) {
          setBooted(true);
        }
      })
      .catch(() => {
        if (!active) {
          return;
        }
        setBootError('save');
      });

    return () => {
      active = false;
    };
  }, [authReady, session, attempt]);

  const fontMessage = fontError ? t('notifications.fontsFailed') : null;
  const errorMessage = fontMessage ?? (bootError ? t('notifications.saveFailed') : null);
  const waitingAuth = fontsLoaded && authReady && !session;
  const ready = fontsLoaded && authReady && Boolean(session) && booted && !errorMessage;

  useEffect(() => {
    if (ready || errorMessage || waitingAuth) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [ready, errorMessage, waitingAuth]);

  if (errorMessage) {
    return (
      <View style={styles.boot}>
        <StatusBar style="light" />
        <BootMessage
          title={t('notifications.roadClosed')}
          message={errorMessage}
          retryLabel={t('notifications.tryAgain')}
          onRetry={
            fontMessage
              ? undefined
              : () => {
                  setBootError(null);
                  setBooted(false);
                  setAttempt((value) => value + 1);
                }
          }
          secondaryLabel={session ? t('auth.signOut') : undefined}
          onSecondary={
            session
              ? () => {
                  void useAuthStore
                    .getState()
                    .signOut()
                    .then(() => {
                      resetBootstrap();
                      useSessionStore.getState().setNeedsOnboarding(true);
                      setBootError(null);
                      setBooted(false);
                    });
                }
              : undefined
          }
        />
      </View>
    );
  }

  if (!fontsLoaded || !authReady) {
    return <View style={styles.boot} />;
  }

  if (!session) {
    return (
      <GestureHandlerRootView style={styles.root}>
        <SafeAreaProvider>
          <StatusBar style="light" />
          <AuthScreen
            onAuthenticated={() => {
              setBooted(false);
              setAttempt((value) => value + 1);
            }}
          />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  if (!ready) {
    return <View style={styles.boot} />;
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider value={navigationTheme}>
          <StatusBar style="light" />
          <AppShell>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
              }}
            >
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
              <Stack.Screen name="settings" />
              <Stack.Screen name="quest/[id]" />
              <Stack.Screen name="quest/edit" />
              <Stack.Screen name="quest/board" />
              <Stack.Screen name="campaign/battle" />
              <Stack.Screen name="character/skills" />
              <Stack.Screen name="party/index" />
              <Stack.Screen name="party/create" />
              <Stack.Screen name="party/join" />
              <Stack.Screen name="party/collection" />
            </Stack>
          </AppShell>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  boot: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
