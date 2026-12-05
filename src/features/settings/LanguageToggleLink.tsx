import { Ionicons } from '@expo/vector-icons';
import type { CSSProperties, MouseEvent } from 'react';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/ui/AppText';
import { setAppLanguage } from '@/i18n';
import type { AppLanguage } from '@/i18n/languages';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fonts, radius, spacing } from '@/theme';

const webLinkBaseStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  minHeight: 36,
  padding: `${spacing.xs}px ${spacing.md}px`,
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: colors.line,
  borderRadius: radius.xs,
  backgroundColor: colors.surfaceMuted,
  textDecoration: 'none',
  cursor: 'pointer',
  fontFamily: fonts.label,
  fontSize: 13,
  lineHeight: '18px',
  letterSpacing: 0.2,
  userSelect: 'none',
  transition: 'border-color 120ms ease, opacity 120ms ease',
};

const webSeparatorStyle: CSSProperties = {
  color: colors.faint,
};

export function LanguageToggleLink() {
  const { t } = useTranslation();
  const language = useSettingsStore((state) => state.language);
  const [pending, setPending] = useState(false);
  const [hovered, setHovered] = useState(false);

  const nextLanguage: AppLanguage = language === 'vi' ? 'en' : 'vi';
  const nextLabel = nextLanguage === 'vi' ? t('settings.vietnamese') : t('settings.english');
  const accessibilityLabel = t('settings.switchLanguage', { language: nextLabel });

  const toggle = () => {
    if (pending) {
      return;
    }
    setPending(true);
    void setAppLanguage(nextLanguage)
      .catch(() => undefined)
      .finally(() => {
        setPending(false);
      });
  };

  if (Platform.OS === 'web') {
    const linkStyle: CSSProperties = {
      ...webLinkBaseStyle,
      borderColor: hovered ? colors.gold : colors.line,
      opacity: pending ? 0.6 : 1,
    };

    const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      toggle();
    };

    return (
      <a
        href="#language"
        aria-label={accessibilityLabel}
        title={accessibilityLabel}
        onClick={handleClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={linkStyle}
      >
        <Ionicons name="globe-outline" size={14} color={colors.gold} />
        <span style={{ color: language === 'vi' ? colors.goldBright : colors.muted }}>
          {t('settings.vietnamese')}
        </span>
        <span aria-hidden="true" style={webSeparatorStyle}>
          /
        </span>
        <span style={{ color: language === 'en' ? colors.goldBright : colors.muted }}>
          {t('settings.english')}
        </span>
      </a>
    );
  }

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: pending }}
      onPress={toggle}
      style={({ pressed }) => [styles.link, pressed || pending ? styles.pressed : null]}
    >
      <Ionicons name="globe-outline" size={14} color={colors.gold} />
      <AppText
        variant="caption"
        color={language === 'vi' ? colors.goldBright : colors.muted}
        style={styles.text}
      >
        {t('settings.vietnamese')}
      </AppText>
      <AppText variant="caption" color={colors.faint} style={styles.text}>
        /
      </AppText>
      <AppText
        variant="caption"
        color={language === 'en' ? colors.goldBright : colors.muted}
        style={styles.text}
      >
        {t('settings.english')}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceMuted,
  },
  text: {
    fontFamily: fonts.label,
    fontSize: 13,
    lineHeight: 18,
  },
  pressed: {
    opacity: 0.72,
  },
});
