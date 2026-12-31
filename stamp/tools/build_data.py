#!/usr/bin/env python3
"""국가유산 방문캠페인 공식 누리집의 거점 데이터를 받아 data.js를 만든다.

  python3 stamp/tools/build_data.py            # 새로 받아서 생성
  python3 stamp/tools/build_data.py --cache DIR  # 받아 둔 road1.json~road13.json 사용

영문: 거점 이름은 공식 영문 누리집을 쓰고, 스탬프함 위치·시간·주의할 점은 tools/en.tsv의 번역을 쓴다
(공식 외국어 페이지에는 옛 스탬프 위치가 남아 있다). 한국어 자료가 바뀌면 번역을 다시 보라고 알려 준다.

공식 자료보다 새롭거나 정확한 공지가 있는 항목은 아래 FIX에서 덮어쓴다.
"""
import hashlib, html, json, pathlib, re, sys, time, urllib.request
from datetime import date

URL = "https://www.kh.or.kr/visit/%s/road/position/%d/list.do"
TOOLS = pathlib.Path(__file__).resolve().parent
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


ROUTES_EN = ["Gaya Culture Route", "Gwandong Pungryu Era Route", "Baekje Antiquity Route",
             "Korean Temple Monasteries (Sansa) Route", "Korean Confucian Academy Route", "Prehistoric Landscape Route",
             "Mythic Landscape Route", "Folk Music Route", "Royalty Route", "Golden Era Route",
             "Modern Heritage Route", "Natural Cave Route", "Korean Peninsula Dinosaur Route"]
# 시즌2는 국문과 영문 글 번호가 규칙적이지 않아 따로 잇는다 (국문 끝 6자리: 영문 끝 6자리)
EN_ID = {"100003": "070018", "070013": "070015", "070009": "070010", "100005": "070020", "100002": "070017",
         "100004": "070019", "070010": "070012", "070011": "070013", "070012": "070014", "110012": "070035",
         "110016": "070036", "100020": "070030", "100021": "070031", "100022": "070032", "110017": "070037",
         "110011": "070034", "100023": "070033", "100019": "070029", "100009": "070023", "100008": "070021",
         "100017": "070026", "100018": "070028", "100013": "070025", "100010": "070024"}
FEE = [("성인", "Adults"), ("어른", "Adults"), ("대인", "Adults"), ("청소년", "teens"), ("중고생", "teens"), ("초등학생", "elementary students"), ("유치원생", "preschoolers"),
       ("어린이", "children"), ("소인", "children"), ("군인", "soldiers"), ("군경", "soldiers and police"), ("무료", "Free"), ("경로", "seniors")]


def fee_en(name, fee):
    """요금은 규칙으로 옮기고, 규칙으로 안 되는 것만 따로 적는다."""
    special = {
        "고령 지산동 고분군": "2,000 KRW", "부여나성": "Free / Royal Tombs: Adults 1,000, teens 600, children 400 KRW",
        "제주 서귀포 산방산": "Free / Sanbanggulsa: Adults 1,000, teens, soldiers and children 500 KRW",
        "제주 서귀포 쇠소깍": "Free / Raft ride (teu): Adults 8,000, children 5,000 KRW",
        "제주 선흘리 거문오름": "Adults 2,000, teens and soldiers 1,000, children 1,000 KRW",
        "필봉농악전수관": "Free / Nongak drumming class: students 9,000, adults 10,000 KRW",
        "남한산성": "Palace: Adults 2,000, teens 1,000 KRW", "수원 화성": "Free / Museum: Adults 2,000, teens and soldiers 1,000 KRW, children free",
        "창덕궁": "Adults 3,000 KRW (free if you wear hanbok)", "경복궁": "Adults 3,000 KRW (free if you wear hanbok)",
        "강화 고인돌 유적": "Free / Museum: Adults 3,000, children, teens and soldiers 2,000 KRW",
        "경주 석굴암": "Free", "포천 한탄강세계지질공원센터": "Adults 5,000, teens and children 4,000 KRW",
        "안동 도산서원": "Adults 2,000, children, teens and uniformed personnel 1,000 KRW",
        "군산 역사문화공간": "Adults 2,000 KRW, combined museum ticket 3,000 KRW",
        "목포 근대역사문화공간": "Adults 2,000, teens and soldiers 1,000, elementary students 500 KRW, younger children free",
        "인천 개항누리길": "Adults 500, teens, soldiers and police 300 KRW, children free",
        "단양 고수동굴": "Paid entry, see the website", "해남 우항리 공룡·익룡·새발자국 화석산지": "Paid entry, varies by age, see the website",
        "단양 온달동굴": "Combined ticket: Adults 5,000, teens and soldiers 3,500, children 2,500, seniors 1,500 KRW",
        "삼척 대금굴": "About 12,000 KRW (includes Hwanseongul, see the website)",
        "삼척 환선굴": "Adults 4,500, teens 3,000, children and soldiers 2,000 KRW, free for people with disabilities",
        "정선 화암동굴": "Adults 7,000, teens and soldiers 5,500, children 4,000 KRW, free for ages 65 and over",
        "평창 백룡동굴": "Paid entry, varies by tour and age, shown when you book",
        "목포자연사박물관": "Adults 3,000, teens and soldiers 2,000, elementary students 1,000, preschoolers 500 KRW",
        "여수 낭도리 공룡발자국 화석산지": "Free (ferry fare not included)",
        "진주 충무공동 익룡·새·공룡발자국 화석산지": "Adults 2,000, teens and soldiers 1,000, children 500 KRW, free for seniors and infants"}
    if name in special:
        return special[name]
    for k, e in FEE:
        fee = fee.replace(k, e)
    fee = re.sub(r"(?<=[a-z])(?=\d)", " ", fee.replace("원", " KRW").replace("·", ", "))
    return re.sub(r"\s*,\s*(?=[a-zA-Z])", ", ", fee).replace(" / ", ", ")


