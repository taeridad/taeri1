#!/usr/bin/env python3
"""한국관광 100선(2025~2026) 자료를 만든다: tour100.js

  python3 tools/build_tour100.py [--page 저장한_공식_안내.html]

도장 비치 장소, 주소, 전화, 운영시간: 대한민국 구석구석의 공식 스탬프투어 안내.
tools/tour100.tsv: 번호, 도장 글자, 위치 검색어, 영문 이름(공식 영문 안내), 알아둘 점(한국어, 영어),
  도장 안내가 없는 곳은 이름, 지역, 권역까지. 90~100번은 문체부 발표 명단에는 있고 스탬프투어 안내에는 없는 곳이다.
tools/tour100_en.tsv: 도장 위치 영어 번역. tools/tour100_geo.json: 핀 좌표(OpenStreetMap에서 찾고 확인한 값).
"""
import json, pathlib, re, sys, urllib.request

TOOLS = pathlib.Path(__file__).resolve().parent
URL = "https://korean.visitkorea.or.kr/detail/rem_detail.do?cotid=76481bc3-2186-471d-a644-2966c2b20f05"
DATE = "2026-12-31"
ZONES = ["수도권", "강원권", "충청권", "전라권", "경상권", "제주권"]
ZONES_EN = ["Seoul Area", "Gangwon", "Chungcheong", "Jeolla", "Gyeongsang", "Jeju"]
R = r"(?:서울|인천|경기|강원|충남|충북|대전|세종|전남|전북|광주|경남|경북|부산|대구|울산광역시|울산|제주|청송군)"

