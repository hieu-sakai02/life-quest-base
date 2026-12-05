import { Ionicons } from '@expo/vector-icons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { CharacterMark } from '@/components/character/CharacterMark';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { CHARACTER_CLASSES } from '@/domain/catalog/classes';
import { DomainError } from '@/domain/errors';
import { CLASS_PRIMARY_STAT_BONUS } from '@/domain/rules';
import { validateCharacterName } from '@/domain/services/characterService';
import { extractInviteCode } from '@/domain/services/partyService';
import { AVATAR_IDS, type AvatarId, type CharacterClassId } from '@/domain/types';
import { PersistenceError } from '@/data/errors';
import { createCharacter } from '@/game/commands/createCharacter';
import { useLayoutMode } from '@/layout/useLayoutMode';
import { useSessionStore } from '@/stores/sessionStore';
import { colors, spacing } from '@/theme';

const STEPS = ['welcome', 'identity', 'class', 'confirm'] as const;
type Step = (typeof STEPS)[number];

const CLASS_ICONS = {
  warrior: 'shield',
  mage: 'book',
  assassin: 'flash',
  ranger: 'compass',
} as const satisfies Record<CharacterClassId, keyof typeof Ionicons.glyphMap>;

const AVATAR_ICONS = {
  crest: 'ribbon',
  wolf: 'paw',
  raven: 'eye',
  flame: 'flame',
  moon: 'moon',
  stag: 'leaf',
} as const satisfies Record<AvatarId, keyof typeof Ionicons.glyphMap>;

