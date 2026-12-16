const a=require('node:assert/strict'),C=require('./dist/core.js');
const t=C.begin(2,'focus',1000);
a.equal(C.clock(C.left(t,1000)),'02:00');
a.equal(C.clock(C.left(t,61000)),'01:00');
const p=C.toggle(t,61000);a.equal(p.phase,'paused');a.equal(C.left(p,999999),60000);
const r=C.toggle(p,181000);a.equal(r.end,241000);
a.equal(C.settle(r,241001).phase,'finished');
a.equal(C.settle(C.recover(JSON.stringify({...C.clean(),timer:t})).timer,999999).left,0);
a.equal(C.begin(3,'break',0).total,180000);
a.throws(()=>C.begin(61,'focus',0));
a.deepEqual(C.recover('broken'),C.clean());
a.equal(C.recover(JSON.stringify({timer:{phase:'running'},notes:[' a ',1,'']})).notes[0],'a');
a.equal(C.recover(JSON.stringify({timer:{phase:'running'}})).timer,null);
a.equal(C.begin(60,'focus',0).total,3600000);
a.equal(C.recover(JSON.stringify({...C.clean(),minutes:48,sound:true})).minutes,48);
a.equal(C.recover(JSON.stringify({...C.clean(),sound:true})).sound,true);
const {suggest}=require('./dist/ideas.js');
for(const task of ['토익 공부','깃허브 버그 수정','모르는 일',' ','<script>alert(1)</script>']){const ideas=suggest(task);a.equal(ideas.length,3);a.equal(new Set(ideas).size,3);a.ok(ideas.every(x=>x.length<=140));}
a.match(suggest('토익 공부')[0],/교재/);a.match(suggest('냉장고 구매')[0],/냉장고 구매/);
console.log('Timer, persistence and action suggestion tests passed.');

