const cats=['공통교양','일반교양','MSC','전공'],grades=['A+','A','B+','B','C+','C','D+','D','F','P','NP'],key='graduation-check-v1';
const $=id=>document.getElementById(id);let state={sortMode:"category",totalGoal:null,goals:Object.fromEntries(cats.map(c=>[c,null])),courses:[],taken:[],planned:[]},filter='전체',editing=null;
function valid(s){return s&&(s.totalGoal===undefined||s.totalGoal===null||(Number.isFinite(s.totalGoal)&&s.totalGoal>=0&&s.totalGoal<=600))&&s.goals&&cats.every(c=>(c==='일반교양'&&s.goals[c]===undefined)||s.goals[c]===null||(Number.isFinite(s.goals[c])&&s.goals[c]>=0&&s.goals[c]<=300))&&Array.isArray(s.courses)&&s.courses.every(c=>typeof c.id==='string'&&typeof c.name==='string'&&c.name.trim()&&c.name.length<=100&&cats.includes(c.category)&&grades.includes(c.grade)&&Number.isFinite(c.credits)&&c.credits>0&&c.credits<=30)&&s.courses.every(c=>(c.year===undefined||c.year===null||(Number.isInteger(c.year)&&c.year>=1&&c.year<=6))&&(c.semester===undefined||c.semester===null||[1,2].includes(c.semester)))&&s.courses.every(c=>c.seasonal===undefined||typeof c.seasonal==='boolean')&&new Set(s.courses.map(c=>c.id)).size===s.courses.length&&[s.taken,s.planned].every(list=>list===undefined||(Array.isArray(list)&&list.length<=200&&list.every(n=>typeof n==='string'&&n.length<=100)))}
function normalize(s){return {sortMode:["category","name","registered"].includes(s.sortMode)?s.sortMode:"category",totalGoal:s.totalGoal??null,goals:Object.fromEntries(cats.map(c=>[c,s.goals[c]??null])),courses:s.courses.map(c=>({...c,seasonal:c.seasonal??false,year:c.year??null,semester:c.semester??null})),taken:[...new Set(s.taken)],planned:[...new Set(s.planned)].filter(n=>!s.taken?.includes(n))}}
try{const s=JSON.parse(localStorage.getItem(key));if(valid(s))state=normalize(s)}catch{}
function toast(t){$('toast').textContent=t;$('toast').style.display='block';clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>$('toast').style.display='none',2600)}
// 저장에 성공한 기록만 화면과 계정에 반영한다.
function store(next){
 try{localStorage.setItem(key,JSON.stringify(next))}
 catch{
  const alert=document.querySelector('dialog[open] [role="alert"]');
  const message='기기에 저장하지 못했어요. 브라우저 저장 공간을 확인하고 다시 시도해 주세요.';
  if(alert)alert.textContent=message;else toast(message);
  return false
 }
 state=next;
 return true
}
function save(next){
 if(!store(next))return false;
 window.dispatchEvent(new Event('recordsaved'));
 return true
}
function download(text,name){const a=el('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function earned(cat){return state.courses.filter(c=>c.category===cat&&!['F','NP'].includes(c.grade)).reduce((n,c)=>n+c.credits,0)}
function gpa(category=null,courses=state.courses){
 const points={'A+':4.5,A:4,'B+':3.5,B:3,'C+':2.5,C:2,'D+':1.5,D:1,F:0};
 const rows=courses.filter(c=>(category===null||c.category===category)&&Object.hasOwn(points,c.grade));
 const credits=rows.reduce((n,c)=>n+c.credits,0);
 return credits?rows.reduce((n,c)=>n+c.credits*points[c.grade],0)/credits:null
}

// 화면에 보여주는 분류 순서. 저장 형식의 순서(cats)와는 별개다.
const order=['전공','MSC','공통교양','일반교양'];
const catClass={'전공':'cat-major','MSC':'cat-msc','공통교양':'cat-core','일반교양':'cat-general'};
const notEarned=['F','NP'];
function fmt(n){return String(Number(n.toFixed(2)))}
function categoryLabel(cat){return ({'공통교양':'공교','일반교양':'일교'})[cat]||cat}
function groupCredits(rows){return rows.filter(c=>!notEarned.includes(c.grade)).reduce((n,c)=>n+c.credits,0)}
function sortCourses(rows,mode=state.sortMode){
 const copy=[...rows];
 if(mode==='category')copy.sort((a,b)=>order.indexOf(a.category)-order.indexOf(b.category));
 else if(mode==='name')copy.sort((a,b)=>a.name.localeCompare(b.name,'ko'));
 copy.sort((a,b)=>Number(Boolean(a.seasonal))-Number(Boolean(b.seasonal)));
 return copy
}

// 한 분류의 초과 학점은 다른 분류의 부족분을 채우지 못한다.
// 그래서 총 부족분과 분류별 부족분의 합 중 큰 값이 최소로 남은 학점이다.
function remaining(){
 const total=groupCredits(state.courses);
 const categoryGap=cats.reduce((n,cat)=>n+Math.max(0,(state.goals[cat]??0)-earned(cat)),0);
 const totalGap=Math.max(0,(state.totalGoal??0)-total);
 const missing=order.filter(cat=>state.goals[cat]===null).map(categoryLabel);
 if(state.totalGoal===null)missing.push('총 학점');
 return {total,categoryGap,totalGap,missing,credits:Math.max(categoryGap,totalGap)}
}
function remainingNote({categoryGap,totalGap,missing,credits}){
 if(missing.length===cats.length+1)return '졸업 기준에서 필요한 학점을 입력하면 남은 학점을 계산해요.';
 if(missing.length)return `아직 입력하지 않은 기준: ${missing.join(', ')}`;
 if(credits===0)return '필수 과목 같은 세부 요건은 학교 기준으로 확인하세요.';
 if(categoryGap>totalGap)return totalGap===0
  ?`총 학점은 채웠지만, 분류별로 모자란 ${fmt(categoryGap)}학점을 더 들어야 해요.`
  :`총 학점은 ${fmt(totalGap)}학점 남았지만, 분류별 기준까지 채우려면 ${fmt(categoryGap)}학점이 필요해요.`;
 if(totalGap>categoryGap)return categoryGap===0
  ?'분류별 기준은 모두 채웠어요. 총 학점만 더 채우면 돼요.'
  :`분류별로 모자란 ${fmt(categoryGap)}학점 외에 ${fmt(totalGap-categoryGap)}학점을 더 들어야 해요.`;
 return '분류별로 모자란 학점을 채우면 총 학점도 채워져요.'
}

function renderHero(){
 const r=remaining(),headline=$('headline'),none=r.missing.length===cats.length+1;
 headline.replaceChildren();
 headline.className=none||r.credits===0?'message':'';
 if(none)headline.textContent='졸업 기준을 먼저 입력해 주세요';
 else if(r.credits===0)headline.textContent=r.missing.length?'입력한 기준은 모두 채웠어요':'졸업 학점 기준을 모두 채웠어요';
 else{
  const number=el('strong',fmt(r.credits));
  number.append(el('small','학점'));
  headline.append(el('span','졸업까지 최소'),' ',number)
 }
 $('note').textContent=remainingNote(r);
 // 기준이 없을 때는 먼저 해야 할 ‘졸업 기준’ 버튼을 강조한다.
 $('opengoals').classList.toggle('primary',none);
 $('add').classList.toggle('primary',!none);

 $('gpaoverview').replaceChildren();
 for(const [label,category] of [['전체 평점',null],['전공 평점','전공']]){
  const value=gpa(category),group=el('div'),score=el('dd');
  score.append(el('strong',value===null?'–':value.toFixed(2)),' / 4.5');
  group.append(el('dt',label),score);
  $('gpaoverview').append(group)
 }

 $('totaltext').textContent=state.totalGoal===null?`총 ${fmt(r.total)}학점 이수`:`총 ${fmt(state.totalGoal)}학점 중 ${fmt(r.total)}학점 이수`;
 // 고리 한 바퀴는 총 기준 학점. 기준이 없으면 비율을 알 수 없으므로 채우지 않는다.
 const round=2*Math.PI*108,gap=5,scale=state.totalGoal===null?0:Math.max(state.totalGoal,r.total);
 let start=0;
 for(const cat of order){
  const seg=document.querySelector('.seg.'+catClass[cat]),credits=earned(cat),length=scale?credits/scale*round:0;
  seg.style.strokeDasharray=`${length?Math.max(length-gap,1):0} ${round}`;
  seg.style.strokeDashoffset=-start-gap/2;
  seg.firstElementChild.textContent=`${cat} ${fmt(credits)}학점`;
  start+=length
 }
}

function renderOverview(){
 $('overview').replaceChildren();
 for(const cat of order){
  const goal=state.goals[cat],n=earned(cat),set=goal!==null,done=set&&n>=goal;
  const box=el('div',undefined,'category '+catClass[cat]),head=el('div',undefined,'categoryhead');
  head.append(el('h2',cat),el('span',!set?'기준 없음':done?'✓ 충족':`${fmt(goal-n)}학점 남음`,done?'status done':'status'));
  const numbers=el('p',undefined,'numbers'),unit=el('span',undefined,'goal');
  if(set)unit.append(el('span','/ '),el('span',`${fmt(goal)}학점`));else unit.append('학점');
  numbers.append(el('strong',fmt(n)),' ',unit);
  const bar=el('div',undefined,'bar'),fill=el('span');
  bar.setAttribute('aria-hidden','true');
  fill.style.width=(!set?0:done?100:n/goal*100)+'%';
  bar.append(fill);
  box.append(head,numbers,bar);
  $('overview').append(box)
 }
}

function courseRow(c){
 const excluded=notEarned.includes(c.grade),item=el('li',undefined,'courseitem');
 const row=el('button',undefined,'course '+catClass[c.category]+(excluded?' excluded':'')+(c.seasonal?' seasonal':''));
 row.type='button';
 row.dataset.course=c.id;
 row.setAttribute('aria-label',`${c.name}, ${c.category}, ${fmt(c.credits)}학점${excluded?' (취득 학점에서 제외)':''}, 성적 ${c.grade}${c.seasonal?', 계절학기':''}. 수정`);
 const name=el('span',undefined,'coursename'),text=el('span',c.name,'coursetitle');
 name.title=c.name;
 if(c.seasonal)name.append(el('span','계절','seasonmark'));
 name.append(text);
 row.append(el('span',categoryLabel(c.category),'tag'),name,el('span',fmt(c.credits),'coursecredits'),el('span',c.grade,'coursegrade'));
 row.onclick=()=>openEdit(c);
 item.append(row);
 return item
}
function courseList(rows){const list=el('ul');rows.forEach(c=>list.append(courseRow(c)));return list}
function semesterPanel(year,semester,rows){
 const panel=el('section',undefined,'semester'),head=el('div',undefined,'semesterhead'),add=el('button','+ 추가','semesteradd');
 add.type='button';
 add.setAttribute('aria-label',`${year}학년 ${semester}학기 과목 추가`);
 add.onclick=()=>openAdd(year,semester);
 head.append(el('h4',`${semester}학기`));
 if(rows.length)head.append(el('span',`${fmt(groupCredits(rows))}학점`));
 const semesterGpa=gpa(null,rows);
 if(semesterGpa!==null)head.append(el('span',`평점 ${semesterGpa.toFixed(2)}`,'semestergpa'));
 head.append(add);
 panel.append(head);
 if(rows.length)panel.append(courseList(rows));
 // 기록이 통째로 비었으면 목록 위의 안내 하나로 충분하다.
 else if(state.courses.length)panel.append(el('p',filter==='전체'?'아직 과목이 없어요':'이 분류의 과목이 없어요','semesterempty'));
 return panel
}
function renderCourses(){
 $('sort').value=state.sortMode;
 $('listhint').textContent=state.courses.length?'과목을 누르면 수정하거나 삭제할 수 있어요.':'아직 과목이 없어요';
 document.querySelectorAll('.filter').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));

 const rows=sortCourses(state.courses.filter(c=>filter==='전체'||c.category===filter));
 $('count').textContent=filter==='전체'?rows.length:`${rows.length} / ${state.courses.length}`;
 const maxYear=Math.max(4,...state.courses.map(c=>c.year||0));
 $('yeargroups').replaceChildren();
 for(let year=1;year<=maxYear;year++){
  const yearRows=rows.filter(c=>c.year===year&&c.semester);
  const group=el('section',undefined,'year'),head=el('div',undefined,'yearhead');
  head.append(el('h3',`${year}학년`),el('span',`${fmt(groupCredits(yearRows))}학점`));
  group.append(head,...[1,2].map(s=>semesterPanel(year,s,yearRows.filter(c=>c.semester===s))));
  $('yeargroups').append(group)
 }

 const loose=rows.filter(c=>!c.year||!c.semester);
 $('unassigned').replaceChildren();
 if(loose.length){
  const section=el('section',undefined,'unassigned');
  section.append(el('h2','학기 미지정'),el('p','과목을 눌러 수강 학년과 학기를 정해 주세요.','note'),courseList(loose));
  $('unassigned').append(section)
 }
}
function render(){renderHero();renderOverview();renderCourses();renderCurriculum()}

