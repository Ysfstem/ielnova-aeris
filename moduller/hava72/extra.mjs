import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {getWeather} from './weather.mjs'
const hour=1797242400, run=()=>getWeather(41.02,28.94)
let now
Date.now=()=>now
function setup(change=()=>{}){
 now=hour*1000+1234
 let count=0
 globalThis.fetch=async(url,options)=>{
   const t=Math.floor(now/3600000)*3600
   const hourly={time:Array.from({length:145},(_,i)=>t+(i-72)*3600),precipitation:Array(145).fill(0.1)}
   const obj={latitude:41.02,longitude:28.94,hourly,hourly_units:{precipitation:'mm',time:'unixtime'}}
   change(obj,++count,url,options)
   return Response.json(obj)
 }
 return ()=>count
}
test('Saat değişirken gelen yanıt',async()=>{
 const count=setup((o,n)=>{if(n===1)now+=3600000})
 now=hour*1000+3599999
 const r=await run()
 assert.equal(count(),2)
 assert.equal(Date.parse(r.referenceHour),(hour+3600)*1000)
})
test('Geçersiz koordinat',async()=>{const count=setup();await assert.rejects(getWeather(91,0));assert.equal(count(),0)})
test('Yanlış birim',async()=>{setup(o=>o.hourly_units.precipitation='inch');await assert.rejects(run())})
test('Eski veri',async()=>{setup(o=>o.hourly.time=o.hourly.time.map(t=>t-3600));await assert.rejects(run())})
test('Bozuk JSON',async()=>{setup();globalThis.fetch=async()=>new Response('!');await assert.rejects(run())})
test('Sıfır yağış',async()=>{setup(o=>o.hourly.precipitation.fill(0));assert.equal((await run()).next72hRain,0)})
test('Eksik gelecek verisi geçmişi bozmaz',async()=>{setup(o=>o.hourly.precipitation[144]=null);const r=await run();assert.equal(r.past72hRain,7.2);assert.equal(r.next72hRain,null)})
test('API parametreleri',async()=>{setup((o,n,url,opts)=>{const p=new URL(url).searchParams;assert.equal(p.get('timezone'),'Europe/Istanbul');assert.equal(p.get('past_hours'),'72');assert.equal(p.get('forecast_hours'),'73');assert.equal(p.get('hourly').split(',').length,7);assert.equal(opts.cache,'no-store')});await run()})
