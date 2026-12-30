// 이 기기의 기록과 계정의 기록을 맞추는 규칙. 화면이나 Firebase를 모르므로 그대로 테스트한다.

const syncKey = 'graduation-check-sync';

// 비교하고 계정에 저장하는 형식. 정렬 방식은 기기마다 다를 수 있어 뺀다.
export function canon(s) {
  return JSON.stringify({
    totalGoal: s.totalGoal,
    goals: s.goals,
    courses: s.courses.map(({ id, name, category, credits, grade, year, semester, seasonal }) =>
      ({ id, name, category, credits, grade: grade === 'NP' ? 'F' : grade, year, semester, seasonal })),
    // 이수체계도에 표시한 과목이 없으면 빼서, 이 항목이 생기기 전의 기록과 같은 글자가 되게 한다.
    ...(s.taken?.length && { taken: [...s.taken].sort() }),
    ...(s.planned?.length && { planned: [...s.planned].sort() }),
  });
}

// 사용자에게 보이는 내용만 남긴다. 과목의 내부 번호와 입력 순서만 다른 기록은 같은 기록이다.
function content(text) {
  const s = JSON.parse(canon(JSON.parse(text)));
  return JSON.stringify([s.totalGoal, Object.entries(s.goals).sort(), s.courses.map(({ id, ...c }) => JSON.stringify(c)).sort(), s.taken, s.planned]);
}

function isEmpty(text) {
  const s = JSON.parse(text);
  return !s.courses.length && !s.taken?.length && !s.planned?.length && s.totalGoal === null && Object.values(s.goals).every(g => g === null);
}

// base는 이 기기가 마지막으로 계정과 맞춘 기록이다. 어느 쪽이 바뀌었는지 base와 비교해 안다.
export function decide(local, base, cloud) {
  if (local === cloud) return 'same';
  if (cloud === null) return 'push';
  if (content(local) === content(cloud)) return 'push'; // 물을 것 없이 표기만 맞춘다
  // 비어 있는 기록이 계정의 기록을 말없이 지우지 못하게 한다.
  if (isEmpty(local)) return base === null || base === local ? 'pull' : 'ask';
  // 빈 브라우저에서 먼저 로그인한 경우: 계정의 기록이 비어 있으면 물을 것이 없다.
  if (base === cloud || (base === null && isEmpty(cloud))) return 'push';
  if (base === local) return 'pull';
  return 'ask';
}

// cloud: load(uid) → 기록 또는 null, commit(uid, 읽었던 기록, 새 기록) → 그사이 바뀌었으면 false
// device: read() → 기록, write(기록) → 저장 성공 여부, busy() → 입력창이 열려 있는지
// ask(기기 기록, 계정 기록) → 'local' | 'cloud' | null
export function createSync({ storage, cloud, device, ask }) {
  let running = null, again = false;

  function getBase(uid) {
    try {
      const saved = JSON.parse(storage.getItem(syncKey));
      return saved?.uid === uid ? saved.text : null;
    } catch { return null; }
  }
  function setBase(uid, text) {
    try { storage.setItem(syncKey, JSON.stringify({ uid, text })); } catch {}
  }

  async function once(uid) {
    const remote = await cloud.load(uid);
    if (device.busy()) return 'waiting';
    const local = device.read();
    let action = decide(local, getBase(uid), remote);
    if (action === 'ask') {
      const choice = await ask(local, remote);
      if (!choice) return 'undecided';
      action = choice === 'cloud' ? 'pull' : 'push';
    }
    if (action === 'pull') {
      if (!device.write(remote)) return 'failed';
      setBase(uid, remote);
    } else if (action === 'push') {
      if (!await cloud.commit(uid, remote, local)) { again = true; return 'waiting'; }
      setBase(uid, local);
    } else setBase(uid, local);
    return 'synced';
  }

  return {
    run(uid) {
      if (running) { again = true; return running; }
      running = (async () => {
        let result;
        do { again = false; result = await once(uid); } while (again && result !== 'undecided');
        return result;
      })().finally(() => { running = null; });
      return running;
    },
    isSaved: uid => getBase(uid) === device.read(),
    forget() { storage.removeItem(syncKey); },
  };
}