HOURS = [  # 위에서부터 차례로 바꾼다
    (r"매일 운영 - 하절기\(3월~10월\) 09~18시\(입장마감 17:30\) - 동절기\(11월~2월\) 09~17시\(입장마감 16:30\)",
     "Mar–Oct 09:00–18:00 (last entry 17:30), Nov–Feb 09:00–17:00 (last entry 16:30)"),
    (r"(\S+) \(12:00~13:00제외\)", r"\1 (closed 12:00–13:00)"),
    (r"\(명절휴무\)", "(closed on major holidays)"),
    (r"\(근로자의 날, 추석, 설 전일 및 당일 휴무\)", "(closed May 1, and on Seollal and Chuseok and the day before each)"),
    (r"평일 10:00~22:00 / 주말·공휴일 10:00~22:00", "10:00–22:00 daily"),
    (r"화~일 10:00~18:00 \(매주 월요일 및 설, 추석 당일 휴관\)", "Tue–Sun 10:00–18:00 (closed Mondays, Seollal and Chuseok)"),
    (r"수~월 09:00~18:00 \* 매주 화요일.*", "Wed–Mon 09:00–18:00 (closed Tuesdays and Jan 1)"),
    (r"하절기 (\S+) / 동절기 (\S+) \(매월 세 번째 화요일 휴무\)", r"Summer \1, winter \2 (closed the third Tuesday of each month)"),
    (r"동절기 (\S+) / 하절기 (\S+)", r"Winter \1, summer \2"),
    (r"\(매주 월요일, 명절 당일 휴무\)", "(closed Mondays and major holidays)"),
    (r"\(명절 당일 휴무\)", "(closed on major holidays)"),
    (r"화~토 (\S+) \(매주 일~월요일, 공휴일 휴무\)", r"Tue–Sat \1 (closed Sundays, Mondays and public holidays)"),
    (r"\(설, 추석 당일 및 앞뒤 하루 총3일휴무\)", "(closed for 3 days around Seollal and Chuseok)"),
    (r"평일 (\S+) / 주말 및 공휴일 (\S+)", r"Weekdays \1, weekends and holidays \2"),
    (r"평일 (\S+) / 주말 (\S+)", r"Weekdays \1, weekends \2"),
    (r"\(매주 월요일 휴무\) \* 월요일이 공휴일인 경우.*", "(closed Mondays, or the next working day if Monday is a holiday)"),
    (r"\(1월1일 및 근로자의 날, 설∙추석 당일 휴무\)", "(closed Jan 1, May 1, Seollal and Chuseok)"),
    (r"\(매주 화요일 휴무, 1월1일 및 설∙추석 당일 휴무\)", "(closed Tuesdays, Jan 1, Seollal and Chuseok)"),
    (r"\(연중무휴/ 1월1일 및 설∙추석 당일 휴무\)|\(1월1일(?: 및|,) 설∙추석 당일 휴무\)", "(closed Jan 1, Seollal and Chuseok)"),
    (r"\(연중무휴\) / 점심시간 12:00~13:00 \*.*", "(open all year, closed 12:00–13:00; may close when no guide is on duty)"),
    (r"\(연중무휴\) \* 해설사.*", "(open all year; may close when no guide is on duty)"),
    (r"3월~10월 (\S+) / 11월~2월 (\S+) \(월요일 휴관 / 공휴일인 경우 정상 운영\)", r"Mar–Oct \1, Nov–Feb \2 (closed Mondays, except holidays)"),
    (r"매월 첫째주 월요일 휴무$", "Closed the first Monday of each month"),
    (r"^매주 월요일 휴무 \(공휴일과 겹칠 경우 정상 개관\)", "Closed Mondays, except holidays"),
    (r"\(7월 1,2주 수요일 휴무\)", "(closed Wednesdays in the first two weeks of July)"),
    (r"화~목,일 (\S+)/ 금~토 (\S+) \(월 정기휴무\)", r"Tue–Thu and Sun \1, Fri–Sat \2 (closed Mondays)"),
    (r"5월~10월 (\S+) / 입장 마감시간 15:00 .*", r"May–Oct \1 (last entry 15:00), Nov–Mar 1 09:00–17:00 (last entry 14:00). Closed Mondays and Tuesdays"),
    (r"1월~2월 (\S+) / 7월 ~8월 (\S+) / 그 외 (\S+)", r"Jan–Feb \1, Jul–Aug \2, other months \3"),
    (r" / 매표마감 : 16:30, 탑승마감: 17:00 \(월요일 휴무\)", " (tickets until 16:30, last ride 17:00). Closed Mondays"),
    (r"\(매주 월요일 휴무\) \* 7/14~8/17 휴무없음", "(closed Mondays, except Jul 14–Aug 17)"),
    (r"일~목 (\S+) / 금~토,공휴일 (\S+)", r"Sun–Thu \1, Fri–Sat and holidays \2"),
    (r"매일 (\S+)", r"\1 daily"),
    (r"\(근로자의 날 및 명절 연휴 휴무\)", "(closed May 1 and over major holidays)"),
    (r"화~일 10:00~18:00 \(월요일 및 신정 휴관\).*", "Tue–Sun 10:00–18:00, Wed and Sat until 20:00 (closed Jan 1 and Mondays, or the next working day if Monday is a holiday)"),
    (r"\(설∙추석 당일 및 그 다음날 휴무\)", "(closed on Seollal and Chuseok and the day after)"),
    (r" / 입장 마감시간 17:00 \(매주 월요일 및 1월1일 휴관\).*", " (last entry 17:00). Closed Jan 1 and Mondays, or the next day if Monday is a holiday"),
    (r"월~목 09:30~18:00 / 매표.*", "Mon–Thu 09:30–18:00, Fri 09:30–20:00, Sat 09:00–20:00, Sun 09:00–18:00 (tickets until 1 hour before closing). Longer hours Jul 21–Aug 17"),
    (r"\(입장마감시간 17:00 / 연중무휴\)", "(last entry 17:00, open all year)"),
    (r"24시간 운영", "Open 24 hours"),
    (r"4월~10월 평일 (\S+) / 휴일,공휴일 (\S+) 11월~3월 평일 (\S+) / 휴일,공휴일 (\S+) .*",
     r"Apr–Oct \1, weekends and holidays \2. Nov–Mar \3, weekends and holidays \4. Closed the first Monday of each month and in bad weather"),
    (r"\(매월 첫째주 월요일 휴무\).*", "(closed the first Monday of each month, or the next working day if it is a holiday)"),
    (r"오전 7시 30분 - 오후 6시 30분", "07:30–18:30"),
    (r"(\d+)월~(\d+)월 ", lambda m: f"{MON[int(m[1])]}–{MON[int(m[2])]} "),
    (r"화~일 ", "Tue–Sun "), (r"\((?:매주 )?월요일 휴[무관]\)", "(closed Mondays)"), (r"\(매주 수요일 휴무\)", "(closed Wednesdays)"),
    (r"\(설∙추석 당일 휴무\)", "(closed on Seollal and Chuseok)"), (r" ?\*점심시간 (\S+)", r". Closed \1 for lunch"),
    (r"\(연중무휴\)", "(open all year)"), (r"^연중무휴$", "Open all year"), (r" 연중무휴", " (open all year)"),
    (r" / ", ", "), (r"(\d) ?[~∼-] ?(\d\d:)", r"\1–\2"),
]
MON = "x Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def hours_en(t):
    for a, b in HOURS:
        t = re.sub(a, b, t)
    if re.search("[가-힣]", t):
        sys.exit("영어로 옮기지 못한 운영시간: " + t)
    return t


