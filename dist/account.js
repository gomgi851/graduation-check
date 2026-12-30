// 로그인 화면과 동기화를 잇는다. state, valid, normalize 같은 이름은 app.js가 만든 것이다.
import { canon, createSync } from './sync.js?v=d3c2ad69f850';

const cloud = await import('./cloud.js').catch(() => null); // 못 불러와도 기존 기능은 그대로 쓴다
const dialogs = [$('coursedialog'), $('goalsdialog')];
let user = null;

function summary(title, text) {
  const s = JSON.parse(text), button = [el('span', title)];
  button.push(el('small', `과목 ${s.courses.length}개 · ${fmt(groupCredits(s.courses))}학점 이수`));
  const goal = n => n == null ? '미설정' : fmt(n);
  const details = order.map(cat => `${categoryLabel(cat)} ${goal(s.goals[cat])}`);
  button.push(el('small', `졸업 기준(학점) · 총 ${goal(s.totalGoal)} · ${details.join(' · ')}`));
  if (s.taken?.length || s.planned?.length) button.push(el('small', `이수체계도 · 수강 ${s.taken?.length ?? 0}과목 · 예정 ${s.planned?.length ?? 0}과목`));
  return button;
}

function ask(local, remote) {
  $('usecloud').replaceChildren(...summary('계정에 저장된 기록', remote));
  $('uselocal').replaceChildren(...summary('이 기기의 기록', local));
  return new Promise(resolve => {
    const done = choice => {
      if (choice) download(JSON.stringify(JSON.parse(choice === 'cloud' ? local : remote), null, 2), '졸업체크-고르지않은기록.json');
      $('choosedialog').close();
      resolve(choice);
    };
    $('usecloud').onclick = () => done('cloud');
    $('uselocal').onclick = () => done('local');
    $('chooselater').onclick = () => done(null);
    $('choosedialog').oncancel = e => { e.preventDefault(); done(null); };
    $('choosedialog').showModal();
  });
}

const sync = cloud && createSync({
  storage: localStorage,
  cloud: {
    async load(uid) {
      const text = await cloud.load(uid);
      if (text === null) return null;
      const s = JSON.parse(text);
      if (!valid(s)) throw Error('계정의 기록을 읽을 수 없음');
      return text;
    },
    commit: cloud.commit,
  },
  device: {
    read: () => canon(state),
    write(text) {
      if (!store(normalize({ ...JSON.parse(text), sortMode: state.sortMode }))) return false;
      render();
      return true;
    },
    busy: () => dialogs.some(d => d.open),
  },
  ask,
});

function say(text, state = '') {
  $('syncstatus').dataset.state = state;
  $('syncstatus').textContent = text;
}

async function run() {
  if (!user) return;
  const { uid } = user;
  if (!navigator.onLine) return say('오프라인, 연결되면 저장', 'error');
  if (dialogs.some(d => d.open)) return say('기기에 저장됨');
  if (!sync.isSaved(uid)) say('계정에 저장 중…');
  try {
    const result = await sync.run(uid);
    if (user?.uid !== uid) return;
    if (result === 'undecided') { await cloud.logout(); return; }
    if (!navigator.onLine) return say('오프라인, 연결되면 저장', 'error');
    if (result === 'waiting') say('기기에 저장됨');
    if (result === 'synced') say('계정에 저장됨');
    if (result === 'failed') say('이 기기에 저장하지 못함', 'error');
  } catch (error) {
    console.error(error);
    if (user?.uid === uid) say(navigator.onLine ? '계정에 저장하지 못함' : '오프라인, 연결되면 저장', 'error');
  }
}

if (cloud) {
  $('login').onclick = async () => {
    try { await cloud.login(); } catch (error) {
      if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(error.code)) return;
      console.error(error);
      toast(error.code === 'auth/popup-blocked' ? '브라우저가 로그인 창을 막았어요. 팝업을 허용하고 다시 눌러 주세요.' : '로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    }
  };
  $('logout').onclick = async () => {
    const { uid } = user;
    await run();
    if (!user) return;
    const saved = sync.isSaved(uid);
    await cloud.logout();
    if (!saved) { toast('로그아웃했어요. 계정에 저장하지 못한 기록은 이 기기에 남아 있어요.'); return; }
    // 함께 쓰는 컴퓨터에 성적이 남지 않게, 계정에 저장된 것을 확인한 기록만 지운다.
    localStorage.removeItem(key);
    sync.forget();
    state = normalize({ goals: {}, courses: [], sortMode: state.sortMode });
    render();
    toast('로그아웃했어요. 기록은 계정에 보관돼 있어요.');
  };
  cloud.watchUser(next => {
    const signedOut = user && !next;
    user = next;
    $('account').hidden = false;
    $('login').hidden = !!user;
    $('logout').hidden = !user;
    $('email').textContent = $('email').title = user?.email ?? '';
    $('email').hidden = !user?.email;
    if (signedOut) $('login').focus();
    say('');
    run();
  });
  window.addEventListener('recordsaved', run);
  window.addEventListener('online', run);
  window.addEventListener('offline', run);
  window.addEventListener('focus', run);
  dialogs.forEach(d => d.addEventListener('close', run));
}
