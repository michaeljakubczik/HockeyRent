import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { database, mutate } from './database.js';
import { createApp } from '../api/index.js';

const equipment = { category: 'Helm', category_label: 'Helm', brand: 'Test', size: 'S' };
const next = async (db: Awaited<ReturnType<typeof database>>) =>
  (await db.query<{ value: string }>('select hockey_next_item_code() value')).rows[0].value;

test('one global sequence fills 37..49 after manual 50 and skips reserved numbers forever', async () => {
  const db = await database();
  try {
    for (let n = 1; n <= 36; n++) await mutate(db, 'create_item', equipment);
    assert.equal(await next(db), '037');
    const manual = await mutate(db, 'create_item', { ...equipment, item_code: '50' });
    assert.equal(manual.item_code, '050');
    assert.equal(await next(db), '037');
    for (let n = 37; n < 50; n++) {
      const item = await mutate(db, 'create_item', { ...equipment, category: 'Handschuhe', prefix: 'HG' });
      assert.equal(Number(item.item_code), n);
    }
    assert.equal(await next(db), '051');
    await assert.rejects(mutate(db, 'create_item', { ...equipment, item_code: '00050' }), /vergeben oder reserviert/);
    await mutate(db, 'delete_item', { id: manual.id });
    assert.equal(await next(db), '051');
    await assert.rejects(mutate(db, 'create_item', { ...equipment, item_code: '50' }), /vergeben oder reserviert/);
  } finally { await db.close(); }
});

test('manual editing keeps identity and previous reservations; invalid and failed writes reserve nothing', async () => {
  const db = await database();
  try {
    const first = await mutate(db, 'create_item', equipment);
    await mutate(db, 'edit_item', { ...equipment, id: first.id, item_code: '70' });
    assert.equal(await next(db), '002');
    const second = await mutate(db, 'create_item', equipment);
    for (const code of ['1', '070']) await assert.rejects(mutate(db, 'edit_item', { ...equipment, id: second.id, item_code: code }), /reserviert/);
    await mutate(db, 'edit_item', { ...equipment, id: first.id, item_code: '001' });
    assert.equal((await db.query<any>('select item_code from hockey_equipment_items where id=$1', [first.id])).rows[0].item_code, '001');
    for (const code of ['0', '-1', '1.5', 'ABC', '100000000']) await assert.rejects(mutate(db, 'create_item', { ...equipment, item_code: code }));
    await assert.rejects(mutate(db, 'create_item', { ...equipment, brand: null, item_code: '80' }));
    assert.equal((await db.query<any>('select count(*) n from hockey_equipment_numbers where number=80')).rows[0].n, 0);
    assert.equal(await next(db), '003');
    for (const role of ['anon', 'authenticated']) {
      const access = (await db.query<any>(`select has_table_privilege($1,'hockey_equipment_numbers','select') s,
        has_table_privilege($1,'hockey_equipment_numbers','insert') i,
        has_function_privilege($1,'hockey_next_item_code()','execute') x`, [role])).rows[0];
      assert.deepEqual(access, { s: false, i: false, x: false });
    }
  } finally { await db.close(); }
});

test('API suggests without reserving, accepts manual codes and rejects duplicate concurrent submissions', async () => {
  const db = await database();
  const supabase = { rpc: async (name: string, args: any) => {
    try {
      return { data: name === 'hockey_rate_limit' ? true : name === 'hockey_next_item_code' ? await next(db) : await mutate(db, args.p_action, args.p_data), error: null };
    } catch (error: any) { return { data: null, error: { code: error.code, message: error.message } }; }
  } };
  try {
    const api = request(await createApp({ supabase, password: 'test-password' }));
    await api.get('/api/items/next-number').expect(401);
    const login = await api.post('/api/login').send({ password: 'test-password' }).expect(200);
    const token = login.body.token;
    for (let n = 0; n < 2; n++) assert.equal((await api.get('/api/items/next-number').set('x-admin-password', token).expect(200)).body.item_code, '001');
    const responses = await Promise.all([0, 1].map(() => api.post('/api/items').set('x-admin-password', token).send({ ...equipment, item_code: '50' })));
    assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
    assert.equal(await next(db), '001');
    const automatic = await api.post('/api/items').set('x-admin-password', token).send(equipment).expect(200);
    assert.equal(automatic.body.item_code, '001');
    await api.patch('/api/items/' + automatic.body.id).set('x-admin-password', token).send({ ...equipment, item_code: '60' }).expect(200);
    await api.patch('/api/items/' + automatic.body.id).set('x-admin-password', token).send({ ...equipment, item_code: '050' }).expect(409);
    for (const code of ['0', '1.5', '-2', 'H-001']) await api.post('/api/items').set('x-admin-password', token).send({ ...equipment, item_code: code }).expect(400);
    assert.equal(await next(db), '002');
  } finally { await db.close(); }
});

test('migration renumbers dummy equipment in ID order without changing rental links', async () => {
  const db = await database({ beforeNumberMigration: async db => {
    for (const prefix of ['H', 'HG', 'ES']) await mutate(db, 'create_item', { ...equipment, prefix });
    await mutate(db, 'create', { renter_name: 'Dummy', item_ids: [1, 2], fee_total: 60 });
    await db.exec('update hockey_equipment_items set is_deleted=true where id=3');
  } });
  try {
    assert.deepEqual((await db.query<any>('select item_code from hockey_equipment_items order by id')).rows.map(r => r.item_code), ['001', '002', '003']);
    assert.deepEqual((await db.query<any>('select item_id from hockey_rental_items order by item_id')).rows.map(r => r.item_id), [1, 2]);
    assert.equal(await next(db), '004');
  } finally { await db.close(); }
});
