// Open-Meteo | https://open-meteo.com/en/docs
const fields = {
  temperature_2m: ['°C', -100, 70],
  precipitation: ['mm', 0, 2000],
  precipitation_probability: ['%', 0, 100],
  relative_humidity_2m: ['%', 0, 100],
  wind_speed_10m: ['km/h', 0, 600],
  wind_direction_10m: ['°', 0, 360],
  wind_gusts_10m: ['km/h', 0, 600]
};
const hour = () => Math.floor(Date.now()/3600000)*3600;
const validPoint = (x,y) => Number.isFinite(x) && Math.abs(x)<=90 &&
  Number.isFinite(y) && Math.abs(y)<=180;
function fail(message){ throw new Error(message); }

export function parseWeather(data, point, ref=hour()){
  if (!Number.isSafeInteger(ref) || ref%3600) fail('Referans saati geçersiz.');
  const {hourly:h,hourly_units:u,latitude:x,longitude:y}=data??{};
  if(!validPoint(x,y) || !validPoint(...point)) fail('Konum eksik.');
  const [lat,lon]=point;
  const distance=Math.hypot(x-lat,((y-lon+540)%360-180)*Math.cos(lat*Math.PI/180))*111.2;
  if(distance>25) fail('Model noktası istenen konumdan çok uzak.');
  if(u?.time!=='unixtime' || u?.precipitation!=='mm') fail('Saat veya yağış birimi geçersiz.');
  if(!Array.isArray(h?.time) || h.time.length!==145) fail('145 saatlik kayıt bekleniyor.');
  for(let j=0;j<145;j++){
    if(h.time[j]!==ref+(j-72)*3600) fail('Zaman dizisi güncel değil veya kesintili.');
  }
  const hourly={time:h.time.slice()}, missing={};
  for(const [key,[unit,min,max]] of Object.entries(fields)){
    const values=h[key];
    if(key==='precipitation' && (!Array.isArray(values)||values.length!==145))
      fail('Yağış kayıtları eksik.');
    const ok=u[key]===unit && Array.isArray(values) && values.length===145;
    hourly[key]=Array.from({length:145},(_,j)=>{
      const v=ok ? values[j] : null;
      return Number.isFinite(v) && v>=min && v<=max ? v : null;
    });
    missing[key]=hourly[key].filter(v=>v===null).length;
  }
  // t anındaki yağış (t-1 saat, t] aralığıdır. İlk kayıt pencerenin dışında.
  function total(start){
    const a=hourly.precipitation.slice(start,start+72);
    if(a.includes(null)) return null;
    return +a.reduce((s,v)=>s+v,0).toFixed(6);
  }
  return {past72hRain:total(1), next72hRain:total(73),hourly,missing,
    modelPoint:[x,y],requestedPoint:[lat,lon],distanceKm:+distance.toFixed(2),
    referenceHour:new Date(ref*1000).toISOString(),updatedAt:new Date(Date.now()).toISOString()};
}

async function request(points){
  const params=new URLSearchParams({
    latitude:points.map(p=>p[0]).join(','),longitude:points.map(p=>p[1]).join(','),
    hourly:Object.keys(fields).join(','),past_hours:72,forecast_hours:73,
    timeformat:'unixtime',timezone:'Europe/Istanbul'
  });
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),20000);
  try{
    const r=await fetch('https://api.open-meteo.com/v1/forecast?'+params,
      {signal:ctrl.signal,cache:'no-store'});
    if(!r.ok){
      if(r.status===429) fail('İstek sınırına ulaşıldı. Daha sonra tekrar deneyin.');
      fail('Hava servisi yanıt vermedi (HTTP '+r.status+').');
    }
    return await r.json();
  }catch(e){
    if(ctrl.signal.aborted) fail('20 saniye içinde yanıt gelmedi.');
    if(e instanceof SyntaxError) fail('Yanıt okunamadı.');
    if(e instanceof TypeError) fail('Bağlantıyı ve tarayıcı izinlerini kontrol edin.');
    throw e;
  }finally{ clearTimeout(timer); }
}

export async function getWeatherBatch(points){
  if(!Array.isArray(points)||!points.length||points.length>39) fail('1–39 nokta seçin.');
  const copy=Array.from(points,p=>{
    if(!Array.isArray(p)||p.length!==2||!validPoint(...p)) fail('Geçersiz koordinat.');
    return p.slice();
  });
  for(let attempt=0;attempt<2;attempt++){
    const ref=hour(), data=await request(copy);
    if(hour()!==ref) continue;
    const list=Array.isArray(data)?data:[data];
    if(list.length!==copy.length) fail('Konum sayısı yanıtla eşleşmiyor.');
    const rows=list.map((d,i)=>{
      try{return parseWeather(d,copy[i],ref);}
      catch(e){return {error:e.message,requestedPoint:copy[i]};}
    });
    if(rows.every(d=>d.error)) fail(rows[0].error);
    return rows;
  }
  fail('Saat değişti, sorguyu yenileyin.');
}
export async function getWeather(lat,lon){
  return (await getWeatherBatch([[lat,lon]]))[0];
}
