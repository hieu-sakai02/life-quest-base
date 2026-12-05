import { PersistenceError } from '@/data/errors';
import { supabase, throwIfError } from '@/data/supabase/client';
import { parseEquipment, parseInventoryEntry, parseItem } from '@/domain/schemas';
import type { Equipment, InventoryEntry, Item, PlayerInventory } from '@/domain/types';

interface ItemRow {
  id: string;
  name: string;
  description: string;
  rarity: string;
  slot: string | null;
  strength_bonus: number;
  vitality_bonus: number;
  intelligence_bonus: number;
  agility_bonus: number;
  wisdom_bonus: number;
  gold_value: number;
}

interface InventoryRow {
  id: string;
  player_id: string;
  item_id: string;
  quantity: number;
  acquired_at: string;
}

interface EquipmentRow {
  player_id: string;
  weapon_item_id: string | null;
  armor_item_id: string | null;
  accessory_item_id: string | null;
}

function toItem(row: ItemRow): Item {
  return parseItem({
    id: row.id,
    name: row.name,
    description: row.description,
    rarity: row.rarity,
    slot: row.slot,
    statBonuses: {
      strength: row.strength_bonus,
      vitality: row.vitality_bonus,
      intelligence: row.intelligence_bonus,
      agility: row.agility_bonus,
      wisdom: row.wisdom_bonus,
    },
    goldValue: row.gold_value,
  });
}

function toEntry(row: InventoryRow): InventoryEntry {
  return parseInventoryEntry({
    id: row.id,
    playerId: row.player_id,
    itemId: row.item_id,
    quantity: row.quantity,
    acquiredAt: row.acquired_at,
  });
}

function toEquipment(row: EquipmentRow): Equipment {
  return parseEquipment({
    playerId: row.player_id,
    weaponItemId: row.weapon_item_id,
    armorItemId: row.armor_item_id,
    accessoryItemId: row.accessory_item_id,
  });
}

export async function listItems(): Promise<Item[]> {
  const { data, error } = await supabase
    .from('items')
    .select(
      'id, name, description, rarity, slot, strength_bonus, vitality_bonus, intelligence_bonus, agility_bonus, wisdom_bonus, gold_value',
    )
    .order('name', { ascending: true });
  throwIfError(error, 'Could not load the item catalog.');
  return (data ?? []).map((row) => toItem(row as ItemRow));
}

export async function getInventory(playerId: string): Promise<PlayerInventory> {
  let { data: equipmentRow, error: equipmentError } = await supabase
    .from('equipment')
    .select('player_id, weapon_item_id, armor_item_id, accessory_item_id')
    .eq('player_id', playerId)
    .maybeSingle();
  throwIfError(equipmentError, 'Could not load equipment.');
  if (!equipmentRow) {
    await insertEmptyEquipment(playerId);
    equipmentRow = {
      player_id: playerId,
      weapon_item_id: null,
      armor_item_id: null,
      accessory_item_id: null,
    };
  }

  const { data: entryRows, error: entryError } = await supabase
    .from('inventory_entries')
    .select('id, player_id, item_id, quantity, acquired_at')
    .eq('player_id', playerId)
    .order('acquired_at', { ascending: false });
  throwIfError(entryError, 'Could not load inventory.');

  return {
    playerId,
    entries: (entryRows ?? []).map((row) => toEntry(row as InventoryRow)),
    equipment: toEquipment(equipmentRow as EquipmentRow),
  };
}

export async function insertEmptyEquipment(playerId: string): Promise<void> {
  const { error } = await supabase.from('equipment').upsert(
    {
      player_id: playerId,
      weapon_item_id: null,
      armor_item_id: null,
      accessory_item_id: null,
    },
    { onConflict: 'player_id', ignoreDuplicates: true },
  );
  throwIfError(error, 'Could not create equipment.');
}

export async function insertInventoryEntry(entry: InventoryEntry): Promise<void> {
  const { error } = await supabase.from('inventory_entries').insert({
    id: entry.id,
    player_id: entry.playerId,
    item_id: entry.itemId,
    quantity: entry.quantity,
    acquired_at: entry.acquiredAt,
  });
  throwIfError(error, 'Could not add inventory item.');
}

export async function saveEquipment(equipment: Equipment): Promise<void> {
  const { data, error } = await supabase
    .from('equipment')
    .update({
      weapon_item_id: equipment.weaponItemId,
      armor_item_id: equipment.armorItemId,
      accessory_item_id: equipment.accessoryItemId,
    })
    .eq('player_id', equipment.playerId)
    .select('player_id');
  throwIfError(error, 'The equipment save could not be updated.');
  if (!data?.length) {
    throw new PersistenceError('The equipment save could not be updated.');
  }
}
