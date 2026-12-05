import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { supabase } from '@/data/supabase/client';
import { LanguageToggleLink } from '@/features/settings/LanguageToggleLink';
import { useLayoutMode } from '@/layout/useLayoutMode';
import { colors, layout, spacing } from '@/theme';

type Mode = 'signIn' | 'signUp';

export function AuthScreen({ onAuthenticated }: { onAuthenticated: () => void }) {
  const { t } = useTranslation();
  const { mode: layoutMode } = useLayoutMode();
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    setInfo(null);
    const trimmed = email.trim();
    if (!trimmed || password.length < 6) {
      setError(t('auth.invalidCredentials'));
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signIn') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmed,
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        onAuthenticated();
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: trimmed,
        password,
      });
      if (signUpError) {
        const already =
          /already|registered|exists/i.test(signUpError.message) ||
          signUpError.code === 'user_already_exists';
        setError(already ? t('auth.accountExists') : signUpError.message);
        if (already) {
          setMode('signIn');
        }
        return;
      }
      if (data.session) {
        onAuthenticated();
        return;
      }

      // Duplicate emails often return no session (and empty identities). Detect without staying signed in.
      const emptyIdentities = !data.user?.identities?.length;
      const { data: signedIn } = await supabase.auth.signInWithPassword({
        email: trimmed,
        password,
      });
      if (signedIn.session) {
        await supabase.auth.signOut();
        setError(t('auth.accountExists'));
        setMode('signIn');
        return;
      }
      if (emptyIdentities || data.user) {
        setError(t('auth.accountExists'));
        setMode('signIn');
        return;
      }
      setInfo(t('auth.checkEmail'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      width="form"
      topBar={
        <View style={[styles.topBar, layoutMode === 'mobile' ? styles.topBarMobile : null]}>
          <LanguageToggleLink />
        </View>
      }
    >
      <View style={styles.hero}>
        <AppText variant="display">LifeQuest</AppText>
        <AppText variant="body" color={colors.parchment}>
          {t(mode === 'signIn' ? 'auth.signInBody' : 'auth.signUpBody')}
        </AppText>
      </View>

      <Panel>
        <TextField
          autoCapitalize="none"
          keyboardType="email-address"
          label={t('auth.email')}
          onChangeText={setEmail}
          placeholder={t('auth.emailPlaceholder')}
          value={email}
        />
        <TextField
          autoCapitalize="none"
          label={t('auth.password')}
          onChangeText={setPassword}
          placeholder={t('auth.passwordPlaceholder')}
          secureTextEntry
          value={password}
        />
        {error ? (
          <AppText variant="caption" color={colors.danger}>
            {error}
          </AppText>
        ) : null}
        {info ? (
          <AppText variant="caption" color={colors.sage}>
            {info}
          </AppText>
        ) : null}
        <Button
          label={busy ? t('auth.working') : t(mode === 'signIn' ? 'auth.signIn' : 'auth.signUp')}
          onPress={() => {
            void submit();
          }}
        />
        <Button
          label={t(mode === 'signIn' ? 'auth.needAccount' : 'auth.haveAccount')}
          tone="secondary"
          onPress={() => {
            setMode(mode === 'signIn' ? 'signUp' : 'signIn');
            setError(null);
            setInfo(null);
          }}
        />
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
  },
  topBarMobile: {
    paddingHorizontal: spacing.lg,
  },
  hero: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
});
