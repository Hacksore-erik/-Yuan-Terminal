/* IDEA SCANNER · runtime diagnostics */
(function(){
 'use strict';
 const MAX=100,items=[];
 const now=()=>new Date().toLocaleString('ru-RU');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function classify(message){
  const m=String(message||'').toLowerCase();
  if(/referenceerror|is not defined|can't find variable/.test(m))return ['JS_SCOPE','Функция или переменная недоступна между файлами. Проверить экспорт, имя и порядок подключения скриптов.'];
  if(/syntaxerror|unexpected token|unterminated/.test(m))return ['JS_SYNTAX','Синтаксическая ошибка JavaScript. Проверить строку и предыдущий блок кода.'];
  if(/typeerror|undefined is not an object|null is not an object/.test(m))return ['JS_TYPE','Код обратился к отсутствующему объекту или элементу DOM. Проверить данные и наличие элемента.'];
  if(/failed to fetch|networkerror|load failed|http \d+|timeout|превышено время/.test(m))return ['NETWORK','Сбой сети или API. Проверить URL, HTTP-статус, CORS и доступность источника.'];
  if(/quota|storage|localstorage/.test(m))return ['STORAGE','Ошибка локального хранилища браузера. Проверить доступность и лимит хранилища.'];
  return ['RUNTIME','Непредвиденная ошибка выполнения. Проверить стек вызовов и последние изменения.'];
 }
 function record(kind,message,source='',line=0,column=0,stack=''){
  const [code,description]=classify(message);
  const item={time:now(),kind,code,message:String(message||'Неизвестная ошибка'),description,source:String(source||''),line,column,stack:String(stack||'')};
  items.unshift(item);if(items.length>MAX)items.length=MAX;
  window.__ideaScannerDiagnostics=items;
  render();return item;
 }
 let root,button;
 function render(){
  if(!root)return;
  const count=items.length;
  button.textContent='Диагностика · '+count;
  button.dataset.errors=count?'has-errors':'';
  const list=items.slice(0,30).map((x,i)=>'<article class="diag-item"><header><b>'+esc(x.code)+'</b><time>'+esc(x.time)+'</time></header><p>'+esc(x.message)+'</p><small>'+esc(x.description)+'</small>'+(x.source?'<code>'+esc(x.source)+(x.line?':'+x.line+':'+x.column:'')+'</code>':'')+(x.stack?'<details><summary>Стек вызовов</summary><pre>'+esc(x.stack)+'</pre></details>':'')+'</article>').join('');
  root.innerHTML='<div class="diag-head"><div><b>Диагностика приложения</b><small>'+count+' событий · последние 30 отображаются</small></div><button data-diag-close>×</button></div><div class="diag-actions"><button data-diag-copy>Скопировать отчёт</button><button data-diag-clear>Очистить</button></div><div class="diag-list">'+(list||'<p class="diag-empty">Ошибок пока не зарегистрировано.</p>')+'</div>';
 }
 function init(){
  const style=document.createElement('style');style.textContent='#diag-launch{position:fixed;z-index:9998;right:14px;bottom:14px;border:1px solid #d7dfeb;background:#17263a;color:#fff;border-radius:10px;padding:10px 13px;font:600 12px system-ui;box-shadow:0 5px 20px #17263a33}#diag-launch[data-errors]:not([data-errors=""]){background:#a83d49}#diag-panel{position:fixed;z-index:9999;right:14px;bottom:58px;width:min(520px,calc(100vw - 28px));max-height:min(72vh,680px);display:none;flex-direction:column;background:#fff;color:#1c2939;border:1px solid #dce3ed;border-radius:14px;box-shadow:0 18px 60px #10233d40;font:13px/1.45 system-ui}#diag-panel.open{display:flex}.diag-head,.diag-actions{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;border-bottom:1px solid #e8edf3}.diag-head small{display:block;color:#7c8999;margin-top:3px}.diag-actions{justify-content:flex-start}.diag-head button,.diag-actions button{border:1px solid #dce3ed;background:#f7f9fc;border-radius:8px;padding:7px 10px;color:#24354a}.diag-list{overflow:auto;padding:8px 12px}.diag-item{padding:10px 2px;border-bottom:1px solid #edf0f4}.diag-item header{display:flex;justify-content:space-between;gap:8px}.diag-item header b{color:#b34752}.diag-item time,.diag-item small{color:#718096}.diag-item p{margin:5px 0;overflow-wrap:anywhere}.diag-item code{display:block;margin-top:5px;color:#47648a;overflow-wrap:anywhere}.diag-item pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px;color:#536174}.diag-empty{padding:20px;text-align:center;color:#718096}';
  document.head.appendChild(style);
  button=document.createElement('button');button.id='diag-launch';button.type='button';button.textContent='Диагностика · 0';
  root=document.createElement('section');root.id='diag-panel';root.setAttribute('aria-label','Диагностика приложения');
  document.body.append(button,root);
  button.onclick=()=>root.classList.toggle('open');
  root.onclick=async e=>{
   if(e.target.closest('[data-diag-close]'))root.classList.remove('open');
   if(e.target.closest('[data-diag-clear]')){items.length=0;render()}
   if(e.target.closest('[data-diag-copy]')){
    const report={app:'IDEA SCANNER',url:location.href,userAgent:navigator.userAgent,ready:window.__ideaScannerReady===true,events:items};
    const value=JSON.stringify(report,null,2);
    try{await navigator.clipboard.writeText(value);e.target.closest('[data-diag-copy]').textContent='Скопировано'}catch(err){const ta=document.createElement('textarea');ta.value=value;root.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();e.target.closest('[data-diag-copy]').textContent='Скопировано'}
   }
  };
  render();
 }
 window.reportAppError=(message,details={})=>record(details.kind||'app',message,details.source,details.line,details.column,details.stack);
 window.addEventListener('error',e=>{
  if(e.target&&e.target!==window){record('resource','Не удалось загрузить ресурс: '+(e.target.src||e.target.href||e.target.tagName),e.target.src||e.target.href||'',0,0);return}
  record('javascript',e.message||'Ошибка JavaScript',e.filename,e.lineno,e.colno,e.error?.stack||'');
 },true);
 window.addEventListener('unhandledrejection',e=>{
  const r=e.reason;record('promise',r?.message||String(r||'Отклонённый Promise'),'',0,0,r?.stack||'');
 });
 window.addEventListener('load',()=>{
  init();
  const required=['$','state','config','render','loadMarket','loadIndex','setMarket','setView','scan','renderResearch','renderTrades','openDetail','loadCandles'];
  const missing=required.filter(k=>!(k in window));
  if(missing.length)record('startup','Не найдены функции/объекты: '+missing.join(', '),'startup dependency check',0,0,'Проверьте порядок подключения JS и явный экспорт API модулей.');
  if(!window.__ideaScannerReady)record('startup','Флаг готовности приложения не установлен.','js/bootstrap.js',0,0,'Инициализация могла прерваться до конца bootstrap.');
 });
})();
