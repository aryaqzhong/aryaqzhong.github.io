(() => {
  const NS = "http://www.w3.org/2000/svg";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const minus = (s) => String(s).replace(/-/g, "−");
  const fx = (x, d) => minus(Number(x).toFixed(d));
  const make = (tag, cls, txt) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  };
  const el = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const text = (p, x, y, s, cls, anchor = "start", extra = {}) => {
    const { fill, ...rest } = extra;
    const t = el("text", { x, y, class: cls || "", "text-anchor": anchor, ...rest }, p);
    if (fill) t.style.fill = fill;
    t.textContent = s;
    return t;
  };
  const lin = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
  const dec = (step) => {
    const s = String(+step.toFixed(10));
    const i = s.indexOf(".");
    return i < 0 ? 0 : s.length - i - 1;
  };
  function ticks(lo, hi, n = 4) {
    const span = hi - lo;
    const mag = 10 ** Math.floor(Math.log10(span / n));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n + 0.6) || 10 * mag;
    const list = [];
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) list.push(+v.toFixed(10));
    return { list, step };
  }
  const svgIn = (box, w, h, label) => {
    box.textContent = "";
    return el("svg", { viewBox: `0 0 ${w} ${h}`, width: w, height: h, role: "img", "aria-label": label }, box);
  };
  const K = "#111";
  const G = "#b9b9b9";
  const M = "#8a8a8a";
  function mark(g, kind, x, y, r, fill, stroke = K, sw = 1.6) {
    const a = { fill, stroke, "stroke-width": sw };
    if (kind === "square") return el("rect", { x: x - r * 0.88, y: y - r * 0.88, width: r * 1.76, height: r * 1.76, ...a }, g);
    if (kind === "diamond") return el("path", { d: `M${x} ${y - r * 1.25}L${x + r * 1.25} ${y}L${x} ${y + r * 1.25}L${x - r * 1.25} ${y}Z`, ...a }, g);
    if (kind === "triangle") return el("path", { d: `M${x} ${y - r * 1.2}L${x + r * 1.15} ${y + r * 0.85}L${x - r * 1.15} ${y + r * 0.85}Z`, ...a }, g);
    return el("circle", { cx: x, cy: y, r, ...a }, g);
  }
  function xAxis(g, sx, y, x0, x1, tk, fmt) {
    const ax = el("g", { class: "ax" }, g);
    el("line", { x1: x0, x2: x1, y1: y, y2: y }, ax);
    for (const v of tk.list) {
      el("line", { x1: sx(v), x2: sx(v), y1: y, y2: y + 4 }, ax);
      text(ax, sx(v), y + 17, fmt ? fmt(v) : fx(v, dec(tk.step)), "", "middle");
    }
  }
  function yLabels(g, sy, x0, x1, tk, fmt) {
    const ax = el("g", { class: "ax" }, g);
    for (const v of tk.list) {
      el("line", { x1: x0, x2: x1, y1: sy(v), y2: sy(v), class: "grid" }, g);
      text(ax, x0 - 8, sy(v) + 4, fmt ? fmt(v) : fx(v, dec(tk.step)), "", "end");
    }
  }
  const debounce = (f, ms = 150) => {
    let t = 0;
    return () => {
      clearTimeout(t);
      t = setTimeout(f, ms);
    };
  };
  let D = null;
  const S = (k) => D.systems[k];

  function tabs(name, onSelect, start = 0) {
    const bar = $(`[data-tabs="${name}"]`);
    if (!bar) return null;
    const btns = $$("button", bar);
    const pick = (i, user) => {
      btns.forEach((b, k) => {
        b.setAttribute("aria-selected", String(k === i));
        b.tabIndex = k === i ? 0 : -1;
      });
      onSelect(i, btns[i], user);
    };
    btns.forEach((b, i) => {
      b.type = "button";
      b.addEventListener("click", () => pick(i, true));
      b.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const j = (i + (e.key === "ArrowRight" ? 1 : btns.length - 1)) % btns.length;
        btns[j].focus();
        pick(j, true);
      });
    });
    pick(start, false);
    return { pick, btns };
  }

  function nav() {
    const bar = $("#bar");
    const links = $$(".nav a");
    const secs = links.map((a) => $(a.getAttribute("href")));
    const hero = $(".hero");
    const update = () => {
      bar.classList.toggle("past", hero.getBoundingClientRect().bottom < 60);
      let cur = -1;
      secs.forEach((s, i) => {
        if (s && s.getBoundingClientRect().top < innerHeight * 0.35) cur = i;
      });
      links.forEach((a, i) => a.classList.toggle("on", i === cur));
      if (cur !== last && cur >= 0) {
        const nv = links[cur].parentElement;
        const a = links[cur];
        if (nv.scrollWidth > nv.clientWidth) nv.scrollTo({ left: a.offsetLeft - 18, behavior: reduce ? "auto" : "smooth" });
      }
      last = cur;
    };
    let last = -2;
    addEventListener("scroll", update, { passive: true });
    update();
  }

  function art() {
    const cv = $("#art");
    if (!cv) return;
    const ctx = cv.getContext("2d");
    const words = [
      ["He’s", 1.0, 0.16, 0], ["another", 1.18, 0.3, 0], ["awfully", 1.43, 0.2, 0], ["keen", 1.03, 0.47, 0],
      ["about", 1.27, 0.58, 0], ["her", 1.5, 0.43, 0], ["introduce", 1.08, 0.79, 0], ["you", 1.42, 0.83, 0],
      ["softly", 1.27, 0.08, 1], ["king", 1.55, 0.66, 1], ["entered", 0.93, 0.64, 1], ["zoo", 1.3, 0.94, 1],
    ];
    const mu0 = [0.2, 0.52];
    const a = 0.1;
    const b = 0.012;
    let seed = 11;
    const rnd = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
    const vel = (x, t) => {
      const s2 = (1 - t) ** 2 * a * a + t * t * b * b;
      const c = t * b * b - (1 - t) * a * a;
      let mx = -Infinity;
      const parts = words.map(([, wx, wy]) => {
        const mt = [(1 - t) * mu0[0] + t * wx, (1 - t) * mu0[1] + t * wy];
        const dx = x[0] - mt[0];
        const dy = x[1] - mt[1];
        const lw = -(dx * dx + dy * dy) / (2 * s2);
        if (lw > mx) mx = lw;
        return { lw, e: [wx - mu0[0] + (c / s2) * dx, wy - mu0[1] + (c / s2) * dy] };
      });
      let z = 0;
      let vx = 0;
      let vy = 0;
      for (const p of parts) {
        const w = Math.exp(p.lw - mx);
        z += w;
        vx += w * p.e[0];
        vy += w * p.e[1];
      }
      return [vx / z, vy / z];
    };
    const STEPS = 44;
    const paths = Array.from({ length: 900 }, () => {
      let x = [mu0[0] + a * gauss() * 0.9, mu0[1] + a * gauss() * 2.4];
      const p = [x];
      for (let k = 0; k < STEPS; k++) {
        const v = vel(x, k / STEPS);
        x = [x[0] + v[0] / STEPS, x[1] + v[1] / STEPS];
        p.push(x);
      }
      let best = 0;
      let bd = Infinity;
      words.forEach(([, wx, wy], i) => {
        const d = Math.hypot(x[0] - wx, x[1] - wy);
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      return { p, w: best };
    });
    let W = 0;
    let H = 0;
    let dpr = 1;
    let focus = -1;
    let grow = reduce ? 1 : 0;
    const X = (u) => 0.03 * W + (u / 1.62) * 0.94 * W;
    const Y = (v) => 0.07 * H + v * 0.86 * H;
    const size = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    };
    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const n = Math.max(1, Math.round(STEPS * ease(grow)));
      ctx.lineWidth = Math.max(0.5, W / 2200);
      for (const tr of paths) {
        const on = focus < 0 || tr.w === focus;
        ctx.strokeStyle = on ? (focus < 0 ? "rgba(17,17,17,.16)" : "rgba(17,17,17,.42)") : "rgba(17,17,17,.05)";
        ctx.beginPath();
        for (let k = 0; k <= n; k++) {
          const q = tr.p[k];
          if (k) ctx.lineTo(X(q[0]), Y(q[1]));
          else ctx.moveTo(X(q[0]), Y(q[1]));
        }
        ctx.stroke();
      }
      if (grow < 0.98) return;
      const fs = clamp(Math.round(W / 68), 11, 17);
      ctx.font = `500 ${fs}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
      ctx.textBaseline = "middle";
      words.forEach(([w, wx, wy, inv], i) => {
        const x = X(wx) + 6;
        const y = Y(wy);
        const tw = ctx.measureText(w).width;
        ctx.globalAlpha = focus >= 0 && focus !== i ? 0.3 : 1;
        if (inv) {
          ctx.fillStyle = "#111";
          ctx.fillRect(x - 4, y - fs * 0.72, tw + 8, fs * 1.44);
          ctx.fillStyle = "#fff";
        } else {
          ctx.fillStyle = "rgba(255,255,255,.85)";
          ctx.fillRect(x - 3, y - fs * 0.66, tw + 6, fs * 1.32);
          ctx.fillStyle = "#111";
        }
        ctx.fillText(w, x, y + 0.5);
        ctx.globalAlpha = 1;
      });
    };
    size();
    if (reduce) draw();
    else {
      const t0 = performance.now();
      const tick = (now) => {
        grow = clamp((now - t0) / 2600, 0, 1);
        draw();
        if (grow < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    let raf = 0;
    cv.addEventListener("pointermove", (e) => {
      if (grow < 1) return;
      const r = cv.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      let best = -1;
      let bd = 90;
      words.forEach(([, wx, wy], i) => {
        const d = Math.hypot(px - X(wx), py - Y(wy));
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      if (best !== focus) {
        focus = best;
        if (!raf) raf = requestAnimationFrame(() => {
          raf = 0;
          draw();
        });
      }
    });
    cv.addEventListener("pointerleave", () => {
      focus = -1;
      draw();
    });
    addEventListener("resize", debounce(() => {
      size();
      draw();
    }));
  }

  function teaser() {
    const H = D.hero;
    const names = { separator: "Conv-TasNet output", n1: "one step", n4: "four steps", n16: "sixteen steps" };
    $("#said").textContent = `said: ${H.reference.join(" ")}`;
    const heard = $("#heard");
    const img = $("#ink-img");
    const ink = $("#ink");
    const head = $("#ink-head");
    const play = $("#play");
    for (const k of Object.keys(names)) new Image().src = `hero/${k}.webp`;
    const clips = {};
    let cur = "separator";
    let audio = null;
    let raf = 0;
    const tick = () => {
      raf = 0;
      if (!audio) return;
      head.style.left = `${(100 * audio.currentTime) / (audio.duration || H.duration)}%`;
      if (!audio.paused) raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (audio) audio.pause();
      audio = null;
      play.classList.remove("on");
      ink.classList.remove("playing");
    };
    const start = (k, t = 0) => {
      const prev = audio;
      clips[k] = clips[k] || new Audio(`hero/${k}.mp3`);
      audio = clips[k];
      if (prev && prev !== audio) prev.pause();
      try {
        audio.currentTime = t;
      } catch (e) {
        void e;
      }
      audio.onended = stop;
      audio.play().then(() => {
        play.classList.add("on");
        ink.classList.add("playing");
        if (!raf) raf = requestAnimationFrame(tick);
      }).catch(stop);
    };
    tabs("teaser", (i, btn) => {
      cur = btn.dataset.v;
      const v = H.versions[cur];
      heard.textContent = "";
      for (const w of v.words) {
        const s = make("span", `w st-${w.st}`, w.t);
        if (w.n) s.title = w.n;
        heard.append(s, " ");
      }
      img.src = `hero/${cur}.webp`;
      img.alt = `Spectrogram of the ${names[cur]} version`;
      const wer = $("#wer");
      wer.textContent = `${names[cur]} · word error `;
      wer.append(make("b", null, `${Math.round(v.wer)}%`));
      if (audio && !audio.paused) start(cur, audio.currentTime);
    });
    play.addEventListener("click", () => {
      if (audio && !audio.paused) stop();
      else start(cur);
    });
  }

  function method() {
    const view = $("#pipe");
    const lines = $$("#code span");
    const foot = $("#code-f");
    const v = D.hero.versions;
    const strip = (src, label, noisy) => {
      const d = make("div", "pstrip");
      d.innerHTML = `<div class="pimg${noisy ? " noisy" : ""}"><img src="hero/${src}.webp" alt=""></div><p>${label}</p>`;
      return d;
    };
    const op = (t) => make("p", "pop", t);
    const views = [
      () => [strip("mixture", "<b>mixture</b>two talkers and noise"), op("↓ conv_tasnet"), strip("separator", `<b>estimate</b>Whisper gets ${Math.round(v.separator.wer)}% of its words wrong`)],
      () => [strip("separator", "<b>estimate</b>"), op("↓ + σ · noise"), strip("separator", "<b>start x₀</b>the estimate under noise", true)],
      () => [strip("separator", "<b>start x₀</b>", true), op("↓ N Euler steps of the U-Net"), strip("n1", `<b>one step</b>${Math.round(v.n1.wer)}% wrong`)],
      () => [strip("separator", "<b>estimate</b>"), op("↓ one pass, trained by mean squared error"), strip("direct", `<b>regression twin</b>${Math.round(v.direct.wer)}% wrong`)],
    ];
    const marks = [[0], [1], [2, 3, 4], [6]];
    const notes = [
      "<strong>Separate.</strong> The public Conv-TasNet (5.1 M parameters) splits the mixture. Each estimate keeps traces of the other talker.",
      "<strong>Start.</strong> The flow starts from the estimate plus Gaussian noise of level σ. In training σ is drawn from 0 to 0.5 and given to the network.",
      "<strong>Walk.</strong> A U-Net (20.8 M) reads the current point, the estimate and the mixture as compressed spectrograms, as in SGMSE+<a class=\"cite\" href=\"#r18\">[18]</a>, and points toward the clean source. N Euler steps walk the line.",
      "<strong>Control.</strong> The same U-Net, data and training budget, trained by mean squared error to jump from the estimate to the clean source in one pass.",
    ];
    tabs("method", (i) => {
      view.textContent = "";
      view.append(...views[i]());
      lines.forEach((ln, k) => {
        ln.classList.toggle("on", marks[i].includes(k));
        ln.classList.toggle("dim", !marks[i].includes(k));
      });
      foot.innerHTML = notes[i];
    });
  }

  function toy() {
    const cv = $("#toy");
    const ctx = cv.getContext("2d");
    const lines = $$("#toy-code span");
    const foot = $("#toy-f");
    const a = 0.55;
    const b = 0.2;
    const modes = [{ m: [3, 1.1], p: 0.62, name: "trees" }, { m: [3, -1.1], p: 0.38, name: "trick" }];
    const mean = [3, (0.62 - 0.38) * 1.1];
    let seed = 7;
    const rnd = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
    const starts = Array.from({ length: 360 }, () => [a * gauss(), a * gauss()]);
    const vel = (x, t) => {
      const s2 = (1 - t) ** 2 * a * a + t * t * b * b;
      const c = t * b * b - (1 - t) * a * a;
      const parts = modes.map((md) => {
        const mt = [t * md.m[0], t * md.m[1]];
        const dx = x[0] - mt[0];
        const dy = x[1] - mt[1];
        return { lw: Math.log(md.p) - (dx * dx + dy * dy) / (2 * s2), e: [md.m[0] + (c / s2) * dx, md.m[1] + (c / s2) * dy] };
      });
      const mx = Math.max(parts[0].lw, parts[1].lw);
      const w0 = Math.exp(parts[0].lw - mx);
      const w1 = Math.exp(parts[1].lw - mx);
      return [(w0 * parts[0].e[0] + w1 * parts[1].e[0]) / (w0 + w1), (w0 * parts[0].e[1] + w1 * parts[1].e[1]) / (w0 + w1)];
    };
    const cache = {};
    const run = (n) => (cache[n] = cache[n] || starts.map((x0) => {
      const p = [x0];
      let x = x0;
      for (let k = 0; k < n; k++) {
        const v = vel(x, k / n);
        x = [x[0] + v[0] / n, x[1] + v[1] / n];
        p.push(x);
      }
      return p;
    }));
    const cls = (x) => {
      for (const md of modes) if (Math.hypot(x[0] - md.m[0], x[1] - md.m[1]) < 0.55) return md.name;
      return "between";
    };
    const view = { x0: -1.7, x1: 4.3, y0: -2.15, y1: 2.15 };
    let W = 0;
    let H = 0;
    let dpr = 1;
    let N = 1;
    let from = null;
    let t0 = 0;
    let raf = 0;
    const P = (q) => [((q[0] - view.x0) / (view.x1 - view.x0)) * W, H - ((q[1] - view.y0) / (view.y1 - view.y0)) * H];
    const size = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      W = cv.clientWidth;
      H = cv.clientHeight || W * 0.625;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    };
    const draw = (f) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const k = W / 620;
      const cur = run(N);
      const prev = from || cur;
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = "rgba(17,17,17,.13)";
      for (let i = 0; i < cur.length; i += 6) {
        ctx.beginPath();
        cur[i].forEach((q, j) => {
          const [x, y] = P(q);
          if (j) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        });
        ctx.stroke();
      }
      const e = ease(f);
      const r = Math.max(1.5, 2.2 * k);
      for (let i = 0; i < cur.length; i++) {
        const a0 = prev[i][prev[i].length - 1];
        const a1 = cur[i][cur[i].length - 1];
        const [x, y] = P([a0[0] + (a1[0] - a0[0]) * e, a0[1] + (a1[1] - a0[1]) * e]);
        ctx.fillStyle = cls(a1) === "between" ? "#9a9a9a" : "#111";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 6.2832);
        ctx.fill();
        const [sx0, sy0] = P(starts[i]);
        ctx.fillStyle = "rgba(17,17,17,.22)";
        ctx.fillRect(sx0 - 0.7, sy0 - 0.7, 1.4, 1.4);
      }
      ctx.font = `500 ${Math.round(clamp(15 * k, 12, 17))}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
      ctx.fillStyle = "#111";
      ctx.textAlign = "left";
      for (const md of modes) {
        const [x, y] = P(md.m);
        ctx.fillText(`“${md.name}”`, P([md.m[0] + 0.72, 0])[0], y + 5);
      }
      const [mx, my] = P(mean);
      const d = 7 * Math.max(0.85, k);
      ctx.strokeStyle = "#111";
      ctx.lineWidth = 1.8;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.moveTo(mx, my - d);
      ctx.lineTo(mx + d, my);
      ctx.lineTo(mx, my + d);
      ctx.lineTo(mx - d, my);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#111";
      ctx.font = `400 ${Math.round(clamp(12.5 * k, 11, 14))}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
      ctx.fillText("the average", mx + d + 6, my + 4);
      const [sx, sy] = P([0, -1.75]);
      ctx.fillStyle = "#6f6f6f";
      ctx.textAlign = "center";
      ctx.fillText("estimate + noise", sx, sy);
    };
    const anim = (now) => {
      const f = reduce ? 1 : clamp((now - t0) / 700, 0, 1);
      draw(f);
      raf = f < 1 ? requestAnimationFrame(anim) : 0;
    };
    size();
    let auto = !reduce;
    const control = tabs("toy", (i, btn, user) => {
      if (user) auto = false;
      const n = Number(btn.dataset.n);
      if (n !== N) {
        from = run(N);
        N = n;
        t0 = performance.now();
        if (!raf) raf = requestAnimationFrame(anim);
      } else draw(1);
      const fin = run(N).map((p) => cls(p[p.length - 1]));
      const share = (c) => Math.round((100 * fin.filter((x) => x === c).length) / fin.length);
      const hi = N === 1 ? [4] : N >= 8 ? [5] : [1, 2];
      lines.forEach((ln, k) => {
        ln.classList.toggle("on", hi.includes(k));
        ln.classList.toggle("dim", !hi.includes(k));
      });
      foot.innerHTML = `<strong>N = ${N}.</strong> ${share("trees")}% of the dots end on “trees”, ${share("trick")}% on “trick”, ${share("between")}% in between.`;
    });
    addEventListener("resize", debounce(() => {
      size();
      draw(1);
    }));
    new IntersectionObserver((es, io) => {
      if (!es[0].isIntersecting || !auto) return;
      io.disconnect();
      let i = 0;
      const go = () => {
        if (!auto || ++i > 4) return;
        control.pick(i, false);
        setTimeout(go, 1300);
      };
      setTimeout(go, 1000);
    }, { threshold: 0.7 }).observe(cv);
  }

  const ROWS = [
    { k: "asteroid", s: "square" },
    { k: "refined_s0.25_n1", s: "circle" },
    { k: "direct_unet", s: "diamond" },
    { k: "refined_s0.25_n16", s: "ring" },
  ];
  const PANELS = [
    { m: "wer_capped", t: "Word error, %", s: "WER", hint: "lower is better", d: 1 },
    { m: "si_sdr", t: "SI-SDR, dB", s: "SI-SDR", hint: "higher is better", d: 1 },
    { m: "estoi", t: "ESTOI", s: "ESTOI", hint: "higher is better", d: 3 },
    { m: "pesq", t: "PESQ", s: "PESQ", hint: "higher is better", d: 2 },
    { m: "dnsmos_ovr", t: "DNSMOS", s: "DNSMOS", hint: "higher is better", d: 2, clean: true },
    { m: "spk_sim", t: "Speaker similarity", s: "Speaker", hint: "higher is better", d: 3 },
  ];

  function compare() {
    const box = $("#compare");
    let step = 0;
    const draw = () => {
      const W = box.clientWidth;
      const narrow = W < 560;
      const cols = 3;
      const gap = narrow ? 14 : 30;
      const pw = (W - gap * (cols - 1)) / cols;
      const rh = narrow ? 17 : 24;
      const ph = 34 + ROWS.length * rh + 34;
      const H = Math.ceil(PANELS.length / cols) * (ph + 18);
      const svg = svgIn(box, W, H, "Six measures for the separator output and the refined versions");
      PANELS.forEach((p, i) => {
        const g = el("g", { transform: `translate(${(i % cols) * (pw + gap)},${Math.floor(i / cols) * (ph + 18)})` }, svg);
        text(g, 0, 14, narrow ? p.s : p.t, "lbl b");
        if (!narrow) text(g, pw, 14, p.hint, "lbl g", "end");
        const vals = ROWS.map((r) => S(r.k)[p.m]);
        let lo = Math.min(...vals.map((v) => v.ci[0]));
        let hi = Math.max(...vals.map((v) => v.ci[1]));
        if (p.clean) {
          lo = Math.min(lo, S("clean")[p.m].m);
          hi = Math.max(hi, S("clean")[p.m].m);
        }
        const pad = (hi - lo) * 0.12;
        const tk = ticks(lo - pad, hi + pad, narrow ? 2 : 3);
        const right = narrow ? pw - 4 : pw - 48;
        const sx = lin(lo - pad, hi + pad, 4, right);
        const top = 30;
        const base = top + ROWS.length * rh + 4;
        xAxis(g, sx, base, 0, right + 4, tk);
        if (p.clean) {
          const cx = sx(S("clean")[p.m].m);
          el("line", { x1: cx, x2: cx, y1: top - 6, y2: base, stroke: K, "stroke-dasharray": "1 4", "stroke-linecap": "round", "stroke-width": 1.6 }, g);
          if (!narrow) text(g, cx - 4, top + 2, "clean", "lbl g", "end");
        }
        ROWS.forEach((r, k) => {
          if (k > step) return;
          const v = S(r.k)[p.m];
          const y = top + k * rh + rh / 2;
          const col = k === step ? K : G;
          el("line", { x1: sx(v.ci[0]), x2: sx(v.ci[1]), y1: y, y2: y, stroke: col, "stroke-width": 1.5 }, g);
          if (r.s === "ring") mark(g, "circle", sx(v.m), y, narrow ? 3.6 : 4.6, "#fff", col, 1.8);
          else mark(g, r.s, sx(v.m), y, narrow ? 3.6 : 4.6, col, col);
          if (!narrow) text(g, right + 10, y + 4, fx(v.m, p.d), "val", "start", { fill: col });
        });
      });
    };
    tabs("compare", (i) => {
      step = i;
      draw();
    });
    addEventListener("resize", debounce(draw));
  }

  function tradeoff() {
    const box = $("#tradeoff");
    const read = $("#tradeoff-read");
    const N = [1, 2, 4, 8, 16];
    let cur = 0;
    const draw = () => {
      const W = box.clientWidth;
      const H = Math.round(clamp(W * 0.6, 300, 520));
      const svg = svgIn(box, W, H, "DNSMOS against word error rate for every number of steps");
      const m = { l: 46, r: 20, t: 22, b: 48 };
      const pts = (s) => N.map((n) => S(`refined_s${s}_n${n}`));
      const all = [...pts("0.25"), ...pts("0.5"), ...pts("0"), S("asteroid"), S("direct_unet")];
      const xlo = Math.min(...all.map((s) => s.dnsmos_ovr.m)) - 0.05;
      const xhi = Math.max(...all.map((s) => s.dnsmos_ovr.m), S("clean").dnsmos_ovr.m) + 0.05;
      const ylo = Math.floor(Math.min(...all.map((s) => s.wer_capped.m)) - 1.2);
      const yhi = Math.ceil(Math.max(...all.map((s) => s.wer_capped.m)) + 1.2);
      const sx = lin(xlo, xhi, m.l, W - m.r);
      const sy = lin(ylo, yhi, H - m.b, m.t);
      const g = el("g", {}, svg);
      yLabels(g, sy, m.l, W - m.r, ticks(ylo, yhi, 5), (v) => `${v}%`);
      xAxis(g, sx, H - m.b, m.l, W - m.r, ticks(xlo, xhi, 5));
      text(g, W - m.r, H - 6, "DNSMOS: more natural sound →", "lbl g", "end");
      text(g, m.l - 40, m.t - 8, "↑ word error", "lbl g");
      const cx = sx(S("clean").dnsmos_ovr.m);
      el("line", { x1: cx, x2: cx, y1: m.t, y2: H - m.b, stroke: K, "stroke-dasharray": "1 5", "stroke-linecap": "round", "stroke-width": 1.8 }, g);
      text(g, cx - 6, m.t + 12, "clean recording", "lbl", "end");
      const sepY = sy(S("asteroid").wer_capped.m);
      el("line", { x1: m.l, x2: W - m.r, y1: sepY, y2: sepY, stroke: G, "stroke-width": 1 }, g);
      for (const s of ["0.5", "0"]) {
        const ps = pts(s);
        el("polyline", { points: ps.map((q) => `${sx(q.dnsmos_ovr.m)},${sy(q.wer_capped.m)}`).join(" "), fill: "none", stroke: G, "stroke-width": 1.5 }, g);
        ps.forEach((q) => mark(g, "circle", sx(q.dnsmos_ovr.m), sy(q.wer_capped.m), 2.6, G, G));
        const last = ps[s === "0" ? 0 : 2];
        text(g, sx(last.dnsmos_ovr.m) + (s === "0" ? -9 : 9), sy(last.wer_capped.m) + (s === "0" ? 16 : 4), s === "0" ? "σ = 0" : "σ = 0.5", "lbl g halo", s === "0" ? "end" : "start");
      }
      const main = pts("0.25");
      const xy = main.map((q) => [sx(q.dnsmos_ovr.m), sy(q.wer_capped.m)]);
      el("polyline", { points: xy.map((q) => q.join(",")).join(" "), fill: "none", stroke: "#d6d6d6", "stroke-width": 5, "stroke-linejoin": "round", "stroke-linecap": "round" }, g);
      el("polyline", { points: xy.slice(0, cur + 1).map((q) => q.join(",")).join(" "), fill: "none", stroke: K, "stroke-width": 5, "stroke-linejoin": "round", "stroke-linecap": "round" }, g);
      const sp = S("asteroid");
      mark(g, "square", sx(sp.dnsmos_ovr.m), sepY, 6, "#fff", K, 2);
      text(g, sx(sp.dnsmos_ovr.m) + 14, sepY - 9, "separator", "lbl halo");
      const tw = S("direct_unet");
      mark(g, "diamond", sx(tw.dnsmos_ovr.m), sy(tw.wer_capped.m), 6, K, K);
      text(g, sx(tw.dnsmos_ovr.m) - 13, sy(tw.wer_capped.m) + 4, "regression twin", "lbl b halo", "end");
      xy.forEach(([x, y], i) => {
        const on = i === cur;
        el("circle", { cx: x, cy: y, r: 11, fill: on ? K : "#fff", stroke: i <= cur ? K : "#cfcfcf", "stroke-width": 2.2 }, g);
        text(g, x, y + 4.2, String(N[i]), "lbl b", "middle", { fill: on ? "#fff" : i <= cur ? K : "#bdbdbd", style: "font-size:11.5px" });
      });
      const q = main[cur];
      read.textContent = "";
      read.append(make("b", null, `${N[cur]} step${N[cur] > 1 ? "s" : ""}: `), `DNSMOS ${fx(q.dnsmos_ovr.m, 2)} (clean recording ${fx(S("clean").dnsmos_ovr.m, 2)}) · word error ${fx(q.wer_capped.m, 1)}% (separator ${fx(sp.wer_capped.m, 1)}%)`);
    };
    tabs("steps", (i) => {
      cur = i;
      draw();
    });
    addEventListener("resize", debounce(draw));
  }

  function noise() {
    const box = $("#noise");
    const draw = () => {
      const W = box.clientWidth;
      const side = W > 620;
      const pw = side ? (W - 48) / 2 : W;
      const ph = 240;
      const H = side ? ph : ph * 2 + 26;
      const svg = svgIn(box, W, H, "Word error rate and SI-SDR at one step for each start-noise level");
      const sig = ["0", "0.05", "0.1", "0.15", "0.25", "0.5"];
      const ser = sig.map((s) => S(`refined_s${s}_n1`));
      [{ m: "wer_capped", t: "Word error, %" }, { m: "si_sdr", t: "SI-SDR, dB" }].forEach((p, k) => {
        const g = el("g", { transform: side ? `translate(${k * (pw + 48)},0)` : `translate(0,${k * (ph + 26)})` }, svg);
        const m = { l: 40, r: 76, t: 34, b: 36 };
        const extra = ["refined_s0.25_n1_seed1", "refined_s0.25_n1_avg8", "asteroid"].map((x) => S(x)[p.m]);
        const vals = ser.map((s) => s[p.m]).concat(extra);
        let lo = Math.min(...vals.map((v) => v.ci[0]));
        let hi = Math.max(...vals.map((v) => v.ci[1]));
        const pad = (hi - lo) * 0.1;
        lo -= pad;
        hi += pad;
        const sx = (i) => m.l + 16 + (i * (pw - m.l - m.r - 32)) / (sig.length - 1);
        const sy = lin(lo, hi, ph - m.b, m.t);
        text(g, 0, 14, p.t, "lbl b");
        yLabels(g, sy, m.l, pw - m.r + 10, ticks(lo, hi, 4));
        const ax = el("g", { class: "ax" }, g);
        el("line", { x1: m.l, x2: pw - m.r + 10, y1: ph - m.b, y2: ph - m.b }, ax);
        sig.forEach((s, i) => text(ax, sx(i), ph - m.b + 17, i === 0 ? "σ = 0" : s, "", "middle"));
        const sepY = sy(S("asteroid")[p.m].m);
        el("line", { x1: m.l, x2: pw - m.r + 10, y1: sepY, y2: sepY, stroke: M, "stroke-dasharray": "5 4" }, g);
        text(g, pw - m.r + 16, sepY + 4, "separator", "lbl g");
        el("polyline", { points: ser.map((s, i) => `${sx(i)},${sy(s[p.m].m)}`).join(" "), fill: "none", stroke: K, "stroke-width": 2 }, g);
        ser.forEach((s, i) => {
          el("line", { x1: sx(i), x2: sx(i), y1: sy(s[p.m].ci[0]), y2: sy(s[p.m].ci[1]), stroke: K, "stroke-width": 1.2 }, g);
          mark(g, "circle", sx(i), sy(s[p.m].m), 4.4, K, K);
        });
        [["refined_s0.25_n1_seed1", "circle", "#fff"], ["refined_s0.25_n1_avg8", "triangle", K]].forEach(([key, kind, fill], j) => {
          const v = S(key)[p.m];
          const x = sx(4) + 16 + j * 14;
          el("line", { x1: x, x2: x, y1: sy(v.ci[0]), y2: sy(v.ci[1]), stroke: M, "stroke-width": 1.2 }, g);
          mark(g, kind, x, sy(v.m), 4.2, fill, K, 1.6);
        });
        if (k === 0) {
          const lg = el("g", { transform: `translate(${Math.max(130, pw - m.r - 196)},14)` }, g);
          mark(lg, "circle", 0, -4, 4, "#fff", K);
          text(lg, 9, 0, "second draw", "lbl g");
          mark(lg, "triangle", 104, -4, 4, K, K);
          text(lg, 113, 0, "mean of eight", "lbl g");
        }
      });
    };
    draw();
    addEventListener("resize", debounce(draw));
  }

  const LINES = [
    { k: "asteroid", label: "separator", s: "square", dash: "5 4", col: M },
    { k: "direct_unet", label: "twin", s: "diamond", col: K },
    { k: "refined_s0.25_n1", label: "one step", s: "circle", col: K },
    { k: "refined_s0.25_n16", label: "sixteen steps", s: "ring", col: K, w: 2.6 },
  ];

  function tirChart(box) {
    const W = box.clientWidth;
    const narrow = W < 560;
    const H = narrow ? 330 : 300;
    const svg = svgIn(box, W, H, "Word error rate by the target's level against the other talker");
    const m = { l: 44, r: narrow ? 12 : 120, t: 16, b: narrow ? 74 : 44 };
    const labels = narrow ? ["< −5", "−5…−2.5", "−2.5…0", "0…2.5", "2.5…5", "> 5"] : D.tir.labels;
    const hi = Math.ceil(Math.max(...LINES.flatMap((l) => D.tir[l.k].map((v) => v[2]))) / 5) * 5;
    const sx = (i) => m.l + 18 + (i * (W - m.l - m.r - 36)) / (labels.length - 1);
    const sy = lin(0, hi, H - m.b, m.t);
    const g = el("g", {}, svg);
    yLabels(g, sy, m.l, W - m.r, ticks(0, hi, 4), (v) => `${v}%`);
    const ax = el("g", { class: "ax" }, g);
    el("line", { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b }, ax);
    labels.forEach((s, i) => text(ax, sx(i), H - m.b + 17, minus(s), "", "middle"));
    text(g, (m.l + W - m.r) / 2, H - m.b + 36, "target’s level against the other talker, dB", "lbl g", "middle");
    LINES.forEach((l, j) => {
      const off = (j - 1.5) * 3;
      const pts = D.tir[l.k];
      el("polyline", { points: pts.map((v, i) => `${sx(i) + off},${sy(v[0])}`).join(" "), fill: "none", stroke: l.col, "stroke-width": l.w || 1.6, "stroke-dasharray": l.dash || "none" }, g);
      pts.forEach((v, i) => {
        el("line", { x1: sx(i) + off, x2: sx(i) + off, y1: sy(v[1]), y2: sy(v[2]), stroke: l.col, "stroke-width": 1, opacity: 0.5 }, g);
        if (l.s === "ring") mark(g, "circle", sx(i) + off, sy(v[0]), 3.8, "#fff", l.col, 1.8);
        else mark(g, l.s, sx(i) + off, sy(v[0]), 3.6, l.col, l.col);
      });
    });
    if (!narrow) {
      const ends = LINES.map((l) => ({ l, y: sy(D.tir[l.k][labels.length - 1][0]) })).sort((p, q) => p.y - q.y);
      for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 15);
      for (const e of ends) text(g, sx(labels.length - 1) + 14, e.y + 4, e.l.label, e.l.k === "refined_s0.25_n16" ? "lbl b" : "lbl", "start", { fill: e.l.col });
    }
    if (narrow) {
      let lx = m.l;
      LINES.forEach((l) => {
        if (l.s === "ring") mark(g, "circle", lx + 4, H - 10, 3.6, "#fff", l.col);
        else mark(g, l.s, lx + 4, H - 10, 3.6, l.col, l.col);
        const t = text(g, lx + 12, H - 6, l.label, "lbl");
        lx += 12 + t.getComputedTextLength() + 14;
      });
    }
  }

  function phonChart(box) {
    const W = box.clientWidth;
    const groups = [
      { k: "new_at_16_steps_isolated", part: "observed", s: "circle", fill: K, label: "new at sixteen steps" },
      { k: "separator_output_isolated", part: "observed", s: "square", fill: M, label: "the separator’s own" },
      { k: "new_at_16_steps_isolated", part: "chance", s: "circle", fill: "#fff", label: "random pairs" },
    ];
    const rows = [["one_phoneme_apart", "one phoneme apart"], ["same_syllable_count", "same syllable count"], ["phone_similarity", "phonemes in common"]];
    const rh = 40;
    const narrow = W < 560;
    const H = (narrow ? 52 : 34) + rows.length * rh + 34;
    const svg = svgIn(box, W, H, "How close the substituted words sound to the right ones");
    const lab = Math.min(176, W * 0.38);
    const sx = lin(0, 100, lab, W - 16);
    const g = el("g", {}, svg);
    let lx = narrow ? 0 : lab;
    let ly = 10;
    groups.forEach((gr) => {
      const t = text(g, lx + 13, ly + 4, gr.label, "lbl");
      const w = 13 + t.getComputedTextLength() + 18;
      if (lx + w - 18 > W) {
        lx = 0;
        ly += 20;
        t.setAttribute("x", 13);
        t.setAttribute("y", ly + 4);
      }
      mark(g, gr.s, lx + 4, ly, 4.2, gr.fill, gr.fill === "#fff" ? K : gr.fill);
      lx += w;
    });
    const top = ly + 20;
    for (const v of [0, 25, 50, 75, 100]) el("line", { x1: sx(v), x2: sx(v), y1: top, y2: top + rows.length * rh, class: "grid" }, g);
    xAxis(g, sx, top + rows.length * rh, lab, W - 16, { list: [0, 25, 50, 75, 100], step: 25 }, (v) => `${v}%`);
    rows.forEach(([key, label], i) => {
      const y = top + i * rh + rh / 2;
      text(g, lab - 12, y + 4, label, "lbl", "end");
      const vals = groups.map((gr) => 100 * D.phonemes[gr.k][gr.part][key]);
      el("line", { x1: sx(Math.min(...vals)), x2: sx(Math.max(...vals)), y1: y, y2: y, stroke: "#dcdcdc", "stroke-width": 2 }, g);
      groups.forEach((gr, j) => mark(g, gr.s, sx(vals[j]), y, 5, gr.fill, gr.fill === "#fff" ? K : gr.fill));
      text(g, sx(vals[0]), y - 11, `${Math.round(vals[0])}%`, "val halo", "middle");
    });
  }

  function borrowChart(box) {
    const W = box.clientWidth;
    const rows = [["mixture", "raw mixture"], ["asteroid", "separator"], ["direct_unet", "regression twin"], ["refined_s0.25_n1", "one step"], ["refined_s0.25_n16", "sixteen steps"]];
    const rh = 34;
    const H = 30 + rows.length * rh + 34;
    const svg = svgIn(box, W, H, "Words borrowed from the other talker against chance");
    const lab = Math.min(150, W * 0.34);
    const brk = 0.3;
    const sx = lin(0, brk, lab, W - 70);
    const g = el("g", {}, svg);
    mark(g, "circle", lab + 4, 10, 4.2, K);
    const t1 = text(g, lab + 13, 14, "the other talker’s words", "lbl");
    mark(g, "circle", lab + 13 + t1.getComputedTextLength() + 20, 10, 4.2, "#fff", K);
    text(g, lab + 13 + t1.getComputedTextLength() + 29, 14, "chance", "lbl");
    const top = 28;
    const tk = ticks(0, brk, 3);
    for (const v of tk.list) el("line", { x1: sx(v), x2: sx(v), y1: top, y2: top + rows.length * rh, class: "grid" }, g);
    xAxis(g, sx, top + rows.length * rh, lab, W - 70, tk);
    text(g, W - 70, top + rows.length * rh + 34, "per 100 words", "lbl g", "end");
    rows.forEach(([k, label], i) => {
      const y = top + i * rh + rh / 2;
      text(g, lab - 12, y + 4, label, "lbl", "end");
      const b = S(k).borrowed_per_100;
      const c = S(k).chance_per_100;
      mark(g, "circle", sx(Math.min(c.m, brk)), y, 4.4, "#fff", K);
      if (b.m > brk) {
        el("line", { x1: sx(0.27), x2: W - 62, y1: y, y2: y, stroke: K, "stroke-width": 1.5, "stroke-dasharray": "2 3" }, g);
        mark(g, "circle", W - 56, y, 5, K);
        text(g, W - 44, y + 4, fx(b.m, 1), "val");
      } else {
        el("line", { x1: sx(b.ci[0]), x2: sx(b.ci[1]), y1: y, y2: y, stroke: K, "stroke-width": 1.4 }, g);
        mark(g, "circle", sx(b.m), y, 5, K);
      }
    });
  }

  function errors() {
    const box = $("#errs");
    const cap = $("#errs-cap");
    const caps = [
      "Word error rate in six bins of 500–1,500 utterances by how loud the target talker is against the other one, with 95% intervals.",
      "Substitutions with a correct word on both sides: 3,122 new at sixteen steps, 3,255 in the separator output. Phonemes from the CMU Pronouncing Dictionary.",
      "Wrong words of four or more letters that the other talker said; chance counts the same for a talker from another mixture. Means with 95% intervals.",
    ];
    const charts = [tirChart, phonChart, borrowChart];
    let cur = 0;
    const draw = () => charts[cur](box);
    tabs("errors", (i) => {
      cur = i;
      cap.textContent = caps[i];
      draw();
    });
    addEventListener("resize", debounce(draw));
  }

  function floorChart(box) {
    const W = box.clientWidth;
    const H = 270;
    const q = D.dnsmos.n16_minus_clean_by_clean_floor_quintile;
    const vals = q.dnsmos_bak;
    const svg = svgIn(box, W, H, "DNSMOS background margin by the clean recording's noise floor");
    const m = { l: 46, r: 8, t: 22, b: 56 };
    const hi = Math.ceil(Math.max(...vals) * 20) / 20 + 0.05;
    const sy = lin(0, hi, H - m.b, m.t);
    const bw = (W - m.l - m.r) / vals.length;
    const g = el("g", {}, svg);
    yLabels(g, sy, m.l, W - m.r, ticks(0, hi, 3), (v) => `+${v.toFixed(2)}`);
    vals.forEach((v, i) => {
      const x = m.l + i * bw + bw * 0.22;
      const w = bw * 0.56;
      el("rect", { x, y: sy(v), width: w, height: sy(0) - sy(v), fill: K }, g);
      text(g, x + w / 2, sy(v) - 7, `+${v.toFixed(2)}`, "val", "middle");
      text(g, x + w / 2, H - m.b + 18, `${minus(q.clean_floor_db[i].toFixed(0))} dB`, "lbl", "middle");
    });
    el("line", { x1: m.l, x2: W - m.r, y1: sy(0), y2: sy(0), stroke: K }, g);
    text(g, m.l, H - 8, "← quietest recordings", "lbl g");
    text(g, W - m.r, H - 8, "noisiest →", "lbl g", "end");
  }

  function gateChart(box) {
    const W = box.clientWidth;
    const s = D.dnsmos.subset_300;
    const fl = s.noise_floor_db_median;
    const rows = [["clean", "clean recording"], ["clean_pause_gate", "+ pause gate"], ["clean_spectral_subtraction_strong", "+ spectral subtraction"], ["n1", "one step"], ["n16", "sixteen steps"]];
    const rh = 34;
    const H = 30 + rows.length * rh + 34;
    const svg = svgIn(box, W, H, "DNSMOS background and overall scores with the noise removed");
    const lab = Math.min(170, W * 0.38);
    const right = W - 62;
    const vals = rows.flatMap(([k]) => [s[k].dnsmos_bak, s[k].dnsmos_ovr]);
    const lo = Math.floor(Math.min(...vals) * 10) / 10 - 0.05;
    const hi = Math.ceil(Math.max(...vals) * 10) / 10 + 0.05;
    const sx = lin(lo, hi, lab, right);
    const g = el("g", {}, svg);
    mark(g, "circle", lab + 4, 10, 4.2, K);
    const t1 = text(g, lab + 13, 14, "background", "lbl");
    mark(g, "circle", lab + 13 + t1.getComputedTextLength() + 18, 10, 4.2, "#fff", K);
    text(g, lab + 13 + t1.getComputedTextLength() + 27, 14, "overall", "lbl");
    text(g, W, 14, "noise floor", "lbl g", "end");
    const top = 28;
    const tk = ticks(lo, hi, W < 500 ? 3 : 5);
    for (const v of tk.list) el("line", { x1: sx(v), x2: sx(v), y1: top, y2: top + rows.length * rh, class: "grid" }, g);
    xAxis(g, sx, top + rows.length * rh, lab, right, tk);
    rows.forEach(([k, label], i) => {
      const y = top + i * rh + rh / 2;
      text(g, lab - 12, y + 4, label, "lbl", "end");
      const b = s[k].dnsmos_bak;
      const o = s[k].dnsmos_ovr;
      el("line", { x1: sx(o), x2: sx(b), y1: y, y2: y, stroke: "#dcdcdc", "stroke-width": 2 }, g);
      mark(g, "circle", sx(b), y, 5, K);
      mark(g, "circle", sx(o), y, 4.6, "#fff", K);
      text(g, W, y + 4, `${minus(fl[k].toFixed(0))} dB`, "val", "end");
    });
  }

  function dnsmos() {
    const box = $("#dns");
    const cap = $("#dns-cap");
    const caps = [
      "DNSMOS background score at sixteen steps minus the clean recording’s, for all 6,000 utterances in five equal groups by the clean recording’s noise floor (Spearman ρ = 0.30).",
      "300 utterances. The pause gate attenuates frames 35 dB below the speech; spectral subtraction removes the noise spectrum of the quietest frames. Both bring the clean floor to about −45 dB.",
    ];
    const charts = [floorChart, gateChart];
    let cur = 0;
    const draw = () => charts[cur](box);
    tabs("dnsmos", (i) => {
      cur = i;
      cap.textContent = caps[i];
      draw();
    });
    addEventListener("resize", debounce(draw));
  }

  nav();
  art();
  fetch("data.json")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((d) => {
      D = d;
      teaser();
      method();
      toy();
      compare();
      tradeoff();
      noise();
      errors();
      dnsmos();
    })
    .catch((e) => {
      void e;
    });
})();
