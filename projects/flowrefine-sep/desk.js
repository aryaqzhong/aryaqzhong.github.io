(() => {
  const desk = document.getElementById("desk");
  if (!desk) return;
  const R = (role) => desk.querySelector(`[data-role="${role}"]`);
  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const clockText = (t) => {
    t = Math.max(0, t);
    const m = Math.floor(t / 60);
    return `${m}:${(t - 60 * m).toFixed(1).padStart(4, "0")}`;
  };
  const fixed = (x, d) => (x == null ? "—" : x.toFixed(d).replace("-", "−"));
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const STATUS = {
    fixed: "Fixed",
    new: "New error",
    wrong: "Still wrong",
    err: "Error",
    borrowed: "Other talker",
    missing: "Left out",
    "missing-new": "Left out, though the separator output had it",
  };
  const S = {
    data: null, clip: 0, ver: "separator", prev: "flow16", ctx: null, pending: new Map(), ready: new Map(),
    nodes: null, playing: false, t0: 0, off: 0, loop: false, token: 0, hyp: [], ref: [], nowHyp: -1, nowRef: -1,
    drag: null, armed: false, raf: 0,
  };
  const audioCtx = () => {
    if (!S.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      S.ctx = new Ctx();
    }
    return S.ctx;
  };
  const clip = () => S.data.clips[S.clip];
  const duration = () => clip().duration;
  const position = () => (S.playing ? clamp(S.off + Math.max(0, S.ctx.currentTime - S.t0), 0, duration()) : S.off);
  const info = (id) => S.data.versions.find((v) => v.id === id);
  const decode = (buf) => new Promise((resolve, reject) => audioCtx().decodeAudioData(buf, resolve, reject));

  function load(c) {
    if (!S.pending.has(c.slug)) {
      const job = Promise.all(S.data.versions.map(async (v) => {
        const url = c.versions[v.id].audio;
        const r = await fetch(url);
        if (!r.ok) throw new Error(`${r.status} for ${url}`);
        return [v.id, await decode(await r.arrayBuffer())];
      })).then((pairs) => {
        const bufs = Object.fromEntries(pairs);
        S.ready.set(c.slug, bufs);
        return bufs;
      });
      job.catch(() => S.pending.delete(c.slug));
      S.pending.set(c.slug, job);
    }
    return S.pending.get(c.slug);
  }

  function stopNodes() {
    if (!S.nodes) return;
    for (const n of S.nodes) {
      try {
        n.src.stop();
      } catch (e) {
        void e;
      }
      n.src.disconnect();
      n.gain.disconnect();
    }
    S.nodes = null;
  }

  function startAt(t) {
    const bufs = S.ready.get(clip().slug);
    if (!bufs) return;
    const c = audioCtx();
    stopNodes();
    const when = c.currentTime + 0.04;
    S.nodes = S.data.versions.map((v) => {
      const src = c.createBufferSource();
      src.buffer = bufs[v.id];
      const gain = c.createGain();
      gain.gain.value = v.id === S.ver ? 1 : 0;
      src.connect(gain);
      gain.connect(c.destination);
      src.start(when, Math.min(t, Math.max(0, src.buffer.duration - 0.005)));
      return { id: v.id, src, gain };
    });
    S.t0 = when;
    S.off = t;
    S.playing = true;
    playButton();
    if (!S.raf) S.raf = requestAnimationFrame(frame);
  }

  async function play() {
    const c = audioCtx();
    if (c.state !== "running") await c.resume();
    await load(clip());
    startAt(S.off >= duration() - 0.05 ? 0 : S.off);
  }

  function pause() {
    if (!S.playing) return;
    S.off = position();
    stopNodes();
    S.playing = false;
    playButton();
  }

  const toggle = () => (S.playing ? pause() : play().catch(fail));

  function seek(t) {
    t = clamp(t, 0, duration());
    if (S.playing) startAt(t);
    else S.off = t;
    draw();
  }

  function setVersion(id) {
    if (!id || id === S.ver || !info(id)) return;
    S.prev = S.ver;
    S.ver = id;
    if (S.nodes) {
      const now = S.ctx.currentTime;
      for (const n of S.nodes) {
        const g = n.gain.gain;
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
        g.linearRampToValueAtTime(n.id === id ? 1 : 0, now + 0.03);
      }
    }
    renderVersion();
  }

  function playButton() {
    const b = R("play");
    b.classList.toggle("on", S.playing);
    b.setAttribute("aria-label", S.playing ? "Pause" : "Play");
  }

  function fail(e) {
    const box = R("loading");
    box.hidden = false;
    box.textContent = location.protocol === "file:"
      ? "The audio cannot load from a file:// page; open the page through a web server."
      : `Could not load the audio (${e && e.message ? e.message : e}).`;
  }

  const tirText = (db) => (Math.abs(db) < 0.05 ? "both talkers equally loud"
    : `target ${Math.abs(db).toFixed(1)} dB ${db < 0 ? "quieter" : "louder"} than the other talker`);

  function renderClips() {
    const nav = R("clips");
    nav.setAttribute("role", "tablist");
    nav.textContent = "";
    S.data.clips.forEach((c, i) => {
      const b = make("button", "dk-card");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.append(make("span", "cb", c.badge), make("span", "ct", c.title),
        make("span", "cm", `${c.duration.toFixed(1)} s · ${tirText(c.tir_db).replace(" than the other talker", "")}`));
      b.addEventListener("click", () => selectClip(i));
      nav.append(b);
    });
  }

  function renderVersions() {
    const box = R("versions");
    box.textContent = "";
    S.data.versions.forEach((v, i) => {
      const m = clip().versions[v.id].metrics;
      const b = make("button", "dk-ver");
      b.type = "button";
      b.dataset.id = v.id;
      b.setAttribute("role", "radio");
      b.append(make("span", "k", String(i + 1)), make("span", "vl", v.label), make("span", "vs", v.sublabel),
        make("span", "vw", m.wer == null ? "reference" : `WER ${Math.round(m.wer)}%`));
      b.addEventListener("click", () => setVersion(v.id));
      box.append(b);
    });
  }

  function renderAxis() {
    const box = R("axis");
    box.textContent = "";
    const d = duration();
    for (let t = 0; t <= d + 1e-6; t += 1) {
      const s = make("span", null, `${t}s`);
      s.style.left = `${(100 * t) / d}%`;
      if (t === 0) s.style.transform = "none";
      box.append(s);
    }
  }

  function renderWords(box, words) {
    box.textContent = "";
    return words.map((w, i) => {
      const s = make("span", `w st-${w.st}`, w.t);
      s.dataset.i = String(i);
      const tip = [STATUS[w.st], w.n].filter(Boolean).join(": ");
      if (tip) s.title = tip;
      box.append(s, " ");
      return { el: s, s: w.s, e: w.e, ghost: w.st === "missing" || w.st === "missing-new" };
    });
  }

  function tally(v, counts) {
    const n = (k) => counts[k] || 0;
    if (v.role === "clean") return "the reference";
    if (v.role === "refined") {
      const parts = [];
      if (n("fixed")) parts.push(`${n("fixed")} fixed`);
      if (n("new") + n("missing-new")) parts.push(plural(n("new") + n("missing-new"), "new error"));
      if (n("wrong") + n("missing")) parts.push(`${n("wrong") + n("missing")} still wrong`);
      if (n("borrowed")) parts.push(`${n("borrowed")} from the other talker`);
      return parts.length ? parts.join(" · ") : "every word right";
    }
    const errors = n("err") + n("missing") + n("borrowed");
    const parts = [errors ? plural(errors, "error") : "every word right"];
    if (n("borrowed")) parts.push(`${n("borrowed")} from the other talker`);
    return parts.join(" · ");
  }

  function renderTable() {
    const t = R("table");
    t.textContent = "";
    const head = make("tr");
    ["This sentence", "WER %", "SI-SDR dB", "PESQ", "ESTOI", "DNSMOS", "background", "speaker sim."].forEach((h) => head.append(make("th", null, h)));
    const thead = make("thead");
    thead.append(head);
    const body = make("tbody");
    S.data.versions.forEach((v) => {
      const m = clip().versions[v.id].metrics;
      const tr = make("tr", "pick");
      tr.dataset.id = v.id;
      tr.append(make("td", null, v.label), make("td", m.wer == null ? "dim" : null, m.wer == null ? "ref" : fixed(m.wer, 1)),
        make("td", null, fixed(m.si_sdr, 1)), make("td", null, fixed(m.pesq, 2)), make("td", null, fixed(m.estoi, 2)),
        make("td", null, fixed(m.dnsmos, 2)), make("td", null, fixed(m.bak, 2)), make("td", null, fixed(m.spk, 3)));
      tr.addEventListener("click", () => setVersion(v.id));
      body.append(tr);
    });
    t.append(thead, body);
  }

  function renderClip() {
    const c = clip();
    desk.querySelectorAll(".dk-card").forEach((b, i) => b.setAttribute("aria-selected", String(i === S.clip)));
    R("badge").textContent = c.badge;
    R("title").textContent = c.title;
    R("meta").textContent = `${c.duration.toFixed(1)} s · ${tirText(c.tir_db)} · ${c.gender_pair === "same" ? "same" : "different"}-gender pair`;
    R("takeaway").textContent = c.takeaway;
    for (const v of S.data.versions) {
      const img = new Image();
      img.src = c.versions[v.id].spectrogram;
    }
    renderVersions();
    renderAxis();
    renderTable();
    S.ref = renderWords(R("ref-words"), c.reference);
    S.nowRef = -1;
    renderVersion();
  }

  function renderVersion() {
    const c = clip();
    const v = info(S.ver);
    const entry = c.versions[S.ver];
    desk.querySelectorAll(".dk-ver").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.id === S.ver)));
    desk.querySelectorAll("tr.pick").forEach((r) => r.classList.toggle("cur", r.dataset.id === S.ver));
    R("spec-img").src = entry.spectrogram;
    R("spec-img").alt = `Spectrogram of the ${v.label} version`;
    R("ref-line").hidden = v.role === "clean";
    R("hyp-label").textContent = v.role === "clean" ? "Clean reference" : `Whisper hears · ${v.label}`;
    R("tally").textContent = tally(v, entry.counts);
    S.hyp = renderWords(R("hyp-words"), entry.words);
    S.nowHyp = -1;
    draw();
  }

  function mark(list, t, cur) {
    let k = -1;
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      if (!w.ghost && t >= w.s && t < w.e) {
        k = i;
        break;
      }
    }
    if (k !== cur) {
      if (cur >= 0 && list[cur]) list[cur].el.classList.remove("now");
      if (k >= 0) list[k].el.classList.add("now");
    }
    return k;
  }

  function draw() {
    if (!S.data) return;
    const t = position();
    const d = duration();
    R("playhead").style.left = `${(100 * t) / d}%`;
    R("clock").textContent = `${clockText(t)} / ${clockText(d)}`;
    S.nowHyp = mark(S.hyp, t, S.nowHyp);
    S.nowRef = mark(S.ref, t, S.nowRef);
  }

  function frame() {
    S.raf = 0;
    if (S.playing && position() >= duration() - 0.002) {
      if (S.loop) startAt(0);
      else {
        stopNodes();
        S.playing = false;
        S.off = duration();
        playButton();
      }
    }
    draw();
    if (S.playing || S.drag) S.raf = requestAnimationFrame(frame);
  }

  async function selectClip(i) {
    const n = S.data.clips.length;
    i = ((i % n) + n) % n;
    pause();
    S.clip = i;
    S.off = 0;
    renderClip();
    const token = ++S.token;
    const box = R("loading");
    box.textContent = "Loading audio…";
    box.hidden = S.ready.has(clip().slug);
    R("play").disabled = !S.ready.has(clip().slug);
    try {
      await load(clip());
      if (token !== S.token) return;
      box.hidden = true;
      R("play").disabled = false;
      draw();
    } catch (e) {
      if (token === S.token) fail(e);
      return;
    }
    for (const other of S.data.clips) if (!S.pending.has(other.slug)) await load(other).catch(() => {});
  }

  function wordClick(list) {
    return (ev) => {
      const s = ev.target.closest(".w");
      if (!s || s.dataset.i == null) return;
      const w = list()[Number(s.dataset.i)];
      if (!w) return;
      seek(Math.max(0, w.s - 0.1));
      if (!S.playing) play().catch(fail);
    };
  }

  function bind() {
    R("play").addEventListener("click", toggle);
    R("loop").addEventListener("click", () => {
      S.loop = !S.loop;
      R("loop").setAttribute("aria-pressed", String(S.loop));
    });
    R("hyp-words").addEventListener("click", wordClick(() => S.hyp));
    R("ref-words").addEventListener("click", wordClick(() => S.ref));
    const spec = R("spec");
    const timeAt = (ev) => {
      const r = spec.getBoundingClientRect();
      return clamp((ev.clientX - r.left) / r.width, 0, 1) * duration();
    };
    spec.addEventListener("pointerdown", (ev) => {
      if (!S.data || !S.ready.has(clip().slug)) return;
      spec.setPointerCapture(ev.pointerId);
      S.drag = { resume: S.playing };
      pause();
      S.off = timeAt(ev);
      draw();
    });
    spec.addEventListener("pointermove", (ev) => {
      if (!S.drag) return;
      S.off = timeAt(ev);
      draw();
    });
    const release = () => {
      if (!S.drag) return;
      const resume = S.drag.resume;
      S.drag = null;
      if (resume) play().catch(fail);
    };
    spec.addEventListener("pointerup", release);
    spec.addEventListener("pointercancel", release);
    desk.addEventListener("pointerenter", () => { S.armed = true; });
    desk.addEventListener("pointerleave", () => { S.armed = false; });
    let spaceDown = false;
    document.addEventListener("keydown", (ev) => {
      if (!S.data || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (!S.armed && !desk.contains(document.activeElement)) return;
      if (ev.target.closest && ev.target.closest("input, textarea, select, [contenteditable]")) return;
      const digit = /^(Digit|Numpad)([1-9])$/.exec(ev.code);
      if (ev.code === "Space") {
        ev.preventDefault();
        if (!ev.repeat) toggle();
        spaceDown = true;
      } else if (digit) {
        const v = S.data.versions[Number(digit[2]) - 1];
        if (v) setVersion(v.id);
      } else if (ev.key === "b" || ev.key === "B") setVersion(S.prev);
      else if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        seek(position() - 1.5);
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        seek(position() + 1.5);
      } else if (ev.key === "[") selectClip(S.clip - 1);
      else if (ev.key === "]") selectClip(S.clip + 1);
    });
    document.addEventListener("keyup", (ev) => {
      if (ev.code === "Space" && spaceDown) {
        ev.preventDefault();
        spaceDown = false;
      }
    });
  }

  async function init() {
    try {
      const r = await fetch("demo.json");
      if (!r.ok) throw new Error(String(r.status));
      S.data = await r.json();
    } catch (e) {
      R("title").textContent = "The listening desk could not load.";
      return;
    }
    renderClips();
    bind();
    selectClip(0);
  }

  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) {
      io.disconnect();
      init();
    }
  }, { rootMargin: "800px 0px" });
  io.observe(desk);
})();
