#!/usr/bin/env python3
"""국가유산 방문캠페인 공식 누리집의 거점 데이터를 받아 data.js를 만든다.

  python3 stamp/tools/build_data.py            # 새로 받아서 생성
  python3 stamp/tools/build_data.py --cache DIR  # 받아 둔 road1.json~road13.json 사용

공식 자료보다 새롭거나 정확한 공지가 있는 항목은 아래 FIX에서 덮어쓴다.
"""
import html, json, pathlib, re, sys, time, urllib.request
from datetime import date

URL = "https://www.kh.or.kr/visit/kor/road/position/%d/list.do"
OUT = pathlib.Path(__file__).resolve().parent.parent / "data.js"
ROUTES = ["가야 문명의 길", "관동 풍류의 길", "백제 고도의 길", "산사의 길", "서원의 길",
          "선사 지질의 길", "설화와 자연의 길", "소릿길", "왕가의 길", "천년 정신의 길",
          "근대유산의 길", "천연동굴의 길", "한반도 공룡의 길"]
REGIONS = [("서울", "서울"), ("인천", "인천"), ("경기", "경기"), ("강원", "강원"), ("충북", "충북"),
           ("충남", "충남"), ("전북", "전북"), ("전남", "전남광주"), ("광주", "전남광주"),
           ("대구", "대구"), ("경상북", "경북"), ("경북", "경북"), ("경상남", "경남"),
           ("경남", "경남"), ("제주", "제주")]
RENAME = {"삼척 환선굴 ": "삼척 환선굴", "한국의집": "서울 한국의집",
          "수중유산박물관 (구. 국립해양유산연구소 목포해양유물전시관)": "목포 수중유산박물관"}

# 공지로 확인한 정정 사항. box=스탬프함 위치, find=지도 앱에서 찾을 이름, time=스탬프함 이용 시간, tip=주의할 점
FIX = {
    "종묘": {"tip": "시간제 관람일에는 16:00 해설 입장객까지(국문 해설은 15:20 입장객까지) 찍을 수 있어요. 자유 관람일에는 관람 시간 내내 가능해요. 왕가의 길 1·2코스에 모두 들어 있어요."},
    "수원 화성": {"find": "수원화성박물관"},
    "남원 유곡리와 두락리 고분군": {"addr": "전북 남원시 인월면 가야로 90"},
    "제주 서귀포 쇠소깍": {"addr": "제주특별자치도 서귀포시 쇠소깍로 142"},
    "제주 서귀포 산방산": {"addr": "제주특별자치도 서귀포시 안덕면 사계리 3693", "box": "산방굴사 매표소"},
    "국립김해박물관": {"hours": "", "tip": "공식 페이지에 2026년 4월 휴관 안내만 남아 있어 운영시간을 확인하지 못했어요. 방문 전에 전화로 확인하세요."},
    "경주 계림": {"addr": "경북 경주시 교촌안길 27-20", "tip": "2025년 9월부터 첨성대가 아니라 경주교촌마을에서 찍어요."},
    "경주 월성": {"tip": "월성에는 안내소가 없어서 도장은 첨성대 앞에 있어요."},
    "안동 병산서원": {"tip": "서원의 길에서는 도장을 찍고, 천년 정신의 길에서는 도장 없이 인정되는 플러스 거점이에요."},
    "제주 만장굴": {"tip": "시즌1(설화와 자연의 길)에서는 도장을 찍고, 시즌2(천연동굴의 길)에서는 도장 없이 인정되는 플러스 거점이에요."},
    "삼척 대금굴": {"box": "대이리동굴지대 매표소 (환선굴 매표소 앞)", "time": "상시 이용 가능 (옥외 스탬프)", "tip": "대금굴과 환선굴 도장이 한곳에 있고 모양은 서로 달라요. 동굴 관람 시간은 따로 확인하세요."},
    "삼척 환선굴": {"box": "대이리동굴지대 매표소 (환선굴 매표소 앞)", "time": "상시 이용 가능 (옥외 스탬프)", "tip": "대금굴과 환선굴 도장이 한곳에 있고 모양은 서로 달라요. 동굴 관람 시간은 따로 확인하세요."},
    "영월 고씨굴": {"tip": "도장을 찍으려면 먼저 입장권을 사야 해요."},
    "정선 화암동굴": {"time": "09:00~16:00", "tip": "수요일에 쉬지만, 날짜 끝자리가 2나 7인 수요일은 문을 열어요."},
    "평창 백룡동굴": {"time": "09:00~15:00 (매주 월요일 휴무)"},
    "여수 낭도리 공룡발자국 화석산지": {"tip": "섬(사도)에 있어요. 출발 전에 배편 시간을 꼭 확인하세요."},
    "제주 마라도 천연보호구역": {"tip": "배를 타야 하는 섬이에요. 날씨에 따라 운항이 바뀌어요."},
    "목포자연사박물관": {"box": "목포자연사박물관 1층 공룡알둥지화석관 입구"},
    "고성 덕명리 공룡발자국과 새발자국 화석산지": {"time": "상시 이용 가능 (옥외 스탬프)"},
    "화순 서유리 공룡발자국 화석산지": {"hours": "3월~10월 09:00~18:00 / 11월~2월 10:00~17:00 / 휴무: 매주 월요일, 공휴일"},
}
# 공식 좌표가 스탬프함 위치와 다른 곳 (OpenStreetMap에서 확인)
COORD = {
    "경주 대릉원 일원": (35.83859, 129.21050),   # 천마총. 공식 좌표는 약 3km 남쪽
    "경주 계림": (35.82965, 129.21492),          # 경주교촌마을
    "제주 서귀포 산방산": (33.23792, 126.31306),  # 산방굴사
    "수원 화성": (37.28272, 127.01890),          # 수원화성박물관
}


