#!/usr/bin/env python3
"""통계청 행정경계(TopoJSON)를 단순화해 map.js(SVG 경로)를 만든다.

  git clone --depth 1 https://github.com/southkorea/southkorea-maps
  python3 stamp/tools/build_map.py southkorea-maps/kostat/2018/json/skorea-municipalities-2018-topo-simple.json
"""
import json, math, pathlib, sys

OUT = pathlib.Path(__file__).resolve().parent.parent / "map.js"
CODE = {"11": "서울", "21": "부산", "22": "대구", "23": "인천", "24": "전남광주", "25": "대전", "26": "울산",
        "29": "세종", "31": "경기", "32": "강원", "33": "충북", "34": "충남", "35": "전북", "36": "전남광주",
        "37": "경북", "38": "경남", "39": "제주"}
# app.js의 project()와 같은 식: 1도(위도) = 100
KX, LON0, LAT0 = 80.6, 124.5, 38.7
TOL, MIN_AREA = 0.2, 0.08


def simplify(p, tol):
    if len(p) < 3:
        return p
    keep, stack = {0, len(p) - 1}, [(0, len(p) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = p[a], p[b]
        dx, dy = x2 - x1, y2 - y1
        L = math.hypot(dx, dy)
        best, idx = tol, None
        for i in range(a + 1, b):
            x, y = p[i]
            d = abs(dy * (x - x1) - dx * (y - y1)) / L if L else math.hypot(x - x1, y - y1)
            if d > best:
                best, idx = d, i
        if idx:
            keep.add(idx)
            stack += [(a, idx), (idx, b)]
    return [p[i] for i in sorted(keep)]


def path(p, close=False):
    return "M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in p) + ("Z" if close else "")


topo = json.load(open(sys.argv[1]))
(sx, sy), (tx, ty) = topo["transform"]["scale"], topo["transform"]["translate"]
arcs = []
for a in topo["arcs"]:
    x = y = 0
    pts = []
    for d in a:
        x, y = x + d[0], y + d[1]
        pts.append(((x * sx + tx - LON0) * KX, (LAT0 - y * sy - ty) * 100))
    arcs.append(simplify(pts, TOL))

fills, users = {}, {}
for g in next(iter(topo["objects"].values()))["geometries"]:
    region, town = CODE[g["properties"]["code"][:2]], g["properties"]["code"]
    if g["properties"]["name"] == "군위군":  # 2023년 7월 대구로 편입 (원본은 2018년 경계)
        region = "대구"
    for poly in (g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]):
        out = ""
        for n, ring in enumerate(poly):
            pts = []
            for i in ring:
                seg = arcs[i] if i >= 0 else arcs[~i][::-1]
                pts += seg[1:] if pts else seg
            if g["properties"]["name"] == "울릉군":  # 동해 쪽 작은 상자(app.js의 inset)로 옮겨 그린다
                pts = [(x - (155 if x > 560 else 107), y) for x, y in pts]
            area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))) / 2
            # 아주 작은 섬은 생략하되 울릉군(독도 포함)은 남긴다
            if n == 0 and area < MIN_AREA and g["properties"]["name"] != "울릉군":
                break
            if len(pts) < 4:
                x, y = pts[0]
                pts = [(x - .5, y), (x, y - .5), (x + .5, y), (x, y + .5)]
            out += path(pts, True)
            for i in ring:
                users.setdefault(i if i >= 0 else ~i, []).append((region, town))
        fills[region] = fills.get(region, "") + out

border = "".join(path(arcs[i]) for i, u in users.items() if len({r for r, _ in u}) > 1)
inner = "".join(path(arcs[i]) for i, u in users.items() if len({t for _, t in u}) > 1 and len({r for r, _ in u}) == 1)
OUT.write_text(
    "// tools/build_map.py가 만든 파일입니다.\n"
    "// 경계 출처: 통계청 통계지리정보서비스(SGIS), 2018, 공공누리 제1유형. southkorea/southkorea-maps 경유.\n"
    f"const PROJ = {{kx: {KX}, lon0: {LON0}, lat0: {LAT0}}};\n"
    f"const LAND = {json.dumps(fills, ensure_ascii=False)};\n"
    f"const BORDER = {json.dumps(border)};\nconst TOWNS = {json.dumps(inner)};\n", "utf-8")
print(OUT.stat().st_size // 1024, "KB", {k: len(v) for k, v in fills.items()})
