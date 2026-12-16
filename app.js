(()=>{'use strict';
window.__ideaScannerReady=false;
const API='https://iss.moex.com/iss', $=id=>document.getElementById(id);
function loadFavorites(){try{const v=JSON.parse(localStorage.getItem('idea-scanner-favs')||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]}catch(e){return []}}
const scannerDefaults={universe:60,minCandles:50,maxHistoryAge:7};
function loadScannerSettings(){try{return{...scannerDefaults,...JSON.parse(localStorage.getItem('idea-scanner-settings')||'{}')}}catch(e){return{...scannerDefaults}}}
const scannerSettings=loadScannerSettings();
function saveScannerSettings(){scannerSettings.universe=Number($('scannerUniverse').value);scannerSettings.minCandles=Number($('scannerMinCandles').value);scannerSettings.maxHistoryAge=Number($('scannerMaxAge').value);try{localStorage.setItem('idea-scanner-settings',JSON.stringify(scannerSettings))}catch(e){}const note=$('scannerSettingsNote');if(note)note.textContent='Настройки сохранены на этом устройстве';}
function resetScannerSettings(){Object.assign(scannerSettings,scannerDefaults);$('scannerUniverse').value=scannerSettings.universe;$('scannerMinCandles').value=scannerSettings.minCandles;$('scannerMaxAge').value=scannerSettings.maxHistoryAge;saveScannerSettings();toast('Настройки сканера сброшены');}
const state={market:'shares',view:'overview',all:{shares:[],bonds:[],futures:[]},visible:25,favorites:loadFavorites(),selected:null,signals:[],trades:loadTrades(),candles:[],candleRequestId:0,lastUpdate:null,chartRange:'3M',showSMA20:true,showSMA50:true,liveBusy:false,indexCandles:[],indexQuote:null,marketStats:null,indexMembers:[],sectorConstituents:null,sectorLoadPromise:null,loadingMarkets:{}};
const config={shares:{title:'Акции',board:'TQBR',path:'/engines/stock/markets/shares/boards/TQBR/securities.json',subtitle:'Акции основного режима торгов · TQBR'},bonds:{title:'Облигации',board:'',path:'/engines/stock/markets/bonds/securities.json',subtitle:'Облигации фондового рынка Московской биржи'},futures:{title:'Фьючерсы',board:'',path:'/engines/futures/markets/forts/securities.json',subtitle:'Срочный рынок Московской биржи · FORTS'}};

const issuerNames={SBER:'Сбербанк',SBERP:'Сбербанк (привилегированные)',GAZP:'Газпром',LKOH:'ЛУКОЙЛ',ROSN:'Роснефть',NVTK:'НОВАТЭК',GMKN:'Норильский никель',YDEX:'Яндекс',YNDX:'Яндекс',T:'Т-Технологии',TCSG:'Т-Технологии',VTBR:'Банк ВТБ',ALRS:'АЛРОСА',NLMK:'НЛМК',CHMF:'Северсталь',MAGN:'ММК',MTSS:'МТС',MGNT:'Магнит',FIVE:'X5 Group',X5:'X5 Group',OZON:'Ozon',HEAD:'HeadHunter',POSI:'Группа Позитив',ASTR:'Группа Астра',SVCB:'Совкомбанк',MOEX:'Московская биржа',AFLT:'Аэрофлот',IRAO:'Интер РАО',HYDR:'РусГидро',FEES:'Россети',TRNFP:'Транснефть — привилегированные',TATN:'Татнефть',TATNP:'Татнефть — привилегированные',SNGS:'Сургутнефтегаз',SNGSP:'Сургутнефтегаз — привилегированные',PHOR:'ФосАгро',PIKK:'ПИК',ETLN:'Эталон',SGZH:'Сегежа',RUAL:'РУСАЛ',ENPG:'Эн+ Групп',BSPB:'Банк Санкт-Петербург',BSPBP:'Банк Санкт-Петербург — привилегированные',CBOM:'Московский кредитный банк',RENI:'Ренессанс Страхование',SPBE:'СПБ Биржа',VKCO:'ВК',MAIL:'ВК',FIXP:'Fix Price',BELU:'Новабев Групп',ABIO:'Артген биотех',MVID:'М.Видео',DELI:'Делимобиль',WUSH:'Whoosh',LEAS:'Европлан',SMLT:'Самолёт',CARM:'КарМани',GEMC:'Юнайтед Медикал Груп'};
const issuerLogoDomains={
 SBER:'sber.ru',SBERP:'sber.ru',GAZP:'gazprom.ru',LKOH:'lukoil.ru',ROSN:'rosneft.ru',NVTK:'novatek.ru',GMKN:'nornickel.com',YDEX:'yandex.ru',YNDX:'yandex.ru',T:'tbank.ru',TCSG:'tbank.ru',VTBR:'vtb.ru',ALRS:'alrosa.ru',NLMK:'nlmk.com',CHMF:'severstal.com',MAGN:'mmk.ru',MTSS:'mts.ru',MGNT:'magnit.com',FIVE:'x5.ru',X5:'x5.ru',OZON:'ozon.ru',HEAD:'hh.ru',POSI:'ptsecurity.com',ASTR:'astralinux.ru',SVCB:'sovcombank.ru',MOEX:'moex.com',AFLT:'aeroflot.ru',IRAO:'interrao.ru',HYDR:'rushydro.ru',FEES:'rosseti.ru',TRNFP:'transneft.ru',TATN:'tatneft.ru',TATNP:'tatneft.ru',SNGS:'surgutneftegas.ru',SNGSP:'surgutneftegas.ru',PHOR:'phosagro.ru',PIKK:'pik.ru',ETLN:'etalongroup.com',SGZH:'segezha-group.com',RUAL:'rusal.ru',ENPG:'enplusgroup.com',BSPB:'bspb.ru',BSPBP:'bspb.ru',CBOM:'mkb.ru',RENI:'renins.ru',SPBE:'spbexchange.ru',VKCO:'vk.company',MAIL:'vk.company',FIXP:'fix-price.com',BELU:'novabev.com',ABIO:'artgen.ru',MVID:'mvideo.ru',DELI:'delimobil.ru',WUSH:'whoosh-bike.ru',LEAS:'europlan.ru',SMLT:'samolet.ru',CARM:'karmani.ru',GEMC:'gemc.ru',PLZL:'polyus.com',FLOT:'sovcomflot.ru',RNFT:'rusneft.ru',LSRG:'lsr.ru',SFIN:'sfi.ru',SELG:'seligdar.ru',BANEP:'bashneft.ru',BANE:'bashneft.ru',AKRN:'acron.ru',MTLR:'mechel.ru',MTLRP:'mechel.ru',UGLD:'ugold.ru',TRMK:'trmk.ru',UWGN:'unitedwagon.ru',SOFL:'softline.ru',DIAS:'diasoft.ru',DATA:'arenadata.tech',RASP:'raspadskaya.com',NMTP:'nmtp.info',MSNG:'mosenergo.ru',TGKA:'tgc-1.ru',TGKN:'tgc-14.ru',PRMD:'promomed.ru',MDMG:'mdmedical.ru',GCHE:'cherkizovo-group.com',OKEY:'okmarket.ru',VSEH:'vseinstrumenti.ru',ABRD:'abraudurso.ru',AQUA:'inarctica.com',APTK:'apteka.ru',CNRU:'cian.ru',ELFV:'el5-energo.ru',FESH:'fesco.ru',KMAZ:'kamaz.ru',KZOS:'kazanorgsintez.ru',LENT:'lenta.com',NKHP:'nkhp.ru',RTKM:'rt.ru',RTKMP:'rt.ru',SIBN:'gazprom-neft.ru',TTLK:'t2.ru',UNAC:'uacrussia.ru',VSMO:'vsmpo.ru',YAKG:'yakutskenergo.ru',RBCM:'rbc.ru',OGKB:'ogk2.ru',SARE:'saratovenergo.ru',MSTT:'mostotrest.ru',NKNCP:'nknh.ru',MRKC:'rosseti.ru',MRKP:'rosseti.ru',MRKV:'rosseti.ru',MRKY:'rosseti.ru',TGKB:'tgc-2.ru',TGKF:'tgc-5.ru',TGKS:'tgc-6.ru',MSRS:'rosseti.ru',LSNG:'lenenergo.ru',LSNGP:'lenenergo.ru',SVAV:'siloviemashiny.ru',PRMD:'promomed.ru'
};
function issuerLogo(x,small=false){
 const ticker=String(x.SECID||'').toUpperCase(),domain=issuerLogoDomains[ticker],size=small?' small':'';
 const initials=(ticker.length>4?ticker.slice(0,3):ticker.slice(0,2))||'•';
 const fallback='<span class="issuer-logo-fallback">'+clean(initials)+'</span>';
 if(ticker==='FIXP'||ticker==='FIXR'){
  const mark='<svg class="fix-price-mark" viewBox="0 0 64 64" role="img" aria-label="Fix Price"><circle cx="32" cy="32" r="29" fill="#0f4193"/><circle cx="32" cy="32" r="23" fill="none" stroke="#8ec30f" stroke-width="3"/><path d="M43 17H23c-5 0-8 3-8 8v22h9V35h16v-8H24v-2h19z" fill="#fff"/><circle cx="43" cy="46" r="3" fill="#8ec30f"/></svg>';
  return '<span class="issuer-logo'+size+' fix-price-logo" title="Fix Price" aria-label="Логотип Fix Price">'+mark+'</span>';
 }
 const google=domain?'https://www.google.com/s2/favicons?domain_url='+encodeURIComponent('https://'+domain)+'&sz=128':'';
 const ddg=domain?'https://icons.duckduckgo.com/ip3/'+encodeURIComponent(domain)+'.ico':'';
 const image=google?'<img src="'+google+'" data-fallbacks="'+clean(ddg)+'" alt="'+clean(issuerName(x))+'" loading="eager" decoding="async" referrerpolicy="no-referrer" onerror="if(this.dataset.fallbacks){this.src=this.dataset.fallbacks;this.dataset.fallbacks=\'\'}else{this.remove()}">':'';
 return '<span class="issuer-logo'+size+'" title="'+clean(issuerName(x))+'" aria-label="Логотип '+clean(issuerName(x))+'">'+fallback+image+'</span>';
}
function isFundInstrument(x){
 const text=[x.SECID,x.SHORTNAME,x.SECNAME,x.companyName].filter(Boolean).join(' ');
 return /БПИФ|ПАЕВОГО?\s+ИНВЕСТИЦИОННОГО\s+ФОНД|ИНВЕСТИЦИОННЫЙ\s+ФОНД|EXCHANGE[ -]?TRADED\s+FUND|\bETF\b/i.test(text);
}
const nameCache={};
function issuerName(x){return x.companyName||issuerNames[x.SECID]||(x.SECNAME&&x.SECNAME!==x.SECID?x.SECNAME:null)||(x.SHORTNAME&&x.SHORTNAME!==x.SECID?x.SHORTNAME:null)||x.SECID}
async function resolveNames(rows){const todo=rows.filter(x=>(!x.SHORTNAME||x.SHORTNAME===x.SECID||!x.SECNAME||x.SECNAME===x.SECID)&&!nameCache[x.SECID]).slice(0,100);for(let i=0;i<todo.length;i+=6){await Promise.all(todo.slice(i,i+6).map(async x=>{try{const j=await getJSON(API+'/securities/'+encodeURIComponent(x.SECID)+'.json?iss.meta=off&iss.only=description&description.columns=name,title,value');const d=tableRows(j.description);const vals=Object.fromEntries(d.map(z=>[String(z.name||'').toUpperCase(),z.value]));nameCache[x.SECID]=vals.FULLNAME||vals.SECNAME||vals.SHORTNAME||vals.NAME||vals.LATNAME||issuerNames[x.SECID]||null;if(nameCache[x.SECID])x.companyName=nameCache[x.SECID]}catch(e){nameCache[x.SECID]=null}}))}render()}

const fmt=(n,d=2)=>Number.isFinite(+n)?(+n).toLocaleString('ru-RU',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const pct=n=>(Number(n)>0?'+':'')+fmt(n,2)+'%';
const money=n=>Number.isFinite(+n)?(+n).toLocaleString('ru-RU',{notation:'compact',maximumFractionDigits:1})+' ₽':'—';
const clean=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').classList.remove('show'),2500)}
async function getJSON(url,timeout=15000){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);try{const r=await fetch(url,{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}catch(e){if(e.name==='AbortError')throw Error('Превышено время ожидания ответа MOEX ('+Math.round(timeout/1000)+' сек.)');throw e}finally{clearTimeout(timer)}}
function tableRows(block){const cols=block?.columns||[],rows=block?.data||[];return rows.map(row=>Object.fromEntries(cols.map((c,i)=>[c,row[i]])))}
async function loadMarket(market,reset=true){
 if(state.loadingMarkets[market])return;
 state.loadingMarkets[market]=true;
 const c=config[market],hadData=state.all[market].length>0;
 if(state.market===market&&!hadData)$('marketBody').innerHTML='<tr><td colspan="6"><div class="loading"><span class="spinner"></span> Получаем данные Московской биржи…</div></td></tr>';
 try{
  let sec=[],md=[],offset=0,pageSize=1000;
  while(offset<5000){
   const url=API+c.path+'?iss.meta=off&iss.only=securities,marketdata&securities.columns=SECID,SHORTNAME,SECNAME,PREVPRICE,LOTSIZE,INSTRID,SECTYPE&marketdata.columns=SECID,LAST,OPEN,LOW,HIGH,VALTODAY,VOLTODAY,NUMTRADES,LASTCHANGEPRCNT,UPDATETIME,TIME,TRADEDATE,SYSTIME,MARKETPRICE&limit='+pageSize+'&start='+offset;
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
   const marketLast=m.LAST===null||m.LAST===undefined||m.LAST===''?NaN:Number(m.LAST),marketChange=m.LASTCHANGEPRCNT===null||m.LASTCHANGEPRCNT===undefined||m.LASTCHANGEPRCNT===''?NaN:Number(m.LASTCHANGEPRCNT);return{...s,...m,price:Number.isFinite(last)?last:null,change:Number.isFinite(change)?change:null,marketLast:Number.isFinite(marketLast)&&marketLast>0?marketLast:null,marketChange:Number.isFinite(marketChange)?marketChange:null,turnover:Number(m.VALTODAY)||0,volumeToday:Number(m.VOLTODAY)||0};
  }).filter(x=>x.SECID);
  if(market==='shares'){const equities=rows.filter(x=>x.SECID&&!/^(RUS|IMOEX)/.test(x.SECID)&&String(x.INSTRID||'').toUpperCase()==='EQIN'&&!isFundInstrument(x));state.marketStats={turnover:equities.reduce((sum,x)=>sum+(Number(x.VALTODAY)||0),0),trades:equities.reduce((sum,x)=>sum+(Number(x.NUMTRADES)||0),0),instruments:equities.filter(x=>(Number(x.VALTODAY)||0)>0).length,fetchedAt:new Date(),source:'MOEX ISS · TQBR'};rows=rows.filter(x=>x.SECID&&!/^(RUS|IMOEX)/.test(x.SECID)&&String(x.INSTRID||'').toUpperCase()==='EQIN')}
  state.all[market]=rows;
  state.lastUpdate=new Date();state.quoteSnapshotAt=state.lastUpdate;
  resolveNames(rows);
  if(market==='shares'){renderMarketOverview();loadSectorIndices()}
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
function setIndexQuote(value,change){
 const v=Number(value),c=(change===null||change===undefined||change==='')?NaN:Number(change);state.indexQuote={...state.indexQuote,value:Number.isFinite(v)&&v>0?v:null,change:Number.isFinite(c)?c:null};
 const valueEl=$('imoexValue'),changeEl=$('imoexChange'),overviewValue=$('overviewIndexValue'),overviewChange=$('overviewIndexChange');
 const display=Number.isFinite(v)&&v>0?fmt(v,1):'—',changeText=Number.isFinite(c)?pct(c):'Изменение н/д';
 if(valueEl)valueEl.textContent=display;
 if(overviewValue)overviewValue.textContent=display;
 if(changeEl){changeEl.textContent=changeText;changeEl.className=Number.isFinite(c)?(c>=0?'positive':'negative'):'muted'}
 if(overviewChange){overviewChange.textContent=changeText;overviewChange.className=Number.isFinite(c)?(c>=0?'positive':'negative'):'muted'}
 renderMarketOverview();
}
let indexRequestId=0;
async function loadIndex(){
 const request=++indexRequestId;
 let quote=null,errors=[];
 const columns='SECID,CURRENTVALUE,CHANGE,VALUE,UPDATETIME,SYSTIME';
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
   if(value){quote={value,change:rawChange??null,updated:row.UPDATETIME||row.SYSTIME||null,fetchedAt:new Date()};break}
   throw Error('В ответе MOEX нет текущего значения индекса');
  }catch(e){errors.push(e.message||'ошибка запроса')}
 }
 if(request!==indexRequestId)return;
 if(quote){
  state.indexQuote={...state.indexQuote,updated:quote.updated,fetchedAt:quote.fetchedAt,source:'MOEX ISS · текущая котировка'};setIndexQuote(quote.value,quote.change);
  const stamp=$('imoexChange'),overviewStamp=$('overviewIndexChange');
  const label=quote.updated?'Время MOEX · '+quote.updated:'Получено · '+quote.fetchedAt.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
  if(stamp)stamp.title=label;if(overviewStamp)overviewStamp.title=label;
 }
 await loadIndexHistory();
 if(request!==indexRequestId)return;
 if(!quote){
  state.indexQuote={value:null,change:null,updated:null,fetchedAt:null,error:errors.join(' · '),source:'MOEX ISS недоступен'};
  setIndexQuote(null,null);
  if($('imoexChange')){$('imoexChange').textContent='Нет актуальной котировки';$('imoexChange').title=errors.join(' · ')}
  if($('overviewIndexChange')){$('overviewIndexChange').title=errors.join(' · ')}
 }
}
async function loadIndexHistory(){
 try{
  const j=await getJSON(API+'/engines/stock/markets/index/securities/IMOEX/candles.json?interval=24&iss.meta=off&limit=90');
  const rows=tableRows(j.candles).filter(x=>Number.isFinite(Number(x.close))&&Number(x.close)>0);
  state.indexCandles=rows;
  renderIndexHistory();
  renderMarketOverview();
 }catch(e){
  console.warn('IMOEX history request failed',e);
  const el=$('indexMiniChart');if(el)el.innerHTML='<span>История индекса временно недоступна.</span>';
 }
}
function renderIndexHistory(){
 const el=$('indexMiniChart');if(!el)return;
 const rows=state.indexCandles;
 if(rows.length<2){el.innerHTML='<span>Недостаточно исторических данных для графика.</span>';return}
 const vals=rows.map(x=>Number(x.close)),min=Math.min(...vals),max=Math.max(...vals),span=max-min||1;
 const pts=vals.map((v,i)=>(i/(vals.length-1)*100).toFixed(2)+','+(94-(v-min)/span*84).toFixed(2)).join(' ');
 const up=vals.at(-1)>=vals[0],color=up?'#15956e':'#d05b62';
 el.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="График индекса МосБиржи"><defs><linearGradient id="imoexFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="'+color+'" stop-opacity=".2"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs><polyline points="'+pts+'" fill="none" stroke="'+color+'" stroke-width="1.8" vector-effect="non-scaling-stroke"/><polygon points="0,100 '+pts+' 100,100" fill="url(#imoexFill)"/></svg>';
 const range=$('indexHistoryRange');if(range)range.textContent=(rows[0].begin||'')+' — '+(rows.at(-1).begin||'');
}
const sectorIndexDefinitions=[['Нефть и газ','MOEXOG'],['Электроэнергетика','MOEXEU'],['Металлы и добыча','MOEXMM'],['Финансы','MOEXFN'],['Потребительский сектор','MOEXCN'],['Химия и нефтехимия','MOEXCH'],['Транспорт','MOEXTN'],['Информационные технологии','MOEXIT'],['Недвижимость и строительство','MOEXRE']];
async function loadSectorIndices(){
 if(state.sectorLoadPromise)return state.sectorLoadPromise;
 state.sectorLoadPromise=(async()=>{
  const number=(...values)=>{for(const v of values){if(v===null||v===undefined||v==='')continue;const n=Number(v);if(Number.isFinite(n))return n}return null};
  const get=(row,names)=>{for(const key of names){if(row&&row[key]!==undefined&&row[key]!==null&&row[key]!=='')return row[key]}return null};
  try{
   // Официальный endpoint аналитики индексов. Он возвращает отдельный блок indices,
   // а не marketdata рынка index.
   const url=API+'/statistics/engines/stock/markets/index/analytics.json?lang=ru&tradingsession=3';
   const j=await getJSON(url,18000);
   const records=tableRows(j.indices||j.analytics||j.marketdata);
   const results=sectorIndexDefinitions.map(([name,index])=>{
    const row=records.find(x=>String(get(x,['SECID','INDEXID','SECURITYID'])||'').toUpperCase()===index);
    if(!row)return{name,index,level:null,change:null,updated:null,error:'Индекс не найден в аналитике MOEX'};
    const level=number(get(row,['CURRENTVALUE','LASTVALUE','LAST','CLOSE','VALUE']));
    let change=number(get(row,['CHANGEPRCNT','LASTCHANGEPRCNT','CHANGE_PERCENT','PERCENTCHANGE','CHANGE_PCT']));
    if(change===null){
     const current=number(get(row,['CURRENTVALUE','LASTVALUE','LAST','CLOSE']));
     const previous=number(get(row,['PREVDAYVALUE','PREVVALUE','PREVCLOSE','PREVIOUSVALUE','PREV']));
     if(current!==null&&previous!==null&&previous>0)change=(current/previous-1)*100;
    }
    return{name,index,level,change,updated:get(row,['UPDATETIME','LASTUPDATETIME','TRADEDATE']),error:change===null?'В ответе аналитики нет процентного изменения':null};
   });
   state.sectorConstituents=results;
  }catch(e){
   console.warn('MOEX index analytics failed',e);
   state.sectorConstituents=sectorIndexDefinitions.map(([name,index])=>({name,index,level:null,change:null,updated:null,error:e.message||'Ошибка загрузки'}));
  }
  renderMarketOverview();
 })();
 try{return await state.sectorLoadPromise}finally{state.sectorLoadPromise=null}
}
function renderMarketOverview(){
 const rows=state.all.shares||[];
 const set=(id,v)=>{const el=$(id);if(el)el.textContent=v};
 const setHTML=(id,v)=>{const el=$(id);if(el)el.innerHTML=v};
 const idx=state.indexQuote||{},idxChange=idx.change,idxValue=idx.value,hasChange=Number.isFinite(idxChange),up=hasChange&&idxChange>0,down=hasChange&&idxChange<0;
 set('breadthValue',hasChange?pct(idxChange):'—');
 set('advancersCount',hasChange?(up?'РОСТ':down?'СНИЖЕНИЕ':'БЕЗ ИЗМЕНЕНИЙ'):'—');
 const previous=hasChange&&Number.isFinite(idxValue)&&idxValue>0?idxValue/(1+idxChange/100):null;
 const pointChange=previous&&Number.isFinite(previous)?idxValue-previous:null;
 set('declinersCount',pointChange===null?'—':(pointChange>0?'+':'')+fmt(pointChange,1)+' п.');
 set('breadthInsight',hasChange?(up?'Положительная динамика: индекс выше уровня предыдущего закрытия.':down?'Отрицательная динамика: индекс ниже уровня предыдущего закрытия.':'Индекс около уровня предыдущего закрытия.'):'Ожидаем дневное изменение IMOEX.');
 const donut=$('breadthDonut');
 if(donut)donut.style.background=hasChange?(up?'conic-gradient(#15956e 0 360deg)':down?'conic-gradient(#d05b62 0 360deg)':'conic-gradient(#9aa7b8 0 360deg)'):'conic-gradient(#dfe5ec 0 360deg)';
 const candles=state.indexCandles||[],last=candles.at(-1)||{};
 const low=Number(last.low),high=Number(last.high),close=Number(last.close);
 const hasRange=Number.isFinite(low)&&Number.isFinite(high)&&low>0&&high>low;
 const rangeCurrent=Number.isFinite(idxValue)&&idxValue>0?idxValue:close;
 const stats=state.marketStats||{};set('marketTurnover',stats.fetchedAt?money(stats.turnover):'—');set('marketAvgChange',stats.fetchedAt?fmt(stats.trades,0):'—');set('marketCoverage',stats.fetchedAt?fmt(stats.instruments,0):'—');set('rangeSessionDate',stats.fetchedAt?'Акции TQBR · данные MOEX ISS':'Ожидаем обороты MOEX');
 const marker=$('indexRangeMarker');
 if(marker){const pos=hasRange&&Number.isFinite(rangeCurrent)?Math.max(0,Math.min(100,(rangeCurrent-low)/(high-low)*100)):null;marker.style.left=pos===null?'50%':pos+'%';marker.style.display=pos===null?'none':'block'}
 const rangeTrack=$('indexRangeTrack');if(rangeTrack)rangeTrack.style.opacity=hasRange?'1':'.35';
 const qAt=idx.fetchedAt,age=qAt?Math.max(0,Math.floor((Date.now()-qAt.getTime())/60000)):null;set('overviewStamp',age===null?(idx.error?'Нет связи с MOEX':'Ожидание данных'):age<=2?'MOEX · обновлено только что':age<=5?'MOEX · '+age+' мин. назад':'Устаревшие данные · '+age+' мин.');const live=$('indexLiveStatus');if(live){live.textContent=age===null?'НЕТ ДАННЫХ':age<=2?'LIVE':age<=5?'ЗАДЕРЖКА':'УСТАРЕЛО';live.className='overview-live'+(age===null?' offline':age>2?' stale':'');}
 const equityMovers=rows.filter(x=>String(x.INSTRID||'').toUpperCase()==='EQIN'&&!isFundInstrument(x)&&Number.isFinite(x.marketLast)&&x.marketLast>0&&Number.isFinite(x.marketChange));
 const top=[...equityMovers].sort((a,b)=>b.marketChange-a.marketChange).slice(0,5),bottom=[...equityMovers].sort((a,b)=>a.marketChange-b.marketChange).slice(0,5);
 const topMax=Math.max(.01,...top.map(x=>Math.abs(x.marketChange))),bottomMax=Math.max(.01,...bottom.map(x=>Math.abs(x.marketChange)));
 const item=(x,max)=>'<div class="leader-row"><span class="leader-instrument">'+issuerLogo(x,true)+'<span><b>'+clean(x.SECID)+' · '+clean(issuerName(x))+'</b><small>'+fmt(x.marketLast,2)+' ₽</small><span class="leader-change-track"><i style="width:'+Math.min(100,Math.abs(x.marketChange)/max*100)+'%"></i></span></span></span><strong class="'+(x.marketChange>=0?'positive':'negative')+'">'+pct(x.marketChange)+'</strong></div>';
 setHTML('overviewLeaders',top.map(x=>item(x,topMax)).join('')||'<div class="overview-empty">Нет данных.</div>');
 setHTML('overviewLosers',bottom.map(x=>item(x,bottomMax)).join('')||'<div class="overview-empty">Нет данных.</div>');
 const sectorData=state.sectorConstituents;
 if(sectorData){
  const valid=sectorData.filter(x=>Number.isFinite(x.change)),maxAbs=Math.max(.05,...valid.map(x=>Math.abs(x.change)));
  const rising=valid.filter(x=>x.change>0).length,falling=valid.filter(x=>x.change<0).length,flat=valid.length-rising-falling;
  set('sectorSummary','Растут '+rising+' · снижаются '+falling+' · без изменения '+flat);
  setHTML('sectorGrid',sectorData.map(sec=>{
   const ch=Number.isFinite(sec.change)?sec.change:null,w=ch===null?0:Math.min(50,Math.abs(ch)/maxAbs*50),side=ch===null?'':ch>0?'positive':'negative';
   return '<div class="sector-row"><span class="sector-name"><b>'+clean(sec.name)+'</b><small>'+(Number.isFinite(sec.level)?fmt(sec.level,1)+' п.':clean(sec.index))+'</small><span class="sector-meter"><i class="sector-zero"></i>'+(ch===null?'':'<i class="sector-fill '+side+'" style="'+(ch>0?'left:50%':'right:50%')+';width:'+w+'%"></i>')+'</span></span><strong class="'+(ch===null?'muted':ch>0?'positive':ch<0?'negative':'muted')+'" title="'+clean(sec.error||'Дневное изменение официального отраслевого индекса MOEX')+'">'+(ch===null?'—':pct(ch))+'</strong></div>';
  }).join(''));
 }else{set('sectorSummary','Ожидаем официальные отраслевые индексы MOEX');setHTML('sectorGrid','<div class="overview-empty">Загрузка индексов…</div>')}
}
function filtered(){let q=$('searchInput').value.trim().toLowerCase(),f=$('changeFilter').value,sort=$('sortSelect').value;let a=[...state.all[state.market]];if(state.view==='watchlist')a=a.filter(x=>state.favorites.includes(x.SECID));if(q)a=a.filter(x=>(x.SECID+' '+(x.SHORTNAME||'')+' '+(x.SECNAME||'')).toLowerCase().includes(q));if(f==='up')a=a.filter(x=>x.change>0);if(f==='down')a=a.filter(x=>x.change<0);if(f==='volatile')a=a.filter(x=>Math.abs(x.change||0)>=2);a.sort((x,y)=>sort==='change'?(y.change||0)-(x.change||0):sort==='name'?String(x.SHORTNAME).localeCompare(String(y.SHORTNAME),'ru'):sort==='price'?(y.price||0)-(x.price||0):(y.turnover||0)-(x.turnover||0));return a}
function spark(){return '<span class="spark-na" title="Откройте карточку инструмента для реальной истории свечей">—</span>'}
function render(){const all=filtered(),shown=all.slice(0,state.visible);$('marketBody').innerHTML=shown.length?shown.map(x=>{let up=(x.change||0)>=0,fav=state.favorites.includes(x.SECID);return '<tr data-sec="'+clean(x.SECID)+'"><td><div class="instrument">'+issuerLogo(x)+'<span><b>'+clean(x.SECID)+'</b><small>'+clean(issuerName(x))+'</small></span></div></td><td>'+fmt(x.price,2)+'</td><td><span class="change-pill '+(up?'up':'down')+'">'+pct(x.change)+'</span></td><td>'+spark(x.SECID,up)+'</td><td>'+money(x.turnover)+'</td><td><button class="fav-btn '+(fav?'active':'')+'" data-fav="'+clean(x.SECID)+'" title="В избранное">'+(fav?'★':'☆')+'</button></td></tr>'}).join(''):'<tr><td colspan="6"><div class="empty-state">По заданным условиям инструменты не найдены.</div></td></tr>';
$('rowsInfo').textContent='Показано '+shown.length+' из '+all.length+' инструментов';$('loadMore').style.display=shown.length<all.length?'block':'none';$('favCount').textContent=state.favorites.length;$('watchCount').textContent=state.favorites.length;$('favCount').textContent=state.favorites.length;
document.querySelectorAll('tr[data-sec]').forEach(tr=>tr.addEventListener('click',e=>{if(e.target.closest('[data-fav]'))return;openDetail(tr.dataset.sec)}));document.querySelectorAll('[data-fav]').forEach(b=>b.onclick=e=>{e.stopPropagation();toggleFav(b.dataset.fav)});
renderMovers();if(state.market==='shares')renderMarketOverview()}
function renderMovers(){let a=[...state.all[state.market]].filter(x=>x.change!==null);let up=[...a].sort((x,y)=>y.change-x.change).slice(0,3),down=[...a].sort((x,y)=>x.change-y.change).slice(0,3),both=[...up,...down];$('moversList').innerHTML=both.length?both.map(x=>'<div class="mover"><div class="mover-instrument">'+issuerLogo(x,true)+'<span><b>'+clean(x.SECID)+'</b><small>'+clean(issuerName(x))+'</small></span></div><strong class="'+(x.change>=0?'positive':'negative')+'">'+pct(x.change)+'</strong></div>').join(''):'<div class="empty-state">Данные появятся после загрузки рынка.</div>'}
function toggleFav(id){state.favorites=state.favorites.includes(id)?state.favorites.filter(x=>x!==id):[...state.favorites,id];try{localStorage.setItem('idea-scanner-favs',JSON.stringify(state.favorites))}catch(e){}render();toast(state.favorites.includes(id)?id+' добавлен в избранное':id+' удалён из избранного')}
function loadTrades(){try{const x=JSON.parse(localStorage.getItem('yuan-terminal-trades')||'[]');return Array.isArray(x)?x:[]}catch(e){return[]}}
function saveTrades(){try{localStorage.setItem('yuan-terminal-trades',JSON.stringify(state.trades));return true}catch(e){toast('Не удалось сохранить журнал: хранилище браузера недоступно');return false}}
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
 const open=state.trades.filter(t=>t.status==='open'&&Number(t.entry)>0&&Number(t.stop)>0&&Number(t.target)>0);
 if(!open.length)return;
 tradeMonitorBusy=true;let changed=false;
 try{
  const ids=[...new Set(open.map(t=>t.ticker))];
  for(let i=0;i<ids.length;i+=4){
   const batch=ids.slice(i,i+4);
   const results=await Promise.allSettled(batch.map(async id=>{
    const url=API+'/engines/stock/markets/shares/boards/TQBR/securities/'+encodeURIComponent(id)+'.json?iss.meta=off&iss.only=marketdata&marketdata.columns=SECID,LAST,MARKETPRICE,TRADEDATE,TIME,UPDATETIME,SYSTIME';
    const j=await getJSON(url,10000),row=tableRows(j.marketdata).find(x=>x.SECID===id);
    if(!row)throw Error('Нет котировки '+id);
    const raw=row.LAST??row.MARKETPRICE,price=Number(raw);
    if(!Number.isFinite(price)||price<=0)throw Error('Нет корректной цены '+id);
    const freshness=quoteFreshness({...row,price},null);
    if(freshness.stale)throw Error('Котировка '+id+' не прошла проверку свежести: '+freshness.reason);
    return{id,price};
   }));
   for(const result of results){
    if(result.status!=='fulfilled')continue;
    const {id,price}=result.value;
    for(const t of open.filter(x=>x.ticker===id&&x.status==='open')){
     const stopHit=t.direction==='short'?price>=Number(t.stop):price<=Number(t.stop);
     const targetHit=t.direction==='short'?price<=Number(t.target):price>=Number(t.target);
     if(!stopHit&&!targetHit)continue;
     t.status='closed';t.exit=price;t.exitDate=moscowDate();t.closedAt=new Date().toISOString();t.closeReason=stopHit?'stop':'target';t.closeSource='MOEX auto';changed=true;
    }
   }
  }
  if(changed){saveTrades();renderTrades();const recent=state.trades.filter(t=>t.status==='closed'&&t.closeSource==='MOEX auto'&&Date.now()-Date.parse(t.closedAt||0)<15000);recent.forEach(t=>toast(t.ticker+' автоматически закрыта: '+(t.closeReason==='stop'?'стоп-лосс':'тейк-профит')))}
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
  const p=tradePnl(t),r=tradePnlRub(t),rm=tradeRMultiple(t),isOpen=t.status==='open',dir=t.direction==='short'?'SHORT':'LONG',sign=p>0?'+':'';
  return '<article class="journal-trade '+(isOpen?'is-open':'is-closed')+'"><div class="journal-trade-main"><div class="journal-trade-title"><b>'+clean(t.ticker)+'</b><span class="trade-direction '+t.direction+'">'+dir+'</span><span class="trade-state '+(isOpen?'open':'closed')+'">'+(isOpen?'Открыта':'Закрыта')+'</span></div><small>'+clean(t.name||'')+' · Вход '+tradeDateLabel(t.entryDate)+' · '+(t.quantity?Number(t.quantity).toLocaleString('ru-RU')+' шт.':'количество не задано')+'</small><div class="journal-trade-prices"><span>Вход <b>'+fmt(t.entry,2)+' ₽</b></span>'+(isOpen?'<span>Стоп <b>'+fmt(t.stop,2)+' ₽</b></span><span>Цель <b>'+fmt(t.target,2)+' ₽</b></span>':'<span>Выход <b>'+fmt(t.exit,2)+' ₽</b></span><span>Результат <b class="'+(p>0?'positive':p<0?'negative':'')+'">'+sign+p.toFixed(2).replace('.',',')+'%'+(r!==null?' · '+(r>0?'+':'')+r.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽':'')+'</b></span>'+(rm!==null?'<span>R-множитель <b class="'+(rm>0?'positive':rm<0?'negative':'')+'">'+(rm>0?'+':'')+rm.toFixed(2).replace('.',',')+'R</b></span>':''))+'</div>'+(t.closeReason?'<div class="journal-trade-model">Автозакрытие: '+(t.closeReason==='stop'?'стоп-лосс':'тейк-профит')+'</div>':'')+(t.modelLabel?'<div class="journal-trade-model">'+clean(t.modelLabel)+(t.qualityScore?' · рейтинг '+t.qualityScore+'/100':'')+'</div>':'')+'</div><div class="journal-trade-actions">'+(isOpen?'<button class="primary-btn" data-close-trade="'+clean(t.id)+'">Закрыть</button>':'<button class="secondary-btn" data-delete-trade="'+clean(t.id)+'">Удалить</button>')+'</div></article>';
 }).join(''):'<div class="empty-state">'+(state.trades.length?'По заданным фильтрам сделок нет.':'Пока нет сделок. Нажми «＋ Сделка» в карточке сигнала, чтобы зафиксировать вход.')+'</div>';
 document.querySelectorAll('[data-close-trade]').forEach(b=>b.onclick=()=>{const t=state.trades.find(x=>String(x.id)===b.dataset.closeTrade);if(t)openTradeModal('close',t)});
 document.querySelectorAll('[data-delete-trade]').forEach(b=>b.onclick=()=>{const id=b.dataset.deleteTrade;state.trades=state.trades.filter(x=>String(x.id)!==id);saveTrades();renderTrades();toast('Запись удалена')});
 const exp=$('journalExport');if(exp)exp.onclick=journalCsv;
}
function setMarket(m){state.market=m;state.visible=25;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.market===m));$('tableTitle').textContent=m==='shares'?'Лидеры рынка':m==='bonds'?'Облигации в торгах':'Фьючерсы';$('tableSubtitle').textContent=config[m].subtitle;if(!state.all[m].length)loadMarket(m);else render()}
function setView(v){state.view=v;document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===v));$('pageName').textContent=({overview:'Обзор рынка',shares:'Акции',bonds:'Облигации',futures:'Фьючерсы',scanner:'Сканер сигналов',research:'Исследования',watchlist:'Избранное',trades:'Журнал сделок'})[v]||'Обзор рынка';$('scannerSection').classList.toggle('hidden',v!=='scanner');$('researchSection').classList.toggle('hidden',v!=='research');$('tradesSection').classList.toggle('hidden',v!=='trades');$('detailSection').classList.add('hidden');$('marketTabs').closest('.toolbar').classList.toggle('hidden',v==='scanner'||v==='research'||v==='trades');$('filterPanel').classList.add('hidden');$('marketLayout').classList.toggle('hidden',v==='scanner'||v==='research'||v==='trades');$('statsGrid').classList.toggle('hidden',v==='scanner'||v==='research'||v==='trades');$('overviewDashboard').classList.toggle('hidden',v!=='overview');if(v==='overview')setMarket('shares');if(v==='shares')setMarket('shares');if(v==='bonds')setMarket('bonds');if(v==='futures')setMarket('futures');if(v==='watchlist'){state.market='shares';document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.market==='shares'));$('tableTitle').textContent='Избранные инструменты';$('tableSubtitle').textContent='Ваш список наблюдения · MOEX';render();$('marketBody').closest('.market-panel').classList.remove('hidden')}if(v==='scanner')$('scannerSection').scrollIntoView({behavior:'smooth',block:'start'});if(v==='research')renderResearch();if(v==='trades')renderTrades();$('sidebar').classList.remove('open')}
function sma(a,n){return a.length>=n?a.slice(-n).reduce((s,x)=>s+x,0)/n:null}
function ema(a,n){if(a.length<n)return null;let k=2/(n+1),v=a.slice(0,n).reduce((s,x)=>s+x,0)/n;for(let i=n;i<a.length;i++)v=a[i]*k+v*(1-k);return v}
function rsi(a,n=14){if(a.length<n+1)return null;let gains=0,loss=0;for(let i=a.length-n;i<a.length;i++){let d=a[i]-a[i-1];if(d>0)gains+=d;else loss-=d}if(!loss)return 100;let rs=(gains/n)/(loss/n);return 100-100/(1+rs)}

