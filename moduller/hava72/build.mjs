import {readFileSync,writeFileSync} from 'node:fs';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
writeFileSync(new URL('Canli-Test.html',import.meta.url),read('page.txt').replace('/*MODULE*/',read('weather.mjs').replace(/^export /gm,'')).replace('/*POINTS*/',read('points.json')));
