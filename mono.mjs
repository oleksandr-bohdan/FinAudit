import fs from 'node:fs';
import crypto from 'node:crypto';
const currencies={980:'UAH',978:'EUR',840:'USD',826:'GBP',985:'PLN',756:'CHF',124:'CAD',203:'CZK'};
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
export function monoConnector({tokenFile,tokenValue,fetcher=fetch,now=()=>Date.now()}={}) {
 let info=null,infoAt=-Infinity,statementAt=-Infinity,index=0,busy=false,windows=new Map();
 async function get(path){if(!tokenFile&&!tokenValue)throw Error('Monobank: задайте MONO_TOKEN_FILE на сервере.');let token=(tokenValue||fs.readFileSync(tokenFile,'utf8')).trim();if(!token)throw Error('Monobank: пустой токен.');let r=await fetcher('https://api.monobank.ua'+path,{headers:{'X-Token':token,Accept:'application/json'},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Monobank: HTTP '+r.status+(r.status===429?' — повторите через 60 секунд.':''));return r.json();}
 return {async sync(){if(busy)throw Error('Monobank: синхронизация уже выполняется.');busy=true;try{
 if(!info||now()-infoAt>=60000){infoAt=now();info=await get('/personal/client-info');}
 let raw=[...(info.accounts||[]).map(a=>({...a,kind:'account'})),...(info.jars||[]).map(a=>({...a,kind:'jar'}))],list=raw.filter(a=>a.id&&currencies[a.currencyCode]&&Number.isSafeInteger(a.balance));
 let accounts=list.map(a=>({id:'mono:'+hash(a.id),name:'Monobank · '+(a.kind==='jar'?(a.title||'Банка'):(a.type||'счёт')+' '+(a.maskedPan?.[0]?.slice(-4)||'')),currency:currencies[a.currencyCode],balance:a.balance-(a.kind==='account'&&Number.isSafeInteger(a.creditLimit)?a.creditLimit:0),creditLimit:a.creditLimit||0,source:'Monobank · '+(a.kind==='jar'?'накопления':'собственные средства')}));
 let errors=[],transactions=[],progress='';if(raw.length>list.length)errors.push('Некоторые счета имеют неподдерживаемую валюту или формат.');
 if(list.length&&now()-statementAt>=60000){let i=index%list.length,a=list[i],acc=accounts[i],window=windows.get(a.id)||0,offset=window<3?window:0,to=Math.floor(now()/1000)-offset*30*86400,from=to-30*86400;statementAt=now();try{let rows=await get('/personal/statement/'+encodeURIComponent(a.id)+'/'+from+'/'+to);if(!Array.isArray(rows))throw Error('Некорректная выписка');for(let t of rows){if(!t.id||t.hold||!Number.isSafeInteger(t.amount)||!Number.isFinite(t.time))continue;let d=new Date(t.time*1000);if(!Number.isFinite(d.getTime()))continue;transactions.push({id:'mono-tx:'+hash(a.id+':'+t.id),date:d.toISOString().slice(0,10),name:t.description||'Операция Monobank',amount:t.amount,currency:acc.currency,account:acc.name,accountId:acc.id,mcc:t.mcc,commission:t.commissionRate||0});}windows.set(a.id,window+1);index++;progress='Выписка: '+acc.name+' ('+(i+1)+'/'+list.length+'), окно '+(offset+1)+' из 3 (30 дней).';}catch(e){errors.push(e.message);index++;}}else if(list.length)progress='Баланс получен. Следующая выписка доступна через '+Math.ceil((60000-(now()-statementAt))/1000)+' сек.';
 return {accounts,transactions,errors,progress};
 }finally{busy=false}}};
}
