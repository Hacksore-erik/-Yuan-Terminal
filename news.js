'use strict';
(()=> {
const $=id=>document.getElementById(id);
const feeds=[
 {id:'MOEX ISS',type:'moex',url:'https://iss.moex.com/iss/sitenews.json?iss.meta=off&iss.only=sitenews&limit=100'},
 {id:'Финам · Новости компаний',type:'rss',urls:['https://www.finam.ru/analysis/conews/rsspoint','https://www.finam.ru/analysis/conews/rsspoint/']},
 {id:'Smart-Lab · Новости',type:'rss',urls:['https://smart-lab.ru/allnews/rss/','https://smart-lab.ru/news/rss']}
];
const issuers=[
 ['SBER','Сбербанк','ПАО Сбербанк'],['GAZP','Газпром','ПАО Газпром'],['LKOH','ЛУКОЙЛ','ПАО ЛУКОЙЛ'],['ROSN','Роснефть','НК Роснефть'],['NVTK','НОВАТЭК','ПАО НОВАТЭК'],['GMKN','Норникель','Норильский никель'],['YDEX','Яндекс','Яндекс'],['T','Т-Технологии','Т-Банк'],['VTBR','ВТБ','Банк ВТБ'],['ALRS','АЛРОСА','АК АЛРОСА'],['NLMK','НЛМК','Новолипецкий металлургический комбинат'],['CHMF','Северсталь','Северсталь'],['MAGN','ММК','Магнитогорский металлургический комбинат'],['MTSS','МТС','Мобильные ТелеСистемы'],['MGNT','Магнит','Магнит'],['X5','X5','X5 Group'],['FIVE','X5','X5 Retail Group'],['OZON','Ozon','Озон'],['HEAD','HeadHunter','Хэдхантер'],['POSI','Группа Позитив','Positive Technologies'],['ASTR','Группа Астра','Астра'],['SVCB','Совкомбанк','Совкомбанк'],['MOEX','Московская биржа','Мосбиржа'],['AFLT','Аэрофлот','Аэрофлот'],['IRAO','Интер РАО','Интер РАО ЕЭС'],['HYDR','РусГидро','Русгидро'],['TATN','Татнефть','Татнефть'],['SNGS','Сургутнефтегаз','Сургутнефтегаз'],['PHOR','ФосАгро','Фосагро'],['PIKK','ПИК','Группа ПИК'],['RUAL','РУСАЛ','Русал'],['ENPG','Эн+','Эн плюс'],['BSPB','Банк Санкт-Петербург','Банк Санкт-Петербург'],['CBOM','МКБ','Московский кредитный банк'],['RENI','Ренессанс Страхование','Ренессанс'],['VKCO','ВК','VK компания'],['FIXP','Fix Price','Фикс прайс'],['BELU','Новабев','Новабев групп'],['DELI','Делимобиль','Каршеринг Руссия'],['WUSH','Whoosh','ВУШ Холдинг'],['LEAS','Европлан','Европлан'],['SMLT','Самолёт','Группа Самолет'],['PLZL','Полюс','Полюс золото'],['FLOT','Совкомфлот','Совкомфлот'],['RNFT','РуссНефть','Русснефть'],['LSRG','Группа ЛСР','ЛСР'],['SELG','Селигдар','Селигдар'],['AKRN','Акрон','Акрон'],['MTLR','Мечел','Мечел'],['TRMK','ТМК','Трубная металлургическая компания'],['SOFL','Софтлайн','Софтлайн'],['DIAS','Диасофт','Диасофт'],['RASP','Распадская','Распадская'],['NMTP','НМТП','Новороссийский морской торговый порт'],['MSNG','Мосэнерго','Мосэнерго'],['RTKM','Ростелеком','Ростелеком'],['SIBN','Газпром нефть','Газпромнефть'],['KMAZ','КАМАЗ','Камаз'],['LENT','Лента','Лента'],['FESH','ДВМП','Дальневосточное морское пароходство'],['MDMG','Мать и дитя','МД Медикал']
];
const aliases=issuers.flatMap(([ticker,name,full])=>[ticker,name,full].filter(Boolean).map(s=>({ticker,name,needle:s.toLocaleLowerCase('ru-RU')})));
let items=[],visible=30,filter='all',sourceStatus={};
const aiConfig=window.YUAN_AI_CONFIG||{mode:'test',workerUrl:''};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function identify(text){const t=String(text||'').toLocaleLowerCase('ru-RU');const found=[];for(const a of aliases){if(a.needle.length<3)continue;const re=new RegExp('(^|[^a-zа-яё0-9])'+a.needle.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'([^a-zа-яё0-9]|$)','i');if(re.test(t)&&!found.some(x=>x.ticker===a.ticker))found.push({ticker:a.ticker,name:a.name})}return found}
function dateVal(v){const d=new Date(v);return Number.isNaN(+d)?null:d}
function normalizeMOEX(json){const b=json.sitenews||{},cols=b.columns||[],rows=b.data||[];return rows.map(r=>{const x=Object.fromEntries(cols.map((c,i)=>[c,r[i]]));const title=x.title||x.name||x.text||'Новость Московской биржи';return {id:'moex-'+(x.id||title),title,description:x.body||x.text||'',date:dateVal(x.published_at||x.date||x.created_at),source:'MOEX ISS',url:x.url&&/^https?:/.test(x.url)?x.url:'https://www.moex.com/ru/news/',companies:identify(title+' '+(x.body||'')),kind:'market'}})}
function parseRSS(xml,source){
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 if(doc.querySelector('parsererror'))throw Error('Источник вернул некорректный XML/RSS');
 const items=[...doc.querySelectorAll('item')],entries=[...doc.querySelectorAll('entry')],nodes=items.length?items:entries;
 const read=(node,names)=>{for(const name of names){const el=node.getElementsByTagName(name)[0]||node.getElementsByTagNameNS('*',name)[0];if(el?.textContent?.trim())return el.textContent.trim()}return ''};
 return nodes.map((node,i)=>{
  const title=read(node,['title'])||'Без заголовка';
  const description=read(node,['description','encoded','summary','content']);
  const linkNode=node.getElementsByTagName('link')[0];
  const link=linkNode?.getAttribute('href')||read(node,['link','guid']);
  const date=read(node,['pubDate','published','updated','date']);
  const clean=description.replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').trim().slice(0,500);
  const fallback=source.includes('Smart-Lab')?'https://smart-lab.ru/news/':'https://www.finam.ru/analysis/conews/';
  return {id:source+'-'+(link||i),title,description:clean,date:dateVal(date),source,url:/^https?:\/\//i.test(link)?link:fallback,companies:identify(title+' '+clean),kind:'company'};
 });
}
const PROXIES=[
 url=>'https://api.allorigins.win/raw?url='+encodeURIComponent(url),
 url=>'https://corsproxy.io/?url='+encodeURIComponent(url),
 url=>'https://api.codetabs.com/v1/proxy?quest='+encodeURIComponent(url)
];
async function requestText(urls){
 const errors=[];
 const variants=(Array.isArray(urls)?urls:[urls]).filter(Boolean);
 const targets=variants.flatMap((url,index)=>[url,...PROXIES.map(make=>make(url))].map((target,i)=>({target,variant:index,proxy:i})));
 for(const attempt of targets){
  const {target,variant,proxy}=attempt,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7000);
  try{
   const r=await fetch(target,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'follow',signal:controller.signal,headers:{'Accept':'application/rss+xml, application/atom+xml, application/xml, text/xml, application/json, */*'}});
   if(!r.ok)throw Error('HTTP '+r.status);
   const body=await r.text();
   if(!body.trim())throw Error('Пустой ответ');
   if(/^\s*<!doctype html|^\s*<html/i.test(body))throw Error('Вместо RSS получена HTML-страница');
   return {body,via:(variant?'альтернативный URL · ':'')+(proxy===0?'напрямую':'прокси '+proxy)};
  }catch(e){errors.push((e.name==='AbortError'?'тайм-аут':e.message||'ошибка сети'))}
  finally{clearTimeout(timer)}
 }
 throw Error([...new Set(errors)].join(' → '));
}
async function fetchFeed(feed){
 const result=await requestText(feed.urls||feed.url);
 if(feed.type==='moex'){
  let json;try{json=JSON.parse(result.body)}catch{throw Error('Некорректный JSON MOEX ('+result.via+')')}
  const rows=normalizeMOEX(json);
  if(!rows.length)throw Error('MOEX ответила, но список новостей пуст ('+result.via+')');
  return {items:rows,via:result.via};
 }
 const rows=parseRSS(result.body,feed.id);
 if(!rows.length)throw Error('RSS доступен, но не содержит item/entry ('+result.via+')');
 return {items:rows,via:result.via};
}
function analyzeHeadline(item){
 const text=(item.title+' '+(item.description||'')).toLocaleLowerCase('ru-RU');
 const rules=[
  {type:'Отчётность',rx:/отчет|отчёт|финансов(?:ые|ых) результат|выручк|ebitda|чист(?:ая|ой) прибыл|убыт|дивидендн|мсфо|рсбу/,weight:3},
  {type:'Дивиденды',rx:/дивиденд|рекомендац.{0,30}выплат|дата отсеч|реестр акционер/,weight:4},
  {type:'Сделка / M&A',rx:/покупк|приобрет|продаж.{0,20}актив|слияни|поглощени|выкуп.{0,20}акци|buyback|обратн.{0,15}выкуп/,weight:4},
  {type:'Долг / ликвидность',rx:/дефолт|реструктуризац|долг|долгов.{0,15}нагруз|кредитн.{0,15}рейтинг|ликвидност|облигац/,weight:4},
  {type:'Регуляторный риск',rx:/санкци|суд|иск|штраф|фас |цб рф|центральн.{0,15}банк|регулятор|лицензи|ограничени|запрет/,weight:4},
  {type:'Операционная деятельность',rx:/производств|добыч|поставк|контракт|запуск|останов|авари|мощност|экспорт|импорт/,weight:2},
  {type:'Корпоративное событие',rx:/совет директор|собрани.{0,15}акционер|назначен|увольнен|смен.{0,15}руковод|реорганизац/,weight:2}
 ];
 const matched=rules.filter(r=>r.rx.test(text));
 const positive=[/рост|увеличен|рекорд|прибыл|повышен|одобрен|разрешен|запуск|расширен|контракт на|дивиденд/];
 const negative=[/снижен|падени|сокращен|убыт|дефолт|санкци|штраф|иск|авари|останов|ухудшен|отрицательн|отказ|запрет/];
 const pos=positive.filter(r=>r.test(text)).length,neg=negative.filter(r=>r.test(text)).length;
 const sentiment=pos>neg?'positive':neg>pos?'negative':pos&&neg?'mixed':'neutral';
 const importance=Math.max(1,Math.min(5,matched.reduce((n,r)=>n+r.weight,0)>6?5:matched.reduce((n,r)=>n+r.weight,0)>3?4:matched.length?3:2));
 const event=matched[0]?.type||'Общая новость';
 const direction=sentiment==='positive'?'Потенциально позитивный сигнал':sentiment==='negative'?'Потенциально негативный сигнал':sentiment==='mixed'?'Смешанный сигнал':'Направление влияния не определено';
 const explanation=matched.length?'В тексте обнаружены признаки события: '+matched.map(x=>x.type.toLowerCase()).join(', ')+'.':'В заголовке и описании нет явного корпоративного триггера из базового списка.';
 const horizon=matched.some(x=>/Отчётность|Дивиденды|Сделка/.test(x.type))?'1–4 недели':matched.some(x=>/Регуляторный|Долг/.test(x.type))?'От нескольких дней':'Не определён';
 return {event,sentiment,importance,direction,explanation,horizon,confidence:matched.length?'Средняя':'Низкая'};
}
function analysisMarkup(a){
 const tone=a.sentiment==='positive'?'positive':a.sentiment==='negative'?'negative':a.sentiment==='mixed'?'mixed':'neutral';
 return '<div class="news-analysis"><div class="news-analysis-top"><span class="news-analysis-label">ПРЕДВАРИТЕЛЬНЫЙ РАЗБОР</span><span class="news-sentiment '+tone+'">'+a.direction+'</span></div><div class="news-analysis-grid"><span><small>СОБЫТИЕ</small><b>'+esc(a.event)+'</b></span><span><small>ВАЖНОСТЬ</small><b>'+a.importance+'/5</b></span><span><small>ГОРИЗОНТ</small><b>'+esc(a.horizon)+'</b></span></div><p>'+esc(a.explanation)+' Тональность по ключевым словам: '+(a.sentiment==='positive'?'позитивная':a.sentiment==='negative'?'негативная':a.sentiment==='mixed'?'смешанная':'нейтральная')+'. Уверенность: '+a.confidence.toLowerCase()+'.</p></div>';
}
function timeText(d){if(!d)return 'Дата не указана';return d.toLocaleString('ru-RU',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}
function updateSourceList(){
 $('newsSourceList').innerHTML=feeds.map(f=>{
  const s=sourceStatus[f.id]||{ok:false,error:'Нет ответа'};
  const label=s.ok?'Подключён':'Ошибка';
  return '<div class="source-row" title="'+esc(s.error||'Источник отвечает')+'"><span>'+esc(f.id)+'</span><b class="'+(s.ok?'ok':'fail')+'">'+label+'</b></div>';
 }).join('');
 const ok=Object.values(sourceStatus).filter(s=>s.ok).length;
 $('newsSourcesOk').textContent=ok+'/'+feeds.length;
 $('newsConnection').textContent=ok?'ИСТОЧНИКИ: '+ok+'/'+feeds.length:'ИСТОЧНИКИ НЕДОСТУПНЫ';
}
function moscowYesterdayStart(){const now=new Date(Date.now()+3*60*60*1000);return Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()-1)-3*60*60*1000}
function merge(list){const seen=new Set(),from=moscowYesterdayStart();return list.filter(x=>{if(!x.date||x.date.getTime()<from)return false;const key=(x.url||x.title).toLowerCase().replace(/\\?.*$/,'');if(seen.has(key))return false;seen.add(key);return true}).sort((a,b)=>b.date-a.date)}
function render(){const q=$('newsSearch').value.trim().toLocaleLowerCase('ru-RU'),sort=$('newsSort').value;let list=items.filter(x=>filter==='company'?x.companies.length>0:filter==='market'?x.companies.length===0:true);if(q)list=list.filter(x=>(x.title+' '+x.description+' '+x.companies.map(c=>c.ticker+' '+c.name).join(' ')).toLocaleLowerCase('ru-RU').includes(q));list.sort((a,b)=>sort==='old'?(a.date||0)-(b.date||0):sort==='importance'?analyzeHeadline(b).importance-analyzeHeadline(a).importance:(b.date||0)-(a.date||0));$('newsFeedCount').textContent=list.length+' публикаций';$('newsTotal').textContent=items.length;$('newsCompanies').textContent=new Set(items.flatMap(x=>x.companies.map(c=>c.ticker))).size;$('newsLoadMore').hidden=list.length<=visible;
 if(!list.length){$('newsFeed').innerHTML='<div class="news-empty">По выбранным условиям публикаций не найдено.<br>Попробуйте другой фильтр или обновите ленту.</div>';return}
 $('newsFeed').innerHTML=list.slice(0,visible).map(x=>{const a=x.analysis||analyzeHeadline(x);return '<article class="news-item"><div class="news-item-meta"><span>'+timeText(x.date)+'</span><span>·</span><span class="news-source-tag">'+esc(x.source)+'</span>'+(x.companies.length?x.companies.slice(0,3).map(c=>'<span class="news-company-tag">'+esc(c.ticker)+' · '+esc(c.name)+'</span>').join(''):'')+'</div><h3>'+esc(x.title)+'</h3>'+(x.description?'<p>'+esc(x.description)+'</p>':'')+analysisMarkup(a)+'<a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">Открыть источник ↗</a></article>'}).join('')}
async function refresh(){ $('newsFeed').innerHTML='<div class="news-loading"><span class="news-spinner"></span> Загружаем новости с 00:00 вчерашнего дня по Москве…</div>';$('newsRefresh').textContent='…';sourceStatus={};const results=await Promise.allSettled(feeds.map(fetchFeed));let merged=[];results.forEach((r,i)=>{sourceStatus[feeds[i].id]=r.status==='fulfilled'?{ok:true,error:'Получено через '+r.value.via+' · '+r.value.items.length+' в ленте'}:{ok:false,error:r.reason?.message||'Ошибка загрузки'};if(r.status==='fulfilled')merged.push(...r.value.items)});items=merge(merged);visible=60;updateSourceList();$('newsUpdated').textContent=new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});$('newsRefresh').textContent='↻';$('newsRange')?.replaceChildren(document.createTextNode('Период: с '+new Date(moscowYesterdayStart()).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'long',hour:'2-digit',minute:'2-digit'})+' МСК · '+items.length+' новостей'));if(!items.length){$('newsFeed').innerHTML='<div class="news-empty news-error">За вчера и сегодня публикаций с корректной датой не получено. RSS-ленты могут отдавать ограниченное число последних записей; проверьте доступность источников и повторите загрузку.<br><a href="https://www.finam.ru/publications/section/companies/" target="_blank" rel="noopener">Новости компаний Финам ↗</a> · <a href="https://smart-lab.ru/news/" target="_blank" rel="noopener">Новости Smart-Lab ↗</a></div>';}else render()}
$('newsRefresh').addEventListener('click',refresh);$('newsSearch').addEventListener('input',()=>{visible=30;render()});$('newsSort').addEventListener('change',render);$('newsFilters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;visible=30;document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x===b));render()});$('newsLoadMore').addEventListener('click',()=>{visible+=30;render()});
const aiButton=$('newsAiTest');
if(aiButton)aiButton.addEventListener('click',runAiTest);
async function runAiTest(){
 const state=$('newsAiState'),result=$('newsAiResult');
 if(!items.length){state.textContent='Сначала загрузите новости';return}
 if(!aiConfig.workerUrl){state.textContent='Worker ещё не развёрнут. Нужен URL Cloudflare Worker.';return}
 const testToken=$('newsAiToken')?.value?.trim();if(!testToken){state.textContent='Введи тестовый токен доступа, который задан в Cloudflare Secrets.';return}
 const item=items[0];aiButton.disabled=true;aiButton.textContent='Анализируем…';state.textContent='Проверяем соединение с Groq…';result.innerHTML='';
 try{
  const health=await fetch(aiConfig.workerUrl.replace(/\/$/,'')+'/health',{cache:'no-store'});
  if(!health.ok)throw Error('Worker health: HTTP '+health.status);
  const response=await fetch(aiConfig.workerUrl.replace(/\/$/,'')+'/analyze',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+testToken},body:JSON.stringify({title:item.title,description:item.description,companies:item.companies})});
  const data=await response.json();if(!response.ok||!data.ok)throw Error(data.error||('HTTP '+response.status));
  const a=data.analysis||{};
  const escv=esc;
  result.innerHTML='<div class="news-ai-result-head"><b>ИИ-разбор · '+escv(data.model||'Groq')+'</b><span>'+escv(a.sentiment||'neutral').toUpperCase()+' · важность '+escv(a.importance??'—')+'/5</span></div><p><b>'+escv(a.summary||'')+'</b></p><p>'+escv(a.impact||'')+'</p><p>Горизонт: '+escv(a.horizon||'не определён')+' · Уверенность: '+escv(a.confidence||'—')+'</p>'+(Array.isArray(a.tickers)&&a.tickers.length?'<p>Тикеры: '+a.tickers.map(escv).join(', ')+'</p>':'')+(Array.isArray(a.risks)&&a.risks.length?'<ul>'+a.risks.map(x=>'<li>'+escv(x)+'</li>').join('')+'</ul>':'');
  state.textContent='Groq подключён · тестовый запрос выполнен';
 }catch(e){state.textContent='Ошибка ИИ: '+e.message}
 finally{aiButton.disabled=false;aiButton.textContent='Повторить тест ИИ'}
}
refresh();
})();