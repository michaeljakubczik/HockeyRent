import type { EquipmentItem } from './types';

export const bagCategory = (item: EquipmentItem) => item.category_label || item.category;

export function emptiedBagCategories(before: EquipmentItem[], after: EquipmentItem[]): string[] {
  const remaining = new Set(after.map(bagCategory));
  return [...new Set(before.map(bagCategory))].filter(category => !remaining.has(category));
}

export function replaceBagSelection(bag: EquipmentItem[], oldId: number, replacement: EquipmentItem): EquipmentItem[] {
  const old = bag.find(item => item.id === oldId);
  if (!old) throw new Error('Das ursprüngliche Teil ist nicht mehr in der Tasche.');
  if (bagCategory(old) !== bagCategory(replacement)) throw new Error('Bitte ein Teil derselben Kategorie wählen.');
  if (replacement.is_deleted || replacement.status !== 'verfügbar') throw new Error('Dieses Teil ist nicht verfügbar.');
  if (bag.some(item => item.id === replacement.id)) throw new Error('Dieses Teil ist bereits in der Tasche.');
  return bag.map(item => item.id === oldId ? replacement : item);
}
