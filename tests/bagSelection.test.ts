import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptiedBagCategories, replaceBagSelection } from '../src/bagSelection.js';
import type { EquipmentItem } from '../src/types.js';

const item = (id: number, category = 'Helm', status = 'verfügbar') => ({
  id, category, category_label: category, status, item_code: String(id), brand: 'Test', size: 'S'
} as EquipmentItem);

test('only categories losing their last bag item reopen, including clear and checkout', () => {
  const first = item(1), second = item(2), glove = item(3, 'Handschuhe');
  assert.deepEqual(emptiedBagCategories([first, second, glove], [second, glove]), []);
  assert.deepEqual(emptiedBagCategories([first, glove], [glove]), ['Helm']);
  assert.deepEqual(emptiedBagCategories([first, second, glove], []), ['Helm', 'Handschuhe']);
  assert.deepEqual(emptiedBagCategories([], [first]), []);
});

test('replacement keeps bag order/count and other selections and validates category, availability and duplicates', () => {
  const first = item(1), glove = item(2, 'Handschuhe'), replacement = item(3);
  const original = [first, glove];
  assert.deepEqual(replaceBagSelection(original, 1, replacement), [replacement, glove]);
  assert.deepEqual(original, [first, glove]);
  assert.deepEqual(emptiedBagCategories(original, replaceBagSelection(original, 1, replacement)), []);
  assert.throws(() => replaceBagSelection(original, 1, glove), /Kategorie/);
  assert.throws(() => replaceBagSelection(original, 1, item(4, 'Helm', 'verliehen')), /verfügbar/);
  assert.throws(() => replaceBagSelection(original, 1, { ...replacement, is_deleted: true }), /verfügbar/);
  assert.throws(() => replaceBagSelection([first, replacement, glove], 1, replacement), /bereits/);
  assert.throws(() => replaceBagSelection(original, 99, replacement), /nicht mehr/);
});