def load(road, cache, lang="kor"):
    if cache:
        return json.loads((pathlib.Path(cache) / (f"road{road}.json" if lang == "kor" else f"r_{lang}_{road}.json")).read_text("utf-8"))
    req = urllib.request.Request(URL % (lang, road), headers={"User-Agent": "Mozilla/5.0"})
    time.sleep(0.5)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def clean(s):
    s = html.unescape(html.unescape(re.sub(r"<[^>]+>", "", s or "")))
    return re.sub(r"\s+", " ", s).replace("휴뮤", "휴무").strip()


def add_english(sites, cache):
    names = {p["bbscttSn"][-6:]: clean(p["bbscttSj"]).replace(" ,", ",")
             for road in range(1, 14) for p in load(road, cache, "en")["item"]["list"]}
    rows = {}
    for row in (TOOLS / "en.tsv").read_text("utf-8").splitlines():
        cols = (row.split("\t") + [""] * 5)[:5]
        rows[cols[0]] = cols[1:]
    stamp_file = TOOLS / "en_source.json"   # 번역할 때의 한국어 원문 지문
    old = json.loads(stamp_file.read_text("utf-8")) if stamp_file.exists() else {}
    now = {}
    for name, s in sites.items():
        now[name] = hashlib.md5("|".join([s["box"], s["time"], s["hours"], s["fee"], s["tip"]]).encode()).hexdigest()[:8]
        if name not in rows:
            sys.exit(f"영문 번역이 없는 거점: {name} (tools/en.tsv에 추가하세요)")
        if name in old and old[name] != now[name]:
            print(f"한국어 자료가 바뀜, 영문 확인 필요: {name}")
        box, hours, tip, when = rows[name]
        s["en"] = {"name": names[EN_ID.get(s["id"][-6:], s["id"][-6:])], "box": box, "time": when, "hours": hours,
                   "fee": fee_en(name, s["fee"]), "tip": tip}
        if name == "목포 수중유산박물관":
            s["en"]["name"] = "National Maritime Museum, Mokpo"
        left = re.findall("[가-힣]+", json.dumps(s["en"], ensure_ascii=False))
        if left:
            print("영문에 남은 한글:", name, left)
    if "--accept" in sys.argv or not old:
        stamp_file.write_text(json.dumps(now, ensure_ascii=False, indent=0), "utf-8")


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
                "tel": f.get("0015", ""), "fee": f.get("0021", ""), "tip": "", "routes": [], "plus": [], "_d": p.get("updtDe") or ""})
            if (p.get("updtDe") or "") > s["_d"]:   # 두 길에 있는 거점은 더 최근에 고친 시간을 쓴다
                s["hours"] = f.get("0014") or s["hours"]
                s["_d"] = p["updtDe"]
            if road not in s["routes"]:
                s["routes"].append(road)
            if f.get("0012") == "Y" and road not in s["plus"]:
                s["plus"].append(road)
    # 여권 투어 소개 페이지에만 적혀 있는 플러스 거점
    byeongsan = sites["안동 병산서원"]
    if 10 not in byeongsan["routes"]:
        byeongsan["routes"].append(10)
        byeongsan["plus"].append(10)
    for s in sites.values():
        del s["_d"]
    for name, fix in FIX.items():
        sites[name].update(fix)
    for name, (lat, lng) in COORD.items():
        sites[name].update(lat=lat, lng=lng)
    add_english(sites, cache)
    rows = ",\n".join(json.dumps(s, ensure_ascii=False) for s in sites.values())
    OUT.write_text(
        "// tools/build_data.py가 만든 파일입니다. 직접 고치지 말고 스크립트를 고치세요.\n"
        "// 출처: 국가유산 방문 캠페인 공식 누리집 (www.kh.or.kr/visit)\n"
        f"const DATA_DATE = \"{date.today()}\";\n"
        f"const ROUTES = {json.dumps(ROUTES, ensure_ascii=False)};\n"
        f"const ROUTES_EN = {json.dumps(ROUTES_EN)};\n"
        f"const SITES = [\n{rows}\n];\n", "utf-8")
    s1 = [s for s in sites.values() if any(r <= 10 for r in s["routes"])]
    s2 = [s for s in sites.values() if any(r > 10 for r in s["routes"])]
    print(f"거점 {len(sites)}곳 (시즌1 {len(s1)}, 시즌2 {len(s2)})")


if __name__ == "__main__":
    main()
