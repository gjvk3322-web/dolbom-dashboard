/* iolog.js — 돌봄매트 스케줄러 📦 입출고 탭 (부산·경기 공용)
   차에 실은(출고) / 창고로 내린(입고) 자재를 시각 스탬프 사진과 함께 기록
   저장: Apps Script IoLog.gs(입출고기록 시트 + 드라이브 '입출고사진' 폴더) ← 원본, Firebase io_logs/{bs|gg} ← 앱 실시간 목록
   로드: scheduler.html / scheduler-gg.html 맨 아래 guide.js 다음 <script src="./iolog.js?v=..."> (코드 수정 시 v 값도 변경)
   v2026.11.18a 사진 '갤러리에서 선택' 추가 — 일부 안드로이드 폰은 capture(카메라 직행) 시 메모리 부족으로 브라우저가 리로드돼 화면이 초기화됨.
     [카메라 촬영]/[갤러리에서 선택] 두 버튼. 갤러리 사진은 파일 시각(lastModified)으로 photoGap 기록 → 30분 넘으면 관리자 목록에 '사진 N분 전' 태그(기존 로직)
   v11 (2026-09-17k) 별도 📦 탭을 없애고 🚗 차량 탭(p-fair) 맨 위에 붙임 — 하단 탭 5개. 차량 탭을 열면(sw('fair')) 갱신·첫 도움말·재전송.
     p-fair가 없는 페이지에서는 예전처럼 별도 탭을 만듦

   v2 (2026-09-17)
   · 입력 단위를 박스+낱장 → 장(枚)으로 통일 (재고조사와 동일). 박스째면 [+박스] 버튼으로 12/4/6장(10T 24/8장)씩 더함.
     시트로 보내는 형식(cBox/cEa/cQty…)은 그대로 — 장수를 박스+낱장으로 나눠서 채우므로 IoLog.gs 수정 불필요
   · 🚚 차량별 매트 현황: 지난 실사(Firebase inventory) + 출고 − 입고 − 시공보고 판매갯수(스케줄 J.sold) = 차에 있어야 할 장수,
     실사가 2번 이상이면 직전 구간 실사 vs 예상 차이(팀별 로스)까지 표시. 10T도 같은 값에 받으므로 판매갯수에 포함 → 전부 한 묶음으로 계산
   · 첫 사용 시 1회 도움말(? 버튼으로 다시 열람), 상단 설명 문단 제거
   v3 (2026-09-17c) 대장 피드백 반영: 버튼 부제·[+박스]·'왜 하나요' 제거(장수만 입력), 제출 후 공유 화면은 그날 전체를 차량별로,
     목록도 오늘 먼저·차량별 묶음·지난 날은 접힘, 차량별 현황은 한 줄(누르면 상세), 시공→차량 매칭에 사수 폴백
   v5 (2026-09-17e) 목적 재정의(대장): 차에 싣고 나가서 판 만큼 빼고 나머지를 거짓 없이 가져왔는지 → 하루 단위 대조
     · 차량 카드 = 오늘 [출고 − 입고 − 시공보고 판매갯수] 판정(딱 맞음 / +N장 안 돌아옴 / 차 재고 사용 / 미보고 / 입고 전), 직원 폰은 내 차량(마지막 기록 차량)만, 당번 모드는 전 차량
     · 실사 구간 누적(있어야 할 장수)은 펼쳤을 때만. 날짜 묶음·공유 화면의 차량 머리에도 그날 대조 줄. 공유 화면 사진 확대, 제품 줄 두 줄
   v6 (2026-09-17f) 대조를 제품별로도 — 22T 싣고 17T 내리면 총합은 맞아도 '제품 불일치'로 잡힘 (시공 제품은 스케줄 제품 칸 코드로 매칭). 취소된 기록은 접어서 표시
   v7 (2026-09-17g) 안 맞는 날 사유 입력 — 판정이 안 돌아옴/차 재고 사용/제품 불일치면 [사유] 버튼, 선택지+메모를 Firebase io_recon/{bs|gg}/{날짜}/{차량}에 저장,
     카드·그날 기록·공유 스크린샷·텍스트 복사에 "사유: …"로 표시 (시트에는 아직 안 감 — IoLog.gs에 ioReason 액션 추가 필요)
   v8 (2026-09-17h) 작업일 기준 — 출고·입고가 저녁에 사무실에서 한 번에 이뤄지므로(내린 것 입고 + 내일 것 출고) 기록마다 '작업일(wdate)'을 붙임.
     출고 기본값: 15시 이후면 내일(일요일 건너뜀), 입고 기본값: 10시 전이면 어제. 목록·대조·공유 화면은 전부 작업일로 묶고,
     오늘 대조 = 작업일이 오늘인 출고 − 작업일이 오늘인 입고 − 오늘 시공보고. 옛 기록(wdate 없음)은 기록 날짜를 작업일로 봄
   v9 (2026-09-17i) 작업일 선택 UI 제거 — 직원은 출고/입고만 누르고, 작업일은 시각으로 자동(15시 이후 출고=내일, 10시 전 입고=어제).
     자동값이 오늘이 아닐 때만 한 줄 안내, 맨 아래 '지연 입력' 링크로만 날짜 변경. 사유는 Apps Script(ioReason)로도 전송 → '입출고사유' 시트
   v10 (2026-09-17j) 🔥 긴급 수정 — 실사 불러오는 중에 renderList가 두 번 불리면(io_logs·io_recon 콜백) loadInventory가 '이미 끝난 약속'을 돌려줘
     renderList→loadInventory→renderList… 마이크로태스크 무한 루프 → 스케줄러 전체가 멈춤(클릭 불가·시트 로딩 정지). 같은 진행 중 약속을 돌려주고
     한 번만 대기하도록 고침 + renderList 과다 호출 차단기 추가

   v12 (2026-09-19) 대장 요청 4가지
   · 입고 ↔ 출고 위치 교체 (시작 버튼·작성 화면 세그먼트 모두 입고가 왼쪽 — 실제 순서가 입고 → 출고)
   · 작성 화면을 3단계로: [📷 사진 | 🚚 차량 | 📦 제품] 세그먼트 하나만 보이고 나머지는 접힘.
     탭 라벨에 상태 배지(✓ 촬영 완료 / 6771 / 62장), 사진 찍으면 차량(이미 선택돼 있으면 제품)으로 자동 이동, 차량 고르면 제품으로 자동 이동.
     담당은 차량 단계, 메모·지연 입력은 제품 단계로 이동. 제출 때 안 채운 단계가 있으면 그 단계로 자동 전환
   · 🔴 작성 중 임시 저장(draft) 신설 — 지금까지는 폼이 메모리(F·P)에만 있어서 앱 전환·화면 꺼짐으로 페이지가 리로드되면 사진·장수가 통째로 날아갔음.
     구분(입고/출고)별로 따로 저장: 텍스트는 localStorage(io_draft_{지역}_{구분}), 사진은 IndexedDB(dolbom_io/kv, 용량 때문에 localStorage 불가).
     내용이 있을 때만 저장하므로 빈 폼이 기존 임시저장을 덮지 않음. 다시 열면 [이어쓰기 / 새로 시작]을 물어보고(자동 복원 아님 — 오조사 방지),
     제출 성공·'새로 시작' 시 삭제, 날짜가 바뀐 임시저장은 자동 폐기. ✕ 닫기는 이제 지우지 않고 임시 저장
   · 공유 화면에 다음 작업일 출고를 사진·내역까지 전부 표시 — 저녁엔 입고(작업일=오늘)와 출고(작업일=내일)가 다른 날짜로 묶여서
     예전엔 출고가 요약 한 줄로만 나왔음. 이제 입고 사진 + 출고 사진이 한 화면에 → 스크린샷 1장으로 단톡방 보고 가능.
     [내 차량 / 전체] 토글 추가(기본 내 차량 — 남의 기록 없이 본인 것만)

   v13 (2026-09-20) 대장 요청 — 작성 화면을 한눈에 보이게 + 박스 환산 실수 방지
   · 시작 버튼·작성 화면 세그먼트 문구를 '사무실로 입고 / 차로 출고'로, 버튼 높이와 '📦 입출고' 제목을 줄임
   · 단계 순서를 [🚚 차량 | 📷 사진 | 📦 제품]으로. 탭은 항상 한 줄(완료하면 '✓ 6771' / '✓' / '✓ 90장'이 이름 옆에 붙음).
     차량이 이미 잡혀 있으면 사진 단계부터 열림, 차량 고르면 사진으로, 사진 찍으면 제품으로 자동 이동
   · '아침 입고는 어제…' 안내 칸과 맨 아래 '지난 날짜 것을 지금 기록(지연 입력)' 링크 제거.
     작업일이 오늘이 아닐 때는 제목 옆에 작게 'M/D (요일) 것'으로만 표시 (세로 공간 0)
   · 제품 카드: 라벨을 '제품 #1'로 올리고 카드 안 '제품 1' 머리줄 삭제. 색상 칩 글씨를 줄여 1M 매트를 한 줄로 —
     순서는 17T 모던 · 22T 모던 │ 17T 베이지 · 22T 베이지 (칩 배치만 CHIP_ROWS로 따로 둠. 합계 줄 등은 PRODUCTS=재고표 순서 그대로)
   · 🔴 수량 입력을 [박스] + [장(낱장)] 두 칸으로 — 직원이 박스를 장으로 직접 환산하다 틀리는 걸 막음.
     줄마다 '= N장', 카드 아래 합계 자동 계산(박스당 500 12 / 1M 22T 4 / 1M 17T 6, 10T는 24 / 8). 색상을 고르기 전 박스 수는 '색상?'으로 표시.
     폼 항목은 {product, cB,c, sB,s, kB,k, tB,t} (cB=박스, c=낱장). 옛 임시저장(c…=장수)은 낱장으로 읽혀 합계가 그대로.
     시트 전송 형식(cBox/cEa/cQty…)은 그대로 — 이제 박스·낱장은 입력한 그대로, Qty는 환산 장수. IoLog.gs 수정 불필요

   v14 (2026-09-20b) 📊 입출고 취합(관리자용) 진입점만 추가 — 모바일 입력·저장 형식·대조 계산은 그대로
   · 당번 모드(🔑)일 때만 '📦 입출고' 제목 옆에 [📊 취합] 버튼. 누르면 ioadmin.js를 그때 불러옴(직원 폰은 평소에 안 받음, 캐시 값은 IO_VER를 따라감)
   · ioadmin.js가 쓰도록 window.__io 로 상수·헬퍼를 읽기 전용으로 내보냄. 당번 모드를 켜고 끌 때 목록을 다시 그려 버튼이 바로 뜨고 사라지게 함
   · 주소 끝이 #ioadmin=날짜 면(취합 화면의 부산↔경기 토글로 넘어온 경우) 그 날짜의 취합 화면을 바로 엶

   v15 (2026-09-20c) 🎨 입출고 섹션 전체를 새 디자인(카드형·차분한 색)으로 교체 — 저장 형식·사진 스탬프·임시저장·전송 대기·대조·공유·취소는 그대로
   · 섹션 머리: [현장 입력 | 입출고 취합] 탭(취합은 당번 모드에서만), 시작 버튼은 두 장의 카드(사무실로 입고 / 차로 출고)
   · 작성 화면: 3단계 탭을 없애고 한 화면에 — 내 차량(선택 상자)·담당 → 입고/출고 → 작업일 → 제품과 수량(제품 선택 상자 + 부위별 박스·낱장·합계 표) → 적재 사진 → 메모
     아래 고정 바에 '○개 제품 · 합계 N장' + [입력 내용 확인] → 최종 확인 화면(N장, 차에 싣는 게 맞나요?) → 제출 → 완료 화면(그날 기록 화면 보기 / 이어서 반대쪽 기록)
   · 작업일은 기존 선택지(출고: 오늘·내일 / 입고: 어제·오늘) 안에서만 고를 수 있게 다시 보이게 함 — 자동 기본값은 그대로(15시 이후 출고=내일, 10시 전 입고=어제), 지난 날짜 자유 입력은 여전히 없음

   v16 (2026-09-20d) 📦 입출고가 독립 탭(예전 '차량' 탭 자리)으로 · '현장 입력'과 '입출고 취합'을 한 화면으로 합침
   · 화면(팀 카드·제품별 합계·원본 내역·엑셀 복사·월별 합계)은 ioadmin.js가 #ioView 안에 바로 그림 → 이 파일의 renderList()는 그쪽으로 넘기기만 함. ioadmin.js는 시작할 때 바로 불러옴
   · 팀 카드를 누르면 그 차량으로 [차로 출고 기록]·[사무실로 입고 기록] → ioOpen(type, 차량번호)로 차량이 미리 골라진 작성 화면
   · 작성·최종 확인·제출·임시저장·전송 대기·사진 스탬프·취소·사유·그날 기록 화면(공유)은 그대로. 예전 목록/차량별 현황 그리기 코드는 호출만 안 함(남겨 둠)

   v17 (2026-09-20e) 화면 정리
   · 작성 화면: [차로 출고]를 왼쪽(시작점), [사무실로 입고]를 오른쪽으로. 작업일 고르는 줄을 다시 없앰(시각으로 자동: 15시 이후 출고=내일, 10시 전 입고=어제 — v9~v13과 같음)
   · '○/○ (요일) 쓸 것 · 미리 실음', '○/○ 것', 최종 확인의 작업일 줄처럼 '어느 날 쓸 것인지' 알려주는 문구를 화면·공유 텍스트에서 뺌(기록 자체의 작업일·집계 방식은 그대로)
   v26 (2026-09-20n) '오늘 쓸 걸 오늘 싣는 일은 없다' → 출고 화면의 선택 줄을 직원에게는 아예 안 보임. 출고 = 항상 다음 시공일 것. (당번 모드에서만 [오늘 쓸 것] 선택이 보임 — 깜빡하고 당일에 늦게 찍는 경우 바로잡는 용도)
     다 써서 남은 게 없는 날(출고 − 시공보고 = 0)은 입고 기록이 없어도 '딱 맞음'으로 판정(0장 입고는 기록할 수 없으므로)
   v25 (2026-09-20m) 쉽게: 출고의 시각 규칙(15시)·일정 추측을 전부 없앰 — 출고는 언제 찍든 기본이 '미리 싣기(다음 시공일 것)', 오늘 쓸 걸 싣는 경우만 직원이 [오늘 쓸 것]을 누름. 선택 줄은 출고 화면에 항상 같은 모양으로 보임.
     입고는 그대로 '방금 끝난 시공의 남은 것'(10시 전에 내리면 직전 시공일 것)
   v23 (2026-09-20k) 다음 시공일 것을 '전날 오후'에 미리 싣는 운영에 맞춤 — 15시 전에 찍는 출고만 [오늘 시공 것 | ○/○ 시공 것 · 미리 싣기] 선택이 보임(15시 이후는 지금처럼 자동으로 다음 시공일).
     15시 전 기본값은 추측: 오늘 그 차량 시공이 없거나, 12시 이후인데 오후 시공이 없으면 '미리 싣기', 아니면 '오늘 시공 것'. 직원이 누르면 그 선택이 우선
   v32 (2026-10-01v) 기록 수정 — 그 작업일에 이미 남긴 출고/반납이 있으면 카드의 [출고]/[반납]이 빈 폼 대신 그 기록을 채워서 열고, 저장하면 그 기록을 고침(Firebase 즉시, 카드·로스 바로 반영).
     기존 사진은 유지(다시 촬영 가능), [따로 추가]로 같은 날 새 기록, [이 기록 취소]. 본인 기록(같은 폰)은 작업일 다음 날까지, 그 뒤엔 당번 모드(취소도 같은 규칙으로 — 예전 30분 제한 대체).
     시트엔 ioEdit 액션으로 보내는데 IoLog.gs가 ioPing에 ioEdit:true 를 돌려줄 때만 전송(그 전엔 '시트 반영 대기'로 둠 — 모르는 액션이 새 행으로 들어가는 사고 방지). 고친 횟수·원래 값은 기록에 hist로 남고 보고 화면에 '수정 N회 · 원래 M장'
   v18 (2026-09-20f) 제출하면 그 기록이 들어간 날짜의 카드로 화면이 따라감 — 15시 이후 출고는 다음 영업일 카드에 들어가서, 오늘 카드만 보면 '출고가 안 된 것'처럼 보이던 문제 */