def official():
    """공식 안내 페이지의 areaData: 권역별 관광지와 도장 비치 장소"""
    if "--page" in sys.argv:
        html = pathlib.Path(sys.argv[sys.argv.index("--page") + 1]).read_text("utf-8")
    else:
        html = urllib.request.urlopen(urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read().decode()
    t = re.sub(r"\s+", " ", html)
    t = t[t.index("const areaData"):]
    t = re.sub(r"img_code: \[.*?\], ", "", t[:t.index("};")])
    out, zone = [], None
    for m in re.finditer(r"(수도권|충청권|강원권|전라권|경상권|제주권): \[|\{id: \d+, area_name: \[(.*?)\], area_info1: \[(.*?)\], area_info2: \[(.*?)\]\}", t):
        if m[1]:
            zone = m[1]
            continue
        region, name = re.search(r"\[(..)\] ?(.*)$", m[2]).groups()
        spots = []
        for s in re.split(r" , (?=\S)", m[4].strip()):
            head, tel, hours = re.match(r"(.*?)(?: 문의처 : (.*?))? 운영시간 : (.*)$", s.strip(" ,")).groups()
            h = re.match(rf"(.+?) ({R} .*)$", head)
            addr = re.sub(r" ?\(.*?\)|,.*", "", h[2]).strip()
            addr = re.match(r".*?(?:로|길) ?\d+(?:번길|길)? ?\d*(?: ?-\d+)?(?= |$)|.*?(?:산)?\d+(?:-\d+)?(?= |$)", addr)[0].replace(" -", "-")
            spots.append({"box": re.sub(r"^.*? : |\s*\*.*", "", h[1]) if name.startswith(("그린", "발왕")) else h[1].replace("( ", "("),
                          "addr": addr, "tel": (tel or "").strip(), "hours": hours.strip(" ,").replace("::", ":").replace("∼", "~")})
        out.append((zone, region, name.strip(), spots))
    return out


def main():
    book, geo = official(), json.loads((TOOLS / "tour100_geo.json").read_text("utf-8"))
    box_en = dict(l.split("\t") for l in (TOOLS / "tour100_en.tsv").read_text("utf-8").splitlines())
    if len(book) != 89:
        sys.exit(f"공식 안내의 곳 수가 바뀌었습니다({len(book)}곳). tour100.tsv 번호를 다시 맞추세요.")
    sites = []
    for line in (TOOLS / "tour100.tsv").read_text("utf-8").splitlines():
        no, seal, _, en, tip, tip_en, name, region, zone = (line.split("\t") + [""] * 9)[:9]
        n = int(no)
        spots = []
        if n <= 89:
            zone, region, name, spots = book[n - 1]
        for i, s in enumerate(spots):
            s["en"] = {"box": box_en[f"{n}.{i}"], "hours": hours_en(s["hours"])}
        lat, lng = geo[no]
        sites.append({"id": f"k25{n:03d}", "name": re.sub(r"\s*&\s*", " & ", name), "seal": seal,
                      "region": "전남광주" if region in ("전남", "광주") else region, "lat": lat, "lng": lng,
                      "routes": [ZONES.index(zone) + 1], "plus": [] if spots else [ZONES.index(zone) + 1],
                      "tip": tip, "spots": spots, "en": {"name": en, "tip": tip_en}})
    rows = ",\n".join(json.dumps(s, ensure_ascii=False) for s in sites)
    (TOOLS.parent / "tour100.js").write_text(
        "// tools/build_tour100.py가 만든 파일입니다. 직접 고치지 마세요.\n"
        f"// 출처: 대한민국 구석구석(한국관광공사) 2025-2026 한국관광 100선 스탬프투어, 문화체육관광부 발표 명단. {DATE} 기준\n"
        f"const TOUR100 = {{date: {json.dumps(DATE)}, routes: {json.dumps(ZONES, ensure_ascii=False)}, routesEn: {json.dumps(ZONES_EN)}, sites: [\n{rows}\n]}};\n", "utf-8")
    print(f"100선 {len(sites)}곳, 도장 있는 곳 {sum(bool(s['spots']) for s in sites)}, 도장 위치 {sum(len(s['spots']) for s in sites)}")


main()