function openCourseDialog(course,title){
 editing=course.id??null;
 $('formtitle').textContent=title;
 $('name').setCustomValidity('');
 for(const k of ['name','credits','grade','year','semester'])$(k).value=course[k]??'';
 $('courseform').elements.category.value=course.category;
 $('seasonal').checked=course.seasonal===true;
 $('formstatus').textContent='';
 $('submit').textContent=editing?'저장':'추가';
 $('more').hidden=!!editing;
 $('delete').hidden=!editing;
 showForm($('coursedialog'));
 $('name').focus()
}
function openEdit(course){openCourseDialog(course,'과목 수정')}
function openAdd(year,semester){
 openCourseDialog({year,semester,credits:3,grade:'A+',category:filter==='전체'?'전공':filter},'과목 추가')
}
function readCourse(){
 return {id:editing||crypto.randomUUID(),name:$('name').value.trim(),seasonal:$('seasonal').checked,category:$('courseform').elements.category.value,credits:Number($('credits').value),year:$('year').value?Number($('year').value):null,semester:$('semester').value?Number($('semester').value):null,grade:$('grade').value}
}
// 저장하면 목록을 다시 그리므로, 키보드 위치를 저장한 과목으로 옮긴다.
function focusCourse(id){
 const row=[...document.querySelectorAll('[data-course]')].find(b=>b.dataset.course===id);
 (row||$('add')).focus()
}

