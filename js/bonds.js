'use strict';
(()=> {
 const $=id=>document.getElementById(id);
 const API='https://iss.moex.com/iss';
 let rows=[],visible=50,request=0,loading=false;
 const favKey='idea-scanner-favs';
 const readFav=()=>{try{return JSON.parse(localStorage.getItem(favKey)||'[]')}catch(_){return[]}};
 const num=v=>v===null||v===undefined||v===''?null:(Number.isFinite(Number(v))?Number(v):null);
 const fmt=(v,d=2)=>v===null?'—':Number(v).toLocaleString('ru-RU',{minimumFractionDigits:d,maximumFractionDigits:d});
 const money=v=>v===null?'—':v>=1e9?(v/1e9).toLocaleString('ru-RU',{maximumFractionDigits:2})+' млрд ₽':v>=1e6?(v/1e6).toLocaleString('ru-RU',{maximumFractionDigits:1})+' млн ₽':v.toLocaleString('ru-RU',{maximumFractionDigits:0})+' ₽';
 const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function table(j,name){const t=j?.[name];if(!t)return[];return (t.data||[]).map(a=>Object.fromEntries((t.columns||[]).map((c,i)=>[c,a[i]])));}
 async function get(url){const c=new AbortController(),timer=setTimeout(()=>c.abort(),18000);try{const r=await fetch(url,{signal:c.signal,cache:'no-store'});if(!r.ok)throw Error('MOEX ISS · HTTP '+r.status);return await r.json()}finally{clearTimeout(timer)}}
 function issuerType(x){const s=(String(x.SECID||'')+' '+String(x.SHORTNAME||'')+' '+String(x.SECNAME||'')).toLowerCase();if(/офз|россия|суверенн|государств/.test(s))return 'government';if(/муницип|област|городск/.test(s))return 'municipal';if(/биржев/.test(s))return 'exchange';return 'corporate'}
 function normalize(sec,md){const m=md.get(sec.SECID)||{};const price=num(m.MARKETPRICE??m.LAST??m.WAPRICE??m.PREVPRICE);const yieldPct=num(m.YIELD??m.YIELDATWAP??m.YIELDTOOFFER??m.EFFECTIVEYIELD);const maturity=sec.MATDATE?new Date(String(sec.MATDATE).slice(0,10)+'T00:00:00'):null;const coupon=num(sec.COUPONVALUE??sec.COUPONPERCENT??m.COUPONVALUE);const face=num(sec.FACEVALUE??sec.FACEUNIT);const turnover=num(m.VALTODAY??m.VALUE);const couponPeriod=num(sec.COUPONPERIOD);return {...sec,...m,price,yieldPct,maturity,coupon,face,turnover,couponPeriod,type:issuerType(sec),id:String(sec.SECID||'')}}
 async function load(){if(loading)return;loading=true;const id=++request;$('bondRows').innerHTML='<tr><td colspan="7"><div class="bond-loading"><span></span> Загружаем выпуски Московской биржи…</div></td></tr>';$('bondUpdated').textContent='Запрос к MOEX ISS…';
  try{
   const url=API+'/engines/stock/markets/bonds/securities.json?iss.meta=off&iss.only=securities,marketdata&securities.columns=SECID,SHORTNAME,SECNAME,ISIN,REGNUMBER,FACEVALUE,FACEUNIT,MATDATE,COUPONVALUE,COUPONPERCENT,COUPONPERIOD,SECTYPE,SECTOR,STATUS&marketdata.columns=SECID,LAST,MARKETPRICE,WAPRICE,PREVPRICE,YIELD,YIELDATWAP,YIELDTOOFFER,EFFECTIVEYIELD,VALTODAY,VALUE,UPDATETIME,TRADEDATE';
   const j=await get(url);if(id!==request)return;
   const securities=table(j,'securities'),mdRows=table(j,'marketdata'),md=new Map(mdRows.map(x=>[x.SECID,x]));
   rows=securities.filter(x=>x.SECID&&String(x.STATUS??'A')!=='D').map(x=>normalize(x,md));
   $('bondUpdated').textContent='Обновлено '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
   render();
  }catch(e){$('bondUpdated').textContent='Данные временно недоступны';$('bondRows').innerHTML='<tr><td colspan="7"><div class="bond-error">Не удалось загрузить список облигаций: '+safe(e.message)+'<br><button type="button" id="bondRetry">Повторить запрос</button></div></td></tr>';$('bondRetry')?.addEventListener('click',load)}
  finally{loading=false}
 }
 function filtered(){let q=$('bondSearch').value.trim().toLowerCase(),type=$('bondType').value,min=num($('bondYieldMin').value),max=num($('bondYieldMax').value),price=$('bondPrice').value,mat=$('bondMaturity').value,coupon=$('bondCoupon').value,sort=$('bondSort').value,fav=readFav();
  let a=rows.filter(x=>{const hay=[x.SECID,x.SHORTNAME,x.SECNAME,x.ISIN,x.REGNUMBER].join(' ').toLowerCase();if(q&&!hay.includes(q))return false;if(type!=='all'&&x.type!==type)return false;if(min!==null&&(x.yieldPct===null||x.yieldPct<min))return false;if(max!==null&&(x.yieldPct===null||x.yieldPct>max))return false;if(price!=='all'){if(x.price===null)return false;if(price==='discount'&&x.price>=100)return false;if(price==='par'&&(x.price<98||x.price>102))return false;if(price==='premium'&&x.price<=100)return false}
  if(mat!=='all'){if(!x.maturity||isNaN(x.maturity))return false;const years=(x.maturity-Date.now())/(365.25*86400000);if(years<0)return false;if(mat==='1'&&years>1)return false;if(mat==='3'&&(years<=1||years>3))return false;if(mat==='5'&&(years<=3||years>5))return false;if(mat==='long'&&years<=5)return false}
  if(coupon==='zero'&&x.coupon!==null&&x.coupon>0)return false;if(coupon==='fixed'&&(x.coupon===null||x.coupon<=0))return false;if(coupon==='floating'&&!/плав|перем|флоат|float|ключев|ruonia|rсs/i.test([x.SECNAME,x.SHORTNAME].join(' ')))return false;if($('bondOnlyFav').checked&&!fav.includes(x.id))return false;return true});
  a.sort((x,y)=>sort==='yield'?(y.yieldPct??-Infinity)-(x.yieldPct??-Infinity):sort==='turnover'?(y.turnover??-1)-(x.turnover??-1):sort==='maturity'?(x.maturity?.getTime()??Infinity)-(y.maturity?.getTime()??Infinity):sort==='price'?(x.price??Infinity)-(y.price??Infinity):String(x.SHORTNAME||x.SECNAME||x.id).localeCompare(String(y.SHORTNAME||y.SECNAME||y.id),'ru'));return a}
 function render(){const a=filtered(),fav=readFav();$('bondTotal').textContent=rows.length.toLocaleString('ru-RU');const ys=rows.map(x=>x.yieldPct).filter(x=>x!==null);$('bondAvgYield').textContent=ys.length?fmt(ys.reduce((s,x)=>s+x,0)/ys.length,1)+'%':'—';$('bondActive').textContent=rows.filter(x=>x.price!==null).length.toLocaleString('ru-RU');$('bondFavs').textContent=fav.filter(id=>rows.some(x=>x.id===id)).length;$('bondFilterCount').textContent='Найдено '+a.length.toLocaleString('ru-RU')+' выпусков';const shown=a.slice(0,visible);
  $('bondRows').innerHTML=shown.length?shown.map(x=>{const icon=x.type==='government'?'🇷🇺':x.type==='municipal'?'🏛':x.type==='exchange'?'▤':'▥';const date=x.maturity&&!isNaN(x.maturity)?x.maturity.toLocaleDateString('ru-RU'):'—';const y=x.yieldPct===null?'—':fmt(x.yieldPct,2)+'%';const cp=x.coupon===null?'—':fmt(x.coupon,2)+' ₽';return '<tr><td><div class="bond-instrument"><span class="bond-icon '+x.type+'">'+icon+'</span><span><b>'+safe(x.SHORTNAME||x.SECNAME||x.id)+'</b><small>'+safe(x.SECID)+(x.ISIN?' · '+safe(x.ISIN):'')+'</small></span></div></td><td>'+(x.price===null?'—':fmt(x.price,2)+'%')+'</td><td><b class="bond-yield">'+y+'</b></td><td>'+cp+(x.couponPeriod?' <small>/ '+safe(x.couponPeriod)+' дн.</small>':'')+'</td><td>'+date+'</td><td>'+money(x.turnover)+'</td><td><button class="bond-star '+(fav.includes(x.id)?'active':'')+'" data-bond-fav="'+safe(x.id)+'" aria-label="В избранное">'+(fav.includes(x.id)?'★':'☆')+'</button></td></tr>'}).join(''):'<tr><td colspan="7"><div class="bond-empty">По заданным параметрам облигации не найдены. Измени фильтры или сбрось условия.</div></td></tr>';
  $('bondRowsInfo').textContent='Показано '+shown.length+' из '+a.length;$('bondMore').hidden=shown.length>=a.length;
  $('bondRows').querySelectorAll('[data-bond-fav]').forEach(btn=>btn.onclick=()=>{const id=btn.dataset.bondFav,list=readFav(),next=list.includes(id)?list.filter(x=>x!==id):[...list,id];localStorage.setItem(favKey,JSON.stringify(next));window.persistWorkspace?.();render()});
 }
 function reset(){['bondSearch','bondYieldMin','bondYieldMax'].forEach(id=>$(id).value='');['bondType','bondPrice','bondMaturity','bondCoupon','bondSort'].forEach(id=>$(id).value=id==='bondSort'?'yield':'all');$('bondOnlyFav').checked=false;visible=50;render()}
 document.addEventListener('DOMContentLoaded',()=>{if(!location.pathname.endsWith('/bonds.html')&&location.pathname!=='/bonds.html')return;
  ['bondSearch','bondType','bondYieldMin','bondYieldMax','bondPrice','bondMaturity','bondCoupon','bondSort','bondOnlyFav'].forEach(id=>$(id)?.addEventListener(id==='bondSearch'||id==='bondYieldMin'||id==='bondYieldMax'?'input':'change',()=>{visible=50;render()}));
  $('bondReset')?.addEventListener('click',reset);$('bondRefresh')?.addEventListener('click',load);$('bondMore')?.addEventListener('click',()=>{visible+=50;render()});load();
 });
 window.bondScreener={refresh:load,filter:render};
})();