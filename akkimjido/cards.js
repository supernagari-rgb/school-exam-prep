/*!
 * 아낌지도 — 카드·간편결제 혜택 매칭 카탈로그 (공개 약관·공시 요약, 2026-12-27 확인)
 * - 카드번호·개인정보는 다루지 않는다. 선택한 카드는 기기 localStorage에만 저장된다.
 * - tier 'calc'  : 공개 약관 기반으로 예상 금액을 계산
 *   tier 'guide' : 참고 · 조건 확인 필요 (금액을 계산하지 않고 혜택 범위만 안내)
 * - 모든 금액은 "전월 실적·결제수단 조건 충족" 가정 아래의 예상치이며, 실제와 다를 수 있다.
 */
(function (global) {
  'use strict';

  var CATEGORY = {
    all:      { key: 'all',      label: '전체',     emoji: '✨', code: '' },
    conv:     { key: 'conv',     label: '편의점',   emoji: '🏪', code: 'CS2' },
    cafe:     { key: 'cafe',     label: '카페',     emoji: '☕', code: 'CE7' },
    food:     { key: 'food',     label: '음식점',   emoji: '🍜', code: 'FD6' },
    mart:     { key: 'mart',     label: '대형마트', emoji: '🛒', code: 'MT1' },
    gas:      { key: 'gas',      label: '주유소',   emoji: '⛽', code: 'OL7' },
    pharmacy: { key: 'pharmacy', label: '약국',     emoji: '💊', code: 'PM9' },
    hospital: { key: 'hospital', label: '병원',     emoji: '🏥', code: 'HP8' },
    other:    { key: 'other',    label: '기타',     emoji: '📍', code: '' }
  };

  var CATEGORY_CHIPS = ['all', 'conv', 'cafe', 'food', 'mart', 'gas', 'pharmacy', 'hospital'];
  var CATEGORY_CODES = ['CS2', 'CE7', 'FD6', 'MT1', 'OL7', 'PM9', 'HP8'];
  var CODE_TO_CAT = { CS2: 'conv', CE7: 'cafe', FD6: 'food', MT1: 'mart', OL7: 'gas', PM9: 'pharmacy', HP8: 'hospital' };

  var ISSUERS = ['삼성카드', '현대카드', 'KB국민카드', '신한카드', '하나카드', '간편결제'];

  var CHECKED_AT = '2026-12-27';

  /* 첫 화면 기본 선택(대표 카탈로그 항목) — 언제든 카드 선택 화면에서 바꿀 수 있다. */
  var DEFAULT_SELECTED = ['samsung_shinsegae_emart5_sfc', 'hyundai_smile_ed2', 'naverpay', 'tosspay'];

  var CARDS = [
    /* ───────── 삼성카드 ───────── */
    {
      id: 'samsung_shinsegae_emart5_sfc', issuer: '삼성카드', name: '삼성카드 신세계이마트5 SFC', short: '신세계이마트5',
      tier: 'calc', tierLabel: '공개 약관 기반 계산',
      summary: '기본 0.5% 빅포인트 · 신세계·이마트 2% · 파리바게뜨·배스킨·던킨 10% · 이마트 10만원↑ 6,000원',
      conditions: [
        '기본: 모든 가맹점 0.5% 빅포인트 적립',
        '적립: 신세계백화점·이마트·온라인쇼핑몰 2%, 교육 5% — 전월 30/60/100만원 구간별 월 5천/1만/3만P 한도',
        '할인: 파리바게뜨·배스킨라빈스·던킨 10% 청구할인 — 월 5,000원 한도, 직전 3개월 월평균 이용실적 조건',
        '이마트: 건별 10만원 이상 6,000원 청구할인 — 전월 이마트 20만원 이상, 월 1회',
        '주유: S-OIL 리터당 40 보너스포인트 (금액이 아닌 리터 기준)',
        'SFC 전용(~2026-12-31): 신세계백화점 3~15%, 박승철헤어 10%, 교보문고 5%, 롯데리아·버거킹·설빙·와인앤모어 3%, GS25·빽다방·배스킨라빈스 2% — 일부 제외 조건 확인 필요'
      ],
      rules: [
        { kind: 'base', cats: ['*'], ratePct: 0.5, label: '기본 0.5% 빅포인트', cond: '전 가맹점 · 적립한도 등 세부 조건은 카드사 확인' },
        { kind: 'primary', cats: ['*'], brands: ['emart', 'shinsegae'], ratePct: 2, label: '신세계·이마트 2% 적립', cond: '전월 30/60/100만원 구간별 월 5천/1만/3만P 한도' },
        { kind: 'primary', cats: ['mart'], brands: ['emart'], minAmount: 100000, flatWon: 6000, label: '이마트 10만원↑ 6,000원 할인', cond: '건별 10만원 이상 · 전월 이마트 20만원↑ · 월 1회' },
        { kind: 'primary', cats: ['cafe', 'food'], brands: ['parisbaguette', 'baskin', 'dunkin'], ratePct: 10, capWon: 5000, label: '파리바게뜨·배스킨·던킨 10%', cond: '월 5,000원 한도 · 직전 3개월 월평균 이용실적 조건 확인' }
      ],
      guides: [
        { cats: ['gas'], brands: ['soil'], text: 'S-OIL 리터당 40 보너스포인트', cond: '주유 리터 기준 · 카드사 확인' },
        { cats: ['*'], brands: ['shinsegae'], text: 'SFC 전용: 신세계백화점 3~15% (~2026-12-31)', hintPct: 15, cond: '이벤트 · 일부 제외 조건 확인 필요', validUntil: '2026-12-31' },
        { cats: ['*'], brands: ['parkjun'], text: 'SFC 전용: 박승철헤어 10% (~2026-12-31)', hintPct: 10, cond: '이벤트 · 일부 제외 조건 확인 필요', validUntil: '2026-12-31' },
        { cats: ['*'], brands: ['kyobo'], text: 'SFC 전용: 교보문고 5% (~2026-12-31)', hintPct: 5, cond: '이벤트 · 일부 제외 조건 확인 필요', validUntil: '2026-12-31' },
        { cats: ['*'], brands: ['lotteria', 'burgerking', 'sulbing', 'winnmore'], text: 'SFC 전용: 로데리아·버거킹·설빙·와인앤모어 3% (~2026-12-31)', hintPct: 3, cond: '이벤트 · 일부 제외 조건 확인 필요', validUntil: '2026-12-31' },
        { cats: ['*'], brands: ['gs25', 'paik', 'baskin'], text: 'SFC 전용: GS25·빽다방·배스킨라빈스 2% (~2026-12-31)', hintPct: 2, cond: '이벤트 · 일부 제외 조건 확인 필요', validUntil: '2026-12-31' }
      ]
    },
    {
      id: 'samsung_taptap_o', issuer: '삼성카드', name: '삼성카드 taptap O', short: 'taptap O',
      tier: 'guide', tierLabel: '참고 · 조건 확인 필요',
      summary: '커피 30% / 편의점 10% 패키지 (2차 자료 · 공식 약관 미확인)',
      conditions: [
        '커피 패키지 최대 30% · 편의점 패키지 10% — 패키지 선택형(2차 자료 기준)',
        '공식 약관을 확보하지 못해 이 앱에서는 금액을 계산하지 않아요',
        '카드사 앱에서 패키지·전월 실적·한도 확인 필요'
      ],
      guides: [
        { cats: ['cafe'], text: '커피 30% 패키지 (참고 · 2차 자료)', hintPct: 30 },
        { cats: ['conv'], text: '편의점 10% 패키지 (참고 · 2차 자료)', hintPct: 10 }
      ]
    },
    {
      id: 'samsung_id_select', issuer: '삼성카드', name: '삼성카드 iD SELECT ALL', short: 'iD SELECT',
      tier: 'guide', tierLabel: '참고 · 조건 확인 필요',
      summary: '옵션 선택형: 음식점·편의점·마트·주유 7% / 온라인쇼핑·의료·배달 7% / 국내 0.7%(무실적)',
      conditions: [
        'SELECT 1(택1): 국내 0.7%(무실적·무한도) / 관리비·통신 10% / 교육 10%',
        'SELECT 2(택1): 음식점·편의점·할인점·주유 7% 또는 온라인쇼핑·의료·배달 7%',
        '전월 40만·80만·120만원 구간별 통합 월 7,000 / 10,000 / 15,000원',
        '옵션은 매월 변경 가능 · 생활편의 5% · 디지털콘텐츠 50% 등은 별도'
      ],
      guides: [
        { cats: ['conv'], text: 'SELECT 2 옵션 선택 시 편의점 7% (전월 40만원↑)', hintPct: 7 },
        { cats: ['food'], text: 'SELECT 2 옵션 선택 시 음식점 7% (전월 40만원↑)', hintPct: 7 },
        { cats: ['mart'], text: 'SELECT 2 옵션 선택 시 할인점 7% (전월 40만원↑)', hintPct: 7 },
        { cats: ['gas'], text: 'SELECT 2 옵션 선택 시 주유 7% (전월 40만원↑)', hintPct: 7 },
        { cats: ['pharmacy'], text: 'SELECT 2 의료 옵션 선택 시 약국 7% (오프라인)', hintPct: 7 },
        { cats: ['hospital'], text: 'SELECT 2 의료 옵션 선택 시 병원 7% (오프라인)', hintPct: 7 }
      ]
    },
    /* ───────── 현대카드 ───────── */
    {
      id: 'hyundai_smile_ed2', issuer: '현대카드', name: '현대카드 스마일카드 에디션2', short: '스마일 Ed2',
      tier: 'calc', tierLabel: '공개 약관 기반 계산',
      summary: '전월 실적·한도 없음 · 기본 1% 스마일캐시 적립 (스마일페이·해외 2%)',
      conditions: [
        '전월 이용실적·한도 제한 없음',
        '그 외 국내외 일반 가맹점 1% 스마일캐시 적립',
        '스마일페이 가맹점·해외 가맹점 2% 적립 (매장의 스마일페이 결제 여부는 결제 전 확인)',
        '제외 가맹점·적립 시점은 카드사 확인'
      ],
      rules: [
        { kind: 'primary', cats: ['*'], ratePct: 1, label: '기본 1% 스마일캐시 적립', cond: '전월 실적·한도 없음 · 스마일페이 가맹점·해외는 2%' }
      ]
    },
    {
      id: 'hyundai_zero_ed3', issuer: '현대카드', name: '현대카드 ZERO Edition3 (할인형)', short: 'ZERO Ed3',
      tier: 'calc', tierLabel: '공개 약관 기반 계산',
      summary: '전월 실적·한도 없음 · 전 가맹점 0.8% 청구할인',
      conditions: [
        '전월 이용실적·월 한도 없음',
        '국내외 가맹점 0.8% 청구할인 (제외 업종·해외겸용 여부는 카드사 확인)',
        '원 단위 절사 정책은 미확인'
      ],
      rules: [
        { kind: 'primary', cats: ['*'], ratePct: 0.8, label: '0.8% 청구할인', cond: '전월 실적·한도 없음' }
      ]
    },
    {
      id: 'hyundai_m', issuer: '현대카드', name: '현대카드 M', short: '현대 M',
      tier: 'guide', tierLabel: '참고 · 조건 확인 필요',
      summary: '전월 50만원↑ 국내외 1.5% M포인트 · 100만원↑ 온라인몰·일반음식점 5%',
      conditions: [
        '전월 이용금액 50만원 이상: 국내외 가맹점 1.5% M포인트 적립 (1회·연간 한도 없음)',
        '100만원 이상: 온라인쇼핑몰·일반음식점·해외 5% 적립 (월 1만 M포인트 한도)',
        'M포인트 1P는 1원처럼 사용 · 일부 가맹점·결제건 제외'
      ],
      guides: [
        { cats: ['*'], text: '국내외 가맹점 1.5% M포인트 적립 (전월 50만원↑)', hintPct: 1.5 },
        { cats: ['food'], text: '일반음식점 5% M포인트 적립 (전월 100만원↑ · 월 1만P)', hintPct: 5 }
      ]
    },
    /* ───────── KB국민카드 ───────── */
    {
      id: 'kb_wesh_daily', issuer: 'KB국민카드', name: 'KB국민카드 WE:SH Daily', short: 'WE:SH Daily',
      tier: 'calc', tierLabel: '공개 약관 기반 계산',
      summary: '기본 0.5% + 선택 그룹(편의) GS25·CU 오프라인 10%',
      conditions: [
        '선택 그룹: 편의(GS25·CU) — 오프라인 매장만 · 백화점·대형마트 입점 매장 등 일부 제외',
        'KB Pay 결제 시 적용 · 전월 이용실적 40만원 이상 (발급 첫 달 3,500원 구간)',
        '건당 할인한도 5,000원 · 월 한도 7,000원(전월 40만↑) / 12,000원(80만↑)',
        '기본 0.5%는 국내 가맹점 기준 · 건별 최소결제 등 세부 조건은 카드사 약관 확인'
      ],
      rules: [
        { kind: 'base', cats: ['*'], ratePct: 0.5, label: '기본 0.5%', cond: '국내 가맹점 · 일부 업종·제외 가맹점 있음' },
        { kind: 'bonus', stacksOnBase: true, cats: ['conv'], brands: ['gs25', 'cu'], ratePct: 10, capWon: 5000, label: '편의 10% (GS25·CU)', cond: 'KB Pay · 오프라인 · 전월 40만원↑ · 건당 5,000원 · 월 7,000/12,000원' }
      ]
    },
    {
      id: 'kb_my_wesh', issuer: 'KB국민카드', name: 'KB국민카드 My WE:SH', short: 'My WE:SH',
      tier: 'guide', tierLabel: '참고 · 조건 확인 필요',
      summary: 'KB Pay·음식점·편의점 10% · 선택팩(커피·배달 등) 5~30% (전월 40만원↑)',
      conditions: [
        '전월 이용실적 40만원 이상',
        'KB Pay 10% — 국내 가맹점, 건당 2,500원·월 5,000원',
        '음식점·GS25·CU 편의점 10% — 건당 2,500원·월 5,000원 (편의점은 오프라인)',
        '선택팩 1개(택1): 배달·커피 5% / 택시·커피 5%·영화관 30% / 미용실·스포츠·온라인서점·올리브영 5%'
      ],
      guides: [
        { cats: ['conv'], text: 'GS25·CU 편의점 10% (건당 2,500원·월 5,000원 · 전월 40만원↑)', hintPct: 10 },
        { cats: ['food'], text: '음식점 10% (건당 2,500원·월 5,000원 · 전월 40만원↑)', hintPct: 10 },
        { cats: ['cafe'], text: '커피 5% (선택팩 — 먹는데/노는데 진심)', hintPct: 5 }
      ]
    },
    /* ───────── 신한카드 ───────── */
    {
      id: 'shinhan_mrlife', issuer: '신한카드', name: '신한카드 Mr.Life', short: 'Mr.Life',
      tier: 'calc', tierLabel: '공개 약관 기반 계산',
      summary: '전월 30만원↑ · 편의점·약국 10% · 카페 21~09시 10% · 1회 최대 1,000원',
      conditions: [
        '전월 이용실적 30만원 이상 (월 한도 30만: 1만 / 50만: 2만 / 100만: 3만원)',
        '편의점·약국(·세탁) 10% — 1회 최대 1,000원, 월 5회',
        '카페 10%는 21시~09시(TIME Night) 결제만 — 월 10회',
        '1회 승인금액 1만원까지 10% 적용'
      ],
      rules: [
        { kind: 'primary', cats: ['conv', 'pharmacy'], ratePct: 10, spendCap: 10000, capWon: 1000, label: '10% (편의점·약국)', cond: '전월 30만원↑ · 1회 최대 1,000원 · 월 5회' },
        { kind: 'primary', cats: ['cafe'], ratePct: 10, spendCap: 10000, capWon: 1000, nightOnly: true, label: 'TIME Night 10% (21~09시)', cond: '전월 30만원↑ · 21~09시 결제만 · 월 10회' }
      ]
    },
    /* ───────── 하나카드 ───────── */
    {
      id: 'hana_wonder', issuer: '하나카드', name: '하나카드 원더카드 2.0 DAILY', short: '원더카드',
      tier: 'guide', tierLabel: '참고 · 조건 확인 필요',
      summary: '편의점 10% · 택시 10% · 영상 스트리밍 40% · 대중교통 3% (지난달 40만원↑)',
      conditions: [
        '지난달 실적 40/80/120만원 구간별 월 한도 차등 (편의점 4,000 / 8,000 / 12,000원)',
        '편의점: CU·GS25·세븐일레븐·이마트24 오프라인만 (대형시설물 입점·임대 매장 제외)',
        '딜리버리 10%(온라인) · 영상 스트리밍 40% · 택시 10% · 대중교통 3%'
      ],
      guides: [
        { cats: ['conv'], text: 'CU·GS25·세븐일레븐·이마트24 편의점 10% (오프라인 · 지난달 40만원↑ 월 4,000원~)', hintPct: 10 }
      ]
    },
    /* ───────── 간편결제 ───────── */
    {
      id: 'naverpay', issuer: '간편결제', name: '네이버페이', short: '네이버페이',
      tier: 'guide', tierLabel: '참고 · 이벤트 조건 확인', validUntil: '2026-12-31',
      summary: '스타벅스 연말 이벤트: 제조음료 20% 할인 쿠폰 · 머니·포인트 QR결제 20% 적립 (12/31까지)',
      conditions: [
        '스타벅스 연말 이벤트 2026-12-11 ~ 2026-12-31 (매장 POS 한정 · 선착순 조기 종료 가능)',
        '제조음료 20% 할인 쿠폰 — 1인 1장',
        '머니·포인트 QR결제 8,000원 이상 시 20% 적립 — 최대 2,000원, 1인 1회',
        '카드 결제 · 사이렌오더 · 키오스크 결제는 제외'
      ],
      guides: [
        { cats: ['cafe'], brands: ['starbucks'], text: '스타벅스 제조음료 20% 할인 쿠폰 / QR결제 8,000원↑ 20% 적립 (12/31까지 · 매장 POS)', hintPct: 20, cond: '이벤트 · 선착순 조기 종료 가능 · 카드/사이렌오더/키오스크 제외', validUntil: '2026-12-31' }
      ]
    },
    {
      id: 'tosspay', issuer: '간편결제', name: '토스페이', short: '토스페이',
      tier: 'guide', tierLabel: '참고 · 이벤트 조건 확인', validUntil: '2026-12-31',
      summary: '12월 자동 할인: 맥도날드 앱 1% · 아고다 11% · 클룩 3,000원 · 지그재그·W컨셉 1,000원',
      conditions: [
        '2026-12-01 ~ 2026-12-31 자동 할인',
        '맥도날드 앱 계좌·머니 결제 1% 무제한 할인',
        '아고다 $1 이상 11% 할인 (최대 $100) · 클룩 20만원 이상 3,000원 할인',
        '지그재그·W컨셉 계좌·머니 5만원 이상 1,000원 즉시할인'
      ],
      guides: [
        { cats: ['food'], brands: ['mcdonalds'], text: '맥도날드 앱 계좌·머니 결제 1% 무제한 할인 (12/31까지)', hintPct: 1, cond: '이벤트 · 앱 주문 결제 기준', validUntil: '2026-12-31' }
      ]
    }
  ];

  function endOfDayKst(dateStr) {
    var t = Date.parse(dateStr + 'T23:59:59+09:00');
    return isFinite(t) ? t : 0;
  }

  function categoryOf(place) {
    var code = (place && place.categoryGroupCode) || '';
    if (CODE_TO_CAT[code]) return CODE_TO_CAT[code];
    var name = (place && (place.categoryName || place.name)) || '';
    if (/편의점/.test(name)) return 'conv';
    if (/카페|커피/.test(name)) return 'cafe';
    if (/약국/.test(name)) return 'pharmacy';
    if (/병원|의원/.test(name)) return 'hospital';
    if (/주유소/.test(name)) return 'gas';
    if (/마트/.test(name)) return 'mart';
    if (/음식점|한식|중식|일식|양식|분식|국밥|치킨|피자|제과|베이커리/.test(name)) return 'food';
    return 'other';
  }

  function brandOf(place) {
    var hay = (((place && place.categoryName) || '') + ' ' + ((place && place.name) || '')).toUpperCase();
    if (/GS25|지에스25/.test(hay)) return 'gs25';
    if (/(^|[^A-Z0-9])CU([^A-Z0-9]|$)|씨유/.test(hay)) return 'cu';
    if (/세븐일레븐|7-ELEVEN|7ELEVEN|SEVEN/.test(hay)) return 'seven';
    if (/이마트24|EMART24/.test(hay)) return 'emart24';
    if (/미니스톱|MINISTOP/.test(hay)) return 'ministop';
    if (/이마트|EMART/.test(hay)) return 'emart';
    if (/신세계백화점|신세계/.test(hay)) return 'shinsegae';
    if (/스타벅스|STARBUCKS/.test(hay)) return 'starbucks';
    if (/맥도날드|MCDONALD/.test(hay)) return 'mcdonalds';
    if (/파리바게뜨|파리바게트|PARIS\s?BAGUETTE/.test(hay)) return 'parisbaguette';
    if (/배스킨라빈스|배스킨|BASKIN/.test(hay)) return 'baskin';
    if (/던킨|DUNKIN/.test(hay)) return 'dunkin';
    if (/S-?OIL|에스오일|SOIL/.test(hay)) return 'soil';
    if (/롯데리아|LOTTERIA/.test(hay)) return 'lotteria';
    if (/버거킹|BURGER\s?KING/.test(hay)) return 'burgerking';
    if (/설빙|SULBING/.test(hay)) return 'sulbing';
    if (/와인앤모어|WINE\s?&\s?MORE/.test(hay)) return 'winnmore';
    if (/교보문고|KYOBO/.test(hay)) return 'kyobo';
    if (/박승철|PARK\s?JUN/.test(hay)) return 'parkjun';
    if (/빽다방|PAIK/.test(hay)) return 'paik';
    return '';
  }

  function calcRule(rule, ctx) {
    var catOk = !rule.cats || rule.cats.indexOf('*') >= 0 || rule.cats.indexOf(ctx.cat) >= 0;
    if (!catOk) return null;
    if (rule.brands && rule.brands.indexOf(ctx.brand) < 0) return null;
    if (rule.minAmount && ctx.amount < rule.minAmount) return null;
    if (rule.nightOnly && !(ctx.hour >= 21 || ctx.hour < 9)) return { conditional: true };
    var won;
    if (rule.flatWon != null) {
      won = rule.flatWon;
    } else {
      var spendBase = rule.spendCap ? Math.min(ctx.amount, rule.spendCap) : ctx.amount;
      won = Math.floor(spendBase * rule.ratePct / 100);
    }
    if (rule.capWon && won > rule.capWon) won = rule.capWon;
    return { won: won, ratePct: rule.ratePct != null ? rule.ratePct : null };
  }

  function guideApplies(g, ctx) {
    if (g.validUntil && ctx.nowMs > endOfDayKst(g.validUntil)) return false;
    if (g.cats && g.cats.indexOf('*') < 0 && g.cats.indexOf(ctx.cat) < 0) return false;
    if (g.brands && g.brands.indexOf(ctx.brand) < 0) return false;
    return true;
  }

  function pctOf(won, amount) {
    if (!amount) return 0;
    return Math.round((won / amount) * 1000) / 10;
  }

  function byWonDesc(a, b) { return (b.won || 0) - (a.won || 0); }
  function byEstDesc(a, b) { return (b.estWon || 0) - (a.estWon || 0); }

  function guideMatch(g) {
    return {
      type: 'guide', label: g.text, text: g.text,
      hintPct: g.hintPct != null ? g.hintPct : null,
      cond: g.cond || '공개 안내 기준 참고 · 조건 확인 필요'
    };
  }

  /* 반환: 매치 배열 (calc 카드면 계산 매치 1개 + 해당 이벤트·참고 안내 행들) */
  function evaluateCard(card, ctx) {
    var out = [];
    if (card.validUntil && ctx.nowMs > endOfDayKst(card.validUntil)) return out;

    if (card.tier === 'calc') {
      var primaries = [], bases = [], bonuses = [], conditional = null;
      (card.rules || []).forEach(function (rule) {
        var res = calcRule(rule, ctx);
        if (!res) return;
        if (res.conditional) {
          var atNight = { cat: ctx.cat, brand: ctx.brand, amount: ctx.amount, hour: 22, nowMs: ctx.nowMs };
          var pot = calcRule(rule, atNight);
          if (!conditional) {
            conditional = {
              type: 'conditional', label: rule.label, text: rule.label + ' — 지금은 시간대가 아니에요',
              hintPct: rule.ratePct, ratePct: rule.ratePct, potentialWon: pot ? pot.won : null, cond: rule.cond
            };
          }
          return;
        }
        var entry = { rule: rule, won: res.won };
        if (rule.kind === 'base') bases.push(entry);
        else if (rule.kind === 'bonus') bonuses.push(entry);
        else primaries.push(entry);
      });

      if (primaries.length) {
        primaries.sort(byWonDesc);
        var p = primaries[0];
        out.push({
          type: 'calc', estWon: p.won, ratePct: pctOf(p.won, ctx.amount), label: p.rule.label, cond: p.rule.cond,
          parts: [{ label: p.rule.label, won: p.won, cond: p.rule.cond }]
        });
      } else if (bases.length || bonuses.length) {
        bases.sort(byWonDesc);
        bonuses.sort(byWonDesc);
        var base = bases[0] || null;
        var bonus = bonuses[0] || null;
        if (bonus && bonus.rule.stacksOnBase && base) {
          var total = base.won + bonus.won;
          out.push({
            type: 'calc', estWon: total, ratePct: pctOf(total, ctx.amount),
            label: base.rule.label + ' + ' + bonus.rule.label,
            cond: bonus.rule.cond + ' · ' + base.rule.cond,
            parts: [
              { label: base.rule.label, won: base.won, cond: base.rule.cond },
              { label: bonus.rule.label, won: bonus.won, cond: bonus.rule.cond }
            ]
          });
        } else {
          var best = bonus || base;
          if (best) {
            out.push({
              type: 'calc', estWon: best.won, ratePct: pctOf(best.won, ctx.amount), label: best.rule.label, cond: best.rule.cond,
              parts: [{ label: best.rule.label, won: best.won, cond: best.rule.cond }]
            });
          }
        }
      }
      if (!out.length && conditional) out.push(conditional);

      (card.guides || []).forEach(function (g) {
        if (guideApplies(g, ctx)) out.push(guideMatch(g));
      });
      return out;
    }

    /* guide 전용 카드: 조건에 맞는 안내 중 적립률이 가장 높은 것 하나만 보여준다 */
    var pick = null;
    (card.guides || []).forEach(function (g) {
      if (!guideApplies(g, ctx)) return;
      if (!pick) { pick = g; return; }
      var ga = g.hintPct != null ? g.hintPct : -1;
      var pa = pick.hintPct != null ? pick.hintPct : -1;
      if (ga > pa) pick = g;
    });
    if (pick) out.push(guideMatch(pick));
    return out;
  }

  function badgeFromMatch(m) {
    if (m.type === 'calc') {
      return { kind: m.owned ? 'owned' : 'unowned', ratePct: m.ratePct, estWon: m.estWon, label: m.label, cardId: m.cardId, cardShort: m.cardShort };
    }
    if (m.type === 'conditional') {
      return { kind: 'guide', ratePct: m.ratePct != null ? m.ratePct : m.hintPct, estWon: null, label: m.label, cardId: m.cardId, cardShort: m.cardShort, conditional: true };
    }
    return { kind: 'guide', ratePct: m.hintPct != null ? m.hintPct : null, estWon: null, label: m.label, cardId: m.cardId, cardShort: m.cardShort };
  }

  /**
   * place: { name, categoryName, categoryGroupCode }
   * opts : { owned: [cardId], scope: 'mine'|'all', assumeWon, hour, nowMs }
   */
  function evaluatePlace(place, opts) {
    opts = opts || {};
    var cat = categoryOf(place);
    var brand = brandOf(place);
    var amount = Math.max(1, Math.floor(Number(opts.assumeWon) || 10000));
    var hour = (opts.hour == null) ? new Date().getHours() : opts.hour;
    var nowMs = (opts.nowMs == null) ? Date.now() : opts.nowMs;
    var ctx = { cat: cat, brand: brand, amount: amount, hour: hour, nowMs: nowMs };
    var owned = opts.owned || [];
    var effectiveScope = owned.length === 0 ? 'all' : (opts.scope === 'all' ? 'all' : 'mine');

    var evaluated = [];
    CARDS.forEach(function (card) {
      var list = evaluateCard(card, ctx);
      if (!list || !list.length) return;
      list.forEach(function (m) {
        m.cardId = card.id;
        m.cardName = card.name;
        m.cardShort = card.short;
        m.issuer = card.issuer;
        m.tier = card.tier;
        m.owned = owned.indexOf(card.id) >= 0;
        evaluated.push(m);
      });
    });

    var ownedCalc = evaluated.filter(function (m) { return m.owned && m.type === 'calc'; }).sort(byEstDesc);
    var unownedCalc = evaluated.filter(function (m) { return !m.owned && m.type === 'calc'; }).sort(byEstDesc);

    // 보여줄 매치: 내 카드 → (모든 카드 모드일 때) 모든 카드
    var display = evaluated.filter(function (m) { return effectiveScope === 'all' || m.owned; });

    // 한 카드에 calc + guide가 함께 있으면(예: 기본 적립 + 진행 중 이벤트) calc를 먼저, guide는 hintPct 높은 순
    function rank(a) {
      if (a.owned && a.type === 'calc') return 5;
      if (a.owned && a.type !== 'calc') return 4;
      if (!a.owned && a.type === 'calc') return 3;
      return 2;
    }
    display.sort(function (a, b) {
      var ra = rank(a), rb = rank(b);
      if (ra !== rb) return rb - ra;
      if (a.type === 'calc' && b.type === 'calc') {
        var wa = a.estWon != null ? a.estWon : -1, wb = b.estWon != null ? b.estWon : -1;
        if (wa !== wb) return wb - wa;
      }
      var ha = a.hintPct != null ? a.hintPct : -1;
      var hb = b.hintPct != null ? b.hintPct : -1;
      if (ha !== hb) return hb - ha;
      return (b.estWon || 0) - (a.estWon || 0);
    });

    var anyGuide = display.filter(function (m) { return m.type !== 'calc'; });
    anyGuide.sort(function (a, b) {
      var ra = a.ratePct != null ? a.ratePct : (a.hintPct != null ? a.hintPct : -1);
      var rb = b.ratePct != null ? b.ratePct : (b.hintPct != null ? b.hintPct : -1);
      return rb - ra;
    });

    var badge;
    if (ownedCalc.length) badge = badgeFromMatch(ownedCalc[0]);
    else if (effectiveScope === 'all' && unownedCalc.length) badge = badgeFromMatch(unownedCalc[0]);
    else if (anyGuide.length) badge = badgeFromMatch(anyGuide[0]);
    else badge = { kind: 'none', ratePct: null, estWon: null, label: '' };

    return {
      cat: cat,
      catLabel: CATEGORY[cat].label,
      brand: brand,
      matches: display,
      ownedCalcCount: ownedCalc.length,
      badge: badge,
      effectiveScope: effectiveScope
    };
  }

  function rankBadge(b) {
    if (!b) return 0;
    if (b.kind === 'owned') return 3;
    if (b.kind === 'unowned') return 2;
    if (b.kind === 'guide') return 1;
    return 0;
  }

  function sortEvaluated(list, sortKey) {
    var arr = (list || []).slice();
    if (sortKey === 'distance') {
      arr.sort(function (a, b) { return a.distanceM - b.distanceM; });
      return arr;
    }
    arr.sort(function (a, b) {
      var A = a.badge || {}, B = b.badge || {};
      var ra = rankBadge(A), rb = rankBadge(B);
      if (ra !== rb) return rb - ra;
      if (sortKey === 'rate') {
        var ar = A.ratePct != null ? A.ratePct : -1;
        var br = B.ratePct != null ? B.ratePct : -1;
        if (ar !== br) return br - ar;
        var ae = A.estWon != null ? A.estWon : -1;
        var be = B.estWon != null ? B.estWon : -1;
        if (ae !== be) return be - ae;
        return a.distanceM - b.distanceM;
      }
      // 'saving' (혜택 큰 순)
      var as = A.estWon != null ? A.estWon : -1;
      var bs = B.estWon != null ? B.estWon : -1;
      if (as !== bs) return bs - as;
      var ar2 = A.ratePct != null ? A.ratePct : -1;
      var br2 = B.ratePct != null ? B.ratePct : -1;
      if (ar2 !== br2) return br2 - ar2;
      return a.distanceM - b.distanceM;
    });
    return arr;
  }

  global.AKKIM_CARDS = {
    CHECKED_AT: CHECKED_AT,
    DEFAULT_SELECTED: DEFAULT_SELECTED,
    CATEGORY: CATEGORY,
    CATEGORY_CHIPS: CATEGORY_CHIPS,
    CATEGORY_CODES: CATEGORY_CODES,
    CODE_TO_CAT: CODE_TO_CAT,
    ISSUERS: ISSUERS,
    CARDS: CARDS,
    categoryOf: categoryOf,
    brandOf: brandOf,
    evaluateCard: evaluateCard,
    evaluatePlace: evaluatePlace,
    sortEvaluated: sortEvaluated
  };
})(typeof window !== 'undefined' ? window : globalThis);
