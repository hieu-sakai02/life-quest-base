import { create } from 'zustand';

import type { AppLanguage } from '@/i18n/languages';

interface SettingsState {
  language: AppLanguage;
  languageExplicit: boolean;
  setLanguage: (language: AppLanguage, explicit?: boolean) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  language: 'en',
  languageExplicit: false,
  setLanguage: (language, explicit) =>
    set((state) => ({
      language,
      languageExplicit: explicit ?? state.languageExplicit,
    })),
}));