// --- 화면 연결: 테스트는 이 줄 위까지만 실행한다 ---
function showForm(dialog){
 const form=dialog.querySelector('form');
 dialog.querySelector('[role="alert"]').textContent='';
 let outside=false;
 const values=()=>JSON.stringify([...form.querySelectorAll('input,select')].map(field=>
  [field.value,field.checked,field.validity.badInput]));
 const initial=values();
 const onBackdrop=e=>{
  const r=dialog.getBoundingClientRect();
  return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)
 };
 dialog.onpointerdown=e=>{outside=onBackdrop(e)};
 dialog.onclick=e=>{
  if(outside&&onBackdrop(e)&&values()===initial)dialog.close();
  outside=false
 };
 if(!dialog.open)dialog.showModal()
}
grades.forEach(g=>$('grade').append(el('option',g)));
for(const cat of order){
 const label=el('label',undefined,'choice '+catClass[cat]),input=el('input');
 Object.assign(input,{type:'radio',name:'category',value:cat,required:true});
 input.setAttribute('aria-label',cat);
 label.append(input,el('span',cat));
 $('categories').append(label)
}
for(const cat of ['전체',...order]){
 const b=el('button',categoryLabel(cat),'filter');
 b.type='button';
 b.dataset.filter=cat;
 b.onclick=()=>{filter=cat;renderCourses()};
 $('filters').append(b)
}
for(const [id,text,max] of [['goal-total','총 졸업 학점',600],...order.map(cat=>['goal-'+cat,cat,300])]){
 const row=el('div',undefined,'goalfield'),label=el('label',text),input=el('input');
 label.htmlFor=id;
 Object.assign(input,{id,type:'number',min:'0',max:String(max),step:'0.5',placeholder:'미입력'});
 row.append(label,input,el('span','학점'));
 $('goalfields').append(row)
}

