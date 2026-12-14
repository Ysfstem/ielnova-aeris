# Veri sözlüğü ve karar mantığı

## Kaynak ve kapsam

Özgün veri dosyaları ile V3 kodu, aynı günün yerel AERIS girdi paketinden kopyalandı. Önceki çalışma klasörüne yazılmadı. Başlıklar ve kaynak bağlantıları veri/Kaynaklar.txt, Guncelleme.txt, Sel_veri_notlari.txt ve Hava72 README içinde korunur.

| Girdi | Dönem, birim ve işlem | Kullanım sınırı |
|---|---|---|
| Hava72 points.json, Open-Meteo | 39 yaklaşık enlem ve boylam, derece. Saatlik model yağışı mm, olasılık %, rüzgâr km/sa ve yön derece. UTC Unix saniyesi ekranda TSİ olur. | İlçe ortalaması veya istasyon gözlemi değildir. Arşivde yön, hız ve olasılık yok. |
| snapshot.json | 14 Aralık 2026 13.00 TSİ referansı. ids ile cells eşleştirilir. Geçmiş [1,73), gelecek [73,145). Her etiket önceki saatin sonudur. | Alınma saati bilinmiyor. 26 hücre bu örneğe özgü. Sağlayıcı güncelleme saati çıkarılmıyor. |
| TÜİK ADNKS ikincil derleme ve KAP | ilce_2025 ve mahalle_2025 kişi. 2024 yuvarlak km² alanı sabit kabul edilir. CSV’deki yaklaşık kişi/km² kullanılır. | İlçe nüfusu etkilenen kişi sayısı değildir. Mahalle ilçe ve adla bağlanır. |
| MGM istasyon | 11–14 Aralık 2026, 09.00 TSİ bitişli üç tam gün, mm. Son gözlem ayrı. | 42 kayıttan 35 tam. İstasyon yüksekliğinden eğim türetilmez. |
| MGM günlük ve saatlik | 14 Aralık 2026 paketindeki eski tahminler. Merkez ve İstanbul geneli, °C, %, km/sa ve hadise sınıfı. | Güncel hesaba girmez. |
| MGM iklim | 1950–2025 İstanbul aylık toplam yağış ortalaması, mm. Aralık, ocak, şubat satırları doğrudan okunur. | Sabit kış dönemi. İlçe farkı veya gelecek tahmini üretmez. |
| Sel seçkisi | 25 ilçe-tarih kaydı ve 8 olay grubu. Satırdaki kaynak URL’si gösterilir. | Haber sıklığı kullanılmaz. İstanbul İtfaiyesinin 2021–2025 kent geneli yıllık müdahale sayılarıyla toplanmaz. |
| Ayvalıdere | 2019 tasarım debisi m³/sn, tek proje. | İşletme kapasitesine veya ilçeye genellenmez. |

