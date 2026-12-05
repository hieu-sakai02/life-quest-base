import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from 'expo-camera';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Button,
  InlineFeedback,
  Panel,
  Screen,
  ScreenHeader,
} from '@/components/ui';
import { TextField } from '@/components/ui/TextField';
import { extractInviteCode, PartyError } from '@/domain/services/partyService';
import { joinPartyByCode } from '@/game/commands/party';
import { usePlayerStore } from '@/stores/playerStore';
import { useSessionStore } from '@/stores/sessionStore';
import { colors, radius, spacing } from '@/theme';

export function JoinPartyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const character = usePlayerStore((state) => state.character);
  const needsOnboarding = useSessionStore((state) => state.needsOnboarding);
  const [permission, requestPermission] = useCameraPermissions();
  // Invite links and QR codes open /party/join?code=XXXX: fill the code in for the player.
  const params = useLocalSearchParams<{ code?: string | string[] }>();
  const rawLinkedCode = Array.isArray(params.code) ? params.code[0] : params.code;
  const linkedCode = rawLinkedCode ? extractInviteCode(rawLinkedCode) : '';

  const [code, setCode] = useState(linkedCode);
  const [nickname, setNickname] = useState(character?.name ?? '');
  const [scanning, setScanning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canScanQr = Platform.OS !== 'web';

  useEffect(() => {
    if (linkedCode.length > 0) {
      setCode(linkedCode);
    }
  }, [linkedCode]);

  useEffect(() => {
    if (character?.name) {
      setNickname((current) => (current.trim().length === 0 ? character.name : current));
    }
  }, [character?.name]);

  if (needsOnboarding) {
    return (
      <Redirect
        href={
          linkedCode
            ? { pathname: '/onboarding', params: { inviteCode: linkedCode } }
            : '/onboarding'
        }
      />
    );
  }

  const handleToggleScan = async () => {
    setError(null);
    if (scanning) {
      setScanning(false);
      return;
    }
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        setError(t('party.joinForm.cameraDenied'));
        return;
      }
    }
    setScanning(true);
  };

  const handleBarcodeScanned = (result: BarcodeScanningResult) => {
    const cleaned = extractInviteCode(result.data);
    if (cleaned.length > 0) {
      setCode(cleaned);
      setScanning(false);
      setError(null);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await joinPartyByCode({ code, nickname });
      router.replace('/party');
    } catch (err: unknown) {
      if (err instanceof PartyError) {
        setError(t(`party.errors.${err.code}`));
      } else {
        setError(t('party.errors.unknown'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        eyebrow={t('party.eyebrow')}
        title={t('party.joinForm.title')}
        subtitle={t('party.joinForm.subtitle')}
      />

      <Panel>
        <TextField
          label={t('party.joinForm.codeLabel')}
          value={code}
          onChangeText={(value) => {
            setCode(value.toUpperCase());
          }}
          placeholder={t('party.joinForm.codePlaceholder')}
          autoCapitalize="characters"
        />

        {canScanQr ? (
          <View style={styles.scanSection}>
            <Button
              tone="secondary"
              label={scanning ? t('party.joinForm.stopScan') : t('party.joinForm.scanQr')}
              onPress={() => {
                void handleToggleScan();
              }}
            />
            {scanning ? (
              <View style={styles.cameraBox}>
                <CameraView
                  style={styles.camera}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={handleBarcodeScanned}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        <TextField
          label={t('party.joinForm.nicknameLabel')}
          value={nickname}
          onChangeText={setNickname}
          placeholder={t('party.joinForm.nicknamePlaceholder')}
        />

        <InlineFeedback message={error} tone="danger" />

        <View style={styles.actions}>
          <Button
            label={submitting ? t('party.joinForm.submitting') : t('party.joinForm.submit')}
            disabled={submitting}
            onPress={() => {
              void handleSubmit();
            }}
          />
          <Button
            tone="secondary"
            label={t('onboarding.back')}
            disabled={submitting}
            onPress={() => {
              // Opened straight from an invite link there is no screen to go back to.
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/party');
              }
            }}
          />
        </View>
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scanSection: {
    gap: spacing.sm,
  },
  cameraBox: {
    height: 240,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: colors.background,
  },
  camera: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});