"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const C = require("./dist/core.js");
const { suggest } = require("./dist/ideas.js");

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

test("Core timer state machine: begin, left, clock, toggle, settle, and close", () => {
  const t = C.begin(2, "focus", 1000);
  assert.equal(C.clock(C.left(t, 1000)), "02:00");
  assert.equal(C.clock(C.left(t, 61000)), "01:00");

  const paused = C.toggle(t, 61000);
  assert.equal(paused.phase, "paused");
  assert.equal(paused.end, 0);
  assert.equal(C.left(paused, 999999), 60000);

  const resumed = C.toggle(paused, 181000);
  assert.equal(resumed.phase, "running");
  assert.equal(resumed.end, 241000);

  const finished = C.settle(resumed, 241001);
  assert.equal(finished.phase, "finished");
  assert.equal(finished.left, 0);
  assert.equal(finished.end, 0);

  // close(minutes) resets kind to focus and sets valid closed timer state
  const closed = C.close(15);
  assert.deepEqual(closed, {
    kind: "focus",
    phase: "closed",
    end: 0,
    total: 900000,
    left: 900000
  });
  assert.equal(C.validTimer(closed), true);
  assert.throws(() => C.close(0));
  assert.throws(() => C.close(61));
  assert.throws(() => C.close(2.5));
});

test("begin validates focus (1..60) and break (3) durations", () => {
  assert.equal(C.begin(1, "focus", 0).total, 60000);
  assert.equal(C.begin(60, "focus", 0).total, 3600000);
  assert.equal(C.begin(3, "break", 0).total, 180000);

  assert.throws(() => C.begin(0, "focus", 0));
  assert.throws(() => C.begin(61, "focus", 0));
  assert.throws(() => C.begin(5, "break", 0));
  assert.throws(() => C.begin(2, "unknown", 0));
});

test("validTimer rejects inconsistent break duration, running without positive end, and out-of-range fields", () => {
  assert.equal(
    C.validTimer({ kind: "focus", phase: "running", end: 120000, total: 120000, left: 120000 }),
    true
  );
  assert.equal(
    C.validTimer({ kind: "break", phase: "running", end: 180000, total: 180000, left: 180000 }),
    true
  );

  // running requires end > 0
  assert.equal(
    C.validTimer({ kind: "focus", phase: "running", end: 0, total: 120000, left: 120000 }),
    false
  );
  // break must be exactly 3 minutes (180000ms)
  assert.equal(
    C.validTimer({ kind: "break", phase: "closed", end: 0, total: 300000, left: 300000 }),
    false
  );
  // focus must be whole minutes 1..60
  assert.equal(
    C.validTimer({ kind: "focus", phase: "paused", end: 0, total: 90000, left: 45000 }),
    false
  );
  // left > total or negative
  assert.equal(
    C.validTimer({ kind: "focus", phase: "paused", end: 0, total: 120000, left: 120001 }),
    false
  );
  assert.equal(
    C.validTimer({ kind: "focus", phase: "paused", end: 0, total: 120000, left: -1 }),
    false
  );
});

test("completedToday increments on same local date and automatically rolls over on a new local date", () => {
  const day1 = new Date(2026, 4, 10, 9, 0, 0).getTime();
  const day1Later = new Date(2026, 4, 10, 23, 55, 0).getTime();
  const day2 = new Date(2026, 4, 11, 0, 5, 0).getTime();

  let state = C.clean(day1);
  assert.equal(state.completedToday, 0);
  assert.equal(state.completedDate, "2026-05-10");

  state = C.recordCompletion(state, day1);
  state = C.recordCompletion(state, day1Later);
  assert.equal(state.completedToday, 2);
  assert.equal(state.completedDate, "2026-05-10");

  // Recover on same day preserves count
  const recoveredSameDay = C.recover(JSON.stringify(state), day1Later);
  assert.equal(recoveredSameDay.completedToday, 2);
  assert.equal(recoveredSameDay.completedDate, "2026-05-10");

  // Recover on next day resets count to 0
  const recoveredNextDay = C.recover(JSON.stringify(state), day2);
  assert.equal(recoveredNextDay.completedToday, 0);
  assert.equal(recoveredNextDay.completedDate, "2026-05-11");

  // syncCompletedDate resets on day rollover
  const synced = C.syncCompletedDate(state, day2);
  assert.equal(synced.completedToday, 0);
  assert.equal(synced.completedDate, "2026-05-11");
});

