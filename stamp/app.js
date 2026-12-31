{
const $ = id => document.getElementById(id), KEY = "heritage-stamps-v1";
let lang = /^ko/.test(navigator.language) ? "ko" : "en";
const store = {get: k => { try { return localStorage.getItem(k); } catch {} }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }};
// 지도마다 거점 자료, 길(또는 권역) 이름, 문양 번호
const BOOKS = {
  heritage: {sites: SITES, routes: ROUTES, routesEn: ROUTES_EN, motif: r => r},
  tour100: {sites: TOUR100.sites, routes: TOUR100.routes, routesEn: TOUR100.routesEn, motif: r => [9, 2, 3, 4, 10, 7][r - 1]}
};
let mapId = BOOKS[store.get("heritage-map")] ? store.get("heritage-map") : "heritage";
let book = BOOKS[mapId], sites = book.sites, T;
if (TEXT[store.get("heritage-lang")]) lang = store.get("heritage-lang");
const useText = () => { T = {...TEXT[lang], ...TEXT[lang].books[mapId]}; };
useText();
const info = s => s[lang] || s, routeName = r => (lang === "en" ? book.routesEn : book.routes)[r - 1];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const FULL = [2, -8, 464, 582];   // 전국 보기 [x, y, 너비, 높이]
// 지역 이름표 자리 [x, y], 바다 위면 sea
const LABEL = {서울: [194, 98], 인천: [128, 128, 1], 경기: [250, 147], 강원: [305, 92], 충북: [276, 201], 충남: [172, 222],
  세종: [222, 203], 대전: [232, 235], 전북: [212, 300], 전남광주: [192, 382], 대구: [326, 283], 경북: [345, 226], 경남: [300, 346],
  부산: [394, 368, 1], 울산: [406, 312, 1], 제주: [165, 533]};
const LABEL_EN = {충북: [292, 188], 충남: [146, 240], 세종: [212, 206], 대전: [230, 237]};   // 영어 이름은 길어서 자리를 벌린다
const project = s => { const x = (s.lng - PROJ.lon0) * PROJ.kx; return [s.lng > 130.7 ? x - 107 : x, (PROJ.lat0 - s.lat) * 100]; };   // 울릉도는 작은 상자로 옮긴다
const byId = {};
Object.values(BOOKS).forEach(b => b.sites.forEach(s => { [s.x, s.y] = project(s); byId[s.id] = s; }));
const inSeason = (s, n) => !n || mapId !== "heritage" || s.routes.some(r => (r > 10) === (n === 2));
const color = s => mapId === "tour100" ? (s.spots.length ? "var(--s3)" : "var(--sub)") : st.season === 2 || !inSeason(s, 1) ? "var(--s2)" : "var(--s1)";
const st = {season: 0, view: "map", sheet: "", region: "", route: 0, q: "", todo: false, group: null, open: null, here: null, all: false};
let marks = {}, view = [...FULL], cloud = null, pending = [];

// 옆 메뉴에서 고르는 지도. 자료가 준비되면 ready를 켠다
const MAPS = [
  {id: "heritage", ready: true, icon: "M3 9l9-5 9 5M5 9v9M10 9v9M14 9v9M19 9v9M3 20h18"},
  {id: "tour100", ready: true, icon: "M3 19l6-10 4 6 2-3 6 7zM17 7h.01"},
  {id: "light", icon: "M9 21l1.5-12h3L15 21zM9.5 9h5V6l-2.5-2-2.5 2zM4 6l3 1M20 6l-3 1M7 21h10"}
];
// 길마다 다른 문양 (고분, 해와 파도, 석탑, 산사, 책, 주먹도끼, 한라산, 장구, 궁궐, 첨성대, 근대건물, 동굴, 공룡 발자국)
const MOTIF = ["M2 19h20M3 19a6 7 0 0 1 12 0M12.5 14a5 5 0 0 1 8.5 5", "M3 20q3-3 6 0t6 0t6 0M3 16q3-3 6 0t6 0t6 0M12 4a4 4 0 1 0 .01 0",
  "M6 21h12M8 21v-4h8v4M5 17h14M9 17v-3h6v3M6.5 14h11M10 14v-3h4v3M8 11h8M12 11V5M11 7h2", "M3 11q5-1 9-5q4 4 9 5zM6 11v8M18 11v8M10 19v-5h4v5M3 19h18",
  "M12 6v13M12 6q-4-3-9-1v13q5-2 9 1q4-3 9-1V5q-5-2-9 1", "M12 3q7 8 5 14q-5 5-10 0q-2-6 5-14zM12 3v8l-4 6M12 11l4 6", "M2 19q6-3 8-10h4q2 7 8 10zM10 9q2 2 4 0M6 5h.01M18 6h.01",
  "M4 5v14M20 5v14M4 5q8 9 16 0M4 19q8-9 16 0", "M4 9q5-1 8-5q3 4 8 5zM6 9v3M18 9v3M2 14q3 0 4-2h12q1 2 4 2zM5 14v6M19 14v6M10 20v-4h4v4M3 20h18", "M9 4h6M9 4q0 9-3 15h12q-3-6-3-15M5 21h14M10.5 10h3v3h-3z",
  "M4 20V10l8-6 8 6v10zM9 20v-6h6v6M8 11h.01M12 9h.01M16 11h.01", "M3 20v-9a9 8 0 0 1 18 0v9M8 5v5M12 3v8M16 5v4M9 20v-4M14 20v-5", "M12 21q-5-2-4-7L4 7l5 4 3-8 3 8 5-4-4 7q1 5-4 7z"];
