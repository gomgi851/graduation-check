import test from 'node:test';
import assert from 'node:assert/strict';
import { canon, createSync, decide } from '../dist/sync.js';

const rec = (...names) => canon({ totalGoal: 130, goals: { 전공: 60 }, courses: names.map(n => ({ id: n, name: n, category: '전공', credits: 3, grade: 'A', year: 1, semester: 1, seasonal: false })) });
const empty = canon({ totalGoal: null, goals: { 전공: null }, courses: [] });

function setup({ local, cloud = null, choice = null, account = {} }) {
  const saved = new Map(), asked = [];
  account.text = cloud;
  const device = { text: local, busy: false };
  const sync = createSync({
    storage: { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: k => saved.delete(k) },
    cloud: {
      load: async () => account.text,
      commit: async (uid, expected, next) => { account.beforeCommit?.(); if (account.text !== expected) return false; account.text = next; return true; },
    },
    device: { read: () => device.text, write: t => { device.text = t; return true; }, busy: () => device.busy },
    ask: async (l, c) => { asked.push([l, c]); return choice; },
  });
  return { sync, device, account, asked };
}

test('정렬 방식과 필드 순서가 달라도 같은 기록으로 본다', () => {
  const c = { id: 'a', name: 'a', category: '전공', credits: 3, grade: 'A', year: 1, semester: 1, seasonal: false };
  const s = { totalGoal: 1, goals: { 전공: 1 }, courses: [c] };
  assert.equal(canon({ ...s, sortMode: 'name' }), canon({ sortMode: 'category', courses: [Object.fromEntries(Object.entries(c).reverse())], goals: s.goals, totalGoal: 1 }));
});
test('어느 쪽이 바뀌었는지로 방향을 정한다', () => {
  assert.equal(decide(rec('a'), null, null), 'push');
  assert.equal(decide(rec('a', 'b'), rec('a'), rec('a')), 'push');
  assert.equal(decide(rec('a'), rec('a'), rec('a', 'b')), 'pull');
  assert.equal(decide(rec('a'), null, rec('b')), 'ask');
  assert.equal(decide(rec('a', 'b'), rec('a'), rec('a', 'c')), 'ask');
  assert.equal(decide(empty, null, rec('a')), 'pull');
});
test('빈 기록이 계정의 기록을 말없이 지우지 않는다', () => {
  assert.equal(decide(empty, rec('a'), rec('a')), 'ask');
});
test('빈 브라우저에서 먼저 로그인했어도 기록이 있는 기기의 것을 묻지 않고 올린다', () => {
  assert.equal(decide(rec('a'), null, empty), 'push');
  assert.equal(decide(rec('a'), rec('a'), empty), 'pull');
});
test('첫 로그인은 기기 기록을 올리고, 새 기기는 내려받는다', async () => {
  const a = setup({ local: rec('a') });
  assert.equal(await a.sync.run('u'), 'synced');
  assert.equal(a.account.text, rec('a'));
  assert.equal(a.sync.isSaved('u'), true);
  const b = setup({ local: empty, cloud: a.account.text });
  await b.sync.run('u');
  assert.equal(b.device.text, rec('a'));
  assert.equal(b.asked.length + a.asked.length, 0);
});
test('두 기록이 다르면 묻고, 고르지 않으면 아무것도 바꾸지 않는다', async () => {
  for (const [choice, result] of [['local', rec('a')], ['cloud', rec('b')]]) {
    const x = setup({ local: rec('a'), cloud: rec('b'), choice });
    await x.sync.run('u');
    assert.deepEqual([x.device.text, x.account.text], [result, result]);
  }
  const x = setup({ local: rec('a'), cloud: rec('b') });
  assert.equal(await x.sync.run('u'), 'undecided');
  assert.deepEqual([x.device.text, x.account.text, x.sync.isSaved('u')], [rec('a'), rec('b'), false]);
});
test('올리는 사이 다른 기기가 바꾸면 덮어쓰지 않고 묻는다', async () => {
  const account = {}, x = setup({ local: rec('a'), choice: 'cloud', account });
  await x.sync.run('u');
  x.device.text = rec('a', 'mine');
  account.beforeCommit = () => { account.text = rec('a', 'theirs'); account.beforeCommit = null; };
  await x.sync.run('u');
  assert.equal(x.asked.length, 1);
  assert.equal(account.text, rec('a', 'theirs'));
});
test('입력창이 열려 있으면 기록을 바꾸지 않는다', async () => {
  const x = setup({ local: empty, cloud: rec('a') });
  x.device.busy = true;
  assert.equal(await x.sync.run('u'), 'waiting');
  assert.equal(x.device.text, empty);
});
test('다른 계정으로 로그인하면 이전 계정의 기준으로 덮어쓰지 않는다', async () => {
  const x = setup({ local: rec('a') });
  await x.sync.run('u1');
  x.account.text = rec('z');
  assert.equal(await x.sync.run('u2'), 'undecided');
  assert.equal(x.account.text, rec('z'));
});
test('동기화 중에 바뀐 기록도 마저 올린다', async () => {
  const x = setup({ local: rec('a') }), first = x.sync.run('u');
  x.account.beforeCommit = () => { x.account.beforeCommit = null; x.device.text = rec('a', 'b'); x.sync.run('u'); };
  await first;
  assert.equal(x.account.text, rec('a', 'b'));
});
test('수강 체크: 없으면 이전 형식과 같고, 누른 순서와 무관하며, 체크만 있어도 빈 기록이 아니다', () => {
  const s = JSON.parse(rec('a')), none = JSON.parse(empty);
  assert.equal(canon({ ...s, taken: [] }), rec('a'));
  assert.equal(canon({ ...s, taken: ['나', '가'] }), canon({ ...s, taken: ['가', '나'] }));
  assert.equal(decide(canon({ ...none, taken: ['가'] }), null, rec('a')), 'ask');
  assert.equal(decide(canon({ ...none, planned: ['가'] }), null, rec('a')), 'ask');
  assert.notEqual(canon({ ...s, planned: ['가'] }), canon({ ...s, taken: ['가'] }));
});
test('내용이 같으면 내부 번호나 순서가 달라도 묻지 않고, 하나라도 다르면 묻는다', async () => {
  const s = JSON.parse(rec('a', 'b'));
  const same = canon({ ...s, goals: { 전공: 60 }, courses: s.courses.map(c => ({ ...c, id: 'x' + c.id })).reverse() });
  const t = setup({ local: same, cloud: rec('a', 'b') });
  assert.equal(await t.sync.run('u'), 'synced');
  assert.equal(t.asked.length, 0);
  assert.equal(t.account.text, same);
  assert.equal(t.sync.isSaved('u'), true);
  for (const change of [{ grade: 'B' }, { credits: 2 }, { semester: 2 }, { seasonal: true }, { name: 'c' }])
    assert.equal(decide(canon({ ...s, courses: [s.courses[0], { ...s.courses[1], id: 'y', ...change }] }), null, rec('a', 'b')), 'ask');
  assert.equal(decide(rec('a', 'a'), null, rec('a')), 'ask');
  assert.equal(decide(canon({ ...s, totalGoal: 120 }), null, rec('a', 'b')), 'ask');
  assert.equal(decide(canon({ ...s, planned: ['가'] }), null, rec('a', 'b')), 'ask');
});
test('계정에 NP로 남은 예전 기록은 F로 바뀐 기기 기록과 같은 것으로 본다', () => {
  const s = JSON.parse(rec('a')), grade = g => ({ ...s, courses: [{ ...s.courses[0], grade: g }] });
  assert.equal(decide(canon(grade('F')), null, JSON.stringify(grade('NP'))), 'push');
});