test("recover sanitizes malformed JSON, invalid timers, oversized strings, and >30 notes", () => {
  const now = new Date(2026, 4, 10, 12, 0, 0).getTime();
  assert.deepEqual(C.recover("broken", now), C.clean(now));
  assert.deepEqual(C.recover("null", now), C.clean(now));

  const manyNotes = Array.from({ length: 40 }, (_, i) => `  메모 ${i}  `);
  const recovered = C.recover(
    JSON.stringify({
      task: "x".repeat(200),
      step: "y".repeat(200),
      notes: [" a ", 1, "", ...manyNotes],
      minutes: 48,
      quiet: true,
      sound: true,
      timer: { kind: "focus", phase: "running", end: 0, total: 120000, left: 120000 },
      completedToday: 5,
      completedDate: "2026-05-10"
    }),
    now
  );

  assert.equal(recovered.task.length, 140);
  assert.equal(recovered.step.length, 140);
  assert.equal(recovered.notes.length, 30);
  assert.equal(recovered.notes[0], "a");
  assert.equal(recovered.minutes, 48);
  assert.equal(recovered.quiet, true);
  assert.equal(recovered.sound, true);
  assert.equal(recovered.timer, null);
  assert.equal(recovered.completedToday, 5);

  const validRunning = C.begin(2, "focus", 1000);
  const restored = C.recover(JSON.stringify({ ...C.clean(now), timer: validRunning }), now);
  assert.equal(C.settle(restored.timer, 999999).left, 0);
});

test("ideas.js covers all Korean domains including 깃허브, 행정/은행/결제, 예약/전화, 디자인/편집, 요리/장보기", () => {
  const cases = [
    ["토익 공부", /교재/],
    ["면접 준비", /주제|질문/],
    ["거래처 이메일 답장", /메시지/],
    ["깃허브 이슈 정리", /작업 폴더/],
    ["은행 공과금 결제", /앱|안내 페이지/],
    ["치과 예약 전화", /연락처|예약 페이지/],
    ["포스터 디자인 편집", /작업 파일|캔버스/],
    ["저녁 요리 장보기", /메뉴|품목/],
    ["지원서 서류 제출", /안내문|마감일/],
    ["보고서 작성", /빈 파일|제목/],
    ["방 청소 분리수거", /물건/],
    ["아침 스트레칭 운동", /운동화|옷/],
    ["전공 시험 복습", /페이지/],
    ["냉장고 구매", /냉장고 구매/]
  ];

  for (const [task, expectedRe] of cases) {
    const ideas = suggest(task);
    assert.equal(ideas.length, 3, `Expected 3 ideas for ${task}`);
    assert.equal(new Set(ideas).size, 3, `Expected unique ideas for ${task}`);
    assert.ok(ideas.every((x) => typeof x === "string" && x.length > 0 && x.length <= 140));
    assert.match(ideas[0], expectedRe, `Unexpected first suggestion for "${task}": ${ideas[0]}`);
  }

  for (const edge of ["", "   ", "<script>alert(1)</script>"]) {
    const ideas = suggest(edge);
    assert.equal(ideas.length, 3);
    assert.equal(new Set(ideas).size, 3);
  }
});

test("Static HTML and app.js contain required UX hooks and clean structure", () => {
  const html = fs.readFileSync(path.join(__dirname, "dist", "index.html"), "utf8");
  assert.ok(html.includes('id="completed-today"'));
  assert.ok(html.includes('id="test-sound"'));
  assert.ok(html.includes('id="note-count"'));
  assert.ok(html.includes('id="timer-settings"'));

  const appJs = fs.readFileSync(path.join(__dirname, "dist", "app.js"), "utf8");
  assert.ok(appJs.includes("이 일로 시작"));
  assert.ok(appJs.includes("C.close(s.minutes)"));
  assert.ok(appJs.includes("Escape"));
  assert.ok(appJs.includes("clearInterval"));
});

test("promoting a parked note clears the previous task's first action", () => {
  const appJs = fs.readFileSync(path.join(__dirname, "dist", "app.js"), "utf8");
  const promote = appJs.match(/promote\.addEventListener\("click", \(\) => \{([\s\S]*?)\n      \}\);/);
  assert.ok(promote, "promote handler not found");
  assert.match(promote[1], /s\.task = input\.value =/);
  // paint() prioritizes s.step over s.task, so a stale step would keep
  // showing the previous task's action for the newly promoted task.
  assert.match(promote[1], /s\.step = step\.value = "";/);
});

test("pause handler settles and counts completion before toggling", () => {
  const appJs = fs.readFileSync(path.join(__dirname, "dist", "app.js"), "utf8");
  const startHandler = appJs.match(/start\.addEventListener\("click", \(\) => \{([\s\S]*?)\n  \}\);/);
  assert.ok(startHandler, "start handler not found");
  const settleAt = startHandler[1].indexOf("settleTimer(now)");
  const toggleAt = startHandler[1].indexOf("C.toggle(s.timer, now)");
  assert.ok(settleAt !== -1, "start handler must settle before toggling");
  assert.ok(toggleAt !== -1 && settleAt < toggleAt, "settle must precede toggle at the same timestamp");

  // The shared settlement path is the one that records completions, and
  // paint() must use it too so a session is counted exactly once.
  const settleTimer = appJs.match(/function settleTimer\(now\) \{([\s\S]*?)\n  \}/);
  assert.ok(settleTimer, "settleTimer not found");
  assert.match(settleTimer[1], /C\.recordCompletion\(s, now\)/);
  assert.match(appJs, /function paint\(\) \{[\s\S]*?settleTimer\(now\);/);
});

let passed = 0;
for (const t of tests) {
  t.fn();
  passed += 1;
  console.log(`PASS: ${t.name}`);
}
console.log(`\nAll ${passed} tests passed.`);
