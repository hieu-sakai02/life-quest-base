import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LevelUpBanner } from '@/components/character/LevelUpBanner';
import { SkillUnlockBanner } from '@/components/character/SkillUnlockBanner';
import { useLayoutMode } from '@/layout/useLayoutMode';
import { colors, layout, spacing } from '@/theme';

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  width?: 'page' | 'form';
  topBar?: ReactNode;
}

export function Screen({ children, scroll = true, width = 'page', topBar }: ScreenProps) {
  const { mode } = useLayoutMode();
  const maxWidth =
    width === 'form'
      ? layout.formMaxWidth
      : mode === 'desktop'
        ? layout.contentMaxWidth
        : mode === 'tablet'
          ? layout.tabletMaxWidth
          : undefined;
  const content = (
    <View style={[styles.content, maxWidth ? { maxWidth } : null, mode === 'mobile' ? styles.mobilePad : null]}>
      <LevelUpBanner />
      <SkillUnlockBanner />
      {children}
    </View>
  );

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      {topBar}
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flexGrow: 1,
    paddingBottom: spacing.xxl,
  },
  content: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    gap: spacing.lg,
  },
  mobilePad: {
    paddingHorizontal: spacing.lg,
  },
});
