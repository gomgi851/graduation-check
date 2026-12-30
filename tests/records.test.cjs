const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const source=readFileSync('dist/app.js','utf8').split('// --- 화면 연결')[0];
function context(saved=null){const ctx=vm.createContext({document:{getElementById(){}},localStorage:{getItem(){return JSON.stringify(saved)}}});vm.runInContext(source,ctx);return ctx}
const record={goals:{'공통교양':12,MSC:18,'전공':60},courses:[{id:'old',name:'이전 과목',category:'전공',credits:3,grade:'A+'}]};
test('이전 기록에 수강 정보가 없어도 학점과 과목을 보존',()=>{const ctx=context(record);assert.equal(vm.runInContext('state.courses[0].year',ctx),null);assert.equal(vm.runInContext('state.courses[0].semester',ctx),null);assert.equal(vm.runInContext("earned('전공')",ctx),3)});
test('학년·학기는 저장 후 복원되고 범위를 검증',()=>{const saved=structuredClone(record);saved.courses[0].year=2;saved.courses[0].semester=2;const ctx=context(saved);assert.equal(vm.runInContext('state.courses[0].year',ctx),2);assert.equal(vm.runInContext('state.courses[0].semester',ctx),2);for(const [field,value] of [['year',7],['year',0],['year',1.5],['semester',3]]){ctx.payload=structuredClone(saved);ctx.payload.courses[0][field]=value;assert.equal(vm.runInContext('valid(payload)',ctx),false)}});
test('F(예전 NP 포함) 제외, P 포함 및 학기별 취득 학점 합산',()=>{const ctx=context();ctx.payload={...record,courses:['A+','F','P','NP'].map((grade,i)=>({...record.courses[0],id:String(i),grade,year:1,semester:i<2?1:2}))};vm.runInContext('state=normalize(payload)',ctx);assert.equal(vm.runInContext("earned('전공')",ctx),6);assert.equal(vm.runInContext('groupCredits(state.courses.filter(c=>c.semester===1))',ctx),3);assert.equal(vm.runInContext('groupCredits(state.courses.filter(c=>c.semester===2))',ctx),3);assert.equal(vm.runInContext("grades.includes('A0')",ctx),false)});
test('이전 JSON과 새 JSON 모두 유효, 중복 ID는 거부',()=>{const ctx=context();ctx.payload=structuredClone(record);assert.equal(vm.runInContext('valid(payload)',ctx),true);ctx.payload.courses.push({...ctx.payload.courses[0]});assert.equal(vm.runInContext('valid(payload)',ctx),false)});

test('총 요구 학점은 이전 기록에서 미설정으로 복원하고 새 기록에서 보존',()=>{const old=context(record);assert.equal(vm.runInContext('state.totalGoal',old),null);const saved={...record,totalGoal:130};const ctx=context(saved);assert.equal(vm.runInContext('state.totalGoal',ctx),130);ctx.payload={...record,totalGoal:-1};assert.equal(vm.runInContext('valid(payload)',ctx),false);ctx.payload={...record,totalGoal:601};assert.equal(vm.runInContext('valid(payload)',ctx),false)});

test('전체·전공 평점은 학점으로 가중하고 F 포함, P 제외',()=>{const ctx=context();ctx.payload={...record,courses:[['A+',3,'전공'],['B',1,'전공'],['F',2,'MSC'],['P',3,'전공'],['P',2,'전공']].map(([grade,credits,category],i)=>({...record.courses[0],id:String(i),grade,credits,category}))};vm.runInContext('state=normalize(payload)',ctx);assert.equal(vm.runInContext('gpa()',ctx),2.75);assert.equal(vm.runInContext("gpa('전공')",ctx),4.125);assert.equal(vm.runInContext("gpa('공통교양')",ctx),null);vm.runInContext("state.courses=state.courses.filter(c=>['P','P'].includes(c.grade))",ctx);assert.equal(vm.runInContext('gpa()',ctx),null)});

test('3분류 기존 기록은 보존하고 일반교양 기준만 미설정으로 추가',()=>{const ctx=context(record);assert.equal(vm.runInContext("state.goals['일반교양']",ctx),null);assert.equal(vm.runInContext("state.goals['공통교양']",ctx),12);assert.equal(vm.runInContext("state.courses[0].category",ctx),'전공');assert.equal(vm.runInContext('valid(state)',ctx),true)});
test('일반교양은 별도 합산하며 전체 평점에 포함, 전공 평점에서는 제외',()=>{const ctx=context();ctx.payload={...record,goals:{...record.goals,'일반교양':6},courses:[record.courses[0],{...record.courses[0],id:'general',category:'일반교양',grade:'B',credits:3}]};vm.runInContext('state=normalize(payload)',ctx);assert.equal(vm.runInContext('valid(state)',ctx),true);assert.equal(vm.runInContext("earned('일반교양')",ctx),3);assert.equal(vm.runInContext("earned('공통교양')",ctx),0);assert.equal(vm.runInContext('gpa()',ctx),3.75);assert.equal(vm.runInContext("gpa('전공')",ctx),4.5)});

