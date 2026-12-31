{
const $ = id => document.getElementById(id), KEY = "heritage-stamps-v1";
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const FULL = [2, -8, 464, 582];   // 전국 보기 [x, y, 너비, 높이]
// 지역 이름표 자리 [x, y], 바다 위면 sea
const LABEL = {서울: [201, 109], 인천: [128, 128, 1], 경기: [232, 152], 강원: [305, 92], 충북: [262, 186], 충남: [186, 220],
  세종: [224, 209], 대전: [236, 240], 전북: [212, 300], 전남광주: [192, 382], 대구: [326, 287], 경북: [345, 226], 경남: [300, 346],
  부산: [388, 360, 1], 울산: [404, 320, 1], 제주: [165, 533]};
const project = s => [(s.lng - PROJ.lon0) * PROJ.kx, (PROJ.lat0 - s.lat) * 100];
SITES.forEach(s => { [s.x, s.y] = project(s); });
const byId = Object.fromEntries(SITES.map(s => [s.id, s]));
const inSeason = (s, n) => !n || s.routes.some(r => (r > 10) === (n === 2));
const color = s => st.season === 2 || !inSeason(s, 1) ? "var(--s2)" : "var(--s1)";
const st = {season: 0, region: "", route: 0, q: "", todo: false, group: null, open: null, here: null, all: false};
let marks = {}, view = [...FULL], cloud = null, pending = [];

/* ---------- 기록 저장: 기본은 이 브라우저, claude.ai에서 열면 계정별 저장소 ---------- */
try { marks = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const saveLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(marks)); return true; } catch { return false; } };
const today = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
async function push(id) {
  try { const d = cloud.doc(id); await (marks[id] ? d.set({on: marks[id]}) : d.delete()); $("msg").textContent = ""; }
  catch { $("msg").textContent = "기록을 저장하지 못했어요. 잠시 후 다시 눌러 주세요."; }
}
function toggle(id) {
  if (marks[id]) delete marks[id]; else marks[id] = today();
  const ok = saveLocal();
  if (cloud) push(id); else { pending.push(id); if (!ok && !window.claude) $("msg").textContent = "이 브라우저에서는 기록이 저장되지 않아요."; }
  render(true);
}
async function connect() {
  if (!window.claude?.use) return;
  try {
    const [db, user] = await Promise.all([claude.use("db"), claude.use("user")]);
    const me = db && user && await user.id();
    if (!me) return;
    const base = "data/users/" + me;
    db.collection(base).onSnapshot(snap => {
      if (snap.metadata?.fromCache) return;
      const next = {};
      snap.docs.forEach(d => { if (byId[d.id]) next[d.id] = String(d.data().on || ""); });
      const early = pending; pending = [];
      early.forEach(id => { if (marks[id]) next[id] = marks[id]; else delete next[id]; });
      marks = next; saveLocal();
      cloud = {doc: id => db.doc(base + "/" + id)};
      new Set(early).forEach(push);
      render(true);
    }, () => { $("msg").textContent = "저장된 기록을 불러오지 못했어요."; });
  } catch {}
}

/* ---------- 지도 ---------- */
const map = $("map");
map.innerHTML = Object.entries(LAND).map(([r, d]) => `<path class="reg" data-r="${r}" d="${d}"/>`).join("")
  + `<path class="towns" d="${TOWNS}"/><path class="border" d="${BORDER}"/>
  <rect class="inset" x="398" y="96" width="56" height="62" rx="4"/><g id="over"></g>`;