function moscowParts(){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
 return Object.fromEntries(parts.filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
}
function moscowDate(){const p=moscowParts();return p.year+'-'+p.month+'-'+p.day}
function quoteFreshness(x,calendar){
 const price=Number(x?.price),tradeDate=String(x?.TRADEDATE||'').slice(0,10),today=moscowDate(),parts=moscowParts(),rawTime=String(x?.TIME||x?.UPDATETIME||'').trim();
 if(!Number.isFinite(price)||price<=0)return{stale:true,age:null,time:'н/д',reason:'MOEX не вернула корректную цену'};
 if(!/^\d{4}-\d{2}-\d{2}$/.test(tradeDate))return{stale:true,age:null,time:'н/д',reason:'Нет TRADEDATE ни в индивидуальной котировке, ни в общем снимке рынка; время сделки: '+(rawTime||'отсутствует')};
 const m=rawTime.match(/(?:^|\s)(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
 const time=m?m[1].padStart(2,'0')+':'+m[2]+(m[3]?':'+m[3]:''):'н/д';
 const ageSessions=tradingSessionAgeDays(tradeDate,today,calendar);
 if(ageSessions===null)return{stale:true,age:null,time,reason:'Не удалось определить возраст торговой даты'};
 const mins=Number(parts.hour)*60+Number(parts.minute),weekday=new Date(today+'T12:00:00+03:00').getDay();
 const workday=calendar?.has(today)?calendar.get(today):(weekday>=1&&weekday<=5),sessionActive=workday&&mins>=600&&mins<=1430;
 if(sessionActive){
  if(tradeDate!==today)return{stale:true,age:null,time,reason:'В активную сессию нет сделки за текущую дату'};
  if(!m)return{stale:true,age:null,time,reason:'MOEX не передала время последней сделки'};
  const stamp=Date.parse(tradeDate+'T'+m[1].padStart(2,'0')+':'+m[2]+':'+(m[3]||'00')+'+03:00');
  const age=(Date.now()-stamp)/60000;
  if(!Number.isFinite(stamp)||age < -5||age>30)return{stale:true,age:Number.isFinite(age)?Math.max(0,age):null,time,reason:'Время последней сделки вне допустимого интервала'};
  return{stale:false,age:Math.max(0,age),time,reason:null,sessionActive:true};
 }
 if(ageSessions>1)return{stale:true,age:null,time,reason:'Последняя сделка старше одной торговой сессии'};
 return{stale:false,age:null,time,reason:null,sessionActive:false};
}
async function loadScannerQuote(base){
 const url=API+'/engines/stock/markets/shares/boards/TQBR/securities/'+encodeURIComponent(base.SECID)+'.json?iss.meta=off&iss.only=marketdata&marketdata.columns=SECID,LAST,MARKETPRICE,OPEN,HIGH,LOW,LASTCHANGEPRCNT,UPDATETIME,TIME,TRADEDATE,SYSTIME,VALTODAY,VOLTODAY';
 const j=await getJSON(url,12000),rows=tableRows(j.marketdata),row=rows.find(v=>v.SECID===base.SECID);
 if(!row)throw Error('Нет индивидуальной котировки '+base.SECID);
 const raw=row.LAST??row.MARKETPRICE,price=raw===null||raw===undefined||raw===''?NaN:Number(raw);
 if(!Number.isFinite(price)||price<=0)throw Error('Нет корректной цены '+base.SECID);
 const change=row.LASTCHANGEPRCNT===null||row.LASTCHANGEPRCNT===undefined?null:Number(row.LASTCHANGEPRCNT);
 const rowTradeDate=String(row.TRADEDATE||'').slice(0,10),baseTradeDate=String(base.TRADEDATE||'').slice(0,10);
 const hasRowDate=/^\d{4}-\d{2}-\d{2}$/.test(rowTradeDate),hasBaseDate=/^\d{4}-\d{2}-\d{2}$/.test(baseTradeDate);
 const timeValue=String(row.TIME||row.UPDATETIME||base.TIME||base.UPDATETIME||'').trim();
 const timeMatch=timeValue.match(/(?:^|\s)(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
 const parts=moscowParts(),minutes=Number(parts.hour)*60+Number(parts.minute),today=moscowDate(),weekday=new Date(today+'T12:00:00+03:00').getDay();
 const workday=state.stockCalendar?.has(today)?state.stockCalendar.get(today):(weekday>=1&&weekday<=5);
 const inferredSessionDate=!hasRowDate&&!hasBaseDate&&workday&&minutes>=600&&minutes<=1430&&!!timeMatch;
 const resolvedTradeDate=hasRowDate?rowTradeDate:hasBaseDate?baseTradeDate:inferredSessionDate?today:'';
 return{...base,...row,TRADEDATE:resolvedTradeDate,tradeDateSource:hasRowDate?'individual':hasBaseDate?'market-snapshot':inferredSessionDate?'moscow-session-clock':'missing',price,last:price,change:Number.isFinite(change)?change:null,turnover:Number(row.VALTODAY)||base.turnover||0,volumeToday:Number(row.VOLTODAY)||0};
}
async function loadStockTradingCalendar(today){
 const end=Date.parse(today+'T12:00:00+03:00');
 const fromDate=new Date(end-45*86400000).toISOString().slice(0,10);
 try{
  const url=API+'/calendars/?show_all_days=1&from='+fromDate+'&till='+encodeURIComponent(today)+'&iss.meta=off&iss.only=off_days&off_days.columns=tradedate,stock_workday,stock_trade_session_date,stock_reason';
  const j=await getJSON(url,12000),rows=tableRows(j.off_days),map=new Map();
  rows.forEach(r=>{const d=String(r.tradedate||'').slice(0,10);if(/^\d{4}-\d{2}-\d{2}$/.test(d))map.set(d,Number(r.stock_workday)===1)});
  return map.size?map:null;
 }catch(e){console.warn('MOEX stock calendar unavailable; using weekday fallback',e);return null}
}
function tradingSessionAgeDays(dateString,todayString,calendar){
 const from=Date.parse(String(dateString).slice(0,10)+'T12:00:00+03:00');
 const to=Date.parse(String(todayString).slice(0,10)+'T12:00:00+03:00');
 if(!Number.isFinite(from)||!Number.isFinite(to)||from>to)return null;
 let sessions=0;
 for(let t=from+86400000;t<=to;t+=86400000){
  const day=new Date(t).toISOString().slice(0,10);
  if(calendar?.has(day)){if(calendar.get(day))sessions++}
  else{const weekday=new Date(t).getUTCDay();if(weekday!==0&&weekday!==6)sessions++}
 }
 return sessions;
}
function withLiveQuote(candles,quote,calendar){
 const rows=candles.map(x=>({...x,open:Number(x.open),high:Number(x.high),low:Number(x.low),close:Number(x.close),volume:Number(x.volume)||0}));
 const today=moscowDate(),last=rows.at(-1),price=Number(quote.price),quoteDate=String(last?.begin||'').slice(0,10),tradeDate=String(quote.TRADEDATE||'').slice(0,10);
 if(!last||!Number.isFinite(price)||price<=0||!/^\d{4}-\d{2}-\d{2}$/.test(tradeDate))return null;
 const age=tradingSessionAgeDays(tradeDate,today,calendar);
 if(age===null||age>1)return null;
 const open=Number(quote.OPEN),high=Number(quote.HIGH),low=Number(quote.LOW),volume=Number(quote.volumeToday)||0;
 if(tradeDate===quoteDate){
  last.close=price;
  last.high=Number.isFinite(high)&&high>0?Math.max(last.high,high,price):Math.max(last.high,price);
  last.low=Number.isFinite(low)&&low>0?Math.min(last.low,low,price):Math.min(last.low,price);
  if(Number.isFinite(open)&&open>0)last.open=open;
  if(volume>0)last.volume=volume;
  return rows;
 }
 if(tradeDate===today&&tradeDate>quoteDate&&Number.isFinite(open)&&open>0){
  rows.push({open,high:Number.isFinite(high)&&high>0?Math.max(high,price,open):Math.max(open,price),low:Number.isFinite(low)&&low>0?Math.min(low,price,open):Math.min(open,price),close:price,volume,begin:tradeDate+' 00:00:00'});
  return rows;
 }
 return null;
}
function detectMarketRegime(){
 const rows=state.indexCandles||[],values=rows.map(x=>Number(x.close)).filter(v=>Number.isFinite(v)&&v>0);
 const shares=(state.all.shares||[]).filter(x=>Number.isFinite(Number(x.change)));
 const advancers=shares.filter(x=>Number(x.change)>0).length,decliners=shares.filter(x=>Number(x.change)<0).length;
 const breadth=shares.length?advancers/shares.length*100:null;
 if(values.length<50||shares.length<10)return{key:'unknown',label:'Недостаточно данных',detail:'Режим рынка не определён: недостаточно истории IMOEX или котировок акций.',breadth};
 const last=values.at(-1),s20=sma(values,20),s50=sma(values,50),prev20=sma(values.slice(0,-5),20),slope=s20!==null&&prev20!==null?s20-prev20:0;
 const bullish=last>s20&&s20>s50&&slope>0,bearish=last<s20&&s20<s50&&slope<0;
 let key='range',label='Боковой рынок',detail='Направление IMOEX и ширина рынка не дают согласованного преимущества.';
 if(bullish&&breadth>=55){key='bull';label='Бычий рынок';detail='IMOEX выше SMA 20 и SMA 50; растущие акции преобладают.'}
 else if(bearish&&breadth<=45){key='bear';label='Медвежий рынок';detail='IMOEX ниже SMA 20 и SMA 50; снижающиеся акции преобладают.'}
 else if(bullish||bearish){detail='Тренд IMOEX есть, но ширина рынка его не подтверждает полностью.'}
 return{key,label,detail,breadth,imoex:last,sma20:s20,sma50:s50,advancers,decliners,total:shares.length};
}
function calcSignal(candles){
 const rows=(candles||[]).map(x=>({open:Number(x.open),high:Number(x.high),low:Number(x.low),close:Number(x.close),volume:Number(x.volume)||0,begin:String(x.begin||'')})).filter(x=>[x.open,x.high,x.low,x.close].every(Number.isFinite)&&x.close>0).sort((a,b)=>a.begin.localeCompare(b.begin));
 const closes=rows.map(x=>x.close),last=closes.at(-1),s20=sma(closes,20),s50=sma(closes,50),s20prev=sma(closes.slice(0,-5),20),s50prev=sma(closes.slice(0,-10),50);
 if(rows.length<50||!Number.isFinite(last)||s20===null||s50===null)throw Error('Недостаточно дневной истории для анализа');
 const rv=rsi(closes),fast=ema(closes,12),slow=ema(closes,26),macd=fast!==null&&slow!==null?fast-slow:null;
 const macdSeries=[];for(let i=35;i<closes.length;i++){const f=ema(closes.slice(0,i+1),12),s=ema(closes.slice(0,i+1),26);if(f!==null&&s!==null)macdSeries.push(f-s)}
 const macdSignal=ema(macdSeries,9),macdHist=macd!==null&&macdSignal!==null?macd-macdSignal:null;
 const volatility=atr(rows,14),atrPct=volatility&&last?volatility/last*100:null;
 const avgVol=rows.slice(-21,-1).reduce((s,x)=>s+x.volume,0)/20,volRatio=avgVol>0?rows.at(-1).volume/avgVol:null;
 const slope20=s20prev!==null?s20-s20prev:null,slope50=s50prev!==null?s50-s50prev:null;
 const recent=rows.slice(-21,-1),priorHigh=Math.max(...recent.map(x=>x.high)),priorLow=Math.min(...recent.map(x=>x.low));
 const breakout=last>priorHigh,breakdown=last<priorLow;
 const directional=end=>{let tr=0,plus=0,minus=0;for(let i=end-13;i<=end;i++){const cur=rows[i],prev=rows[i-1],up=cur.high-prev.high,down=prev.low-cur.low;tr+=Math.max(cur.high-cur.low,Math.abs(cur.high-prev.close),Math.abs(cur.low-prev.close));if(up>down&&up>0)plus+=up;if(down>up&&down>0)minus+=down}const p=tr?plus/tr*100:0,m=tr?minus/tr*100:0;return{plusDI:p,minusDI:m,dx:Math.abs(p-m)/(p+m||1)*100}};
 const d=directional(rows.length-1),dx=[];for(let i=14;i<rows.length;i++)dx.push(directional(i).dx);const adx=dx.slice(-14).reduce((s,v)=>s+v,0)/Math.max(1,Math.min(14,dx.length));
 const bb=closes.slice(-20),mid=sma(bb,20),dev=Math.sqrt(bb.reduce((s,v)=>s+(v-mid)**2,0)/20),bbPct=dev?((last-(mid-2*dev))/(4*dev)):0.5;
 const stochWindow=rows.slice(-14),hi=Math.max(...stochWindow.map(x=>x.high)),lo=Math.min(...stochWindow.map(x=>x.low)),stoch=hi>lo?(last-lo)/(hi-lo)*100:50;
 const prevStochRows=rows.slice(-15,-1),prevHi=Math.max(...prevStochRows.map(x=>x.high)),prevLo=Math.min(...prevStochRows.map(x=>x.low)),stochPrev=prevHi>prevLo?(rows.at(-2).close-prevLo)/(prevHi-prevLo)*100:50;
 let obv=0;const obvSeries=[];for(let i=0;i<rows.length;i++){if(i&&rows[i].close>rows[i-1].close)obv+=rows[i].volume;else if(i&&rows[i].close<rows[i-1].close)obv-=rows[i].volume;obvSeries.push(obv)}
 const obvDelta=obvSeries.at(-1)-obvSeries.at(-6);
 let relative20=null;const idx=(state.indexCandles||[]).map(x=>Number(x.close)).filter(v=>Number.isFinite(v)&&v>0);if(idx.length>=21&&closes.length>=21)relative20=((last/closes.at(-21)-1)-(idx.at(-1)/idx.at(-21)-1))*100;
 let longScore=0,shortScore=0,longReasons=[],shortReasons=[],risks=[];
 const factor=(bull,bear,l,s)=>{if(bull){longScore++;longReasons.push(l)}else if(bear){shortScore++;shortReasons.push(s)}};
 factor(last>s20,last<s20,'Цена выше SMA 20','Цена ниже SMA 20');
 factor(s20>s50,s20<s50,'SMA 20 выше SMA 50','SMA 20 ниже SMA 50');
 factor(slope50>0,slope50<0,'SMA 50 растёт','SMA 50 снижается');
 factor(macdHist>0,macdHist<0,'MACD подтверждает рост','MACD подтверждает снижение');
 factor(rv!==null&&rv>=52&&rv<=72,rv!==null&&rv>=28&&rv<=48,'RSI в бычьей зоне','RSI в медвежьей зоне');
 factor(adx>=18&&d.plusDI>d.minusDI,adx>=18&&d.minusDI>d.plusDI,'Направленное движение покупателей','Направленное движение продавцов');
 factor(bbPct>=.55&&bbPct<=1.05,bbPct<=.45&&bbPct>=-.05,'Цена в верхней части Bollinger','Цена в нижней части Bollinger');
 factor(stoch>stochPrev&&stoch<85,stoch<stochPrev&&stoch>15,'Stochastic направлен вверх','Stochastic направлен вниз');
 factor(obvDelta>0,obvDelta<0,'OBV растёт','OBV снижается');
 factor(breakout,breakdown,'Пробой максимума 20 сессий','Пробой минимума 20 сессий');
 factor(volRatio!==null&&volRatio>=1.15&&rows.at(-1).close>rows.at(-1).open,volRatio!==null&&volRatio>=1.15&&rows.at(-1).close<rows.at(-1).open,'Повышенный объём на росте','Повышенный объём на снижении');
 factor(relative20!==null&&relative20>1,relative20!==null&&relative20< -1,'Опережает IMOEX','Отстаёт от IMOEX');
 const trendUp=last>s20&&(s20>s50||slope20>0),trendDown=last<s20&&(s20<s50||slope20<0);
 const status=longScore>=5&&longScore-shortScore>=2&&trendUp?'long':shortScore>=5&&shortScore-longScore>=2&&trendDown?'short':'neutral';
 const direction=status==='short'?'short':'long',entry=last,stop=volatility&&status!=='neutral'?(direction==='long'?entry-volatility*1.5:entry+volatility*1.5):null,target=stop!==null?(direction==='long'?entry+(entry-stop)*2:entry-(stop-entry)*2):null;
 const patterns=[];if(breakout)patterns.push('Пробой максимума 20 сессий');if(breakdown)patterns.push('Пробой минимума 20 сессий');if(volRatio!==null&&volRatio>=1.5)patterns.push('Всплеск объёма');
 const recentFive=rows.slice(-5),recentLow=Math.min(...recentFive.map(x=>x.low)),recentHigh=Math.max(...recentFive.map(x=>x.high)),lastCandle=rows.at(-1),prevCandle=rows.at(-2);
 const pullbackLong=last>s50&&s20>s50&&recentLow<=s20+(volatility||0)*.55&&last>=s20*.995&&lastCandle.close>prevCandle.close;
 const pullbackShort=last<s50&&s20<s50&&recentHigh>=s20-(volatility||0)*.55&&last<=s20*1.005&&lastCandle.close<prevCandle.close;
 const breakoutLong=breakout&&volRatio!==null&&volRatio>=1.25&&lastCandle.close>lastCandle.open;
 const breakoutShort=breakdown&&volRatio!==null&&volRatio>=1.25&&lastCandle.close<lastCandle.open;
 const modelLong=breakoutLong?'Пробой вверх':pullbackLong?'Откат к восходящему тренду':'Нет подтверждённой модели';
 const modelShort=breakoutShort?'Пробой вниз':pullbackShort?'Откат к нисходящему тренду':'Нет подтверждённой модели';
 const modelScoreLong=breakoutLong?15:pullbackLong?12:0,modelScoreShort=breakoutShort?15:pullbackShort?12:0;
 if(breakoutLong)longReasons.push('Пробой 20-дневного максимума на повышенном объёме');
 if(breakoutShort)shortReasons.push('Пробой 20-дневного минимума на повышенном объёме');
 if(pullbackLong)longReasons.push('Откат к SMA 20 с возобновлением роста');
 if(pullbackShort)shortReasons.push('Откат к SMA 20 с возобновлением снижения');
 if(rv>75)risks.push('RSI: перекупленность');if(rv<25)risks.push('RSI: перепроданность');if(atrPct!==null&&atrPct>8)risks.push('Высокая дневная волатильность');
 const regime=state.marketRegime||{key:'unknown'},qualityDirection=status==='short'?'short':status==='long'?'long':(longScore>=shortScore?'long':'short');
 const directionalScore=qualityDirection==='short'?shortScore:longScore,modelScore=qualityDirection==='short'?modelScoreShort:modelScoreLong;
 const regimeScore=regime.key==='unknown'?5:regime.key==='range'?8:(regime.key==='bull'&&qualityDirection==='long')||(regime.key==='bear'&&qualityDirection==='short')?15:0;
 const volumeScore=volRatio!==null&&volRatio>=1.15?5:0,relativeScore=relative20!==null&&(qualityDirection==='long'?relative20>1:relative20< -1)?5:0,trendScore=adx>=20?5:0;
 let qualityScore=Math.round(directionalScore/12*55+regimeScore+modelScore+volumeScore+relativeScore+trendScore);
 if(status==='neutral')qualityScore=Math.min(69,qualityScore);
 qualityScore=Math.max(0,Math.min(100,qualityScore));
 const qualityLabel=qualityScore>=80?'Высокое качество':qualityScore>=70?'Выше среднего':qualityScore>=55?'Среднее':'Низкое';
 const modelLabel=qualityDirection==='short'?modelShort:modelLong;
 return{last,s20,s50,trendUp,trendDown,rsi:rv,macd,macdHist,atr:volatility,atrPct,volRatio,adx,plusDI:d.plusDI,minusDI:d.minusDI,bbPct,stoch,obvRising:obvDelta>0,obvFalling:obvDelta<0,relative20,longScore,shortScore,score:Math.max(longScore,shortScore),status,direction,entry,stop,target,longReasons,shortReasons,reasons:status==='short'?shortReasons:longReasons,risks,patterns,priorHigh,priorLow,qualityScore,qualityLabel,qualityDirection,modelLabel,modelLong,modelShort,breakoutLong,breakoutShort,pullbackLong,pullbackShort,begin:rows.at(-1)?.begin};
}
async function loadIMOEXMembers(){
 const url=API+'/statistics/engines/stock/markets/index/analytics/IMOEX.json?iss.meta=off&limit=500';
 const j=await getJSON(url,16000);
 const blocks=Object.entries(j||{}).filter(([,v])=>v&&Array.isArray(v.columns)&&Array.isArray(v.data));
 const preferred=blocks.find(([name])=>name.toLowerCase()==='analytics');
 const ordered=[...(preferred?[preferred]:[]),...blocks.filter(x=>x!==preferred)];
 const aliases=['SECID','TICKER','SECURITYID','SECURITY_ID','SECURITYCODE','SECURITY_CODE','INSTRUMENT'];
 let members=[];
 for(const [name,block] of ordered){
  const cols=block.columns.map(x=>String(x).toUpperCase());
  const key=aliases.find(alias=>cols.includes(alias));
  if(!key)continue;
  const columnIndex=cols.indexOf(key);
  members=block.data.map(row=>String(row?.[columnIndex]??'').trim().toUpperCase()).filter(x=>/^[A-Z0-9._-]{1,24}$/.test(x));
  if(members.length)break;
 }
 if(!members.length){
  const shapes=blocks.map(([name,block])=>name+': '+block.columns.join(', ')).join(' | ')||Object.keys(j||{}).join(', ');
  throw Error('MOEX вернула ответ без распознанного тикерного поля (блоки: '+(shapes||'пусто')+')');
 }
 state.indexMembers=[...new Set(members)];
 return state.indexMembers;
}
async function scan(){
 const runButton=$('runScanner');
 if(runButton){runButton.disabled=true;runButton.textContent='Сканируем MOEX…'}
 state.signals=[];
 $('signalsBody').innerHTML='<div class="scan-progress"><b>Запрашиваем актуальные данные Московской биржи…</b><small>Предыдущие результаты очищены. Каждый тикер проверяется отдельно.</small></div>';
 let ticker=null;
 const diagnostics=[];
 const recordError=(code,stage,message,secid='')=>{
  const msg=String(message||'Неизвестная ошибка').replace(/\\s+/g,' ').slice(0,220);
  diagnostics.push({code,stage,message:msg,secid:String(secid||'—'),time:new Date().toLocaleTimeString('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit',second:'2-digit'})});
 };
 const diagnosticPanel=()=>{
  if(!diagnostics.length)return '';
  const groups=new Map();
  diagnostics.forEach(d=>{const key=d.code+'|'+d.message;const g=groups.get(key)||{...d,count:0,tickers:[]};g.count++;if(d.secid!=='—'&&!g.tickers.includes(d.secid))g.tickers.push(d.secid);groups.set(key,g)});
  const items=[...groups.values()].sort((a,b)=>b.count-a.count).map(g=>'<div class="diag-item"><div class="diag-code">'+clean(g.code)+' · '+clean(g.stage)+'</div><b>'+clean(g.message)+'</b><small>Повторений: '+g.count+(g.tickers.length?' · Тикеры: '+clean(g.tickers.slice(0,10).join(', '))+(g.tickers.length>10?' …':''):'')+'</small></div>').join('');
  return '<div class="scanner-diagnostics-wrap"><button type="button" class="diag-toggle" id="toggleScannerDiagnostics" aria-expanded="false">Диагностика сканирования <span>'+diagnostics.length+' событий</span><i aria-hidden="true">⌄</i></button><section class="scanner-diagnostics" id="scannerDiagnosticsPanel" hidden><div class="diag-head"><b>Сводка ошибок</b><span>'+diagnostics.length+' событий</span></div><p>Подробности проверки MOEX и журнал ошибок.</p>'+items+'<details><summary>Журнал событий · '+diagnostics.length+'</summary><div class="diag-log">'+diagnostics.map(d=>'<div><b>'+clean(d.code)+'</b> · '+clean(d.time)+' · '+clean(d.secid)+'<br>'+clean(d.message)+'</div>').join('')+'</div><button type="button" class="diag-copy" id="copyScannerDiagnostics">Скопировать журнал ошибок</button></details></section></div>';
 };
 const bindDiagnosticPanel=()=>{const toggle=$('toggleScannerDiagnostics'),panel=$('scannerDiagnosticsPanel');if(toggle&&panel)toggle.onclick=()=>{const open=panel.hidden;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));toggle.classList.toggle('is-open',open)};const copy=$('copyScannerDiagnostics');if(copy)copy.onclick=()=>{const payload=diagnostics.map(d=>d.code+' | '+d.time+' | '+d.secid+' | '+d.stage+' | '+d.message).join('\\n');navigator.clipboard?.writeText(payload).then(()=>toast('Журнал ошибок скопирован')).catch(()=>toast('Не удалось скопировать журнал'))}};
 try{
  while(state.loadingMarkets.shares)await new Promise(resolve=>setTimeout(resolve,120));
  const loaded=await loadMarket('shares');
  if(!loaded){recordError('E0001','Список инструментов','MOEX не обновила список акций');throw Error('E0001 · MOEX не обновила список акций')}
  const universe=(state.all.shares||[]).filter(x=>x.SECID&&!/^RU[0-9A-Z]{10}$/.test(String(x.SECID))&&!isFundInstrument(x));
  const ranked=universe.slice().sort((a,b)=>(Number(b.turnover)||0)-(Number(a.turnover)||0));
  const pool=ranked.slice(0,scannerSettings.universe);
  if(!pool.length){recordError('E0002','Список инструментов','MOEX не вернула акции TQBR');throw Error('E0002 · MOEX не вернула акции TQBR')}
  const calendar=await loadStockTradingCalendar(moscowDate());state.stockCalendar=calendar;
  if((state.indexCandles||[]).length<50)await loadIndexHistory();
  state.marketRegime=detectMarketRegime();
  const started=Date.now();let processed=0,failed=0,staleHistory=0,freshQuotes=0,staleQuotes=0,quoteErrors=0;
  const elapsed=()=>{const n=Math.floor((Date.now()-started)/1000);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
  const status=()=>'<div class="scan-progress"><div class="scan-progress-head"><b>Новый сканер · топ-'+pool.length+' TQBR</b><strong>'+processed+' / '+pool.length+'</strong><span>'+elapsed()+'</span></div><div class="progress-track"><span style="width:'+Math.max(4,processed/pool.length*100)+'%;animation:none"></span></div><small>Свежие '+freshQuotes+' · устаревшие '+staleQuotes+' · ошибки котировок '+quoteErrors+' · ошибки истории '+failed+' · старая история '+staleHistory+'</small></div>';
  $('signalsBody').innerHTML=status();ticker=setInterval(()=>{if(processed<pool.length)$('signalsBody').innerHTML=status()},700);
  const out=[];
  for(let i=0;i<pool.length;i+=4){
   const batch=pool.slice(i,i+4);
   const results=await Promise.all(batch.map(async base=>{
    const [q,c]=await Promise.allSettled([
     loadScannerQuote(base),
     getJSON(API+'/engines/stock/markets/shares/boards/TQBR/securities/'+encodeURIComponent(base.SECID)+'/candles.json?from='+encodeURIComponent(new Date(Date.now()-180*86400000).toISOString().slice(0,10))+'&till='+encodeURIComponent(moscowDate())+'&interval=24&iss.meta=off&limit=500',18000)
    ]);
    if(q.status!=='fulfilled'){quoteErrors++;recordError('E1001','Котировка',q.reason?.message||'Не удалось получить индивидуальную котировку',base.SECID);return null}
    if(c.status!=='fulfilled'){failed++;recordError('E2001','Свечная история',c.reason?.message||'Не удалось загрузить свечи MOEX',base.SECID);return null}
    const quote=q.value,freshness=quoteFreshness(quote,calendar);
    if(freshness.stale){staleQuotes++;recordError('E1002','Актуальность котировки',freshness.reason||'Котировка устарела',base.SECID);return null}
    freshQuotes++;
    const candles=tableRows(c.value.candles).filter(x=>[x.open,x.high,x.low,x.close].every(v=>Number.isFinite(Number(v))&&Number(v)>0)).sort((a,b)=>String(a.begin||'').localeCompare(String(b.begin||'')));
    if(candles.length<Math.max(50,scannerSettings.minCandles)){failed++;recordError('E2002','Количество свечей','Получено '+candles.length+', требуется минимум '+Math.max(50,scannerSettings.minCandles),base.SECID);return null}
    const candleDate=String(candles.at(-1)?.begin||'').slice(0,10),age=tradingSessionAgeDays(candleDate,moscowDate(),calendar);
    if(age===null||age>scannerSettings.maxHistoryAge){staleHistory++;recordError('E2003','Свежесть истории','Последняя свеча '+(candleDate||'без даты')+'; возраст '+(age===null?'не определён':age+' торговых сессий')+', максимум '+scannerSettings.maxHistoryAge,base.SECID);return null}
    const liveCandles=withLiveQuote(candles,quote,calendar);if(!liveCandles){staleHistory++;recordError('E2004','Сопоставление котировки и свечей','Дата котировки '+String(quote.TRADEDATE||'н/д')+' не совпадает с последней свечой '+(candleDate||'н/д')+'; объединение данных отменено',base.SECID);return null}
    let analysis;try{analysis=calcSignal(liveCandles)}catch(e){failed++;recordError('E3001','Расчёт индикаторов',e?.message||'Не удалось рассчитать технические индикаторы',base.SECID);return null}
    analysis.last=quote.price;analysis.entry=quote.price;
    if(analysis.status!=='neutral'&&analysis.atr){analysis.stop=analysis.status==='long'?quote.price-analysis.atr*1.5:quote.price+analysis.atr*1.5;analysis.target=analysis.status==='long'?quote.price+analysis.atr*3:quote.price-analysis.atr*3}
    else{analysis.stop=null;analysis.target=null}
    return{...quote,...analysis,quoteTime:freshness.time,quoteAge:freshness.age,quoteStale:false,quoteReason:null,quoteConfirmed:true,candleDate};
   }));
   processed=Math.min(i+batch.length,pool.length);
   out.push(...results.filter(Boolean));
   $('signalsBody').innerHTML=status();
  }
  state.signals=out.sort((a,b)=>(b.qualityScore||0)-(a.qualityScore||0)||(b.turnover||0)-(a.turnover||0));
  $('bullCount').textContent=out.filter(x=>x.status==='long').length+' / '+out.filter(x=>x.status==='short').length;
  const card=x=>{
   const isLong=x.status==='long',isShort=x.status==='short',label=isLong?'Сценарий LONG':isShort?'Сценарий SHORT':'Ожидание сигнала',side=isLong?'long':isShort?'short':'neutral';
   const reasons=(isShort?x.shortReasons:x.longReasons).slice(0,4).map(v=>'<span class="idea-reason positive-reason">✓ '+clean(v)+'</span>').join('');
   const risks=(x.risks||[]).slice(0,2).map(v=>'<span class="idea-reason risk-reason">! '+clean(v)+'</span>').join('');
   const patternHtml=(x.patterns||[]).map(v=>'<span class="idea-reason pattern-reason">⌁ '+clean(v)+'</span>').join('');
   const stopPct=x.stop&&x.entry?Math.abs(x.stop-x.entry)/x.entry*100:null,targetPct=x.target&&x.entry?Math.abs(x.target-x.entry)/x.entry*100:null;
   const levels=isLong||isShort?'<div class="idea-levels '+side+'"><div><small>Ориентир входа</small><b>'+fmt(x.entry,2)+' ₽</b></div><div><small>Стоп · '+fmt(stopPct,1)+'%</small><b>'+fmt(x.stop,2)+' ₽</b></div><div><small>Цель · '+fmt(targetPct,1)+'%</small><b>'+fmt(x.target,2)+' ₽</b></div></div>':'';
   const score=isLong?x.longScore:isShort?x.shortScore:Math.max(x.longScore,x.shortScore);
   const quality=Math.max(0,Math.min(100,Number(x.qualityScore)||0));
   const intelligence='<div class="idea-intelligence"><span class="idea-quality-score">'+quality+'<small>/ 100</small></span><span class="idea-quality-copy"><b>'+clean(x.qualityLabel||'Оценка качества')+'</b><small>'+clean(x.modelLabel||'Модель не подтверждена')+'</small></span><span class="idea-quality-bar"><i style="width:'+quality+'%"></i></span></div>';
   return '<article class="idea-card '+side+'" data-signal="'+clean(x.SECID)+'" data-direction="'+side+'"><div class="idea-card-head"><div class="idea-issuer">'+issuerLogo(x)+'<span><b>'+clean(issuerName(x))+'</b><small>'+clean(x.SECID)+' · АКЦИЯ TQBR</small></span></div><span class="idea-status '+side+'">'+label+'</span></div><div class="idea-card-primary"><div class="idea-card-price"><small>ПОСЛЕДНЯЯ ЦЕНА</small><b>'+fmt(x.last,2)+' <i>₽</i></b><span class="'+(Number(x.change)>=0?'positive':'negative')+'">'+pct(x.change)+'</span></div><div class="idea-score-row"><span class="idea-score">'+score+'<small>/ 12</small></span><div class="idea-score-copy"><b>Сила сценария</b><small>LONG '+x.longScore+'/12 · SHORT '+x.shortScore+'/12</small><div class="idea-score-track"><i style="width:'+Math.max(0,Math.min(100,score/12*100))+'%"></i></div></div></div></div>'+intelligence+'<div class="idea-metrics"><div><small>RSI · 14</small><b>'+fmt(x.rsi,1)+'</b></div><div><small>ADX · тренд</small><b>'+fmt(x.adx,1)+'</b></div><div><small>Объём / средний</small><b>'+(x.volRatio===null?'—':fmt(x.volRatio,2)+'×')+'</b></div><div><small>Stochastic</small><b>'+fmt(x.stoch,1)+'</b></div></div><div class="idea-metrics idea-metrics-extra"><div><small>Bollinger %B</small><b>'+fmt(x.bbPct,2)+'</b></div><div><small>ATR · волатильность</small><b>'+(x.atrPct===null?'—':fmt(x.atrPct,1)+'%')+'</b></div><div><small>Относительно IMOEX</small><b class="'+(x.relative20>0?'positive':x.relative20<0?'negative':'')+'">'+(x.relative20===null?'—':(x.relative20>0?'+':'')+fmt(x.relative20,1)+' п.п.')+'</b></div><div><small>Торговый режим</small><b>TQBR · RUB</b></div></div><div class="idea-reasons">'+(reasons||'<span class="idea-reason">Нет сильных подтверждений</span>')+'</div>'+levels+'<div class="idea-card-foot"><span class="quote-fresh"><i></i> '+String(x.quoteTime||'').replace(/^(\\d{1,2}:\\d{2})(?::\\d{2})?$/,'$1')+' · '+(x.quoteAge===null?'возраст н/д':Math.max(0,Math.floor(x.quoteAge))+' мин назад')+(x.quoteStale?' · '+clean(x.quoteReason||'последняя доступная'):'')+'</span>'+(isLong||isShort?'<button type="button" class="idea-trade-btn" data-add-trade="'+clean(x.SECID)+'">＋ Сделка</button>':'')+'<button type="button" class="idea-copy-btn" data-copy-idea="'+clean(x.SECID)+'">Скопировать</button><span>Открыть анализ →</span></div></article>';
  };
  $('signalsBody').innerHTML=out.length?'<div class="market-regime-banner '+(state.marketRegime?.key||'unknown')+'"><div><b>Режим рынка · '+clean(state.marketRegime?.label||'Не определён')+'</b><small>'+clean(state.marketRegime?.detail||'Нет данных для определения режима')+'</small></div><span>Ширина рынка '+(Number.isFinite(state.marketRegime?.breadth)?Math.round(state.marketRegime.breadth)+'%':'—')+'</span></div><div class="freshness-banner"><span class="freshness-live-dot"></span><div><b>Проверка котировок MOEX</b><small>Топ-'+scannerSettings.universe+' по обороту · обработано '+out.length+' · свежие '+freshQuotes+' · устаревшие '+staleQuotes+' · ошибок обновления '+quoteErrors+'</small></div><span class="freshness-date">'+clean(moscowDate())+'</span></div><div class="idea-summary"><b>Результат сканирования</b><span>Вселенная TQBR · выбрано '+pool.length+' бумаг · проверено '+out.length+' из '+pool.length+' самых оборотных · без свежей котировки '+out.filter(x=>x.quoteStale).length+' · котировки запрошены отдельно по каждому тикеру · LONG '+out.filter(x=>x.status==='long').length+' · SHORT '+out.filter(x=>x.status==='short').length+' · наблюдение '+out.filter(x=>x.status==='neutral').length+' · '+failed+' ошибок · '+staleHistory+' устаревших историй</span><p>Для подтверждённых сигналов нужна свежая котировка. Если котировка устарела или отсутствует, техническая картина показывается только как «Наблюдение» — без LONG/SHORT. История старше '+scannerSettings.maxHistoryAge+' торговых сессий MOEX исключается; праздники и переносы учитываются по официальному календарю биржи.</p></div><div class="scanner-search-wrap"><span class="scanner-search-icon" aria-hidden="true">⌕</span><input id="scannerSearch" class="scanner-search" type="search" placeholder="Найти бумагу по названию или тикеру" autocomplete="off" aria-label="Поиск бумаги в результатах сканера"><button type="button" class="scanner-search-clear" id="scannerSearchClear" aria-label="Очистить поиск">×</button></div><div class="signal-filter-row"><button class="signal-filter active" data-signal-filter="all">Все идеи</button><button class="signal-filter" data-signal-filter="long">LONG · покупки</button><button class="signal-filter" data-signal-filter="short">SHORT · продажи</button><button class="signal-filter" data-signal-filter="neutral">Наблюдение</button></div><div class="ideas-grid">'+out.map(card).join('')+'</div>':'<div class="freshness-empty"><b>Нет бумаг, прошедших проверку актуальности</b><p>Свежие котировки есть, но свечная история по выбранным инструментам не прошла проверку. Повторите сканирование во время торгов.</p></div>';
  if(diagnostics.length){$('signalsBody').insertAdjacentHTML('afterbegin',diagnosticPanel());bindDiagnosticPanel()}
  document.querySelectorAll('[data-signal]').forEach(b=>b.onclick=()=>openDetail(b.dataset.signal));
  let activeSignalFilter='all';const applySignalFilters=()=>{const query=String($('scannerSearch')?.value||'').trim().toLocaleLowerCase('ru-RU');let visible=0;document.querySelectorAll('[data-signal]').forEach(z=>{const signal=state.signals.find(x=>x.SECID===z.dataset.signal);const matchesDirection=activeSignalFilter==='all'||z.dataset.direction===activeSignalFilter;const matchesQuery=!query||!!signal&&(String(signal.SECID||'').toLocaleLowerCase('ru-RU').includes(query)||issuerName(signal).toLocaleLowerCase('ru-RU').includes(query));const show=matchesDirection&&matchesQuery;z.classList.toggle('filtered-out',!show);if(show)visible++});const empty=$('scannerSearchEmpty');if(empty)empty.hidden=visible!==0;const clear=$('scannerSearchClear');if(clear)clear.classList.toggle('visible',!!query)};document.querySelectorAll('[data-signal-filter]').forEach(b=>b.onclick=()=>{activeSignalFilter=b.dataset.signalFilter;document.querySelectorAll('[data-signal-filter]').forEach(z=>z.classList.toggle('active',z===b));applySignalFilters()});const search=$('scannerSearch');if(search)search.addEventListener('input',applySignalFilters);const clearSearch=$('scannerSearchClear');if(clearSearch)clearSearch.onclick=()=>{if(search){search.value='';search.focus()}applySignalFilters()};
  document.querySelectorAll('[data-add-trade]').forEach(b=>b.onclick=e=>{e.stopPropagation();const x=state.signals.find(z=>z.SECID===b.dataset.addTrade);if(x)openTradeModal('new',{...x,name:issuerName(x),entry:x.last})});
  document.querySelectorAll('[data-copy-idea]').forEach(b=>b.onclick=e=>{e.stopPropagation();const x=state.signals.find(z=>z.SECID===b.dataset.copyIdea);if(!x)return;const msg=[issuerName(x)+' · '+x.SECID,'Сценарий: '+(x.status==='long'?'LONG':x.status==='short'?'SHORT':'наблюдение'),'Цена: '+fmt(x.last,2)+' ₽','Котировка: '+x.quoteTime+' · '+(x.quoteAge===null?'возраст н/д':x.quoteAge+' мин назад'),'Рейтинг качества: '+(x.qualityScore||0)+'/100 · '+(x.qualityLabel||'')+' · модель: '+(x.modelLabel||'не подтверждена')+' · Оценка LONG: '+x.longScore+'/12 · SHORT: '+x.shortScore+'/12','RSI: '+fmt(x.rsi,1)+' · ADX: '+fmt(x.adx,1)+' · Stochastic: '+fmt(x.stoch,1),'Факторы: '+(x.reasons||[]).join('; '),'Риски: '+(x.risks||[]).join('; '),'Расчётный стоп: '+fmt(x.stop,2)+' ₽','Расчётная цель: '+fmt(x.target,2)+' ₽','Проверить ликвидность и доступность шорта; не является инвестиционной рекомендацией.'].join('\n');if(navigator.clipboard?.writeText)navigator.clipboard.writeText(msg).then(()=>toast('Карточка '+x.SECID+' скопирована')).catch(()=>toast('Не удалось скопировать карточку'));else toast('Копирование недоступно в этом браузере')});
  toast('Проверено '+out.length+' бумаг по свежим котировкам MOEX');
 }catch(error){
  console.error('Scanner failed',error);recordError('E9001','Общее сканирование',error?.message||'Неизвестная ошибка');state.signals=[];$('bullCount').textContent='0 / 0';
  $('signalsBody').innerHTML='<div class="freshness-empty"><b>Не удалось завершить сканирование · E9001</b><p>'+clean(error?.message||'Ошибка получения данных MOEX')+'</p>'+diagnosticPanel()+'<button class="primary-btn" id="retryFreshScan">Повторить сканирование</button></div>';
  bindDiagnosticPanel();const retry=$('retryFreshScan');if(retry)retry.onclick=scan;
 }finally{clearInterval(ticker);if(runButton){runButton.disabled=false;runButton.textContent='↻ Обновить и сканировать'}}
}
const researchState={loaded:false,loading:false,tab:'calendar',strength:[],news:[],events:[],peersGroup:'banks'};
const peerGroups={banks:{name:'Банки',tickers:['SBER','SBERP','VTBR','T','TCSG','BSPB','SVCB','CBOM']},oil:{name:'Нефть и газ',tickers:['GAZP','LKOH','ROSN','NVTK','TATN','SNGS','SNGSP','TRNFP','RNFT']},metals:{name:'Металлы',tickers:['GMKN','NLMK','CHMF','MAGN','ALRS','PLZL','PHOR','RUAL','ENPG']},tech:{name:'Технологии',tickers:['YDEX','YNDX','VKCO','POSI','ASTR','HEAD','OZON']},consumer:{name:'Потребительский сектор',tickers:['MGNT','FIVE','X5','BELU','MVID','FIXP','WUSH']}};
function researchTab(tab){researchState.tab=tab;document.querySelectorAll('[data-research-tab]').forEach(b=>b.classList.toggle('active',b.dataset.researchTab===tab));document.querySelectorAll('[data-research-pane]').forEach(p=>p.classList.toggle('hidden',p.dataset.researchPane!==tab));if(tab==='peers')renderPeers()}
function renderResearch(){if(researchState.loading)return;researchState.loading=true;Promise.allSettled([loadDividendCalendar(),loadRelativeStrength(),loadMoexNews()]).finally(()=>{researchState.loading=false;researchState.loaded=true;renderPeers()})}
async function loadDividendCalendar(){
 const el=$('calendarResults');if(!el)return;el.innerHTML='<div class="loading"><span class="spinner"></span> Проверяем дивидендные события MOEX…</div>';
 const pool=[...state.all.shares].filter(x=>x.SECID&&Number(x.turnover)>0).sort((a,b)=>b.turnover-a.turnover).slice(0,24);
 if(!pool.length){el.innerHTML='<div class="research-empty">Сначала дождитесь загрузки котировок акций.</div>';return}
 const found=[];for(let i=0;i<pool.length;i+=6){await Promise.all(pool.slice(i,i+6).map(async x=>{try{const j=await getJSON(API+'/securities/'+encodeURIComponent(x.SECID)+'/dividends.json?iss.meta=off&limit=12',9000);tableRows(j.dividends||j.data).forEach(r=>{const date=r.registryclosedate||r.registry_close_date||r.date||r.recommenddate||r.recommend_date;if(date)found.push({ticker:x.SECID,name:issuerName(x),date:String(date).slice(0,10),value:r.value??r.dividend??null,currency:r.currencyid||r.currency||'RUB',period:r.period||''})})}catch(e){}}))}
 const today=new Date();today.setHours(0,0,0,0);const unique=[...new Map(found.map(x=>[x.ticker+'|'+x.date,x])).values()].filter(x=>{const d=new Date(x.date);return !Number.isNaN(+d)&&d>=new Date(today.getTime()-45*86400000)}).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,60);researchState.events=unique;
 el.innerHTML=unique.length?unique.map(x=>'<article class="research-row"><div class="research-date"><b>'+clean(new Date(x.date+'T00:00:00').toLocaleDateString('ru-RU',{day:'2-digit',month:'short'}))+'</b><small>'+clean(x.date.slice(0,4))+'</small></div><div class="research-row-main"><b>'+clean(x.ticker)+' · '+clean(x.name)+'</b><small>Дата реестра / событие из MOEX ISS'+(x.period?' · '+clean(x.period):'')+'</small></div><div class="research-row-value">'+(x.value!==null?fmt(x.value,2)+' '+clean(x.currency):'Сумма н/д')+'</div><button class="research-open" data-open-ticker="'+clean(x.ticker)+'">Карточка</button></article>').join(''):'<div class="research-empty"><b>В публичном ответе MOEX ISS не найдено предстоящих дивидендных дат.</b><br>Это не означает, что корпоративных событий нет. Проверьте официальный календарь эмитента и MOEX. Исторические и будущие события могут быть недоступны через этот endpoint.</div>';
 el.querySelectorAll('[data-open-ticker]').forEach(b=>b.onclick=()=>openDetail(b.dataset.openTicker));
}
async function loadRelativeStrength(){
 const el=$('strengthResults');if(!el)return;el.innerHTML='<div class="loading"><span class="spinner"></span> Сравниваем доходность акций с IMOEX…</div>';
 const pool=[...state.all.shares].filter(x=>Number(x.turnover)>0).sort((a,b)=>b.turnover-a.turnover).slice(0,32);
 if(!pool.length){el.innerHTML='<div class="research-empty">Нет котировок для расчёта.</div>';return}
 const index=state.indexCandles.map(x=>Number(x.close)).filter(v=>Number.isFinite(v)&&v>0),idx1=index.length>21?(index.at(-1)/index.at(-21)-1)*100:null,idx3=index.length>61?(index.at(-1)/index.at(-61)-1)*100:null;
 const results=[];for(let i=0;i<pool.length;i+=4){await Promise.all(pool.slice(i,i+4).map(async x=>{try{const j=await getJSON(API+'/engines/stock/markets/shares/boards/TQBR/securities/'+encodeURIComponent(x.SECID)+'/candles.json?interval=24&iss.meta=off&limit=75',12000);const c=tableRows(j.candles).map(z=>Number(z.close)).filter(v=>Number.isFinite(v)&&v>0);if(c.length<22)return;const m1=(c.at(-1)/c.at(-Math.min(21,c.length))-1)*100,m3=c.length>=62?(c.at(-1)/c.at(-62)-1)*100:null;results.push({...x,ret1:m1,ret3:m3,rel1:idx1===null?null:m1-idx1,rel3:idx3===null||m3===null?null:m3-idx3})}catch(e){}}))}
 researchState.strength=results.sort((a,b)=>(b.rel1??b.ret1)-(a.rel1??a.ret1));
 el.innerHTML=results.length?'<div class="research-table-wrap"><table class="research-table"><thead><tr><th>ЭМИТЕНТ</th><th>1 МЕС.</th><th>IMOEX</th><th>ОТНОСИТЕЛЬНАЯ СИЛА</th><th>3 МЕС.</th></tr></thead><tbody>'+results.map(x=>'<tr><td><button class="research-ticker" data-open-ticker="'+clean(x.SECID)+'">'+clean(x.SECID)+'</button><small>'+clean(issuerName(x))+'</small></td><td class="'+(x.ret1>=0?'positive':'negative')+'">'+pct(x.ret1)+'</td><td class="muted">'+(idx1===null?'—':pct(idx1))+'</td><td class="'+(x.rel1>=0?'positive':'negative')+'">'+(x.rel1===null?'—':(x.rel1>0?'+':'')+fmt(x.rel1,2)+' п.п.')+'</td><td class="'+(x.ret3===null?'muted':x.ret3>=0?'positive':'negative')+'">'+(x.ret3===null?'—':pct(x.ret3))+'</td></tr>').join('')+'</tbody></table></div><p class="research-note">Выборка: '+results.length+' наиболее оборотных акций. 1 месяц ≈ 20 торговых сессий, 3 месяца ≈ 60. Для точного сравнения нужны совпадающие даты свечей.</p>':'<div class="research-empty">Не удалось получить дневные свечи для сравнения.</div>';
 el.querySelectorAll('[data-open-ticker]').forEach(b=>b.onclick=()=>openDetail(b.dataset.openTicker));
}
async function loadMoexNews(){
 const el=$('newsResults');if(!el)return;el.innerHTML='<div class="loading"><span class="spinner"></span> Запрашиваем новостную ленту MOEX…</div>';
 try{const j=await getJSON(API+'/sitenews.json?iss.meta=off&iss.only=sitenews&limit=100',12000),rows=tableRows(j.sitenews);researchState.news=rows;
 const rendered=rows.slice(0,50).map(r=>{const title=r.title||r.name||r.text||'Новость MOEX',date=r.date||r.published_at||r.created_at||'',ticker=state.all.shares.find(x=>title.toLowerCase().includes(x.SECID.toLowerCase())||title.toLowerCase().includes(issuerName(x).toLowerCase()));const url=r.url&&/^https:\/\//.test(r.url)?r.url:'https://www.moex.com/ru/news/';return'<article class="research-news"><div class="research-news-meta"><span>'+clean(date?new Date(date).toLocaleString('ru-RU'):'Дата не указана')+'</span><span>'+(ticker?'<b>'+clean(ticker.SECID)+'</b>':'РЫНОК')+'</span></div><a href="'+clean(url)+'" target="_blank" rel="noopener">'+clean(title)+'</a><small>Источник: Московская биржа · тональность автоматически не оценивается</small></article>'}).join('');
 el.innerHTML=rendered||'<div class="research-empty">Лента MOEX ISS не вернула новости.</div>';
 }catch(e){el.innerHTML='<div class="research-empty"><b>Не удалось загрузить ленту MOEX ISS.</b><br>'+clean(e.message||'Ошибка запроса')+'<br>Первоисточник: <a href="https://www.moex.com/ru/news/" target="_blank" rel="noopener">Новости Московской биржи ↗</a>. Для новостных лент эмитентов и оценки тональности потребуется серверный агрегатор.</div>'}
}
function renderPeers(){
 const el=$('peerResults'),sel=$('peerGroup');if(!el||!sel)return;const group=peerGroups[sel.value]||peerGroups.banks,rows=group.tickers.map(t=>state.all.shares.find(x=>x.SECID===t)).filter(Boolean);
 el.innerHTML=rows.length?'<div class="research-table-wrap"><table class="research-table"><thead><tr><th>КОМПАНИЯ</th><th>ЦЕНА</th><th>ЗА ДЕНЬ</th><th>ОБОРОТ</th><th>1 МЕС. *</th></tr></thead><tbody>'+rows.map(x=>{const s=researchState.strength.find(z=>z.SECID===x.SECID);return'<tr><td><button class="research-ticker" data-open-ticker="'+clean(x.SECID)+'">'+clean(x.SECID)+'</button><small>'+clean(issuerName(x))+'</small></td><td>'+fmt(x.price,2)+' ₽</td><td class="'+(x.change>=0?'positive':'negative')+'">'+pct(x.change)+'</td><td>'+money(x.turnover)+'</td><td class="'+(s?(s.ret1>=0?'positive':'negative'):'muted')+'">'+(s?pct(s.ret1):'Загрузка')+'</td></tr>'}).join('')+'</tbody></table></div><p class="research-note">* Доходность за 20 торговых сессий. Финансовые мультипликаторы не добавляются без проверенных отчётов.</p>':'<div class="research-empty">Нет котировок по выбранной группе. Дождитесь загрузки рынка акций.</div>';
 el.querySelectorAll('[data-open-ticker]').forEach(b=>b.onclick=()=>openDetail(b.dataset.openTicker));
}

let fundamentalRequestId=0;
function normalizeFundRows(payload){
 const aliases={year:['year','periodyear','reportyear','год'],period:['period','reportperiod','date','periodname','период','отчетныйпериод'],revenue:['revenue','totalrevenue','sales','выручка','netinterestincome'],profit:['netincome','netprofit','profitforperiod','profitloss','чистаяприбыль','прибыльубыток','netprofitloss'],assets:['totalassets','assets','активы','итогоактивов'],equity:['equity','totalequity','shareholdersequity','capital','капитал','собственныйкапитал'],debt:['totaldebt','debt','borrowings','loansandborrowings','заемныесредства','долг'],ebitda:['ebitda','adjustedebitda']};
 const norm=s=>String(s??'').toLowerCase().replace(/[^a-zа-яё0-9]/gi,'');
 const numeric=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
 const get=(o,names)=>{for(const k of Object.keys(o||{})){if(names.includes(norm(k))&&numeric(o[k]))return Number(o[k])}return null};
 const rows=[];
 const add=arr=>{if(!Array.isArray(arr))return;for(const item of arr){if(!item||typeof item!=='object'||Array.isArray(item))continue;const r={raw:item};for(const k of Object.keys(aliases))r[k]=get(item,aliases[k]);if(r.year===null){const v=Object.values(item).find(v=>typeof v==='string'&&/(19|20)\d{2}/.test(v));if(v)r.year=Number(String(v).match(/(19|20)\d{2}/)[0])}if(Object.keys(aliases).some(k=>r[k]!==null))rows.push(r)}};
 if(Array.isArray(payload))add(payload);else if(payload&&typeof payload==='object'){for(const key of ['data','rows','items','fundamentals','statements','results'])if(Array.isArray(payload[key]))add(payload[key]);if(!rows.length)for(const value of Object.values(payload))if(Array.isArray(value))add(value)}
 const unique=new Map();for(const r of rows){const key=String(r.year??r.period??JSON.stringify(r.raw));if(!unique.has(key))unique.set(key,r)}
 return [...unique.values()].sort((a,b)=>(Number(b.year)||0)-(Number(a.year)||0));
}
function fundNumber(v){if(v===null||v===undefined)return'—';return Number(v).toLocaleString('ru-RU',{maximumFractionDigits:1})}
async function renderFundamental(x){
 const request=++fundamentalRequestId,key='idea-fund-'+x.SECID;
 if(state.market!=='shares'){$('fundamentalForm').innerHTML='<div class="fundamental-empty">Отчётность доступна для акций.</div>';return}
 const issuerUrl='https://sfera.report/issuer/'+encodeURIComponent(x.SECID);
 const moexUrl='https://www.moex.com/ru/issue.aspx?board=TQBR&code='+encodeURIComponent(x.SECID);
 $('fundamentalForm').innerHTML='<div class="fundamental-toolbar"><div><b>Финансовая отчётность эмитента</b><small>Проверенные данные из опубликованных отчётов · СФЕРА</small></div><div class="fundamental-controls"><select id="fundStandard" aria-label="Стандарт отчётности"><option value="IFRS">МСФО</option><option value="RSBU">РСБУ</option></select><button class="primary-btn" id="reloadFund">Обновить</button></div></div><div class="fundamental-status" id="fundStatus"><span class="spinner"></span> Подключаемся к СФЕРЕ…</div><div class="fundamental-results" id="fundResults"></div><div class="fundamental-footer"><a href="'+issuerUrl+'" target="_blank" rel="noopener">Открыть отчётность эмитента в СФЕРЕ ↗</a><a href="'+moexUrl+'" target="_blank" rel="noopener">Карточка эмитента MOEX ↗</a></div>';
 let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}')}catch(e){}
 $('fundStandard').value=saved.standard||'IFRS';
 const status=$('fundStatus'),results=$('fundResults'),button=$('reloadFund');
 const load=async()=>{
  const standard=$('fundStandard').value;status.innerHTML='<span class="spinner"></span> Запрос '+standard+' · СФЕРА';results.innerHTML='';button.disabled=true;
  const endpoint='https://sfera.report/api/fundamentals/'+encodeURIComponent(x.SECID)+'?type='+standard;
  try{
   const data=await getJSON(endpoint,12000);
   if(request!==fundamentalRequestId||state.selected?.SECID!==x.SECID)return;
   const rows=normalizeFundRows(data);
   if(!rows.length){status.textContent='СФЕРА ответила, но не вернула распознанные строки отчётности для '+x.SECID+'.';results.innerHTML='<div class="fundamental-empty">Нет проверенных строк в ответе API. Возможно, у эмитента нет отчётности по выбранному стандарту. Попробуйте переключить МСФО / РСБУ или открыть отчёт напрямую.</div>';return}
   const latest=rows[0],prev=rows[1],growth=latest.revenue!==null&&prev?.revenue!==null&&prev.revenue!==0?(latest.revenue/prev.revenue-1)*100:null,roe=latest.profit!==null&&latest.equity!==null&&latest.equity!==0?latest.profit/latest.equity*100:null;
   const cards=[['Выручка',latest.revenue,'млн ₽'],['Чистая прибыль',latest.profit,'млн ₽'],['Активы',latest.assets,'млн ₽'],['Собственный капитал',latest.equity,'млн ₽'],['Долг',latest.debt,'млн ₽'],['EBITDA',latest.ebitda,'млн ₽'],['Рост выручки г/г',growth,'%'],['ROE · расчётный',roe,'%']];
   results.innerHTML='<div class="fund-period-line"><b>Последний доступный период: '+clean(String(latest.year??latest.period??'не указан'))+'</b><span>'+rows.length+' периодов в ответе API</span></div><div class="fundamental-metrics">'+cards.map(([label,value,unit])=>'<div class="fund-metric"><small>'+label+'</small><b>'+(value===null?'—':fundNumber(value))+'</b><span>'+(value===null?'нет данных':unit)+'</span></div>').join('')+'</div><div class="fundamental-table-wrap"><table class="fundamental-table"><thead><tr><th>Период</th><th>Выручка</th><th>Чистая прибыль</th><th>Активы</th><th>Капитал</th></tr></thead><tbody>'+rows.slice(0,8).map(r=>'<tr><td>'+clean(String(r.year??r.period??'—'))+'</td><td>'+fundNumber(r.revenue)+'</td><td>'+fundNumber(r.profit)+'</td><td>'+fundNumber(r.assets)+'</td><td>'+fundNumber(r.equity)+'</td></tr>').join('')+'</tbody></table></div><p class="fundamental-note">Суммы указаны в млн ₽ согласно формату СФЕРЫ. ROE — расчётное отношение прибыли к капиталу, не готовый показатель источника. Каждая строка должна сверяться с первичным отчётом.</p>';
   status.textContent='Загружено из СФЕРЫ · '+standard+' · '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
   try{localStorage.setItem(key,JSON.stringify({standard,loadedAt:Date.now()}))}catch(e){}
  }catch(e){if(request!==fundamentalRequestId)return;status.textContent='СФЕРА не ответила через встроенный API · '+(e.message||'ошибка сети');results.innerHTML='<div class="fundamental-empty"><b>Не удалось получить подтверждённую отчётность.</b><br>Сайт СФЕРЫ может быть доступен, но браузерный API-запрос блокируется CORS или сервером источника. GitHub Pages не может скрыто проксировать такой запрос. Для автоматической загрузки нужен отдельный серверный шлюз. До его настройки данные не показываются, чтобы не вводить в заблуждение.</div>'}
  finally{if(request===fundamentalRequestId)button.disabled=false}
 };
 $('fundStandard').onchange=load;button.onclick=load;load();
}
function atr(c,n=14){if(c.length<n+1)return null;let tr=[];for(let i=c.length-n;i<c.length;i++){let h=Number(c[i].high),l=Number(c[i].low),pc=Number(c[i-1].close);tr.push(Math.max(h-l,Math.abs(h-pc),Math.abs(l-pc)))}return tr.reduce((a,b)=>a+b,0)/tr.length}
function renderTradePlan(c){
 const signal=calcSignal(c),box=$('tradePlan');if(!box)return;
 if(signal.status==='neutral'||!signal.atr||!signal.last){box.innerHTML='<div class="plan-empty"><b>Нет подтверждённого сценария LONG или SHORT</b><span>Трендовые, импульсные и объёмные индикаторы пока не согласованы. Лучше дождаться более чистого сетапа.</span></div>';return}
 const isShort=signal.status==='short',entry=signal.last,risk=signal.atr*1.5,stop=isShort?entry+risk:entry-risk,target=isShort?entry-risk*2:entry+risk*2,ret=Math.abs(target/entry-1)*100,stopPct=Math.abs(stop/entry-1)*100,days=Math.max(5,Math.min(20,Math.round((entry/signal.atr)*.35)));
 box.innerHTML='<div class="plan-direction '+(isShort?'short':'long')+'">'+(isShort?'SHORT · сценарий на снижение':'LONG · сценарий на рост')+'</div><div class="plan-grid"><div><small>ВОЗМОЖНЫЙ ВХОД</small><b>'+fmt(entry,2)+' ₽</b></div><div><small>ЦЕЛЬ ВЫХОДА</small><b class="'+(isShort?'negative':'positive')+'">'+fmt(target,2)+' ₽</b></div><div><small>ЗАЩИТНЫЙ СТОП</small><b class="'+(isShort?'positive':'negative')+'">'+fmt(stop,2)+' ₽</b></div><div><small>ГОРИЗОНТ</small><b>'+days+'–'+(days+5)+' сессий</b></div><div><small>ПОТЕНЦИАЛ ДО ЦЕЛИ</small><b>'+fmt(ret,2)+'%</b></div><div><small>РИСК ДО СТОПА</small><b>'+fmt(stopPct,2)+'%</b></div></div><div class="plan-scores">LONG '+signal.longScore+'/12 · SHORT '+signal.shortScore+'/12 · ADX '+fmt(signal.adx,1)+' · RSI '+fmt(signal.rsi,1)+'</div><div class="position-calc"><b>Калькулятор позиции</b><div class="position-inputs"><label>Капитал, ₽<input id="positionCapital" type="number" min="0" value="100000"></label><label>Риск на сделку, %<input id="positionRisk" type="number" min=".1" max="5" step=".1" value="1"></label></div><div id="positionResult" class="position-result"></div></div><p class="plan-foot">Расчёт: ATR(14) × 1,5 для стопа и 2R для цели. Для SHORT учтите доступность бумаги для займа, ставку заёмных средств, требования брокера, дивидендные даты и риск гэпа. Комиссии и проскальзывание не учтены. Не прогноз и не гарантия доходности.</p>';
 const calc=()=>{const capital=Math.max(0,Number($('positionCapital').value)||0),riskPct=Math.max(.1,Math.min(5,Number($('positionRisk').value)||1)),riskCash=capital*riskPct/100,qty=Math.min(Math.floor(capital/entry),Math.floor(riskCash/Math.abs(entry-stop))),cost=qty*entry;$('positionResult').innerHTML='Количество: <b>'+qty.toLocaleString('ru-RU')+' шт.</b> · Объём позиции: <b>'+fmt(cost,0)+' ₽</b> · Расчётный риск до стопа: <b>'+fmt(qty*Math.abs(entry-stop),0)+' ₽</b>'};$('positionCapital').oninput=calc;$('positionRisk').oninput=calc;calc();
}
function renderTechnicalStats(c){const closes=c.map(x=>Number(x.close)).filter(Number.isFinite),s20=sma(closes,20),s50=sma(closes,50),r=rsi(closes),m=ema(closes,12)-ema(closes,26),vol=atr(c),recent=c.slice(-20),support=Math.min(...recent.map(x=>Number(x.low)).filter(Number.isFinite)),resistance=Math.max(...recent.map(x=>Number(x.high)).filter(Number.isFinite)),last=closes.at(-1);const rows=[['SMA 20',s20===null?'—':fmt(s20,2)+' ₽'],['SMA 50',s50===null?'—':fmt(s50,2)+' ₽'],['RSI (14)',r===null?'—':fmt(r,1)+(r>=70?' · перекупленность':r<=30?' · перепроданность':'')],['MACD',Number.isFinite(m)?fmt(m,3):'—'],['ATR (14)',vol===null?'—':fmt(vol,2)+' ₽'],['Поддержка · 20 сессий',Number.isFinite(support)?fmt(support,2)+' ₽':'—'],['Сопротивление · 20 сессий',Number.isFinite(resistance)?fmt(resistance,2)+' ₽':'—'],['Цена к SMA20',s20&&last?pct((last/s20-1)*100):'—']];$('technicalStats').innerHTML=rows.map(([k,v])=>'<div class="tech-stat"><small>'+k+'</small><b>'+v+'</b></div>').join('')}
function renderSignalPriority(signal){
 const el=$('signalPriority');if(!el)return;
 if(!signal){el.innerHTML='<div class="signal-priority-empty"><b>Карточка открыта из списка инструментов</b><span>Для этого инструмента нет сигнала из последнего сканирования. Ниже доступны технический анализ и график.</span></div>';return}
 const isLong=signal.status==='long',isShort=signal.status==='short',side=isLong?'long':isShort?'short':'neutral',label=isLong?'LONG · сценарий на рост':isShort?'SHORT · сценарий на снижение':'НАБЛЮДЕНИЕ · нет подтверждённого направления';
 const factors=(signal.reasons||[]).slice(0,5).map(v=>'<li>'+clean(v)+'</li>').join('');
 const risks=(signal.risks||[]).map(v=>'<span class="priority-risk">! '+clean(v)+'</span>').join('');
 const stopPct=signal.entry&&signal.stop?Math.abs(signal.stop-signal.entry)/signal.entry*100:null,targetPct=signal.entry&&signal.target?Math.abs(signal.target-signal.entry)/signal.entry*100:null;
 const rr=stopPct>0&&targetPct>0?targetPct/stopPct:null;
 el.innerHTML='<div class="signal-priority-card '+side+'"><div class="priority-top"><div><span class="priority-eyebrow">СИГНАЛ ПОСЛЕДНЕГО СКАНИРОВАНИЯ</span><h3>'+label+'</h3><p>Качество '+(signal.qualityScore||0)+'/100 · '+clean(signal.qualityLabel||'')+' · '+clean(signal.modelLabel||'')+'</p></div><span class="priority-fresh">● '+clean(signal.quoteTime||'Время н/д')+' · '+(Number.isFinite(signal.quoteAge)?signal.quoteAge+' мин':'возраст н/д')+'</span></div><div class="priority-price-row"><div><small>ТЕКУЩАЯ ЦЕНА</small><b>'+fmt(signal.last,2)+' ₽</b></div><div><small>RSI · 14</small><b>'+fmt(signal.rsi,1)+'</b></div><div><small>ADX</small><b>'+fmt(signal.adx,1)+'</b></div><div><small>ОБЪЁМ / СРЕДНИЙ</small><b>'+(signal.volRatio===null?'—':fmt(signal.volRatio,2)+'×')+'</b></div></div><div class="priority-levels"><div><small>ОРИЕНТИР ВХОДА</small><b>'+fmt(signal.entry,2)+' ₽</b></div><div><small>ЗАЩИТНЫЙ СТОП</small><b>'+fmt(signal.stop,2)+' ₽ <i>('+fmt(stopPct,1)+'%)</i></b></div><div><small>ЦЕЛЬ</small><b>'+fmt(signal.target,2)+' ₽ <i>('+fmt(targetPct,1)+'%)</i></b></div><div><small>РИСК / ПРИБЫЛЬ</small><b>'+(rr?('1 : '+fmt(rr,2)):'—')+'</b></div></div><div class="priority-explain"><div><b>Почему появился сигнал</b><ul>'+(factors||'<li>Нет выраженных подтверждающих факторов.</li>')+'</ul></div><div class="priority-risks"><b>Что может помешать</b><div>'+(risks||'<span>Отдельные риски индикаторами не выделены; это не означает отсутствия рыночного риска.</span>')+'</div></div></div><p class="priority-disclaimer">Уровни рассчитаны автоматически по ATR(14): стоп 1,5 ATR, цель 2R. Для SHORT отдельно проверьте возможность займа бумаги, стоимость займа и риск гэпа. Это технический сценарий, не индивидуальная инвестиционная рекомендация.</p></div>';
}
function openDetail(id){let x=Object.values(state.all).flat().find(z=>z.SECID===id);if(!x)return;state.selected=x;$('marketLayout').classList.add('hidden');$('overviewDashboard').classList.add('hidden');$('scannerSection').classList.add('hidden');$('detailSection').classList.remove('hidden');$('detailTitle').textContent=x.SECID+' · '+issuerName(x);$('detailIssuerLogo').innerHTML=issuerLogo(x);$('detailSubtitle').textContent=config[state.market].subtitle;$('detailFav').textContent=state.favorites.includes(id)?'★ В избранном':'☆ В избранное';$('detailStats').innerHTML=[['Последняя цена',fmt(x.price,2)],['Изменение',pct(x.change)],['Оборот',money(x.turnover)],['Диапазон дня',fmt(x.LOW,2)+' — '+fmt(x.HIGH,2)]].map(z=>'<div class="detail-stat"><small>'+z[0]+'</small><b>'+z[1]+'</b></div>').join('');renderSignalPriority(state.signals.find(z=>z.SECID===id));renderFundamental(x);loadCandles(id)}
async function loadCandles(id){
 const request=++state.candleRequestId,range=state.chartRange||'3M';
 const ranges={'1D':{interval:1,limit:500},'1W':{interval:10,limit:500},'1M':{interval:60,limit:500},'3M':{interval:24,limit:66},'6M':{interval:24,limit:132},'1Y':{interval:24,limit:264},'3Y':{interval:24,limit:500}};
 const cfg=ranges[range]||ranges['3M'];$('detailChart').innerHTML='<div class="chart-loading"><span class="spinner"></span> Загружаем свечи MOEX · '+range+'</div>';
 try{
  const route=state.market==='shares'?'/engines/stock/markets/shares/boards/TQBR/securities/':state.market==='bonds'?'/engines/stock/markets/bonds/securities/':'/engines/futures/markets/forts/securities/';
  const j=await getJSON(API+route+encodeURIComponent(id)+'/candles.json?interval='+cfg.interval+'&iss.meta=off&limit='+cfg.limit,18000);
  if(request!==state.candleRequestId)return;const candles=tableRows(j.candles);
  if(!candles.length){$('detailChart').innerHTML='<div class="chart-error"><b>История за выбранный период не найдена</b><span>Попробуйте соседний диапазон или повторите запрос.</span><button class="primary-btn" id="retryCandles">Повторить</button></div>';$('retryCandles').onclick=()=>loadCandles(id);return}
  state.candles=candles;drawChart(candles);
 }catch(e){if(request!==state.candleRequestId)return;$('detailChart').innerHTML='<div class="chart-error"><b>Не удалось загрузить свечи MOEX</b><span>'+clean(e.message||'Ошибка соединения')+'</span><button class="primary-btn" id="retryCandles">Повторить</button></div>';$('retryCandles').onclick=()=>loadCandles(id)}
}
async function refreshDetailLive(){
 if(state.liveBusy||!state.selected||$('detailSection').classList.contains('hidden')||document.hidden)return;state.liveBusy=true;
 try{
  const id=state.selected.SECID,route=state.market==='shares'?'/engines/stock/markets/shares/boards/TQBR/securities/':state.market==='bonds'?'/engines/stock/markets/bonds/securities/':'/engines/futures/markets/forts/securities/';
  const j=await getJSON(API+route+encodeURIComponent(id)+'.json?iss.meta=off&iss.only=marketdata&marketdata.columns=SECID,LAST,LASTCHANGEPRCNT,VALTODAY,UPDATETIME',10000),m=tableRows(j.marketdata)[0];
  if(m&&state.selected?.SECID===id){
   const price=Number(m.LAST),change=Number(m.LASTCHANGEPRCNT);if(Number.isFinite(price)&&price>0)state.selected.price=price;if(Number.isFinite(change))state.selected.change=change;if(m.VALTODAY!==null&&m.VALTODAY!==undefined)state.selected.turnover=Number(m.VALTODAY)||state.selected.turnover;
   $('detailStats').innerHTML=[['Последняя цена',fmt(state.selected.price,2)],['Изменение',pct(state.selected.change)],['Оборот',money(state.selected.turnover)],['Диапазон дня',fmt(state.selected.LOW,2)+' — '+fmt(state.selected.HIGH,2)]].map(z=>'<div class="detail-stat"><small>'+z[0]+'</small><b>'+z[1]+'</b></div>').join('');
   const stamp=$('chartLiveStamp');if(stamp)stamp.textContent='Обновлено '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  }await loadCandles(id);
 }catch(e){const stamp=$('chartLiveStamp');if(stamp)stamp.textContent='Нет свежего обновления · '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}
 finally{state.liveBusy=false}
}
function drawChart(a){
 renderTradePlan(a);renderTechnicalStats(a);
 const d=a.map(x=>({o:Number(x.open),h:Number(x.high),l:Number(x.low),c:Number(x.close),v:Number(x.volume)||0,t:String(x.begin||'')})).filter(x=>[x.o,x.h,x.l,x.c].every(Number.isFinite));
 if(d.length<2){$('detailChart').innerHTML='<div class="empty-state">Недостаточно данных для построения графика.</div>';return}
 const W=1100,H=500,L=92,R=28,T=26,priceBottom=330,volumeTop=365,volumeBottom=438,PW=W-L-R,PH=priceBottom-T,min=Math.min(...d.map(x=>x.l)),max=Math.max(...d.map(x=>x.h)),span=max-min||Math.max(Math.abs(max)*.02,1),lo=min-span*.07,hi=max+span*.07;
 const xAt=i=>L+(i+.5)/d.length*PW,yAt=v=>T+(hi-v)/(hi-lo)*PH,maxVol=Math.max(1,...d.map(x=>x.v)),step=PW/d.length,bodyW=Math.max(2,Math.min(11,step*.62));
 const ma20=d.map((_,i)=>i>=19?sma(d.slice(0,i+1).map(x=>x.c),20):null),ma50=d.map((_,i)=>i>=49?sma(d.slice(0,i+1).map(x=>x.c),50):null),fmtAxis=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:v>=1000?0:2});
 const grid=Array.from({length:6},(_,i)=>{const y=T+i*PH/5,val=hi-i*(hi-lo)/5;return '<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" class="chart-gridline"/><text x="'+(L-12)+'" y="'+(y+5)+'" text-anchor="end" class="chart-axis-label">'+fmtAxis(val)+'</text>'}).join('');
 const candleParts=d.map((x,i)=>{const up=x.c>=x.o,color=up?'#15956e':'#d05b62',cx=xAt(i),top=yAt(Math.max(x.o,x.c)),bottom=yAt(Math.min(x.o,x.c)),bh=Math.max(2,bottom-top),vh=x.v/maxVol*(volumeBottom-volumeTop),volY=volumeBottom-vh;return '<line x1="'+cx+'" y1="'+yAt(x.h)+'" x2="'+cx+'" y2="'+yAt(x.l)+'" stroke="'+color+'" stroke-width="1.5"/><rect x="'+(cx-bodyW/2)+'" y="'+top+'" width="'+bodyW+'" height="'+bh+'" rx=".7" fill="'+color+'"/><rect x="'+(cx-bodyW/2)+'" y="'+volY+'" width="'+bodyW+'" height="'+vh+'" fill="'+color+'" opacity=".32"/>'});
 const line=(values,color)=>{let p=values.map((v,i)=>v===null?null:[xAt(i),yAt(v)]).filter(Boolean);if(p.length<2)return'';return '<path d="'+p.map((q,i)=>(i?'L':'M')+q[0].toFixed(2)+' '+q[1].toFixed(2)).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'};
 const ticks=Array.from({length:Math.min(6,d.length)},(_,i)=>{const ix=Math.round(i*(d.length-1)/(Math.min(6,d.length)-1)),x=xAt(ix),raw=d[ix].t,label=raw.length>=10?raw.slice(0,10):raw;return '<line x1="'+x+'" y1="'+volumeBottom+'" x2="'+x+'" y2="'+(volumeBottom+5)+'" class="chart-tick"/><text x="'+x+'" y="474" text-anchor="'+(i===0?'start':i===Math.min(6,d.length)-1?'end':'middle')+'" class="chart-axis-label">'+clean(label)+'</text>'}).join('');
 const last=d.at(-1),lastY=yAt(last.c),lastColor=last.c>=last.o?'#15956e':'#d05b62',legend='<div class="chart-legend"><span><i style="background:#15956e"></i> Рост</span><span><i style="background:#d05b62"></i> Снижение</span>'+(state.showSMA20?'<span><i style="background:#4779d4"></i> SMA 20</span>':'')+(state.showSMA50?'<span><i style="background:#b88735"></i> SMA 50</span>':'')+'<b>'+fmtAxis(last.c)+' ₽</b></div>';
 const svg='<svg class="price-chart-svg candle-chart-svg" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Интерактивный свечной график"><defs><clipPath id="priceClip"><rect x="'+L+'" y="'+T+'" width="'+PW+'" height="'+PH+'"/></clipPath><clipPath id="volumeClip"><rect x="'+L+'" y="'+volumeTop+'" width="'+PW+'" height="'+(volumeBottom-volumeTop)+'"/></clipPath></defs>'+grid+'<line x1="'+L+'" y1="'+priceBottom+'" x2="'+(W-R)+'" y2="'+priceBottom+'" class="chart-axis-line"/><line x1="'+L+'" y1="'+volumeTop+'" x2="'+(W-R)+'" y2="'+volumeTop+'" class="chart-axis-line"/><text x="'+L+'" y="'+(volumeTop-9)+'" class="chart-pane-label">ОБЪЁМ</text><g clip-path="url(#priceClip)">'+candleParts.join('')+(state.showSMA20?line(ma20,'#4779d4'):'')+(state.showSMA50?line(ma50,'#b88735'):'')+'<line x1="'+L+'" y1="'+lastY+'" x2="'+(W-R)+'" y2="'+lastY+'" stroke="'+lastColor+'" stroke-opacity=".48" stroke-dasharray="6 5" vector-effect="non-scaling-stroke"/></g><g clip-path="url(#volumeClip)">'+candleParts.map(x=>x.slice(x.lastIndexOf('<rect'))).join('')+'</g>'+ticks+'<circle cx="'+xAt(d.length-1)+'" cy="'+lastY+'" r="4.5" fill="'+lastColor+'" stroke="#fff" stroke-width="2"/><g id="chartCrosshair" visibility="hidden" pointer-events="none"><line id="chartCrossV" x1="'+xAt(d.length-1)+'" y1="'+T+'" x2="'+xAt(d.length-1)+'" y2="'+volumeBottom+'" stroke="#71839a" stroke-dasharray="4 4"/><line id="chartCrossH" x1="'+L+'" y1="'+lastY+'" x2="'+(W-R)+'" y2="'+lastY+'" stroke="#71839a" stroke-dasharray="4 4"/><circle id="chartCrossDot" cx="'+xAt(d.length-1)+'" cy="'+lastY+'" r="5" fill="'+lastColor+'" stroke="#fff" stroke-width="2"/></g><rect id="chartHitArea" x="'+L+'" y="'+T+'" width="'+PW+'" height="'+PH+'" fill="transparent" style="cursor:crosshair;touch-action:pan-y"/></svg>';
 $('detailChart').innerHTML=svg+legend+'<div class="chart-readout" id="chartReadout">Коснитесь свечи, чтобы увидеть OHLC и объём · '+clean(last.t)+'</div>';
 const hit=$('chartHitArea'),svgEl=hit?.ownerSVGElement;
 const selectCandle=e=>{if(!svgEl)return;const rect=svgEl.getBoundingClientRect(),px=(e.clientX-rect.left)/rect.width*W,idx=Math.max(0,Math.min(d.length-1,Math.floor((px-L)/PW*d.length))),c=d[idx],cx=xAt(idx),cy=yAt(c.c),cross=$('chartCrosshair');cross.setAttribute('visibility','visible');$('chartCrossV').setAttribute('x1',cx);$('chartCrossV').setAttribute('x2',cx);$('chartCrossH').setAttribute('y1',cy);$('chartCrossH').setAttribute('y2',cy);$('chartCrossDot').setAttribute('cx',cx);$('chartCrossDot').setAttribute('cy',cy);$('chartReadout').innerHTML='<b>'+clean(c.t)+'</b><span>ОТКР. '+fmt(c.o,2)+'</span><span>МАКС. '+fmt(c.h,2)+'</span><span>МИН. '+fmt(c.l,2)+'</span><span>ЗАКР. '+fmt(c.c,2)+'</span><span>ОБЪЁМ '+Number(c.v).toLocaleString('ru-RU')+' ед.</span>'};
 hit?.addEventListener('pointermove',selectCandle);hit?.addEventListener('pointerdown',e=>{selectCandle(e);e.preventDefault()});
 const live=$('chartLiveStamp');if(live)live.textContent='Свечи MOEX · '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
}
$('showAdvancers').onclick=()=>{setView('shares');$('changeFilter').value='up';render()};$('showDecliners').onclick=()=>{setView('shares');$('changeFilter').value='down';render()};$('showTurnover').onclick=()=>{setView('shares');$('changeFilter').value='all';$('sortSelect').value='turnover';render()};$('overviewScanner').onclick=()=>setView('scanner');
$('detailFav').onclick=()=>{if(state.selected)toggleFav(state.selected.SECID);$('detailFav').textContent=state.favorites.includes(state.selected.SECID)?'★ В избранном':'☆ В избранное'};$('backBtn').onclick=()=>{$('detailSection').classList.add('hidden');if(state.view==='scanner'){$('marketLayout').classList.add('hidden');$('scannerSection').classList.remove('hidden')}else{$('marketLayout').classList.remove('hidden');$('overviewDashboard').classList.toggle('hidden',state.view!=='overview')}};document.querySelectorAll('[data-chart-range]').forEach(b=>b.onclick=()=>{state.chartRange=b.dataset.chartRange;document.querySelectorAll('[data-chart-range]').forEach(x=>x.classList.toggle('active',x===b));if(state.selected)loadCandles(state.selected.SECID)});$('toggleSMA20').onchange=e=>{state.showSMA20=e.target.checked;if(state.candles.length)drawChart(state.candles)};$('toggleSMA50').onchange=e=>{state.showSMA50=e.target.checked;if(state.candles.length)drawChart(state.candles)};
$('marketTabs').onclick=e=>{let b=e.target.closest('[data-market]');if(b)setMarket(b.dataset.market)};$('searchInput').oninput=render;$('filterBtn').onclick=()=>$('filterPanel').classList.toggle('hidden');['changeFilter','sortSelect','limitSelect'].forEach(id=>$(id).onchange=()=>{state.visible=+$('limitSelect').value;render()});$('clearFilters').onclick=()=>{$('changeFilter').value='all';$('sortSelect').value='turnover';$('searchInput').value='';render()};$('loadMore').onclick=()=>{state.visible+=25;render()};$('refreshBtn').onclick=()=>{loadMarket(state.market);loadIndex()};$('scannerSettingsToggle').onclick=()=>{const body=$('scannerSettingsBody'),btn=$('scannerSettingsToggle'),opening=body.classList.contains('hidden');body.classList.toggle('hidden');btn.setAttribute('aria-expanded',String(opening));btn.textContent=opening?'✕ Свернуть':'⚙ Настроить'};$('scannerUniverse').value=scannerSettings.universe;$('scannerMinCandles').value=scannerSettings.minCandles;$('scannerMaxAge').value=scannerSettings.maxHistoryAge;['scannerUniverse','scannerMinCandles','scannerMaxAge'].forEach(id=>$(id).onchange=saveScannerSettings);$('scannerSettingsReset').onclick=resetScannerSettings;$('runScanner').onclick=scan;$('refreshResearch').onclick=()=>{researchState.loaded=false;renderResearch()};$('journalRefresh').onclick=renderTrades;$('journalFilter').onchange=renderTrades;$('journalDirection').onchange=renderTrades;$('journalSort').onchange=renderTrades;$('journalSearch').oninput=renderTrades;$('tradeModal').addEventListener('click',e=>{if(e.target.closest('[data-close-trade-modal]'))closeTradeModal()});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeTradeModal()});document.querySelectorAll('[data-research-tab]').forEach(b=>b.onclick=()=>researchTab(b.dataset.researchTab));$('peerGroup').onchange=renderPeers;$('goSharesResearch').onclick=()=>setView('shares');$('goScanner').onclick=()=>setView('scanner');document.querySelectorAll('.nav-item').forEach(b=>b.onclick=()=>setView(b.dataset.view));$('menuBtn').onclick=()=>$('sidebar').classList.toggle('open');
setInterval(()=>{if(!document.hidden)loadMarket('shares')},60000);
 setInterval(()=>{if(!document.hidden)loadIndex()},30000);
setInterval(()=>{if(state.selected&&!$('detailSection').classList.contains('hidden'))refreshDetailLive()},30000);
setInterval(()=>{monitorOpenTrades()},30000);
setTimeout(()=>{monitorOpenTrades()},5000);
loadMarket('shares');loadIndex();setView('overview');window.__ideaScannerReady=true;if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
})();