def load(road, cache):
    if cache:
        return json.loads((pathlib.Path(cache) / f"road{road}.json").read_text("utf-8"))
    req = urllib.request.Request(URL % road, headers={"User-Agent": "Mozilla/5.0"})
    time.sleep(0.5)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def clean(s):
    s = html.unescape(html.unescape(re.sub(r"<[^>]+>", "", s or "")))
    return re.sub(r"\s+", " ", s).replace("휴뮤", "휴무").strip()


def main():
    cache = sys.argv[sys.argv.index("--cache") + 1] if "--cache" in sys.argv else None
    sites = {}
    for road in range(1, 14):
        for p in load(road, cache)["item"]["list"]:
            name = clean(p["bbscttSj"])
            name = RENAME.get(name, name)
            f = {i["bbscttFieldSn"]: clean(i["bbscttAditIemCn"]) for i in p["iemList"]}
            a = p["addrList"][0]
            addr = clean(a["bbscttAddr"])
            region = next((r for k, r in REGIONS if addr.startswith(k)), None)
            if not region:
                sys.exit(f"지역을 알 수 없는 주소: {name} / {addr}")
            s = sites.setdefault(name, {
                "id": p["bbscttSn"], "name": name, "region": region, "addr": addr,
                "lat": round(float(a["bbscttLat"]), 5), "lng": round(float(a["bbscttLng"]), 5),
                "box": f.get("0017", ""), "time": "", "hours": f.get("0014", ""),
                "tel": f.get("0015", ""), "fee": f.get("0021", ""), "tip": "", "routes": [], "plus": []})
            if road not in s["routes"]:
                s["routes"].append(road)
            if f.get("0012") == "Y" and road not in s["plus"]:
                s["plus"].append(road)
    # 여권 투어 소개 페이지에만 적혀 있는 플러스 거점
    byeongsan = sites["안동 병산서원"]
    if 10 not in byeongsan["routes"]:
        byeongsan["routes"].append(10)
        byeongsan["plus"].append(10)
    for name, fix in FIX.items():
        sites[name].update(fix)
    for name, (lat, lng) in COORD.items():
        sites[name].update(lat=lat, lng=lng)
    rows = ",\n".join(json.dumps(s, ensure_ascii=False) for s in sites.values())
    OUT.write_text(
        "// tools/build_data.py가 만든 파일입니다. 직접 고치지 말고 스크립트를 고치세요.\n"
        "// 출처: 국가유산 방문 캠페인 공식 누리집 (www.kh.or.kr/visit)\n"
        f"const DATA_DATE = \"{date.today()}\";\n"
        f"const ROUTES = {json.dumps(ROUTES, ensure_ascii=False)};\n"
        f"const SITES = [\n{rows}\n];\n", "utf-8")
    s1 = [s for s in sites.values() if any(r <= 10 for r in s["routes"])]
    s2 = [s for s in sites.values() if any(r > 10 for r in s["routes"])]
    print(f"거점 {len(sites)}곳 (시즌1 {len(s1)}, 시즌2 {len(s2)})")


if __name__ == "__main__":
    main()
