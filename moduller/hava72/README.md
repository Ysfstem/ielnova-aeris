# Hava72 · İstanbul · V3

ZIP dosyasını açın ve Canli-Test.html dosyasını güncel bir tarayıcıda çalıştırın. İnternet erişimi gerekir. Ek kütüphane yoktur. İlk seçim Fatih'tir. İlçe seçimi o anki toplu yanıtı kullanır. Yenile düğmesi 39 örnek noktanın verisini yeniden ister. Tarayıcı yerel dosyadan dış isteği kısıtlarsa sayfa bağlantı hatası gösterebilir. Uygulamanın barındırıldığı sitede HTTPS üzerinden de kullanılabilir.

## Verinin yorumu

- 39 nokta, ilçe isimleriyle etiketlenmiş yaklaşık test koordinatlarıdır. Resmî ilçe merkezleri, tüm ilçe alanı veya kullanıcı konumu değildir. Koordinatlar points.json içindedir.
- Open-Meteo saatlik precipitation alanı sıvı su eşdeğeri cinsinden toplam yağıştır. Hava modeli çıktıları istasyonlardan ayrı tutulur. Bu prototip sel olasılığı, acil durum kararı veya bütçe dağılımı üretmez.
- Son tam saat T için geçmiş dönem (T−72 saat, T], tahmin dönemi (T, T+72 saat]. 145 saat etiketinin ilk satırı geçmiş pencerenin başlangıcında bittiği için toplamdan çıkarılır. Kalan satırlardan ilk 72 ve son 72 ayrı toplanır. Ekran saatleri İstanbul, JavaScript zamanları UTC ISO biçimindedir.
- Model hücresinin koordinatı ve aynı hücreyi paylaşan diğer noktalar yanıttan okunur. Aynı hücre farklı noktaları temsil edebilir. Sıralama sağlayıcının çoklu yanıt sırasına dayanır. 25 km mesafe sınırı yanlış konumları yakalamaya yönelik kaba bir uygulama kontrolüdür. Yakın konumların yer değiştirdiğini garantiyle yakalamaz.
- 15 dakikalık süre veri sorgulama aralığıdır. Sağlayıcının modeli yenileme zamanını göstermez. İstek zamanı ve referans saati ayrıdır. Cihaz saatinin doğru olması gerekir. Sekme açıkken 30 saniyede bir yenileme gereksinimi kontrol edilir. Yeni saat, sekmeye dönüş ve bağlantının geri gelmesi de kontrol tetikler. Arka plan sekmelerinde tarayıcı zamanlayıcıyı erteleyebilir.
- Son başarılı toplu yanıt yalnızca açık sayfanın belleğindedir. İstek başarısızsa eski kayıt açıkça işaretlenir. Kısmi yanıttaki geçersiz nokta boş bırakılır. Test arşivi canlı veri yerine kullanılmaz. Sayfa kapanınca çevrimdışı kayıt korunmaz.
- Eksik veya geçersiz yağış ilgili 72 saati belirsiz yapar. Diğer değişkenlerde geçersiz değerler null olarak döner. weather.mjs içindeki aralıklar yazılım kontrolleridir, meteorolojik tehlike eşikleri değildir. Başarılı HTTP yanıtı verinin doğruluğunu tek başına garanti etmez.

## Geliştirici

Node.js 26 ile sınandı. weather.mjs tek koordinat için getWeather(lat, lon), çoklu koordinat için getWeatherBatch([[lat,lon], ...]) sağlar. next72hRain ve past72hRain sayı veya null olabilir. Toplu yanıtta önce her satırın error alanını kontrol edin. Sonuçları haritada gösterirken null veya hata durumuna sıfır atamayın. hourly alanı 145 etiket içerir. past72hRain ve next72hRain isimleri V2 uyumluluğu için korundu.

- Testler için paket klasöründe `node --test test.mjs extra.mjs audit.mjs`
- weather.mjs, points.json veya page.txt düzenlenirse `node build.mjs` ile tek dosyalık HTML yeniden üretilir.
- V2'deki original.mjs hatalı ilk sürümdü. Yanlışlıkla kullanılmasını engellemek için paketten çıkarıldı.

## Test verisi ve sınırlar

14 Aralık 2026 13.00 TSİ referanslı tek bir toplu API sorgusunun 39 örnek konumunda 26 ayrı model koordinatı döndü. Her birinin saat dizisi ve yedi değişkeninde 145'er eleman vardı. snapshot.json içinde bu yanıttan derlenen 26 yağış dizisi, noktaların hücre eşlemeleri ve bağımsız hesaplanan kontrol toplamları vardır. Öteki hava değişkenlerinin tamamı arşivlenmedi. Zaman etiketleri referans saati etrafında saatlik olarak yeniden üretilir. Canlı veriler zamanla değişecektir.

Orijinal API tarayıcıda sorgulandı. Kodun yeniden oynatma, hata, zaman ve arayüz davranış testleri Node.js ortamında koşuldu. Arayüz testleri taklit edilmiş sayfa elemanları ve saat kullanır. Yerel HTML dosyasının tarayıcıda uçtan uca ağ erişimi, gerçek arka plan zamanlaması ve görsel yerleşim doğrulanmadı. 88 testin listesi test-sonuclari.txt dosyasındadır.

## Kaynak

[Open-Meteo](https://open-meteo.com/) · [API belgeleri](https://open-meteo.com/en/docs) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Kaynak serilerden 72 saatlik toplamlar hesaplandı, aynı model koordinatları gruplandı. Kullanım öncesinde servis koşullarını ve kota sınırlarını inceleyin.