(function(){
'use strict';
const IO_VER='2026.12.19b';
const IO_BETA=/\/beta\//.test(location.pathname); // 🧪 베타: my.dolbommat.com/beta/… 에서 열면 Firebase는 *_beta 노드, 시트·드라이브 전송 없음, 대기함도 분리 — 실데이터 안 건드림
const RK=/scheduler-gg/i.test(location.pathname)?'gg':'bs';
const RN=RK==='gg'?'경기':'부산';
const NODE=(IO_BETA?'io_logs_beta/':'io_logs/')+RK;
const OWN_MIN=30;         // 본인 기록 취소 가능 시간(분) — 지나면 당번 모드에서만
const DAYS=45;            // Firebase에서 불러오는 기록 기간(일) — 차량별 현황·상단 경고(최근 30일)·이월 계산용. 14일이었을 땐 2주 지난 출고가 안 보여 '출고 기록 없이 반납' 가짜 경고가 뜸 (2026-10-21)
const LIST_DAYS=7;        // 목록에 펼쳐 보이는 기간(일)
const MAX_PX=1280;        // 업로드 사진 긴 변(px)
const JPG_Q=0.76;
const LATE_MIN=30;        // 사진 시각과 제출 시각 차이 경고(분)

// 재고표 순서. per=박스당 장수, per10=10T 박스당 장수. pid/col = 재고조사(Firebase inventory) 키 매칭용
// g = 제품 선택 목록의 묶음 제목 — 묶음이 바뀌는 곳에 구분선이 생김 (2026-12-19: 1M을 22T·17T로 나눔)
const PRODUCTS=[
  {k:'500 모던',    g:'500매트', c:'모던',   per:12, per10:24, cls:'modern', pid:'500',     col:'모던'},
  {k:'500 마블',    g:'500매트', c:'마블',   per:12, per10:24, cls:'marble', pid:'500',     col:'마블'},
  {k:'500 코튼',    g:'500매트', c:'코튼',   per:12, per10:24, cls:'cotton', pid:'500',     col:'코튼'},
  {k:'1M 22T 모던', g:'1M 매트 22T', c:'22T 모던',   per:4,  per10:8,  cls:'modern', pid:'1000_22', col:'모던'},
  {k:'1M 22T 베이지',g:'1M 매트 22T',c:'22T 베이지', per:4,  per10:8,  cls:'beige',  pid:'1000_22', col:'베이지'},
  {k:'1M 22T PU화이트',g:'1M 매트 22T',c:'22T PU화이트',per:4, per10:8,  cls:'pu',     pid:'1000_22', col:'PU화이트'},   // 2026-12-19 PU 시그니처 화이트 (스케줄 코드 PU화이트1m22)
  {k:'1M 17T 모던', g:'1M 매트 17T', c:'17T 모던',   per:6,  per10:8,  cls:'modern', pid:'1000_17', col:'모던'},
  {k:'1M 17T 베이지',g:'1M 매트 17T',c:'17T 베이지', per:6,  per10:8,  cls:'beige',  pid:'1000_17', col:'베이지'},
  {k:'1M 17T 논슬립애견',g:'1M 매트 17T',c:'17T 논슬립애견',per:6,per10:8, cls:'dog',    pid:'1000_17', col:'논슬립애견'}  // 2026-12-19 논슬립 애견매트 (스케줄 코드 논슬립애견1m17 · 1박스 6장)
];
const PART=[{k:'c',n:'센터'},{k:'s',n:'사이드'},{k:'k',n:'코너'},{k:'t',n:'10T'}];
const REASONS=['현장 절단·파손','고객 무상 추가','시공보고 수정 필요','입력 실수','차에 남김','기타'];
const TYPE={out:{n:'출고',btn:'출고',sub:'창고 → 차',ico:'🚚'},in:{n:'반납',btn:'반납',sub:'차 → 창고',ico:'↩️'}}; // v28: 순환 모델 용어 — 출고(차에 싣기) / 반납(남은 것 사무실에) // btn=시작 버튼·작성 화면 세그먼트 문구, sub는 사진 스탬프 띠에만 씀
// 제품 선택 칩 배치 (v13) — PRODUCTS(재고표 순서)와 별개로 화면 배치만. 1M은 색상끼리 묶어 17T → 22T, 모던 묶음과 베이지 묶음 사이를 한 칸 띄움
const CHIP_ROWS=[
  {g:'500매트',sets:[['500 모던','500 마블','500 코튼']]},
  {g:'1M 매트',sets:[['1M 17T 모던','1M 22T 모던'],['1M 17T 베이지','1M 22T 베이지']]}
];

/* ---------- 유틸 ---------- */
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const num=v=>{const x=parseInt(String(v||'').replace(/[^0-9]/g,''),10);return isNaN(x)?0:Math.min(x,9999)};
const DOWK=['일','월','화','수','목','금','토'];
function kst(d){const t=d instanceof Date?d:new Date(d);return new Date(t.getTime()+(9*60+t.getTimezoneOffset())*60000)}
function pad(n){return String(n).padStart(2,'0')}
function kstDate(offDays,base){const k=kst(base||new Date());if(offDays)k.setDate(k.getDate()+offDays);return k.getFullYear()+'-'+pad(k.getMonth()+1)+'-'+pad(k.getDate())}
function kstDT(base){const k=kst(base||new Date());return kstDate(0,base)+' '+pad(k.getHours())+':'+pad(k.getMinutes())+':'+pad(k.getSeconds())}
function dowOf(ds){const p=ds.split('-');return DOWK[new Date(+p[0],+p[1]-1,+p[2]).getDay()]}
function fmtD(ds){const p=ds.split('-');return (+p[1])+'/'+(+p[2])+' ('+dowOf(ds)+')'}
function fmtMD(ds){const p=String(ds||'').split('-');return p.length===3?(+p[1])+'/'+(+p[2]):String(ds||'')}
function hm(dt){return String(dt||'').slice(11,16)}
function wd(r){return (r&&(r.wdate||r.date))||''} // 기록의 작업일 (옛 기록은 기록 날짜)
function nextWorkDay(ds){let d=addDays(ds,1);if(dowOf(d)==='일')d=addDays(d,1);return d} // 일요일만 고정 휴무
function prevWorkDay(ds){let d=addDays(ds,-1);if(dowOf(d)==='일')d=addDays(d,-1);return d}
function wdOpts(type){ // 작업일 선택지 [[날짜,라벨],…]와 기본값 — 출고: 오늘/내일(15시 이후 기본 내일), 입고: 어제/오늘(10시 전 기본 어제)
  const today=kstDate(0);const h=kst(new Date()).getHours();
  if(type==='in'){const y=prevWorkDay(today);return {opts:[[y,'어제'],[today,'오늘']],def:h<10?y:today}}
  const n=nextWorkDay(today);return {opts:[[today,'오늘'],[n,'내일']],def:h>=15?n:today};
}
function outAmbiguous(){return true} // v25: 출고 화면의 [미리 싣기 | 오늘 쓸 것] 줄은 항상 보임 (시각에 따라 나타났다 사라지지 않게)
function wdDefault(type,plate){ // v25: 출고 = 언제 찍든 기본은 다음 시공일 것(미리 싣기). 입고 = 시각 규칙 그대로(10시 전이면 직전 시공일)
  const w=wdOpts(type);return type==='out'?w.opts[1][0]:w.def;
}
function addDays(ds,n){const q=String(ds).split('-');const d=new Date(Date.UTC(+q[0],+q[1]-1,+q[2]+n));return d.toISOString().slice(0,10)}
function prod(k){return PRODUCTS.find(p=>p.k===k)}
function normPlate(p){return String(p||'').replace(/\s/g,'')}
function ioToast(msg,err){
  const t=$('toast');if(!t){alert(msg);return}
  t.textContent=msg;t.className='toast toast-ok';t.style.display='block';
  t.style.background=err?'rgba(255,69,58,.92)':'';t.style.color=err?'#fff':'';
  clearTimeout(ioToast._t);ioToast._t=setTimeout(()=>{t.style.display='none';t.style.background='';t.style.color=''},2600);
}
function devId(){let d=localStorage.getItem('io_dev');if(!d){d=Math.random().toString(36).slice(2,10);localStorage.setItem('io_dev',d)}return d}
function vehicles(){try{return (typeof VEHICLES==='object'&&VEHICLES)?VEHICLES:{}}catch(e){return {}}}
function employees(){try{return Array.isArray(E)?E.filter(Boolean):[]}catch(e){return []}}
function jobs(){try{return Array.isArray(J)?J:[]}catch(e){return []}}
function assignOf(id){try{const a=A&&A[id];return Array.isArray(a)?a.map(n=>String(n||'').trim()).filter(Boolean):[]}catch(e){return []}} // 스케줄러 앱 안의 배정(Firebase assignments)
// v37: 시공 → 팀·차량은 스케줄 탭 팀 카드와 똑같은 규칙으로 (2026-10-04, 입출고와 스케줄 화면이 달라 보이던 문제)
//  · 팀 = 앱 배정(A)에서 그날 휴무자를 뺀 멤버, 팀설정 순서(첫 사람 = 사수)
//  · 차량 = 직접 고른 차(VOV) → 그 날짜 그 팀의 첫 시공 행에 적힌 시트 차량 칸 → 사수의 차(팀설정)  ← 스케줄 탭 카드의 🚗 선택이 보여주는 값 그대로
//  시트의 차량·사수 칸(K·L·M열)은 당번이 바꾼 뒤 저장이 실패(🔴실패)하면 옛 값이 남아서, 그걸 기준으로 하면 스케줄 탭과 어긋남
function crewOf(j){ // 그 건의 팀원 (앱 배정 − 휴무, 팀설정 순서). 배정 없으면 []
  try{const t=assignOf(j&&j.id);if(!t.length)return [];
    const off=new Set(Array.isArray(j.doff)?j.doff:[]);const mem=t.filter(n=>!off.has(n));if(!mem.length)return [];
    const T=(typeof teams!=='undefined'&&Array.isArray(teams))?teams:[];
    return mem.slice().sort((a,b)=>{const ti=T.findIndex(tt=>Array.isArray(tt)&&tt.includes(a)&&tt.includes(b));if(ti>=0)return T[ti].indexOf(a)-T[ti].indexOf(b);return 0});
  }catch(e){return []}
}
let _vm={at:0,sig:'',m:null};
function vehicleMap(){ // {시공id: 차량} — 스케줄 탭 팀 카드 규칙. 2초 캐시 (순환 계산이 시공마다 부르므로)
  const now=Date.now();if(_vm.m&&now-_vm.at<2000)return _vm.m;
  const m={};
  try{
    const V=vehicles();const plates=Object.keys(V);const carOf=n=>plates.find(p=>String(V[p]||'').trim()===n)||'';
    const g={};
    jobs().forEach(j=>{
      if(!j||!j.id||j.offOnly||!j.addr||!String(j.addr).trim())return; // 스케줄 탭 realJobs와 같은 조건
      const team=crewOf(j);if(!team.length)return;
      const k=j.date+'|'+team.slice().sort().join('+');
      if(!g[k])g[k]={team,first:j,jobs:[]};
      g[k].jobs.push(j);
    });
    const O=(typeof VOV!=='undefined'&&VOV&&typeof VOV==='object')?VOV:{}; // 스케줄러 v2026.10.04.107+: 팀 카드 🚗로 직접 고른 차량 (시공별)
    Object.keys(g).forEach(k=>{const x=g[k];const cp=String(O[x.first.id]||'').trim()||String(x.first.vehicle||'').trim()||carOf(x.team[0]);x.jobs.forEach(j=>{m[j.id]=cp})});
  }catch(e){}
  _vm={at:now,m};return m;
}
function vehicleOf(j){ // 이 시공이 가는 차량: 앱 배정이 있으면 팀 카드 규칙, 없으면(미배정·옛 건) 시트 차량 칸
  if(!j)return '';const m=vehicleMap();if(j.id&&Object.prototype.hasOwnProperty.call(m,j.id))return m[j.id];
  return String(j.vehicle||'').trim();
}
function admin(){try{return !!isAdmin}catch(e){return false}}
function defaultCrew(p,date){try{if(window.ioCycle&&ioCycle.crewFor){const c=ioCycle.crewFor(p,date||kstDate(0));if(c&&c.length)return c}}catch(e){}const o=vehicles()[p]||'';return o?[o,partnerOf(o)].filter(Boolean):[]} // v30: 그 작업일에 이 차량으로 잡힌 스케줄의 사수·부사수 (카드 [수정]으로 고친 값 우선) > 팀설정 짝
function applyCrew(){if(!F||!F.vehicle||F.custom||F.crewTouched)return;const c=defaultCrew(F.vehicle,F.wdate);F.worker=c[0]||'';F.crew2=c[1]||''} // 작업일·차량이 바뀌면 담당도 그날 스케줄로 (직접 고친 뒤엔 그대로)
function partnerOf(name){try{const t=(Array.isArray(teams)?teams:[]).find(t=>Array.isArray(t)&&t.indexOf(name)>=0);return t?(t.filter(m=>m&&m!==name)[0]||''):''}catch(e){return ''}} // 팀설정에서 같은 팀 나머지 한 명 (v27)
function apiUrl(){try{return SHEET_REPORT_URL}catch(e){return ''}}

/* ---------- CSS ---------- */
const CSS=`
.nav a{white-space:nowrap;padding-left:2px;padding-right:2px;letter-spacing:-.2px;overflow:hidden}
#p-io{padding-bottom:40px}
.io-sep{height:1px;background:var(--border);margin:22px 0 14px}
.io-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0 0}
.io-hd h2{font-size:15px;font-weight:900;letter-spacing:-.3px;min-width:0;text-align:left}
.io-hd .r{display:flex;align-items:center;gap:6px}
.io-hd .r span{font-size:11px;color:var(--dim);font-weight:700}
.io-adm{padding:5px 10px;border-radius:8px;border:1px solid rgba(90,200,250,.35);background:rgba(90,200,250,.1);color:var(--blue);font-size:12px;font-weight:800;font-family:var(--font);cursor:pointer;white-space:nowrap;-webkit-tap-highlight-color:transparent}
.io-q{width:26px;height:26px;border-radius:50%;border:1px solid var(--border);background:var(--card);color:var(--sub);font-weight:900;font-size:12px;padding:0;cursor:pointer;font-family:var(--font);-webkit-tap-highlight-color:transparent}
.io-start{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0 6px}
.io-start button{padding:10px 6px;border-radius:13px;border:none;font-family:var(--font);cursor:pointer;text-align:center;-webkit-tap-highlight-color:transparent;transition:transform .1s}
.io-start button:active{transform:scale(.97)}
.io-start .out{background:var(--green);color:#03170a}
.io-start .in{background:var(--cyan);color:#001b24}
.io-start b{display:block;font-size:15px;font-weight:900;letter-spacing:-.4px;white-space:nowrap}
.io-status{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:12px;font-size:12px;font-weight:700;margin:8px 0}
.io-status.wait{background:rgba(255,214,10,.1);color:var(--yellow)}
.io-status.err{background:rgba(255,69,58,.12);color:var(--red)}
.io-status button{padding:7px 12px;border-radius:9px;border:none;background:rgba(255,255,255,.12);color:inherit;font-family:var(--font);font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap}
/* 차량별 현황 */
.io-led{background:var(--card);border-radius:14px;padding:4px 12px 2px;margin-top:12px}
.io-led-hd{display:flex;align-items:center;justify-content:space-between;padding:8px 0 6px}
.io-led-hd b{font-size:13px;font-weight:900}
.io-led-hd small{font-size:10.5px;color:var(--dim);font-weight:600;margin-left:6px}
.io-led-hd button{background:none;border:none;color:var(--dim);font-size:11px;font-family:var(--font);cursor:pointer;padding:4px 6px;font-weight:700}
.io-veh{padding:10px 0;border-top:1px solid var(--border);cursor:pointer;-webkit-tap-highlight-color:transparent}
.io-veh-l1{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.io-veh-l1 .p{font-size:14px;font-weight:900;white-space:nowrap}
.io-veh-l1 .p small{font-size:12px;color:var(--sub);font-weight:600;margin-left:4px}
.io-veh-l1 .e{font-size:11px;color:var(--dim);font-weight:700;white-space:nowrap;text-align:right}
.io-veh-l1 .e b{font-size:17px;font-weight:900;color:var(--text);margin-left:4px}
.io-veh-l1 .e b.neg{color:var(--red)}
.io-veh-eq{font-size:12px;color:var(--sub);margin-top:4px;line-height:1.5}
.io-veh-eq b{color:var(--text);font-weight:800}
.io-veh-eq .warn{color:var(--orange);font-weight:700}
.io-veh-l2{display:none;font-size:11px;color:var(--dim);margin-top:5px;line-height:1.55}
.io-veh-l2 b{color:var(--sub);font-weight:700}
.io-veh.open .io-veh-l2{display:block}
.io-veh-l2 b{color:var(--sub);font-weight:700}
.io-veh-l2 .warn{color:var(--orange);font-weight:700}
.io-veh-diff{display:inline-block;padding:2px 7px;border-radius:6px;font-size:10.5px;font-weight:800;margin-right:6px;vertical-align:1px}
.io-veh-diff.ok{background:rgba(48,209,88,.12);color:var(--green)}
.io-veh-diff.plus{background:rgba(255,69,58,.12);color:var(--red)}
.io-veh-diff.minus{background:rgba(90,200,250,.12);color:var(--blue)}
.io-veh-diff.warn{background:rgba(255,159,10,.14);color:var(--orange)}
.io-veh-diff.dim{background:rgba(255,255,255,.06);color:var(--dim)}
.io-veh-diff.big{font-size:12px;padding:4px 9px;margin:0}
.io-rc-prod{font-size:11px;color:var(--dim);margin-top:2px;line-height:1.5}
.io-rc-prod .plus{color:var(--red);font-weight:700}.io-rc-prod .minus{color:var(--blue);font-weight:700}
.io-void-fold{font-size:11px;color:var(--dim);padding:2px 2px 8px;cursor:pointer}
.io-rbtn{display:inline-block;margin-left:6px;padding:3px 8px;border-radius:6px;border:1px solid rgba(255,159,10,.5);background:transparent;color:var(--orange);font-size:11px;font-weight:800;font-family:var(--font);cursor:pointer;vertical-align:1px}
.io-rc-reason{font-size:11.5px;color:var(--sub);margin-top:3px}
.io-rc-reason b{color:var(--text);font-weight:800}
.io-rc-reason .ed{color:var(--dim);font-weight:600;margin-left:4px;cursor:pointer;text-decoration:underline}
.io-rs-sub{font-size:12px;color:var(--sub);margin:-6px 0 10px}
.io-rs-btns{display:flex;gap:8px;margin-top:12px}
.io-rs-btns button{flex:1;padding:12px;border-radius:12px;border:1px solid var(--border);background:var(--card2);color:var(--text);font-size:14px;font-weight:800;font-family:var(--font);cursor:pointer;width:auto;margin:0}
.io-rs-btns button.save{background:var(--green);color:#03170a;border-color:transparent}
.io-rs-btns button.del{color:var(--red)}
.io-veh-dt{display:none;margin-top:7px;font-size:11px;color:var(--sub);line-height:1.6;border-top:1px dashed var(--border);padding-top:6px}
.io-veh-dt div{display:flex;justify-content:space-between;gap:8px}
.io-veh-dt div span:last-child{white-space:nowrap;font-weight:700}
.io-veh.open .io-veh-dt{display:block}
.io-led-note{font-size:10.5px;color:var(--dim);padding:7px 0 6px;line-height:1.5;border-top:1px solid var(--border)}
/* 목록 */
.io-day{margin-top:16px}
.io-day-hd{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:0 2px 8px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.io-day-hd b{font-size:15px;font-weight:900}
.io-day-hd span{font-size:11px;color:var(--dim);font-weight:700}
.io-day-hd .arr{margin-left:auto;font-size:11px;color:var(--dim)}
.io-vh{display:flex;align-items:baseline;gap:6px;font-size:13px;font-weight:900;padding:8px 2px 2px}
.io-vh small{font-size:12px;color:var(--sub);font-weight:600}
.io-vh-rc{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;color:var(--dim);padding:0 2px 6px}
.io-vh-rc b{color:var(--sub);font-weight:700}
.io-sum{background:var(--card);border-radius:12px;padding:9px 14px;margin-bottom:8px;font-size:12px;line-height:1.7;color:var(--sub)}
.io-sum b{color:var(--text);font-weight:800}
.io-sum .t{display:inline-block;min-width:40px;font-weight:800}
.io-sum .t.out{color:var(--green)}.io-sum .t.in{color:var(--cyan)}
.io-card{display:flex;gap:10px;background:var(--card);border-radius:14px;padding:10px;margin-bottom:8px}
.io-card.void{opacity:.45}
.io-th{width:78px;height:78px;border-radius:10px;background:var(--card2);flex-shrink:0;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:10px;color:var(--dim);text-align:center;line-height:1.4;cursor:pointer;-webkit-tap-highlight-color:transparent}
.io-th img{width:100%;height:100%;object-fit:cover;display:block}
.io-body{flex:1;min-width:0}
.io-l1{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px}
.io-tag{display:inline-block;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:800}
.io-tag.out{background:rgba(48,209,88,.15);color:var(--green)}
.io-tag.in{background:rgba(100,210,255,.15);color:var(--cyan)}
.io-tag.wait{background:rgba(255,214,10,.15);color:var(--yellow)}
.io-tag.late{background:rgba(255,159,10,.15);color:var(--orange)}
.io-tag.void{background:rgba(255,69,58,.15);color:var(--red)}
.io-l1 .tm{font-size:13px;font-weight:800}
.io-l1 .who{font-size:12px;color:var(--sub);font-weight:600}
.io-item{font-size:13px;line-height:1.4;color:var(--text);margin-top:3px}
.io-item b{font-weight:800;white-space:nowrap}
.io-item .q{display:block;color:var(--sub);font-size:12px;margin-top:1px}
.io-note{font-size:11px;color:var(--dim);margin-top:4px}
.io-x{align-self:flex-start;background:none;border:1px solid var(--border);color:var(--dim);border-radius:8px;padding:5px 8px;font-size:11px;font-family:var(--font);cursor:pointer;flex-shrink:0}
.io-empty{text-align:center;color:var(--dim);font-size:13px;padding:30px 0;line-height:1.7}
.io-today-empty{text-align:center;color:var(--dim);font-size:12px;padding:14px 0 4px}
.io-more{width:100%;margin-top:6px;padding:11px;border-radius:12px;border:1px dashed rgba(255,255,255,.15);background:transparent;color:var(--sub);font-size:12px;font-weight:700;font-family:var(--font);cursor:pointer}
/* 작성 화면 */
.io-ov{display:none;position:fixed;inset:0;background:var(--bg);z-index:990;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch}
.io-ov.show{display:block}
.io-ov-in{max-width:520px;margin:0 auto;padding:0 16px 120px}
.io-ov-hd{position:sticky;top:0;z-index:5;background:var(--bg);display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0 8px;padding-top:max(10px,env(safe-area-inset-top))}
.io-ov-hd b{font-size:17px;font-weight:900;white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis}
.io-ov-hd b small{font-size:12px;font-weight:700;color:var(--sub);margin-left:7px;letter-spacing:-.2px}
.io-ov-hd button{background:var(--card2);border:1px solid var(--border);border-radius:9px;padding:7px 12px;color:var(--text);font-size:13px;font-family:var(--font);cursor:pointer;flex-shrink:0;white-space:nowrap}
.io-seg{display:grid;grid-template-columns:1fr 1fr;gap:3px;background:var(--card);border-radius:12px;padding:3px;margin-bottom:8px}
.io-seg button{padding:7px 6px;border-radius:9px;border:none;background:transparent;color:var(--dim);font-family:var(--font);font-size:13.5px;font-weight:800;letter-spacing:-.3px;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}
.io-seg button small{display:block;font-size:11px;font-weight:600;opacity:.8;margin-top:2px}
.io-seg button.on.out{background:var(--green);color:#03170a}
.io-seg button.on.in{background:var(--cyan);color:#001b24}
.io-sec{margin:0 0 14px}
.io-lb{display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:800;color:var(--sub);margin-bottom:8px;letter-spacing:-.2px}
.io-lb small{font-weight:500;color:var(--dim);font-size:11px}
.io-lb .lnk{font-size:12px;font-weight:700;color:var(--blue);cursor:pointer;padding:4px 6px}
.io-lb small.pn{font-weight:700;font-size:12px}
.io-lb .del{font-size:12px;font-weight:700;color:var(--dim);cursor:pointer;padding:2px 6px;-webkit-tap-highlight-color:transparent}
.io-item-w{scroll-margin-top:58px}
.io-item-w .io-lb{margin:0 2px 6px}
.io-photo{position:relative;border-radius:16px;overflow:hidden;background:var(--card);border:2px dashed rgba(255,255,255,.14);min-height:150px;display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent}
.io-photo.has{border-style:solid;border-color:rgba(48,209,88,.4)}
.io-photo{min-height:130px}
.io-photo .ph{text-align:center;color:var(--sub);padding:18px 16px}
.io-photo .ph .i{font-size:36px;line-height:1;margin-bottom:6px}
.io-photo .ph b{display:block;font-size:16px;font-weight:900;color:var(--text);margin-bottom:5px}
.io-photo .ph small{font-size:12px;color:var(--dim);line-height:1.5}
.io-photo img{width:100%;display:block}
.io-photo .re{position:absolute;top:10px;right:10px;background:rgba(0,0,0,.6);color:#fff;border:none;border-radius:9px;padding:7px 11px;font-size:12px;font-weight:800;font-family:var(--font);cursor:pointer;backdrop-filter:blur(6px)}
.io-photo .busy{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.5);color:#fff;font-weight:800;font-size:14px}
.io-date{display:flex;align-items:center;justify-content:space-between;background:var(--card);border-radius:14px;padding:12px 16px}
.io-date b{font-size:17px;font-weight:900;letter-spacing:-.3px}
.io-date b small{font-size:13px;color:var(--dim);font-weight:600;margin-left:6px}
.io-date input{background:var(--card2);border:1px solid var(--border);color:var(--text);border-radius:9px;padding:8px 10px;font-size:16px;font-family:var(--font);color-scheme:dark}
.io-chips{display:flex;flex-wrap:wrap;gap:8px}
.io-chip{padding:11px 14px;border-radius:12px;background:var(--card);border:1.5px solid transparent;font-size:15px;font-weight:800;color:var(--text);cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;line-height:1.2}
.io-chip small{display:block;font-size:11px;font-weight:600;color:var(--dim);margin-top:2px}
.io-chip.on{border-color:var(--green);background:rgba(48,209,88,.12)}
.io-chip.on small{color:var(--green)}
.io-chip.dim{color:var(--dim);font-weight:600}
.io-sel{width:100%;background:var(--card);border:1px solid var(--border);color:var(--text);border-radius:12px;padding:13px 14px;font-size:16px;font-family:var(--font);appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%238e8e93' stroke-width='2'%3E%3Cpath d='M4 6l4 4 4-4'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 14px center}
.io-inp{width:100%;background:var(--card);border:1px solid var(--border);color:var(--text);border-radius:12px;padding:13px 14px;font-size:16px;font-family:var(--font);outline:none}
.io-inp:focus,.io-sel:focus{border-color:rgba(90,200,250,.5)}
.io-pc{background:var(--card);border-radius:14px;padding:12px;margin-bottom:12px}
.io-pg{font-size:11px;font-weight:700;color:var(--dim);margin:8px 0 5px}
.io-pg:first-of-type{margin-top:0}
.io-pchips{display:flex;flex-wrap:wrap;gap:6px 12px}
.io-pset{display:flex;gap:5px;min-width:0}
.io-pchip{padding:8px 7px;border-radius:9px;font-size:clamp(11px,3.3vw,13.5px);font-weight:800;letter-spacing:-.4px;white-space:nowrap;border:1.5px solid transparent;cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;background:var(--card2);color:var(--sub)}
.io-pchips.wide .io-pchip{padding:8px 14px}
.io-pchip.modern{color:#ff8a80}.io-pchip.beige{color:var(--yellow)}.io-pchip.marble{color:var(--blue)}.io-pchip.cotton{color:var(--green)}.io-pchip.pu{color:#38bdf8}.io-pchip.dog{color:#ff9f0a}
.io-pchip.on{border-color:currentColor;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px currentColor}
.io-grid{margin-top:10px;border-top:1px solid var(--border)}
.io-row{display:grid;grid-template-columns:40px minmax(0,1fr) minmax(0,1fr) 64px;align-items:center;gap:6px;padding:5px 0;border-bottom:1px solid var(--border)}
.io-row .n{font-size:13.5px;font-weight:800;letter-spacing:-.3px;white-space:nowrap}
.io-row .n.t{color:var(--purple)}
.io-row .u{position:relative;min-width:0}
.io-row input{display:block;flex:none;width:100%;min-width:0;background:var(--card2);border:1px solid transparent;color:var(--text);border-radius:9px;padding:9px 23px 9px 6px;font-size:18px;font-weight:900;font-family:var(--font);text-align:right;outline:none;-moz-appearance:textfield}
.io-row .u.bx input{padding-right:34px}
.io-row .eq{font-size:12px;font-weight:700;color:var(--sub);text-align:right;white-space:nowrap;letter-spacing:-.3px}
.io-row .eq b{font-size:15px;font-weight:900;color:var(--text);margin:0 1px 0 2px}
.io-row .eq.z,.io-row .eq.z b{color:var(--dim);font-weight:600}
.io-row .eq.w{color:var(--orange);font-weight:800}
.io-row .eq.l{font-size:10px;letter-spacing:-.5px}.io-row .eq.l b{font-size:12px;margin:0}
.io-row input::-webkit-outer-spin-button,.io-row input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.io-row input:focus{border-color:rgba(90,200,250,.6);background:var(--bg)}
.io-row input.z{color:var(--dim);font-weight:600}
.io-row .u i{position:absolute;right:8px;top:50%;transform:translateY(-50%);font-style:normal;font-size:11px;color:var(--dim);font-weight:700;pointer-events:none}
.io-pc-ft{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding-top:9px;font-size:12px;color:var(--sub)}
.io-pc-ft>span:first-child{font-size:11px;color:var(--dim);min-width:0}
.io-pc-ft>span:last-child{white-space:nowrap}
.io-pc-ft .w{color:var(--orange);font-weight:700}
.io-pc-ft b{font-size:19px;font-weight:900;color:var(--text);margin:0 1px 0 3px}
.io-pc-ft em{font-style:normal;color:var(--purple);font-weight:700}
.io-add{width:100%;padding:12px;border-radius:14px;border:1.5px dashed rgba(255,255,255,.18);background:transparent;color:var(--text);font-size:14px;font-weight:800;font-family:var(--font);cursor:pointer}
.io-add small{display:block;font-size:11px;color:var(--dim);font-weight:600;margin-top:3px}
.io-foot{position:fixed;left:0;right:0;bottom:0;background:linear-gradient(to top,var(--bg) 70%,rgba(25,26,32,0));padding:14px 16px;padding-bottom:max(16px,env(safe-area-inset-bottom));z-index:6}
.io-foot-in{max-width:520px;margin:0 auto}
.io-submit{width:100%;padding:17px;border-radius:16px;border:none;font-size:17px;font-weight:900;font-family:var(--font);cursor:pointer;background:var(--green);color:#03170a;letter-spacing:-.2px}
.io-submit.in{background:var(--cyan);color:#001b24}
.io-submit:disabled{opacity:.5}
.io-view{display:none;position:fixed;inset:0;background:rgba(0,0,0,.94);z-index:995;align-items:center;justify-content:center;padding:10px}
.io-view.show{display:flex}
.io-view img{max-width:100%;max-height:100%;border-radius:8px}
.io-view button{position:absolute;top:max(14px,env(safe-area-inset-top));right:14px;background:rgba(255,255,255,.15);color:#fff;border:none;border-radius:50%;width:40px;height:40px;font-size:18px;cursor:pointer}
.io-view a{position:absolute;bottom:max(20px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);color:#fff;background:rgba(255,255,255,.15);padding:9px 16px;border-radius:10px;font-size:13px;font-weight:700;text-decoration:none}
.io-day-hd .io-shb{margin-left:auto;background:rgba(90,200,250,.12);color:var(--blue);border:none;border-radius:8px;padding:6px 10px;font-size:11px;font-weight:800;font-family:var(--font);cursor:pointer;white-space:nowrap}
.io-day-hd span.cnt{font-size:11px;color:var(--dim);font-weight:700}
.io-acts{display:flex;flex-direction:column;gap:6px;align-self:flex-start;flex-shrink:0}
/* 도움말 (첫 사용 1회 + ❔ 버튼) */
.io-help{display:none;position:fixed;inset:0;background:rgba(0,0,0,.62);z-index:996;align-items:flex-end;justify-content:center}
.io-help.show{display:flex}
.io-help-in{background:var(--card);border-radius:18px 18px 0 0;width:100%;max-width:520px;padding:18px 18px;padding-bottom:max(18px,env(safe-area-inset-bottom));font-size:13px;line-height:1.55;color:var(--text)}
.io-help-in h3{font-size:15px;font-weight:900;margin-bottom:10px}
.io-help-in .st{display:flex;gap:8px;align-items:flex-start;margin:7px 0;color:var(--text)}
.io-help-in .st b{flex-shrink:0;color:var(--dim);font-weight:800}
.io-help-in .st span b{color:var(--text)}
.io-help-in .ref{font-size:12px;color:var(--dim);margin-top:8px}
.io-help-in button{width:100%;margin-top:12px;padding:12px;border-radius:12px;border:1px solid var(--border);background:var(--card2);color:var(--text);font-size:14px;font-weight:800;font-family:var(--font);cursor:pointer}
/* 공유 화면 (스크린샷·텍스트 복사용) */
.io-sh{display:none;position:fixed;inset:0;background:var(--bg);z-index:992;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch}
.io-sh.show{display:block}
.io-sh-in{max-width:520px;margin:0 auto;padding:0 14px 110px}
.io-sh-hd{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:16px 0 12px;padding-top:max(16px,env(safe-area-inset-top))}
.io-sh-t{font-size:19px;font-weight:900;letter-spacing:-.4px}
.io-sh-s{font-size:13px;color:var(--sub);font-weight:600;margin-top:3px}
.io-sh-hd button{background:var(--card2);border:1px solid var(--border);border-radius:9px;padding:7px 12px;color:var(--text);font-size:13px;font-family:var(--font);cursor:pointer;flex-shrink:0}
.io-sh-hint{display:flex;align-items:center;justify-content:space-between;background:rgba(255,214,10,.1);color:var(--yellow);border-radius:10px;padding:9px 12px;font-size:12px;font-weight:700;margin-bottom:10px}
.io-sh-hint span{cursor:pointer;text-decoration:underline}
.io-sh-veh{background:var(--card);border-radius:14px;padding:8px 12px 4px;margin-bottom:8px}
.io-sh-vh{font-size:14px;font-weight:900;padding:4px 0 6px}
.io-sh-vh small{font-size:12px;color:var(--sub);font-weight:600;margin-left:5px}
.io-sh-row{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid var(--border)}
.io-sh-row .b{flex:1;min-width:0}
.io-sh-l1{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px}
.io-sh-l1 b{font-size:13px;font-weight:900}
.io-sh-line{font-size:13.5px;line-height:1.4;margin-top:4px}
.io-sh-line b{font-weight:900}
.io-sh-line .q{display:block;color:var(--sub);font-size:12px;margin-top:1px}
.io-sh-rc{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:var(--dim);padding:2px 0 6px}
.io-sh-rc b{color:var(--sub);font-weight:700}
.io-sh-memo{font-size:11px;color:var(--dim);margin-top:2px}
.io-sh-th{width:92px;height:92px;border-radius:8px;background:var(--card2);overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:10px;color:var(--dim);text-align:center;line-height:1.3;cursor:pointer}
.io-sh-th img{width:100%;height:100%;object-fit:cover;display:block}
.io-sh-tot{background:var(--card2);border-radius:12px;padding:10px 14px;font-size:12px;line-height:1.7;color:var(--sub);margin-top:4px}
.io-sh-tot b{color:var(--text);font-weight:800}
.io-sh-tot .t{font-weight:800;margin-right:4px}
.io-sh-tot .t.out{color:var(--green)}.io-sh-tot .t.in{color:var(--cyan)}
.io-sh-note{font-size:11px;color:var(--dim);text-align:center;margin-top:14px;line-height:1.6}
.io-sh-ft{position:fixed;left:0;right:0;bottom:0;padding:10px 16px;padding-bottom:max(14px,env(safe-area-inset-bottom));z-index:6;pointer-events:none}
.io-sh-ft-in{max-width:520px;margin:0 auto;display:flex;align-items:center;justify-content:center;gap:10px}
.io-sh-btn{pointer-events:auto;padding:11px 26px;border-radius:22px;border:1px solid rgba(255,255,255,.12);font-size:14px;font-weight:800;font-family:var(--font);cursor:pointer;background:rgba(40,42,54,.92);color:var(--text);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
.io-sh-btn.lnk{background:transparent;border-color:transparent;color:var(--dim);font-size:12px;font-weight:700;padding:11px 8px}
/* 작성 3단계 (사진·차량·제품) */
.io-step{display:grid;grid-template-columns:1fr 1fr 1fr;gap:3px;background:var(--card);border-radius:12px;padding:3px;margin-bottom:12px}
.io-step button{display:flex;align-items:center;justify-content:center;gap:4px;padding:9px 3px;border-radius:9px;border:none;background:transparent;color:var(--dim);font-family:var(--font);cursor:pointer;-webkit-tap-highlight-color:transparent;overflow:hidden;min-width:0;white-space:nowrap}
.io-step button b{font-size:13px;font-weight:900;letter-spacing:-.4px;flex-shrink:0}
.io-step button small{font-size:11.5px;font-weight:800;letter-spacing:-.3px;color:var(--dim);overflow:hidden;text-overflow:ellipsis;min-width:0}
.io-step button.done small{color:var(--green)}
.io-step button.on{background:var(--card2);color:var(--text);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.14)}
.io-step button.on b{color:var(--text)}
.io-pane{display:none}
.io-pane.on{display:block}
.io-next{width:100%;padding:13px;border-radius:13px;border:1px solid var(--border);background:var(--card2);color:var(--text);font-size:14px;font-weight:800;font-family:var(--font);cursor:pointer;margin-top:2px;-webkit-tap-highlight-color:transparent}
/* 작성 중 임시 저장 */
.io-draft{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:rgba(255,214,10,.1);color:var(--yellow);border-radius:12px;padding:10px 12px;font-size:12px;font-weight:700;margin-bottom:12px}
.io-draft .g{flex:1;min-width:130px;line-height:1.5}
.io-draft button{padding:8px 12px;border-radius:9px;border:none;font-family:var(--font);font-size:12px;font-weight:800;cursor:pointer;background:rgba(255,214,10,.9);color:#1a1400;white-space:nowrap}
.io-draft button.ghost{background:rgba(255,255,255,.1);color:var(--sub)}
.io-draft.io-daypick{background:rgba(100,210,255,.12);color:var(--cyan)}
.io-draft.io-daypick button{background:rgba(100,210,255,.9);color:#00222e;min-height:36px}
/* 공유 화면 — 내 차량/전체, 다음 작업일 블록 */
.io-sh-tabs{display:flex;gap:4px;background:var(--card);border-radius:11px;padding:3px;margin-bottom:10px}
.io-sh-tabs button{flex:1;min-width:0;padding:8px 6px;border-radius:9px;border:none;background:transparent;color:var(--dim);font-family:var(--font);font-size:12.5px;font-weight:800;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.io-sh-tabs button.on{background:var(--card2);color:var(--text)}
.io-sh-nx{border:1px dashed rgba(255,255,255,.16);border-radius:14px;padding:4px 8px 8px;margin-top:10px}
.io-sh-nxh{font-size:12.5px;font-weight:800;color:var(--sub);padding:8px 6px 2px}
.io-sh-nx .io-sh-veh{background:transparent;padding:0 4px 4px}
`;

/* ---------- v15 새 디자인: 아이콘 + 추가 CSS (기존 CSS 뒤에 붙어 덮어씀) ---------- */
const GI={ // lucide 선 아이콘 (인라인)
  house:'<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  truck:'<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  warehouse:'<path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12"/><path d="M6 14h12"/><rect width="12" height="12" x="6" y="10"/>',
  table:'<path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/>',
  cal:'<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  pkg:'<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  plus:'<path d="M5 12h14"/><path d="M12 5v14"/>',camera:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',arrow:'<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',check:'<path d="M20 6 9 17l-5-5"/>'
};
function gi(n){return '<svg class="gi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(GI[n]||'')+'</svg>'}
const CSS_G=`
#ioView,.io-ov,.io-sh,.io-help{--dm-bg:#14171c;--dm-panel:#20242b;--dm-ink:#f1f4f7;--dm-muted:#a5afbd;--dm-line:#363d48;--dm-soft:#292f38;--dm-brand:#ff8b7e;--dm-brandbg:#462e2c;--dm-green:#70d6ad;--dm-greenbg:#203b32;--dm-blue:#8bbcff;--dm-bluebg:#26364f;--dm-amber:#f2c574;--dm-amberbg:#403522;--dm-solid:#d4efe3;--dm-on-solid:#172d24;
  --bg:var(--dm-bg);--card:var(--dm-panel);--card2:var(--dm-soft);--text:var(--dm-ink);--dim:var(--dm-muted);--sub:var(--dm-muted);--border:var(--dm-line);--blue:var(--dm-blue);--green:var(--dm-green);--cyan:var(--dm-blue);--orange:var(--dm-amber);--yellow:var(--dm-amber);--red:#ff8b7e}
svg.gi{width:18px;height:18px;flex-shrink:0}
#ioView{background:var(--dm-bg);border:1px solid var(--dm-line);border-radius:20px;overflow:hidden;color:var(--dm-ink)}
#ioView button,.io-ov button{font-family:var(--font);-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.iog-top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 16px 4px;background:var(--dm-panel)}
.iog-brand{display:flex;align-items:center;gap:9px;white-space:nowrap}
.iog-brand strong{font-size:19px;font-weight:800;letter-spacing:-.8px}
.iog-mark{width:32px;height:32px;display:grid;place-items:center;border-radius:10px;background:var(--dm-brandbg);color:var(--dm-brand)}
.iog-appname{font-size:13px;padding-left:12px;margin-left:4px;border-left:1px solid var(--dm-line);color:var(--dm-muted)}
.iog-nav{display:flex;gap:22px;padding:0 16px;background:var(--dm-panel);border-bottom:1px solid var(--dm-line)}
.iog-navtab{border:0;border-bottom:3px solid transparent;background:none;display:flex;align-items:center;gap:7px;min-height:48px;padding:4px 0;font-size:14px;font-weight:700;color:var(--dm-muted);cursor:pointer;white-space:nowrap}
.iog-navtab.on{border-bottom-color:var(--dm-brand);color:var(--dm-ink)}
.iog-page{padding:16px 14px 14px}
.iog-movetypes{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:16px}
.iog-movetype{border:1px solid var(--dm-line);background:var(--dm-panel);border-radius:12px;padding:12px;text-align:left;display:flex;gap:9px;align-items:center;color:var(--dm-ink);cursor:pointer;min-width:0}
.iog-movetype span{min-width:0}
.iog-movetype strong{display:block;font-size:14px;font-weight:800;white-space:nowrap}
.iog-movetype small{display:block;color:var(--dm-muted);font-size:11px;margin-top:2px;line-height:1.35}
.iog-movetype.in svg{color:var(--dm-blue)}.iog-movetype.out svg{color:var(--dm-green)}
.iog-movetype[aria-pressed=true]{background:var(--dm-greenbg);border-color:var(--dm-green);color:var(--dm-green)}
.iog-movetype.in[aria-pressed=true]{background:var(--dm-bluebg);border-color:var(--dm-blue);color:var(--dm-blue)}
.iog-movetypes.start .iog-movetype{min-height:70px;padding:14px 13px}
.iog-movetypes.start .iog-movetype strong{font-size:15.5px}
.iog-movetypes.start svg.gi{width:22px;height:22px}
.iog-st{display:inline-flex;gap:5px;align-items:center;font-size:11px;font-weight:700;border-radius:6px;padding:3px 7px;background:var(--dm-soft);color:var(--dm-muted);white-space:nowrap}
.iog-st.ok{background:var(--dm-greenbg);color:var(--dm-green)}
.iog-tiny{font-size:12px;color:var(--dm-muted);font-weight:500}
.io-ov{background:var(--dm-panel);color:var(--dm-ink)}
.io-ov-in{max-width:520px;padding:0 16px 210px}
.io-top{position:sticky;top:0;z-index:5;background:var(--dm-panel);margin-bottom:14px;box-shadow:0 8px 12px -10px rgba(0,0,0,.6)}
.iog-phonehead{display:flex;align-items:center;gap:10px;padding:12px 0 9px;padding-top:max(12px,env(safe-area-inset-top));border-bottom:1px solid var(--dm-line)}
#ioHead:empty{display:none}
.iog-top1{display:flex;align-items:center;gap:6px;padding:9px 0 8px}
.iog-top1 select{flex:0 1 auto;width:auto;min-width:0;border:0;background:transparent;font-size:17px;font-weight:800;padding:4px 0;margin:0;color:var(--dm-ink);font-family:var(--font);color-scheme:dark;outline:none}
.iog-top1 select.w{font-size:15px;font-weight:700;color:var(--dm-muted);max-width:26%}
.iog-top1 select:not(.w)+select.w{margin-left:4px}
.iog-top1 .d{flex:none;margin-left:auto;font-size:15px;font-weight:800;color:var(--dm-ink);white-space:nowrap}.iog-top1 .d small{font-weight:600;color:var(--dm-muted);font-size:12px;margin-left:4px}
.iog-top1 .d.ed{color:var(--dm-blue);cursor:pointer}
.io-draft.ed{background:var(--dm-soft);color:var(--dm-muted)}
.io-top .iog-jobs{margin:0 0 10px;padding:8px 10px;max-height:150px;overflow-y:auto}
.io-top .io-draft{margin:8px 0 4px;padding:8px 10px}
.iog-phonehead h2{font-size:22px;font-weight:800;letter-spacing:-.8px;margin:0;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.iog-close{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--dm-line);background:var(--dm-panel);color:var(--dm-muted);border-radius:9px;min-height:36px;padding:6px 10px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}
.iog-close svg.gi{width:15px;height:15px}
.iog-vehicle{display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:12px;background:var(--dm-soft);margin-bottom:12px}
.iog-vehicleicon{display:grid;place-items:center;color:var(--dm-muted)}
.iog-vehicle .f{flex:1;min-width:0}
.iog-vehicle .f.w{flex:0 0 92px;border-left:1px solid var(--dm-line);padding-left:12px}
.iog-vehicle label{font-size:11px;color:var(--dm-muted);display:block}
.iog-vehicle select{border:0;background:transparent;font-size:16px;font-weight:700;padding:3px 0;margin:0;width:100%;max-width:100%;color:var(--dm-ink);font-family:var(--font);color-scheme:dark;outline:none}
.iog-inp{width:100%;margin-top:7px;height:40px;border:1px solid var(--dm-line);border-radius:8px;background:var(--dm-panel);color:var(--dm-ink);padding:6px 10px;font-size:16px;font-family:var(--font)}
.iog-workerdate{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:20px;font-size:12px;color:var(--dm-muted)}
.iog-workerdate>span{display:flex;align-items:center;gap:6px;white-space:nowrap}
.iog-workerdate i{font-style:normal;font-size:11px;opacity:.75}
.iog-workerdate svg.gi{width:15px;height:15px}
.iog-seg{display:inline-flex;background:var(--dm-soft);border-radius:9px;padding:3px;gap:2px}
.iog-seg button{padding:5px 11px;min-height:32px;border-radius:6px;border:none;background:transparent;color:var(--dm-muted);font-size:12.5px;font-weight:700;white-space:nowrap;cursor:pointer}
.iog-seg button.on{background:var(--dm-panel);color:var(--dm-ink);box-shadow:0 1px 3px #0000003a}
.iog-when{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:20px;font-size:12.5px;color:var(--dm-muted);flex-wrap:wrap}
.iog-when .iog-seg{flex:1;min-width:0}.iog-when .iog-seg button{flex:1;padding:6px 8px;font-size:12.5px}
.iog-when b{color:var(--dm-ink);font-size:15px;font-weight:800}.iog-when b small{font-weight:600;color:var(--dm-muted);font-size:12px;margin-left:4px}
.iog-jobs{border:1px solid var(--dm-line);border-radius:12px;padding:10px 12px;margin:-8px 0 18px;font-size:12.5px;line-height:1.55}
.iog-jobs .h{display:flex;justify-content:space-between;gap:8px;font-weight:800;font-size:13px;margin-bottom:4px}.iog-jobs .h small{font-weight:600;color:var(--dm-muted)}
.iog-jobs .j{display:flex;justify-content:space-between;gap:8px;color:var(--dm-muted);border-top:1px dashed var(--dm-line);padding:5px 0}
.iog-jobs .j span:first-child{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.iog-jobs .j b{color:var(--dm-ink);white-space:nowrap}
.iog-jobs .j small{display:block;font-size:11px;color:var(--dm-muted);opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.iog-jobs .j.as span:first-child::before{content:'AS ';color:var(--red);font-weight:800}.iog-jobs .j b.miss{color:var(--dm-amber)}.iog-jobs .j b.free{color:var(--dm-blue)}
.iog-jobs .sum{display:flex;justify-content:space-between;gap:8px;border-top:1px solid var(--dm-line);padding-top:6px;margin-top:2px;font-weight:800}
.iog-jobs .j2{border-top:1px dashed var(--dm-line);padding:6px 0}.iog-jobs .j2:first-child{border-top:0;padding-top:0}
.iog-jobs .l1{display:flex;align-items:center;gap:6px;color:var(--dm-ink);font-weight:700;font-size:13px}
.iog-jobs .l1 .a{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.iog-jobs .l1 .r{flex:none;white-space:nowrap;color:var(--dm-ink)}.iog-jobs .l1 .r.miss{color:var(--dm-amber)}.iog-jobs .l1 .r.free{color:var(--dm-blue)}
.iog-jobs .t{flex:none;font-style:normal;font-size:10.5px;font-weight:800;padding:1px 5px;border-radius:5px;line-height:1.5}
.iog-jobs .t.am{background:rgba(255,214,10,.14);color:var(--yellow,#FFD60A)}.iog-jobs .t.pm{background:rgba(191,90,242,.16);color:var(--purple,#BF5AF2)}.iog-jobs .t.as{background:rgba(191,90,242,.16);color:var(--purple,#BF5AF2)}
.iog-jobs .l2{display:flex;flex-wrap:wrap;align-items:center;gap:3px 6px;margin-top:3px;font-size:12px;color:var(--dm-muted);line-height:1.45}
.iog-jobs .mat{font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:5px;line-height:1.5;white-space:nowrap}
.iog-jobs .mat.mm{background:rgba(255,69,58,.12);color:var(--red,#FF453A)}.iog-jobs .mat.mb{background:rgba(255,214,10,.12);color:var(--yellow,#FFD60A)}.iog-jobs .mat.mr{background:rgba(90,200,250,.12);color:var(--blue,#5AC8FA)}.iog-jobs .mat.mc{background:rgba(48,209,88,.12);color:var(--green,#30D158)}.iog-jobs .mat.mp{background:rgba(56,189,248,.14);color:#38bdf8}.iog-jobs .mat.md{background:rgba(255,159,10,.14);color:#ff9f0a}.iog-jobs .mat.mn{background:var(--dm-line);color:var(--dm-muted)}
.iog-jobs .cat{font-style:normal;color:var(--red,#FF453A);font-weight:800;font-size:11.5px}
.iog-top1 .n{flex:none;font-size:12px;font-weight:700;color:var(--dm-muted);white-space:nowrap}
.iog-sectionlabel{display:flex;gap:8px;align-items:center;justify-content:space-between;margin-bottom:12px;font-size:14px;font-weight:800}
.iog-item{border:1px solid var(--dm-line);border-radius:12px;margin-bottom:12px;overflow:hidden}
.iog-itemhead{padding:10px 12px;background:var(--dm-soft);display:flex;align-items:center;gap:7px;color:var(--dm-muted)}
.iog-productselect{flex:0 1 auto;width:auto;max-width:calc(100% - 44px);min-width:0;border:0;background:transparent;font-weight:800;font-size:16px;padding:5px 0;margin:0;color:var(--dm-ink);font-family:var(--font);color-scheme:dark;outline:none} /* 2026-10-04: 폭을 글자만큼만 → 화살표가 제품명 바로 옆에 */
.iog-itemhead .iog-x{margin-left:auto}
.iog-no{flex:none;width:22px;height:22px;border-radius:6px;background:var(--dm-line);color:var(--dm-ink);font-size:12px;font-weight:800;display:grid;place-items:center}
.iog-productselect.none{color:var(--dm-amber)}
.iog-x{border:0;background:transparent;color:var(--dm-muted);width:34px;height:34px;display:grid;place-items:center;border-radius:8px;cursor:pointer;flex:none}
.iog-packhint{font-size:11px;color:var(--dm-muted);padding:9px 12px 0}.iog-packhint:empty{display:none}
.iog-packhint .w{color:var(--dm-amber)}
.iog-qtygrid{display:grid;grid-template-columns:56px minmax(0,1fr) minmax(0,1fr) 58px;gap:7px;align-items:center;padding:11px 12px}
.iog-qtyhead{font-size:11px;color:var(--dm-muted);text-align:center}
.iog-partname{font-size:12.5px;font-weight:700}
.iog-partname.t{color:var(--dm-muted)}
.iog-qtyinput{min-width:0;width:100%;height:42px;padding:7px 4px;margin:0;text-align:center;border:1px solid var(--dm-line);background:var(--dm-panel);border-radius:8px;font-size:17px;font-weight:700;color:var(--dm-ink);font-family:var(--font);font-variant-numeric:tabular-nums;outline:none;-webkit-appearance:none;appearance:none}
.iog-qtyinput.z{color:var(--dm-muted);font-weight:500}
.iog-qtyinput:focus{border-color:var(--dm-blue);box-shadow:0 0 0 2px var(--dm-bluebg)}
.iog-qtygrid .eq{text-align:right;font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.iog-qtygrid .eq b{font-weight:800}
.iog-qtygrid .eq small{font-size:11px;color:var(--dm-muted);font-weight:400;margin-left:1px}
.iog-qtygrid .eq.z{color:var(--dm-muted);font-weight:500}.iog-qtygrid .eq.z b{font-weight:500}
.iog-qtygrid .eq.w{color:var(--dm-amber);font-size:12px}
.iog-qtygrid .eq.l{font-size:12.5px}
.iog-itemfoot{padding:10px 12px;background:var(--dm-soft);font-size:12px;color:var(--dm-muted);text-align:right}
.iog-itemfoot strong{font-weight:800;font-size:15px;color:var(--dm-ink);margin-left:3px}
.iog-itemfoot em{font-style:normal;margin-left:4px}
.iog-addproduct{width:100%;border:1px dashed var(--dm-line);border-radius:10px;min-height:44px;background:transparent;color:var(--dm-muted);font-size:12.5px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:5px;margin-bottom:23px;cursor:pointer}
.iog-addproduct:disabled{opacity:.4}
.iog-photo{position:relative;width:100%;border:1px dashed var(--dm-line);border-radius:11px;padding:16px;background:var(--dm-bg);display:flex;align-items:center;gap:12px;text-align:left;min-height:78px;cursor:pointer;overflow:hidden;color:var(--dm-muted)}
.iog-photo svg.gi{width:24px;height:24px}
.iog-photo strong{display:block;font-size:14px;font-weight:700;color:var(--dm-ink)}
.iog-photo small{display:block;font-size:11.5px;color:var(--dm-muted);margin-top:3px}
.iog-photo.has{padding:0;border-style:solid;border-color:var(--dm-green);display:block}
.iog-photo img{width:100%;display:block}
.iog-photo .re{position:absolute;top:10px;right:10px;background:rgba(0,0,0,.62);color:#fff;border:none;border-radius:9px;padding:7px 11px;font-size:12px;font-weight:800;cursor:pointer}
.iog-photo .re.g{right:auto;left:10px}
.iog-photo .pk{display:flex;gap:8px;width:100%;margin-top:10px}
.iog-photo .pk button{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;border-radius:10px;border:1px solid var(--dm-line);background:var(--dm-soft,rgba(255,255,255,.06));color:var(--dm-ink);font-family:var(--font);font-size:13px;font-weight:800;cursor:pointer}
.iog-photo .pk button svg.gi{width:18px;height:18px}
.iog-photo.empty{display:block;cursor:default}
.iog-photo.empty .hd{display:flex;align-items:center;gap:12px}
.iog-photo .busy{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);color:#fff;font-weight:800;font-size:14px}
.iog-memonote{margin-top:15px}
.iog-memonote summary{font-size:12.5px;color:var(--dm-muted);min-height:32px;cursor:pointer;font-weight:700}
.iog-memonote textarea{width:100%;min-height:68px;margin-top:6px;padding:9px;border:1px solid var(--dm-line);border-radius:8px;background:var(--dm-panel);color:var(--dm-ink);resize:vertical;font-size:16px;font-family:var(--font)}
.io-foot{background:var(--dm-panel);border-top:1px solid var(--dm-line);padding:13px 16px;padding-bottom:max(13px,env(safe-area-inset-bottom))}
.iog-total{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;font-size:13px;color:var(--dm-muted)}
.iog-total strong{font-size:25px;font-weight:800;letter-spacing:-.8px;color:var(--dm-ink);font-variant-numeric:tabular-nums;line-height:1.1}
.iog-total strong small{font-size:14px;font-weight:500;margin-left:3px}
.io-submit,.io-submit.in{display:flex;gap:7px;align-items:center;justify-content:center;width:100%;min-height:50px;padding:12px;border-radius:12px;border:1px solid var(--dm-solid);background:var(--dm-solid);color:var(--dm-on-solid);font-size:16px;font-weight:800;letter-spacing:-.2px;cursor:pointer}
.io-submit:disabled{opacity:.42;cursor:not-allowed}
.iog-hint{font-size:11.5px;color:var(--dm-muted);text-align:center;margin-top:8px;min-height:17px}
.iog-button{display:flex;gap:7px;align-items:center;justify-content:center;min-height:46px;border:1px solid var(--dm-line);background:var(--dm-panel);color:var(--dm-ink);padding:10px 14px;border-radius:10px;font-size:14.5px;font-weight:700;cursor:pointer;flex-wrap:wrap}
.iog-button.full{width:100%}
.iog-button.primary{background:var(--dm-solid);color:var(--dm-on-solid);border-color:var(--dm-solid)}
.iog-button.quiet{background:transparent;border-color:transparent;color:var(--dm-muted)}
.iog-button small{font-size:11.5px;font-weight:600;opacity:.75}
.iog-review{padding:6px 2px 0}
.iog-reviewtitle{font-size:21px;font-weight:800;letter-spacing:-.7px;margin:10px 0 5px}
.iog-reviewmeta{display:grid;grid-template-columns:auto 1fr;gap:10px;font-size:13px;margin:20px 0 4px;padding:16px 0;border-top:1px solid var(--dm-line);border-bottom:1px solid var(--dm-line)}
.iog-reviewmeta dt{color:var(--dm-muted)}
.iog-reviewmeta dd{margin:0;text-align:right;font-weight:700}
.iog-reviewitem{padding:12px 0;border-bottom:1px solid var(--dm-line)}
.iog-reviewitem b{font-weight:800;font-size:14.5px}
.iog-recordparts{font-size:12.5px;color:var(--dm-muted);margin-top:3px;line-height:1.6}
.iog-recordparts i{font-style:normal;opacity:.7}
.iog-success{padding:30px 8px;text-align:center}
.iog-successmark{width:64px;height:64px;border-radius:50%;background:var(--dm-greenbg);color:var(--dm-green);display:grid;place-items:center;margin:0 auto 20px}
.iog-successmark svg.gi{width:30px;height:30px}
.iog-success h3{font-size:23px;letter-spacing:-.7px;font-weight:800;margin:0}
.iog-success p{font-size:13px;color:var(--dm-muted);margin:10px 0 24px;line-height:1.6}
.iog-success .iog-button{margin-top:9px}
@media(max-width:380px){.iog-movetype{padding:10px 8px;gap:6px}.iog-movetype strong{font-size:13px}.iog-movetypes.start .iog-movetype strong{font-size:14px}.iog-qtygrid{grid-template-columns:47px minmax(0,1fr) minmax(0,1fr) 52px;gap:5px;padding:10px 8px}.iog-vehicle .f.w{flex-basis:78px}}
`;

/* ---------- 상태 ---------- */
let LOGS={};         // Firebase 최근 기록 {id:rec}
let F=null;          // 작성 중 폼
let DONE=null;     // 방금 제출한 기록 요약(완료 화면용) {type,vehicle,wdate,total}
let P=null;          // 촬영 사진 {img, at(Date), taken(ms), name}
let busy=false;      // 제출 진행 중
let pingOk=+(localStorage.getItem('io_ping_ok')||0);
let lastErr='';
let flushing=false;
let SH={open:false,date:'',mine:true}; // 공유 화면 상태 (그날 전체 / mine=내 차량만)
let INV=null;        // Firebase inventory 최근 45일 {날짜:{팀:{위치:{time,unit,data}}}}
let invAt=0;         // INV 불러온 시각
let invPromise=null; // 진행 중인 실사 불러오기 약속 — 재진입 시 같은 약속을 돌려줌 (루프 방지)
let invWaiting=false;// 실사 도착 후 renderList 한 번만 예약
let _rlN=0,_rlT=0;   // renderList 과다 호출 차단기
let LED_OPEN={};     // 차량별 현황 펼침 상태 {plate:true}
let LIST_ALL=false;  // 목록 14일 전체 보기
let DAY_OPEN={};     // 지난 날짜 펼침 상태 {date:true}
let VOID_OPEN={};    // 취소된 기록 펼침 {날짜|차량:true}
let RECON={};        // 사유 {날짜:{차량:{reason,note,by,at,diff,verdict}}}
let RS=null;         // 사유 입력 중 {plate,date,reason,note}

/* ---------- 작성 중 임시 저장 (v12) ----------
   텍스트는 localStorage, 사진은 IndexedDB. 구분(입고/출고)별로 따로 보관 →
   입고 제출하고 1시간 뒤 출고를 쓰는 동안 서로 안 건드림. 내용이 있을 때만 저장(빈 폼이 덮어쓰지 않음) */
let _idb=null,_dsT=null;
function idb(){
  if(_idb)return _idb;
  _idb=new Promise((res,rej)=>{try{const q=indexedDB.open('dolbom_io',1);
    q.onupgradeneeded=()=>{try{q.result.createObjectStore('kv')}catch(e){}};
    q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)}catch(e){rej(e)}});
  return _idb;
}
async function idbSet(k,v){try{const d=await idb();return new Promise(res=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=()=>res(1);t.onerror=()=>res(0)})}catch(e){return 0}}
async function idbGet(k){try{const d=await idb();return new Promise(res=>{const t=d.transaction('kv','readonly');const r=t.objectStore('kv').get(k);r.onsuccess=()=>res(r.result||null);r.onerror=()=>res(null)})}catch(e){return null}}
async function idbDel(k){try{const d=await idb();return new Promise(res=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').delete(k);t.oncomplete=()=>res(1);t.onerror=()=>res(0)})}catch(e){return 0}}

function draftKey(t){return 'io_draft_'+RK+'_'+t}
function photoKey(t){return 'io_photo_'+RK+'_'+t}
function formHasContent(){return !!F&&(!!P||F.items.some(it=>it.product||itemAny(it))||!!F.note)}
function draftWrite(){ // 즉시 저장
  if(!F||busy||F.edit||!formHasContent())return; // 수정 중엔 임시 저장 안 함(기록 자체가 원본)
  try{localStorage.setItem(draftKey(F.type),JSON.stringify({
    type:F.type,date:F.date,wdate:F.wdate,dateEdit:!!F.dateEdit,vehicle:F.vehicle,custom:!!F.custom,
    worker:F.worker||'',crew2:F.crew2||'',items:F.items,note:F.note||'',step:F.step||'veh',hasPhoto:!!P,savedAt:Date.now()
  }))}catch(e){console.warn('[io] draft',e)}
}
function draftSave(){clearTimeout(_dsT);_dsT=setTimeout(draftWrite,400)} // 타이핑 중엔 묶어서
function photoDraftSave(){ // 사진은 스탬프 없는 원본(1280px)으로 — 복원 후 차량·시각이 바뀌어도 다시 찍힘
  if(!F||!P||F.edit)return;
  try{idbSet(photoKey(F.type),{data:baseDataURL(),at:P.at.getTime(),taken:P.taken||Date.now(),name:P.name||''})}catch(e){console.warn('[io] photo draft',e)}
}
function draftGet(t){
  try{const d=JSON.parse(localStorage.getItem(draftKey(t))||'null');
    if(!d||d.date!==kstDate(0))return null;                       // 날짜 넘어간 건 안 씀
    if(Date.now()-(d.savedAt||0)>14*3600e3)return null;
    const any=d.hasPhoto||d.note||(d.items||[]).some(it=>it.product||['c','s','k','t'].some(k=>num(it[k])||num(it[k+'B'])));
    return any?d:null;
  }catch(e){return null}
}
function draftClear(t){try{localStorage.removeItem(draftKey(t))}catch(e){}idbDel(photoKey(t))}
function draftPurge(){['in','out'].forEach(t=>{try{const d=JSON.parse(localStorage.getItem(draftKey(t))||'null');if(d&&d.date!==kstDate(0))draftClear(t)}catch(e){}})}
function draftWhen(d){try{const k=kst(new Date(d.savedAt));return pad(k.getHours())+':'+pad(k.getMinutes())+(d.hasPhoto?' · 사진 있음':'')}catch(e){return ''}}
function ioDraftDrop(){if(!F)return;draftClear(F.type);F.draft=null;renderForm();ioToast('새로 시작할게요')}
async function ioDraftResume(){
  const d=F&&F.draft;if(!d)return;
  F.type=d.type||F.type;F.wopts=wdOpts(F.type).opts;F.dateEdit=false;if(!F.fixedW){F.wpick=false;F.wdate=wdDefault(F.type,d.vehicle||'')} // 이어쓰기: 작업일은 지금 시각·차량 기준으로 다시 잡음
  F.vehicle=d.vehicle||'';F.custom=!!d.custom;F.worker=d.worker||'';F.crew2=d.crew2||(F.worker?partnerOf(F.worker):'');
  F.items=(d.items&&d.items.length)?d.items:[newItem()];F.note=d.note||'';F.step=d.step||(F.vehicle?'photo':'veh');F.draft=null;
  renderForm();
  if(!d.hasPhoto){ioToast('이어서 작성할게요');return}
  const box=$('ioPhotoBox');if(box)box.insertAdjacentHTML('beforeend','<div class="busy" id="ioPhotoBusy">사진 불러오는 중…</div>');
  const rec=await idbGet(photoKey(F.type));
  const done=()=>{const b=$('ioPhotoBusy');if(b)b.remove()};
  if(!rec||!rec.data){done();ioToast('사진은 못 살렸어요. 다시 촬영해주세요',true);return}
  const img=new Image();
  img.onload=()=>{P={img,at:new Date(rec.at||Date.now()),taken:rec.taken||Date.now(),name:rec.name||''};renderForm();ioToast('이어서 작성할게요')};
  img.onerror=()=>{done();ioToast('사진은 못 살렸어요. 다시 촬영해주세요',true)};
  img.src=rec.data;
}

/* ---------- 껍데기 ---------- */
function ensureShell(){
  if($('ioView'))return;
  const st=document.createElement('style');st.textContent=CSS+CSS_G;document.head.appendChild(st);
  const host=$('p-fair'); // 🚗 차량 탭 맨 위 (차량 배정·공정성 위)
  if(host){
    const box=document.createElement('div');box.id='ioView';
    if(host.firstChild){const sep=document.createElement('div');sep.className='io-sep';host.insertBefore(sep,host.firstChild);host.insertBefore(box,sep)} // 예전 구조(차량 탭 위쪽에 끼워 넣기)
    else host.appendChild(box);                                                                                                                  // v16: 입출고 전용 탭
    try{const _sw=window.sw;if(typeof _sw==='function'&&!_sw._io){const w=function(n){const r=_sw.apply(this,arguments);if(n==='fair')onTabOpen();return r};w._io=true;window.sw=w}}catch(e){}
    // v35: 스케줄러가 3분마다 시트를 다시 읽을 때(refreshSheet) 입출고 탭이 열려 있으면 카드도 다시 그림 — 새 예약·차량 배정 변경이 탭 안 바꿔도 반영되게
    try{const _rs=window.refreshSheet;if(typeof _rs==='function'&&!_rs._io){const w=async function(){const r=await _rs.apply(this,arguments);_vm.at=0;try{const p=$('p-fair');if(p&&p.classList.contains('on'))renderList()}catch(e){}return r};w._io=true;window.refreshSheet=w}}catch(e){}
    // 당번 모드를 켜고 끄면 [📊 취합] 버튼이 바로 뜨고 사라지게 — 끄면 열려 있던 취합 화면도 닫음
    ['adminOn','adminOff'].forEach(fn=>{try{const f=window[fn];if(typeof f==='function'&&!f._io){const w=function(){const r=f.apply(this,arguments);try{if(fn==='adminOff'&&window.ioAdmin&&window.ioAdmin.close)window.ioAdmin.close();renderList()}catch(e){}return r};w._io=true;window[fn]=w}}catch(e){}});
  }else{ // 차량 탭이 없는 페이지: 예전처럼 별도 패널 + 하단 탭
    const pane=document.createElement('div');pane.className='pane';pane.id='p-io';pane.innerHTML='<div id="ioView"></div>';
    const panes=document.querySelectorAll('.pane');const last=panes[panes.length-1];
    if(last&&last.parentNode)last.parentNode.insertBefore(pane,last.nextSibling);else document.body.appendChild(pane);
    const nav=document.querySelector('.nav');
    if(nav){const a=document.createElement('a');a.href='#';a.id='ioNavBtn';a.setAttribute('onclick','ioShow();return false');a.innerHTML='<span>📦</span>입출고';nav.appendChild(a)}
  }
  const ov=document.createElement('div');ov.className='io-ov';ov.id='ioOv';
  ov.innerHTML=`<div class="io-ov-in">
    <div class="io-top" id="ioTop"><div class="iog-phonehead"><h2 id="ioOvTitle">입출고 기록</h2><span class="iog-st">${RN}</span><button type="button" class="iog-close" onclick="ioClose()">${gi('x')} 닫기</button></div><div id="ioHead"></div></div>
    <div id="ioForm"></div>
  </div>
  <div class="io-foot" id="ioFoot"><div class="io-foot-in"><div class="iog-total"><span id="ioFootCnt">1개 제품 · 합계</span><strong><span id="ioFootTot">0</span><small>장</small></strong></div>
    <button type="button" class="io-submit" id="ioSubmitBtn" onclick="ioNext()">입력 내용 확인</button><div class="iog-hint" id="ioFootHint"></div></div></div>
  <input type="file" id="ioFile" accept="image/*" capture="environment" style="display:none" onchange="ioPhotoChange(this)">
  <input type="file" id="ioFileG" accept="image/*" style="display:none" onchange="ioPhotoChange(this)">`;
  document.body.appendChild(ov);
  const sh=document.createElement('div');sh.className='io-sh';sh.id='ioShare';
  sh.innerHTML='<div class="io-sh-in" id="ioShareIn"></div><div class="io-sh-ft"><div class="io-sh-ft-in"><button type="button" class="io-sh-btn" onclick="ioShareClose()">✕ 닫기</button><button type="button" class="io-sh-btn lnk" id="ioShareCopyBtn" onclick="ioShareCopy()">텍스트로 복사</button></div></div>';
  document.body.appendChild(sh);
  const vw=document.createElement('div');vw.className='io-view';vw.id='ioViewer';vw.setAttribute('onclick','if(event.target===this)ioViewClose()');
  vw.innerHTML='<button type="button" onclick="ioViewClose()">✕</button><img id="ioViewImg" alt=""><a id="ioViewLink" href="#" target="_blank" rel="noopener" style="display:none">드라이브에서 열기</a>';
  document.body.appendChild(vw);
  const hp=document.createElement('div');hp.className='io-help';hp.id='ioHelp';hp.setAttribute('onclick','if(event.target===this)ioHelpClose()');
  hp.innerHTML=`<div class="io-help-in">
    <h3>입출고 기록</h3>
    <div class="st"><b>1</b><span><b>내 팀 카드</b>에서 — 차에 실으면 <b>출고</b>, 시공 끝나고 남은 것을 사무실에 내리면 <b>반납</b>. 출고는 반납 전까지 계속 쌓이고(순환), <b>반납을 찍어야 그 순환의 로스(출고 − 사용 − 반납)가 계산돼요.</b> 남은 게 0장이면 카드의 [반납 0장]. 남은 매트는 다음 날로 안 넘기고 무조건 반납 후 다시 출고해요.</span></div>
    <div class="st"><b>2</b><span>한 화면에서 <b>내 차량 → 제품과 수량 → 적재 사진</b>을 채우고 <b>입력 내용 확인</b> → 숫자를 한 번 더 보고 제출. 쓰던 내용은 자동으로 임시 저장돼서 나갔다 와도 <b>이어쓰기</b>가 떠요.</span></div>
    <div class="st"><b>3</b><span>제출 뒤 <b>그날 기록 화면 보기</b>를 누르면 그날 화면이 떠요(입고 + 내일 실은 것 같이). 스크린샷해서 단톡방에. 안 맞으면 <b>사유</b>.</span></div>
    <div class="ref">수량은 <b>박스</b> 칸과 <b>장</b>(낱장) 칸에 나눠 적으면 장수는 자동으로 계산돼요.<br>1박스 = 500 12장 · 1M 22T 4장 · 1M 17T 6장 · 10T 24장(500)/8장(1M)</div>
    <button type="button" onclick="ioHelpClose()">확인</button>
  </div>`;
  document.body.appendChild(hp);
  const rs=document.createElement('div');rs.className='io-help';rs.id='ioReasonOv';rs.setAttribute('onclick','if(event.target===this)ioReasonClose()');
  rs.innerHTML='<div class="io-help-in"><h3>안 맞는 사유</h3><div class="io-rs-sub" id="ioRsSub"></div><div class="io-chips" id="ioRsChips"></div><input class="io-inp" id="ioRsNote" style="margin-top:10px" placeholder="메모 (선택) 예) 문틀 절단 중 3장 파손" maxlength="100" oninput="ioReasonNote(this.value)"><div class="io-rs-btns"><button type="button" onclick="ioReasonClose()">닫기</button><button type="button" class="del" id="ioRsDel" onclick="ioReasonDelete()" style="display:none">지우기</button><button type="button" class="save" onclick="ioReasonSave()">저장</button></div></div>';
  document.body.appendChild(rs);
}

function onTabOpen(){_vm.at=0; // 차량 탭이 열릴 때
  try{window.scrollTo(0,0)}catch(e){}
  renderList();
  if(obGet().length)ioFlush(false);
  if(!localStorage.getItem('io_help_seen'))ioHelp();
}
function ioShow(){
  if($('p-fair')&&typeof window.sw==='function'){window.sw('fair');return} // 차량 탭에 붙어 있으면 그 탭으로 (sw 래퍼가 onTabOpen 호출)
  document.querySelectorAll('.nav a').forEach(a=>a.classList.remove('on'));
  document.querySelectorAll('.pane').forEach(p=>p.classList.remove('on'));
  if($('ioNavBtn'))$('ioNavBtn').classList.add('on');if($('p-io'))$('p-io').classList.add('on');
  try{currentTab='io'}catch(e){}
  onTabOpen();
}
function ioHelp(){$('ioHelp').classList.add('show')}
function ioHelpClose(){$('ioHelp').classList.remove('show');localStorage.setItem('io_help_seen','1')}

/* ---------- 차량별 현황 (지난 실사 + 출고 − 입고 − 시공보고) ---------- */
const PID_PER={'500':12,'1000_22':4,'1000_17':6};
function keyPer(k){ // 재고조사 키 '500_모던_10T' → 박스당 장수 (옛 박스 기록 환산용)
  const t=String(k).split('_').pop();const pid=k.indexOf('1000_22')===0?'1000_22':k.indexOf('1000_17')===0?'1000_17':'500';
  return t==='10T'?(pid==='500'?24:8):PID_PER[pid];
}
function locSheets(d){ // 실사 1곳 {time,unit,data} → {all:전체 장수(10T 포함), t10:그중 10T} (unit '장'이면 그대로, 없으면 박스×장수)
  const o={all:0,t10:0};if(!d||!d.data)return o;
  const isSheet=d.unit==='장';
  Object.keys(d.data).forEach(k=>{const v=+d.data[k]||0;const n=isSheet?v:v*keyPer(k);o.all+=n;if(/_10T$/.test(k))o.t10+=n});
  return o;
}
function loadInventory(force){
  if(!force&&INV&&Date.now()-invAt<5*60000)return Promise.resolve(INV);
  if(invPromise)return invPromise; // 이미 불러오는 중이면 그 약속을 그대로 (끝난 약속을 돌려주면 renderList 무한 루프)
  try{
    invPromise=db.ref('inventory').orderByKey().startAt(kstDate(-45)).endAt(kstDate(0)+'\uf8ff').once('value')
      .then(s=>{INV=s.val()||{};invAt=Date.now();return INV})
      .catch(e=>{console.warn('[io] inventory',e);INV=INV||{};invAt=Date.now();return INV})
      .finally(()=>{invPromise=null});
  }catch(e){console.warn('[io] inventory',e);INV=INV||{};invAt=Date.now();invPromise=null;return Promise.resolve(INV)}
  return invPromise;
}
function vehicleSurveys(plate){ // 이 차량의 실사 목록 (오래된순) [{date,time,all,t10}]
  const np=normPlate(plate);const out=[];
  Object.keys(INV||{}).sort().forEach(date=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    const team=(INV[date]||{})[RN];if(!team)return;
    Object.keys(team).forEach(loc=>{if(normPlate(loc)!==np)return;const d=team[loc];if(!d||!d.time)return;const s=locSheets(d);out.push({date,time:String(d.time),all:s.all,t10:s.t10})});
  });
  return out;
}
function afterSurvey(rec,sv){ // 기록이 실사 뒤인지 — 같은 날은 실사 시각 이후만, 지연 입력은 날짜로만 판단
  if(rec.date>sv.date)return true;if(rec.date<sv.date)return false;
  if(rec.late)return false;return hm(rec.at)>sv.time;
}
function sumIO(recs,pred){ // 출고·입고 장수 합계 — 10T 포함 (판매갯수에 10T도 들어가므로 같은 묶음)
  const o={out:0,inn:0,n:0};
  recs.forEach(r=>{if(!pred(r))return;o.n++;
    const m=(r.items||[]).reduce((a,it)=>a+num(it.total)+num(it.tQty),0);
    if(r.type==='in')o.inn+=m;else o.out+=m});
  return o;
}
function jobsOf(plate,fromDate,toDate){ // 스케줄(J)에서 이 차량의 시공보고 판매갯수: fromDate 초과 ~ toDate 이하 (실측·차단 제외, AS는 판매갯수 있으면 포함). 차량번호 빈 행은 사수로 매칭
  const np=normPlate(plate);const o={sold:0,n:0,miss:0,list:[],noSold:false};
  const owner=vehicles()[plate]||'';
  jobs().forEach(j=>{
    if(!j)return;
    const jv=normPlate(vehicleOf(j));
    if(jv?jv!==np:!(owner&&(crewOf(j)[0]||String(j.sasu||'').trim())===owner))return; // 차량 있으면 그걸로, 없으면 사수=이 차 담당
    if(!(j.date>fromDate&&j.date<=toDate))return;
    const t=String(j.time||'').trim();if(t==='실측')return;
    if(/^(오전|오후)?\s*예약\s*[xX✕×](\s|$)/.test(String(j.addr||'').trim()))return;
    if(j.sold==null){o.noSold=true;return} // 스케줄러가 판매갯수를 안 넘기는 구버전
    const parts=jobParts(j);const q=parts.reduce((a,x)=>a+x.q,0); // 2026-12-08: 제품별 판매 (본 제품 + 시공보고 추가제품)
    if(q>0){o.sold+=q;o.n++;const ad=String(j.addr||'').replace(/\(.*?\)/g,'').trim().slice(0,16);parts.forEach(x=>o.list.push({date:j.date,addr:ad,q:x.q,prod:x.k}))}
    else if(t!=='AS'&&j.sasu&&!j.reported)o.miss++; // 2026-10-28: 0장으로 보고된 건은 미입력 아님
  });
  return o;
}
function firstRecordDate(){ // 이 지역 입출고 기록 중 가장 이른 날짜 (불러온 14일 범위 안)
  const {all}=allRecords();let d='';
  Object.values(all).forEach(r=>{if(r&&r.date&&r.status!=='void'&&(!d||r.date<d))d=r.date});
  return d;
}
function prodKeyOfCode(code){ // 스케줄 제품 칸('모던1m22','베이지1m17','마블50'…) → PRODUCTS.k ('1M 22T 모던' 등). 못 알아보면 ''
  const s=String(code||'');const col=/PU/i.test(s)?'PU화이트':/애견/.test(s)?'논슬립애견':/베이지/.test(s)?'베이지':/마블/.test(s)?'마블':/코튼/.test(s)?'코튼':/모던/.test(s)?'모던':''; // 신제품(PU화이트1m22·논슬립애견1m17) 먼저 판별
  if(!col)return '';
  if(/1m\s*22|1000\D*22|22t/i.test(s))return '1M 22T '+col;
  if(/1m\s*17|1000\D*17|17t/i.test(s))return '1M 17T '+col;
  return '500 '+col;
}
// 2026-12-08: 그 시공의 판매를 제품별로 [{k,q}]
//  · 본 제품 = 시공보고 색상(시트 U열, 판매갯수가 있을 때) → 못 알아보면 스케줄 제품 칸. 현장에서 제품이 바뀌어도 실제 판 제품으로 잡힘
//  · 추가제품 = 한 집에 두 제품을 판 경우(예: 1M 22T 34장 + 500 마블 35장). 시공보고서 '추가제품' 칸 → 특이사항 맨 앞 "[추가 마블50 35장]" → 스케줄러 parseCSV가 j.extra로 읽음
function jobParts(j){
  const out=[];if(!j)return out;
  const q=+j.sold||0;
  if(q>0)out.push({k:prodKeyOfCode(j.color)||prodKeyOfCode(j.mat&&j.mat[0]&&j.mat[0].t),q});
  (Array.isArray(j.extra)?j.extra:[]).forEach(x=>{const n=x?(+x.q||0):0;if(n>0)out.push({k:prodKeyOfCode(x.t),q:n})});
  return out;
}
function soldAll(j){return jobParts(j).reduce((a,x)=>a+x.q,0)} // 그 시공의 판매 장수 합계 (추가제품 포함)
const LOSS_EX=k=>/^500 /.test(String(k||'')); // 2026-12-08 대장 결정: 500매트는 로스에서 제외 (단종 예정) — 출고·반납·판매 장수는 그대로 보이고 로스 계산에서만 뺌
function myPlate(){const v=localStorage.getItem('io_last_vehicle')||'';return Object.keys(vehicles()).includes(v)?v:''}
function dayRecon(plate,date){ // 그날 이 차량: 출고 − 입고 − 시공보고 판매갯수 = 차이 (0이면 판 만큼 빼고 다 가져온 것). 제품별로도 계산
  const np=normPlate(plate);const {all}=allRecords();
  const recs=Object.values(all).filter(r=>r&&wd(r)===date&&r.status!=='void'&&normPlate(r.vehicle)===np);
  const io=sumIO(recs,()=>true);const jb=jobsOf(plate,addDays(date,-1),date);
  const by={};const add=(k,f,v)=>{if(!by[k])by[k]={out:0,inn:0,sold:0};by[k][f]+=v};
  recs.forEach(r=>{(r.items||[]).forEach(it=>{add(it.product||'?',r.type==='in'?'inn':'out',num(it.total)+num(it.tQty))})});
  let unknown=false;jb.list.forEach(j=>{if(j.prod)add(j.prod,'sold',j.q);else unknown=true});
  const prods=PRODUCTS.map(p=>p.k).filter(k=>by[k]).concat(Object.keys(by).filter(k=>!PRODUCTS.some(p=>p.k===k)));
  const byProd=prods.map(k=>({k,out:by[k].out,inn:by[k].inn,sold:by[k].sold,diff:by[k].out-by[k].inn-by[k].sold}));
  const mismatch=!unknown&&byProd.some(x=>x.diff!==0);
  return {date,out:io.out,inn:io.inn,n:io.n,hasIn:recs.some(r=>r.type==='in'),sold:jb.sold,miss:jb.miss,jobsN:jb.n,list:jb.list,diff:io.out-io.inn-jb.sold,byProd,mismatch,unknown};
}
function verdictTag(R,big){ // 판정 배지
  const c=big?' big':'';let cls='dim',txt='';
  if(!R.n&&!R.jobsN&&!R.miss){txt='기록 없음'}
  else if(R.miss){cls='warn';txt='시공보고 미입력 '+R.miss+'건'}
  else if(!R.out&&(R.inn||R.sold)){cls='warn';txt='출고 기록 없음'}
  else if(!R.hasIn&&!(R.out>0&&R.sold>0&&R.diff===0)){txt='반납 전'} // 다 써서 남은 게 없으면(출고−시공보고=0) 입고 없이도 판정
  else if(R.diff===0&&R.mismatch){cls='warn';txt='제품 불일치'}
  else if(R.diff===0){cls='ok';txt='딱 맞음 ✓'}
  else if(R.diff>0){cls='plus';txt='+'+R.diff+'장 안 돌아옴'}
  else {cls='minus';txt=R.diff+'장 차 재고 사용'}
  return `<span class="io-veh-diff ${cls}${c}">${txt}</span>`;
}
function reconEq(R){return `출고 <b>${R.out}</b> − 반납 <b>${R.inn}</b> − 시공보고 <b>${R.sold}</b>`}
function reconProdList(R){ // 제품별로 안 맞는 것만 — 판정이 나온 상태(입고 후·미보고 없음)에서만
  if(!R.hasIn||R.miss||!R.out)return [];
  return R.byProd.filter(x=>x.diff!==0).map(x=>({k:x.k,diff:x.diff,txt:x.k+' '+(x.diff>0?'+':'')+x.diff}));
}
function reconProdHtml(R){const l=reconProdList(R);if(!l.length)return '';return `<div class="io-rc-prod">${l.map(x=>`<span class="${x.diff>0?'plus':'minus'}">${esc(x.txt)}</span>`).join(' · ')}</div>`}
function verdictText(R){
  if(!R.n&&!R.jobsN&&!R.miss)return '기록 없음';if(R.miss)return '시공보고 미입력 '+R.miss+'건';if(!R.out&&(R.inn||R.sold))return '출고 기록 없음';if(!R.hasIn&&!(R.out>0&&R.sold>0&&R.diff===0))return '입고 전';
  if(R.diff===0&&R.mismatch)return '제품 불일치';
  return R.diff===0?'딱 맞음':R.diff>0?'+'+R.diff+'장 안 돌아옴':R.diff+'장 차 재고 사용';
}
/* ---------- 안 맞는 사유 ---------- */
function reasonOf(plate,date){const d=RECON[date];return d?d[normPlate(plate)]||null:null}
function needsReason(R){ // 사유 버튼이 뜨는 판정: 안 돌아옴 / 차 재고 사용 / 제품 불일치
  if(!R.n&&!R.jobsN&&!R.miss)return false;if(R.miss||(!R.out&&(R.inn||R.sold))||!R.hasIn)return false;
  return R.diff!==0||R.mismatch;
}
function reasonHtml(plate,date,R,inShare){ // 사유 줄 + 버튼
  const rs=reasonOf(plate,date);
  if(rs)return `<div class="io-rc-reason">사유: <b>${esc(rs.reason)}</b>${rs.note?' · '+esc(rs.note):''}${rs.by?` <span style="color:var(--dim)">(${esc(rs.by)})</span>`:''}${inShare?'':`<span class="ed" onclick="event.stopPropagation();ioReasonOpen('${esc(plate)}','${date}')">수정</span>`}</div>`;
  return needsReason(R)?`<button type="button" class="io-rbtn" onclick="event.stopPropagation();ioReasonOpen('${esc(plate)}','${date}')">사유 적기</button>`:'';
}
function reasonText(plate,date){const rs=reasonOf(plate,date);return rs?'사유: '+rs.reason+(rs.note?' · '+rs.note:''):''}
function ioReasonOpen(plate,date){
  const cur=reasonOf(plate,date)||{};RS={plate,date,reason:cur.reason||'',note:cur.note||''};
  const R=dayRecon(plate,date);
  $('ioRsSub').textContent=plate+' · '+fmtD(date)+' · '+verdictText(R);
  $('ioRsNote').value=RS.note;$('ioRsDel').style.display=cur.reason?'':'none';
  renderReasonChips();$('ioReasonOv').classList.add('show');
}
function renderReasonChips(){const box=$('ioRsChips');if(!box||!RS)return;box.innerHTML=REASONS.map(r=>`<div class="io-chip${RS.reason===r?' on':''}" onclick="ioReasonPick('${esc(r)}')">${esc(r)}</div>`).join('')}
function ioReasonPick(r){if(!RS)return;RS.reason=r;renderReasonChips()}
function ioReasonNote(v){if(RS)RS.note=v.slice(0,100)}
function ioReasonClose(){$('ioReasonOv').classList.remove('show');RS=null}
function ioReasonSave(){
  if(!RS)return;if(!RS.reason){ioToast('사유를 하나 골라주세요',true);return}
  const R=dayRecon(RS.plate,RS.date);
  const rec={reason:RS.reason,note:RS.note||'',by:vehicles()[RS.plate]||'',at:kstDT(new Date()),diff:R.diff,verdict:verdictText(R),dev:devId()};
  try{db.ref((IO_BETA?'io_recon_beta/':'io_recon/')+RK+'/'+RS.date+'/'+normPlate(RS.plate)).set(rec)}catch(e){console.warn('[io] reason',e);ioToast('저장 실패',true);return}
  obAdd({kind:'reason',id:'reason_'+Date.now(),payload:{action:'ioReason',region:RN,date:RS.date,vehicle:RS.plate,by:rec.by,reason:rec.reason,note:rec.note,diff:rec.diff,verdict:rec.verdict},tries:0,ts:Date.now()});
  ioToast('사유 저장');ioReasonClose();ioFlush(false);
}
function ioReasonDelete(){
  if(!RS)return;if(!confirm('사유를 지울까요?'))return;
  try{db.ref((IO_BETA?'io_recon_beta/':'io_recon/')+RK+'/'+RS.date+'/'+normPlate(RS.plate)).remove()}catch(e){}
  obAdd({kind:'reason',id:'reason_'+Date.now(),payload:{action:'ioReason',region:RN,date:RS.date,vehicle:RS.plate,remove:true},tries:0,ts:Date.now()});
  ioReasonClose();ioFlush(false);
}
function weekSummary(plate,today){ // 최근 7일 중 판정이 난 날의 차이 합계
  const o={days:0,sum:0,bad:0,noReason:0};
  for(let i=0;i<7;i++){const d=addDays(today,-i);const R=dayRecon(plate,d);
    if(!R.hasIn||R.miss||!R.out)continue;o.days++;o.sum+=R.diff;
    if(R.diff!==0||R.mismatch){o.bad++;if(!reasonOf(plate,d))o.noReason++}}
  return o;
}
function vehicleLedger(plate){
  const svs=vehicleSurveys(plate);const s1=svs[svs.length-1]||null;const s0=svs.length>1?svs[svs.length-2]:null;
  const np=normPlate(plate);const {all}=allRecords();
  const recs=Object.values(all).filter(r=>r&&r.date&&r.status!=='void'&&normPlate(r.vehicle)===np);
  const today=kstDate(0);
  const L={plate,s1,s0,cur:null,prev:null};
  if(s1){
    const io=sumIO(recs,r=>afterSurvey(r,s1));const jb=jobsOf(plate,s1.date,today);
    L.cur={io,jb,expect:s1.all+io.out-io.inn-jb.sold};
  }
  // 직전 구간 비교는 그 구간 시작 전부터 이 지역에 입출고 기록이 있었을 때만 (기록 시작 전 구간은 출고가 빠져 '잉여'로 보이는 허수가 됨)
  const first=firstRecordDate();
  if(s0&&s1&&s0.date>=kstDate(-DAYS)&&first&&first<=s0.date){
    const io=sumIO(recs,r=>afterSurvey(r,s0)&&!afterSurvey(r,s1));const jb=jobsOf(plate,s0.date,s1.date);
    if(io.n)L.prev={io,jb,expect:s0.all+io.out-io.inn-jb.sold,diff:s1.all-(s0.all+io.out-io.inn-jb.sold)};
  }
  return L;
}
function renderLedger(){
  const allPlates=Object.keys(vehicles());if(!allPlates.length)return '';
  const mine=myPlate();const showAll=admin()||!mine;const plates=showAll?allPlates:[mine];
  const today=kstDate(0);
  if(!INV&&!invWaiting){invWaiting=true;loadInventory(false).then(()=>{invWaiting=false;renderList()})}
  let h=`<div class="io-led"><div class="io-led-hd"><div><b>🚚 ${showAll?'차량별 현황':'내 차량'}</b><small>오늘 ${fmtD(today)}</small></div><button type="button" onclick="ioLedgerReload()">↻</button></div>`;
  let anyNoSold=false;
  plates.forEach(pl=>{
    const R=dayRecon(pl,today);const L=INV?vehicleLedger(pl):null;const who=vehicles()[pl]||'';const open=!!LED_OPEN[pl];
    h+=`<div class="io-veh${open?' open':''}" onclick="ioLedgerToggle('${esc(pl)}')"><div class="io-veh-l1"><span class="p">${esc(pl)}${who?`<small>${esc(who)}</small>`:''}</span><span class="e">${verdictTag(R,true)}</span></div>`;
    h+=`<div class="io-veh-eq">${reconEq(R)}${R.diff!==0&&R.hasIn&&!R.miss&&R.out?` = <b>${R.diff>0?'+':''}${R.diff}</b>`:''}${reconProdHtml(R)}${reasonHtml(pl,today,R)}</div>`;
    // 펼침: 오늘 시공 내역 + 실사 구간 누적
    h+=`<div class="io-veh-l2">`;
    if(R.list.length)h+=`오늘 시공: ${R.list.map(j=>esc(j.addr)+' '+j.q+'장').join(' · ')}<br>`;
    const nx=dayRecon(pl,nextWorkDay(today));if(nx.out)h+=`내일(${fmtMD(nextWorkDay(today))}) 것 미리 실음 <b>${nx.out}장</b><br>`;
    const wk=weekSummary(pl,today);if(wk.days)h+=`최근 7일 판정 ${wk.days}일: 합계 <b>${wk.sum>0?'+':''}${wk.sum}장</b>${wk.bad?` · 안 맞은 날 ${wk.bad}일`:''}${wk.noReason?` <span class="warn">· 사유 없음 ${wk.noReason}일</span>`:''}<br>`;
    if(!L)h+=`실사 기록 불러오는 중…`;
    else if(!L.s1)h+=`실사 기록 없음 (최근 45일)`;
    else{const c=L.cur;if(c.jb.noSold)anyNoSold=true;
      h+=`이번 주 있어야 할 <b>${c.expect}장</b> = ${fmtMD(L.s1.date)} 실사 ${L.s1.all} + 출고 ${c.io.out} − 입고 ${c.io.inn} − 시공 ${c.jb.sold}${c.jb.miss?` <span class="warn">· 미보고 ${c.jb.miss}건</span>`:''}${c.expect<0?` <span class="warn">· 출고 기록 누락</span>`:''}`;
      if(L.prev){const d=L.prev.diff;h+=`<br>지난 구간 ${fmtMD(L.s0.date)}→${fmtMD(L.s1.date)}: 실사 ${L.s1.all} vs 예상 ${L.prev.expect} → <b>${d===0?'일치':(d>0?'+':'')+d+'장 '+(d>0?'잉여':'부족')}</b>`}}
    h+=`</div></div>`;
  });
  h+=`<div class="io-led-note">${anyNoSold?'⚠️ 스케줄러가 판매갯수를 아직 안 넘겨줘요 — 업데이트 후 다시 보세요.<br>':''}${showAll&&!admin()?'출고·입고를 한 번 기록하면 내 차량만 보여요. ':''}싣고 나간 것 − 도로 내린 것 − 판 것(시공보고 판매갯수, 10T 포함) = 0이면 정상. 제품별로도 맞춰 봐요. 누르면 상세.</div></div>`;
  return h;
}
function ioLedgerToggle(pl){LED_OPEN[pl]=!LED_OPEN[pl];renderList()}
function ioLedgerReload(){INV=null;invAt=0;invWaiting=false;try{if(typeof refreshSheet==='function')refreshSheet(false)}catch(e){}renderList();ioToast('새로고침')}

/* ---------- 목록 ---------- */
/* 작성 중 폼의 수량 (v13) — 형태별로 박스 칸(it.cB…)과 낱장 칸(it.c…) 두 개. 환산 장수 = 박스 × 박스당 장수 + 낱장 */
function partPer(it,k){const p=prod(it.product);return p?(k==='t'?p.per10:p.per):0} // 박스당 장수 (색상 고르기 전엔 0)
function itemBox(it,k){return Math.min(num(it[k+'B']),999)}
function itemEa(it,k){return num(it[k])}
function itemQty(it,k){return itemBox(it,k)*partPer(it,k)+itemEa(it,k)}
function itemTotal(it){return itemQty(it,'c')+itemQty(it,'s')+itemQty(it,'k')}
function itemAny(it){return PART.some(pt=>itemBox(it,pt.k)||itemEa(it,pt.k))} // 색상과 상관없이 뭐라도 입력했는지
function itemLine(it){ // 저장된 기록(items 평탄화)용 — 제품 + 장수, 아래 줄에 형태별
  const parts=[['센터',it.cQty],['사이드',it.sQty],['코너',it.kQty],['10T',it.tQty]].filter(x=>num(x[1])>0).map(x=>x[0]+' '+num(x[1]));
  return '<b>'+esc(it.product)+'</b> <b>'+(num(it.total)+num(it.tQty))+'장</b><span class="q">'+esc(parts.join(' · '))+'</span>';
}
function thumbUrl(id,w){return 'https://drive.google.com/thumbnail?id='+id+'&sz=w'+(w||400)}
function viewUrl(id){return 'https://drive.google.com/file/d/'+id+'/view'}
function canFix(r){ // v32: 본인 기록(같은 폰)은 작업일 다음 날까지 수정·취소, 그 뒤엔 당번 모드 (예전엔 OWN_MIN분)
  if(admin())return true;if(!r||r.dev!==devId())return false;
  return kstDate(0)<=addDays(r.wdate||r.date||kstDate(0),1);
}
function canVoid(r){return canFix(r)}
function recById(id){return LOGS[id]||(obGet().find(e=>e.kind==='log'&&e.rec&&e.rec.id===id)||{}).rec||null}
function toFormItem(it){ // 저장된 항목(cBox/cEa/cQty…) → 입력 항목(cB/c…). 옛 기록(박스·낱장 없이 장수만)은 낱장으로
  const o={product:it&&it.product||''};
  PART.forEach(pt=>{const b=num(it&&it[pt.k+'Box']),e=num(it&&it[pt.k+'Ea']),q=num(it&&it[pt.k+'Qty']);o[pt.k+'B']=b;o[pt.k]=(!b&&!e&&q)?q:e});
  return o;
}

function allRecords(){ // Firebase 기록 + 이 폰의 전송 대기 기록 합치기
  const ob=obGet();const local={};ob.forEach(e=>{if(e.kind==='log'&&e.rec)local[e.rec.id]={photo:e.payload&&e.payload.photo,rec:e.rec,tries:e.tries||0}});
  const all={...LOGS};Object.keys(local).forEach(id=>{if(!all[id])all[id]=local[id].rec});
  return {all,local,ob};
}
function vehLabel(plate){const who=vehicles()[plate]||'';return esc(plate||'-')+(who?`<small>${esc(who)}</small>`:'')}
function groupByVehicle(recs){ // [{plate,recs}] — 차량 탭 등록 순서, 그 외 차량은 뒤에. 각 차량 안은 시간순
  const plates=Object.keys(vehicles());const keys=plates.map(normPlate);const g={};
  recs.forEach(r=>{const k=normPlate(r.vehicle)||'-';(g[k]=g[k]||[]).push(r)});
  const order=[...keys,...Object.keys(g).filter(k=>!keys.includes(k))];
  return order.filter(k=>g[k]).map(k=>({plate:g[k][0].vehicle||'-',recs:g[k].sort((a,b)=>(a.ts||0)-(b.ts||0))}));
}
function recCard(r,local){
  const lp=local[r.id];const pending=!!lp||r.status==='pending';const isVoid=r.status==='void';
  let th;
  if(lp&&lp.photo)th=`<div class="io-th" onclick="ioViewLocal('${esc(r.id)}')"><img src="${lp.photo}" alt=""></div>`;
  else if(r.photoId)th=`<div class="io-th" onclick="ioView('${esc(r.photoId)}')"><img src="${thumbUrl(r.photoId,300)}" alt="" loading="lazy" onerror="this.parentNode.innerHTML='사진<br>불러오기 실패'"></div>`;
  else th=`<div class="io-th">사진<br>전송 중</div>`;
  const late=r.late?'<span class="io-tag late">지연 입력</span>':'';
  const gap=r.photoGap>=LATE_MIN?`<span class="io-tag late" title="사진 시각과 제출 시각 차이">사진 ${r.photoGap}분 전</span>`:'';
  return `<div class="io-card${isVoid?' void':''}">${th}<div class="io-body">
    <div class="io-l1"><span class="io-tag ${r.type==='in'?'in':'out'}">${TYPE[r.type==='in'?'in':'out'].n}</span><span class="tm">${esc(hm(r.at))}</span>${r.worker?`<span class="who">${esc(r.worker)}</span>`:''}${pending?'<span class="io-tag wait">전송 대기</span>':''}${late}${gap}${isVoid?'<span class="io-tag void">취소됨</span>':''}</div>
    ${(r.items||[]).map(it=>`<div class="io-item">${itemLine(it)}</div>`).join('')}
    ${r.note?`<div class="io-note">${esc(r.note)}</div>`:''}${isVoid&&r.voidReason?`<div class="io-note">취소 사유: ${esc(r.voidReason)}</div>`:''}
  </div>${!isVoid&&canVoid(r)?`<div class="io-acts"><button type="button" class="io-x" onclick="ioVoid('${esc(r.id)}')">취소</button></div>`:''}</div>`;
}
function dayBlock(d,rs,local,forceOpen){
  const live=rs.filter(r=>r.status!=='void');
  const cnt={out:0,in:0};live.forEach(r=>cnt[r.type==='in'?'in':'out']++);
  const today=kstDate(0),yest=kstDate(-1),future=d>today;
  const label=d===today?'오늘 '+fmtD(d):d===yest?'어제 '+fmtD(d):future?(d===nextWorkDay(today)?'내일 ':'')+fmtD(d)+' · 미리 실은 것':fmtD(d);
  const open=forceOpen||!!DAY_OPEN[d];
  let h=`<div class="io-day"><div class="io-day-hd" onclick="${forceOpen?'':`ioDayToggle('${d}')`}"><b>${label}</b><span class="cnt">출고 ${cnt.out} · 반납 ${cnt.in}</span>${open&&live.length?`<button type="button" class="io-shb" onclick="event.stopPropagation();ioShare('${d}')">📤 공유</button>`:''}${forceOpen?'':`<span class="arr">${open?'▾':'▸'}</span>`}</div>`;
  if(!open)return h+'</div>';
  const sum={out:{},in:{}};live.forEach(r=>{(r.items||[]).forEach(it=>{const s=sum[r.type==='in'?'in':'out'];s[it.product]=s[it.product]||{q:0,t:0};s[it.product].q+=num(it.total);s[it.product].t+=num(it.tQty)})});
  const sumLine=k=>{const keys=PRODUCTS.map(p=>p.k).filter(pk=>sum[k][pk]&&(sum[k][pk].q||sum[k][pk].t));if(!keys.length)return '';return `<div><span class="t ${k}">${TYPE[k].n} 합계</span> ${keys.map(pk=>'<b>'+esc(pk)+'</b> '+(sum[k][pk].q+sum[k][pk].t)+'장'+(sum[k][pk].t?' (10T '+sum[k][pk].t+')':'')).join(' · ')}</div>`};
  const sl=sumLine('out')+sumLine('in');if(sl)h+=`<div class="io-sum">${sl}</div>`;
  groupByVehicle(rs).forEach(g=>{const R=dayRecon(g.plate,d);const live=g.recs.filter(r=>r.status!=='void'),voids=g.recs.filter(r=>r.status==='void');const vk=d+'|'+normPlate(g.plate);
    h+=`<div class="io-vh">🚚 ${vehLabel(g.plate)}</div>`+(future?`<div class="io-vh-rc"><span>미리 실은 것 <b>${R.out}</b>장</span><span class="io-veh-diff dim">${d===nextWorkDay(today)?'내일 것':fmtMD(d)+' 것'}</span></div>`:`<div class="io-vh-rc"><span>${reconEq(R)}${reconProdHtml(R)}${reasonHtml(g.plate,d,R)}</span>${verdictTag(R)}</div>`)+live.map(r=>recCard(r,local)).join('');
    if(voids.length)h+=VOID_OPEN[vk]?voids.map(r=>recCard(r,local)).join('')+`<div class="io-void-fold" onclick="ioVoidToggle('${esc(vk)}')">취소된 기록 접기</div>`:`<div class="io-void-fold" onclick="ioVoidToggle('${esc(vk)}')">취소된 기록 ${voids.length}건 보기</div>`});
  return h+'</div>';
}
let _boardLoad=0; // 0 안 불러옴 · 1 불러오는 중 · 2 실패
function loadBoard(){
  if(_boardLoad===1||(window.ioAdmin&&window.ioAdmin.mount))return;_boardLoad=1;
  const sc=document.createElement('script');sc.src='./ioadmin.js?v='+encodeURIComponent(IO_VER);
  sc.onload=()=>{ // v27: 순환 카드(iocycle.js)를 ioadmin 뒤에 이어서 — 못 불러와도 ioadmin 카드로 동작
    const cy=document.createElement('script');cy.src='./iocycle.js?v='+encodeURIComponent(IO_VER);
    cy.onload=cy.onerror=()=>{_boardLoad=0;renderList()};document.body.appendChild(cy)};
  sc.onerror=()=>{_boardLoad=2;try{sc.remove()}catch(e){}renderList()};
  document.body.appendChild(sc);
}
function renderList(){ // v16: 화면은 ioadmin.js가 그림 — 여기서는 넘기기만
  const v=$('ioView');if(!v)return;
  const _now=Date.now();if(_now-_rlT>2000){_rlT=_now;_rlN=0}if(++_rlN>60){if(_rlN===61)console.warn('[io] renderList 과다 호출 차단');return}
  if(SH.open)renderShare();
  if(window.ioAdmin&&typeof window.ioAdmin.mount==='function'){window.ioAdmin.mount();return}
  if(_boardLoad===2){v.innerHTML='<div class="iog-page" style="padding:28px 16px;text-align:center;color:var(--dm-muted);font-size:13px">입출고 화면을 불러오지 못했어요.<br><button type="button" class="iog-button" style="margin:12px auto 0" onclick="ioBoardRetry()">다시 시도</button></div>';return}
  if(!v.firstChild)v.innerHTML='<div class="iog-page" style="padding:28px 16px;text-align:center;color:var(--dm-muted);font-size:13px">입출고 화면 불러오는 중…</div>';
  loadBoard();
}
function ioBoardRetry(){_boardLoad=0;renderList()}
function outboxInfo(){ // 전송 대기 띠용 — live: 지금 보낼 수 있는 건, held: 서버(IoLog.gs)가 아직 ioEdit을 몰라 못 보내는 수정 건 (이 폰 것만 — 대기함은 폰마다 따로)
  const ob=obGet();const canEdit=!!caps().edit;const held=canEdit?0:ob.filter(e=>e.kind==='edit').length;const live=ob.filter(e=>!(e.kind==='edit'&&!canEdit));
  return {n:ob.length,live:live.length,held,stuck:live.some(e=>(e.tries||0)>=8),err:lastErr||'',flushing:!!flushing}}
function renderListOld(){
  const v=$('ioView');if(!v)return;
  const _now=Date.now();if(_now-_rlT>2000){_rlT=_now;_rlN=0}if(++_rlN>60){if(_rlN===61)console.warn('[io] renderList 과다 호출 차단');return} // 어떤 이유로든 폭주하면 스케줄러를 지키기 위해 멈춤
  const {all,local,ob}=allRecords();
  const from=kstDate(-(LIST_ALL?DAYS:LIST_DAYS));const today=kstDate(0);
  const list=Object.values(all).filter(r=>r&&wd(r)&&wd(r)>=from);
  if(SH.open)renderShare();
  let h=`<div class="iog-top"><div class="iog-brand"><span class="iog-mark">${gi('house')}</span><strong>입출고</strong><span class="iog-appname">${RN}</span></div><button type="button" class="io-q" onclick="ioHelp()" title="도움말">?</button></div>
  <div class="iog-nav"><button type="button" class="iog-navtab on">${gi('truck')}현장 입력</button>${admin()?`<button type="button" class="iog-navtab io-adm" onclick="ioAdminOpen()" title="관리자용 입출고 취합 · 엑셀 복사">${gi('table')}입출고 취합</button>`:''}</div>
  <div class="iog-page"><div class="iog-movetypes start">
    <button type="button" class="iog-movetype in" onclick="ioOpen('in')">${gi('warehouse')}<span><strong>${TYPE.in.btn}</strong></span></button>
    <button type="button" class="iog-movetype out" onclick="ioOpen('out')">${gi('truck')}<span><strong>${TYPE.out.btn}</strong></span></button>
  </div>`;
  if(ob.length){
    const stuck=ob.some(e=>(e.tries||0)>=8);
    h+=`<div class="io-status ${stuck||lastErr?'err':'wait'}"><span>📤 전송 대기 ${ob.length}건${lastErr?' · '+esc(lastErr):''}</span><button type="button" onclick="ioFlush(true)">${flushing?'전송 중…':'지금 보내기'}</button></div>`;
  }
  const days={};list.forEach(r=>{const d=wd(r);(days[d]=days[d]||[]).push(r)});
  // 오늘 작업일 먼저 (항상 펼침)
  if(days[today])h+=dayBlock(today,days[today],local,true);
  else h+=`<div class="io-today-empty">오늘 ${fmtD(today)} 기록 없음</div>`;
  // 내일 이후 작업분 (저녁에 미리 실은 것)
  Object.keys(days).filter(d=>d>today).sort().forEach(d=>{h+=dayBlock(d,days[d],local,true)});
  // 차량별 현황
  h+=renderLedger();
  // 지난 작업일 (접힘)
  Object.keys(days).filter(d=>d<today).sort().reverse().forEach(d=>{h+=dayBlock(d,days[d],local,false)});
  if(!LIST_ALL){const older=Object.values(all).some(r=>r&&wd(r)&&wd(r)<from);if(older)h+=`<button type="button" class="io-more" onclick="ioListMore()">지난 ${DAYS}일 기록 더 보기</button>`}
  v.innerHTML=h+'</div>';
}
function ioDayToggle(d){DAY_OPEN[d]=!DAY_OPEN[d];renderList()}
function ioVoidToggle(k){VOID_OPEN[k]=!VOID_OPEN[k];renderList()}
function ioListMore(){LIST_ALL=true;renderList()}
function ioView(id){const im=$('ioViewImg');im.src=thumbUrl(id,1600);const a=$('ioViewLink');a.href=viewUrl(id);a.style.display='block';$('ioViewer').classList.add('show')}
function ioViewLocal(id){const e=obGet().find(x=>x.rec&&x.rec.id===id);if(!e||!e.payload||!e.payload.photo)return;$('ioViewImg').src=e.payload.photo;$('ioViewLink').style.display='none';$('ioViewer').classList.add('show')}
function ioViewClose(){$('ioViewer').classList.remove('show');$('ioViewImg').src=''}

/* ---------- 공유 화면 (스크린샷 · 카톡용 텍스트) ---------- */
function shareFilter(recs){ // 내 차량만 보기
  if(!SH.mine)return recs;
  const mp=normPlate(myPlate());if(!mp)return recs;
  return recs.filter(r=>normPlate(r.vehicle)===mp);
}
function shareDay(date,onlyOut){
  const {all,local}=allRecords();
  let recs=Object.values(all).filter(r=>r&&wd(r)===date&&r.status!=='void');
  if(onlyOut)recs=recs.filter(r=>r.type!=='in');
  return {recs:shareFilter(recs).sort((a,b)=>(a.ts||0)-(b.ts||0)),local};
}
function shareRecords(){return shareDay(SH.date)} // 호환용
function ioShare(date){ // 그날 전체(차량별) + 다음 작업일 출고 — 제출 직후·날짜 공유 버튼 공용
  SH={open:true,date,mine:!!myPlate()};
  renderShare();$('ioShare').classList.add('show');$('ioShare').scrollTop=0;
}
function ioShareMine(v){SH.mine=!!v;renderShare();try{$('ioShare').scrollTop=0}catch(e){}}
function ioShareClose(){SH.open=false;$('ioShare').classList.remove('show')}

function partsText(it){ // "센터 40 · 사이드 16 · 코너 2 · 10T 2"
  return [['센터',it.cQty],['사이드',it.sQty],['코너',it.kQty],['10T',it.tQty]].filter(x=>num(x[1])>0).map(x=>x[0]+' '+num(x[1])).join(' · ');
}
function sumByProduct(recs){ // {out:{product:{q,t}}, in:{...}}
  const sum={out:{},in:{}};
  recs.forEach(r=>{(r.items||[]).forEach(it=>{const s=sum[r.type==='in'?'in':'out'];s[it.product]=s[it.product]||{q:0,t:0};s[it.product].q+=num(it.total);s[it.product].t+=num(it.tQty)})});
  return sum;
}
function sumLineText(sum,k){
  const keys=PRODUCTS.map(p=>p.k).filter(pk=>sum[k][pk]&&(sum[k][pk].q||sum[k][pk].t));
  if(!keys.length)return '';
  return TYPE[k].n+' 합계 · '+keys.map(pk=>pk+' '+(sum[k][pk].q+sum[k][pk].t)+'장'+(sum[k][pk].t?'(10T '+sum[k][pk].t+')':'')).join(' · ');
}
function recText(r){
  const T=TYPE[r.type==='in'?'in':'out'];
  const lines=['['+T.n+'] '+hm(r.at)+(r.worker?' · '+r.worker:'')];
  (r.items||[]).forEach(it=>{
    const parts=[['센터',it.cQty],['사이드',it.sQty],['코너',it.kQty],['10T',it.tQty]].filter(x=>num(x[1])>0).map(x=>x[0]+' '+num(x[1])+'장');
    lines.push(it.product+' '+(num(it.total)+num(it.tQty))+'장 ('+parts.join(' · ')+')');
  });
  if(r.note)lines.push('메모: '+r.note);
  if(r.late)lines.push('※ 지연 입력');
  return lines.join('\n');
}
function shareText(){
  const {recs}=shareDay(SH.date);
  let cyT='';try{if(window.ioCycle)cyT=ioCycle.shareText(SH.date,SH.mine?myPlate():'')}catch(e){}
  const nd=nextWorkDay(SH.date);const next=shareDay(nd,true).recs;
  if(!recs.length&&!next.length)return '';
  let t='';
  groupByVehicle(recs).forEach(g=>{const who=vehicles()[g.plate]||'';const R=dayRecon(g.plate,SH.date);const pl=reconProdList(R);const rt=reasonText(g.plate,SH.date);t+='🚚 '+g.plate+(who?' · '+who:'')+'\n출고 '+R.out+' − 입고 '+R.inn+' − 시공보고 '+R.sold+' → '+verdictText(R)+(pl.length?'\n'+pl.map(x=>x.txt).join(' · '):'')+(rt?'\n'+rt:'')+'\n\n'+g.recs.map(recText).join('\n\n')+'\n\n──────────\n\n'});
  if(recs.length){const sum=sumByProduct(recs);const sl=[sumLineText(sum,'out'),sumLineText(sum,'in')].filter(Boolean);
    t+=fmtD(SH.date)+' · '+RN+(sl.length?'\n'+sl.join('\n'):'')+'\n';}
  if(next.length){
    t+='\n🚚 '+fmtMD(nd)+' 것 실음\n\n';
    groupByVehicle(next).forEach(g=>{const who=vehicles()[g.plate]||'';t+='🚚 '+g.plate+(who?' · '+who:'')+'\n'+g.recs.map(recText).join('\n\n')+'\n\n'});
    const sum=sumByProduct(next);const sl=sumLineText(sum,'out');if(sl)t+=sl+'\n';
  }
  return (cyT?cyT+'\n\n──────────\n\n':'')+t.trim();
}
function shareRow(r,local){ // 기록 한 줄 (사진 + 제품 내역)
  const k=r.type==='in'?'in':'out';const lp=local[r.id];const pending=!!lp||r.status==='pending';
  let th;
  if(lp&&lp.photo)th=`<div class="io-sh-th" onclick="ioViewLocal('${esc(r.id)}')"><img src="${lp.photo}" alt=""></div>`;
  else if(r.photoId)th=`<div class="io-sh-th" onclick="ioView('${esc(r.photoId)}')"><img src="${thumbUrl(r.photoId,300)}" alt="" onerror="this.parentNode.innerHTML='사진<br>실패'"></div>`;
  else th=`<div class="io-sh-th">사진<br>전송 중</div>`;
  const items=(r.items||[]).map(it=>{const parts=[['센터',it.cQty],['사이드',it.sQty],['코너',it.kQty],['10T',it.tQty]].filter(x=>num(x[1])>0).map(x=>x[0]+' '+num(x[1]));
    return `<div class="io-sh-line"><b>${esc(it.product)}</b> <b>${num(it.total)+num(it.tQty)}장</b><span class="q">${esc(parts.join(' · '))}</span></div>`}).join('');
  return `<div class="io-sh-row"><div class="b"><div class="io-sh-l1"><span class="io-tag ${k}">${TYPE[k].n}</span><b>${esc(hm(r.at))}</b>${r.worker?`<span class="q" style="font-size:12px;color:var(--sub)">${esc(r.worker)}</span>`:''}${pending?'<span class="io-tag wait">사진 전송 중</span>':''}${r.late?'<span class="io-tag late">지연 입력</span>':''}</div>${items}${r.note?`<div class="io-sh-memo">${esc(r.note)}</div>`:''}</div>${th}</div>`;
}
function sumHtml(sum,keysOnly){ // 합계 줄
  return (keysOnly||['out','in']).map(k=>{const keys=PRODUCTS.map(p=>p.k).filter(pk=>sum[k][pk]&&(sum[k][pk].q||sum[k][pk].t));if(!keys.length)return '';
    return `<div><span class="t ${k}">${TYPE[k].n} 합계</span>${keys.map(pk=>'<b>'+esc(pk)+'</b> '+(sum[k][pk].q+sum[k][pk].t)+'장'+(sum[k][pk].t?' (10T '+sum[k][pk].t+')':'')).join(' · ')}</div>`}).filter(Boolean).join('');
}
function renderShare(){
  const box=$('ioShareIn');if(!box||!SH.open)return;
  const {recs,local}=shareDay(SH.date);
  const nd=nextWorkDay(SH.date);const next=shareDay(nd,true).recs;
  const mp=myPlate();
  let h=`<div class="io-sh-hd"><div><div class="io-sh-t">📦 입·출고</div><div class="io-sh-s">돌봄매트 ${RN} · ${fmtD(SH.date)}</div></div></div>`;
  // 차량이 둘 이상 섞여 있을 때만 토글
  const {all}=allRecords();
  const plateSet=new Set(Object.values(all).filter(r=>r&&r.status!=='void'&&(wd(r)===SH.date||wd(r)===nd)).map(r=>normPlate(r.vehicle)));
  if(mp&&plateSet.size>1)h+=`<div class="io-sh-tabs"><button type="button" class="${SH.mine?'on':''}" onclick="ioShareMine(1)">내 차량 ${esc(mp)}</button><button type="button" class="${SH.mine?'':'on'}" onclick="ioShareMine(0)">전체</button></div>`;
  let cyH='';try{if(window.ioCycle)cyH=ioCycle.shareHTML(SH.date,SH.mine?mp:'')}catch(e){console.warn('[io] cycle share',e)} // v27 순환 정산 블록 (출고/사용/반납/로스 + 담당 2명)
  h+=cyH;
  if(!recs.length&&!next.length&&!cyH){h+=`<div class="io-empty">이날 기록이 없어요.${SH.mine&&mp?'<br><span style="font-size:12px">다른 차량 기록은 [전체]에서 볼 수 있어요.</span>':''}</div>`;box.innerHTML=h;
    const cb0=$('ioShareCopyBtn');if(cb0)cb0.disabled=true;return}
  if(recs.length){
    groupByVehicle(recs).forEach(g=>{
      const R=dayRecon(g.plate,SH.date);
      h+=`<div class="io-sh-veh"><div class="io-sh-vh">🚚 ${vehLabel(g.plate)}</div><div class="io-sh-rc"><span>${reconEq(R)}${reconProdHtml(R)}${reasonHtml(g.plate,SH.date,R,false)}</span>${verdictTag(R)}</div>`;
      g.recs.forEach(r=>{h+=shareRow(r,local)});
      h+=`</div>`;
    });
    const p=sumHtml(sumByProduct(recs));if(p)h+=`<div class="io-sh-tot">${p}</div>`;
  }
  // 다음 작업일에 쓰려고 미리 실은 것 — 사진·내역까지 전부 (스크린샷 1장으로 입고+출고가 같이 나오게)
  if(next.length){
    h+=`<div class="io-sh-nx"><div class="io-sh-nxh">🚚 ${fmtMD(nd)} 것 실음</div>`; // v22: 짧게 되살림 — 이 묶음은 오늘 계산이 아니라 다음 시공일 출고
    groupByVehicle(next).forEach(g=>{
      h+=`<div class="io-sh-veh"><div class="io-sh-vh">🚚 ${vehLabel(g.plate)}</div>`;
      g.recs.forEach(r=>{h+=shareRow(r,local)});
      h+=`</div>`;
    });
    const p=sumHtml(sumByProduct(next),['out']);if(p)h+=`<div class="io-sh-tot">${p}</div>`;
    h+=`</div>`;
  }
  h+=`<div class="io-sh-note">이 화면을 스크린샷해서 단톡방에 올려주세요.</div>`;
  box.innerHTML=h;
  const cb=$('ioShareCopyBtn');if(cb)cb.disabled=false;
}
function copyText(text,onOk){
  const fallback=()=>{const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;opacity:0;font-size:16px';document.body.appendChild(ta);ta.focus();ta.select();try{ta.setSelectionRange(0,999999)}catch(e){}let ok=false;try{ok=document.execCommand('copy')}catch(e){}document.body.removeChild(ta);if(ok)onOk();else ioToast('복사가 안 돼요 · 스크린샷으로 올려주세요',true)};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(onOk).catch(fallback);else fallback();
}
function ioShareCopy(){
  const t=shareText();if(!t){ioToast('복사할 기록이 없어요',true);return}
  copyText(t,()=>ioToast('📋 복사됨 · 카톡에 붙여넣기'));
}

/* ---------- 작성 (장 단위) ---------- */
function newItem(){return {product:'',cB:0,c:0,sB:0,s:0,kB:0,k:0,tB:0,t:0}} // cB=센터 박스, c=센터 낱장 …
function ioOpen(type,plate,wdate,editId){ // plate: 팀 카드에서 열 때 그 차량을 미리 고름 (등록 안 된 번호면 '직접 입력'으로). wdate: 카드가 정한 작업일(달력 날짜·순환 날짜) — 넘어오면 그대로 고정
  // editId(v32): 그 날짜에 이미 남긴 기록 — 빈 폼 대신 그 기록을 채워서 열고, 저장하면 새 기록이 아니라 그 기록을 고침
  const t=type==='in'?'in':'out';
  const r=editId?recById(editId):null;
  if(editId&&!r){ioToast('기록을 찾지 못했어요. 새로고침 후 다시 열어주세요',true);return}
  if(r&&!canFix(r)){ioToast(fmtMD(r.wdate||r.date)+' '+TYPE[r.type==='in'?'in':'out'].n+' 기록은 본인 폰에서 작업일 다음 날까지만 고칠 수 있어요. 그 뒤엔 당번 모드에서',true);return}
  const vs=Object.keys(vehicles());
  const lastV=localStorage.getItem('io_last_vehicle')||'';
  const want=String(r?r.vehicle:plate||'').trim();const reg=want?vs.find(p=>normPlate(p)===normPlate(want)):'';
  const vehicle=reg||want||(vs.includes(lastV)?lastV:(vs.length===1?vs[0]:''));
  const w=wdOpts(t);
  const fixedW=!!r||/^\d{4}-\d{2}-\d{2}$/.test(String(wdate||''));
  const wd0=r?(r.wdate||r.date):fixedW?String(wdate):wdDefault(t,vehicle);const c0=r?(Array.isArray(r.crew)&&r.crew.length?r.crew:[r.worker]).filter(Boolean):(vehicle?defaultCrew(vehicle,wd0):[]);
  // 2026-10-06c/d: 오늘 카드에서 새 [출고]인데 오늘 반납을 이미 찍었거나 15시 이후면(저녁에 내일 것 싣기) '오늘 것 / 내일 것'을 고르게 함 — 자동으로 정하진 않고 묻기만, 고르기 전엔 제출 안 됨
  const needDay=t==='out'&&!r&&fixedW&&String(wdate)===kstDate(0)&&!!vehicle&&(hasInOn(vehicle,kstDate(0))||kst(new Date()).getHours()>=15);
  F={type:t,date:kstDate(0),wdate:wd0,fixedW,wopts:w.opts,wpick:fixedW,dateEdit:false,needDay,vehicle,custom:!!(want&&!reg),worker:c0[0]||'',crew2:c0[1]||'',crewTouched:!!r,items:r?((r.items||[]).length?r.items.map(toFormItem):[newItem()]):[newItem()],note:r?String(r.note||''):'',step:'veh',stage:'edit',draft:r?null:draftGet(t),
     edit:r?{id:r.id,at:r.at||'',photoId:r.photoId||'',pending:!!obGet().find(e=>e.kind==='log'&&e.rec&&e.rec.id===r.id),zero:!!r.zero,editN:num(r.editN)}:null};
  P=null;busy=false;DONE=null;
  $('ioFoot').style.display='';
  const tt=$('ioOvTitle');if(tt)tt.textContent=TYPE[t].n+(r?' 기록 수정':' 기록');
  renderForm();
  $('ioOv').classList.add('show');$('ioOv').scrollTop=0;
}
function hasInOn(plate,D){try{const all=allRecords().all||{};const np=normPlate(plate);return Object.values(all).some(r=>r&&r.type==='in'&&r.status!=='void'&&normPlate(r.vehicle)===np&&wd(r)===D)}catch(e){return false}}
function ioDayPick(d){if(!F||!/^\d{4}-\d{2}-\d{2}$/.test(d||''))return;F.wdate=d;F.needDay=false;F.dayPicked=true;applyCrew();renderForm();draftSave()}
function ioEditNew(){ // 수정 화면에서 '따로 추가' — 같은 날짜에 새 기록으로 (같은 날 두 번 실은 경우)
  if(!F||!F.edit||busy)return;const t=F.type,v=F.vehicle,w=F.wdate;
  F.edit=null;F.items=[newItem()];F.note='';F.crewTouched=false;const c0=v?defaultCrew(v,w):[];F.worker=c0[0]||'';F.crew2=c0[1]||'';P=null;
  const tt=$('ioOvTitle');if(tt)tt.textContent=TYPE[t].n+' 기록';renderForm();try{$('ioOv').scrollTop=0}catch(e){}
}
function ioVoidFromForm(){if(!F||!F.edit||busy)return;const id=F.edit.id;ioClose();ioVoid(id)}
function ioPickDate(){const i=$('ioWd');if(!i)return;try{i.showPicker()}catch(e){try{i.focus();i.click()}catch(_){}}}
function ioEditWdate(v){if(!F||!F.edit||!admin())return;if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return;F.wdate=v;renderForm()} // 당번: 기록 수정 때 작업일 바꾸기 (저녁에 내일 것을 오늘 날짜로 찍은 출고 바로잡기)
function ioClose(){
  if(busy)return;
  if(F&&!F.edit&&formHasContent()){draftWrite();photoDraftSave();ioToast('임시 저장했어요 · 다시 열면 이어쓸 수 있어요')}
  $('ioOv').classList.remove('show');F=null;P=null;DONE=null;$('ioFile').value='';{const g=$('ioFileG');if(g)g.value=''}{const hd=$('ioHead');if(hd)hd.innerHTML=''}
}
function ioType(t){
  if(!F)return;const old=F.type;if(old===t){renderForm();return}
  const had=formHasContent();
  F.type=t;const w=wdOpts(t);F.wopts=w.opts;if(!F.fixedW){F.wpick=false;F.wdate=wdDefault(t,F.vehicle)}applyCrew();const tt=$('ioOvTitle');if(tt)tt.textContent=TYPE[t].n+' 기록';
  if(had){draftClear(old);F.draft=null;draftWrite();photoDraftSave()} // 쓰던 내용을 새 구분으로 옮김
  else F.draft=draftGet(t);
  renderForm();drawPreview();
}
/* 3단계 */
function formTotal(){let s=0;F.items.forEach(it=>{s+=itemTotal(it)+itemQty(it,'t')});return s}
function ioStep(){} // v15: 3단계 탭을 없앰 (예전 호출과의 호환용 빈 함수)
function formMissing(){ // 다음으로 못 넘어가는 이유 {sec,msg} — 화면 순서(차량 → 제품 → 사진)대로
  if(!F.vehicle)return {sec:'ioSecVeh',msg:'차량을 선택해주세요'};
  let n=0;
  for(let i=0;i<F.items.length;i++){const it=F.items[i];const any=itemAny(it);if(!it.product&&!any)continue;
    if(!it.product)return {sec:'ioPc_'+i,msg:'제품 '+(i+1)+'을 골라주세요'};
    if(!any)return {sec:'ioPc_'+i,msg:'제품 '+(i+1)+'의 수량이 비어 있어요'};n++}
  if(!n||!formTotal())return {sec:'ioItems',msg:'수량을 1장 이상 입력해주세요'};
  if(!P&&!(F.edit&&F.edit.photoId))return {sec:'ioSecPhoto',msg:'사진을 촬영하면 다음으로 넘어갈 수 있어요'}; // 수정 땐 기존 사진 유지 가능
  return null;
}
function refreshSteps(){ // v15: 아래 고정 바(제품 수·합계·버튼·안내) 갱신 — 입력할 때마다 불림
  if(!F||!$('ioFoot'))return;
  const tot=formTotal();const n=F.items.filter(it=>it.product||itemAny(it)).length||1;const review=F.stage==='review';const miss=formMissing();
  $('ioFootCnt').textContent=n+'개 제품 · 합계';$('ioFootTot').textContent=tot;
  const sb=$('ioSubmitBtn');sb.className='io-submit '+F.type+(review?' go':'');
  sb.innerHTML=busy?'저장 중…':review?tot+'장 '+TYPE[F.type].n+' 제출':'입력 내용 확인 '+gi('arrow');
  sb.disabled=busy||(!review&&!!miss);
  $('ioFootHint').textContent=review?'제출하면 바로 저장돼요. 틀린 데가 있으면 위의 [돌아가서 수정].':(miss?miss.msg+'.':'차량 · 제품 · 수량을 마지막으로 확인해요.');
}
function ioNext(){ // 고정 바의 큰 버튼: 작성 중엔 최종 확인으로, 최종 확인에선 제출
  if(!F||busy)return;
  if(F.stage==='review'){ioSubmit();return}
  if(F.needDay){ioToast('오늘 것인지 내일 것인지 먼저 골라주세요',true);try{$('ioOv').scrollTop=0}catch(e){}return}
  const m=formMissing();if(m){ioToast(m.msg,true);const el=$(m.sec);if(el)try{el.scrollIntoView({behavior:'smooth',block:'center'})}catch(e){}return}
  F.stage='review';renderForm();try{$('ioOv').scrollTop=0}catch(e){}
}
function ioEdit(){if(!F||busy)return;F.stage='edit';renderForm();try{$('ioOv').scrollTop=0}catch(e){}}
function ioVehPick(v){if(v==='__custom'){ioVehicleCustom();return}if(v){ioVehicle(v);return}F.custom=false;F.vehicle='';renderForm();draftSave()}
function reviewHtml(){
  const tot=formTotal();const items=F.items.filter(it=>it.product&&itemAny(it));
  const E=F.edit;
  return `<div class="iog-review"><span class="iog-st ok">최종 확인</span><div class="iog-reviewtitle">${E?`${tot}장으로 고치는 게 맞나요?`:`${tot}장, ${F.type==='out'?'차에 싣는 게':'사무실에 내리는 게'} 맞나요?`}</div><p class="iog-tiny">${E?esc(String(E.at||'').slice(5,16))+' 기록을 이 내용으로 바꿔요. 카드와 로스 계산에 바로 반영돼요.':'숫자와 차량을 한 번만 더 확인해주세요.'}</p>
    <dl class="iog-reviewmeta"><dt>차량</dt><dd>${esc(F.vehicle)}${F.worker?' · '+esc([F.worker,F.crew2].filter(Boolean).join(' / ')):''}</dd><dt>구분</dt><dd>${RN} ${F.type==='out'?'출고 · 차에 실음':'반납 · 사무실에 내림'}</dd>${F.wdate&&F.wdate!==kstDate(0)?`<dt>쓰는 날</dt><dd>${esc(fmtD(F.wdate))} 시공 것</dd>`:''}<dt>사진</dt><dd>${P?(E?'새로 촬영':'1장 첨부'):E&&E.photoId?'기존 사진 유지':'없음'}</dd></dl>
    ${items.map(it=>`<div class="iog-reviewitem"><b>${esc(it.product)}</b><div class="iog-recordparts">${PART.filter(pt=>itemQty(it,pt.k)>0).map(pt=>pt.n+' '+itemQty(it,pt.k)+'장'+(itemBox(it,pt.k)?` <i>(${itemBox(it,pt.k)}박스+${itemEa(it,pt.k)})</i>`:'')).join(' · ')}</div></div>`).join('')}
    ${F.note?`<p class="iog-tiny" style="margin-top:12px;white-space:pre-wrap">${esc(F.note)}</p>`:''}
    <button type="button" class="iog-button quiet full" style="margin-top:18px" onclick="ioEdit()">돌아가서 수정</button></div>`;
}
function successHtml(){
  const d=DONE;const other=d.type==='in'?'out':'in';
  return `<div class="iog-success"><div class="iog-successmark">${gi('check')}</div><h3>${d.edit?'기록을 고쳤어요.':'기록을 남겼어요.'}</h3><p>${esc(d.vehicle)} · ${TYPE[d.type].n} ${d.total}장${d.wdate&&d.wdate!==kstDate(0)?' · <b>'+esc(fmtMD(d.wdate))+' 것</b>':''}<br>${d.edit?'팀 카드와 로스 계산에 바로 반영돼요.':'팀 카드에 바로 반영돼요. 사진은 뒤에서 전송 중이에요.'}${d.type==='in'&&!d.edit?'<br><b>오늘 정산이 끝났어요</b> — 카드에서 로스를 확인하세요.':''}</p>
    <button type="button" class="iog-button primary full" onclick="ioDoneShare()">보고 화면 보기 <small>스크린샷 · 단톡방 공유</small></button>
    <button type="button" class="iog-button quiet full" onclick="ioClose()">닫기 · 팀 카드에서 확인</button></div>`;
}
function ioDoneShare(){const d=DONE;$('ioOv').classList.remove('show');DONE=null;if(!d)return;try{if(window.ioCycle&&ioCycle.report&&d.vehicle){ioCycle.report(d.vehicle,d.wdate||kstDate(0));return}}catch(e){}ioShare(d.wdate>kstDate(0)?kstDate(0):d.wdate)} // v31: 제출 직후엔 그 차량 순환 보고 화면(한 화면 스크린샷용), iocycle 없으면 옛 그날 화면
function ioDoneAdmin(){$('ioOv').classList.remove('show');DONE=null;ioAdminOpen()}
function jobRowHTML(j,right,rightCls){ // v36: 갈 현장 한 건 = 두 줄 — ① 시간 · 주소 · (오른쪽 값) ② 제품 칩(색상별) · 평수 · 시공범위(스케줄 '범위' 칸: 얼마나·뭘 챙길지) · AS 구분
  const t=String(j.time||'').trim();const isAs=/^AS$/i.test(t);
  const tc=isAs?'as':/^오후/.test(t)?'pm':'am';const tl=isAs?'AS':(t.slice(0,2)||'시공');
  const addr=String(j.addr||'').replace(/\(.*?\)/g,'').trim();
  let mats=[];try{(Array.isArray(j.mat)?j.mat:[]).forEach(m=>{const k=m&&prodKeyOfCode(m.t);const l=k?k.replace('1M ','1M·'):(m&&m.t?String(m.t).trim():'');if(l&&mats.indexOf(l)<0)mats.push(l)})}catch(e){}
  if(!mats.length)mats=[j._pl||prodLabelOf(j)];
  const mc=l=>/PU/i.test(l)?'mp':/애견/.test(l)?'md':/베이지/.test(l)?'mb':/마블/.test(l)?'mr':/코튼/.test(l)?'mc':/모던/.test(l)?'mm':'mn';
  const scope=String(j.scope||'').trim();const cat=isAs?String(j.category||'').trim():'';
  const info=[j.py&&String(j.py).trim()&&String(j.py).trim()!=='0'?String(j.py).trim()+'평':'',scope].filter(Boolean).join(' · ');
  return `<div class="j2"><div class="l1"><em class="t ${tc}">${esc(tl)}</em><span class="a">${esc(addr)}</span>${right?`<b class="r${rightCls?' '+rightCls:''}">${right}</b>`:''}</div><div class="l2">${mats.map(l=>`<span class="mat ${mc(l)}">${esc(l)}</span>`).join('')}${info?`<span class="s">${esc(info)}</span>`:''}${cat?`<em class="cat">${esc(cat)}</em>`:''}</div></div>`;
}
function prodLabelOf(j){try{if(window.ioCycle&&ioCycle.prodLabel)return ioCycle.prodLabel(j)}catch(e){}const k=prodKeyOfCode(j.mat&&j.mat[0]&&j.mat[0].t);return k?k.replace('1M ','1M·'):'제품 미정'}
function rawJob(r){const j=jobs().find(x=>x&&x.id===r.id);return j||{time:r.isAs?'AS':(r.time||''),addr:r.addr||'',py:r.py||'',_pl:r.prod||''}} // 순환 행(요약) → 스케줄 원본 (범위·제품 칸 때문에)
function formJobs(){ // v28/v36: 출고 = 작업일(F.wdate)에 이 차가 갈 현장, 반납 = 그 작업일이 들어가는 순환에서 돈 현장 + 판매 장수. {label: 상단 날짜 옆 "현장 N곳", html: 목록}
  const R={label:'',html:''};
  if(!F.vehicle||F.custom)return R;
  const np=normPlate(F.vehicle);const owner=vehicles()[F.vehicle]||'';const crew=[F.worker,F.crew2].filter(Boolean);
  let vo={};try{if(window.ioCycle&&ioCycle.vehOv)vo=ioCycle.vehOv(F.vehicle)||{}}catch(e){}const vadd=vo.add||{},vdel=vo.del||{};
  const mine=j=>{if(vdel[j.id])return false;if(vadd[j.id])return true;const jv=normPlate(vehicleOf(j));if(jv)return jv===np;const s=crewOf(j)[0]||String(j.sasu||'').trim();return !!s&&(crew.indexOf(s)>=0||s===owner)};
  const ok=j=>j&&j.addr&&String(j.time||'').trim()!=='실측'&&!/^(오전|오후)?\s*예약\s*[xX✕×](\s|$)/.test(String(j.addr||'').trim());
  const d=F.wdate||kstDate(0);
  if(F.type==='out'){
    let list=null;
    try{if(window.ioCycle&&ioCycle.schedJobs)list=ioCycle.schedJobs(F.vehicle,d)}catch(e){list=null}
    if(!list)list=jobs().filter(j=>ok(j)&&j.date===d&&mine(j)).sort((a,b)=>String(a.time).localeCompare(String(b.time)));
    if(!list.length){R.label='시공 없음';return R}
    R.label='현장 '+list.length+'곳';R.html=`<div class="iog-jobs">${list.map(j=>jobRowHTML(j,'','')).join('')}</div>`;return R;
  }
  let cy=null;try{if(window.ioCycle)cy=ioCycle.cycleOn?ioCycle.cycleOn(F.vehicle,d).cur:ioCycle.latestOf(F.vehicle).cur}catch(e){} // 작업일이 들어가는 순환 (카드가 달력 날짜 기준이라 그 순환에 반납)
  // 열린 순환, 또는 닫힌 순환에 같은 작업일로 추가 반납 → 그 순환에 연결된 현장 (제품·평수·판매 장수)
  if(cy&&cy.jobs.length&&(cy.open||(d>=cy.fromW&&d<=cy.toW))){
    const lab=r=>r.st==='miss'?'미입력':r.st==='asmiss'?'AS보고 없음':r.st==='future'?'예정':r.asFree?'AS 무상 '+r.asFree:(r.sold||0)+'장';
    const sumLine=cy.open?`<div class="sum"><span>${cy.carry?'이월 '+cy.carry+' · ':''}출고 ${cy.out} · 판매 ${cy.used} → 남아 있어야 할 장수</span><span>${cy.remain}장${cy.miss.length?' <small style="font-weight:600;color:var(--dm-amber)">(미입력 '+cy.miss.length+'건 제외)</small>':''}</span></div>`:`<div class="sum"><span>이미 반납 ${cy.inn}장 기록됨</span><span>${cy.decided?(cy.diff>0?'로스 −'+cy.diff:cy.diff<0?'로스 +'+(-cy.diff):'일치'):'대조 대기'}</span></div>`;
    R.label='현장 '+cy.jobs.length+'곳';
    R.html=`<div class="iog-jobs">${cy.jobs.map(r=>jobRowHTML(rawJob(r),esc(lab(r)),r.st==='miss'||r.st==='asmiss'?'miss':r.asFree?'free':'')).join('')}${sumLine}</div>`;return R;
  }
  if(cy&&cy.open){R.label='연결된 시공 없음';R.html=`<div class="iog-jobs"><div class="sum" style="border-top:0;padding-top:0;margin-top:0"><span>${cy.carry?'이월 '+cy.carry+' + ':''}이번 출고</span><span>${cy.carry+cy.out}장</span></div></div>`;return R}
  // 그 작업일 기록은 없는데 앞 날이 반납 없이 열려 있으면(이월 중) — 남아 있어야 할 장수 안내
  let pv=null;try{if(window.ioCycle&&ioCycle.cycleOn)pv=ioCycle.cycleOn(F.vehicle,d).prev}catch(e){}
  const carryLine=(pv&&pv.open&&pv.remain>0)?`<div class="sum"><span>${esc(fmtMD(pv.D))} 반납 없음 · 이월 → 남아 있어야 할 장수</span><span>${pv.remain}장</span></div>`:'';
  // 순환 없음 → 그 작업일에 이 차량이 돈 현장 (출고 화면과 같은 형식)
  let list=null;try{if(window.ioCycle&&ioCycle.schedJobs)list=ioCycle.schedJobs(F.vehicle,d)}catch(e){list=null}
  if(list){
    if(!list.length)return R;
    const sold=list.reduce((a,j)=>a+soldAll(j),0);
    const lab=j=>{const q=soldAll(j);if(q>0)return q+'장';if(/^AS$/i.test(String(j.time||'')))return 'AS';if(j.date>kstDate(0))return '예정';if(j.reported)return '0장';return String(j.sasu||'').trim()?'미입력':'—'};
    R.label='현장 '+list.length+'곳';
    R.html=`<div class="iog-jobs">${list.map(j=>jobRowHTML(j,esc(lab(j)),lab(j)==='미입력'?'miss':'')).join('')}<div class="sum"><span>판매</span><span>${sold}장</span></div>${carryLine}</div>`;return R;
  }
  if(carryLine){R.label='시공 없음';R.html=`<div class="iog-jobs">${carryLine}</div>`;return R}
  const jb=jobsOf(F.vehicle,addDays(d,-1),d);
  if(!jb.list.length)return R;
  R.label='현장 '+jb.list.length+'곳';
  R.html=`<div class="iog-jobs">${jb.list.map(j=>`<div class="j"><span>${esc(j.addr)}</span><b>${j.q}장</b></div>`).join('')}<div class="sum"><span>판매</span><span>${jb.sold}장</span></div></div>`;return R;
}
function renderForm(){
  if(!F)return;
  const head=$('ioHead');
  if(F.stage==='review'){if(head)head.innerHTML='';$('ioForm').innerHTML=reviewHtml();refreshSteps();return}
  const vs=vehicles();const plates=Object.keys(vs);const emps=employees();
  const E=F.edit;const hasPhoto=!!(P||(E&&E.photoId));
  // 상단 고정 블록(v34): 차량 · 작업일 / 담당 두 명 한 줄 / 갈 현장 — 아래로 수량을 적는 동안에도 계속 보임
  const canDate=!!(E&&admin());
  const FJ=formJobs();
  const dayStrip=F.needDay?`<div class="io-draft io-daypick"><span class="g">오늘 반납을 찍은 뒤 또 출고예요 — 어느 날 것인가요?</span><button type="button" onclick="ioDayPick('${esc(kstDate(0))}')">오늘 ${esc(fmtMD(kstDate(0)))} 것</button><button type="button" onclick="ioDayPick('${esc(nextWorkDay(kstDate(0)))}')">내일 ${esc(fmtMD(nextWorkDay(kstDate(0))))} 것</button></div>`:'';
  const top=`${dayStrip}${E?`<div class="io-draft ed"><span class="g">${esc(String(E.at||'').slice(5,16))}에 적은 ${TYPE[F.type].n} 기록 수정 중${E.editN?' · '+E.editN+'번 고침':''}</span><button type="button" class="ghost" onclick="ioEditNew()">따로 추가</button></div>`:F.draft?`<div class="io-draft"><span class="g">작성하던 ${esc(TYPE[F.draft.type]?TYPE[F.draft.type].n:'')} 기록이 있어요 · ${esc(draftWhen(F.draft))}</span><button type="button" onclick="ioDraftResume()">이어쓰기</button><button type="button" class="ghost" onclick="ioDraftDrop()">새로 시작</button></div>`:''}
  <div class="iog-top1" id="ioSecVeh"><select id="ioVehSel" aria-label="차량" onchange="ioVehPick(this.value)"><option value="">차량 선택${plates.length?'':' · 팀설정 탭에 등록된 차량이 없어요'}</option>${plates.map(p=>`<option value="${esc(p)}"${!F.custom&&F.vehicle===p?' selected':''}>${esc(p)}</option>`).join('')}<option value="__custom"${F.custom?' selected':''}>직접 입력…</option></select>
    <select class="w" id="ioWorker" aria-label="담당" onchange="ioWorker(this.value)"><option value="">담당</option>${emps.map(n=>`<option value="${esc(n)}"${F.worker===n?' selected':''}>${esc(n)}</option>`).join('')}${F.worker&&!emps.includes(F.worker)?`<option value="${esc(F.worker)}" selected>${esc(F.worker)}</option>`:''}</select><select class="w" id="ioCrew2" aria-label="담당 2" onchange="ioCrew2(this.value)"><option value="">—</option>${emps.filter(n=>n!==F.worker).map(n=>`<option value="${esc(n)}"${F.crew2===n?' selected':''}>${esc(n)}</option>`).join('')}${F.crew2&&!emps.includes(F.crew2)?`<option value="${esc(F.crew2)}" selected>${esc(F.crew2)}</option>`:''}</select>
    <span class="d${canDate?' ed':''}" id="ioWhen" ${canDate?'onclick="ioPickDate()"':''}>${esc(fmtD(F.wdate))}${F.wdate===kstDate(0)?' <small>오늘</small>':''}</span>${FJ.label?`<span class="n">${esc(FJ.label)}</span>`:''}${canDate?`<input type="date" id="ioWd" value="${esc(F.wdate)}" style="position:absolute;opacity:0;width:1px;height:1px;pointer-events:none" onchange="ioEditWdate(this.value)">`:''}</div>
  ${F.custom?`<input class="iog-inp" id="ioVehicleIn" placeholder="차량번호" value="${esc(F.vehicle)}" oninput="ioVehicleType(this.value);refreshSteps()" style="margin:0 0 8px">`:''}
  ${FJ.html}`;
  if(head)head.innerHTML=top;
  let h=`<div id="ioItems"></div>
  <button type="button" class="iog-addproduct" onclick="ioAddItem()"${F.items.length>=PRODUCTS.length?' disabled':''}>${gi('plus')} 다른 제품 추가</button>
  <div class="iog-sectionlabel" id="ioSecPhoto"><span>적재 사진</span><span class="iog-st${hasPhoto?' ok':''}">${P?'사진 1장':E&&E.photoId?'기존 사진':'필수'}</span></div>
  <div class="iog-photo${hasPhoto?' has':' empty'}" id="ioPhotoBox">${P?`<img id="ioPrev" alt=""><button type="button" class="re g" onclick="event.stopPropagation();ioPickPhoto('g')">갤러리</button><button type="button" class="re" onclick="event.stopPropagation();ioPickPhoto('c')">다시 촬영</button>`:E&&E.photoId?`<img src="${thumbUrl(E.photoId,800)}" alt="" style="width:100%;height:100%;object-fit:cover;display:block"><button type="button" class="re g" onclick="event.stopPropagation();ioPickPhoto('g')">갤러리</button><button type="button" class="re" onclick="event.stopPropagation();ioPickPhoto('c')">다시 촬영</button>`:`<div class="hd">${gi('camera')}<span><strong>적재 사진 등록</strong><small>박스와 낱장이 함께 보이는 사진 · 촬영 중 화면이 초기화되면 카메라 앱으로 찍고 [갤러리에서 선택]</small></span></div><div class="pk"><button type="button" onclick="ioPickPhoto('c')">${gi('camera')}카메라 촬영</button><button type="button" onclick="ioPickPhoto('g')">🖼 갤러리에서 선택</button></div>`}</div>
  <details class="iog-memonote"${F.note?' open':''}><summary>메모 남기기 <span class="iog-tiny">선택</span></summary><textarea id="ioNote" placeholder="예) 오후 현장용 추가 적재" maxlength="200" oninput="ioNote(this.value)">${esc(F.note)}</textarea></details>
  ${E?`<button type="button" class="iog-button quiet full" style="margin-top:14px" onclick="ioVoidFromForm()">이 기록 취소</button>`:''}`;
  $('ioForm').innerHTML=h;
  renderItems();
  if(P)drawPreview();
  refreshSteps();
}
function rowEq(it,k){ // 줄 합계 '= N장' — 색상을 고르기 전에 박스를 적으면 환산을 못 하므로 '색상?'
  const q=itemQty(it,k);
  if(itemBox(it,k)&&!prod(it.product))return {cls:' w',html:'제품?'};
  return {cls:(q?'':' z')+(q>9999?' l':''),html:'<b>'+q+'</b><small>장</small>'};
}
function ftHint(it){ // 카드 아래 왼쪽 안내 — 박스당 장수
  const p=prod(it.product);
  if(p)return '1박스 = '+p.per+'장 <span>· 10T는 '+p.per10+'장</span>';
  return PART.some(pt=>itemBox(it,pt.k))?'<span class="w">제품을 골라야 박스가 계산돼요</span>':'';
}
function renderItems(){
  const box=$('ioItems');if(!box||!F)return;
  const groups=[];PRODUCTS.forEach(p=>{let g=groups.find(x=>x.g===p.g);if(!g){g={g:p.g,list:[]};groups.push(g)}g.list.push(p)});
  box.innerHTML=F.items.map((it,i)=>{
    const used=k=>F.items.some((o,j)=>j!==i&&o.product===k);
    const opts=groups.map(g=>`<optgroup label="${esc(g.g)}">${g.list.map(p=>`<option value="${esc(p.k)}"${it.product===p.k?' selected':''}${used(p.k)?' disabled':''}>${esc(p.k)}</option>`).join('')}</optgroup>`).join('');
    const inp=(f,max,v,lab)=>`<input class="iog-qtyinput${v?'':' z'}" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="${max}" autocomplete="off" aria-label="${lab}" value="${v}" onfocus="ioFocus(this)" onblur="ioBlur(this)" oninput="ioNum(${i},'${f}',this)">`;
    const rows=PART.map(pt=>{const e=rowEq(it,pt.k);
      return `<span class="iog-partname${pt.k==='t'?' t':''}">${pt.n}</span>${inp(pt.k+'B',3,itemBox(it,pt.k),'제품 '+(i+1)+' '+pt.n+' 박스')}${inp(pt.k,4,itemEa(it,pt.k),'제품 '+(i+1)+' '+pt.n+' 낱장')}<span class="eq${e.cls}" id="ior_${i}_${pt.k}">${e.html}</span>`}).join('');
    const t10=itemQty(it,'t');
    return `<div class="iog-item" id="ioPc_${i}"><div class="iog-itemhead"><span class="iog-no">${i+1}</span><select class="iog-productselect${it.product?'':' none'}" aria-label="제품 ${i+1} 선택" onchange="ioProduct(${i},this.value)"><option value="">제품 선택</option>${opts}</select>${F.items.length>1?`<button type="button" class="iog-x" onclick="ioDelItem(${i})" aria-label="제품 ${i+1} 빼기">${gi('x')}</button>`:''}</div>
      <div class="iog-packhint" id="iof_${i}">${ftHint(it)}</div>
      <div class="iog-qtygrid"><span></span><span class="iog-qtyhead">박스</span><span class="iog-qtyhead">낱장</span><span class="iog-qtyhead" style="text-align:right">합계</span>${rows}</div>
      <div class="iog-itemfoot">제품 합계 <strong id="iot_${i}">${itemTotal(it)+t10}</strong>장</div></div>`;
  }).join('');
}
function updateItemTotals(i){ // 입력 중엔 다시 그리지 않고 숫자만 갱신 (포커스 유지)
  const it=F.items[i];if(!it)return;
  PART.forEach(pt=>{const el=$('ior_'+i+'_'+pt.k);if(el){const e=rowEq(it,pt.k);el.className='eq'+e.cls;el.innerHTML=e.html}});
  const t=$('iot_'+i);if(t)t.textContent=itemTotal(it)+itemQty(it,'t'); // 2026-10-06d: 10T도 제품 합계에 포함해서 한 숫자로 (계산은 원래부터 포함)
  const f=$('iof_'+i);if(f)f.innerHTML=ftHint(it);
  refreshSteps();
}
function ioNum(i,k,el){const it=F.items[i];if(!it)return;const clean=el.value.replace(/[^0-9]/g,'');if(el.value!==clean)el.value=clean;const v=num(el.value);it[k]=v;updateItemTotals(i);el.classList.toggle('z',!v);draftSave()} // k = 'c'(낱장) | 'cB'(박스) …

function ioFocus(el){if(el.value==='0'){el.value='';el.classList.add('z')}try{el.select()}catch(e){}}
function ioBlur(el){if(el.value==='')el.value='0';el.classList.toggle('z',!num(el.value))}
function ioProduct(i,k){F.items[i].product=prod(k)?k:'';renderItems();refreshSteps();draftSave()}
function ioAddItem(){if(F.items.length>=PRODUCTS.length)return;F.items.push(newItem());renderForm();const el=$('ioPc_'+(F.items.length-1));if(el)el.scrollIntoView({behavior:'smooth',block:'start'});draftSave()}
function ioDelItem(i){if(F.items.length<=1)return;const it=F.items[i];if((it.product||itemAny(it))&&!confirm('제품 '+(i+1)+'을 뺄까요?'))return;F.items.splice(i,1);renderItems();refreshSteps();draftSave()}
function ioNote(v){F.note=v.slice(0,200);draftSave()}
// v13: '지난 날짜 것을 지금 기록(지연 입력)' 링크를 화면에서 뺌 — 아래 3개는 호출하는 곳이 없음(되살릴 때를 위해 남겨 둠)
function ioWdate(d){if(!F||!F.wopts.some(o=>o[0]===d))return;F.dateEdit=false;F.wpick=true;F.wdate=d;applyCrew();renderForm();draftSave()}
function ioDateToggle(){F.dateEdit=true;if(F.wdate>=kstDate(0))F.wdate=prevWorkDay(kstDate(0));renderForm();draftSave()}
function ioDateChange(v){if(/^\d{4}-\d{2}-\d{2}$/.test(v))F.wdate=v;renderForm();draftSave()}
function ioVehicle(p){
  F.custom=false;F.vehicle=p;
  if(!F.wpick)F.wdate=wdDefault(F.type,p); // 차량이 바뀌면 추측도 다시(직접 고른 뒤엔 그대로)
  F.crewTouched=false;applyCrew();
  renderForm();drawPreview();draftSave();
}
function ioVehicleCustom(){F.custom=true;F.vehicle='';renderForm();const el=$('ioVehicleIn');if(el)el.focus()}
function ioVehicleType(v){F.vehicle=v.trim().slice(0,20);drawPreview();draftSave()}
function ioWorker(v){F.worker=v;F.crewTouched=true;if(v&&!F.crew2)F.crew2=partnerOf(v);if(F.crew2===v)F.crew2='';renderForm();drawPreview();draftSave()}
function ioCrew2(v){F.crew2=v===F.worker?'':v;F.crewTouched=true;drawPreview();draftSave()} // v27 담당 2번째

/* ---------- 사진 ---------- */
function ioPickPhoto(m){if(busy)return;const f=$(m==='g'?'ioFileG':'ioFile');if(!f)return;f.value='';f.click()} // m: 'c' 카메라 직행 / 'g' 갤러리(사진 보관함)
function ioPhotoChange(inp){
  const file=inp.files&&inp.files[0];if(!file)return;
  const box=$('ioPhotoBox');if(box)box.insertAdjacentHTML('beforeend','<div class="busy" id="ioPhotoBusy">사진 준비 중…</div>');
  const url=URL.createObjectURL(file);const img=new Image();
  img.onload=()=>{
    P={img,at:new Date(),taken:file.lastModified||Date.now(),name:file.name||''};
    URL.revokeObjectURL(url);
    if(F&&F.step==='photo')F.step=F.vehicle?'item':'veh'; // 사진 찍으면 제품으로 (차량이 아직이면 차량으로)
    renderForm();
    draftWrite();photoDraftSave();
    const gap=Math.round((P.at.getTime()-P.taken)/60000);
    if(gap>=LATE_MIN)ioToast(gap+'분 전에 찍은 사진이에요 · 기록에 표시돼요');
  };
  img.onerror=()=>{URL.revokeObjectURL(url);const b=$('ioPhotoBusy');if(b)b.remove();ioToast('사진을 읽지 못했어요. 다시 촬영해주세요',true)};
  img.src=url;
}
function stampLines(){
  const k=kst(P.at);
  const l1=kstDate(0,P.at)+' ('+DOWK[k.getDay()]+') '+pad(k.getHours())+':'+pad(k.getMinutes())+':'+pad(k.getSeconds());
  const l2=[RN,F.vehicle||'차량 미선택',[F.worker,F.crew2].filter(Boolean).join('/'),TYPE[F.type].n+' ('+TYPE[F.type].sub.replace(/ /g,'')+')',F.wdate&&F.wdate!==kstDate(0,P.at)?'작업일 '+fmtMD(F.wdate):''].filter(Boolean).join('  ·  ');
  return [l1,l2];
}
function baseDataURL(){ // 임시 저장용 — 스탬프 없이 1280px로만 줄인 원본
  const img=P.img;const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
  const sc=Math.min(1,MAX_PX/Math.max(iw,ih));const w=Math.max(1,Math.round(iw*sc)),h=Math.max(1,Math.round(ih*sc));
  const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);
  return c.toDataURL('image/jpeg',JPG_Q);
}
function stampCanvas(maxPx){
  const img=P.img;const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
  const sc=Math.min(1,maxPx/Math.max(iw,ih));const w=Math.max(1,Math.round(iw*sc)),h=Math.max(1,Math.round(ih*sc));
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
  x.drawImage(img,0,0,w,h);
  const [l1,l2]=stampLines();
  const fs=Math.max(16,Math.round(Math.min(w,h)*0.05));const fs2=Math.round(fs*0.66);const pd=Math.round(fs*0.55);
  const band=Math.round(fs+fs2+pd*2.4);
  x.fillStyle='rgba(0,0,0,.66)';x.fillRect(0,h-band,w,band);
  x.fillStyle='#FF453A';x.fillRect(0,h-band,Math.round(fs*0.35),band);
  x.textBaseline='alphabetic';x.fillStyle='#fff';
  x.font='800 '+fs+'px "Noto Sans KR","Apple SD Gothic Neo",sans-serif';x.fillText(l1,pd+Math.round(fs*0.35),h-band+pd+fs*0.92);
  x.font='600 '+fs2+'px "Noto Sans KR","Apple SD Gothic Neo",sans-serif';x.fillStyle='rgba(255,255,255,.9)';x.fillText(l2,pd+Math.round(fs*0.35),h-pd*0.9);
  x.font='700 '+fs2+'px "Noto Sans KR","Apple SD Gothic Neo",sans-serif';x.fillStyle='rgba(255,255,255,.75)';x.textAlign='right';x.fillText('돌봄매트 입출고',w-pd,h-band+pd+fs*0.92);x.textAlign='left';
  return c;
}
let _pv=null;
function drawPreview(){
  if(!P||!$('ioPrev'))return;
  clearTimeout(_pv);_pv=setTimeout(()=>{try{const c=stampCanvas(900);const el=$('ioPrev');if(el)el.src=c.toDataURL('image/jpeg',0.8)}catch(e){console.warn('[io] preview',e)}const b=$('ioPhotoBusy');if(b)b.remove()},30);
}

/* ---------- 제출 ---------- */
function flatItem(it){ // 시트 형식(박스+낱장+장수)은 그대로 — v13: 박스·낱장은 직원이 입력한 그대로, Qty는 환산 장수(박스×박스당 장수+낱장)
  const p=prod(it.product);const per=p?p.per:0,per10=p?p.per10:0;const o={product:it.product};
  PART.forEach(pt=>{o[pt.k+'Box']=itemBox(it,pt.k);o[pt.k+'Ea']=itemEa(it,pt.k);o[pt.k+'Qty']=itemQty(it,pt.k)});
  o.per=per;o.per10=per10;o.total=itemTotal(it);return o;
}
async function ioSubmit(){
  if(!F||busy)return;
  const goStep=(sec,msg)=>{F.stage='edit';renderForm();ioToast(msg,true);const el=$(sec);if(el)try{el.scrollIntoView({block:'center'})}catch(e){}};
  if(!F.vehicle){goStep('ioSecVeh','차량을 선택해주세요');return}
  const items=[];
  for(let i=0;i<F.items.length;i++){const it=F.items[i];const any=itemAny(it);
    if(!it.product&&!any)continue;
    if(!it.product){goStep('ioPc_'+i,'제품 '+(i+1)+'을 골라주세요');return}
    if(!any){goStep('ioPc_'+i,'제품 '+(i+1)+'의 수량이 비어 있어요');return}
    items.push(flatItem(it))}
  if(!items.length){goStep('ioItems','제품과 장수를 입력해주세요');return}
  if(F.edit){await ioSubmitEdit(items);return}
  if(!P){goStep('ioSecPhoto','사진을 촬영해주세요');return}
  busy=true;$('ioSubmitBtn').disabled=true;$('ioSubmitBtn').innerHTML='저장 중…';
  try{
    const now=new Date();const ts=now.getTime();
    const id='io_'+ts+'_'+Math.random().toString(36).slice(2,7);
    const photoGap=Math.max(0,Math.round((P.at.getTime()-P.taken)/60000));
    const late=F.type==='in'?F.wdate<prevWorkDay(kstDate(0)):F.wdate<kstDate(0); // 지연 입력 = 작업일이 이미 지난 기록 (미리 싣는 건 지연 아님)
    const crew=[F.worker,F.crew2].filter(Boolean); // v27 출고 시점 담당 2명 스냅샷 (순환 개인 적용 기준)
    const rec={id,region:RN,rk:RK,type:F.type,date:F.date,wdate:F.wdate,at:kstDT(now),ts,vehicle:F.vehicle,worker:F.worker||'',crew,items,note:F.note||'',late,photoAt:kstDT(P.at),photoGap,dev:devId(),ver:IO_VER,status:'pending'};
    const photo=stampCanvas(MAX_PX).toDataURL('image/jpeg',JPG_Q);
    const photoName=F.date+'_'+hm(rec.at).replace(':','')+'_'+RN+'_'+String(F.vehicle).replace(/[\\/:*?"<>|\s]/g,'')+'_'+TYPE[F.type].n+'_'+id+'.jpg';
    const payload={action:'ioLog',id,region:RN,type:F.type,date:F.date,wdate:F.wdate,at:rec.at,vehicle:F.vehicle,worker:rec.worker,crew,items,note:rec.note,late:rec.late,photoAt:rec.photoAt,photoGap,dev:rec.dev,photo,photoName};
    if(!obAdd({kind:'log',id,rec,payload,tries:0,ts})){busy=false;renderForm();return}
    try{db.ref(NODE+'/'+id).set(rec)}catch(e){console.warn('[io] fb set',e)}
    localStorage.setItem('io_last_vehicle',F.vehicle);
    clearTimeout(_dsT);draftClear(F.type); // 제출된 건 임시저장 삭제 — 다음에 열면 빈 폼
    DONE={type:rec.type,vehicle:rec.vehicle,wdate:rec.wdate,total:items.reduce((a,it)=>a+num(it.total)+num(it.tQty),0)};
    busy=false;F=null;P=null;$('ioFile').value='';{const g=$('ioFileG');if(g)g.value=''}
    $('ioFoot').style.display='none';const hd=$('ioHead');if(hd)hd.innerHTML='';$('ioForm').innerHTML=successHtml();try{$('ioOv').scrollTop=0}catch(e){} // v15: 닫지 않고 완료 화면 — 그날 기록 화면(단톡방 공유용)은 버튼으로
    ioToast('✅ '+TYPE[rec.type].n+' 기록 저장 · 사진 전송 중');
    renderList();ioFlush(false);
    try{if(window.ioAdmin&&window.ioAdmin.goto)window.ioAdmin.goto(rec.wdate||kstDate(0))}catch(e){} // v32: 카드가 달력 날짜 기준이라 기록이 들어간 작업일 카드로 (내일 것 출고 → 내일 카드)
  }catch(e){console.warn('[io] submit',e);busy=false;renderForm();ioToast('저장 실패: '+(e.message||e),true)}
}
async function ioSubmitEdit(items){ // v32: 기존 기록 고치기 — Firebase 기록을 바로 고치고(카드·로스 즉시 반영), 시트엔 ioEdit으로 전송(IoLog.gs가 지원할 때만, 아니면 전송 대기)
  const E=F.edit;const r=recById(E.id);
  if(!r){ioToast('기록을 찾지 못했어요',true);return}
  if(!canFix(r)){ioToast('작업일 다음 날까지만 본인이 고칠 수 있어요. 그 뒤엔 당번 모드에서',true);return}
  if(!P&&!E.photoId){F.stage='edit';renderForm();ioToast('사진을 촬영해주세요',true);return}
  busy=true;$('ioSubmitBtn').disabled=true;$('ioSubmitBtn').innerHTML='저장 중…';
  try{
    const now=new Date();const crew=[F.worker,F.crew2].filter(Boolean);const by=admin()?'당번':'본인';
    const wd=F.wdate||r.wdate||r.date;
    const chg={items,worker:F.worker||'',crew,note:F.note||'',zero:null,editN:num(r.editN)+1,editAt:kstDT(now),editBy:by,wdate:wd,late:r.type==='in'?wd<prevWorkDay(kstDate(0)):wd<kstDate(0),
      hist:(Array.isArray(r.hist)?r.hist:[]).concat([{at:r.editAt||r.at||'',by:r.editBy||'',items:r.items||[],worker:r.worker||'',crew:r.crew||[],note:r.note||'',zero:!!r.zero}]).slice(-5)};
    let photo='',photoName='';
    if(P){photo=stampCanvas(MAX_PX).toDataURL('image/jpeg',JPG_Q);photoName=F.date+'_'+hm(kstDT(now)).replace(':','')+'_'+RN+'_'+String(F.vehicle).replace(/[\\/:*?"<>|\s]/g,'')+'_'+TYPE[F.type].n+'_'+r.id+'_수정.jpg';chg.photoAt=kstDT(P.at);chg.photoGap=Math.max(0,Math.round((P.at.getTime()-P.taken)/60000))}
    const ob=obGet();const pend=ob.find(e=>e.kind==='log'&&e.rec&&e.rec.id===r.id);
    if(pend){ // 아직 시트로 안 간 기록: 대기함 안의 기록 자체를 고침 (시트엔 고친 내용이 처음부터 감)
      Object.assign(pend.rec,chg);delete pend.rec.hist;pend.rec.editN=0;Object.assign(pend.payload,{items,worker:chg.worker,crew,note:chg.note,wdate:wd,late:chg.late});
      if(photo){pend.payload.photo=photo;pend.payload.photoName=photoName;pend.payload.photoAt=chg.photoAt;pend.payload.photoGap=chg.photoGap}
      obSet(ob);try{db.ref(NODE+'/'+r.id).set(pend.rec)}catch(e){}
    }else{
      try{await db.ref(NODE+'/'+r.id).update(chg)}catch(e){console.warn('[io] fb edit',e)}
      const payload={action:'ioEdit',id:r.id,region:RN,type:r.type,date:r.date,wdate:wd,at:r.at,vehicle:F.vehicle,worker:chg.worker,crew,items,note:chg.note,late:chg.late,editAt:chg.editAt,editBy:by,editN:chg.editN,photo,photoName,photoAt:chg.photoAt||'',photoGap:chg.photoGap||0,photoId:r.photoId||''}; // photoId: 시트에 원본 행이 없을 때 사진 링크 복원용
      if(!obAdd({kind:'edit',id:'edit_'+r.id+'_'+now.getTime(),rid:r.id,rk:RK,payload,tries:0,ts:now.getTime()})){busy=false;renderForm();return}
    }
    DONE={type:r.type,vehicle:F.vehicle,wdate:wd,total:items.reduce((a,it)=>a+num(it.total)+num(it.tQty),0),edit:true};
    busy=false;F=null;P=null;$('ioFile').value='';{const g=$('ioFileG');if(g)g.value=''}
    $('ioFoot').style.display='none';{const hd=$('ioHead');if(hd)hd.innerHTML=''}$('ioForm').innerHTML=successHtml();try{$('ioOv').scrollTop=0}catch(e){}
    ioToast('✅ '+TYPE[DONE.type].n+' 기록 수정');
    renderList();ioFlush(false);
    try{if(window.ioAdmin&&window.ioAdmin.goto)window.ioAdmin.goto(DONE.wdate)}catch(e){}
  }catch(e){console.warn('[io] edit',e);busy=false;renderForm();ioToast('저장 실패: '+(e.message||e),true)}
}
function ioZeroReturn(plate,wdateIn){ // v27: 다 써서 남은 게 없을 때 '반납 0장'으로 순환을 닫는 입고 기록 (사진·제품 없음, 시트엔 메모만 남음)
  const p=String(plate||'').trim();if(!p){ioToast('차량이 없어요',true);return}
  const now=new Date();const ts=now.getTime();const id='io_'+ts+'_'+Math.random().toString(36).slice(2,7);
  const wdate=/^\d{4}-\d{2}-\d{2}$/.test(String(wdateIn||''))?String(wdateIn):wdDefault('in',p);
  const crew=defaultCrew(p,wdate);const worker=crew[0]||'';
  const rec={id,region:RN,rk:RK,type:'in',date:kstDate(0),wdate,at:kstDT(now),ts,vehicle:p,worker,crew,items:[],note:'반납 0장',late:false,zero:true,photoAt:'',photoGap:0,dev:devId(),ver:IO_VER,status:'pending'};
  const payload={action:'ioLog',id,region:RN,type:'in',date:rec.date,wdate,at:rec.at,vehicle:p,worker,crew,items:[{product:'',total:0}],note:rec.note,late:false,zero:true,photoAt:'',photoGap:0,dev:rec.dev,photo:'',photoName:''};
  if(!obAdd({kind:'log',id,rec,payload,tries:0,ts}))return;
  try{db.ref(NODE+'/'+id).set(rec)}catch(e){console.warn('[io] fb set',e)}
  try{localStorage.setItem('io_last_vehicle',p)}catch(e){}
  ioToast('✅ '+p+' 반납 0장으로 닫았어요');renderList();ioFlush(false);
}
function ioVoid(id){
  const r=LOGS[id]||(obGet().find(e=>e.rec&&e.rec.id===id)||{}).rec;if(!r)return;
  if(!canVoid(r)){ioToast('본인 기록은 '+OWN_MIN+'분 안에만, 그 뒤엔 당번 모드에서 취소할 수 있어요',true);return}
  const reason=prompt('취소 사유를 적어주세요 (예: 수량 잘못 입력 → 다시 기록)');if(reason===null)return;
  const upd={status:'void',voidReason:(reason||'').trim().slice(0,100),voidAt:kstDT(new Date()),voidBy:admin()?'당번':'본인'};
  // 아직 전송 대기 중이면 서버로 안 보내고 그냥 삭제
  const ob=obGet();const idx=ob.findIndex(e=>e.kind==='log'&&e.rec&&e.rec.id===id);
  if(idx>=0){ob.splice(idx,1);obSet(ob);try{db.ref(NODE+'/'+id).remove()}catch(e){}ioToast('기록을 지웠어요');renderList();return}
  try{db.ref(NODE+'/'+id).update(upd)}catch(e){}
  obAdd({kind:'void',id:'void_'+id,payload:{action:'ioVoid',id,reason:upd.voidReason,by:upd.voidBy},tries:0,ts:Date.now()});
  ioToast('취소 처리했어요');renderList();ioFlush(false);
}

/* ---------- 전송 대기함(outbox) ---------- */
function obGet(){try{const a=JSON.parse(localStorage.getItem(IO_BETA?'io_outbox_beta':'io_outbox')||'[]');return Array.isArray(a)?a:[]}catch(e){return []}}
function obSet(a){try{localStorage.setItem(IO_BETA?'io_outbox_beta':'io_outbox',JSON.stringify(a));return true}catch(e){return false}}
function obAdd(e){const a=obGet();a.push(e);if(obSet(a))return true;ioToast('폰 저장 공간이 부족해요. 대기 중인 기록을 먼저 전송해주세요',true);return false}
function obRemove(id){const a=obGet().filter(e=>e.id!==id);obSet(a)}
async function ping(){
  if(IO_BETA)return true; // 베타: 서버 안 씀
  if(Date.now()-pingOk<12*3600e3)return true;
  const u=apiUrl();if(!u)return false;
  try{const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),20000);
    const r=await fetch(u+'?type=ioPing&_='+Date.now(),{signal:ctl.signal});clearTimeout(t);const txt=await r.text();
    if(/"io"\s*:\s*true/.test(txt)){pingOk=Date.now();localStorage.setItem('io_ping_ok',String(pingOk));
      const edit=/"ioEdit"\s*:\s*true/.test(txt);localStorage.setItem('io_caps',JSON.stringify({edit,at:pingOk}));return true} // v32: 서버가 기록 수정(ioEdit)을 받는지
  }catch(e){}
  return false;
}
function caps(){try{return JSON.parse(localStorage.getItem('io_caps')||'{}')||{}}catch(e){return {}}}
async function post(payload){
  if(IO_BETA){await new Promise(r=>setTimeout(r,300));return {ok:true,beta:true}} // 베타: 시트·드라이브에 안 보냄
  const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),90000);
  try{const r=await fetch(apiUrl(),{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(payload),signal:ctl.signal});const txt=await r.text();
    try{return JSON.parse(txt)}catch(e){return {ok:false,error:'응답 형식 오류',_txt:txt.slice(0,120)}}}
  finally{clearTimeout(t)}
}
async function ioFlush(manual){
  if(flushing)return;const ob=obGet();if(!ob.length){lastErr='';renderList();return}
  if(!navigator.onLine){lastErr='오프라인';if(manual)ioToast('인터넷 연결 후 다시 시도해주세요',true);renderList();return}
  flushing=true;renderList();
  try{
    if(ob.some(e=>e.kind==='edit')&&!caps().edit&&(manual||Date.now()-(caps().at||0)>600e3))pingOk=0; // 수정 전송이 밀려 있으면 10분마다(수동이면 바로) 서버 지원 여부 다시 확인
    if(!(await ping())){lastErr='서버 준비 중(Apps Script 배포 확인)';if(manual)ioToast(lastErr,true);return}
    lastErr='';let sent=0;
    for(const e of obGet()){
      if(e.kind==='edit'&&!caps().edit){const a=obGet();const x=a.find(y=>y.id===e.id);if(x){x.err='시트 반영 대기 (IoLog.gs 업데이트 필요)';obSet(a)}continue} // 서버가 아직 ioEdit을 모르면 보내지 않고 둠 (중복 행 방지)
      let res;try{res=await post(e.payload)}catch(err){lastErr='네트워크 오류';break}
      if(res&&res.ok){sent++;
        const node=(IO_BETA?'io_logs_beta/':'io_logs/')+((e.rec&&e.rec.rk)||e.rk||RK); // 기록을 찍은 지역 노드로 (대기함은 부산·경기 페이지가 공유하므로 현재 페이지 RK를 쓰면 다른 지역에 저장됨 — 2026-10-21 민우 820라1210 건)
        if(e.kind==='log'){const rec={...e.rec,status:'ok',photoId:res.photoId||'',photoUrl:res.photoId?viewUrl(res.photoId):'',sheetAt:kstDT(new Date())};
          try{await db.ref(node+'/'+rec.id).set(rec)}catch(err){console.warn('[io] fb',err)}}
        else if(e.kind==='edit'&&e.rid){const upd={sheetEditAt:kstDT(new Date())};if(res.photoId){upd.photoId=res.photoId;upd.photoUrl=viewUrl(res.photoId)}
          try{await db.ref(node+'/'+e.rid).update(upd)}catch(err){console.warn('[io] fb',err)}}
        obRemove(e.id);renderList();
      }else{
        const a=obGet();const x=a.find(y=>y.id===e.id);if(x){x.tries=(x.tries||0)+1;x.err=res&&res.error||'';obSet(a)}
        lastErr='전송 실패: '+(res&&res.error||'알 수 없음');console.warn('[io] fail',res);
        if(res&&res._txt)console.warn('[io] 응답:',res._txt);
      }
    }
    const left=obGet();const heldN=caps().edit?0:left.filter(e=>e.kind==='edit').length;
    if(!left.length){ioToast('📤 전송 완료')}
    else if(manual&&!lastErr){ // v35: 수동으로 눌렀는데 남는 게 있으면 왜 남는지 알려줌 (전엔 아무 반응 없었음)
      if(heldN&&heldN===left.length)ioToast((sent?'전송 '+sent+'건 완료 · ':'')+'수정 '+heldN+'건은 시트 쪽(IoLog.gs) 업데이트 뒤 자동으로 보내져요');
      else ioToast(sent?'전송 '+sent+'건 완료 · '+left.length+'건 남음':'아직 보낼 수 없어요 · '+left.length+'건 대기');
    }
  }finally{flushing=false;renderList()}
}

/* ---------- 📊 입출고 취합 (관리자용) — ioadmin.js를 누를 때만 불러옴 ---------- */
let _admLoading=false;
function ioAdminOpen(){ioShow()} // v16: 취합이 입출고 탭 한 화면으로 합쳐짐 — 예전 호출은 탭을 여는 것으로
// 취합 화면에서 부산↔경기 토글을 누르면 그 지역 스케줄러로 넘어오면서 주소 끝에 #ioadmin=날짜 가 붙음 → 같은 날짜의 취합 화면을 바로 다시 엶(당번 모드일 때만)
function adminAutoOpen(){
  const m=/^#ioadmin(?:=(\d{4}-\d{2}-\d{2}))?$/.exec(location.hash||'');if(!m)return;
  try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
  if(!admin())return;
  window.__ioAdminDate=m[1]||'';
  ioShow();
}
// ioadmin.js가 같은 제품 정의·박스 환산 기준·날짜 헬퍼를 그대로 쓰도록 내보냄 (값을 따로 복사해 두지 않기 위해)
window.__io={ver:IO_VER,beta:IO_BETA,RK,RN,PRODUCTS,PART,TYPE,LATE_MIN,vehicles,employees,admin,board:loadBoard,jobsOf,jobs,assignOf,crewOf,vehicleOf,records:allRecords,prodKeyOfCode,jobParts,soldAll,lossEx:LOSS_EX,partnerOf,view:ioView,toast:ioToast,canVoid,reasonOf,outbox:outboxInfo,myPlate,
  util:{esc,num,kstDate,kstDT,addDays,fmtD,fmtMD,hm,dowOf,normPlate,thumbUrl,viewUrl}};

/* ---------- 시작 ---------- */
function init(){
  ensureShell();
  draftPurge(); // 날짜 지난 임시저장 폐기
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&F&&!busy){clearTimeout(_dsT);draftWrite();photoDraftSave()}});
  window.addEventListener('pagehide',()=>{if(F&&!busy){clearTimeout(_dsT);draftWrite()}});
  try{db.ref(NODE).orderByChild('date').startAt(kstDate(-DAYS)).limitToLast(2000).on('value',snap=>{const o={};snap.forEach(ch=>{o[ch.key]=ch.val()});LOGS=o;renderList()})}
  catch(e){console.warn('[io] fb listen',e);renderList()}
  try{db.ref((IO_BETA?'io_recon_beta/':'io_recon/')+RK).orderByKey().startAt(kstDate(-DAYS)).on('value',snap=>{RECON=snap.val()||{};renderList();if(SH.open)renderShare()})}catch(e){console.warn('[io] recon listen',e)}
  window.addEventListener('online',()=>ioFlush(false));
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&obGet().length)ioFlush(false)});
  setInterval(()=>{if(obGet().length&&!flushing)ioFlush(false)},90000);
  if(obGet().length)setTimeout(()=>ioFlush(false),1500);
  setTimeout(adminAutoOpen,0);
}
Object.assign(window,{ioZeroReturn,ioEditNew,ioDayPick,ioVoidFromForm,ioEditWdate,ioPickDate,ioCrew2,ioBoardRetry,ioNext,ioEdit,ioVehPick,ioWdate,ioDoneShare,ioDoneAdmin,refreshSteps,ioAdminOpen,ioShare,ioShareMine,ioShareClose,ioShareCopy,ioShow,ioHelp,ioHelpClose,ioOpen,ioClose,ioType,ioStep,ioDraftResume,ioDraftDrop,ioPickPhoto,ioPhotoChange,ioDateToggle,ioDateChange,ioWdate,ioVehicle,ioVehicleCustom,ioVehicleType,ioWorker,ioProduct,ioNum,ioFocus,ioBlur,ioAddItem,ioDelItem,ioNote,ioSubmit,ioVoid,ioFlush,ioView,ioViewLocal,ioViewClose,ioLedgerToggle,ioLedgerReload,ioListMore,ioDayToggle,ioVoidToggle,ioReasonOpen,ioReasonPick,ioReasonNote,ioReasonClose,ioReasonSave,ioReasonDelete});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