const motif = r => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${MOTIF[book.motif(r) - 1]}"/></svg>`;
const placeKo = s => s.seal ? s.name.replace(/\(.*\)/, "") : s.name.split(" ").slice(1).join(" ") || s.name;
const place = s => lang === "ko" ? placeKo(s) : s.seal ? s.en.name.replace(/ \(.*\)/, "") : s.en.name.replace(/(, | in )[A-Z][\w-]*(, Jeju)?$/, "").replace(/^(Andong|Gyeongju|Nonsan|Dalseong|Yeongju|Jangseong|Jeongeup|Hamyang|Hapcheon) /, "");
const cutName = (s, n) => { const p = place(s), m = lang === "ko" ? n : n * 1.8 | 0; return p.length > m ? p.slice(0, m - 1).trim() + "…" : p; };
// 전각 도장: 거점 이름 앞 네 글자를 두 줄로 새긴다
const seal = s => {
  const t = s.seal || placeKo(s).replace(/[^가-힣]/g, "").replace(/^서귀포(?=.)/, "").slice(0, 4);
  return `<span class="seal${t.length < 3 ? " s" : ""}" style="--r:${s.id.slice(-3) % 13 - 6}deg">${t.length < 3 ? t : t.slice(0, 2) + "\n" + t.slice(2)}</span>`;
};
let pressed = "";

/* ---------- 기록 저장: 기본은 이 브라우저, claude.ai에서 열면 계정별 저장소 ---------- */
try { marks = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const saveLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(marks)); return true; } catch { return false; } };
const today = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
async function push(id) {
  try { const d = cloud.doc(id); await (marks[id] ? d.set({on: marks[id]}) : d.delete()); $("msg").textContent = ""; }
  catch { $("msg").textContent = T.saveFail; }
}
function toggle(id) {
  if (marks[id]) delete marks[id]; else { marks[id] = today(); pressed = id; }
  const ok = saveLocal();
  if (cloud) push(id); else { pending.push(id); if (!ok && !window.claude) $("msg").textContent = T.noSave; }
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
    }, () => { $("msg").textContent = T.loadFail; });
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
const zoomed = () => !!st.region || view[2] < 330;
const mapSites = () => sites.filter(s => inSeason(s, st.season) && (!st.route || s.routes.includes(st.route)) && (!st.todo || !marks[s.id]));