const over = $("over");
const scale = () => { const b = map.getBoundingClientRect(); return Math.max(view[2] / (b.width || 1), view[3] / (b.height || 1)); };
let raf = 0;
function setView(v) {
  const w = Math.min(Math.max(v[2], 6), FULL[2] * 1.3), h = v[3] * w / v[2];
  view = [Math.min(Math.max(v[0], -w / 2), 470 - w / 2), Math.min(Math.max(v[1], -h / 2), 575 - h / 2), w, h];
  map.setAttribute("viewBox", view.join(" "));
  cancelAnimationFrame(raf); raf = requestAnimationFrame(drawOver);
}
const zoomBy = (f, cx = view[0] + view[2] / 2, cy = view[1] + view[3] / 2) =>
  setView([cx - (cx - view[0]) * f, cy - (cy - view[1]) * f, view[2] * f, view[3] * f]);
function fit(b, pad) { setView([b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2]); }
function fitSites(list) {
  const xs = list.map(s => s.x), ys = list.map(s => s.y), x = Math.min(...xs), y = Math.min(...ys);
  const w = Math.max(Math.max(...xs) - x, 3), h = Math.max(Math.max(...ys) - y, 3);
  fit({x, y, width: w, height: h}, Math.max(w, h) * .35);
}
const zoomed = () => !!st.region;
const mapSites = () => SITES.filter(s => inSeason(s, st.season) && (!st.route || s.routes.includes(st.route)) && (!st.todo || !marks[s.id]));

