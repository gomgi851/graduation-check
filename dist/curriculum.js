// 컴퓨터AI이수체계도. 학점 계산과는 따로이고, 누른 과목 이름만 state.taken(수강)과 state.planned(수강 예정)에 남는다.
const modules={
 '프로그래밍':'#dcefd6','자료구조 및 알고리즘':'#efeed3','데이터베이스':'#f0ddd6','네트워크':'#efd8ef','비주얼컴퓨팅':'#d8daf0',
 '인공지능':'#d6e6f0','프로그래밍 언어':'#e2d8f0','컴퓨터구조':'#fdd8d6','시스템소프트웨어':'#d6efe0','컴퓨터보안심화':'#ffb3d1',
 '비주얼컴퓨팅심화':'#b1b1d2','가상현실':'#d0ffe0','컴퓨터비전':'#d8f6ff','인공지능심화':'#a9c8dd','게임심화':'#fbd7bb','컴퓨터보안':'#fdd6e6'
};
// [줄, 학기(1학년 1학기=0 … 4학년 2학기=7), 과목명, 모듈, 선수 과목]
const curriculum=[
 [0,0,'기초프로그래밍','프로그래밍'],[0,1,'심화프로그래밍','프로그래밍',['기초프로그래밍']],[0,2,'객체지향프로그래밍','프로그래밍',['기초프로그래밍']],[0,5,'소프트웨어공학','프로그래밍',['객체지향프로그래밍']],
 [1,2,'자료구조','자료구조 및 알고리즘',['기초프로그래밍']],[1,3,'알고리즘','자료구조 및 알고리즘',['자료구조']],[1,4,'데이터베이스','데이터베이스',['자료구조']],[1,5,'데이터베이스설계','데이터베이스',['자료구조']],
 [2,0,'미적분학및연습1','BSM'],[2,2,'확률및통계학','BSM'],[2,5,'데이터통신입문','네트워크',['기초프로그래밍','미적분학및연습1','확률및통계학']],[2,6,'컴퓨터네트워크','네트워크'],
 [3,4,'컴퓨터그래픽스','비주얼컴퓨팅',['자료구조']],[3,5,'인공지능','인공지능',['자료구조']],[3,6,'머신러닝','인공지능',['미적분학및연습1','확률및통계학']],[3,7,'딥러닝입문','인공지능'],
 [4,4,'인간컴퓨터상호작용','비주얼컴퓨팅',['자료구조']],
 [5,3,'프로그래밍언어론','프로그래밍 언어',['기초프로그래밍']],[5,4,'형식언어','프로그래밍 언어',['이산수학']],[5,5,'컴파일러','프로그래밍 언어',['형식언어']],
 [6,1,'이산수학','BSM'],[6,2,'컴퓨터구성','컴퓨터구조',['이산수학']],[6,5,'컴퓨터구조','컴퓨터구조',['컴퓨터구성']],
 [7,3,'시스템소프트웨어','시스템소프트웨어',['자료구조']],[7,4,'운영체제','시스템소프트웨어',['시스템소프트웨어']],[7,5,'임베디드시스템','시스템소프트웨어',['운영체제']],[7,6,'병렬처리','시스템소프트웨어'],
 [8,2,'시큐어코딩','컴퓨터보안심화'],[8,6,'양자컴퓨팅','컴퓨터보안심화',['시스템소프트웨어','공학선형대수학']],[8,7,'웹서비스보안','컴퓨터보안심화'],
 [9,0,'공학선형대수학','BSM'],[9,4,'디지털신호처리','비주얼컴퓨팅심화'],[9,5,'디지털영상처리','비주얼컴퓨팅심화'],[9,6,'가상현실','가상현실'],[9,7,'컴퓨터비전입문','컴퓨터비전'],
 [10,3,'인공지능수학','인공지능심화'],[10,4,'다변량및시계열 데이터분석','인공지능심화'],[10,6,'자연어처리개론','인공지능심화'],
 [11,3,'게임프로그래밍','게임심화'],[11,4,'게임엔진프로그래밍','게임심화'],[11,5,'암호학과 네트워크보안','컴퓨터보안'],[11,6,'컴퓨터보안','컴퓨터보안'],
 [12,1,'어드벤처디자인','설계'],[12,4,'공개SW프로젝트','설계',['기초프로그래밍','어드벤처디자인']],[12,6,'종합설계1','설계',['공개SW프로젝트']],[12,7,'종합설계2','설계',['종합설계1']]
].map(([row,term,name,module,pre=[]])=>({row,term,name,module,pre}));