[Open-Meteo](https://open-meteo.com/) model verisi için CC BY 4.0 atfı korunmalıdır. [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) kamu malı 1:10m kara geometrisi 26–32° D ve 39–43° K kutusuna kesildi. Yerel dosya frontend/land.json kıyı bağlamı verir. Resmî sınır hassasiyeti yoktur. Davranış metinleri [AFAD sel rehberine](https://canakkale.afad.gov.tr/sel) bağlıdır. MGM, ikincil derlemeler, haberler ve özgün modül için yeniden dağıtım hakkı ayrıca doğrulanmalıdır. Yerel teslimin internet yayınına izni varsayılmaz.

## Hesaplama v1

backend/v1.json sabitleri yalnız eğitim amaçlıdır. P3 ve P72, seçili j saatine kadar son 3 ve 72 değerin toplamının sırasıyla 30 ve 100 mm’ye bölünüp 0–1 aralığına kırpılmasıyla elde edilir. D dere yakınlığı, A alçak alanda birikme, G geçirimsizliktir. 0 düşük ve 1 yüksek katkıdır. Eksik saat veya fiziksel değer hesabı durdurur.

Puan = 100 × (0,40 P3 + 0,20 P72 + 0,40 Y). Kısa sağanak ve yerel duyarlılığa eşit ağırlık, daha uzun ıslak döneme daha az ağırlık verilir. Dere sınıfında Y = 0,50 D + 0,30 A + 0,20 G. Yapı sınıfında Y = 0,50 G + 0,30 A + 0,20 D. Karmada aritmetik ortalama alınır. Puan bir kez tam sayıya yuvarlanır. 0–19 çok düşük, 20–39 düşük, 40–59 orta, 60–79 yüksek, 80–100 çok yüksek. Son eşik sadece arayüz testi içindir. Bunlar hidrolojik kalibrasyon veya olasılık değildir.

points.json sıfır tabanlı sıra numarası i için i mod 3 sırasıyla Dere, Yapı ve Karma sınıfı verir. D, A ve G için (40 + (i × k mod 61)) / 100 kullanılır. k sırasıyla 7, 13, 19’dur. Yağış backend/model.py içindeki rain fonksiyonunda dört üçgensel sağanakla üretilir. Rüzgâr hızı 12 + i mod 20, yön 43i mod 360. Bunların bölgeyle gerçek ilişkisi yoktur. Ekip konumları kaynak türü ve durum indeksinden sabit olarak üretilir. Mesafe kuş uçuşudur. Akut sıralama puan, nüfus ve ad sırasını kullanır. Nüfus ve rüzgâr tehlikeye katılmaz.

## Kış planı ve kısıtlar

Bir ilçede tek örnek alan vardır. 0 tabanlı proje sırası k için (i+k) mod 5 sıfırsa örnek uygunluk yoktur. Diğerlerinde paket miktarı temel miktarın (1 + i mod 3) katıdır ve kapasiteye eşittir. Birim bedel, ön koşul ve 14 Aralık 2026 örnek fiyat tarihi v1.json dosyasındadır. Tüm projeler saha incelemesine bağlıdır.

| Tür | Örnek temel miktar | TL/birim | Ek fayda endeksi |
|---|---:|---:|---:|
| Drenaj | 100 m | 2.000 | 0,95 |
| Sünger park | 200 m² | 850 | 0,80 |
| Yeşil çatı | 100 m² | 1.500 | 0,72 |
| Geçirgen kaldırım | 150 m² | 600 | 0,50 |

Yapısal duyarlılık Y kalıcı koşulu temsil ettiği için ağırlığı 0,50. Maruziyet (nüfus / 1.100.000, en çok 1) ve paket ek faydası eşit 0,25 ağırlıktadır. Ek fayda bir varsayımdır. Öncelik bir kez kuruş cinsinden fiyata bölünür. Büyükten küçüğe taramada kalan bütçeye sığan ilk uygun paket alınır. Alan tekrar seçilmez. Yöntem ucuz paketlere yönelebilir ve küresel optimum garantisi vermez. 72 saatlik tahmin, iklim ortalaması ve haber sayısı bu sıralamaya girmez. Korunan kişi veya azaltılan risk yüzdesi hesaplanmaz.

## İsteğe bağlı katmanların içe aktarım tanımı

Henüz otomatik aktarım yoktur. Gelecek işlem için ilçe anahtarı, kaynak URL, lisans, tarih, çözünürlük, kapsama oranı, birim ve eksik değer kodu zorunludur. Copernicus DEM’den metre ve eğim derecesi üretilir. HydroRIVERS ile aynı EPSG:32635 projeksiyonuna dönüştürülen noktanın en yakın çizgiye uzaklığı metre olarak alınır. Kapalı dereler için saha kontrolü gerekir. Copernicus Imperviousness ve İBB yeşil alan poligonları doğrulanmış alan kesişimleriyle oranlanır. Park sayısı ve kanal arızası vekil değişken değildir. Saha doğrulaması, lisans onayı ve bağımsız kalibrasyon tamamlanmadan gerçek model açılmaz.

## Güncel senaryo • birikim ve paket seçimi

Bu bölüm önceki v1 senaryosunun birikim ve seçim kurallarını günceller. Canlı ve arşiv modunda bu hesaplar yapılmaz. Model gözlemle kalibre edilmemiştir. Gerçek fiziksel veri katmanları yalnızca bilgi verir.

Sabit örnek geçirimsizlik G korunur. Drenaj miktarı 2 + ((17 × i) mod 85) / 10 mm/sa alınır. İlk etiket öncesinde su sıfır varsayılır. Her saatte kalan su B = maks(0, önceki B + yağış × (0,25 + 0,75 G) − drenaj). Eksik saatten sonra B bilinmez. Alçak alan katkısında A yerine min(1, A + (1 − A) × B / 20) kullanılır. 20 mm yalnızca örnek doygunluk ölçeğidir. B bir yüzey alanına yayılmış eşdeğer mm değeridir. Gerçek taşkın yüksekliği değildir.

Yatırımda duyarlılık = 0,75 Y + 0,25 (1 − drenaj / 12). Dört türün uygunluk çarpanları sırasıyla drenaj açığı, (A+D)/2, G ve 1−|G−0,6| olarak varsayılır. Çarpanı 0,4 altındaki paketler ile (i+k) mod 5 sıfır olan seçenekler dışlanır. Birim paket sayısı n = 1 + ((7i + 5k) mod 3). Yerel etki, v1 temel faydası ile uygunluk çarpımına eşittir. Öncelik, duyarlılık, maruziyet ve yerel etkinin 0,50/0,25/0,25 ağırlıklı toplamıdır. Karşılaştırma değeri öncelik × yerel etki × n^0,8 olarak 10.000 ölçeğinde yuvarlanır. Yerel etki hem öncelikte hem uygulanabilir faydayı ölçeklerken kullanılır. Üs artan paket büyüklüğünün azalan ek katkısını varsayar.

Dinamik programlama her ilçe için hiçbirini almama ve bir uygun paket seçme seçeneklerini karşılaştırır. Aynı toplam kuruş maliyetinde en yüksek toplam değeri saklar. Eşit faydada düşük maliyet seçilir. Bu sadece tanımlı sentetik paket kümesinin çözümüdür. 1.000.000 TL için güncel simülasyon altı proje seçer. Kalibrasyon için tarihli yağış, drenaj, gerçek su seviyesi ve bağımsız doğrulama olayları gerekir.