$('sort').onchange=()=>{if(save({...state,sortMode:$('sort').value}))renderCourses();else $('sort').value=state.sortMode};
$('add').onclick=()=>{
 // 이어서 입력하기 쉽도록 마지막으로 등록한 학기에서 시작한다.
 const last=state.courses.findLast(c=>c.year&&c.semester);
 openAdd(last?.year??1,last?.semester??1)
};
$('cancel').onclick=()=>$('coursedialog').close();
$('name').oninput=()=>$('name').setCustomValidity('');
$('courseform').onkeydown=e=>{
 if(!editing&&e.ctrlKey&&e.key==='Enter'&&!e.isComposing){
  e.preventDefault();
  $('courseform').requestSubmit($('more'))
 }
};
$('courseform').onsubmit=e=>{
 e.preventDefault();
 const c=readCourse(),keepOpen=e.submitter===$('more');
 if(!c.name){$('name').setCustomValidity('과목명을 입력하세요.');$('name').reportValidity();return}
 $('formstatus').textContent='';
 const courses=editing?state.courses.map(x=>x.id===editing?c:x):[...state.courses,c];
 if(!save({...state,courses}))return;
 // 다른 분류로 저장한 과목이 필터에 가려지지 않게 한다.
 if(filter!=='전체'&&filter!==c.category)filter='전체';
 render();
 if(keepOpen){
  $('formstatus').textContent=`‘${c.name}’ 과목을 추가했어요.`;
  $('name').value='';
  showForm($('coursedialog'));
  $('name').focus();
  return
 }
 $('coursedialog').close();
 focusCourse(c.id);
 toast('과목을 저장했어요.')
};
$('delete').onclick=()=>{
 const course=state.courses.find(c=>c.id===editing);
 if(!course||!confirm(`‘${course.name}’ 과목을 삭제할까요?`))return;
 if(!save({...state,courses:state.courses.filter(c=>c.id!==editing)}))return;
 render();
 $('coursedialog').close();
 $('add').focus({preventScroll:true});
 toast('과목을 삭제했어요.')
};