function drawOver() {
  const k = scale(), pool = mapSites();
  map.classList.toggle("in", zoomed()); map.classList.toggle("has", !!st.region);
  $("back").hidden = !zoomed(); $("zoom").hidden = !zoomed(); $("hint").hidden = zoomed() || !!st.sheet;
  map.querySelectorAll(".reg").forEach(p => {
    p.classList.toggle("sel", p.dataset.r === st.region);
    p.classList.toggle("none", !pool.some(s => s.region === p.dataset.r));
  });
  map.querySelectorAll(".reg").forEach(p => {   // 찍을수록 지역 색이 진해진다
    const a = pool.filter(s => s.region === p.dataset.r), t = a.length ? a.filter(s => marks[s.id]).length / a.length : 0;
    p.style.fill = `color-mix(in srgb, var(--deep) ${Math.round(t * 100)}%, var(--land))`;
  });
  let h = `<text class="ut" x="426" y="${96 - 5 * k}" font-size="${(lang === "ko" ? 12 : 10) * k * Math.min(1, $("stage").clientWidth / 390)}">${T.ulleung}</text>`;
  if (!zoomed()) {
    const u = k * Math.min(1, $("stage").clientWidth / 390, $("stage").clientHeight / 470);   // 작은 화면에서는 이름도 조금 작게
    h += Object.entries(lang === "en" ? {...LABEL, ...LABEL_EN} : LABEL).map(([r, [x, y, sea]]) => {
      const a = pool.filter(s => s.region === r), n = a.filter(s => marks[s.id]).length, t = n ? `${n}/${a.length}` : String(a.length), w = (t.length * 8 + 14) * u;
      if (!a.length && (r === "세종" || r === "대전")) return "";   // 좁은 곳에 겹쳐 보여 거점이 없으면 이름을 뺀다
      if (!a.length) return `<g class="lab none"><text x="${x}" y="${y}" font-size="${12 * u}">${T.region(r)}</text></g>`;
      if (r === "세종" || r === "대전") {   // 좁은 지역은 이름과 숫자를 한 칸에 적는다
        const text = `${T.region(r)} ${t}`, wide = (T.region(r).length * (lang === "ko" ? 12 : 5.4) + t.length * 7 + 14) * u;
        return `<g class="lab" data-r="${r}" role="button" tabindex="0" aria-label="${T.regLabel(T.region(r), a.length, n)}"><rect x="${x - wide / 2}" y="${y - 14 * u}" width="${wide}" height="${28 * u}" fill="transparent"/>`
          + `<rect class="pill" x="${x - wide / 2}" y="${y - 10 * u}" width="${wide}" height="${20 * u}" rx="${10 * u}"/><text class="n" x="${x}" y="${y + 4.5 * u}" font-size="${(lang === "ko" ? 12 : 11) * u}">${text}</text></g>`;
      }
      return `<g class="lab${!sea && n / a.length > .5 ? " dark" : ""}" data-r="${r}" role="button" tabindex="0" aria-label="${T.regLabel(T.region(r), a.length, n)}">`
        + `<rect x="${x - 24 * u}" y="${y - 17 * u}" width="${48 * u}" height="${44 * u}" fill="transparent"/>`
        + `<text x="${x}" y="${y}" font-size="${(lang === "ko" ? 14 : 12.5) * u}">${T.region(r)}</text><rect class="pill" x="${x - w / 2}" y="${y + 5 * u}" width="${w}" height="${19 * u}" rx="${9.5 * u}"/>`
        + `<text class="n" x="${x}" y="${y + 19 * u}" font-size="${13 * u}">${t}</text></g>`;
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
      const short = cutName(s, 11);
      const half = short.length * (lang === "ko" ? 6.5 : 3.8) * k, free = !many && !used.some(u => Math.abs(u.x - g.x) < u.half + half && Math.abs(u.y - g.y) < 16 * k)
        && !groups.some(o => o !== g && Math.abs(o.x - g.x) < half + 14 * k && Math.abs(o.y - g.y - 22 * k) < 18 * k);
      if (free) used.push({x: g.x, y: g.y, half});
      return `<g class="pin" role="button" tabindex="0" data-ids="${g.list.map(s => s.id).join()}" aria-label="${esc(many ? T.cluster(g.list.length) : info(s).name + (done ? T.isDone : ""))}">`
        + `<circle class="hit" cx="${g.x}" cy="${g.y}" r="${22 * k}"/><circle cx="${g.x}" cy="${g.y}" r="${r}" fill="${done ? "var(--ink)" : c}" stroke="var(--bg)" stroke-width="${2.5 * k}"/>`
        + (many ? `<text x="${g.x}" y="${g.y + 5 * k}" font-size="${14 * k}" fill="var(--bg)">${g.list.length}</text>`
          : (done ? `<path d="M${g.x - 5 * k},${g.y}l${4 * k},${4 * k}l${6 * k},${-8 * k}" fill="none" stroke="var(--bg)" stroke-width="${2.4 * k}"/>` : `<circle cx="${g.x}" cy="${g.y}" r="${3.5 * k}" fill="var(--bg)"/>`)
          + (!free ? "" : `<text class="nm" style="stroke-width:${3 * k}px" x="${g.x}" y="${g.y + 27 * k}" font-size="${13 * k}">${esc(short)}</text>`)) + `</g>`;
    }).join("");
  }
  if (st.here) h += `<circle class="dot" cx="${st.here.x}" cy="${st.here.y}" r="${7 * k}" fill="#2f7bff" stroke="#fff" stroke-width="${3 * k}"/>`;
  over.innerHTML = h;
}
function goRegion(r) {
  st.region = r; st.group = null; st.all = false; st.sheet = r ? "half" : "";
  if (r) fitSites(sites.filter(s => s.region === r)); else setView([...FULL]);
  render();
}
function pickPin(ids) {
  const list = ids.split(",").map(i => byId[i]);
  const spread = Math.max(...list.map(a => Math.hypot(a.x - list[0].x, a.y - list[0].y)));
  if (list.length > 1 && spread > .15 && view[2] > 7) return fitSites(list);
  st.group = ids.split(","); st.open = list.length === 1 ? ids : null; st.sheet = "half";
  render(); $("sheetlist").scrollTop = 0;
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
  if (moved < 6 || (ptr.size === 1 && !zoomed())) return;
  if (ptr.size === 1) { const k = scale(); setView([view[0] - (e.clientX - old.clientX) * k, view[1] - (e.clientY - old.clientY) * k, view[2], view[3]]); }
  else {
    const [a, b] = [...ptr.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (gap && d) zoomBy(gap / d, ...toMap({clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2}));
    gap = d;
  }
});
const up = e => { if (!ptr.delete(e.pointerId)) return; gap = 0; if (e.type === "pointerup" && !ptr.size && moved < 8 && target) hit(target); };
addEventListener("pointerup", up); addEventListener("pointercancel", up);
map.addEventListener("wheel", e => { e.preventDefault(); zoomBy(e.deltaY > 0 ? 1.15 : .87, ...toMap(e)); }, {passive: false});
map.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hit(e.target); } });
$("zin").onclick = () => zoomBy(.6);
$("zout").onclick = () => zoomBy(1.6);
$("back").onclick = () => goRegion("");

