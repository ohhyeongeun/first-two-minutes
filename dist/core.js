(function(root){"use strict";
const durations=[2,5,10];
const validMinutes=(n)=>Number.isInteger(n)&&n>=1&&n<=60;
const clean=()=>({task:"",step:"",notes:[],minutes:2,quiet:false,sound:false,timer:null});
function validTimer(t){return !!t&&["focus","break"].includes(t.kind)&&["running","paused","finished","closed"].includes(t.phase)&&Number.isFinite(t.total)&&t.total>0&&t.total<=3600000&&Number.isFinite(t.left)&&t.left>=0&&t.left<=t.total&&Number.isFinite(t.end)&&t.end>=0;}
function recover(raw){try{const o=JSON.parse(raw); if(!o||typeof o!=="object")return clean();return {task:typeof o.task==="string"?o.task.slice(0,140):"",step:typeof o.step==="string"?o.step.slice(0,140):"",notes:Array.isArray(o.notes)?o.notes.filter(x=>typeof x==="string").map(x=>x.trim().slice(0,160)).filter(Boolean).slice(0,30):[],minutes:validMinutes(o.minutes)?o.minutes:2,quiet:o.quiet===true,sound:o.sound===true,timer:validTimer(o.timer)?o.timer:null};}catch{return clean();}}
function begin(min,kind,now){if(!((kind==="focus"&&validMinutes(min))||(kind==="break"&&min===3)))throw new Error("unknown duration");const total=min*60000;return {kind,phase:"running",end:now+total,total,left:total};}
function left(t,now){if(!t)return 0;return t.phase==="running"?Math.max(0,Math.min(t.total,t.end-now)):t.left;}
function settle(t,now){return t&&t.phase==="running"&&left(t,now)===0?{...t,phase:"finished",left:0,end:0}:t;}
function toggle(t,now){t=settle(t,now);if(!t)return t;if(t.phase==="running")return {...t,phase:"paused",left:left(t,now),end:0};if(t.phase==="paused")return {...t,phase:"running",end:now+t.left};return t;}
function clock(ms){const sec=Math.ceil(ms/1000);return [Math.floor(sec/60),sec%60].map(n=>String(n).padStart(2,"0")).join(":");}
const api={clean,recover,begin,left,settle,toggle,clock,durations,validMinutes};if(typeof module!=="undefined")module.exports=api;else root.FirstTwo=api;
})(typeof globalThis!=="undefined"?globalThis:this);
