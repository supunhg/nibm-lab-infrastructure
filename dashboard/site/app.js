"use strict";
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const pad = (n) => String(n).padStart(2, "0");
  const tiles = [];
  let lastStatus = null;

  // ---------- Clock (campus time) ----------
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo", weekday: "short", day: "2-digit", month: "short",
    hour: "2-digit", minute: "2-digit", hour12: false,
  });
  const tick = () => { $("#clock").textContent = fmt.format(new Date()).replace(",", "").toUpperCase(); };
  tick(); setInterval(tick, 15000);

  // ---------- Greeting ----------
  const LINES = [
    "It's always DNS. Except when it isn't. (It's DNS.)",
    "There is no cloud. It's just this server.",
    "Have you tried turning it off and on again?",
    "Uptime is a lifestyle.",
    "sudo make today productive.",
    "Backups are love letters to your future self.",
    "Works on my machine. This is my machine.",
    "Coffee in, commits out.",
    "Press / to find anything.",
    "99 little bugs in the code. Patch one, 127 little bugs in the code.",
    "Containers: like tupperware, but for regrets.",
    "chmod 777 is not a personality.",
    "The S in IoT stands for security.",
    "git push --force is a cry for help.",
    "Somewhere, a YAML file is missing two spaces.",
    "Every lab PC is a pet. Some bite.",
    "Ping is up. Morale is up. Ship it.",
    "No ticket? No problem. Yes problem.",
    "Our SLA is vibes and a UPS.",
    "This page is served from a box under a desk. Be nice to it.",
    "rm -rf / is not a cleaning strategy.",
    "Fun fact: the server can hear you blaming it.",
    "If it compiles, it's documentation.",
    "Legacy code: code that works.",
    "Zero trust. Zero tier. Zero chill.",
    "Load average says hi.",
    "Minecraft is technically infrastructure.",
    "The firewall says no. The firewall is usually right.",
    "One does not simply restart prod.",
    "Status: caffeinated.",
    "Today's forecast: 100% chance of containers.",
    "Keyboard not found. Press F1 to continue.",
    "Kernel's fine. You're fine. Everything's fine.",
    "Commit early, commit often, commit to the bit.",
    "There are 10 kinds of people. You know the rest.",
    "Sleep is just downtime for humans.",
    "Port 80 walked so 443 could run.",
    "Self-hosted, self-taught, self-inflicted.",
  ];
  const TIMELY = {
    night: ["The server never sleeps. You should, though.", "3 AM deploys build character.", "Nothing good happens after 2 AM. Except uptime."],
    morning: ["Fresh logs, fresh start.", "Morning standup: the server stood up all night.", "First coffee, then the console."],
    afternoon: ["Post-lunch productivity: loading...", "Peak hours. Containers are flexing.", "Afternoon slump? The CPU isn't."],
    evening: ["Golden hour for golden backups.", "Lab's emptying out. Bandwidth's all yours.", "Wind down. Or spin up a VM. Your call."],
  };
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Colombo", hour: "2-digit", hour12: false }).format(new Date()));
  const slot = hour < 5 || hour >= 21 ? "night" : hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const POOL = LINES.concat(TIMELY[slot]);
  for (let k = POOL.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [POOL[k], POOL[j]] = [POOL[j], POOL[k]]; }
  const part = hour < 5 ? "Burning the midnight oil" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : hour < 21 ? "Good evening" : "Good night";
  if ($("#greet")) $("#greet").textContent = part;
  const tag = $("#tagline");
  if (tag) {
    let i = 0;
    const show = () => { tag.classList.remove("in"); void tag.offsetWidth; tag.textContent = POOL[i % POOL.length]; tag.classList.add("in"); i++; };
    show(); setInterval(show, 12000);
  }

  // ---------- Render ----------
  function render(cfg) {
    if (cfg.subtitle) $("#brand-sub").textContent = cfg.subtitle;
    document.title = `NIBM / ${cfg.subtitle || "Homelab"}`;
    const root = $("#sections");
    cfg.sections.forEach((sec, i) => {
      const s = el("section", "section");
      s.setAttribute("aria-labelledby", `sec-${i}`);
      const head = el("div", "sec-head");
      head.append(el("span", "sec-idx", pad(i + 1)));
      const h = el("h2", "sec-title", sec.title); h.id = `sec-${i}`;
      head.append(h, el("span", "sec-rule"), el("span", "sec-count", ""));
      const grid = el("div", "grid");
      sec.items.forEach((it) => {
        const a = el("a", "tile");
        if (it.href) a.href = it.href; else { a.setAttribute("role", "button"); a.tabIndex = 0; a.classList.add("copy-tile"); }
        a.rel = "noopener";
        a.dataset.id = it.id;
        const glyph = el("span", "glyph");
        glyph.setAttribute("aria-hidden", "true");
        const img = new Image();
        img.alt = ""; img.decoding = "async"; img.width = 26; img.height = 26;
        img.onerror = () => { img.remove(); glyph.classList.add("txt"); glyph.textContent = it.glyph || it.name.slice(0, 2).toUpperCase(); };
        img.src = `/icons/${it.icon || it.id}.svg`;
        glyph.append(img);
        if (it.accent) a.style.setProperty("--accent", it.accent);
        const state = el("span", "state");
        state.append(el("i"), el("span", null, "—"));
        a.append(glyph, el("span", "name", it.name), state, el("span", "desc", it.desc || ""), el("span", "host", it.host || (it.href ? new URL(it.href).host : "")));
        if (it.copy) {
          const b = el("button", "copy", `COPY ${it.copy}`);
          b.type = "button";
          b.addEventListener("click", async (e) => {
            e.preventDefault(); e.stopPropagation();
            try { await navigator.clipboard.writeText(it.copy); b.textContent = "COPIED"; }
            catch { b.textContent = it.copy; }
            setTimeout(() => { b.textContent = `COPY ${it.copy}`; }, 1600);
          });
          a.append(b);
          if (!it.href) {
            a.addEventListener("click", () => b.click());
            a.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); b.click(); } });
          }
        }
        grid.append(a);
        tiles.push({ node: a, section: s, id: it.id, hay: `${it.name} ${it.desc || ""} ${it.host || it.href} ${sec.title}`.toLowerCase() });
      });
      s.append(head, grid);
      root.append(s);
    });

    const foot = $("#foot-links");
    (cfg.links || []).forEach((l) => { const a = el("a", null, l.label); a.href = l.href; foot.append(a); });
  }

  // ---------- Status ----------
  const human = (s) => {
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
  };
  const setCell = (k, text, pct, cls) => {
    const c = $(`.cell[data-k="${k}"]`);
    if (!c) return;
    const v = $(".val", c);
    v.textContent = text;
    v.className = `val mono ${cls || ""}`;
    const bar = $(".meter i", c);
    if (bar && pct != null) {
      bar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      c.classList.toggle("hot", pct >= 75 && pct < 90);
      c.classList.toggle("crit", pct >= 90);
    }
  };

  function applyStatus(st) {
    lastStatus = st;
    const svc = st.svc || {};
    let up = 0, total = 0;
    tiles.forEach((t) => {
      const v = svc[t.id];
      const s = $(".state", t.node);
      const label = $(".state span", t.node);
      if (v === undefined) { s.className = "state"; label.textContent = "—"; return; }
      total++; if (v) up++;
      s.className = `state ${v ? "up" : "down"}`;
      label.textContent = v ? "Up" : "Down";
      t.node.setAttribute("aria-label", `${$(".name", t.node).textContent}, ${v ? "online" : "down"}`);
    });
    document.querySelectorAll(".section").forEach((sec) => {
      const ids = tiles.filter((t) => t.section === sec && svc[t.id] !== undefined);
      const u = ids.filter((t) => svc[t.id]).length;
      $(".sec-count", sec).textContent = ids.length ? `${u}/${ids.length} ONLINE` : `${tiles.filter((t) => t.section === sec).length} SERVICES`;
    });

    if (st.host) {
      const h = st.host;
      $("#telemetry").hidden = false;
      setCell("cpu", `${h.cpu}%`, h.cpu);
      setCell("mem", `${h.mem}%`, h.mem);
      setCell("disk", `${h.disk}%`, h.disk);
      setCell("load", `${h.load.join(" ")}`);
      setCell("uptime", human(h.uptime));
      setCell("zt", h.zt ? `ONLINE ${h.zt}` : "OFFLINE", null, h.zt ? "ok" : "bad");
      setCell("svc", `${up}/${total}`, null, up === total ? "ok" : "bad");
    }
    const hs = $("#hero-status");
    if (hs && total) {
      const down = total - up;
      hs.textContent = down ? `${down} of ${total} services need attention` : `All ${total} services are online`;
      hs.className = `hero-status mono ${down ? "bad" : "ok"}`;
    }
    const age = Math.max(0, Math.round(Date.now() / 1000 - st.t));
    $("#updated").textContent = age > 90 ? `stale (${human(age)} old)` : `live · ${age}s ago`;
  }

  async function poll() {
    try {
      const r = await fetch(`/status.json?ts=${Date.now()}`, { cache: "no-store" });
      if (r.ok) applyStatus(await r.json());
    } catch { /* keep last known state */ }
  }

  // ---------- Search ----------
  const q = $("#q");
  function filter() {
    const term = q.value.trim().toLowerCase();
    let first = null;
    tiles.forEach((t) => {
      const hit = !term || term.split(/\s+/).every((w) => t.hay.includes(w));
      t.node.hidden = !hit;
      t.node.classList.remove("first-hit");
      if (hit && !first && term) first = t;
    });
    if (first) first.node.classList.add("first-hit");
    let any = false;
    document.querySelectorAll(".section").forEach((sec) => {
      const vis = tiles.some((t) => t.section === sec && !t.node.hidden);
      sec.hidden = !vis; any = any || vis;
    });
    $("#empty").hidden = any;
    $("#empty-q").textContent = q.value;
    return first;
  }
  q.addEventListener("input", filter);
  q.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { const f = filter(); if (f) { if (f.node.href) window.location.href = f.node.href; else f.node.click(); } }
    if (e.key === "Escape") { q.value = ""; filter(); q.blur(); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== q && !e.ctrlKey && !e.metaKey) { e.preventDefault(); q.focus(); }
  });

  // ---------- Boot ----------
  fetch("/config.json", { cache: "no-store" })
    .then((r) => r.json())
    .then((cfg) => { render(cfg); poll(); setInterval(poll, 15000); setInterval(() => lastStatus && applyStatus(lastStatus), 5000); })
    .catch(() => { $("#sections").append(el("p", "empty mono", "Dashboard configuration failed to load.")); });
})();
