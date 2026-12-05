import {
  getCharacterByPlayerId,
  listCharacterSkills,
  listEquippedActiveSkills,
} from '@/data/repositories/characterRepository';
import { getInventory, listItems } from '@/data/repositories/inventoryRepository';
import { findPlayer } from '@/data/repositories/playerRepository';
import { listUnlockedAchievements } from '@/data/repositories/progressRepository';
import { getSetting, setSetting } from '@/data/repositories/settingsRepository';
import { assignSystemQuests } from '@/game/commands/assignSystemQuests';
import { loadCampaignProgress } from '@/game/commands/loadCampaignProgress';
import { syncAdventureSkills } from '@/game/skills/syncAdventureSkills';
import { applySavedLanguage, i18n, isAppLanguage } from '@/i18n';
import { nowIso } from '@/lib/time';
import { useInventoryStore } from '@/stores/inventoryStore';
import { usePlayerStore } from '@/stores/playerStore';
import { useProgressStore } from '@/stores/progressStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useSkillStore } from '@/stores/skillStore';

let bootstrapPromise: Promise<void> | null = null;

async function bootstrapOnce(): Promise<void> {
  const player = await findPlayer();
  if (!player || !player.onboardingCompleted) {
    useSessionStore.getState().setNeedsOnboarding(true);
    return;
  }

  try {
    const { language: chosenLanguage, languageExplicit } = useSettingsStore.getState();
    if (languageExplicit) {
      await setSetting('language', chosenLanguage);
      useSettingsStore.getState().setLanguage(chosenLanguage, false);
    } else {
      const savedLanguage = await getSetting('language');
      if (isAppLanguage(savedLanguage)) {
        await applySavedLanguage(savedLanguage, false);
      } else if (isAppLanguage(i18n.language)) {
        useSettingsStore.getState().setLanguage(i18n.language, false);
      }
    }
  } catch {
    if (isAppLanguage(i18n.language)) {
      useSettingsStore.getState().setLanguage(i18n.language, false);
    }
  }

  const [character, inventory, items, unlockedAchievements] = await Promise.all([
    getCharacterByPlayerId(player.id),
    getInventory(player.id),
    listItems(),
    listUnlockedAchievements(player.id),
  ]);
  await assignSystemQuests();

  const ownedSkills = await listCharacterSkills(character.id);
  const adventure = await syncAdventureSkills(character, ownedSkills, nowIso());
  const equippedActiveIds = await listEquippedActiveSkills(character.id);

  usePlayerStore.getState().setProfile(player, character);
  useSkillStore.getState().setSkills(adventure.skills);
  useSkillStore.getState().setEquippedActiveIds(equippedActiveIds);
  useInventoryStore.getState().setInventory(inventory, items);
  useProgressStore.getState().setUnlocked(unlockedAchievements);
  await loadCampaignProgress();
  useSessionStore.getState().setNeedsOnboarding(false);
}

export function bootstrapGame(): Promise<void> {
  bootstrapPromise ??= bootstrapOnce().catch((error: unknown) => {
    bootstrapPromise = null;
    throw error;
  });
  return bootstrapPromise;
}

export function resetBootstrap(): void {
  bootstrapPromise = null;
}
