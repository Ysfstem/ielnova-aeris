# Gerçek kaynaklar ve kapsam • 14 Aralık 2026

39 sabit Hava72 koordinatı esas alındı. İlçenin tamamı, adres veya güzergâh hakkında kesin sonuç çıkmaz. Şile örnek noktası 2021 poligonunun dışında kaldığı için ayrıca işaretlendi. Harita sınırları ve yükseklikler statik referanstır. Bu dosyalardan gerçek sel puanı üretilmez.

- [geoBoundaries gbOpen TUR ADM2](https://www.geoboundaries.org/api/current/gbOpen/TUR/ADM2/) • 2021, TUR-ADM2-54988432, © OpenStreetMap contributors, OSM Boundaries. İlçe adları ve merkez konumuyla İstanbul seçildi. Prince Islands → Adalar. Geometri 0,00012 derece toleransla sadeleştirildi. frontend/districts.json türetilmiş veri tabanı [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) kapsamındadır. Resmî kadastro verisi değildir.
- [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/) • N40–41 E028–029, yüzey yüksekliği (m), 5×5 örnekle yerel düzlem eğimi (%). Bina ve bitki etkileri vardır. Modified Copernicus DEM data © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. All rights reserved. Kullanım koşulları veri kaynağında.
- [HydroRIVERS 1.0](https://www.hydrosheds.org/products/hydrorivers) • Avrupa ve Orta Doğu hattına en kısa düz mesafe, EPSG:32635, metre. Lehner & Grill (2013), Global river hydrography and network routing, doi:10.1002/hyp.9740. HydroSHEDS lisansı geçerlidir. Küçük, kapalı ve kentsel dereler eksik olabilir. Mesafe drenaj kapasitesini göstermez.
- [ESA WorldCover 10 m 2021 v200](https://esa-worldcover.org/en/data-access) • © ESA WorldCover project 2021, Contains modified Copernicus Sentinel data (2021), processed by ESA WorldCover consortium. CC BY 4.0. 500 m yarıçapında merkezi daireye giren geçerli pikseller içinde bitki (10,20,30,40,90,95,100), yapılaşma (50) ve kalıcı su (80) sınıflarının payı. Su paydada kalır. Kalan diğer sınıflar gösterilmez. Yapılaşma geçirimsizlik yerine kullanılmaz. Bitki örtüsü kamusal yeşil alan değildir.

## Yeniden üretim

Proje kökünden ayrı bir analiz ortamında numpy, rasterio, pyproj, shapely ve pyshp 3 kurun. Aşağıdaki komutlarda klasör yalnızca bu indirilen kaynakları içermelidir. Kaynak rasterlar sunucunun çalışması için gerekli değil.

```bash
D=$(mktemp -d)
curl -fL https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/TUR/ADM2/geoBoundaries-TUR-ADM2.geojson -o "$D/tur.geojson"
curl -fL https://data.hydrosheds.org/file/HydroRIVERS/HydroRIVERS_v10_eu_shp.zip -o "$D/rivers.zip"
unzip "$D/rivers.zip" -d "$D"
curl -fL https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N39E027_Map.tif -o "$D/cover.tif"
for x in 40 41; do for y in 028 029; do
 n=Copernicus_DSM_COG_10_N${x}_00_E${y}_00_DEM
 curl -fL "https://copernicus-dem-30m.s3.amazonaws.com/$n/$n.tif" -o "$D/$x$y.tif"
done; done
python scripts/layers.py "$D"
```
