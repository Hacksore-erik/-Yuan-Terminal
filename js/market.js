'use strict';
async function loadMarket(market,reset=true){
 if(state.loadingMarkets[market])return;
 state.loadingMarkets[market]=true;
 const c=config[market],hadData=state.all[market].length>0;
 if(state.market===market&&!hadData)$('marketBody').innerHTML='<tr><td colspan="6"><div class="loading"><span class="spinner"></span> Получаем данные Московской биржи…</div></td></tr>';
 try{
  let sec=[],md=[],offset=0,pageSize=1000;
  while(offset<5000){
   const url=API+c.path+'?iss.meta=off&iss.only=securities,marketdata&securities.columns=SECID,SHORTNAME,SECNAME,PREVPRICE,LOTSIZE,SECTYPE&marketdata.columns=SECID,LAST,OPEN,LOW,HIGH,VALTODAY,VOLTODAY,LASTCHANGEPRCNT,UPDATETIME,TIME,TRADEDATE,SYSTIME,MARKETPRICE&limit='+pageSize+'&start='+offset;
   const j=await getJSON(url,18000);
   const pageSec=tableRows(j.securities),pageMd=tableRows(j.marketdata);
   if(!pageSec.length)break;
   sec.push(...pageSec);md.push(...pageMd);offset+=pageSec.length;
   if(pageSec.length<pageSize)break;
  }
  if(!sec.length)throw Error('MOEX вернула пустой список инструментов');
  const map=new Map(md.map(x=>[x.SECID,x]));
  let rows=sec.map(s=>{
   const m=map.get(s.SECID)||{},raw=m.LAST??m.MARKETPRICE??s.PREVPRICE;
   const last=raw===null||raw===undefined||raw===''?null:Number(raw);
   let change=m.LASTCHANGEPRCNT===null||m.LASTCHANGEPRCNT===undefined?null:Number(m.LASTCHANGEPRCNT);
   if(change===null&&last!==null&&Number(s.PREVPRICE))change=(last/Number(s.PREVPRICE)-1)*100;
   return{...s,...m,price:Number.isFinite(last)?last:null,change:Number.isFinite(change)?change:null,turnover:Number(m.VALTODAY)||0,volumeToday:Number(m.VOLTODAY)||0};
  }).filter(x=>x.SECID);
  if(market==='shares')rows=rows.filter(x=>x.SECID&&!/^(RUS|IMOEX)/.test(x.SECID));
  state.all[market]=rows;
  state.lastUpdate=new Date();state.quoteSnapshotAt=state.lastUpdate;
  resolveNames(rows);
  if(market==='shares'){await loadLeaderUniverse();renderMarketOverview()}
  if(state.market===market){
   $('connectionDot').classList.add('ok');$('connectionText').textContent='MOEX ISS подключён';
   $('marketStatus').textContent='Данные получены';
   $('updatedAt').textContent='Обновлено '+state.lastUpdate.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
   $('universeCount').textContent=rows.length.toLocaleString('ru-RU');render();
  }
  $('sharesCount').textContent=state.all.shares.length||'—';
  return true;
 }catch(e){
  console.error(e);
  if(state.market===market){
   $('connectionDot').classList.remove('ok');
   if(hadData){
    $('connectionText').textContent='Показаны последние данные';$('marketStatus').textContent='Обновление не удалось';
    toast('Не удалось обновить MOEX. Оставили последние загруженные котировки.');
   }else{
    $('connectionText').textContent='Ошибка загрузки MOEX';$('marketStatus').textContent='Нет данных';
    $('marketBody').innerHTML='<tr><td colspan="6"><div class="empty-state">Не удалось загрузить список бумаг или котировки MOEX ISS.<br><br><small>'+clean(e.message||'Ошибка запроса')+'</small><br><br><button class="primary-btn" id="retryBtn">Повторить запрос</button><p style="font-size:9px">Если браузер блокирует прямой запрос (CORS), потребуется серверный шлюз для MOEX ISS.</p></div></td></tr>';
    const b=$('retryBtn');if(b)b.onclick=()=>loadMarket(market);
   }
  }
  return false;
 }finally{state.loadingMarkets[market]=false}
}
function indexChangeFromPreviousClose(value){
 const v=Number(value),rows=Array.isArray(state.indexCandles)?state.indexCandles:[];
 if(!Number.isFinite(v)||v<=0||rows.length<2)return null;
 const today=moscowDateISO();
 const previous=rows.filter(x=>String(x.begin||'').slice(0,10)<today).at(-1);
 const close=Number(previous?.close);
 if(!Number.isFinite(close)||close<=0)return null;
 return (v/close-1)*100;
}
function setIndexQuote(value,change){
 const v=Number(value),c=(change===null||change===undefined||change==='')?NaN:Number(change),valueEl=$('imoexValue'),changeEl=$('imoexChange'),overviewValue=$('overviewIndexValue'),overviewChange=$('overviewIndexChange');
 const display=Number.isFinite(v)&&v>0?fmt(v,1):'—';
 const changeText=Number.isFinite(c)?((c>0?'▲ ':c<0?'▼ ':'● ')+pct(c)+(c>0?' · растёт':c<0?' · падает':' · без изменений')):'Изменение н/д';
 if(valueEl)valueEl.textContent=display;
 if(overviewValue)overviewValue.textContent=display;
 if(changeEl){changeEl.textContent=changeText;changeEl.className=Number.isFinite(c)?(c>0?'positive':c<0?'negative':'muted'):'muted'}
 if(overviewChange){overviewChange.textContent=changeText;overviewChange.className=Number.isFinite(c)?(c>0?'positive':c<0?'negative':'muted'):'muted'}
}
let indexRequestId=0;
async function loadIndex(){
 const request=++indexRequestId;
 let quote=null,errors=[];
 const columns='SECID,CURRENTVALUE,CHANGE,VALUE,UPDATETIME';
 const endpoints=[
  API+'/engines/stock/markets/index/securities/IMOEX.json?iss.meta=off&iss.only=marketdata&marketdata.columns='+columns,
  API+'/engines/stock/markets/index/securities.json?iss.meta=off&iss.only=marketdata&marketdata.columns='+columns
 ];
 for(const url of endpoints){
  try{
   const j=await getJSON(url,12000),rows=tableRows(j.marketdata),row=rows.find(x=>String(x.SECID).toUpperCase()==='IMOEX')||rows[0];
   if(!row)throw Error('MOEX ISS не вернул строку IMOEX');
   const value=[row.CURRENTVALUE,row.LAST,row.LASTVALUE,row.VALUE].map(Number).find(n=>Number.isFinite(n)&&n>0);
   const rawChange=[row.CHANGE,row.LASTCHANGEPRCNT,row.CHANGEPRCNT].map(Number).find(n=>Number.isFinite(n));
   if(value){quote={value,change:rawChange??null,updated:row.UPDATETIME||null};break}
   throw Error('В ответе MOEX нет текущего значения индекса');
  }catch(e){errors.push(e.message||'ошибка запроса')}
 }
 if(request!==indexRequestId)return;
 if(quote){
  setIndexQuote(quote.value,quote.change);
  const stamp=$('imoexChange'),overviewStamp=$('overviewIndexChange');
  const label=quote.updated?'MOEX · '+quote.updated:'MOEX · '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
  if(stamp)stamp.title=label;if(overviewStamp)overviewStamp.title=label;
 }
 await loadIndexHistory(quote);
 if(request!==indexRequestId)return;
 // Calculate the daily move against the previous completed MOEX session.
 // The ISS CHANGE field is not consistently populated for the IMOEX index.
 if(quote){
  const calculated=indexChangeFromPreviousClose(quote.value);
  setIndexQuote(quote.value,calculated);
 }
 if(!quote){
  const last=state.indexCandles.at(-1),prev=state.indexCandles.at(-2);
  const close=Number(last?.close),previous=Number(prev?.close);
  if(Number.isFinite(close)&&close>0){
   const change=Number.isFinite(previous)&&previous>0?(close/previous-1)*100:null;
   setIndexQuote(close,change);
   const label='Резерв: последняя дневная свеча MOEX · '+(last.begin||'дата не указана');
   if($('imoexChange'))$('imoexChange').title=label;
   if($('overviewIndexChange'))$('overviewIndexChange').title=label;
  }else{
   setIndexQuote(null,null);
   if($('imoexChange')){$('imoexChange').textContent='Индекс временно недоступен';$('imoexChange').title=errors.join(' · ')}
   if($('overviewIndexChange'))$('overviewIndexChange').title=errors.join(' · ');
  }
 }
}
function moscowDateISO(date=new Date()){
 return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
function dateOffsetISO(days){
 const d=new Date();d.setDate(d.getDate()-days);
 return moscowDateISO(d);
}
async function loadIndexHistory(currentQuote=null){
 try{
  const today=moscowDateISO(),from=dateOffsetISO(20);
  const url=API+'/engines/stock/markets/index/securities/IMOEX/candles.json?interval=24&from='+encodeURIComponent(from)+'&till='+encodeURIComponent(today)+'&iss.meta=off&limit=30';
  const j=await getJSON(url);
  let rows=tableRows(j.candles).filter(x=>Number.isFinite(Number(x.close))&&Number(x.close)>0);
  rows.sort((a,b)=>String(a.begin||'').localeCompare(String(b.begin||'')));
  // If MOEX has not published today's daily candle yet, use the live index quote
  // as today's point; do not fabricate any earlier session values.
  const hasToday=rows.some(x=>String(x.begin||'').slice(0,10)===today);
  if(!hasToday&&currentQuote&&Number.isFinite(Number(currentQuote.value))&&Number(currentQuote.value)>0){
   rows.push({begin:today+' 00:00:00',close:Number(currentQuote.value),_live:true});
  }
  state.indexCandles=rows.slice(-7);
  renderIndexHistory();
 }catch(e){
  console.warn('IMOEX history request failed',e);
  const el=$('indexMiniChart');if(el)el.innerHTML='<span>История индекса временно недоступна.</span>';
 }
}
function renderIndexHistory(){
 const el=$('indexMiniChart');if(!el)return;
 const rows=(state.indexCandles||[]).slice(-7);
 if(rows.length<2){el.innerHTML='<span>Недостаточно исторических данных для графика.</span>';return}
 const vals=rows.map(x=>Number(x.close)),min=Math.min(...vals),max=Math.max(...vals),span=max-min||1;
 const pts=vals.map((v,i)=>(i/(vals.length-1)*100).toFixed(2)+','+(94-(v-min)/span*84).toFixed(2)).join(' ');
 const up=vals.at(-1)>=vals[0],color=up?'#15956e':'#d05b62';
 el.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Индекс МосБиржи за последние 7 торговых сессий"><defs><linearGradient id="imoexFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="'+color+'" stop-opacity=".2"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs><polyline points="'+pts+'" fill="none" stroke="'+color+'" stroke-width="1.8" vector-effect="non-scaling-stroke"/><polygon points="0,100 '+pts+' 100,100" fill="url(#imoexFill)"/></svg>';
 const range=$('indexHistoryRange');if(range){const first=String(rows[0].begin||'').slice(0,10),last=String(rows.at(-1).begin||'').slice(0,10);range.textContent=first+' — '+last+' · '+rows.length+' сессий'}
}
async function loadLeaderUniverse(){
 try{
  const securities=[],marketdata=[];
  let offset=0,pageSize=1000;
  while(offset<10000){
   const url=API+'/engines/stock/markets/shares/boards/TQBR/securities.json?iss.meta=off&iss.only=securities,marketdata&securities.columns=SECID,SHORTNAME,SECNAME,PREVPRICE,LOTSIZE,SECTYPE,STATUS&marketdata.columns=SECID,LAST,LASTCHANGEPRCNT,LASTTOPREVPRICE,VALTODAY,VOLTODAY,TRADEDATE,UPDATETIME,TIME,MARKETPRICE&limit='+pageSize+'&start='+offset;
   const j=await getJSON(url,18000);
   const sec=tableRows(j.securities),md=tableRows(j.marketdata);
   if(!sec.length)break;
   securities.push(...sec);marketdata.push(...md);
   offset+=sec.length;
   if(sec.length<pageSize)break;
  }
  if(!securities.length)throw Error('MOEX TQBR вернула пустой список акций');
  const mdMap=new Map(marketdata.map(x=>[String(x.SECID),x]));
  const rows=securities.filter(sec=>sec.SECID&&(!sec.SECTYPE||['1','2'].includes(String(sec.SECTYPE).trim()))&&String(sec.STATUS||'A')==='A').map(sec=>{
   const md=mdMap.get(String(sec.SECID));
   if(!md)return null;
   const price=md.LAST===null||md.LAST===undefined||md.LAST===''?null:Number(md.LAST);
   const change=md.LASTTOPREVPRICE===null||md.LASTTOPREVPRICE===undefined||md.LASTTOPREVPRICE===''?null:Number(md.LASTTOPREVPRICE);
   const turnover=Number(md.VALTODAY)||0,volume=Number(md.VOLTODAY)||0;
   if(!Number.isFinite(price)||price<=0||!Number.isFinite(change)||turnover<=0||volume<=0)return null;
   return{...sec,...md,BOARDID:'TQBR',price,change,turnover,volumeToday:volume};
  }).filter(Boolean);
  state.leaderRows=rows;
  state.leaderSessionDate=marketdata.find(x=>x.TRADEDATE)?.TRADEDATE||null;
  resolveNames(state.leaderRows);
  return state.leaderRows.length;
 }catch(e){
  console.error('MOEX TQBR session leaders:',e);
  state.leaderRows=[];
  state.leaderSessionDate=null;
  return 0;
 }
}
function renderSessionLeaders(){
 const rows=Array.isArray(state.leaderRows)?state.leaderRows:[];
 const gainers=rows.filter(x=>x.change>0).sort((a,b)=>b.change-a.change).slice(0,5);
 const losers=rows.filter(x=>x.change<0).sort((a,b)=>a.change-b.change).slice(0,5);
 const item=x=>'<div class="leader-row"><span class="leader-instrument">'+issuerLogo(x,true)+'<span><b>'+clean(x.SECID)+'</b><small>'+clean(issuerName(x))+'</small></span></span><strong class="'+(x.change>=0?'positive':'negative')+'">'+pct(x.change)+'</strong></div>';
 const empty='<div class="overview-empty">Нет акций с подтверждёнными сделками за сессию.</div>';
 const up=$('overviewLeaders'),down=$('overviewLosers');
 if(up)up.innerHTML=gainers.length?gainers.map(item).join(''):empty;
 if(down)down.innerHTML=losers.length?losers.map(item).join(''):empty;
}
async function loadCnyRadar(){
 const endpoints=[
  API+'/engines/currency/markets/selt/boards/CETS/securities/CNYRUB_TOM.json?iss.meta=off&iss.only=marketdata,securities&marketdata.columns=SECID,LAST,OPEN,LASTCHANGEPRCNT,LASTTOPREVPRICE,UPDATETIME,TIME,TRADEDATE,VALTODAY&securities.columns=SECID,SHORTNAME,PREVPRICE',
  API+'/engines/currency/markets/selt/securities/CNYRUB_TOM.json?iss.meta=off&iss.only=marketdata,securities&marketdata.columns=SECID,LAST,OPEN,LASTCHANGEPRCNT,LASTTOPREVPRICE,UPDATETIME,TIME,TRADEDATE,VALTODAY&securities.columns=SECID,SHORTNAME,PREVPRICE'
 ];
 let quote=null,lastError=null;
 for(const url of endpoints){
  try{
   const j=await getJSON(url,12000),md=tableRows(j.marketdata)[0],sec=tableRows(j.securities)[0];
   if(!md)throw Error('MOEX ISS не вернула котировку CNY/RUB');
   const price=Number(md.LAST),prev=Number(sec?.PREVPRICE),raw=md.LASTCHANGEPRCNT??md.LASTTOPREVPRICE;
   const change=raw!==null&&raw!==undefined&&raw!==''?Number(raw):(Number.isFinite(prev)&&prev>0?(price/prev-1)*100:null);
   if(!Number.isFinite(price)||price<=0)throw Error('Нет актуальной цены CNY/RUB');
   quote={secid:md.SECID||'CNYRUB_TOM',price,change:Number.isFinite(change)?change:null,updated:md.UPDATETIME||md.TIME||null,tradeDate:md.TRADEDATE||null,turnover:Number(md.VALTODAY)||0};
   break;
  }catch(e){lastError=e}
 }
 if(!quote){state.cny={...(state.cny||{}),error:lastError?.message||'Котировка временно недоступна'};renderCnyRadar();return false}
 try{
  const url=API+'/engines/currency/markets/selt/boards/CETS/securities/CNYRUB_TOM/candles.json?interval=24&iss.meta=off&limit=80';
  const j=await getJSON(url,12000),rows=tableRows(j.candles).filter(x=>Number(x.close)>0).sort((a,b)=>String(a.begin).localeCompare(String(b.begin)));
  state.cnyCandles=rows;
 }catch(e){console.warn('CNY/RUB candle history unavailable',e)}
 const closes=state.cnyCandles.map(x=>Number(x.close)),sma20=closes.length>=20?closes.slice(-20).reduce((a,b)=>a+b,0)/20:null,sma50=closes.length>=50?closes.slice(-50).reduce((a,b)=>a+b,0)/50:null;
 quote.sma20=sma20;quote.sma50=sma50;quote.trend=sma20===null?'Недостаточно истории':quote.price>sma20&&(sma50===null||sma20>sma50)?'Выше SMA 20 · восходящий уклон':quote.price<sma20&&(sma50===null||sma20<sma50)?'Ниже SMA 20 · нисходящий уклон':'Смешанный сигнал';
 quote.error=null;quote.loadedAt=new Date();state.cny=quote;renderCnyRadar();return true;
}
function renderCnyRadar(){
 const q=state.cny;
 const change=Number(q?.change),valid=Number.isFinite(change),cls=valid?(change>0?'positive':change<0?'negative':'muted'):'muted';
 const price=q?.price?fmt(q.price,4)+' ₽':'—',move=valid?pct(change):'Изменение н/д';
 const stamp=q?.updated?'MOEX · '+q.updated:q?.loadedAt?'Обновлено '+q.loadedAt.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'Ожидание данных';
 const html='<div class="cny-radar-main"><div><small>CNY/RUB · ЮАНЬ К РУБЛЮ</small><b>'+price+'</b><span class="'+cls+'">'+move+'</span></div><div class="cny-radar-trend">'+(q?.trend||q?.error||'Загружаем котировку…')+'</div></div><div class="cny-radar-foot"><span>'+stamp+'</span><span>MOEX ISS · CETS</span></div>';
 ['cnyPulseCard','cnyRadarCard'].forEach(id=>{const el=$(id);if(el)el.innerHTML=html});
}
function renderMarketOverview(){const rows=state.all.shares||[];if(!rows.length)return;const valid=rows.filter(x=>x.change!==null&&Number.isFinite(x.change)),up=valid.filter(x=>x.change>0),down=valid.filter(x=>x.change<0),flat=valid.filter(x=>x.change===0),turn=rows.reduce((s,x)=>s+(Number(x.turnover)||0),0),avg=valid.length?valid.reduce((s,x)=>s+x.change,0)/valid.length:0,ratio=valid.length?Math.round(up.length/valid.length*100):0;const set=(id,v)=>{const el=$(id);if(el)el.textContent=v},setHTML=(id,v)=>{const el=$(id);if(el)el.innerHTML=v};set('breadthValue',ratio+'%');set('advancersCount',up.length.toLocaleString('ru-RU'));set('declinersCount',down.length.toLocaleString('ru-RU'));set('unchangedCount',flat.length.toLocaleString('ru-RU'));set('marketTurnover',money(turn));set('marketAvgChange',pct(avg));set('marketCoverage',valid.length.toLocaleString('ru-RU')+' / '+rows.length.toLocaleString('ru-RU'));set('overviewStamp',state.lastUpdate?'Обновлено '+state.lastUpdate.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'Ожидание данных');const donut=$('breadthDonut');if(donut)donut.style.background='conic-gradient(#15956e 0 '+(valid.length?up.length/valid.length*360:0)+'deg,#d05b62 '+(valid.length?up.length/valid.length*360:0)+'deg '+(valid.length?(up.length+down.length)/valid.length*360:0)+'deg,#dfe5ec 0 360deg)';set('breadthInsight',!valid.length?'Нет достаточного числа бумаг с изменением цены.':up.length>down.length?'Преобладают растущие бумаги: ширина рынка положительная.':down.length>up.length?'Снижение охватывает больше бумаг, чем рост.':'Рынок разделился почти поровну.');renderSessionLeaders();const groups=[['Нефть и газ',['GAZP','LKOH','ROSN','NVTK','TATN','SNGS']],['Финансы',['SBER','SBERP','VTBR','T','TCSG','MOEX','BSPB','SVCB']],['Металлы и добыча',['GMKN','NLMK','CHMF','MAGN','ALRS','PLZL','PHOR','RUAL']],['Потребительский сектор',['MGNT','FIVE','X5','OZON','BELU','MVID']],['Технологии и связь',['YDEX','YNDX','VKCO','MTSS','POSI','ASTR']]];const sectors=groups.map(([name,tickers])=>{const a=rows.filter(x=>tickers.includes(x.SECID)&&x.change!==null);return{name,a,avg:a.length?a.reduce((s,x)=>s+x.change,0)/a.length:null}}).filter(x=>x.a.length);setHTML('sectorGrid',sectors.length?sectors.map(x=>'<div class="sector-row"><span><b>'+x.name+'</b><small>'+x.a.length+' эмит.</small></span><strong class="'+(x.avg>=0?'positive':'negative')+'">'+pct(x.avg)+'</strong></div>').join(''):'<div class="overview-empty">Нет данных по группам.</div>');}
function filtered(){let q=$('searchInput').value.trim().toLowerCase(),f=$('changeFilter').value,sort=$('sortSelect').value;let a=[...state.all[state.market]];if(state.view==='watchlist')a=a.filter(x=>state.favorites.includes(x.SECID));if(q)a=a.filter(x=>(x.SECID+' '+(x.SHORTNAME||'')+' '+(x.SECNAME||'')).toLowerCase().includes(q));if(f==='up')a=a.filter(x=>x.change>0);if(f==='down')a=a.filter(x=>x.change<0);if(f==='volatile')a=a.filter(x=>Math.abs(x.change||0)>=2);a.sort((x,y)=>sort==='change'?(y.change||0)-(x.change||0):sort==='name'?String(x.SHORTNAME).localeCompare(String(y.SHORTNAME),'ru'):sort==='price'?(y.price||0)-(x.price||0):(y.turnover||0)-(x.turnover||0));return a}
function spark(){return '<span class="spark-na" title="Откройте карточку инструмента для реальной истории свечей">—</span>'}
function render(){const all=filtered(),shown=all.slice(0,state.visible);$('marketBody').innerHTML=shown.length?shown.map(x=>{let up=(x.change||0)>=0,fav=state.favorites.includes(x.SECID);return '<tr data-sec="'+clean(x.SECID)+'"><td><div class="instrument">'+issuerLogo(x)+'<span><b>'+clean(x.SECID)+'</b><small>'+clean(issuerName(x))+'</small></span></div></td><td>'+fmt(x.price,2)+'</td><td><span class="change-pill '+(up?'up':'down')+'">'+pct(x.change)+'</span></td><td>'+spark(x.SECID,up)+'</td><td>'+money(x.turnover)+'</td><td><button class="fav-btn '+(fav?'active':'')+'" data-fav="'+clean(x.SECID)+'" title="В избранное">'+(fav?'★':'☆')+'</button></td></tr>'}).join(''):'<tr><td colspan="6"><div class="empty-state">По заданным условиям инструменты не найдены.</div></td></tr>';
$('rowsInfo').textContent='Показано '+shown.length+' из '+all.length+' инструментов';$('loadMore').style.display=shown.length<all.length?'block':'none';$('favCount').textContent=state.favorites.length;$('watchCount').textContent=state.favorites.length;$('favCount').textContent=state.favorites.length;
document.querySelectorAll('tr[data-sec]').forEach(tr=>tr.addEventListener('click',e=>{if(e.target.closest('[data-fav]'))return;openDetail(tr.dataset.sec)}));document.querySelectorAll('[data-fav]').forEach(b=>b.onclick=e=>{e.stopPropagation();toggleFav(b.dataset.fav)});
renderMovers();if(state.market==='shares')renderMarketOverview()}
function renderMovers(){let a=[...(state.all.shares||[])].filter(x=>['1','2'].includes(String(x.SECTYPE||''))&&x.change!==null);let up=[...a].sort((x,y)=>y.change-x.change).slice(0,3),down=[...a].sort((x,y)=>x.change-y.change).slice(0,3),both=[...up,...down];$('moversList').innerHTML=both.length?both.map(x=>'<div class="mover"><div class="mover-instrument">'+issuerLogo(x,true)+'<span><b>'+clean(x.SECID)+'</b><small>'+clean(issuerName(x))+'</small></span></div><strong class="'+(x.change>=0?'positive':'negative')+'">'+pct(x.change)+'</strong></div>').join(''):'<div class="empty-state">Данные появятся после загрузки рынка.</div>'}
function toggleFav(id){state.favorites=state.favorites.includes(id)?state.favorites.filter(x=>x!==id):[...state.favorites,id];try{localStorage.setItem('idea-scanner-favs',JSON.stringify(state.favorites))}catch(e){}render();toast(state.favorites.includes(id)?id+' добавлен в избранное':id+' удалён из избранного')}
// Explicitly expose the market renderer for bootstrap and callbacks.
window.render=render;

// Public API used by bootstrap and other app modules.
window.loadMarket=loadMarket;
window.loadIndex=loadIndex;
