// 화면 글. 언어를 더하려면 여기에 묶음을 하나 추가하고 data.js의 거점 자료에도 같은 언어를 넣는다.
const TEXT = {
  ko: {
    other: "English", title: "국가유산 스탬프 지도", all: "전체", s1: "시즌1", s2: "시즌2", back: "전국 지도", close: "닫기",
    search: "이름, 주소, 스탬프함 검색", todo: "안 찍은 곳만", near: "가까운 순", nav_map: "지도", nav_list: "목록", nav_mine: "내 도장",
    which: "어떤 지도를 볼까요?", soonnote: "준비 중인 지도는 스탬프 위치를 확인하는 대로 열려요.", viewing: "보는 중", soon: "준비 중", menu: "지도 고르기 메뉴 열기",
    maps: {heritage: ["국가유산 방문캠페인", n => `시즌1·2, 거점 ${n}곳`], tour100: ["한국관광 100선", n => `2025~2026년, 관광지 ${n}곳`], light: ["등대여권", () => "테마별 등대 스탬프"]},
    foot: `<p>개인이 만든 비공식 안내예요. 스탬프함 위치와 운영시간은 바뀔 수 있으니 방문 전에 거점이나 캠페인 콜센터 <a href="tel:1670-8904">1670-8904</a>로 확인하세요.</p>
      <p>공식 완주 기준은 시즌1 도장 76개, 시즌2 도장 24개예요. 이 앱은 장소 수로 세기 때문에 플러스 거점이 포함되고, 두 번 찍는 종묘는 한 곳으로 세요.</p>
      <p>여권 신청: <a href="https://www.kh.or.kr/visit/kor/tour/passport/step0.do?key=2608020001" target="_blank" rel="noopener">공식 신청 안내</a></p>
      <p>자료: <a href="https://www.kh.or.kr/visit" target="_blank" rel="noopener">국가유산 방문 캠페인 공식 누리집</a>, ${DATA_DATE} 기준. 지도 경계: 통계청 SGIS(2018), 공공누리 제1유형. 실제 측량용 지도가 아니에요.</p>`,
    hint: (n, d) => `<b>${n}곳 중 ${d}곳 찍었어요</b>지역을 눌러 스탬프를 찾아보세요`, ulleung: "울릉도·독도", mapLabel: "우리나라 지도. 지역을 누르면 확대됩니다.",
    region: r => r, regLabel: (r, n, d) => `${r} ${n}곳 중 ${d}곳 찍음`, cluster: n => `${n}곳 모여 있음`, isDone: ", 찍음",
    places: (what, n) => `${what} ${n}곳`, picked: "고른 거점", results: "검색 결과", nation: "전국", clear: w => `${w} 해제`, allOf: r => `${r} 전체 보기`, more: n => `${n}곳 더 보기`,
    anyRegion: "모든 지역", anyRoute: "모든 길", pickRegion: "지역 고르기", pickRoute: "길 고르기", none: "조건에 맞는 거점이 없어요. 검색어나 필터를 바꿔 보세요.",
    plusOnly: "도장 없이 인정 (플러스 거점)", plus: " (플러스)", km: d => `, 직선 ${d}km`, stamp: "도장<br>찍기", visit: "방문<br>표시", date: (m, d) => `${m}월 ${d}일`, done: "찍음",
    markOn: n => `${n} 찍음, 누르면 취소`, markOff: n => `${n} 찍은 것으로 기록`, detail: "이용 시간과 가는 길",
    box: "스탬프함", time: "도장 시간", visitHours: "관람 시간", hours: "운영 시간", fee: "요금", tel: "전화", addr: "주소", kakao: "카카오맵", naver: "네이버 지도",
    of: n => `${n}곳 중`, page: (n, a, d) => `${n}, ${a}곳 중 ${d}곳 찍음, 지도에서 보기`, zin: "확대", zout: "축소", big: "목록 크게 보기", small: "목록 작게 보기",
    noSave: "이 브라우저에서는 기록이 저장되지 않아요.", saveFail: "기록을 저장하지 못했어요. 잠시 후 다시 눌러 주세요.", loadFail: "저장된 기록을 불러오지 못했어요.",
    others: n => ` 외 ${n}곳`, stamped: "도장 받는 곳", visited: "100선 전체",
    locating: "위치를 확인하고 있어요.", noLoc: "위치를 가져오지 못했어요. 브라우저의 위치 권한을 확인해 주세요.",
    books: {heritage: {}, tour100: {title: "한국관광 100선 지도", anyRoute: "모든 권역", pickRoute: "권역 고르기", plusOnly: "공식 안내에 도장 위치가 없는 곳", which: "어떤 지도를 볼까요?",
      hint: (n, d) => `<b>${n}곳 중 ${d}곳 찍었어요</b>2025~2026년 목록이에요. 지역을 눌러 보세요`,
      foot: `<p>개인이 만든 비공식 안내예요. 도장 위치와 운영시간은 바뀔 수 있으니 방문 전에 전화로 확인하세요.</p>
      <p>100곳 중 89곳에 도장이 있어요. 나머지 11곳은 공식 안내에 도장 위치가 없어서 회색으로 표시했고, 다녀온 기록만 남길 수 있어요. 도장 위치가 여러 곳이면 그중 한 곳에서 찍고 표시하면 돼요.</p>
      <p>여권은 선착순으로 나눠 줘요. 여권이 없으면 도장 장소에 있는 낱장 용지에 찍을 수 있어요. 100선은 2년마다 새로 뽑아서 2027년에 목록이 바뀔 수 있어요.</p>
      <p>자료: <a href="https://korean.visitkorea.or.kr/detail/rem_detail.do?cotid=76481bc3-2186-471d-a644-2966c2b20f05" target="_blank" rel="noopener">대한민국 구석구석 공식 스탬프투어 안내</a>, 문화체육관광부 발표 명단, ${TOUR100.date} 확인. 핀 위치: © OpenStreetMap 기여자. 핀은 대략적인 자리라서 길 찾기는 주소로 여는 지도 버튼을 쓰세요. 지도 경계: 통계청 SGIS(2018), 공공누리 제1유형.</p>`}}
  },
  en: {
    other: "한국어", title: "Korea Heritage Stamps", all: "All", s1: "Season 1", s2: "Season 2", back: "All Korea", close: "Close",
    search: "Search name or stamp location", todo: "Not stamped yet", near: "Nearest first", nav_map: "Map", nav_list: "List", nav_mine: "My stamps",
    which: "Choose a map", soonnote: "The other maps will open once their stamp locations are checked.", viewing: "Viewing", soon: "Coming soon", menu: "Open map menu",
    maps: {heritage: ["Korean Heritage Passport", n => `Seasons 1 and 2, ${n} sites`], tour100: ["Korea Tourism 100", n => `2025–2026, ${n} places`], light: ["Lighthouse Passport", () => "Lighthouse stamps by theme"]},
    foot: `<p>This is an unofficial guide made by an individual. Stamp locations and hours can change, so check with the site or the campaign call center at <a href="tel:1670-8904">1670-8904</a> before you go.</p>
      <p>Visitors from abroad use the same routes and the same stamps. The official English pages may still list older stamp locations. The locations here follow the latest Korean notices.</p>
      <p>To complete a passport you need 76 stamps for Season 1 and 24 for Season 2. This app counts places, so it includes Plus Sites (no stamp needed) and counts Jongmyo, which is stamped twice, once.</p>
      <p>Apply for a passport: <a href="https://www.kh.or.kr/visit/en/tour/passport/step0.do?key=2609080003" target="_blank" rel="noopener">official guidelines</a></p>
      <p>Source: <a href="https://www.kh.or.kr/visit/en/index.do" target="_blank" rel="noopener">Visit Korean Heritage Campaign</a>, as of ${DATA_DATE}. English stamp details are our own translation. Boundaries: Statistics Korea SGIS (2018), KOGL Type 1. Not a survey map.</p>`,
    hint: (n, d) => `<b>${d} of ${n} places stamped</b>Tap a region to find its stamps`, ulleung: "Ulleungdo, Dokdo", mapLabel: "Map of Korea. Tap a region to zoom in.",
    region: r => ({서울: "Seoul", 인천: "Incheon", 경기: "Gyeonggi", 강원: "Gangwon", 충북: "Chungbuk", 충남: "Chungnam", 세종: "Sejong", 대전: "Daejeon", 전북: "Jeonbuk", 전남광주: "Jeonnam", 대구: "Daegu", 경북: "Gyeongbuk", 경남: "Gyeongnam", 부산: "Busan", 울산: "Ulsan", 제주: "Jeju"})[r],
    regLabel: (r, n, d) => `${r}, ${d} of ${n} stamped`, cluster: n => `${n} places close together`, isDone: ", stamped",
    places: (what, n) => `${what}: ${n} ${n === 1 ? "place" : "places"}`, picked: "Selected", results: "Results", nation: "All Korea", clear: w => `Clear: ${w}`, allOf: r => `Show all in ${r}`, more: n => `Show ${n} more`,
    anyRegion: "All regions", anyRoute: "All routes", pickRegion: "Choose a region", pickRoute: "Choose a route", none: "No places match. Try another search or filter.",
    plusOnly: "No stamp needed (Plus Site)", plus: " (Plus Site)", km: d => `, ${d} km in a straight line`, stamp: "Add<br>stamp", visit: "Mark<br>visit", date: (m, d) => `${"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[m - 1]} ${d}`, done: "Done",
    markOn: n => `${n}: stamped, tap to undo`, markOff: n => `${n}: mark as stamped`, detail: "Hours and directions",
    box: "Stamp at", time: "Stamp hours", visitHours: "Site hours", hours: "Hours", fee: "Fee", tel: "Phone", addr: "Korean address", kakao: "KakaoMap", naver: "Naver Map",
    of: n => `of ${n} places`, page: (n, a, d) => `${n}, ${d} of ${a} stamped, show on map`, zin: "Zoom in", zout: "Zoom out", big: "Expand list", small: "Shrink list",
    noSave: "This browser will not keep your stamps.", saveFail: "Your stamp was not saved. Please tap again in a moment.", loadFail: "Your saved stamps could not be loaded.",
    others: n => ` and ${n} more`, stamped: "With a stamp", visited: "All 100",
    locating: "Finding your location.", noLoc: "Your location is not available. Check the location permission in your browser.",
    books: {heritage: {}, tour100: {title: "Korea Tourism 100", anyRoute: "All areas", pickRoute: "Choose an area", plusOnly: "No official stamp location listed",
      hint: (n, d) => `<b>${d} of ${n} places stamped</b>2025–2026 list. Tap a region to start`,
      foot: `<p>This is an unofficial guide made by an individual. Stamp locations and hours can change, so please call before you go.</p>
      <p>89 of the 100 places have a stamp. The official guide lists no stamp location for the other 11, so they are shown in gray and you can only record a visit. Where a place has several stamp locations, one is enough to mark it here.</p>
      <p>Passports are handed out first come, first served. Without one, you can stamp the loose sheets at each stamp location. The list is renewed every two years, so it may change in 2027.</p>
      <p>Source: <a href="https://korean.visitkorea.or.kr/detail/rem_detail.do?cotid=76481bc3-2186-471d-a644-2966c2b20f05" target="_blank" rel="noopener">official stamp tour guide (Korean)</a> and <a href="https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=145437" target="_blank" rel="noopener">VisitKorea</a>, checked ${TOUR100.date}. English stamp details are our own translation. Pin positions: © OpenStreetMap contributors. Pins are approximate, so use the map buttons, which open the exact address. Boundaries: Statistics Korea SGIS (2018), KOGL Type 1.</p>`}}
  }
};