/* ---------- 목록 ---------- */
const km = s => Math.hypot(s.x - st.here.x, s.y - st.here.y) * 1.11;
const phone = (tel, keep) => { const num = (tel.match(/\d{3,4}-\d{4}$|\d{2,4}-\d{3,4}(-\d{4})?/) || [])[0], a = num && `<a href="tel:${num}">${num}</a>`; return num ? keep ? esc(tel).replace(num, a) : a : ""; };
const links = q => `<div class="go"><a href="https://map.kakao.com/?q=${encodeURIComponent(q)}" target="_blank" rel="noopener">${T.kakao}</a><a href="https://map.naver.com/p/search/${encodeURIComponent(q)}" target="_blank" rel="noopener">${T.naver}</a></div>`;
function card(s) {
  const v = info(s), plus = r => s.plus.includes(r), only = s.plus.length === s.routes.length, on = marks[s.id];
  const row = (t, d) => d ? `<dt>${t}</dt><dd>${d}</dd>` : "";
  const more = s.spots
    ? s.spots.map(p => `<dl>${row(T.box, `<b>${esc(info(p).box || p.box)}</b>`)}${row(T.hours, esc(info(p).hours || p.hours))}${row(T.tel, phone(p.tel, lang === "ko"))}${row(T.addr, `<span lang="ko">${esc(p.addr)}</span>`)}</dl>${links(p.addr)}`).join("")
      || links(s.name.split(" & ")[0])
    : `<dl>${row(T.box, esc(v.box))}${row(T.time, esc(v.time))}${row(v.time ? T.visitHours : T.hours, esc(v.hours))}${row(T.fee, esc(v.fee))}
      ${row(T.tel, phone(s.tel, lang === "ko"))}${row(T.addr, `<span lang="ko">${esc(s.addr)}</span>`)}</dl>${links(s.find || s.addr)}`;
  const box = s.spots ? s.spots.length ? (info(s.spots[0]).box || s.spots[0].box) + (s.spots.length > 1 ? T.others(s.spots.length - 1) : "") : "" : v.box;
  return `<li data-id="${s.id}" style="--c:${color(s)}"><div><h3>${esc(v.name)}</h3>
    <p class="box">${only ? T.plusOnly : esc(box)}</p>
    <p class="rt">${s.routes.map(r => routeName(r) + (plus(r) && !only ? T.plus : "")).join(", ")}${st.here ? T.km(km(s).toFixed(km(s) < 10 ? 1 : 0)) : ""}</p></div>
    <button type="button" class="mark${pressed === s.id ? " new" : ""}" id="m${s.id}" aria-pressed="${!!on}" aria-label="${esc(on ? T.markOn(v.name) : T.markOff(v.name))}">${on ? seal(s) + (on.length === 10 ? T.date(+on.slice(5, 7), +on.slice(8)) : T.done) : only ? T.visit : T.stamp}</button>
    <details${st.open === s.id ? " open" : ""}><summary id="d${s.id}">${T.detail}</summary>
      ${v.tip ? `<p class="tip">${esc(v.tip)}</p>` : ""}
      ${more}
    </details></li>`;
}
const line = r => { const a = sites.filter(s => s.routes.includes(r)); return [a.filter(s => marks[s.id]).length, a.length]; };
const VIEWS = {map: ["v-map", "sheetlist"], list: ["v-list", "list"], mine: ["v-mine", "routes"]};
function fill(ul, list, extra, keep) {
  const opened = keep ? [...ul.querySelectorAll("details[open]")].map(d => d.closest("li").dataset.id) : [];
  ul.innerHTML = list.map(card).join("") + extra;
  opened.forEach(id => ul.querySelector(`[data-id="${id}"] details`)?.setAttribute("open", ""));
}
function render(keep) {
  const focus = keep && document.activeElement?.id;
  if (keep) st.open = null;
  for (const [v, [box, ul]] of Object.entries(VIEWS)) {   // 보이는 화면만 그린다
    $(box).hidden = v !== st.view;
    if (v !== st.view) $(ul).innerHTML = "";
  }
  document.querySelectorAll("nav button").forEach(b => b.dataset.v === st.view ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  $("seasons").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.s === st.season));
  const pool = mapSites(), names = Object.keys(LABEL).filter(r => sites.some(s => s.region === r));
  const inRegion = r => pool.filter(s => !r || s.region === r);
  if (st.view === "map") {
    const n = pool.filter(s => marks[s.id]).length;
    $("hint").innerHTML = T.hint(pool.length, n);
    const picked = st.route ? routeName(st.route) : st.todo ? T.todo : "";
    $("clear").hidden = !picked; $("clear").textContent = T.clear(picked);
    const sheet = $("sheet"), list = st.group ? pool.filter(s => st.group.includes(s.id)) : inRegion(st.region);
    sheet.hidden = !st.sheet; sheet.classList.toggle("full", st.sheet === "full");
    $("grab").setAttribute("aria-label", st.sheet === "full" ? T.small : T.big);
    $("sheettitle").textContent = T.places(st.group ? T.picked : T.region(st.region), list.length);
    if (st.sheet) fill($("sheetlist"), list, st.group && st.region ? `<button type="button" class="more" data-clear="1">${T.allOf(T.region(st.region))}</button>` : list.length ? "" : `<p>${T.none}</p>`, keep);
    drawOver();
  }
  if (st.view === "list") {
    $("region").innerHTML = ["", ...names].map(r => `<option value="${r}">${r ? T.region(r) : T.anyRegion}</option>`).join(""); $("region").value = st.region;
    $("route").innerHTML = `<option value="0">${T.anyRoute}</option>` + book.routes.map((n, i) => mapId === "heritage" && st.season && (i >= 10) !== (st.season === 2) ? "" : `<option value="${i + 1}">${routeName(i + 1)}</option>`).join(""); $("route").value = st.route;
    $("todo").checked = st.todo;
    const q = st.q.trim().toLowerCase();
    let list = inRegion(st.region);
    if (q) list = sites.filter(s => inSeason(s, st.season) && q.split(/\s+/).every(w => (s.name + (s.addr || "") + (s.box || "") + s.region + T.region(s.region) + s.en.name + (s.en.box || "") + JSON.stringify(s.spots || "") + s.routes.map(r => book.routes[r - 1] + book.routesEn[r - 1])).toLowerCase().includes(w)));
    if (st.here) list = [...list].sort((a, b) => km(a) - km(b));
    const cut = !st.all && !q && list.length > 24;
    $("count").textContent = T.places(q ? T.results : st.region ? T.region(st.region) : T.nation, list.length);
    fill($("list"), cut ? list.slice(0, 15) : list, cut ? `<button type="button" class="more">${T.more(list.length - 15)}</button>` : list.length ? "" : `<p>${T.none}</p>`, keep);
  }
  if (st.view === "mine") {
    const groups = mapId === "heritage" ? [1, 2].map(n => [T["s" + n], sites.filter(s => inSeason(s, n))]) : [[T.stamped, sites.filter(s => !s.plus.length)], [T.visited, sites]];
    $("total").innerHTML = groups.map(([name, a]) => `<p>${name}<strong>${a.filter(s => marks[s.id]).length}</strong><span>${T.of(a.length)}</span></p>`).join("");
    $("routes").innerHTML = book.routes.map((n, i) => {
      if (mapId === "heritage" && st.season && (i >= 10) !== (st.season === 2)) return "";
      const [d, a] = line(i + 1);
      return `<li style="--c:var(${mapId === "tour100" ? "--s3" : i >= 10 ? "--s2" : "--s1"})"><button type="button" class="page" data-route="${i + 1}" id="w${i}" aria-label="${T.page(routeName(i + 1), a, d)}">${motif(i + 1)}<b>${routeName(i + 1)}</b><span>${d}/${a}</span></button><div class="slots">`
        + sites.filter(s => s.routes.includes(i + 1)).map(s => `<button type="button" class="slot" data-slot="${s.id}"${marks[s.id] ? " data-on" : ""} aria-label="${esc(info(s).name)}${marks[s.id] ? T.isDone : ""}">${marks[s.id] ? seal(s) : `<i>${motif(i + 1)}</i>`}${esc(cutName(s, lang === "ko" ? 12 : 17))}</button>`).join("") + `</div></li>`;
    }).join("");
  }
  pressed = "";
  if (focus) $(focus)?.focus({preventScroll: true});
}
const show = v => { st.view = v; st.open = null; render(); };
document.querySelector("nav").onclick = e => { const b = e.target.closest("button"); if (b) show(b.dataset.v); };
$("seasons").onclick = e => { const b = e.target.closest("button"); if (b) { st.season = +b.dataset.s; st.route = 0; st.group = null; if (!st.region) st.sheet = ""; render(); } };
$("clear").onclick = () => { st.route = 0; st.todo = false; render(); };
$("region").onchange = e => { st.all = false; const r = e.target.value; goRegion(r); };
$("route").onchange = e => { st.route = +e.target.value; st.group = null; render(); };
$("todo").onchange = e => { st.todo = e.target.checked; render(); };
$("q").oninput = e => { st.q = e.target.value; render(); };
document.querySelector("main").addEventListener("click", e => {
  const m = e.target.closest(".mark"), more = e.target.closest(".more");
  if (m) toggle(m.closest("li").dataset.id);
  if (more) { if (more.dataset.clear) st.group = null; else st.all = true; render(); }
});
$("routes").onclick = e => { const b = e.target.closest("button"); if (!b) return;
  st.view = "map";
  if (b.dataset.route) { st.route = +b.dataset.route; return goRegion(""); }
  const s = byId[b.dataset.slot]; st.route = 0; st.todo = false; $("v-map").hidden = false; goRegion(s.region); pickPin(s.id);
};

