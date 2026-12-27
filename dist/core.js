(function (root) {
  "use strict";

  const durations = [2, 5, 10];
  const BREAK_MINUTES = 3;
  const BREAK_MS = BREAK_MINUTES * 60000;
  const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

  function validMinutes(n) {
    return Number.isInteger(n) && n >= 1 && n <= 60;
  }

  function todayKey(now) {
    const d = new Date(Number.isFinite(now) ? now : Date.now());
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function clean(now) {
    return {
      task: "",
      step: "",
      notes: [],
      minutes: 2,
      quiet: false,
      sound: false,
      timer: null,
      completedToday: 0,
      completedDate: todayKey(now)
    };
  }

  function validTimer(t) {
    if (!t || typeof t !== "object") return false;
    if (t.kind !== "focus" && t.kind !== "break") return false;
    if (!["running", "paused", "finished", "closed"].includes(t.phase)) return false;

    if (!Number.isFinite(t.total) || t.total <= 0 || t.total > 3600000) return false;
    if (t.kind === "break") {
      if (t.total !== BREAK_MS) return false;
    } else {
      const mins = t.total / 60000;
      if (!validMinutes(mins)) return false;
    }

    if (!Number.isFinite(t.left) || t.left < 0 || t.left > t.total) return false;
    if (!Number.isFinite(t.end) || t.end < 0) return false;
    if (t.phase === "running" && t.end <= 0) return false;

    return true;
  }

  function syncCompletedDate(state, now) {
    const key = todayKey(now);
    if (!state || typeof state !== "object") return clean(now);
    if (state.completedDate !== key) {
      return {
        ...state,
        completedToday: 0,
        completedDate: key
      };
    }
    return state;
  }

  function recordCompletion(state, now) {
    const synced = syncCompletedDate(state, now);
    return {
      ...synced,
      completedToday: Math.min(999, (Number.isInteger(synced.completedToday) ? synced.completedToday : 0) + 1)
    };
  }

  function recover(raw, now) {
    const key = todayKey(now);
    try {
      const o = JSON.parse(raw);
      if (!o || typeof o !== "object") return clean(now);

      const savedDate = typeof o.completedDate === "string" && DATE_KEY_RE.test(o.completedDate)
        ? o.completedDate
        : "";
      const sameDay = savedDate === key;
      const completedToday =
        sameDay && Number.isInteger(o.completedToday) && o.completedToday >= 0
          ? Math.min(999, o.completedToday)
          : 0;

      return {
        task: typeof o.task === "string" ? o.task.slice(0, 140) : "",
        step: typeof o.step === "string" ? o.step.slice(0, 140) : "",
        notes: Array.isArray(o.notes)
          ? o.notes
              .filter((x) => typeof x === "string")
              .map((x) => x.trim().slice(0, 160))
              .filter(Boolean)
              .slice(0, 30)
          : [],
        minutes: validMinutes(o.minutes) ? o.minutes : 2,
        quiet: o.quiet === true,
        sound: o.sound === true,
        timer: validTimer(o.timer) ? o.timer : null,
        completedToday,
        completedDate: key
      };
    } catch {
      return clean(now);
    }
  }

  function begin(min, kind, now) {
    const isFocus = kind === "focus" && validMinutes(min);
    const isBreak = kind === "break" && min === BREAK_MINUTES;
    if (!isFocus && !isBreak) {
      throw new Error("unknown duration");
    }
    const startNow = Number.isFinite(now) ? now : Date.now();
    const total = min * 60000;
    return {
      kind,
      phase: "running",
      end: startNow + total,
      total,
      left: total
    };
  }

  function close(minutes) {
    if (!validMinutes(minutes)) {
      throw new Error("unknown duration");
    }
    const total = minutes * 60000;
    return {
      kind: "focus",
      phase: "closed",
      end: 0,
      total,
      left: total
    };
  }

  function left(t, now) {
    if (!t) return 0;
    return t.phase === "running"
      ? Math.max(0, Math.min(t.total, t.end - now))
      : t.left;
  }

  function settle(t, now) {
    if (t && t.phase === "running" && left(t, now) === 0) {
      return {
        ...t,
        phase: "finished",
        left: 0,
        end: 0
      };
    }
    return t;
  }

  function advance(state, now) {
    const synced = syncCompletedDate(state, now);
    const timer = settle(synced.timer, now);
    if (timer === synced.timer) return synced;
    const next = { ...synced, timer };
    return timer.kind === "focus" && todayKey(synced.timer.end) === synced.completedDate
      ? recordCompletion(next, now)
      : next;
  }

  function toggle(t, now) {
    const settled = settle(t, now);
    if (!settled) return settled;
    if (settled.phase === "running") {
      return {
        ...settled,
        phase: "paused",
        left: left(settled, now),
        end: 0
      };
    }
    if (settled.phase === "paused") {
      return {
        ...settled,
        phase: "running",
        end: now + settled.left
      };
    }
    return settled;
  }

  function clock(ms) {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    const minutes = String(Math.floor(sec / 60)).padStart(2, "0");
    const seconds = String(sec % 60).padStart(2, "0");
    return `${minutes}:${seconds}`;
  }

  const api = {
    clean,
    recover,
    begin,
    close,
    left,
    settle,
    advance,
    toggle,
    clock,
    durations,
    validMinutes,
    validTimer,
    todayKey,
    syncCompletedDate,
    recordCompletion
  };

  if (typeof module !== "undefined") {
    module.exports = api;
  } else {
    root.FirstTwo = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
