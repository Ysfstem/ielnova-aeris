import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {parseWeather,getWeatherBatch,getWeather} from './weather.mjs';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const {reference:ref,cells,ids,past,future}=JSON.parse(read('snapshot.json'));
const points=JSON.parse(read('points.json')).map(x=>x.slice(1));
const script=read('Canli-Test.html').split('<script>')[1].split('</script>')[0];
const units={time:'unixtime',precipitation:'mm'};
function sample(i=19,t=ref){
 const [latitude,longitude,p]=cells[ids[i]];
 return {latitude,longitude,hourly_units:{...units},hourly:{time:Array.from({length:145},(_,j)=>t+(j-72)*3600),precipitation:p.slice()}};
}
for(let i=0;i<39;i++)test('Open-Meteo arşivi • '+points[i],()=>{
 const r=parseWeather(sample(i),points[i],ref);
 assert.deepEqual([r.past72hRain,r.next72hRain],[past[ids[i]],future[ids[i]]]);
});
const parse=d=>parseWeather(d,points[19],ref);
for(const [name,edit] of Object.entries({
 'Eski saat':d=>d.hourly.time[0]--,
 'Gelecekten yanıt':d=>d.hourly.time=d.hourly.time.map(x=>x+3600),
 'Hatalı konum':d=>d.latitude=20,
 'Koordinat yok':d=>delete d.longitude,
 'Yanlış zaman birimi':d=>d.hourly_units.time='iso8601',
 'Saat yok':d=>delete d.hourly.time,
 'Yağış yok':d=>delete d.hourly.precipitation,
 'Fazla kayıt':d=>d.hourly.time.push(0),
 'Eksik kayıt':d=>d.hourly.time.splice(90,1),
 'Yanlış sıra':d=>d.hourly.time.reverse()
}))test(name,()=>{const d=sample();edit(d);assert.throws(()=>parse(d))});
for(const bad of [null,undefined,NaN,Infinity,-1,'0',true,1e308])test('Geçersiz yağış '+String(bad),()=>{
 const d=sample();d.hourly.precipitation[72]=bad;
 const r=parse(d);assert.equal(r.past72hRain,null);assert.equal(r.next72hRain,2.2);
 assert.equal(r.hourly.precipitation[72],null);
});
test('Tüm saatlerde tek eksik kaydın etkisi',()=>{
 for(let j=0;j<145;j++){const d=sample();d.hourly.precipitation[j]=null;
 const r=parse(d);assert.equal(r.past72hRain,j>0&&j<=72?null:28.9);
 assert.equal(r.next72hRain,j>72?null:2.2)}
});
test('500 farklı saat ve yağış dizisi',()=>{
 let seed=5395;
 for(let k=0;k<500;k++){
 const t=ref+k*3600,d=sample(19,t);
 const a=d.hourly.time.map(()=> (seed=seed*16807%2147483647)%500);
 d.hourly.precipitation=a.map(v=>v/100);
 const r=parseWeather(d,points[19],t);
 for(const [start,total] of [[1,r.past72hRain],[73,r.next72hRain]]){
 let n=0;for(let j=start;j<start+72;j++)n+=a[j];assert.equal(total,n/100)}
 }
});
test('Hatalı nem, yön ve rüzgâr yağışı bozmaz',()=>{
 const d=sample();
 Object.assign(d.hourly_units,{relative_humidity_2m:'%',wind_direction_10m:'°',wind_speed_10m:'mph'});
 d.hourly.relative_humidity_2m=Array(145).fill(101);
 d.hourly.wind_direction_10m=Array(145).fill(361);
 d.hourly.wind_speed_10m=Array(145).fill(8);
 const r=parse(d);assert.equal(r.past72hRain,28.9);
 for(const k of ['relative_humidity_2m','wind_direction_10m','wind_speed_10m'])assert.equal(r.missing[k],145)
});
test('Tek nokta bozuksa diğerleri kullanılabilir',async()=>{
 Date.now=()=>ref*1000;const a=points.map((_,i)=>sample(i));a[1]=null;
 globalThis.fetch=async()=>Response.json(a);
 const rows=await getWeatherBatch(points);
 assert.equal(rows.filter(x=>x.error).length,1);assert.equal(rows[19].past72hRain,28.9)
});
test('Eksik konum yanıtı reddedilir',async()=>{
 globalThis.fetch=async()=>Response.json([sample()]);
 await assert.rejects(getWeatherBatch(points),/Konum sayısı/)
});
test('İstek zaman aşımı',async()=>{
 const old=globalThis.setTimeout;
 globalThis.setTimeout=(cb,ms)=>{assert.equal(ms,20000);return old(cb,1)};
 try{globalThis.fetch=async(u,o)=>new Promise((_,reject)=>o.signal.onabort=()=>reject(Error()));
 await assert.rejects(getWeather(...points[19]),/20 saniye/)}finally{globalThis.setTimeout=old}
});
test('Saat iki kez değişirse durur',async()=>{
 let t=ref;Date.now=()=>t*1000;
 globalThis.fetch=async()=>{t+=3600;return Response.json(sample())};
 await assert.rejects(getWeather(...points[19]),/Saat değişti/);assert.equal(t,ref+7200)
});
test('HTML modülle eşleşiyor',()=>assert.ok(script.includes(read('weather.mjs').replace(/^export /gm,''))));
function ui(bad=false){
 const elements={},events={};let now=ref*1000,count=0,delay;
 const el=id=>elements[id]??={add(){},disabled:false};
 const hooks={addEventListener:(k,v)=>events[k]=v};
 const fetch=async url=>{
   count++;assert.equal(new URL(url).searchParams.get('latitude').split(',').length,39);
   if(bad)throw Error('offline');
   return Response.json(points.map((_,i)=>sample(i,Math.floor(now/3600000)*3600)))
 };
 class Clock extends Date {static now(){return now}}
 const document={...hooks,getElementById:el,hidden:false};
 vm.runInNewContext(script,{URLSearchParams,Date:Clock,AbortController,fetch,setTimeout,clearTimeout,
 window:hooks,document,Option:class{},setInterval:(f,t)=>{events.tick=f;delay=t}});
 return {el,events,document,count:()=>count,delay,advance:s=>now+=s*1000,bad:v=>bad=v}
}
const flush=()=>new Promise(r=>setImmediate(r));
test('Sayfa açılışı, nokta seçimi ve 15 dakikalık yenileme',async()=>{
 const u=ui();await flush();assert.equal(u.delay,30000);
 assert.match(u.el('past').textContent,/28,9 mm/);assert.match(u.el('future').textContent,/2,2 mm/);
 assert.match(u.el('detail').textContent,/Beyoğlu/);
 u.el('place').value='0';u.el('place').onchange();assert.match(u.el('past').textContent,/40,9 mm/);
 u.advance(899);await u.events.tick();assert.equal(u.count(),1);
 u.advance(1);await u.events.tick();assert.equal(u.count(),2);
 u.bad(true);await u.el('check').onclick();assert.match(u.el('status').textContent,/Eski kayıt/);
 assert.equal(u.el('check').disabled,false);u.bad(false);await u.events.online();
 assert.doesNotMatch(u.el('status').textContent,/Eski/);assert.equal(u.count(),4);
});
test('Çift tıklama, arka plan ve sekmeye dönüş',async()=>{
 const u=ui();await u.el('check').onclick();await flush();assert.equal(u.count(),1);
 u.document.hidden=true;u.advance(7200);await u.events.tick();assert.equal(u.count(),1);
 u.document.hidden=false;await u.events.visibilitychange();assert.equal(u.count(),2);
});
test('İlk istek başarısız, elle yeniden deneme',async()=>{
 const u=ui(true);await flush();assert.equal(u.el('past').textContent,'—');
 assert.match(u.el('status').textContent,/alınamadı/);u.bad(false);await u.el('check').onclick();
 assert.match(u.el('future').textContent,/2,2/);
});
test('Saat başında 15 dakikayı beklemeden yenileme',async()=>{
 const u=ui();await flush();u.advance(3500);await u.el('check').onclick();
 u.advance(100);await u.events.tick();assert.equal(u.count(),3);
 assert.match(u.el('status').textContent,/14:00/);
});
test('39 nokta ve 26 hücre',()=>{
 assert.equal(new Set(points.map(String)).size,39);
 assert.equal(new Set(ids).size,26);
 assert.equal(new Set(cells.map(c=>c.slice(0,2).join(','))).size,26);
});
test('Modelin diğer alanları geçerli iken korunur',()=>{
 const d=sample();
 for(const [key,unit,val] of [['wind_speed_10m','km/h',11.3],['temperature_2m','°C',7.3],['wind_direction_10m','°',217],['wind_gusts_10m','km/h',21.2],['relative_humidity_2m','%',66],['precipitation_probability','%',0]]){
 d.hourly_units[key]=unit;d.hourly[key]=Array(145).fill(val);assert.equal(parse(d).hourly[key][72],val)
 }
});
