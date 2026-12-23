/* Unlock rules. No page code here, so the same file is tested in Node. */
(function (root) {
  const FIRST_DAY = "2026-12-25";
  const MISSING = [58];
  const REPEAT = [1, 2, 3, 4, 5].map(n => "repeat joke " + n);
  const SKIP = [1, 2, 3, 4, 5].map(n => "1 day skip joke " + n);
  const LONG = [1, 2, 7, 8, 10].map(n => "long break joke " + n);
  const REGULAR = [];
  for (let i = 1; i <= 345; i++) if (!MISSING.includes(i)) REGULAR.push("joke " + i);
  /* The holiday clips name 2027 dates out loud, so they only play in 2027. */
  const HOLIDAYS = {
    "2027-01-01": "new years day joke", "2027-01-18": "mlk day joke", "2027-02-14": "valentines day joke",
    "2027-02-15": "presidents day joke", "2027-03-17": "st patricks day joke", "2027-03-28": "easter joke",
    "2027-03-31": "special joke 1", "2027-04-20": "420 joke", "2027-05-05": "day of the midwife joke",
    "2027-05-09": "mothers day joke", "2027-07-04": "4th of july joke", "2027-09-06": "labor day joke",
    "2027-09-26": "special joke 2", "2027-10-31": "halloween joke", "2027-11-11": "veterans day joke",
    "2027-11-25": "thanksgiving joke", "2027-12-24": "christmas eve joke", "2027-12-25": "christmas 2027 joke",
    "2027-12-31": "new years eve joke"
  };
  const dayNo = d => Math.round(Date.parse(d + "T00:00:00Z") / 864e5);
  const dayStr = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const today = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const fresh = () => ({ v: 1, history: [], next: 0, repeats: 0, lastRepeat: "", skips: 0, longs: 0 });

  const jokesSeen = s => new Set(s.history.map(h => h.c).filter(c => /^joke \d+$/.test(c)));

  /* One real tag scan. Returns the new state and the clips to play, in order.
     has(clip) says whether a clip can play. One that can't is quietly swapped, and its joke stays next in line. */
  function scan(old, date, has = () => true) {
    const s = JSON.parse(JSON.stringify(old || fresh()));
    if (!s.history.length) {
      s.history.push({ d: date, c: "christmas joke" });
      return { state: s, kind: "first", play: ["christmas joke"] };
    }
    const last = s.history[s.history.length - 1];
    /* After a reset her next scan counts as a normal next day, however long ago the kept day was. */
    const gap = dayNo(date) - dayNo(s.resume || last.d);
    if (gap <= 0) {
      if (s.lastRepeat !== date) { s.repeats++; s.lastRepeat = date; }
      const n = (s.repeats - 1) % REPEAT.length;
      return { state: s, kind: "repeat", play: [REPEAT.slice(n).concat(REPEAT.slice(0, n)).find(has) || last.c] };
    }
    delete s.resume;
    const play = [];
    let kind = "today";
    const intro = (c, k) => { if (has(c)) { play.push(c); if (kind === "today") kind = k; } };
    if (gap === 2) intro(SKIP[s.skips++ % SKIP.length], "skip");
    if (gap > 2) intro(LONG[s.longs++ % LONG.length], "long");
    let clip = has(HOLIDAYS[date]) ? HOLIDAYS[date] : undefined;
    if (!clip && s.next < REGULAR.length) {            /* first time round: the earliest joke she hasn't had */
      const seen = jokesSeen(s);
      clip = REGULAR.find(c => !seen.has(c) && has(c));
      if (clip) s.next = seen.size + 1;
      else {                                          /* nothing new can play: an old favorite, and today still counts as a visit */
        const had = s.history.map(h => h.c).filter(has), jokes = had.filter(c => /^joke /.test(c)), old = jokes.length ? jokes : had;
        s.resume = date; s.encores = (s.encores || 0) + 1;
        return { state: s, kind: "encore", play: old.length ? [old[(s.encores - 1) % old.length]] : [] };
      }
    } else if (!clip) {
      if (s.next % REGULAR.length === 0) intro("outro joke", "restart");
      clip = REGULAR[s.next++ % REGULAR.length];
    }
    play.push(clip);
    s.history.push({ d: date, c: clip });
    return { state: s, kind, play };
  }

  /* What is still locked if she scans every day from the day after her last scan (or tomorrow). */
  function upcoming(state, date) {
    if (!state.history.length) return [];
    const out = [], from = Math.max(dayNo(date), dayNo(state.history[state.history.length - 1].d));
    const seen = jokesSeen(state), left = state.next < REGULAR.length ? REGULAR.filter(c => !seen.has(c)) : [];
    let n = 0;
    const lastHoliday = dayNo("2027-12-31");
    /* Second time round every joke is already unlocked, so only unseen holidays stay locked. */
    for (let d = from + 1; n < left.length || d <= lastHoliday; d++) {
      const h = HOLIDAYS[dayStr(d)];
      if (h) out.push({ c: h, days: d - dayNo(date), surprise: true });
      else if (n < left.length) out.push({ c: left[n++], days: d - dayNo(date) });
    }
    return out;
  }
  const api = { FIRST_DAY, REGULAR, HOLIDAYS, REPEAT, SKIP, LONG, fresh, scan, upcoming, today, dayNo, dayStr };
  if (typeof module !== "undefined") module.exports = api; else root.Logic = api;
})(this);
