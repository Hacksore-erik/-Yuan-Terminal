'use strict';

function saveTrades(){try{localStorage.setItem('yuan-terminal-trades',JSON.stringify(state.trades));window.persistWorkspace?.();return true}catch(e){toast('Не удалось сохранить журнал: хранилище браузера недоступно');return false}}
function localDateValue(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function tradeDateLabel(v){if(!v)return'—';const p=String(v).slice(0,10).split('-');return p.length===3?p.reverse().join('.'):v}
function tradePnl(t){if(!Number.isFinite(Number(t.exit))||!Number.isFinite(Number(t.entry))||Number(t.entry)<=0)return null;return (Number(t.exit)-Number(t.entry))/Number(t.entry)*100*(t.direction==='short'?-1:1)}
function tradePnlRub(t){const p=tradePnl(t),q=Number(t.quantity);if(p===null||!Number.isFinite(q)||q<=0)return null;return (Number(t.exit)-Number(t.entry))*q*(t.direction==='short'?-1:1)}
function openTradeModal(mode,trade){
 const modal=$('tradeModal'),body=$('tradeModalBody');if(!modal||!body)return;
 const isClose=mode==='close',t=trade||{};
 $('tradeModalTitle').textContent=isClose?'Закрыть сделку':'Зафиксировать сделку';
 body.innerHTML=isClose?
 '<div class="trade-form-context"><b>'+clean(t.ticker)+' · '+(t.direction==='short'?'SHORT':'LONG')+'</b><span>Вход '+fmt(t.entry,2)+' ₽ · '+tradeDateLabel(t.entryDate)+'</span></div><form id="tradeEntryForm" class="trade-form"><label>Цена выхода, ₽<input name="exit" type="number" step="0.0001" min="0.0001" required placeholder="Цена закрытия"></label><label>Дата закрытия<input name="exitDate" type="date" value="'+localDateValue()+'" required></label><div class="trade-form-actions"><button type="button" class="secondary-btn" data-close-trade-modal>Отмена</button><button type="submit" class="primary-btn">Закрыть сделку</button></div></form>'
 :
 '<div class="trade-form-context"><b>'+clean(t.SECID||t.ticker)+' · '+(t.status==='short'||t.direction==='short'?'SHORT':'LONG')+'</b><span>'+clean(t.name||'')+' · '+clean(t.modelLabel||'Сигнал сканера')+'</span></div><form id="tradeEntryForm" class="trade-form"><label>Цена входа, ₽<input name="entry" type="number" step="0.0001" min="0.0001" value="'+Number(t.entry||t.last||0)+'" required></label><label>Дата входа<input name="entryDate" type="date" value="'+localDateValue()+'" required></label><label>Количество акций, шт. <small>Необязательно, для расчёта результата в рублях</small><input name="quantity" type="number" step="1" min="1" placeholder="Например, 100"></label><div class="trade-form-actions"><button type="button" class="secondary-btn" data-close-trade-modal>Отмена</button><button type="submit" class="primary-btn">Сохранить сделку</button></div></form>';
 modal.dataset.mode=mode;modal.dataset.tradeId=isClose?String(t.id):'';modal.dataset.payload=isClose?'':JSON.stringify(t);modal.classList.remove('hidden');document.body.classList.add('trade-modal-open');
 const form=$('tradeEntryForm');form.onsubmit=e=>{e.preventDefault();const fd=new FormData(form);
 if(isClose){const current=state.trades.find(x=>String(x.id)===modal.dataset.tradeId);if(!current)return;const exit=Number(fd.get('exit'));if(!Number.isFinite(exit)||exit<=0){toast('Укажи корректную цену выхода');return}current.exit=exit;current.exitDate=String(fd.get('exitDate')||localDateValue());current.status='closed';current.closedAt=new Date().toISOString();saveTrades();closeTradeModal();renderTrades();toast('Сделка '+current.ticker+' закрыта')}
 else{const snap=JSON.parse(modal.dataset.payload||'{}'),entry=Number(fd.get('entry')),quantity=Number(fd.get('quantity'));if(!Number.isFinite(entry)||entry<=0){toast('Укажи корректную цену входа');return}const item={id:Date.now()+'-'+Math.random().toString(36).slice(2,8),ticker:String(snap.SECID||snap.ticker||''),name:String(snap.name||''),direction:snap.status==='short'||snap.direction==='short'?'short':'long',entry,entryDate:String(fd.get('entryDate')||localDateValue()),quantity:Number.isFinite(quantity)&&quantity>0?quantity:null,status:'open',exit:null,exitDate:null,qualityScore:Number(snap.qualityScore)||null,stop:Number(snap.stop)>0?Number((entry*(1+(snap.status==='short'?1:-1)*Math.abs(Number(snap.stop)-Number(snap.entry||snap.last||entry))/Number(snap.entry||snap.last||entry))).toFixed(6)):null,target:Number(snap.target)>0?Number((entry*(1+(snap.status==='short'?-1:1)*Math.abs(Number(snap.target)-Number(snap.entry||snap.last||entry))/Number(snap.entry||snap.last||entry))).toFixed(6)):null,modelLabel:String(snap.modelLabel||''),reasons:Array.isArray(snap.reasons)?snap.reasons.slice(0,4):[],createdAt:new Date().toISOString()};state.trades.unshift(item);saveTrades();closeTradeModal();renderTrades();toast('Сделка '+item.ticker+' добавлена в журнал')}
 };
}
let tradeMonitorBusy=false;
async function monitorOpenTrades(){
 if(tradeMonitorBusy||document.hidden)return;
 const open=state.trades.filter(t=>t.status==='open'&&Number(t.entry)>0&&(Number(t.stop)>0||Number(t.target)>0));
 if(!open.length)return;
 tradeMonitorBusy=true;let changed=false,attempted=false;
 try{
  const ids=[...new Set(open.map(t=>t.ticker))];
  for(let i=0;i<ids.length;i+=4){
   const batch=ids.slice(i,i+4);
   const results=await Promise.allSettled(batch.map(async id=>{
    const url=API+'/engines/stock/markets/shares/boards/TQBR/securities/'+encodeURIComponent(id)+'.json?iss.meta=off&iss.only=marketdata&marketdata.columns=SECID,LAST,MARKETPRICE,OPEN,HIGH,LOW,TRADEDATE,TIME,UPDATETIME,SYSTIME';
    const j=await getJSON(url,12000),row=tableRows(j.marketdata).find(x=>x.SECID===id);
    if(!row)throw Error('MOEX не вернула индивидуальную котировку '+id);
    const raw=row.LAST??row.MARKETPRICE,price=raw===null||raw===undefined||raw===''?NaN:Number(raw);
    if(!Number.isFinite(price)||price<=0)throw Error('MOEX не вернула корректную цену '+id);
    const snapshot=(state.all?.shares||[]).find(x=>x.SECID===id);
    let tradeDate=String(row.TRADEDATE||snapshot?.TRADEDATE||'').slice(0,10);
    const timeValue=String(row.TIME||row.UPDATETIME||row.SYSTIME||'').trim();
    if(!/^\d{4}-\d{2}-\d{2}$/.test(tradeDate)){
     const from=new Date(Date.now()-10*86400000).toISOString().slice(0,10);
     const cj=await getJSON(API+'/engines/stock/markets/shares/boards/TQBR/securities/'+encodeURIComponent(id)+'/candles.json?from='+from+'&till='+localDateValue()+'&interval=24&iss.meta=off&limit=30',12000);
     const candles=tableRows(cj.candles).sort((a,b)=>String(a.begin||'').localeCompare(String(b.begin||'')));
     tradeDate=String(candles.at(-1)?.begin||'').slice(0,10);
    }
    const freshness=quoteFreshness({...row,TRADEDATE:tradeDate,TIME:timeValue,price},state.stockCalendar||null);
    if(freshness.stale)throw Error('Котировка '+id+' отклонена: '+freshness.reason);
    return{id,price,tradeDate,quoteTime:timeValue||freshness.time,quoteAge:freshness.age};
   }));
   attempted=true;
   for(let n=0;n<results.length;n++){
    const result=results[n],id=batch[n];
    if(result.status!=='fulfilled'){
     const reason=result.reason?.message||'Не удалось получить свежую котировку';
     for(const t of open.filter(x=>x.ticker===id&&x.status==='open')){t.lastQuoteError=reason;t.lastQuoteAttemptAt=new Date().toISOString()}
     console.warn('Trade quote '+id+':',reason);changed=true;continue;
    }
    const {price,tradeDate,quoteTime,quoteAge}=result.value;
    for(const t of open.filter(x=>x.ticker===id&&x.status==='open')){
     t.lastPrice=price;t.lastPriceAt=new Date().toISOString();t.lastTradeDate=tradeDate;t.lastQuoteTime=quoteTime;t.lastQuoteAge=quoteAge;t.lastQuoteError=null;t.lastQuoteAttemptAt=t.lastPriceAt;
     const stopHit=Number(t.stop)>0&&(t.direction==='short'?price>=Number(t.stop):price<=Number(t.stop));
     const targetHit=Number(t.target)>0&&(t.direction==='short'?price<=Number(t.target):price>=Number(t.target));
     if(!stopHit&&!targetHit)continue;
     t.status='closed';t.exit=price;t.exitDate=moscowDate();t.closedAt=new Date().toISOString();t.closeReason=stopHit?'stop':'target';t.closeSource='MOEX auto';changed=true;
    }
    changed=true;
   }
  }
  if(changed||attempted){saveTrades();renderTrades()}
  if(changed){const recent=state.trades.filter(t=>t.status==='closed'&&t.closeSource==='MOEX auto'&&Date.now()-Date.parse(t.closedAt||0)<15000);recent.forEach(t=>toast(t.ticker+' автоматически закрыта: '+(t.closeReason==='stop'?'стоп-лосс':'тейк-профит')))}
 }catch(e){console.warn('Trade monitor:',e)}
 finally{tradeMonitorBusy=false}
}
function closeTradeModal(){const modal=$('tradeModal');if(modal)modal.classList.add('hidden');document.body.classList.remove('trade-modal-open')}
function tradeRMultiple(t){
 const risk=Math.abs(Number(t.entry)-Number(t.stop));
 const pnl=tradePnl(t);
 if(pnl===null||!Number.isFinite(risk)||risk<=0)return null;
 const move=(Number(t.exit)-Number(t.entry))*(t.direction==='short'?-1:1);
 return move/risk;
}
function journalCsv(){
 const rows=[['Тикер','Компания','Направление','Статус','Дата входа','Цена входа','Количество','Стоп','Цель','Дата выхода','Цена выхода','Результат %','Результат ₽','R','Причина закрытия','Модель']];
 state.trades.forEach(t=>rows.push([t.ticker,t.name,t.direction==='short'?'SHORT':'LONG',t.status, t.entryDate,t.entry,t.quantity??'',t.stop??'',t.target??'',t.exitDate??'',t.exit??'',tradePnl(t)??'',tradePnlRub(t)??'',tradeRMultiple(t)??'',t.closeReason||'',t.modelLabel||'']));
 const csv='\\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\\r\\n');
 const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='yuan-terminal-trades-'+localDateValue()+'.csv';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
}
function renderTrades(){
 const closed=state.trades.filter(x=>x.status==='closed'&&tradePnl(x)!==null),open=state.trades.filter(x=>x.status==='open');
 const wins=closed.filter(x=>tradePnl(x)>0),losses=closed.filter(x=>tradePnl(x)<0),flat=closed.filter(x=>tradePnl(x)===0);
 const winRate=closed.length?wins.length/closed.length*100:null,avg=closed.length?closed.reduce((s,x)=>s+tradePnl(x),0)/closed.length:null;
 const rubTrades=closed.filter(x=>tradePnlRub(x)!==null),rub=rubTrades.reduce((s,x)=>s+tradePnlRub(x),0);
 const avgWin=wins.length?wins.reduce((s,x)=>s+tradePnl(x),0)/wins.length:null,avgLoss=losses.length?losses.reduce((s,x)=>s+tradePnl(x),0)/losses.length:null;
 const grossWin=wins.reduce((s,x)=>s+tradePnl(x),0),grossLoss=Math.abs(losses.reduce((s,x)=>s+tradePnl(x),0));
 const pf=grossLoss>0?grossWin/grossLoss:(grossWin>0?Infinity:null);
 const long=closed.filter(x=>x.direction!=='short'),short=closed.filter(x=>x.direction==='short');
 const sideStats=a=>a.length?((a.filter(x=>tradePnl(x)>0).length/a.length*100).toFixed(0)+'% · '+a.length+' сделок'):'Нет сделок';
 const ordered=[...closed].sort((a,b)=>String(a.exitDate||a.closedAt||'').localeCompare(String(b.exitDate||b.closedAt||'')));
 let equity=1,peak=1,maxDd=0;ordered.forEach(t=>{equity*=1+tradePnl(t)/100;peak=Math.max(peak,equity);maxDd=Math.max(maxDd,(peak-equity)/peak*100)});
 const stat=(label,value,sub)=>'<article class="journal-stat"><small>'+label+'</small><b>'+value+'</b><span>'+sub+'</span></article>';
 $('journalStats').innerHTML=
 stat('WIN RATE',winRate===null?'—':winRate.toFixed(1).replace('.',',')+'%',closed.length+' закрытых сделок')+
 stat('PROFIT FACTOR',pf===null?'—':pf===Infinity?'∞':pf.toFixed(2).replace('.',','),'Сумма плюсов / сумма минусов')+
 stat('СРЕДНИЙ РЕЗУЛЬТАТ',avg===null?'—':(avg>0?'+':'')+avg.toFixed(2).replace('.',',')+'%','На одну закрытую сделку')+
 stat('РЕЗУЛЬТАТ В ₽',rubTrades.length?(rub>0?'+':'')+rub.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽':'—',rubTrades.length+' сделок с указанным количеством')+
 stat('СРЕДНЯЯ ПРИБЫЛЬ',avgWin===null?'—':'+'+avgWin.toFixed(2).replace('.',',')+'%','По прибыльным сделкам')+
 stat('СРЕДНИЙ УБЫТОК',avgLoss===null?'—':avgLoss.toFixed(2).replace('.',',')+'%','По убыточным сделкам')+
 stat('LONG / SHORT',long.length+' / '+short.length,'LONG: '+sideStats(long)+' · SHORT: '+sideStats(short))+
 stat('МАКС. ПРОСАДКА',closed.length?maxDd.toFixed(2).replace('.',',')+'%':'—','Модельная серия равновесных сделок');
 $('journalCount').textContent=state.trades.length+' записей · '+open.length+' открытых · '+closed.length+' закрытых';
 $('tradeNavCount').textContent=String(open.length);
 const filter=$('journalFilter')?.value||'all',direction=$('journalDirection')?.value||'all',sort=$('journalSort')?.value||'date',query=($('journalSearch')?.value||'').trim().toLowerCase();
 let list=state.trades.filter(x=>(filter==='all'||x.status===filter)&&(direction==='all'||x.direction===direction)&&(!query||String(x.ticker+' '+(x.name||'')).toLowerCase().includes(query)));
 list.sort((a,b)=>sort==='result'?(tradePnl(b)??-Infinity)-(tradePnl(a)??-Infinity):sort==='ticker'?String(a.ticker).localeCompare(String(b.ticker),'ru'):String(b.entryDate||b.createdAt||'').localeCompare(String(a.entryDate||a.createdAt||'')));
 $('journalList').innerHTML=list.length?list.map(t=>{
  const p=tradePnl(t),r=tradePnlRub(t),rm=tradeRMultiple(t),isOpen=t.status==='open',dir=t.direction==='short'?'SHORT':'LONG',sign=p>0?'+':'',livePrice=isOpen&&Number(t.lastPrice)>0?Number(t.lastPrice):null,livePct=livePrice!==null?(livePrice-Number(t.entry))/Number(t.entry)*100*(t.direction==='short'?-1:1):null,liveRub=livePrice!==null&&Number(t.quantity)>0?(livePrice-Number(t.entry))*Number(t.quantity)*(t.direction==='short'?-1:1):null,stopDistance=livePrice!==null&&Number(t.stop)>0?(livePrice-Number(t.stop))*(t.direction==='short'?-1:1):null;
  const entry=Number(t.entry),stop=Number(t.stop),target=Number(t.target),current=livePrice??entry;
  const low=Math.min(entry,stop>0?stop:entry,target>0?target:entry),high=Math.max(entry,stop>0?stop:entry,target>0?target:entry),span=Math.max(high-low,Math.abs(entry)*0.001);
  const marker=Math.max(3,Math.min(97,(current-low)/span*100));
  const entryMark=Math.max(3,Math.min(97,(entry-low)/span*100)),stopMark=Math.max(3,Math.min(97,(stop-low)/span*100)),targetMark=Math.max(3,Math.min(97,(target-low)/span*100));
  const logo=typeof issuerLogo==='function'?issuerLogo({SECID:t.ticker,companyName:t.name||t.ticker},true):'<span class="issuer-logo-fallback">'+clean(String(t.ticker||'').slice(0,2))+'</span>';
  const pnlClass=(livePct??p)>0?'positive':(livePct??p)<0?'negative':'';
  const quoteLabel=livePrice!==null?'Котировка MOEX обновлена':'Нет свежей котировки';
  const chart='<div class="journal-level-visual"><div class="journal-level-labels"><span>СТОП <b>'+fmt(t.stop,2)+' ₽</b></span><span>ВХОД <b>'+fmt(t.entry,2)+' ₽</b></span><span>ЦЕЛЬ <b>'+fmt(t.target,2)+' ₽</b></span></div><div class="journal-level-track"><i class="journal-level-stop" style="left:'+stopMark+'%"></i><i class="journal-level-entry" style="left:'+entryMark+'%"></i><i class="journal-level-target" style="left:'+targetMark+'%"></i><i class="journal-level-current" style="left:'+marker+'%"></i></div><div class="journal-level-caption"><span>Текущая позиция относительно уровней</span><b>'+fmt(current,2)+' ₽</b></div></div>';
  return '<article class="journal-trade-card '+(isOpen?'is-open':'is-closed')+' '+(t.direction==='short'?'short':'long')+'"><div class="journal-card-top"><div class="journal-issuer">'+logo+'<div class="journal-issuer-copy"><div class="journal-trade-title"><b>'+clean(t.ticker)+'</b><span class="trade-direction '+t.direction+'">'+dir+'</span><span class="trade-state '+(isOpen?'open':'closed')+'">'+(isOpen?'В РАБОТЕ':'ЗАКРЫТА')+'</span></div><small>'+clean(t.name||'')+' · '+tradeDateLabel(t.entryDate)+'</small></div></div><div class="journal-card-result '+(isOpen?'live':pnlClass)+'"><small>'+(isOpen?'ТЕКУЩИЙ РЕЗУЛЬТАТ':'ИТОГ СДЕЛКИ')+'</small><b>'+(isOpen?(livePct===null?'—':(livePct>0?'+':'')+livePct.toFixed(2).replace('.',',')+'%'):(sign+p.toFixed(2).replace('.',',')+'%'))+'</b>'+(isOpen&&liveRub!==null?'<span>'+(liveRub>0?'+':'')+liveRub.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽</span>':(!isOpen&&r!==null?'<span>'+(r>0?'+':'')+r.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽</span>':''))+'</div></div><div class="journal-card-metrics"><div><small>ВХОД</small><b>'+fmt(t.entry,2)+' ₽</b></div><div><small>'+(isOpen?'ТЕКУЩАЯ':'ВЫХОД')+'</small><b>'+(isOpen?(livePrice!==null?fmt(livePrice,2)+' ₽':'Ожидание'):fmt(t.exit,2)+' ₽')+'</b></div><div><small>'+(isOpen?'ДО СТОПА':'ДАТА ВЫХОДА')+'</small><b>'+(isOpen?(stopDistance!==null?Math.max(0,stopDistance).toFixed(2).replace('.',',')+' ₽':'—'):tradeDateLabel(t.exitDate))+'</b></div><div><small>ОБЪЁМ</small><b>'+(t.quantity?Number(t.quantity).toLocaleString('ru-RU')+' шт.':'—')+'</b></div></div>'+(isOpen?chart:'<div class="journal-closed-summary"><span class="journal-outcome-icon">'+(p>0?'↗':p<0?'↘':'—')+'</span><span>'+(t.closeReason?'Автоматическое закрытие · '+(t.closeReason==='stop'?'стоп-лосс':'тейк-профит'):'Закрыта вручную')+'</span>'+(rm!==null?'<b>'+((rm>0?'+':'')+rm.toFixed(2).replace('.',',')+'R')+'</b>':'')+'</div>')+(isOpen?'<div class="journal-quote-status '+(livePrice!==null?'fresh':'stale')+'"><i></i><span>'+quoteLabel+(livePrice===null?(t.lastQuoteError?' · '+clean(t.lastQuoteError):' · ожидаем обновление'):' · '+(t.lastQuoteTime||'время не указано'))+'</span><span class="journal-quote-change '+pnlClass+'">'+(livePct===null?'—':(livePct>0?'+':'')+livePct.toFixed(2).replace('.',',')+'% к идее')+'</span></div>':'')+(t.modelLabel?'<div class="journal-trade-model">'+clean(t.modelLabel)+(t.qualityScore?' · рейтинг '+t.qualityScore+'/100':'')+'</div>':'')+'<div class="journal-card-actions">'+(isOpen?'<button class="primary-btn" data-close-trade="'+clean(t.id)+'">Закрыть сделку</button>':'<button class="secondary-btn" data-delete-trade="'+clean(t.id)+'">Удалить запись</button>')+'</div></article>';
 }).join(''):'<div class="empty-state">'+(state.trades.length?'По заданным фильтрам сделок нет.':'Пока нет сделок. Нажми «＋ Сделка» в карточке сигнала, чтобы зафиксировать вход.')+'</div>';
 document.querySelectorAll('[data-close-trade]').forEach(b=>b.onclick=()=>{const t=state.trades.find(x=>String(x.id)===b.dataset.closeTrade);if(t)openTradeModal('close',t)});
 document.querySelectorAll('[data-delete-trade]').forEach(b=>b.onclick=()=>{const id=b.dataset.deleteTrade;state.trades=state.trades.filter(x=>String(x.id)!==id);saveTrades();renderTrades();toast('Запись удалена')});
 const exp=$('journalExport');if(exp)exp.onclick=journalCsv;
}
function setMarket(m){state.market=m;state.visible=25;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.market===m));$('tableTitle').textContent=m==='shares'?'Лидеры рынка':m==='bonds'?'Облигации в торгах':'Фьючерсы';$('tableSubtitle').textContent=config[m].subtitle;if(!state.all[m].length)loadMarket(m);else window.render()}
function setView(v){const pageMap={overview:'index.html',shares:'shares.html',bonds:'bonds.html',futures:'futures.html',scanner:'scanner.html',trades:'journal.html',watchlist:'watchlist.html'};const target=pageMap[v];if(target&&location.pathname.split('/').pop()!==target){location.href='./'+target;return}state.view=v;document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===v));$('pageName').textContent=({overview:'Обзор рынка',shares:'Акции',bonds:'Облигации',futures:'Фьючерсы',scanner:'Сканер сигналов',watchlist:'Избранное',trades:'Журнал сделок'})[v]||'Обзор рынка';$('scannerSection').classList.toggle('hidden',v!=='scanner');$('tradesSection').classList.toggle('hidden',v!=='trades');$('detailSection').classList.add('hidden');$('marketTabs').closest('.toolbar').classList.toggle('hidden',v==='scanner'||v==='trades');$('filterPanel').classList.add('hidden');$('marketLayout').classList.toggle('hidden',v==='scanner'||v==='research'||v==='trades');$('statsGrid').classList.toggle('hidden',v==='scanner'||v==='research'||v==='trades');$('overviewDashboard').classList.toggle('hidden',v!=='overview');if(v==='overview')setMarket('shares');if(v==='shares')setMarket('shares');if(v==='bonds')setMarket('bonds');if(v==='futures')setMarket('futures');if(v==='watchlist'){state.market='shares';document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.market==='shares'));$('tableTitle').textContent='Избранные инструменты';$('tableSubtitle').textContent='Ваш список наблюдения · MOEX';render();$('marketBody').closest('.market-panel').classList.remove('hidden')}if(v==='scanner')$('scannerSection').scrollIntoView({behavior:'smooth',block:'start'});if(v==='trades')renderTrades();$('sidebar').classList.remove('open')}
window.renderTrades=renderTrades;
