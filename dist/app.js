"use strict";

(function () {
  const C = window.FirstTwo;
  const $ = (id) => document.getElementById(id);
  const KEY = "first-two.v1";
  const DEFAULT_TITLE = "첫 2분 | 작게 시작하는 집중 도구";

  let s = C.clean();
  let storage = true;
  let audio = null;
  let tickId = null;
  let liveNotice = "";

  try {
    s = C.recover(localStorage.getItem(KEY));
  } catch {
    storage = false;
  }

  const input = $("task");
  const step = $("step");
  const start = $("start");
  const note = $("note");
  const notes = $("notes");
  const status = $("status");
  const customInput = $("custom");
  const timerSettings = $("timer-settings");

  input.value = s.task;
  step.value = s.step;
  $("sound").checked = s.sound;
  syncCustomInput();

  function armAudio(force) {
    if (!force && !s.sound) return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audio) {
        audio = new AC();
      }
      if (audio.state === "suspended") {
        void audio.resume().catch(() => {});
      }
      return audio;
    } catch {
      return null;
    }
  }

  function playNotes(ctx) {
    try {
      const now = ctx.currentTime;
      const melody = [
        { freq: 523.25, offset: 0, dur: 0.22 },
        { freq: 659.25, offset: 0.16, dur: 0.34 }
      ];
      for (const tone of melody) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startAt = now + tone.offset;
        osc.type = "sine";
        osc.frequency.setValueAtTime(tone.freq, startAt);
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.11, startAt + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + tone.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + tone.dur + 0.02);
      }
    } catch {
      // Ignore Web Audio playback errors
    }
  }

  function chime(force) {
    if (!force && !s.sound) return;
    const ctx = armAudio(force);
    if (!ctx) return;

    if (ctx.state === "running") {
      playNotes(ctx);
      return;
    }

    if (typeof ctx.resume === "function") {
      void ctx
        .resume()
        .then(() => {
          if (ctx.state === "running") playNotes(ctx);
        })
        .catch(() => {});
    }
  }

  function syncCustomInput() {
    customInput.value = String(s.minutes);
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      storage = false;
    }
    if (!storage) {
      $("storage").textContent =
        "저장 공간을 사용할 수 없어 이 탭을 닫으면 입력 내용이 사라질 수 있어요.";
    }
  }

  function say(msg) {
    if (status.textContent !== msg) {
      status.textContent = msg;
    }
  }

  function syncTicker(isRunning) {
    if (isRunning && tickId === null) {
      tickId = window.setInterval(paint, 250);
    } else if (!isRunning && tickId !== null) {
      window.clearInterval(tickId);
      tickId = null;
    }
  }

  function updateDocumentTitle(phase, ms, kind) {
    if (phase === "running") {
      const label = kind === "break" ? "쉬는 시간" : "첫 2분";
      document.title = `${C.clock(ms)} · ${label}`;
    } else if (phase === "paused") {
      document.title = `일시정지 ${C.clock(ms)} · 첫 2분`;
    } else if (phase === "finished") {
      document.title = kind === "break" ? "휴식 완료! · 첫 2분" : "완료! · 첫 2분";
    } else {
      document.title = DEFAULT_TITLE;
    }
  }

  // Settle an expired timer, counting a finished focus session exactly once.
  // Both paint() and the pause handler must go through here: C.toggle() also
  // settles internally, so toggling first would hide the transition from
  // paint() and the completion would never be recorded.
  function settleTimer(now) {
    const lastDeadline = s.timer?.end ?? 0;
    const prevKind = s.timer?.kind;
    const settled = C.settle(s.timer, now);

    if (settled !== s.timer) {
      s.timer = settled;
      if (prevKind === "focus" && settled.phase === "finished") {
        s = C.recordCompletion(s, now);
      }
      save();
      if (now <= lastDeadline + 2500) {
        chime(false);
      }
    }
  }

  function paint() {
    const now = Date.now();
    const synced = C.syncCompletedDate(s, now);
    if (synced !== s) {
      s = synced;
      save();
    }

    settleTimer(now);

    const t = s.timer;
    const phase = t?.phase;
    const running = phase === "running";
    const paused = phase === "paused";
    const active = running || paused;
    const done = phase === "finished";
    const closed = phase === "closed";
    const ms = t ? C.left(t, now) : s.minutes * 60000;

    syncTicker(running);
    updateDocumentTitle(phase, ms, t?.kind);

    document.body.classList.toggle("quiet-mode", s.quiet);
    $("quiet").setAttribute("aria-pressed", String(s.quiet));
    $("quiet").textContent = s.quiet ? "집중 화면 끄기" : "집중 화면";
    $("quiet").title = s.quiet ? "Esc 키로 집중 화면에서 나갈 수 있어요" : "보조 요소를 숨기고 타이머에 집중해요";
    $("completed-today").textContent = `오늘 완료 ${s.completedToday}회`;

    $("mode").textContent = t?.kind === "break" && !closed ? "쉬는 시간" : "시작 타이머";
    $("digits").textContent = C.clock(ms);
    $("bar").style.width = `${t ? 100 * (1 - ms / t.total) : 0}%`;

    const focus = s.step.trim() || s.task.trim();
    $("focus-text").hidden = !(focus && (s.quiet || active || done));
    $("focus-text").textContent = focus;

    customInput.disabled = active;
    $("custom-form").querySelector("button").disabled = active;

    start.hidden = done;
    start.textContent = running ? "일시정지" : paused ? "이어서 하기" : `${s.minutes}분 시작`;
    $("reset").hidden = !active;
    $("after").hidden = !done;

    document.querySelectorAll("[data-min]").forEach((btn) => {
      btn.disabled = active;
      const activeMinutes = t?.kind === "focus" && !closed ? t.total / 60000 : s.minutes;
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.min) === activeMinutes));
    });

    const defaultMsg = running
      ? t.kind === "break"
        ? "지금은 잠깐 쉬어도 돼요."
        : "정해둔 첫 행동에만 집중해 보세요."
      : paused
        ? "멈춰 있어요. 준비되면 이어서 하세요."
        : done
          ? t.kind === "break"
            ? "쉬는 시간이 끝났어요."
            : "시간이 끝났어요. 여기서 멈춰도 괜찮아요."
          : closed
            ? "여기까지 했어요. 준비되면 또 시작해요."
            : `지금은 ${s.minutes}분만 해봐요.`;

    say(liveNotice || defaultMsg);
    liveNotice = "";
  }

  function begin(min, kind) {
    armAudio(false);
    s.timer = C.begin(min, kind, Date.now());
    save();
    paint();
    start.focus();
  }

  function list(focusIndex) {
    notes.replaceChildren();
    $("note-count").textContent = `${s.notes.length} / 30`;
    $("empty").hidden = s.notes.length > 0;

    s.notes.forEach((text, index) => {
      const li = document.createElement("li");
      const span = document.createElement("span");
      const actionWrap = document.createElement("div");
      const promote = document.createElement("button");
      const del = document.createElement("button");

      span.textContent = text;
      actionWrap.className = "note-actions";

      promote.type = "button";
      promote.className = "note-promote";
      promote.textContent = "이 일로 시작";
      promote.setAttribute("aria-label", `이 일로 시작: ${text}`);
      promote.addEventListener("click", () => {
        s.task = input.value = text.slice(0, 140);
        // The previous task's first action must not carry over: paint()
        // prioritizes s.step over s.task for the focus text.
        s.step = step.value = "";
        s.notes.splice(index, 1);
        clearSuggestions();
        liveNotice = `‘${s.task}’을(를) 지금 할 일로 가져왔어요.`;
        save();
        list();
        paint();
        input.focus();
      });

      del.type = "button";
      del.textContent = "지우기";
      del.setAttribute("aria-label", `생각 지우기: ${text}`);
      del.addEventListener("click", () => {
        s.notes.splice(index, 1);
        save();
        list(index);
      });

      actionWrap.append(promote, del);
      li.append(span, actionWrap);
      notes.append(li);
    });

    if (Number.isInteger(focusIndex)) {
      const deleteButtons = notes.querySelectorAll("li .note-actions button:last-child");
      (deleteButtons[Math.min(focusIndex, deleteButtons.length - 1)] || note).focus();
    }
  }

  function clearSuggestions() {
    $("suggestions").replaceChildren();
    $("suggestions").hidden = true;
    $("suggest").setAttribute("aria-expanded", "false");
    $("suggest-status").textContent = "";
  }

  // Arm Web Audio on first user interaction after page reload when sound is enabled
  function armOnFirstGesture() {
    if (s.sound) {
      armAudio(false);
    }
  }
  document.addEventListener("pointerdown", armOnFirstGesture, { passive: true });
  document.addEventListener("keydown", armOnFirstGesture, { passive: true });

  // Exit quiet mode with Escape key
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && s.quiet) {
      s.quiet = false;
      save();
      paint();
      $("quiet").focus();
    }
  });

  for (const [el, key] of [
    [input, "task"],
    [step, "step"]
  ]) {
    el.addEventListener("input", () => {
      s[key] = el.value;
      if (key === "task") clearSuggestions();
      save();
      paint();
    });
  }

  document.querySelectorAll("[data-idea]").forEach((btn) => {
    btn.addEventListener("click", () => {
      s.step = step.value = btn.dataset.idea;
      save();
      paint();
      step.focus();
    });
  });

  document.querySelectorAll("[data-min]").forEach((btn) => {
    btn.addEventListener("click", () => {
      s.minutes = Number(btn.dataset.min);
      s.timer = null;
      syncCustomInput();
      save();
      paint();
    });
  });

  $("quiet").addEventListener("click", () => {
    s.quiet = !s.quiet;
    save();
    paint();
  });

  start.addEventListener("click", () => {
    if (["running", "paused"].includes(s.timer?.phase)) {
      armAudio(false);
      // Settle (and count) first with the same timestamp used for the
      // toggle, so a pause click after the deadline but before the next
      // paint still records the completion instead of settling inside
      // C.toggle() where paint() can no longer see the transition.
      const now = Date.now();
      settleTimer(now);
      if (["running", "paused"].includes(s.timer?.phase)) {
        s.timer = C.toggle(s.timer, now);
        save();
      }
      paint();
    } else {
      begin(s.minutes, "focus");
    }
  });

  $("reset").addEventListener("click", () => {
    s.timer = null;
    save();
    paint();
    start.focus();
  });

  $("more").addEventListener("click", () => begin(5, "focus"));
  $("rest").addEventListener("click", () => begin(3, "break"));

  $("done").addEventListener("click", () => {
    s.timer = C.close(s.minutes);
    save();
    paint();
    start.focus();
  });

  $("park-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = note.value.trim();
    if (!text) {
      note.setCustomValidity("보관할 내용을 입력해 주세요.");
      note.reportValidity();
      return;
    }
    if (s.notes.length >= 30) {
      note.setCustomValidity("보관함이 가득 찼어요. 항목 하나를 지운 뒤 다시 시도해 주세요.");
      note.reportValidity();
      return;
    }
    s.notes.unshift(text);
    note.value = "";
    save();
    list();
    note.focus();
  });

  note.addEventListener("input", () => note.setCustomValidity(""));
  notes.addEventListener("click", () => note.setCustomValidity(""));

  $("wipe").addEventListener("click", () => {
    if (!window.confirm("이 브라우저의 첫 2분 기록을 모두 지울까요?")) return;
    s = C.clean();
    input.value = "";
    step.value = "";
    note.value = "";
    $("sound").checked = false;
    syncCustomInput();
    clearSuggestions();
    note.setCustomValidity("");
    save();
    list();
    paint();
    $("clear").open = false;
    input.focus();
  });

  $("suggest").addEventListener("click", () => {
    const ul = $("suggestions");
    ul.replaceChildren();
    for (const idea of window.FirstActions.suggest(input.value)) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = idea;
      btn.addEventListener("click", () => {
        s.step = step.value = idea;
        save();
        paint();
        step.focus();
      });
      li.append(btn);
      ul.append(li);
    }
    ul.hidden = false;
    $("suggest").setAttribute("aria-expanded", "true");
    $("suggest-status").textContent = "후보 3개. 하나를 고르면 첫 행동 칸에 들어가요.";
  });

  $("custom-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const n = customInput.valueAsNumber;
    if (!C.validMinutes(n) || ["running", "paused"].includes(s.timer?.phase)) return;
    s.minutes = n;
    s.timer = null;
    syncCustomInput();
    timerSettings.open = false;
    liveNotice = `타이머를 ${n}분으로 설정했어요.`;
    save();
    paint();
    start.focus();
  });

  $("sound").addEventListener("change", () => {
    s.sound = $("sound").checked;
    if (s.sound) armAudio(false);
    save();
  });

  $("test-sound").addEventListener("click", () => {
    chime(true);
    liveNotice = "종료음 테스트를 재생했어요.";
    paint();
  });

  save();
  list();
  paint();
  document.addEventListener("visibilitychange", paint);
  window.addEventListener("pageshow", paint);
})();
