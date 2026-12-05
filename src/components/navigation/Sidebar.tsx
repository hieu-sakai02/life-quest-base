import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { colors, layout, spacing } from '@/theme';

const ICONS = {
  home: { idle: 'home-outline', current: 'home' },
  book: { idle: 'book-outline', current: 'book' },
  map: { idle: 'map-outline', current: 'map' },
  shield: { idle: 'shield-outline', current: 'shield' },
  diamond: { idle: 'diamond-outline', current: 'diamond' },
  flag: { idle: 'flag-outline', current: 'flag' },
  people: { idle: 'people-outline', current: 'people' },
} as const satisfies Record<string, { idle: keyof typeof Ionicons.glyphMap; current: keyof typeof Ionicons.glyphMap }>;

const DESTINATIONS = [
  { href: '/', label: 'navigation.home', icon: 'home' },
  { href: '/quests', label: 'navigation.quests', icon: 'book' },
  { href: '/campaign', label: 'navigation.campaign', icon: 'map' },
  { href: '/character', label: 'navigation.character', icon: 'shield' },
  { href: '/rewards', label: 'navigation.rewards', icon: 'diamond' },
  { href: '/progress', label: 'navigation.progress', icon: 'flag' },
  { href: '/party', label: 'navigation.party', icon: 'people' },
] as const;

function isCurrent(pathname: string, href: string): boolean {
  if (href === '/') {
    return pathname === '/' || pathname === '';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const settingsCurrent = isCurrent(pathname, '/settings');

  return (
    <SafeAreaView edges={['top', 'left', 'bottom']} style={styles.safe}>
      <View style={styles.brand}>
        <AppText variant="label">{t('home.eyebrow')}</AppText>
        <AppText variant="heading" color={colors.goldBright} style={styles.brandTitle}>
          LifeQuest
        </AppText>
      </View>
      <View style={styles.nav}>
        {DESTINATIONS.map((item) => {
          const current = isCurrent(pathname, item.href);
          const color = current ? colors.goldBright : colors.parchmentDim;
          return (
            <Pressable
              key={item.href}
              accessibilityRole="button"
              accessibilityState={{ selected: current }}
              accessibilityLabel={t(item.label)}
              onPress={() => {
                router.push(item.href);
              }}
              style={({ pressed }) => [styles.item, current ? styles.itemCurrent : null, pressed ? styles.itemPressed : null]}
            >
              <Ionicons
                name={current ? ICONS[item.icon].current : ICONS[item.icon].idle}
                size={18}
                color={color}
              />
              <AppText variant="heading" color={color} style={styles.itemLabel}>
                {t(item.label)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: settingsCurrent }}
        accessibilityLabel={t('navigation.settings')}
        onPress={() => {
          router.push('/settings');
        }}
        style={({ pressed }) => [
          styles.item,
          settingsCurrent ? styles.itemCurrent : null,
          pressed ? styles.itemPressed : null,
        ]}
      >
        <Ionicons
          name={settingsCurrent ? 'settings' : 'settings-outline'}
          size={18}
          color={settingsCurrent ? colors.goldBright : colors.parchmentDim}
        />
        <AppText
          variant="heading"
          color={settingsCurrent ? colors.goldBright : colors.parchmentDim}
          style={styles.itemLabel}
        >
          {t('navigation.settings')}
        </AppText>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    width: layout.sidebarWidth,
    backgroundColor: colors.backgroundRaised,
    borderRightWidth: 1,
    borderRightColor: colors.line,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
  },
  brand: {
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    marginBottom: spacing.md,
  },
  brandTitle: {
    letterSpacing: 0.8,
  },
  nav: {
    flex: 1,
    gap: spacing.xs,
  },
  item: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: 2,
  },
  itemCurrent: {
    backgroundColor: colors.surface,
  },
  itemPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  itemLabel: {
    flex: 1,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.2,
    textTransform: 'none',
  },
});