export function OnboardingScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ inviteCode?: string | string[] }>();
  const rawInviteCode = Array.isArray(params.inviteCode) ? params.inviteCode[0] : params.inviteCode;
  const pendingInviteCode = rawInviteCode ? extractInviteCode(rawInviteCode) : '';
  const { mode } = useLayoutMode();
  const needsOnboarding = useSessionStore((state) => state.needsOnboarding);
  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [avatarId, setAvatarId] = useState<AvatarId | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [classId, setClassId] = useState<CharacterClassId | null>(null);
  const [classError, setClassError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const postOnboardingHref = pendingInviteCode
    ? ({ pathname: '/party/join', params: { code: pendingInviteCode } } as const)
    : ('/' as const);

  if (!needsOnboarding) {
    return <Redirect href={postOnboardingHref} />;
  }

  const stepIndex = STEPS.indexOf(step);
  const selectedClass = CHARACTER_CLASSES.find((entry) => entry.id === classId) ?? null;

  const goNext = () => {
    if (step === 'welcome') {
      setStep('identity');
      return;
    }
    if (step === 'identity') {
      const code = validateCharacterName(name);
      const missingAvatar = avatarId === null;
      setNameError(code ? t(`validation.${code}`) : null);
      setAvatarError(missingAvatar ? t('validation.avatarRequired') : null);
      if (code || missingAvatar) {
        return;
      }
      setStep('class');
      return;
    }
    if (step === 'class') {
      if (!classId) {
        setClassError(t('validation.classRequired'));
        return;
      }
      setClassError(null);
      setStep('confirm');
    }
  };

  const confirm = () => {
    if (!classId || !avatarId || saving) {
      return;
    }
    setSaving(true);
    setSubmitError(null);
    createCharacter({ name, classId, avatarId })
      .then(() => {
        router.replace(postOnboardingHref);
      })
      .catch((error: unknown) => {
        if (error instanceof DomainError) {
          setSubmitError(t(`validation.${error.message}`, { defaultValue: t('notifications.saveFailed') }));
          return;
        }
        if (error instanceof PersistenceError && error.message === 'save_exists') {
          setSubmitError(t('notifications.saveExists'));
          return;
        }
        setSubmitError(t('notifications.saveFailed'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  return (
    <Screen width="form">
      <View style={styles.steps} accessibilityRole="tablist">
        {STEPS.map((item, index) => {
          const current = item === step;
          const done = index < stepIndex;
          return (
            <AppText
              key={item}
              variant="label"
              color={current ? colors.goldBright : done ? colors.parchmentDim : colors.faint}
              style={styles.stepLabel}
            >
              {t(`onboarding.steps.${item}`)}
            </AppText>
          );
        })}
      </View>

      {step === 'welcome' ? (
        <Panel>
          <AppText variant="title">{t('onboarding.welcomeTitle')}</AppText>
          <AppText variant="body">{t('onboarding.welcomeBody')}</AppText>
        </Panel>
      ) : null}

      {step === 'identity' ? (
        <Panel>
          <AppText variant="title">{t('onboarding.identityTitle')}</AppText>
          <AppText variant="body">{t('onboarding.identityBody')}</AppText>
          <TextField
            label={t('onboarding.nameLabel')}
            value={name}
            placeholder={t('onboarding.namePlaceholder')}
            error={nameError}
            onChangeText={(value) => {
              setName(value);
              setNameError(null);
            }}
          />
          <AppText variant="label">{t('onboarding.avatarLabel')}</AppText>
          <View style={styles.choices}>
            {AVATAR_IDS.map((id) => {
              const selected = avatarId === id;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={t(`avatars.${id}`)}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setAvatarId(id);
                    setAvatarError(null);
                  }}
                  style={[styles.avatar, selected ? styles.selected : null]}
                >
                  <Ionicons name={AVATAR_ICONS[id]} size={22} color={selected ? colors.ink : colors.goldBright} />
                  <AppText variant="caption" color={selected ? colors.ink : colors.parchmentDim}>
                    {t(`avatars.${id}`)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          {avatarError ? (
            <AppText variant="caption" color={colors.danger}>
              {avatarError}
            </AppText>
          ) : null}
          <View style={styles.preview}>
            <AppText variant="label">{t('onboarding.preview')}</AppText>
            <View style={styles.previewRow}>
              <CharacterMark avatarId={avatarId} name={name.trim() || t('onboarding.namePlaceholder')} />
              <AppText variant="heading">{name.trim() || t('onboarding.namePlaceholder')}</AppText>
            </View>
          </View>
        </Panel>
      ) : null}

      {step === 'class' ? (
        <Panel>
          <AppText variant="title">{t('onboarding.classTitle')}</AppText>
          <AppText variant="body">{t('onboarding.classBody')}</AppText>
          <View style={styles.classes}>
            {CHARACTER_CLASSES.map((entry) => {
              const selected = classId === entry.id;
              return (
                <Pressable
                  key={entry.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setClassId(entry.id);
                    setClassError(null);
                  }}
                  style={[
                    styles.classCard,
                    mode === 'mobile' ? styles.classCardFull : styles.classCardHalf,
                    selected ? styles.selectedCard : null,
                  ]}
                >
                  <Ionicons name={CLASS_ICONS[entry.id]} size={22} color={colors.goldBright} />
                  <AppText variant="heading">{t(`classes.${entry.id}.name`)}</AppText>
                  <AppText variant="caption">{t(`classes.${entry.id}.description`)}</AppText>
                  <AppText variant="caption">
                    {t('onboarding.primary')}: {entry.primaryStats.map((stat) => t(`stats.abbr.${stat}`)).join(' · ')}
                  </AppText>
                  <AppText variant="caption">
                    {t('onboarding.bonus', { value: CLASS_PRIMARY_STAT_BONUS })}
                  </AppText>
                  <AppText variant="caption">
                    {t('onboarding.startingSkill')}: {t(`classes.${entry.id}.skillName`)}
                  </AppText>
                  <AppText variant="caption" color={colors.goldBright}>
                    {t('onboarding.xpFocus')}: {t(`classes.${entry.id}.xpFocus`)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          {classError ? (
            <AppText variant="caption" color={colors.danger}>
              {classError}
            </AppText>
          ) : null}
        </Panel>
      ) : null}

      {step === 'confirm' && selectedClass && avatarId ? (
        <Panel>
          <AppText variant="title">{t('onboarding.confirmTitle')}</AppText>
          <AppText variant="body">{t('onboarding.confirmBody')}</AppText>
          <View style={styles.previewRow}>
            <CharacterMark avatarId={avatarId} name={name.trim()} />
            <View style={styles.summary}>
              <AppText variant="heading">{name.trim()}</AppText>
              <AppText variant="caption">{t(`classes.${selectedClass.id}.name`)}</AppText>
              <AppText variant="caption">{t(`avatars.${avatarId}`)}</AppText>
              <AppText variant="caption">
                {selectedClass.primaryStats.map((stat) => t(`stats.abbr.${stat}`)).join(' · ')}
              </AppText>
              <AppText variant="caption">
                {t(`classes.${selectedClass.id}.skillName`)} —{' '}
                {t(`classes.${selectedClass.id}.skillDescription`)}
              </AppText>
              <AppText variant="caption" color={colors.goldBright}>
                {t('onboarding.xpFocus')}: {t(`classes.${selectedClass.id}.xpFocus`)}
              </AppText>
            </View>
          </View>
          {submitError ? (
            <AppText variant="caption" color={colors.danger}>
              {submitError}
            </AppText>
          ) : null}
        </Panel>
      ) : null}

      <View style={styles.actions}>
        {step !== 'welcome' ? (
          <Button
            label={t('onboarding.back')}
            tone="secondary"
            disabled={saving}
            onPress={() => {
              const previous = STEPS[stepIndex - 1];
              if (previous) {
                setStep(previous);
              }
            }}
          />
        ) : null}
        {step === 'confirm' ? (
          <Button
            label={saving ? t('onboarding.creating') : t('onboarding.create')}
            disabled={saving}
            onPress={confirm}
          />
        ) : (
          <Button label={t('onboarding.continue')} onPress={goNext} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  steps: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  stepLabel: {
    letterSpacing: 0.6,
  },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  avatar: {
    width: 104,
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.sm,
  },
  selected: {
    backgroundColor: colors.gold,
    borderColor: colors.gold,
  },
  preview: {
    gap: spacing.sm,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  summary: {
    flex: 1,
    gap: spacing.xs,
  },
  classes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  classCard: {
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
    minWidth: 0,
  },
  classCardFull: {
    width: '100%',
  },
  classCardHalf: {
    width: '48%',
    flexGrow: 1,
  },
  selectedCard: {
    borderColor: colors.gold,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