test('분류순으로 색을 모으고 등록순 복원, 정렬은 원본 순서를 보존',()=>{const ctx=context();ctx.payload=['일반교양','전공','공통교양','MSC','전공'].map((category,i)=>({...record.courses[0],id:String(i),category}));assert.equal(vm.runInContext("sortCourses(payload,'category').map(c=>c.category).join(',')",ctx),'전공,전공,MSC,공통교양,일반교양');assert.equal(vm.runInContext("sortCourses(payload,'registered').map(c=>c.id).join(',')",ctx),'0,1,2,3,4');assert.equal(vm.runInContext('payload[0].category',ctx),'일반교양');assert.equal(vm.runInContext('state.sortMode',ctx),'category')});

test('계절학기 여부는 기존 기록에서 false로 복원, 저장 유지 및 학점·평점 영향 없음',()=>{const old=context(record);assert.equal(vm.runInContext('state.courses[0].seasonal',old),false);const saved=structuredClone(record);saved.courses[0].seasonal=true;const ctx=context(saved);assert.equal(vm.runInContext('state.courses[0].seasonal',ctx),true);assert.equal(vm.runInContext("earned('전공')",ctx),3);assert.equal(vm.runInContext('gpa()',ctx),4.5);ctx.payload=structuredClone(saved);ctx.payload.courses[0].seasonal='yes';assert.equal(vm.runInContext('valid(payload)',ctx),false)});

function remainingFor(totalGoal,goals,courses){const ctx=context();ctx.payload={totalGoal,goals:{'공통교양':0,'일반교양':0,MSC:0,'전공':0,...goals},courses:courses.map(([category,credits,grade='A'],i)=>({...record.courses[0],id:String(i),category,credits,grade}))};vm.runInContext('state=normalize(payload)',ctx);return {...vm.runInContext('remaining()',ctx),missing:[...vm.runInContext('remaining().missing',ctx)]}}
test('초과한 분류의 학점은 다른 분류의 부족분을 채우지 않음',()=>{const r=remainingFor(140,{'공통교양':14,'일반교양':9,MSC:30,'전공':84},[['공통교양',20],['일반교양',15],['MSC',30],['전공',15]]);assert.equal(r.totalGap,60);assert.equal(r.categoryGap,69);assert.equal(r.credits,69)});
test('총 학점이 더 부족하면 총 부족분을 사용',()=>{const r=remainingFor(20,{'전공':6},[['전공',3]]);assert.equal(r.categoryGap,3);assert.equal(r.credits,17)});
test('총 학점을 채워도 분류가 부족하면 남은 학점으로 계산',()=>{const r=remainingFor(9,{'전공':6},[['전공',3],['MSC',6]]);assert.equal(r.totalGap,0);assert.equal(r.credits,3)});
test('F(예전 NP 포함)는 남은 학점을 줄이지 않음',()=>{const r=remainingFor(6,{'전공':6},[['전공',3,'F'],['전공',3,'NP']]);assert.equal(r.credits,6)});
test('입력하지 않은 기준은 0점 기준과 구분',()=>{const r=remainingFor(null,{'전공':3,MSC:null},[['전공',3]]);assert.equal(r.credits,0);assert.deepEqual(r.missing,['MSC','총 학점']);assert.deepEqual(remainingFor(0,{},[]).missing,[])});

 test('학기별 평점은 다른 학기와 분리해 계산하고 P만 있으면 미표시',()=>{const ctx=context();ctx.payload={...record,courses:[['A+',3,1],['F',1,1],['P',2,1],['B',3,2],['P',2,2]].map(([grade,credits,semester],i)=>({...record.courses[0],id:String(i),grade,credits,year:1,semester}))};vm.runInContext('state=normalize(payload)',ctx);assert.equal(vm.runInContext('gpa(null,state.courses.filter(c=>c.semester===1))',ctx),3.375);assert.equal(vm.runInContext('gpa(null,state.courses.filter(c=>c.semester===2))',ctx),3);assert.equal(vm.runInContext("gpa(null,state.courses.filter(c=>['P','P'].includes(c.grade)))",ctx),null)});

test('모든 정렬에서 계절 과목은 맨 아래에 모이고 각 그룹의 정렬과 원본은 보존',()=>{const ctx=context();ctx.payload=[['s1','가','전공',true],['r1','다','일반교양',false],['s2','나','MSC',true],['r2','라','전공',false]].map(([id,name,category,seasonal])=>({...record.courses[0],id,name,category,seasonal}));for(const [mode,expected] of [['registered','r1,r2,s1,s2'],['category','r2,r1,s1,s2'],['name','r1,r2,s1,s2']])assert.equal(vm.runInContext(`sortCourses(payload,'${mode}').map(c=>c.id).join(',')`,ctx),expected);assert.equal(ctx.payload.map(c=>c.id).join(','),'s1,r1,s2,r2')});

