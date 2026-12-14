import csv,json,unicodedata
from pathlib import Path
def read(name):return json.loads(Path('moduller/hava72/'+name+'.json').read_text(encoding='utf8'))
points=read('points')
snap=read('snapshot')
names={p[0] for p in points}
report=['# Temizleme raporu','', 'Dosya | Satır | BOM | Boş hücre | Birebir tekrar | NFC veya boşluk farkı','---|---:|---|---:|---:|---:']
tables={}
for f in sorted(Path('veri').glob('*.csv')):
    with f.open(encoding='utf-8-sig') as file:
        rows=tables[f.stem]=list(csv.DictReader(file))
    cells=[v for r in rows for v in r.values()]
    report.append(' | '.join(map(str,[f.name,len(rows),'Var' if f.read_bytes().startswith(bytes.fromhex('efbbbf')) else 'Yok',cells.count(''),len(rows)-len(set(tuple(r.values()) for r in rows)),sum(v!=unicodedata.normalize('NFC',v.strip()) for v in cells)])))
assert len(names)==len(points)==39
for key in ('ilce_2025','mahalle_2025','sel_vakalari'):
    assert not {r['ilce'] for r in tables[key]}-names
assert len(set((r['ilce'],r['mahalle']) for r in tables['mahalle_2025']))==5
assert sum(int(r['nufus_2025']) for r in tables['ilce_2025'])==15754053
assert len(set(r['olay_grubu'] for r in tables['sel_vakalari']))==8
assert sum(bool(r['mm_72_saat']) for r in tables['istasyon'])==35
assert len(snap['ids'])==39 and all(len(snap['cells'][i][2])==145 for i in snap['ids'])
report+=['','UTF-8 BOM okuma sırasında ayrıldı. Ham dosyalar korunuyor. Boş hücreler bilinmiyor. İlçe, olay ve mahalle kayıtlarında Hava72 ile eşleşmeyen ilçe yok. Eyüp adı eski tahminde kalır. Olay tablosunda Eyüpsultan kullanılır. 39 benzersiz nokta, 15.754.053 kişi ve ilçe ile eşlenen 5 benzersiz mahalle doğrulandı. 35 tam istasyon toplamı ve 8 olay grubu var. Arşivde 145 saatlik '+str(len(set(snap['ids'])))+' farklı hücre var.']
Path('docs/Temizleme.md').write_text('\n'.join(report),encoding='utf8')