/* ---------- 아래 목록 끌기: 위로 크게, 아래로 닫기 ---------- */
const sheet = $("sheet"), grip = $("grip");
const closeSheet = () => { st.sheet = ""; st.group = null; render(); };
let from = null;
grip.addEventListener("pointerdown", e => { if (e.target.id === "close") return; from = {y: e.clientY, h: sheet.offsetHeight, d: 0}; grip.setPointerCapture(e.pointerId); });
grip.addEventListener("pointermove", e => {
  if (!from) return;
  from.d = from.y - e.clientY; sheet.classList.add("drag"); sheet.style.height = Math.max(60, from.h + from.d) + "px";
});
const drop = e => {
  if (!from) return;
  const d = from.d; from = null; sheet.classList.remove("drag"); sheet.style.height = "";
  if (e.type === "pointercancel") return;
  if (Math.abs(d) < 8) st.sheet = st.sheet === "full" ? "half" : "full";
  else if (d > 40) st.sheet = "full";
  else if (d < -40) { if (st.sheet === "full" && d > -300) st.sheet = "half"; else return closeSheet(); }
  render(true);
};
grip.addEventListener("pointerup", drop); grip.addEventListener("pointercancel", drop);
$("grab").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); st.sheet = st.sheet === "full" ? "half" : "full"; render(true); } });
$("close").onclick = closeSheet;