test('필터 중에는 과목 수와 학기 학점·평점이 모두 보이는 과목 기준',()=>{
 const ctx=context();
 const node=()=>({children:[],dataset:{},append(...x){this.children.push(...x)},replaceChildren(){this.children=[]},setAttribute(){}});
 const nodes={},text=n=>typeof n==='string'?n:(n.textContent??'')+n.children.map(text).join(' ');
 ctx.document={createElement:node,getElementById:id=>nodes[id]??=node(),querySelectorAll:()=>[]};
 ctx.payload={...record,courses:[['전공','A+'],['MSC','C'],['MSC','C']].map(([category,grade],i)=>({...record.courses[0],id:String(i),category,grade,year:1,semester:1}))};
 vm.runInContext('state=normalize(payload);renderCourses()',ctx);
 assert.equal(nodes.count.textContent,3);
 assert.match(text(nodes.yeargroups),/9학점 평점 2\.83/);
 vm.runInContext("filter='전공';renderCourses()",ctx);
 assert.equal(nodes.count.textContent,'1 / 3');
 assert.match(text(nodes.yeargroups),/3학점 평점 4\.50/);
 vm.runInContext("filter='공통교양';renderCourses()",ctx);
 assert.equal(nodes.count.textContent,'0 / 3');
 assert.doesNotMatch(text(nodes.yeargroups),/평점/);
});

test('기기 저장 실패 후 다시 추가해도 과목과 동기화 알림은 한 번만 반영',()=>{
 const ctx=context(record),alert={},events=[];
 ctx.document.querySelector=()=>alert;
 ctx.Event=Event;
 ctx.window={dispatchEvent:e=>events.push(e.type)};
 ctx.localStorage.setItem=()=>{throw Error('quota')};
 const add="save({...state,courses:[...state.courses,{...state.courses[0],id:'new'}]})";
 assert.equal(vm.runInContext(add,ctx),false);
 assert.match(alert.textContent,/저장하지 못했어요/);
 assert.equal(vm.runInContext('state.courses.length',ctx),1);
 assert.deepEqual(events,[]);
 let written;
 ctx.localStorage.setItem=(_,text)=>{written=JSON.parse(text)};
 assert.equal(vm.runInContext(add,ctx),true);
 assert.deepEqual(written.courses.map(c=>c.id),['old','new']);
 assert.equal(vm.runInContext('state.courses.length',ctx),2);
 assert.deepEqual(events,['recordsaved']);
});

test('이수체계도: 과목 이름은 겹치지 않고 선수 과목은 더 앞 학기에 있음',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync('dist/curriculum.js','utf8').split('// --- 화면 연결')[0],ctx);
 const list=vm.runInContext('curriculum',ctx),term=new Map(list.map(c=>[c.name,c.term]));
 assert.equal(term.size,46);
 assert.equal(new Set(list.map(c=>`${c.row},${c.term}`)).size,46);
 for(const c of list){assert.ok(vm.runInContext('modules',ctx)[c.module]||['BSM','설계'].includes(c.module),c.name);for(const p of c.pre)assert.ok(term.get(p)<c.term,`${p} → ${c.name}`)}
});
test('수강 체크는 이전 기록에서 빈 목록, 저장 후 복원, 잘못된 형식은 거부',()=>{
 assert.equal(vm.runInContext('state.taken.length',context(record)),0);
 const ctx=context({...record,taken:['자료구조','자료구조','알고리즘']});
 assert.equal(vm.runInContext('state.taken.join()',ctx),'자료구조,알고리즘');
 ctx.payload={...record,taken:['자료구조'],planned:['자료구조','인공지능']};
 assert.equal(vm.runInContext('normalize(payload).planned.join()',ctx),'인공지능');
 ctx.payload={...record,planned:'인공지능'};assert.equal(vm.runInContext('valid(payload)',ctx),false);
 for(const taken of ['자료구조',[1],null]){ctx.payload={...record,taken};assert.equal(vm.runInContext('valid(payload)',ctx),false)}
});

test('예전 기록의 NP는 거부하지 않고 F로 읽으며, 새로 고를 수는 없음',()=>{
 const saved=structuredClone(record);saved.courses[0].grade='NP';
 const ctx=context(saved);
 assert.equal(vm.runInContext('state.courses[0].grade',ctx),'F');
 assert.equal(vm.runInContext('gpa()',ctx),0);
 assert.equal(vm.runInContext("grades.includes('NP')",ctx),false);
});
