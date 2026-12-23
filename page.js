(async function () {
  const L = Logic, $ = id => document.getElementById(id);
  const q = new URLSearchParams(location.search);
  const testing = q.has("test"), KEY = testing ? "dadjokes-test" : "dadjokes";
  let scanned = q.has("scan") && !testing;
  if (scanned) history.replaceState(null, "", location.pathname);   /* a refresh is not a second scan */
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) } catch (e) { return null } };
  const write = s => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch (e) {} };
  const get = async (u, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try { return await (await fetch(u, { signal: c.signal, cache: "no-store" })).json() } finally { clearTimeout(t) } };
  const [titles, videos] = await Promise.all([get("titles.json", 15000), get("videos.json", 15000)]);

  /* New uploads: the uploader's own list, remembered on her phone so a slow answer never holds up a joke. */
  const merge = m => { for (const c in m || {}) if (/^[\w-]{11}$/.test(m[c]) && !videos[c]) videos[c] = m[c] };
  try { merge(JSON.parse(localStorage.getItem("dadjokes-videos"))) } catch (e) {}
  let more = CONFIG.VIDEOS_URL ? get(CONFIG.VIDEOS_URL, 12000).then(r => { merge(r.videos); try { localStorage.setItem("dadjokes-videos", JSON.stringify(r.videos)) } catch (e) {} }).catch(() => {}).then(() => { more = null }) : null;

  let date = testing ? (localStorage.getItem("dadjokes-test-date") || L.FIRST_DAY) : L.today();
  let state = read(), queue = [], player = null, ready = false, wanted = null;
  /* Backup: opens only with the code on the tag. The code stays on her phone after the first scan. */
  let code = q.get("k"); try { if (code && !testing) localStorage.setItem("dadjokes-code", code); else code = localStorage.getItem("dadjokes-code") } catch (e) {}
  const sync = !testing && code && CONFIG.SYNC_URL;
  if (sync) {                                        /* new phone: pick up where she left off. Known phone: only a reset replaces its progress */
    $("title").textContent = "Finding your place...";
    try { const remote = (await get(sync + "?k=" + encodeURIComponent(code), state ? 4000 : 15000)).state; if (remote && (!state || (remote.e || 0) > (state.e || 0))) { state = remote; write(state) } } catch (e) {}
  }
  const save = () => { write(state); if (sync) fetch(sync, { method: "POST", body: JSON.stringify({ k: code, state }), keepalive: true }).catch(() => {}); };

  /* Players */
  function loadPlayer() {
    if (window.YT || !Object.keys(videos).length) return;
    window.onYouTubeIframeAPIReady = () => {
      player = new YT.Player("player", {
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
        events: {
          onReady: () => { ready = true; if (wanted) player.loadVideoById(wanted) },
          onStateChange: e => { if (e.data === YT.PlayerState.ENDED) next() },
          onError: () => { queue.shift(); face("Hmm", "That one won't play right now", "Try again in a little while.", false) }
        }
      });
    };
    const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(s);
  }
  const face = (tag, title, note, btn) => { $("cover").hidden = false; $("tag").textContent = tag; $("title").textContent = title; $("note").textContent = note || ""; $("play").hidden = !btn };
  let label = {};
  let turn = 0;
  function line(clips, l) {
    const mine = ++turn;
    if (more && clips.some(c => !videos[c])) {      /* not on the page yet: ask the uploader before giving up */
      queue = []; face(l.tag, l.title, "Fetching your joke...", false);
      return more.then(() => { if (mine === turn) line(clips, l) });
    }
    queue = clips.filter(c => videos[c]); label = l;
    if (!queue.length) return face(l.tag, l.title, "That one won't play right now. Try again in a little while.", false);
    face(l.tag, l.title, l.note, true);
  }
  function start() {
    if (!queue.length) return;
    $("cover").hidden = true; wanted = videos[queue[0]];
    if (ready) player.loadVideoById(wanted);
  }
  function next() {
    queue.shift();
    if (queue.length) { wanted = videos[queue[0]]; return player.loadVideoById(wanted) }
    queue = [label.last]; face("The end", label.title, "Tap to watch it again.", true);
  }
  $("play").onclick = start;

  const name = c => titles[c] || c;
  const svg = p => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + "</svg>";
  const LOCK = svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>');
  const GIFT = svg('<rect x="4" y="11" width="16" height="9" rx="1"/><path d="M3 7h18v4H3zM12 7v13M12 7C9 7 7 6 7.500 4.500S11 4 12 7c1-3 4-4 4.500-2.500S15 7 12 7"/>');
  function row(tagName, icon, text, small) {
    const li = document.createElement("li"), r = document.createElement(tagName), d = document.createElement("span"), t = document.createElement("span"), m = document.createElement("small");
    r.className = "row"; d.className = "dot"; t.className = "tx";
    if (icon.startsWith("<")) d.innerHTML = icon; else d.textContent = icon;
    t.textContent = text; m.textContent = small; t.appendChild(m); r.append(d, t); li.appendChild(r); return li;
  }
  function draw() {
    const list = $("list"); list.textContent = "";
    const now = state && state.history.length ? state.history[state.history.length - 1].c : null, seen = new Set();
    for (const h of state ? state.history : []) {
      if (seen.has(h.c)) continue; seen.add(h.c);
      const num = /^joke (\d+)$/.exec(h.c), isNow = h.c === now;
      const li = row("button", num ? num[1] : GIFT, name(h.c), isNow ? "Latest delivery" : "Tap to watch again");
      if (isNow) li.className = "today";
      li.firstChild.onclick = () => { line([h.c], { tag: isNow ? "Latest delivery" : "Rerun", title: name(h.c), last: h.c }); scrollTo({ top: 0 }); start(); };
      list.appendChild(li);
    }
    const locked = state ? L.upcoming(state, date) : [];
    for (const u of locked) list.appendChild(row("div", LOCK, u.surprise ? "A surprise" : "J" + u.c.slice(1), u.days <= 1 ? "Due tomorrow" : "Due in " + u.days + " days"));
    $("done").textContent = seen.size + " delivered"; $("left").textContent = locked.length ? locked.length + " to unlock" : "";
    $("bar").style.width = seen.size / Math.max(1, seen.size + locked.length) * 100 + "%";
    $("find").hidden = !now;
  }
  $("jump").onclick = () => scrollTo({ top: 0, behavior: "smooth" });
  addEventListener("scroll", () => { $("jump").hidden = scrollY < 500 }, { passive: true });
  $("find").onclick = () => { const t = document.querySelector(".today"); if (t) t.scrollIntoView({ block: "center" }) };

  const has = c => !!videos[c];
  function doScan() {
    if (more && L.scan(state, date).play.some(c => !has(c))) {      /* check for new videos before choosing */
      face("One second", "Fetching your joke...", "", false);
      return more.then(doScan);
    }
    const r = L.scan(state, date, has);
    if (!r.play.length) return idle();
    state = r.state; save();
    const main = r.play[r.play.length - 1];
    const words = {
      first: ["Your first delivery", ""], today: ["Today's delivery", ""],
      repeat: ["Second scan today", "Your next joke comes tomorrow."],
      skip: ["You skipped a day", "We need to talk. Then you get your joke."],
      long: ["It's been a while", "Do I know you? Then you get your joke."],
      encore: ["Today's delivery", "This one earned an encore."],
      restart: ["You heard them all", "So we're starting over."]
    }[r.kind];
    draw();
    line(r.play, { tag: words[0], title: r.kind === "repeat" ? "One joke wasn't good enough?" : name(main), note: words[1], last: main });
  }
  function idle() {
    draw();
    if (!state || !state.history.length) return face("Almost", "Scan your tag to open your first joke", "", false);
    const c = state.history[state.history.length - 1].c;
    line([c], { tag: "Latest delivery", title: name(c), note: "Scan your tag for each day's new joke.", last: c });
  }
  loadPlayer();
  if (testing) window.__end = () => player.seekTo(player.getDuration() - 1, true), window.__q = () => queue.slice();
  if (scanned && date < L.FIRST_DAY) {      /* trying the tag before Christmas saves nothing */
    line(["christmas joke"], { tag: "Practice scan", title: name("christmas joke"), note: "Nothing is saved until Christmas Day.", last: "christmas joke" });
    $("done").textContent = "The tag works"; $("left").textContent = "Starts December 25";
  } else if (scanned) doScan(); else idle();

  if (testing) {
    const bar = $("test"); bar.hidden = false;
    const paint = () => { bar.textContent = "Test mode. Date: " + date + " "; bar.appendChild(document.createElement("br"));
      const b = (t, f) => { const x = document.createElement("button"); x.textContent = t; x.onclick = f; bar.appendChild(x) };
      const move = n => () => { date = L.dayStr(L.dayNo(date) + n); localStorage.setItem("dadjokes-test-date", date); doScan(); paint() };
      b("Scan now", () => { doScan(); paint() }); b("Next day", move(1)); b("Skip 1 day", move(2)); b("Skip a week", move(8));
      b("Start over", () => { localStorage.removeItem(KEY); localStorage.removeItem("dadjokes-test-date"); state = null; date = L.FIRST_DAY; idle(); paint() }) };
    paint();
  }
})().catch(() => { document.getElementById("title").textContent = "Something didn't load. Try scanning again."; });