function drawOver() {
  const k = scale(), pool = mapSites();
  map.classList.toggle("in", zoomed());
  map.querySelectorAll(".reg").forEach(p => {
    p.classList.toggle("sel", p.dataset.r === st.region);
    p.classList.toggle("none", !pool.some(s => s.region === p.dataset.r));
  });
  let h = `<text x="426" y="${96 - 5 * k}" font-size="${12 * k}" fill="#fff">울릉도·독도</text>`;
  if (!zoomed()) {
    h += pool.map(s => `<circle class="dot" cx="${s.x}" cy="${s.y}" r="${3.2 * k}" fill="${marks[s.id] ? color(s) : "var(--pin)"}" stroke="${color(s)}" stroke-width="${1.6 * k}"/>`).join("");
    h += Object.entries(LABEL).map(([r, [x, y, sea]]) => {
      const a = pool.filter(s => s.region === r), n = a.filter(s => marks[s.id]).length;
      return `<g class="lab${sea ? " sea" : ""}" data-r="${r}"${a.length ? ` role="button" tabindex="0" aria-label="${r} ${a.length}곳 중 ${n}곳 찍음"` : ""}>`
        + `<rect x="${x - 26 * k}" y="${y - 17 * k}" width="${52 * k}" height="${(a.length ? 38 : 22) * k}" fill="transparent"/>`
        + (sea ? "" : `<rect x="${x - (r.length * 7 + 5) * k}" y="${y - 13 * k}" width="${(r.length * 14 + 10) * k}" height="${(a.length ? 32 : 18) * k}" rx="${5 * k}" fill="var(${a.length ? "--land" : "--land0"})" opacity=".86"/>`)
        + `<text x="${x}" y="${y}" font-size="${(a.length ? 14 : 12) * k}">${r}</text>`
        + (a.length ? `<text class="n" x="${x}" y="${y + 15 * k}" font-size="${13 * k}">${n}/${a.length}</text>` : "") + `</g>`;
    }).join("");
  } else {
    const groups = [], used = [];
    pool.forEach(s => {
      const g = groups.find(g => Math.hypot(g.x - s.x, g.y - s.y) < 30 * k);
      if (g) { g.list.push(s); g.x = g.list.reduce((a, b) => a + b.x, 0) / g.list.length; g.y = g.list.reduce((a, b) => a + b.y, 0) / g.list.length; }
      else groups.push({x: s.x, y: s.y, list: [s]});
    });
    h += groups.map(g => {
      const s = g.list[0], many = g.list.length > 1, done = g.list.every(s => marks[s.id]), c = color(s), r = (many ? 16 : 12) * k;
      const name = s.name.split(" ").slice(1).join(" ") || s.name, short = name.length > 11 ? name.slice(0, 10) + "…" : name;
      const half = short.length * 6.5 * k, free = !many && !used.some(u => Math.abs(u.x - g.x) < u.half + half && Math.abs(u.y - g.y) < 16 * k)
        && !groups.some(o => o !== g && Math.abs(o.x - g.x) < half + 14 * k && Math.abs(o.y - g.y - 22 * k) < 18 * k);
      if (free) used.push({x: g.x, y: g.y, half});
      return `<g class="pin" role="button" tabindex="0" data-ids="${g.list.map(s => s.id).join()}" aria-label="${esc(many ? g.list.length + "곳 모여 있음" : s.name + (done ? ", 찍음" : ""))}">`
        + `<circle class="hit" cx="${g.x}" cy="${g.y}" r="${22 * k}"/><circle cx="${g.x}" cy="${g.y}" r="${r}" fill="${done ? c : "var(--pin)"}" stroke="${c}" style="stroke-width:${3 * k}"/>`
        + (many ? `<text x="${g.x}" y="${g.y + 5 * k}" font-size="${14 * k}" fill="${done ? "var(--on)" : c}">${g.list.length}</text>`
          : (done ? `<path d="M${g.x - 5 * k},${g.y}l${4 * k},${4 * k}l${6 * k},${-8 * k}" fill="none" stroke="var(--on)" stroke-width="${2.4 * k}"/>` : "")
          + (!free ? "" : `<text class="nm" style="stroke-width:${3 * k}px" x="${g.x}" y="${g.y + 27 * k}" font-size="${13 * k}">${esc(short)}</text>`)) + `</g>`;
    }).join("");
  }
  if (st.here) h += `<circle class="dot" cx="${st.here.x}" cy="${st.here.y}" r="${7 * k}" fill="#2f7bff" stroke="#fff" stroke-width="${3 * k}"/>`;
  over.innerHTML = h;
}
function goRegion(r) {
  st.region = r; st.group = null; st.all = false;
  if (r) fitSites(SITES.filter(s => s.region === r)); else setView([...FULL]);
  render();
}
function pickPin(ids) {
  const list = ids.split(",").map(i => byId[i]);
  const spread = Math.max(...list.map(a => Math.hypot(a.x - list[0].x, a.y - list[0].y)));
  if (list.length > 1 && spread > .15 && view[2] > 7) return fitSites(list);
  st.group = ids.split(","); st.open = list.length === 1 ? ids : null;
  render();
  $("count").scrollIntoView({block: "start", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"});
}
function hit(el) {
  const pin = el.closest(".pin"), reg = el.closest("[data-r]");
  if (pin) pickPin(pin.dataset.ids);
  else if (reg && reg.dataset.r !== st.region) goRegion(reg.dataset.r);
}
const toMap = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(map.getScreenCTM().inverse()); return [p.x, p.y]; };
const ptr = new Map(); let moved = 0, target = null, gap = 0;
map.addEventListener("pointerdown", e => { if (!ptr.size) { moved = 0; target = e.target; } ptr.set(e.pointerId, e); gap = 0; });
addEventListener("pointermove", e => {
  const old = ptr.get(e.pointerId); if (!old) return;
  moved += Math.hypot(e.clientX - old.clientX, e.clientY - old.clientY); ptr.set(e.pointerId, e);
  if (!zoomed() || moved < 6) return;
  if (ptr.size === 1) { const k = scale(); setView([view[0] - (e.clientX - old.clientX) * k, view[1] - (e.clientY - old.clientY) * k, view[2], view[3]]); }
  else {
    const [a, b] = [...ptr.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (gap && d) zoomBy(gap / d, ...toMap({clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2}));
    gap = d;
  }
});
const up = e => { if (!ptr.delete(e.pointerId)) return; gap = 0; if (e.type === "pointerup" && !ptr.size && moved < 8 && target) hit(target); };
addEventListener("pointerup", up); addEventListener("pointercancel", up);
map.addEventListener("wheel", e => { if (zoomed()) { e.preventDefault(); zoomBy(e.deltaY > 0 ? 1.15 : .87, ...toMap(e)); } }, {passive: false});
map.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hit(e.target); } });
$("zin").onclick = () => zoomBy(.6);
$("zout").onclick = () => zoomBy(1.6);
$("back").onclick = () => goRegion("");