// --- 화면 연결: 테스트는 이 줄 위까지만 실행한다 ---
function renderCurriculum(){
 const count=(list,year)=>curriculum.filter(c=>list.includes(c.name)&&c.term>>1===year).length;
 const text=year=>`수강 ${count(state.taken,year)} · 예정 ${count(state.planned,year)}`;
 document.querySelectorAll('[data-subject]').forEach(b=>{
  const name=b.dataset.subject,mark=state.taken.includes(name)?'taken':state.planned.includes(name)?'planned':'';
  b.dataset.mark=mark;
  b.querySelector('.mark use').setAttribute('href',`#${mark||'taken'}`);
  b.setAttribute('aria-label',`${b.dataset.label}. ${{taken:'수강함',planned:'수강 예정'}[mark]??'표시 없음'}`)
 });
 document.querySelectorAll('[data-year]').forEach(e=>{e.textContent=text(Number(e.dataset.year))})
}
{
 const icon=(id,cls)=>`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="#${id}"/></svg>`;
 const map=document.getElementById('map');
 // 키보드로는 학기 순서로 옮겨 다닌다.
 for(const c of [...curriculum].sort((a,b)=>a.term-b.term||a.row-b.row)){
  const when=`${(c.term>>1)+1}학년 ${c.term%2+1}학기`;
  const b=document.createElement('button'),name=document.createElement('span');
  b.type='button';
  b.className='subject'+(c.module==='BSM'?' bsm':c.module==='설계'?' design':'');
  b.dataset.subject=c.name;
  b.style.cssText=`--term:${c.term};--row:${c.row}`+(modules[c.module]?`;--m:${modules[c.module]}`:'');
  const pre=c.pre.length?`선수 과목: ${c.pre.join(', ')}`:'';
  b.title=pre;
  b.dataset.label=[c.name,when,c.module,pre].filter(Boolean).join(', ');
  name.textContent=c.name;
  b.append(name);
  const tag=document.createElement('small');
  tag.textContent=c.module;
  b.append(tag);
  if(c.pre.includes('기초프로그래밍'))b.insertAdjacentHTML('beforeend',icon('pre-basic','pre'));
  if(c.pre.includes('자료구조'))b.insertAdjacentHTML('beforeend',icon('pre-data','pre'));
  b.insertAdjacentHTML('beforeend',icon('taken','mark'));
  b.onclick=()=>{
   // 누를 때마다 표시 없음 → 수강 → 수강 예정 → 표시 없음
   const without=list=>list.filter(n=>n!==c.name),was=b.dataset.mark;
   const next={...state,taken:without(state.taken),planned:without(state.planned)};
   if(!was)next.taken.push(c.name);
   if(was==='taken')next.planned.push(c.name);
   if(save(next))renderCurriculum()
  };
  map.append(b)
 }
 // 휴대폰에서는 표를 옆으로 밀어 본다. 아래 막대로 학년을 옮기고 지금 보는 학년을 표시한다.
 const nav=document.getElementById('yearnav'),scroller=document.querySelector('.mapscroll');
 for(let i=0;i<4;i++){
  const b=document.createElement('button');
  b.type='button';
  b.textContent=`${i+1}학년`;
  b.onclick=()=>scroller.scrollTo({left:map.offsetWidth/4*i,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  nav.append(b)
 }
 const markYear=()=>{
  if(!nav.getClientRects().length)return;
  const {scrollLeft,scrollWidth,clientWidth}=scroller;
  // 4학년은 끝까지 밀어도 왼쪽 끝에 오지 않는다.
  const year=scrollLeft+clientWidth>=scrollWidth-2?3:Math.min(2,Math.round(scrollLeft/map.offsetWidth*4));
  [...nav.children].forEach((b,i)=>i===year?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current'))
 };
 scroller.addEventListener('scroll',markYear,{passive:true});
 window.addEventListener('resize',markYear);
 const showView=()=>{
  const view=location.hash==='#curriculum'?'curriculum':'credits';
  document.querySelectorAll('[data-view]').forEach(e=>{e.hidden=e.dataset.view!==view});
  document.querySelectorAll('.tabs a').forEach(a=>a.toggleAttribute('aria-current',a.hash===(view==='credits'?'#credits':'#curriculum')));
  scrollTo(0,0);
  markYear()
 };
 window.addEventListener('hashchange',showView);
 showView()
}
