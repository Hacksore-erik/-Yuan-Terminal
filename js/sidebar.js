'use strict';
(()=>{
 const routes=[
  ['overview','index.html','◫','Обзор рынка'],
  ['shares','shares.html','↗','Акции','sharesCount'],
  ['bonds','bonds.html','▤','Облигации'],
  ['futures','futures.html','⌁','Фьючерсы'],
  ['scanner','scanner.html','⌕','Сканер сигналов','',true],
  ['news','news.html','▤','Новости компаний','',false,'NEW'],
  ['trades','journal.html','▣','Журнал сделок','tradeNavCount'],
  ['watchlist','watchlist.html','☆','Избранное','watchCount']
 ];
 const page=location.pathname.split('/').pop()||'index.html';
 const active=routes.find(r=>r[1]===page)?.[0]||'overview';
 const mount=document.getElementById('sidebar');
 if(!mount)return;
 mount.innerHTML=`
 <a class="brand" href="./index.html"><span class="brand-mark">I<span>·</span></span><span><b>IDEA SCANNER</b><small>MOEX MARKET INTELLIGENCE</small></span></a>
 <div class="side-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
 <nav class="side-nav" aria-label="Основная навигация">
 ${routes.map(([id,url,icon,label,count,dot,badge])=>`<a class="nav-item ${id===active?'active':''}" data-view="${id}" href="./${url}" ${id===active?'aria-current="page"':''}><i aria-hidden="true">${icon}</i><span>${label}</span>${count?`<em id="${count}">${count==='sharesCount'?'—':count==='tradeNavCount'?'0':'0'}</em>`:''}${dot?'<span class="nav-dot"></span>':''}${badge?`<em>${badge}</em>`:''}</a>`).join('')}
 </nav>
 <div class="side-bottom"><div class="connection"><span class="pulse" id="${page==='news.html'?'sideStatusDot':'connectionDot'}"></span><span><b id="${page==='news.html'?'newsConnection':'connectionText'}">Подключение к MOEX</b><small>MOEX ISS · публичные данные</small></span></div><div class="side-foot">IDEA SCANNER <span>v1.1</span><br><small>Не является индивидуальной инвестиционной рекомендацией</small></div></div>`;
 const button=document.getElementById('menuBtn')||document.getElementById('newsMenuBtn');
 const close=()=>{mount.classList.remove('open');button?.setAttribute('aria-expanded','false')};
 button?.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();mount.classList.toggle('open');button.setAttribute('aria-expanded',mount.classList.contains('open')?'true':'false')});
 mount.querySelectorAll('a').forEach(a=>a.addEventListener('click',close));
 document.addEventListener('click',e=>{if(mount.classList.contains('open')&&!mount.contains(e.target)&&!button?.contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
})();