/* ---------- 목록 ---------- */
const km = s => Math.hypot(s.x - st.here.x, s.y - st.here.y) * 1.11;
function card(s) {
  const plus = r => s.plus.includes(r), only = s.plus.length === s.routes.length, on = marks[s.id], place = encodeURIComponent(s.find || s.addr);
  const row = (t, d) => d ? `<dt>${t}</dt><dd>${d}</dd>` : "";
  const num = (s.tel.match(/\d{2,4}-\d{3,4}(-\d{4})?/) || [])[0];
  return `<li data-id="${s.id}" style="--c:${color(s)}"><div><h3>${esc(s.name)}</h3>
    <p class="box">${only ? "도장 없이 인정 (플러스 거점)" : esc(s.box)}</p>
    <p class="rt">${s.routes.map(r => ROUTES[r - 1] + (plus(r) && !only ? " (플러스)" : "")).join(", ")}${st.here ? `, 직선 ${km(s).toFixed(km(s) < 10 ? 1 : 0)}km` : ""}</p></div>
    <button type="button" class="mark" id="m${s.id}" aria-pressed="${!!on}" aria-label="${esc(s.name)} ${on ? "찍음, 누르면 취소" : "찍은 것으로 기록"}">${on ? "찍음" + (on.length === 10 ? `<br>${+on.slice(5, 7)}.${+on.slice(8)}` : "") : only ? "방문<br>표시" : "도장<br>기록"}</button>
    <details${st.open === s.id ? " open" : ""}><summary id="d${s.id}">이용 시간과 가는 길</summary>
      ${s.tip ? `<p class="tip">${esc(s.tip)}</p>` : ""}
      <dl>${row("스탬프함", esc(s.box))}${row("도장 시간", esc(s.time))}${row(s.time ? "관람 시간" : "운영 시간", esc(s.hours))}${row("요금", esc(s.fee))}
      ${row("전화", num ? esc(s.tel).replace(num, `<a href="tel:${num}">${num}</a>`) : esc(s.tel))}${row("주소", esc(s.addr))}</dl>
      <div class="go"><a href="https://map.kakao.com/?q=${place}" target="_blank" rel="noopener">카카오맵</a><a href="https://map.naver.com/p/search/${place}" target="_blank" rel="noopener">네이버 지도</a></div>
    </details></li>`;
}
function render(keep) {
  const focus = keep && document.activeElement?.id;
  if (keep) st.open = $("list").querySelector("details[open]")?.closest("li").dataset.id || null;
  const opened = keep ? [...$("list").querySelectorAll("details[open]")].map(d => d.closest("li").dataset.id) : [];
  const cnt = n => { const a = SITES.filter(s => inSeason(s, n)); return `${a.filter(s => marks[s.id]).length}/${a.length}곳`; };
  $("progress").textContent = `시즌1 ${cnt(1)}, 시즌2 ${cnt(2)} 찍었어요`;
  $("seasons").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.s === st.season));
  $("back").hidden = !zoomed();
  $("zoom").hidden = !zoomed();
  const pool = mapSites(), names = [...new Set(Object.keys(LABEL))].filter(r => SITES.some(s => s.region === r));
  $("regions").innerHTML = ["", ...names].map(r => `<button type="button" id="r-${r}" data-r="${r}" aria-pressed="${st.region === r}">${r || "전국"} ${pool.filter(s => !r || s.region === r).length}</button>`).join("");
  $("route").innerHTML = `<option value="0">모든 길</option>` + ROUTES.map((n, i) => st.season && (i >= 10) !== (st.season === 2) ? "" : `<option value="${i + 1}">${n}</option>`).join("");
  $("route").value = st.route;
  let list = pool;
  if (st.group) list = list.filter(s => st.group.includes(s.id));
  else if (st.region) list = list.filter(s => s.region === st.region);
  const q = st.q.trim().toLowerCase();
  if (q) list = SITES.filter(s => inSeason(s, st.season) && q.split(/\s+/).every(w => (s.name + s.addr + s.box + s.region + s.routes.map(r => ROUTES[r - 1])).toLowerCase().includes(w)));
  if (st.here) list = [...list].sort((a, b) => km(a) - km(b));
  $("count").textContent = `${q ? "검색 결과" : st.group ? "고른 거점" : st.region || "전국"} ${list.length}곳`;
  const cut = !st.all && !q && list.length > 20;
  $("list").innerHTML = (cut ? list.slice(0, 12) : list).map(card).join("") + (cut ? `<button type="button" id="more">${list.length - 12}곳 더 보기</button>` : "")
    + (st.group && !q ? `<button type="button" id="more" data-clear="1">${esc(st.region || "전국")} 전체 보기</button>` : "")
    + (!list.length ? `<p>조건에 맞는 거점이 없어요. 검색어나 필터를 바꿔 보세요.</p>` : "");
  opened.forEach(id => $("list").querySelector(`[data-id="${id}"] details`)?.setAttribute("open", ""));
  $("routes").innerHTML = ROUTES.map((n, i) => {
    const a = SITES.filter(s => s.routes.includes(i + 1)), d = a.filter(s => marks[s.id]).length;
    if (st.season && (i >= 10) !== (st.season === 2)) return "";
    return `<li><button type="button" data-route="${i + 1}" id="w${i}" style="--c:var(${i >= 10 ? "--s2" : "--s1"})"><span>${n}</span><span>${d}/${a.length}</span><i><b style="width:${d / a.length * 100}%"></b></i></button></li>`;
  }).join("");
  if (focus) $(focus)?.focus({preventScroll: true});
  drawOver();
}
$("seasons").onclick = e => { const b = e.target.closest("button"); if (b) { st.season = +b.dataset.s; st.route = 0; st.group = null; render(); } };
$("regions").onclick = e => { const b = e.target.closest("button"); if (b) { $("q").value = st.q = ""; const x = $("regions").scrollLeft; goRegion(b.dataset.r); $("regions").scrollLeft = x; } };
$("route").onchange = e => { st.route = +e.target.value; st.group = null; if (st.route) goRegion(""); else render(); };
$("todo").onchange = e => { st.todo = e.target.checked; render(); };
$("q").oninput = e => { st.q = e.target.value; render(); };
$("list").onclick = e => {
  const m = e.target.closest(".mark"), more = e.target.closest("#more");
  if (m) toggle(m.closest("li").dataset.id);
  if (more) { if (more.dataset.clear) st.group = null; else st.all = true; render(); }
};
$("routes").onclick = e => { const b = e.target.closest("button"); if (b) { st.route = +b.dataset.route; $("q").value = st.q = ""; st.group = null; goRegion(""); $("count").scrollIntoView(); } };
$("near").hidden = !!window.claude || !navigator.geolocation;   // claude.ai 안에서는 위치를 쓸 수 없다
$("near").onclick = () => {
  $("msg").textContent = "위치를 확인하고 있어요.";
  navigator.geolocation.getCurrentPosition(p => {
    const [x, y] = project({lat: p.coords.latitude, lng: p.coords.longitude});
    st.here = {x, y}; st.group = null; $("msg").textContent = ""; goRegion("");
  }, () => { $("msg").textContent = "위치를 가져오지 못했어요. 브라우저의 위치 권한을 확인해 주세요."; }, {timeout: 10000});
};
$("date").textContent = DATA_DATE;
const sizeWatch = new ResizeObserver(() => drawOver()); sizeWatch.observe(map);
setView([...FULL]); render(); connect();
}