$('opengoals').onclick=()=>{
 $('goal-total').value=state.totalGoal??'';
 cats.forEach(cat=>{$('goal-'+cat).value=state.goals[cat]??''});
 showForm($('goalsdialog'));
 $('goal-total').focus()
};
$('cancelgoals').onclick=()=>$('goalsdialog').close();
$('goalsform').onsubmit=e=>{
 e.preventDefault();
 const read=id=>$(id).value===''?null:Number($(id).value);
 const goals=Object.fromEntries(cats.map(cat=>[cat,read('goal-'+cat)]));
 if(!save({...state,totalGoal:read('goal-total'),goals}))return;
 render();
 $('goalsdialog').close();
 toast('졸업 기준을 저장했어요.')
};

$('export').onclick=()=>download(JSON.stringify(state,null,2),'졸업체크-기록.json');
$('import').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const f=e.target.files[0];
 if(!f)return;
 try{
  if(f.size>2000000)throw Error();
  const s=JSON.parse(await f.text());
  if(!valid(s))throw Error();
  if((state.courses.length||state.taken.length||state.planned.length)&&!confirm('현재 기록을 불러온 기록으로 교체할까요?'))return;
  if(!save(normalize(s)))return;
  render();
  toast('기록을 불러왔어요.')
 }catch{toast('올바른 졸업 체크 기록 파일을 선택하세요.')}finally{e.target.value=''}
};
// 다른 탭에서 바꾼 기록을 따라간다. 그러지 않으면 이 탭의 오래된 기록이 덮어쓴다.
window.addEventListener('storage',e=>{
 if(e.key!==key||!e.newValue)return;
 try{const s=JSON.parse(e.newValue);if(valid(s)){state=normalize(s);render()}}catch{}
});
render();
