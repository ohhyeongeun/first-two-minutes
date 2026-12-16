"use strict";
const C=window.FirstTwo,$=(id)=>document.getElementById(id),KEY="first-two.v1";
let s=C.clean(), storage=true, audio=null;
function armAudio(){ if(!s.sound)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audio??=new AC();void audio.resume().catch(()=>{});}catch{} }
function chime(){ if(!s.sound||!audio||audio.state!=="running")return;try{const o=audio.createOscillator(),g=audio.createGain(),n=audio.currentTime;o.frequency.value=540;g.gain.setValueAtTime(.001,n);g.gain.exponentialRampToValueAtTime(.11,n+.03);g.gain.exponentialRampToValueAtTime(.001,n+.35);o.connect(g);g.connect(audio.destination);o.start(n);o.stop(n+.36);}catch{} }
try{s=C.recover(localStorage.getItem(KEY));}catch{storage=false;}
const input=$("task"),step=$("step"),start=$("start"),note=$("note"),notes=$("notes"),status=$("status");
input.value=s.task;step.value=s.step;$("sound").checked=s.sound;
function save(){try{localStorage.setItem(KEY,JSON.stringify(s));}catch{storage=false;} if(!storage)$("storage").textContent="저장 공간을 사용할 수 없어 이 탭을 닫으면 입력 내용이 사라질 수 있어요.";}
function say(msg){if(status.textContent!==msg)status.textContent=msg;}
function paint(){
 const now=Date.now(),lastDeadline=s.timer?.end??0,t=C.settle(s.timer,now);
 if(t!==s.timer){s.timer=t;save();if(now<=lastDeadline+2500)chime();}
 const phase=t?.phase, running=phase==="running", paused=phase==="paused", active=running||paused, done=phase==="finished", closed=phase==="closed";
 const ms=t?C.left(t,now):s.minutes*60000;
 document.body.classList.toggle("quiet-mode",s.quiet);
 $("quiet").setAttribute("aria-pressed",String(s.quiet));$("quiet").textContent=s.quiet?"집중 화면 끄기":"집중 화면";
 $("mode").textContent=t?.kind==="break"&&!closed?"쉬는 시간":"시작 타이머";
 $("digits").textContent=C.clock(ms);$("bar").style.width=(t?100*(1-ms/t.total):0)+"%";
 const focus=s.step.trim()||s.task.trim();$("focus-text").hidden=!(focus&&(s.quiet||active||done));$("focus-text").textContent=focus;
 $("custom").disabled=active;$("custom-form").querySelector("button").disabled=active;
 start.hidden=done;start.textContent=running?"일시정지":paused?"이어서 하기":s.minutes+"분 시작";
 $("reset").hidden=!active;$("after").hidden=!done;
 document.querySelectorAll("[data-min]").forEach(b=>{b.disabled=active;b.setAttribute("aria-pressed",String(+b.dataset.min===(t?.kind==="focus"&&!closed?t.total/60000:s.minutes)));});
 say(running?(t.kind==="break"?"지금은 잠깐 쉬어도 돼요.":"정해둔 첫 행동에만 집중해 보세요."):paused?"멈춰 있어요. 준비되면 이어서 하세요.":done?(t.kind==="break"?"쉬는 시간이 끝났어요.":"시간이 끝났어요. 여기서 멈춰도 괜찮아요."):closed?"여기까지 했어요. 준비되면 또 시작해요.":"지금은 "+s.minutes+"분만 해봐요.");
}
function begin(min,kind){armAudio();s.timer=C.begin(min,kind,Date.now());save();paint();start.focus();}
function list(focusIndex){
 notes.replaceChildren();$("empty").hidden=s.notes.length>0;
 s.notes.forEach((text,i)=>{const li=document.createElement("li"),span=document.createElement("span"),del=document.createElement("button");span.textContent=text;del.textContent="지우기";del.type="button";del.setAttribute("aria-label","생각 지우기: "+text);
 del.addEventListener("click",()=>{s.notes.splice(i,1);save();list(i);});li.append(span,del);notes.append(li);});
 if(Number.isInteger(focusIndex)){const targets=notes.querySelectorAll("button");(targets[Math.min(focusIndex,targets.length-1)]||note).focus();}
}
for(const [el,key] of [[input,"task"],[step,"step"]])el.addEventListener("input",()=>{s[key]=el.value;if(key==="task")clearSuggestions();save();paint();});
document.querySelectorAll("[data-idea]").forEach(b=>b.addEventListener("click",()=>{s.step=step.value=b.dataset.idea;save();paint();step.focus();}));
document.querySelectorAll("[data-min]").forEach(b=>b.addEventListener("click",()=>{s.minutes=+b.dataset.min;s.timer=null;save();paint();}));
$("quiet").addEventListener("click",()=>{s.quiet=!s.quiet;save();paint();});
start.addEventListener("click",()=>{if(["running","paused"].includes(s.timer?.phase)){armAudio();s.timer=C.toggle(s.timer,Date.now());save();paint();}else begin(s.minutes,"focus");});
$("reset").addEventListener("click",()=>{s.timer=null;save();paint();start.focus();});
$("more").addEventListener("click",()=>begin(5,"focus"));
$("rest").addEventListener("click",()=>begin(3,"break"));
$("done").addEventListener("click",()=>{s.timer={...s.timer,phase:"closed",left:s.minutes*60000,total:s.minutes*60000};save();paint();start.focus();});
$("park-form").addEventListener("submit",e=>{e.preventDefault();const text=note.value.trim();if(!text){note.setCustomValidity("보관할 내용을 입력해 주세요.");note.reportValidity();return;} if(s.notes.length>=30){note.setCustomValidity("보관함이 가득 찼어요. 항목 하나를 지운 뒤 다시 시도해 주세요.");note.reportValidity();return;}s.notes.unshift(text);note.value="";save();list();note.focus();});
note.addEventListener("input",()=>note.setCustomValidity(""));
notes.addEventListener("click",()=>note.setCustomValidity(""));
$("wipe").addEventListener("click",()=>{if(!window.confirm("이 브라우저의 첫 2분 기록을 모두 지울까요?"))return;s=C.clean();input.value=step.value=note.value=$("custom").value="";$("sound").checked=false;clearSuggestions();note.setCustomValidity("");save();list();paint();$("clear").open=false;input.focus();});
function clearSuggestions(){$("suggestions").replaceChildren();$("suggestions").hidden=true;$("suggest").setAttribute("aria-expanded","false");$("suggest-status").textContent="";}
$("suggest").addEventListener("click",()=>{const ul=$("suggestions");ul.replaceChildren();for(const idea of window.FirstActions.suggest(input.value)){const li=document.createElement("li"),btn=document.createElement("button");btn.type="button";btn.textContent=idea;btn.addEventListener("click",()=>{s.step=step.value=idea;save();paint();step.focus();});li.append(btn);ul.append(li);}ul.hidden=false;$("suggest").setAttribute("aria-expanded","true");$("suggest-status").textContent="후보 3개. 하나를 고르면 첫 행동 칸에 들어가요.";});
$("custom-form").addEventListener("submit",e=>{e.preventDefault();const n=$("custom").valueAsNumber;if(!C.validMinutes(n)||["running","paused"].includes(s.timer?.phase))return;s.minutes=n;s.timer=null;save();paint();start.focus();});
$("sound").addEventListener("change",()=>{s.sound=$("sound").checked;if(s.sound)armAudio();save();});
save();list();paint();setInterval(paint,250);document.addEventListener("visibilitychange",paint);window.addEventListener("pageshow",paint);

