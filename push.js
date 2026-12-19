// 돌봄매트 스케줄러 — 새 예약 푸시 알림 (부산·경기 공용) · 2026-12-19
// 역할: 이 폰을 지역(부산/경기) 알림 대상으로 등록 → 예약관리에서 임박한 시공·AS·실측이 접수·변경·취소되면
//       Apps Script(Push.gs)가 FCM으로 발송. 알림을 그리고 눌렀을 때 여는 일은 sw.js, 며칠 이내를 알릴지는 Push.gs의 PUSH_DAYS.
// 저장: Firebase push_tokens/{bs|gg}/{기기ID} = {t:토큰, at:시각, ua, v}  (고객 정보 없음)
// 코드를 고치면 scheduler.html · scheduler-gg.html 의 push.js?v= 값도 같이 올릴 것.
(function(){
'use strict';
var PUSH_VER='2026.12.19a';

// ── 설정 (둘 다 공개돼도 되는 값) ──
// Firebase 콘솔 > 프로젝트 설정 > 일반 > 내 앱(웹) > firebaseConfig
var CFG={apiKey:'AIzaSyA_IxxyRjr3ZJDT-OBtUsfKKWCJaTviRgk',projectId:'dolbom-schedule',messagingSenderId:'920359575856',appId:'1:920359575856:web:aaf21530a24a554696a8f5'};
// Firebase 콘솔 > 프로젝트 설정 > 클라우드 메시징 > 웹 푸시 인증서 > 키 쌍
var VAPID='BDzww2EqWH09FHOnPXPBmforBQzeDERNHWbFXyDlI6K_tRw0s67maXvrvvlqY9WaEL02SlNwjxQgxREmloNz79I';

var REG=/scheduler-gg/.test(location.pathname)?'gg':'bs';
var REG_NAME=REG==='gg'?'경기':'부산';
var LS_ON='push_on_'+REG,LS_TOK='push_tok_'+REG,LS_AT='push_at_'+REG,LS_BAR='push_bar_x_'+REG;

function lsGet(k){try{return localStorage.getItem(k)||''}catch(e){return ''}}
function lsSet(k,v){try{if(v)localStorage.setItem(k,v);else localStorage.removeItem(k)}catch(e){}}
function configured(){return !!(CFG.apiKey&&CFG.appId&&CFG.messagingSenderId&&VAPID)}
function canPush(){return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window}
function isIOS(){return /iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
function isStandalone(){try{return window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch(e){return false}}
function isOn(){return lsGet(LS_ON)==='1'&&canPush()&&Notification.permission==='granted'}
function dev(){
var d=lsGet('push_dev');
if(!d){d='d'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);lsSet('push_dev',d)}
return d}
function shortUA(){
var u=navigator.userAgent;
var os=isIOS()?'iOS':/Android/.test(u)?'Android':/Mac/.test(u)?'Mac':/Windows/.test(u)?'Windows':'기타';
return os+(isStandalone()?' 앱':' 브라우저')}
function tokRef(){return firebase.database().ref('push_tokens/'+REG+'/'+dev())}

// ── FCM 토큰 ──
var _sdk=null;
function loadSdk(){
if(firebase.messaging)return Promise.resolve();
if(_sdk)return _sdk;
_sdk=new Promise(function(res,rej){
var s=document.createElement('script');
s.src='https://www.gstatic.com/firebasejs/'+(firebase.SDK_VERSION||'9.23.0')+'/firebase-messaging-compat.js';
s.onload=function(){res()};s.onerror=function(){_sdk=null;rej(new Error('sdk'))};
document.head.appendChild(s)});
return _sdk}
function pushApp(){
try{return firebase.app('push')}catch(e){}
return firebase.initializeApp(CFG,'push')} // 기존 스케줄러 Firebase 연결(기본 앱)은 건드리지 않음
function fetchToken(){
return loadSdk().then(function(){return navigator.serviceWorker.register('./sw.js')})
.then(function(){return navigator.serviceWorker.ready})
.then(function(reg){return firebase.messaging(pushApp()).getToken({vapidKey:VAPID,serviceWorkerRegistration:reg})})
.then(function(t){if(!t)throw new Error('token');return t})}
function saveToken(tok,force){
var stale=Date.now()-(parseInt(lsGet(LS_AT))||0)>24*3600*1000;
if(!force&&!stale&&lsGet(LS_TOK)===tok)return Promise.resolve();
return tokRef().set({t:tok,at:Date.now(),ua:shortUA(),v:PUSH_VER}).then(function(){lsSet(LS_TOK,tok);lsSet(LS_AT,String(Date.now()))})}
function askPerm(){
return new Promise(function(res){
try{var p=Notification.requestPermission(function(r){res(r)});if(p&&p.then)p.then(res,function(){res(Notification.permission)})}
catch(e){res(Notification.permission)}})}

function enable(){
if(!canPush())return Promise.reject(new Error('unsupported'));
// 권한 요청은 누른 직후 바로 해야 아이폰에서 창이 뜸 (앞에 다른 대기를 두지 말 것)
var p=Notification.permission==='default'?askPerm():Promise.resolve(Notification.permission);
return p.then(function(perm){
if(perm!=='granted')throw new Error('denied');
return fetchToken()})
.then(function(tok){return saveToken(tok,true)})
.then(function(){lsSet(LS_ON,'1');paint();sendTest()})}
function disable(){
lsSet(LS_ON,'');lsSet(LS_TOK,'');lsSet(LS_AT,'');paint();
return tokRef().remove().catch(function(){})}
// 서버가 이 기기에만 확인 알림을 보냄 (켠 직후 자동 1회 + 시트의 [테스트 알림])
function sendTest(){
if(typeof SHEET_REPORT_URL==='undefined')return Promise.resolve('');
return fetch(SHEET_REPORT_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({action:'pushTest',reg:REG,dev:dev()})})
.then(function(r){return r.json()}).then(function(j){return (j&&j.result)||''}).catch(function(){return 'net'})}
function errText(e){
var m=String((e&&e.message)||e||'');
if(m==='denied')return '알림이 차단돼 있어요 · 폰 설정에서 이 앱의 알림을 허용해 주세요';
if(m==='unsupported')return unsupportedText();
if(/PERMISSION_DENIED|permission_denied/i.test(m))return '저장 실패 · Firebase 규칙에 push_tokens 쓰기 허용이 필요해요';
return '켜지 못했어요 · 잠시 후 다시 눌러 주세요 ('+m.slice(0,60)+')'}
function unsupportedText(){
return isIOS()&&!isStandalone()?'홈 화면에 추가한 앱에서 켤 수 있어요':'이 브라우저는 알림을 지원하지 않아요'}

// ── 화면: 헤더 종 버튼 + 처음 한 번 뜨는 띠 + 설정 시트 ──
var bell=null,bar=null,sheet=null;
function paint(){
if(bell){var on=isOn();bell.textContent=on?'🔔':'🔕';bell.className='admin-btn '+(on?'on':'off')}
if(bar)bar.style.display=(canPush()&&!isOn()&&Notification.permission!=='denied'&&!lsGet(LS_BAR))?'flex':'none';
if(sheet&&sheet.style.display!=='none')drawSheet()}
function build(){
var admin=document.getElementById('adminToggle');
if(admin&&!bell){
bell=document.createElement('button');bell.id='pushBell';bell.className='admin-btn off';bell.textContent='🔕';
bell.style.padding='5px 7px';
bell.onclick=openSheet;admin.parentNode.insertBefore(bell,admin);
// 버튼이 하나 늘어도 좁은 폰에서 제목이 두 줄로 밀리지 않게 (경기 페이지와 같은 처리 — 모자라면 버전 글자가 …으로 줄어듦)
var h1=document.querySelector('.hd h1');
if(h1){h1.style.whiteSpace='nowrap';h1.style.overflow='hidden';h1.style.textOverflow='ellipsis';
h1.parentNode.style.minWidth='0';h1.parentNode.style.overflow='hidden';admin.parentNode.style.flexShrink='0'}}
var ub=document.getElementById('updateBar');
if(ub&&!bar){
bar=document.createElement('div');bar.id='pushBar';
bar.style.cssText='display:none;align-items:center;gap:8px;background:var(--card2);padding:10px 16px;font-size:13px;font-weight:700;color:var(--text)';
bar.innerHTML='<span id="pushBarGo" style="flex:1;cursor:pointer">🔔 '+REG_NAME+' 새 예약 알림 켜기</span><span id="pushBarX" style="cursor:pointer;color:var(--dim);padding:0 4px">✕</span>';
ub.parentNode.insertBefore(bar,ub.nextSibling);
bar.querySelector('#pushBarGo').onclick=function(){
var go=this;
enable().then(function(){lsSet(LS_BAR,'1')},function(e){go.textContent='🔕 '+errText(e)})};
bar.querySelector('#pushBarX').onclick=function(){lsSet(LS_BAR,'1');paint()}}
paint()}
function openSheet(){
if(!sheet){
sheet=document.createElement('div');sheet.id='pushSheet';
sheet.style.cssText='position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.6);z-index:300;display:none;align-items:flex-end;justify-content:center';
sheet.onclick=function(ev){if(ev.target===sheet)sheet.style.display='none'};
document.body.appendChild(sheet)}
sheet.style.display='flex';drawSheet()}
var _msg='',_cnt='';
function drawSheet(){
var on=isOn(),ok=canPush(),denied=ok&&Notification.permission==='denied';
var state=!ok?unsupportedText():denied?errText(new Error('denied')):(on?'이 폰 알림 켜짐':'이 폰 알림 꺼짐');
var btn='width:100%;padding:14px;border:none;border-radius:12px;font-size:15px;font-weight:700;font-family:var(--font);cursor:pointer;margin-top:10px;';
var h='<div style="background:var(--card);border-radius:24px 24px 0 0;max-width:500px;width:100%;padding:24px 18px 34px">'
+'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><h3 style="font-size:17px;font-weight:900">새 예약 알림 · '+REG_NAME+'</h3>'
+'<button id="pushClose" style="width:32px;height:32px;border-radius:50%;background:var(--card2);border:none;color:var(--dim);font-size:18px;cursor:pointer">✕</button></div>'
+'<div style="font-size:14px;color:'+(on?'var(--green)':'var(--sub)')+';font-weight:700">'+state+'</div>';
if(ok&&!denied){
h+=on?'<button id="pushTestBtn" style="'+btn+'background:var(--card2);color:var(--text)">테스트 알림</button><button id="pushOffBtn" style="'+btn+'background:var(--card2);color:var(--red)">알림 끄기</button>'
:'<button id="pushOnBtn" style="'+btn+'background:var(--blue);color:#000">알림 켜기</button>'}
if(_msg)h+='<div style="font-size:12px;color:var(--sub);margin-top:10px">'+_msg+'</div>';
h+='<div style="font-size:11px;color:var(--dim);margin-top:12px">'+_cnt+'</div></div>';
sheet.innerHTML=h;
sheet.querySelector('#pushClose').onclick=function(){sheet.style.display='none';_msg=''};
var b;
if((b=sheet.querySelector('#pushOnBtn')))b.onclick=function(){
this.disabled=true;this.textContent='켜는 중…';
enable().then(function(){_msg='확인 알림을 보냈어요';loadCount()},function(e){_msg=errText(e);paint()})};
if((b=sheet.querySelector('#pushOffBtn')))b.onclick=function(){_msg='';disable().then(loadCount)};
if((b=sheet.querySelector('#pushTestBtn')))b.onclick=function(){
this.disabled=true;this.textContent='보내는 중…';
sendTest().then(function(r){_msg=testText(r);drawSheet()})};
if(!_cnt)loadCount()}
function testText(r){
if(/^1\//.test(r))return '보냈어요 · 몇 초 안에 알림이 와야 해요';
if(r==='no-key')return '서버에 발송 키(FCM_SA_JSON)가 아직 없어요';
if(r==='no-device')return '이 폰이 등록돼 있지 않아요 · 껐다가 다시 켜 주세요';
if(r==='net'||!r)return '서버 응답이 없어요 · Apps Script 새 버전 배포를 확인해 주세요';
return '발송 실패 ('+String(r).slice(0,60)+')'}
function loadCount(){
firebase.database().ref('push_tokens/'+REG).once('value').then(function(s){
var n=0;s.forEach(function(){n++});
_cnt=REG_NAME+' 알림 켜진 기기 '+n+'대';
if(sheet&&sheet.style.display!=='none')drawSheet()}).catch(function(){})}

// ── 알림을 눌러 들어왔을 때: 그 시공일 카드로 이동 ──
var _lastGo='';
function gotoDate(date,warm){
if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return;
var stamp=date+'|'+Math.floor(Date.now()/5000);
if(stamp===_lastGo)return;_lastGo=stamp;
try{if(typeof sw==='function')sw('sched')}catch(e){}
var p=Promise.resolve();
// 앱이 이미 떠 있던 경우에만 시트를 새로 읽음 (방금 접수된 건이 화면에 아직 없을 수 있어서)
if(warm&&typeof refreshSheet==='function'&&!(typeof syncStatus!=='undefined'&&syncStatus==='syncing')){
try{p=Promise.resolve(refreshSheet(false)).catch(function(){})}catch(e){}}
p.then(function(){
var key=date.slice(2).replace(/-/g,''),n=0;
(function find(){
var els=document.querySelectorAll('#schedView .daycard-date');
for(var i=0;i<els.length;i++){
if(els[i].textContent.trim().indexOf(key)===0){
var card=els[i].closest('.daycard')||els[i];
card.style.scrollMarginTop='96px';
card.scrollIntoView({block:'start',behavior:'smooth'});
var old=card.style.boxShadow;card.style.boxShadow='0 0 0 2px var(--yellow)';
setTimeout(function(){card.style.boxShadow=old},3000);
return}}
if(++n<40)setTimeout(find,300)})()})}
// 아이폰은 알림을 눌러도 주소(?pd=)를 무시하고 앱 첫 화면만 여는 경우가 있어, sw.js가 남긴 표시도 함께 확인
function checkMarker(warm){
if(!('caches' in window))return;
caches.open('dolbom-push').then(function(c){
return c.match('./__push_last').then(function(r){
if(!r)return;
return r.json().then(function(j){
c.delete('./__push_last');
if(j&&j.reg===REG&&Date.now()-(j.t||0)<120000)gotoDate(j.date,warm)})})}).catch(function(){})}
function initOpen(){
try{
var q=new URLSearchParams(location.search),pd=q.get('pd');
if(pd){q.delete('pd');var s=q.toString();history.replaceState(null,'',location.pathname+(s?'?'+s:'')+location.hash);gotoDate(pd,false)}
}catch(e){}
checkMarker(false);
if('serviceWorker' in navigator){
navigator.serviceWorker.addEventListener('message',function(ev){
var d=ev.data||{};if(d.type==='push-open'&&(!d.reg||d.reg===REG))gotoDate(d.date,true)})}
document.addEventListener('visibilitychange',function(){
if(document.visibilityState!=='visible')return;
checkMarker(true);paint()})}

function init(){
initOpen();
if(!configured()||typeof firebase==='undefined')return; // 설정 전에는 화면에 아무것도 안 보임
build();
if(lsGet(LS_ON)==='1'){
if(canPush()&&Notification.permission==='granted'){
fetchToken().then(function(t){return saveToken(t,false)}).catch(function(){})} // 토큰이 바뀌었으면 갱신
else{lsSet(LS_ON,'');paint()}}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