/* ---------- 옆 메뉴: 지도 고르기 ---------- */
const menu = open => {
  $("drawer").classList.toggle("open", open); $("drawer").inert = !open; $("scrim").hidden = !open;
  $("menu").setAttribute("aria-expanded", open);
  if (open) $("maps").querySelector("button").focus({preventScroll: true}); else $("menu").focus({preventScroll: true});
};
function drawMaps() {
  $("maps").innerHTML = MAPS.map(m => `<li><button type="button" id="map-${m.id}" data-m="${m.id}" aria-pressed="${m.id === mapId}" ${m.ready ? "" : " disabled"}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${m.icon}"/></svg><span><b>${T.maps[m.id][0]}</b><small>${T.maps[m.id][1](BOOKS[m.id]?.sites.length)}</small></span><em>${m.id === mapId ? T.viewing : m.ready ? "" : T.soon}</em></button></li>`).join("");
}
$("menu").onclick = () => menu(true);
$("scrim").onclick = () => menu(false);
$("maps").onclick = e => { const b = e.target.closest("button"); if (b && !b.disabled) { setMap(b.dataset.m); menu(false); } };
addEventListener("keydown", e => { if (e.key === "Escape" && !$("scrim").hidden) menu(false); });
function setMap(id) {
  mapId = id; book = BOOKS[id]; sites = book.sites; store.set("heritage-map", id);
  Object.assign(st, {season: 0, view: "map", route: 0, q: "", todo: false, all: false}); $("q").value = "";
  setLang(lang); goRegion("");
}
/* ---------- 언어 ---------- */
function setLang(l) {
  lang = l; useText(); $("seasons").hidden = mapId !== "heritage"; document.documentElement.lang = l;
  document.querySelectorAll("[data-t]").forEach(e => { e.innerHTML = T[e.dataset.t]; });
  $("title").textContent = T.title; $("lang").textContent = T.other; $("lang").lang = l === "ko" ? "en" : "ko";
  $("q").placeholder = T.search;
  Object.entries({q: "search", map: "mapLabel", menu: "menu", zin: "zin", zout: "zout", region: "pickRegion", route: "pickRoute"}).forEach(([id, k]) => $(id).setAttribute("aria-label", T[k]));
  drawMaps();
}
$("lang").onclick = () => { setLang(lang === "ko" ? "en" : "ko"); store.set("heritage-lang", lang); render(true); };
setLang(lang);
$("roundel").innerHTML = `<linearGradient id="pearl" gradientUnits="userSpaceOnUse" x1="-50" y1="-50" x2="50" y2="50"><stop stop-color="#8fe3d6"/><stop offset=".3" stop-color="#d9c2f0"/><stop offset=".55" stop-color="#f7dcd0"/><stop offset=".8" stop-color="#8fc7f2"/><stop offset="1" stop-color="#c9f0c4"/></linearGradient><circle r="48"/><circle r="44"/><circle r="9"/><circle r="4"/>` + [...Array(8)].map((_, i) => `<path transform="rotate(${i * 45})" d="M0-12C-13-22-9-36 0-41C9-36 13-22 0-12zM0-18v-12"/>`).join("");   // 연꽃무늬 수막새

$("near").hidden = !!window.claude || !navigator.geolocation;   // claude.ai 안에서는 위치를 쓸 수 없다
$("near").onclick = () => {
  $("msg").textContent = T.locating;
  navigator.geolocation.getCurrentPosition(p => {
    const [x, y] = project({lat: p.coords.latitude, lng: p.coords.longitude});
    st.here = {x, y}; $("msg").textContent = ""; render();
  }, () => { $("msg").textContent = T.noLoc; }, {timeout: 10000});
};
const sizeWatch = new ResizeObserver(() => drawOver()); sizeWatch.observe(map);
setView([...FULL]); render(); connect();
}
