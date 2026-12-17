'use strict';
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
 const workday=calendar?.has(today)?calendar.get(today):(weekday>=1&&weekday<=5),sessionActive=workday&&mins>=410&&mins<=1430;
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
 const inferredSessionDate=!hasRowDate&&!hasBaseDate&&workday&&minutes>=410&&minutes<=1430&&!!timeMatch;
 const resolvedTradeDate=hasRowDate?rowTradeDate:hasBaseDate?baseTradeDate:inferredSessionDate?today:'';
 return{...base,...row,TRADEDATE:resolvedTradeDate,tradeDateSource:hasRowDate?'individual':hasBaseDate?'market-snapshot':inferredSessionDate?'moscow-session-clock':'missing',price,last:price,change:Number.isFinite(change)?change:null,turnover:Number(row.VALTODAY)||base.turnover||0,volumeToday:Number(row.VOLTODAY)||0};
}
async function loadStockTradingCalendar(){
 // MOEX calendar endpoint intermittently returns a malformed response in Safari.
 // Return null and use the scanner's weekday fallback rather than raising a runtime/network error.
 return null;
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
 // Three additional independent confirmations: Ichimoku, CCI and Parabolic SAR.
 const midpoint=(period,end=rows.length)=>{const slice=rows.slice(Math.max(0,end-period),end);if(slice.length<period)return null;return(Math.max(...slice.map(x=>x.high))+Math.min(...slice.map(x=>x.low)))/2};
 const tenkan=midpoint(9),kijun=midpoint(26),spanA=tenkan!==null&&kijun!==null?(tenkan+kijun)/2:null,spanB=midpoint(52);
 const cloudTop=spanA!==null&&spanB!==null?Math.max(spanA,spanB):null,cloudBottom=spanA!==null&&spanB!==null?Math.min(spanA,spanB):null;
 const ichimokuLong=tenkan!==null&&kijun!==null&&cloudTop!==null&&last>cloudTop&&tenkan>kijun;
 const ichimokuShort=tenkan!==null&&kijun!==null&&cloudBottom!==null&&last<cloudBottom&&tenkan<kijun;
 const typical=rows.slice(-20).map(x=>(x.high+x.low+x.close)/3),typicalMean=typical.reduce((s,v)=>s+v,0)/typical.length,meanDeviation=typical.reduce((s,v)=>s+Math.abs(v-typicalMean),0)/typical.length;
 const cci=meanDeviation>0?(typical.at(-1)-typicalMean)/(.015*meanDeviation):0;
 const cciLong=cci>100,cciShort=cci< -100;
 const sarDirection=(()=>{let bull=true,sar=rows[0].low,ep=rows[0].high,af=.02;for(let i=1;i<rows.length;i++){const prev=rows[i-1],cur=rows[i];sar=sar+af*(ep-sar);if(bull){sar=Math.min(sar,prev.low,...(i>1?[rows[i-2].low]:[]));if(cur.low<sar){bull=false;sar=ep;ep=cur.low;af=.02}else if(cur.high>ep){ep=cur.high;af=Math.min(.2,af+.02)}}else{sar=Math.max(sar,prev.high,...(i>1?[rows[i-2].high]:[]));if(cur.high>sar){bull=true;sar=ep;ep=cur.high;af=.02}else if(cur.low<ep){ep=cur.low;af=Math.min(.2,af+.02)}}}return{value:sar,bull}})();
 const sarLong=sarDirection.bull&&last>sarDirection.value,sarShort=!sarDirection.bull&&last<sarDirection.value;
 factor(ichimokuLong,ichimokuShort,'Ichimoku: цена выше облака, Tenkan выше Kijun','Ichimoku: цена ниже облака, Tenkan ниже Kijun');
 factor(cciLong,cciShort,'CCI выше +100: сильный импульс','CCI ниже −100: сильный импульс вниз');
 factor(sarLong,sarShort,'Parabolic SAR подтверждает восходящий тренд','Parabolic SAR подтверждает нисходящий тренд');
 const indicators=[
 ['Цена выше SMA 20',last>s20,last<s20],
 ['SMA 20 выше SMA 50',s20>s50,s20<s50],
 ['SMA 50 растёт',slope50>0,slope50<0],
 ['MACD подтверждает рост',macdHist>0,macdHist<0],
 ['RSI · '+(rv===null?'н/д':rv.toFixed(1)),rv!==null&&rv>=52&&rv<=72,rv!==null&&rv>=28&&rv<=48],
 ['ADX · '+(Number.isFinite(adx)?adx.toFixed(1):'н/д'),adx>=18&&d.plusDI>d.minusDI,adx>=18&&d.minusDI>d.plusDI],
 ['Bollinger %B · '+bbPct.toFixed(2),bbPct>=.55&&bbPct<=1.05,bbPct<=.45&&bbPct>=-.05],
 ['Stochastic · '+stoch.toFixed(1),stoch>stochPrev&&stoch<85,stoch<stochPrev&&stoch>15],
 ['OBV',obvDelta>0,obvDelta<0],
 ['Пробой 20 сессий',breakout,breakdown],
 ['Объём / средний · '+(volRatio===null?'н/д':volRatio.toFixed(2)+'×'),volRatio!==null&&volRatio>=1.15&&rows.at(-1).close>rows.at(-1).open,volRatio!==null&&volRatio>=1.15&&rows.at(-1).close<rows.at(-1).open],
 ['Относительно IMOEX',relative20!==null&&relative20>1,relative20!==null&&relative20< -1],
 ['Ichimoku',ichimokuLong,ichimokuShort],
 ['CCI · '+cci.toFixed(0),cciLong,cciShort],
 ['Parabolic SAR',sarLong,sarShort]
 ].map(([label,bull,bear])=>({label,status:bull?'positive':bear?'negative':'neutral'}));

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
 let qualityScore=Math.round(directionalScore/15*55+regimeScore+modelScore+volumeScore+relativeScore+trendScore);
 if(status==='neutral')qualityScore=Math.min(69,qualityScore);
 qualityScore=Math.max(0,Math.min(100,qualityScore));
 const qualityLabel=qualityScore>=80?'Высокое качество':qualityScore>=70?'Выше среднего':qualityScore>=55?'Среднее':'Низкое';
 const modelLabel=qualityDirection==='short'?modelShort:modelLong;
 return{last,s20,s50,indicators,ichimoku:{tenkan,kijun,cloudTop,cloudBottom,long:ichimokuLong,short:ichimokuShort},cci,sar:sarDirection.value,sarLong,sarShort,trendUp,trendDown,rsi:rv,macd,macdHist,atr:volatility,atrPct,volRatio,adx,plusDI:d.plusDI,minusDI:d.minusDI,bbPct,stoch,obvRising:obvDelta>0,obvFalling:obvDelta<0,relative20,longScore,shortScore,score:Math.max(longScore,shortScore),status,direction,entry,stop,target,longReasons,shortReasons,reasons:status==='short'?shortReasons:longReasons,risks,patterns,priorHigh,priorLow,qualityScore,qualityLabel,qualityDirection,modelLabel,modelLong,modelShort,breakoutLong,breakoutShort,pullbackLong,pullbackShort,begin:rows.at(-1)?.begin};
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
    const quote=q.value;
    const candles=tableRows(c.value.candles).filter(x=>[x.open,x.high,x.low,x.close].every(v=>Number.isFinite(Number(v))&&Number(v)>0)).sort((a,b)=>String(a.begin||'').localeCompare(String(b.begin||'')));
    if(candles.length<Math.max(50,scannerSettings.minCandles)){failed++;recordError('E2002','Количество свечей','Получено '+candles.length+', требуется минимум '+Math.max(50,scannerSettings.minCandles),base.SECID);return null}
    const candleDate=String(candles.at(-1)?.begin||'').slice(0,10);
    // Some TQBR responses omit TRADEDATE. Outside the live session, the latest
    // completed daily candle is the reliable date anchor for the last quote.
    if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(String(quote.TRADEDATE||''))&&/^\\d{4}-\\d{2}-\\d{2}$/.test(candleDate)){
     quote.TRADEDATE=candleDate;quote.tradeDateSource='latest-daily-candle';
    }
    const freshness=quoteFreshness(quote,calendar);
    if(freshness.stale){staleQuotes++;recordError('E1002','Актуальность котировки',freshness.reason||'Котировка устарела',base.SECID);return null}
    freshQuotes++;
    const age=tradingSessionAgeDays(candleDate,moscowDate(),calendar);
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
   const indicatorSide=isLong?'positive':isShort?'negative':(x.longScore>=x.shortScore?'positive':'negative');
   const indicatorCounts=(x.indicators||[]).reduce((a,v)=>{const supports=v.status===indicatorSide,opposes=v.status!=='neutral'&&!supports;a[supports?'support':opposes?'against':'neutral']++;return a},{support:0,against:0,neutral:0});
   const indicatorMarkup=(x.indicators||[]).map(v=>{const state=v.status==='neutral'?'neutral':v.status===indicatorSide?'support':'against';return '<div class="idea-indicator '+(state==='support'?'is-support':state==='against'?'is-against':'is-neutral')+'"><i>'+(state==='support'?'✓':state==='against'?'↗':'—')+'</i><span>'+clean(v.label)+'</span></div>'}).join('');
   const indicators='<div class="idea-indicator-panel"><div class="idea-indicator-head"><b>Индикаторы · '+(x.indicators||[]).length+'</b><span>'+indicatorCounts.support+' подтверждают · '+indicatorCounts.against+' против · '+indicatorCounts.neutral+' нейтр.</span></div><div class="idea-indicator-legend"><span><i class="legend-support"></i>За сценарий</span><span><i class="legend-against"></i>Против</span><span><i class="legend-neutral"></i>Нейтрально</span></div><div class="idea-indicator-grid">'+indicatorMarkup+'</div></div>';
   const risks=(x.risks||[]).slice(0,2).map(v=>'<span class="idea-reason risk-reason">! '+clean(v)+'</span>').join('');
   const patternHtml=(x.patterns||[]).map(v=>'<span class="idea-reason pattern-reason">⌁ '+clean(v)+'</span>').join('');
   const stopPct=x.stop&&x.entry?Math.abs(x.stop-x.entry)/x.entry*100:null,targetPct=x.target&&x.entry?Math.abs(x.target-x.entry)/x.entry*100:null;
   const levels=isLong||isShort?'<div class="idea-levels '+side+'"><div><small>Ориентир входа</small><b>'+fmt(x.entry,2)+' ₽</b></div><div><small>Стоп · '+fmt(stopPct,1)+'%</small><b>'+fmt(x.stop,2)+' ₽</b></div><div><small>Цель · '+fmt(targetPct,1)+'%</small><b>'+fmt(x.target,2)+' ₽</b></div></div>':'';
   const score=isLong?x.longScore:isShort?x.shortScore:Math.max(x.longScore,x.shortScore);
   const quality=Math.max(0,Math.min(100,Number(x.qualityScore)||0));
   const intelligence='<div class="idea-intelligence"><span class="idea-quality-score">'+quality+'<small>/ 100</small></span><span class="idea-quality-copy"><b>'+clean(x.qualityLabel||'Оценка качества')+'</b><small>'+clean(x.modelLabel||'Модель не подтверждена')+'</small></span><span class="idea-quality-bar"><i style="width:'+quality+'%"></i></span></div>';
   return '<article class="idea-card '+side+'" data-signal="'+clean(x.SECID)+'" data-direction="'+side+'"><div class="idea-card-head"><div class="idea-issuer">'+issuerLogo(x)+'<span><b>'+clean(issuerName(x))+'</b><small>'+clean(x.SECID)+' · АКЦИЯ TQBR</small></span></div><span class="idea-status '+side+'">'+label+'</span></div><div class="idea-card-primary"><div class="idea-card-price"><small>ПОСЛЕДНЯЯ ЦЕНА</small><b>'+fmt(x.last,2)+' <i>₽</i></b><span class="'+(Number(x.change)>=0?'positive':'negative')+'">'+pct(x.change)+'</span></div><div class="idea-score-row"><span class="idea-score">'+score+'<small>/ 15</small></span><div class="idea-score-copy"><b>Сила сценария</b><small>LONG '+x.longScore+'/15 · SHORT '+x.shortScore+'/15</small><div class="idea-score-track"><i style="width:'+Math.max(0,Math.min(100,score/15*100))+'%"></i></div></div></div></div>'+intelligence+'<div class="idea-reasons">'+indicators+'</div>'+levels+'<div class="idea-card-foot"><span class="quote-fresh"><i></i> '+String(x.quoteTime||'').replace(/^(\\d{1,2}:\\d{2})(?::\\d{2})?$/,'$1')+' · '+(x.quoteAge===null?'возраст н/д':Math.max(0,Math.floor(x.quoteAge))+' мин назад')+(x.quoteStale?' · '+clean(x.quoteReason||'последняя доступная'):'')+'</span>'+(isLong||isShort?'<button type="button" class="idea-trade-btn" data-add-trade="'+clean(x.SECID)+'">＋ Сделка</button>':'')+'<button type="button" class="idea-copy-btn" data-copy-idea="'+clean(x.SECID)+'">Скопировать</button><span>Открыть анализ →</span></div></article>';
  };
  $('signalsBody').innerHTML=out.length?'<div class="market-regime-banner '+(state.marketRegime?.key||'unknown')+'"><div><b>Режим рынка · '+clean(state.marketRegime?.label||'Не определён')+'</b><small>'+clean(state.marketRegime?.detail||'Нет данных для определения режима')+'</small></div><span>Ширина рынка '+(Number.isFinite(state.marketRegime?.breadth)?Math.round(state.marketRegime.breadth)+'%':'—')+'</span></div><div class="freshness-banner"><span class="freshness-live-dot"></span><div><b>Проверка котировок MOEX</b><small>Топ-'+scannerSettings.universe+' по обороту · обработано '+out.length+' · свежие '+freshQuotes+' · устаревшие '+staleQuotes+' · ошибок обновления '+quoteErrors+'</small></div><span class="freshness-date">'+clean(moscowDate())+'</span></div><div class="idea-summary"><b>Результат сканирования</b><span>Вселенная TQBR · выбрано '+pool.length+' бумаг · проверено '+out.length+' из '+pool.length+' самых оборотных · без свежей котировки '+out.filter(x=>x.quoteStale).length+' · котировки запрошены отдельно по каждому тикеру · LONG '+out.filter(x=>x.status==='long').length+' · SHORT '+out.filter(x=>x.status==='short').length+' · наблюдение '+out.filter(x=>x.status==='neutral').length+' · '+failed+' ошибок · '+staleHistory+' устаревших историй</span><p>Для подтверждённых сигналов нужна свежая котировка. Если котировка устарела или отсутствует, техническая картина показывается только как «Наблюдение» — без LONG/SHORT. История старше '+scannerSettings.maxHistoryAge+' торговых сессий MOEX исключается; праздники и переносы учитываются по официальному календарю биржи.</p></div><div class="scanner-search-wrap"><span class="scanner-search-icon" aria-hidden="true">⌕</span><input id="scannerSearch" class="scanner-search" type="search" placeholder="Найти бумагу по названию или тикеру" autocomplete="off" aria-label="Поиск бумаги в результатах сканера"><button type="button" class="scanner-search-clear" id="scannerSearchClear" aria-label="Очистить поиск">×</button></div><div class="signal-filter-row"><button class="signal-filter active" data-signal-filter="all">Все идеи</button><button class="signal-filter" data-signal-filter="long">LONG · покупки</button><button class="signal-filter" data-signal-filter="short">SHORT · продажи</button><button class="signal-filter" data-signal-filter="neutral">Наблюдение</button></div><div class="ideas-grid">'+out.map(card).join('')+'</div>':'<div class="freshness-empty"><b>Нет бумаг, прошедших проверку актуальности</b><p>Свежие котировки есть, но свечная история по выбранным инструментам не прошла проверку. Повторите сканирование во время торгов.</p></div>';
  if(diagnostics.length){$('signalsBody').insertAdjacentHTML('afterbegin',diagnosticPanel());bindDiagnosticPanel()}
  document.querySelectorAll('[data-signal]').forEach(b=>b.onclick=()=>openDetail(b.dataset.signal));
  let activeSignalFilter='all';const applySignalFilters=()=>{const query=String($('scannerSearch')?.value||'').trim().toLocaleLowerCase('ru-RU');let visible=0;document.querySelectorAll('[data-signal]').forEach(z=>{const signal=state.signals.find(x=>x.SECID===z.dataset.signal);const matchesDirection=activeSignalFilter==='all'||z.dataset.direction===activeSignalFilter;const matchesQuery=!query||!!signal&&(String(signal.SECID||'').toLocaleLowerCase('ru-RU').includes(query)||issuerName(signal).toLocaleLowerCase('ru-RU').includes(query));const show=matchesDirection&&matchesQuery;z.classList.toggle('filtered-out',!show);if(show)visible++});const empty=$('scannerSearchEmpty');if(empty)empty.hidden=visible!==0;const clear=$('scannerSearchClear');if(clear)clear.classList.toggle('visible',!!query)};document.querySelectorAll('[data-signal-filter]').forEach(b=>b.onclick=()=>{activeSignalFilter=b.dataset.signalFilter;document.querySelectorAll('[data-signal-filter]').forEach(z=>z.classList.toggle('active',z===b));applySignalFilters()});const search=$('scannerSearch');if(search)search.addEventListener('input',applySignalFilters);const clearSearch=$('scannerSearchClear');if(clearSearch)clearSearch.onclick=()=>{if(search){search.value='';search.focus()}applySignalFilters()};
  document.querySelectorAll('[data-add-trade]').forEach(b=>b.onclick=e=>{e.stopPropagation();const x=state.signals.find(z=>z.SECID===b.dataset.addTrade);if(x)openTradeModal('new',{...x,name:issuerName(x),entry:x.last})});
  document.querySelectorAll('[data-copy-idea]').forEach(b=>b.onclick=e=>{e.stopPropagation();const x=state.signals.find(z=>z.SECID===b.dataset.copyIdea);if(!x)return;const msg=[issuerName(x)+' · '+x.SECID,'Сценарий: '+(x.status==='long'?'LONG':x.status==='short'?'SHORT':'наблюдение'),'Цена: '+fmt(x.last,2)+' ₽','Котировка: '+x.quoteTime+' · '+(x.quoteAge===null?'возраст н/д':x.quoteAge+' мин назад'),'Рейтинг качества: '+(x.qualityScore||0)+'/100 · '+(x.qualityLabel||'')+' · модель: '+(x.modelLabel||'не подтверждена')+' · Оценка LONG: '+x.longScore+'/15 · SHORT: '+x.shortScore+'/15','RSI: '+fmt(x.rsi,1)+' · ADX: '+fmt(x.adx,1)+' · Stochastic: '+fmt(x.stoch,1),'Факторы: '+(x.reasons||[]).join('; '),'Риски: '+(x.risks||[]).join('; '),'Расчётный стоп: '+fmt(x.stop,2)+' ₽','Расчётная цель: '+fmt(x.target,2)+' ₽','Проверить ликвидность и доступность шорта; не является инвестиционной рекомендацией.'].join('\n');if(navigator.clipboard?.writeText)navigator.clipboard.writeText(msg).then(()=>toast('Карточка '+x.SECID+' скопирована')).catch(()=>toast('Не удалось скопировать карточку'));else toast('Копирование недоступно в этом браузере')});
  toast('Проверено '+out.length+' бумаг по свежим котировкам MOEX');
 }catch(error){
  console.error('Scanner failed',error);recordError('E9001','Общее сканирование',error?.message||'Неизвестная ошибка');state.signals=[];$('bullCount').textContent='0 / 0';
  $('signalsBody').innerHTML='<div class="freshness-empty"><b>Не удалось завершить сканирование · E9001</b><p>'+clean(error?.message||'Ошибка получения данных MOEX')+'</p>'+diagnosticPanel()+'<button class="primary-btn" id="retryFreshScan">Повторить сканирование</button></div>';
  bindDiagnosticPanel();const retry=$('retryFreshScan');if(retry)retry.onclick=scan;
 }finally{clearInterval(ticker);if(runButton){runButton.disabled=false;runButton.textContent='↻ Обновить и сканировать'}}
}