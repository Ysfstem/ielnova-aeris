import assert from 'node:assert/strict';
import test from 'node:test';
import {getWeather} from './weather.mjs';
Date.now=()=>1797242400000;
const run=()=>getWeather(41.02,28.94);
function fixture(){
 const time=Array.from({length:145},(_,i)=>1796983200+i*3600);
 const p=Array(145).fill(0);
 // Open-Meteo, 41.02 N 28.94 E, 14.12.2026 13:00 TSİ
 p.splice(25,18,.4,1.2,3.8,5.3,5.4,3.7,2.1,1.8,1.5,.4,.9,.7,.5,.3,.3,.2,.2,.2);
 p.splice(102,6,.1,.3,.8,.5,.3,.2);
 const hourly={time,precipitation:p};
 globalThis.fetch=async()=>Response.json({latitude:41.02,longitude:28.94,hourly,hourly_units:{precipitation:'mm',time:'unixtime'}});
 return hourly;
}
test('Fatih • API yağış serisi',async()=>{fixture();let r=await run();assert.equal(r.past72hRain,28.9);assert.equal(r.next72hRain,2.2)});
test('72 + 72 saat sınırları',async()=>{let h=fixture();h.precipitation.fill(1);h.precipitation[0]=100;h.precipitation[72]=2;h.precipitation[73]=3;let r=await run();assert.equal(r.past72hRain,73);assert.equal(r.next72hRain,74)});
test('Eksik ölçüm',async()=>{fixture().precipitation[25]=null;assert.equal((await run()).past72hRain,null)});
test('Eksik saat',async()=>{fixture().time.pop();await assert.rejects(run())});
test('HTTP hata',async()=>{globalThis.fetch=async()=>new Response(null,{status:429});await assert.rejects(run())});
test('Çevrimdışı',async()=>{globalThis.fetch=async()=>{throw Error('offline')};await assert.rejects(run())});
test('Yinelenen saat',async()=>{let h=fixture();h.time[103]=h.time[102];await assert.rejects(run())});
test('Kısa yağış dizisi',async()=>{fixture().precipitation.length=73;await assert.rejects(run())});
test('Negatif yağış',async()=>{fixture().precipitation[80]=-1;assert.equal((await run()).next72hRain,null)});
