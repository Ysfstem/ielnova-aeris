# AERİS | Afet Erken Risk ve İklim Sistemi

Tahminden aksiyona: İklime dirençli şehirlerin karar merkezi.

İklime Dirençli Şehirler • İstanbul öğrenci prototipi

## Başlangıç

ZIP’i açın. baslat.py ile aynı dizinde macOS ve Linux için `python3 baslat.py`, Windows için `py baslat.py` çalıştırın. İlk kurulumda internet, npm, Node.js 22.18+ ve Python 3.12 önerilir. macOS üzerinde Node 26.15.0 ve Python 3.12.16 ile denendi. Birden fazla Python varsa `python3.12 baslat.py` kullanın. Kilitler requirements.txt ve frontend/package-lock.json içinde. Yerel ortam .venv altında kurulur.

İlk açılışta terminalde 10–256 karakterlik belediye parolası belirleyin. Yazarken ekranda görünmez. Alternatif olarak ilk açılıştan önce AERIS_PASSWORD ortam değişkenini tanımlayın. .env.example yalnızca örnektir. Sonraki çalıştırmalarda kayıtlı özet kullanılır. http://127.0.0.1:8000 adresini açın. Port doluysa bu uygulamaya ait önceki terminali Ctrl+C ile durdurun. Çevrimdışı yeniden açmak için `python3 baslat.py --offline` veya `py baslat.py --offline` kullanın. Bu seçenek dış hava sorgusunu da kapatır.

Geliştirme için sunucu açıkken frontend dizininde `npm run dev` çalıştırın. Vite /api isteklerini 8000 portuna iletir. Demo tek süreçlidir. SQLite dosyasını yalnızca sunucu açar. HTTPS’te Secure, her oturumda HttpOnly ve SameSite Strict kullanılır. Oturum bir saat sürer. Yeniden başlatma oturumları sonlandırır. Parola özeti rastgele tuzlu PBKDF2-SHA256 ile 600.000 yinelemede oluşturulur. Beş başarısız deneme beş dakika sınırı getirir. POST istekleri özel X-Aeris başlığı gerektirir ve çapraz site istekleri engellenir. Üretim dağıtımı kapsam dışıdır.

## Problem, kullanıcılar ve kabul ölçütleri

Bir yolcu, bir koordinatör ve bir planlamacı aynı sağanağa farklı zaman ölçeklerinde bakıyor. AERİS, ortak noktalar üzerinden üç kararı destekler.

1. Vatandaş olarak gideceğim ilçeyi ve saati seçip ulaşım biçimime uygun bilgiyi ve karşılaştırılabilir diğer saatleri görmek istiyorum. **K1** Fatih’te saat değişince grafik, tarih ve kart birlikte değişir. Senaryoda 15 Aralık seçildiğinde yalnız daha düşük göstergeye sahip saatler listelenir. Kayabaşı araması Başakşehir tahminine bağlanır.
2. Belediye koordinatörü olarak riskin nedenlerini, kaynakların durumunu ve hangi bölgelerin öncelikli olduğunu görmek istiyorum. **K2** Kadıköy seçimi girişte korunur. Senaryoda iki ana katkı, kaynak filtresi, sıralama ve elle tetiklenen test alarmı görünür. Gerçek ekip sevki yoktur.
3. Belediye planlamacısı olarak girdiğim bütçenin hangi bölgede hangi yatırıma ayrılacağını ve bunun gerekçesini görmek istiyorum. **K3** Mevsimsel risk ve yatırım ekranında senaryo için 1.000.000 TL girildiğinde kullanılan ve kalan toplamı bütçeye eşittir. Sıfır geçerlidir. Gerçek modda doğrulanmış proje yoksa bütçe korunur.

## Dosyalar

- docs/Model.md hesaplama, veri sözlüğü ve lisans notlarını içerir.
- docs/Temizleme.md, docs/Test.md, docs/Juri.md, docs/Prompt-Book.md ve docs/AERIS.pdf teslim belgeleridir.
- veri altındaki üç açıklama ve moduller/hava72/README.md özgün kaynak notlarıdır.
- Giriş yapmadan arşivi inceleyin. Saatlik puan, ekip ve yatırım gösterimi için özellikle Senaryo seçin. Bu sistem resmî uyarı vermez.

## Güncel veri bağlantıları

Normal açılışta **Canlı + senaryo**, çevrimdışı açılışta Arşiv seçilir. Yerel veriler bölümünde 39 örnek noktanın statik coğrafi ölçümleri bulunur. Canlı yatırım sekmesinde ECMWF SEAS5 aylık model verileri kullanılır. [Kaynak, kapsam, lisans ve yeniden üretim](docs/Kaynaklar.md) bilgileri ilk teslimdeki Model.md ve sunumun veri kapsamını günceller. Gerçek sel puanı kalibrasyon ve eksik fiziksel girdiler nedeniyle kapalıdır.

## Ekip ve su birikimi demosu

Her yerel sunucu kendi veritabanındaki parolayı kullanır. Başlatma terminalinde yazan adresi açın. Bir önizleme parolası diğer kurulumlarda geçerli olmayabilir.

1. Senaryo modunda **72 saati oynat** ile yağışın ve yüzeyde kalan suyun değişimini izleyin. Su miktarı örnek birim alan için eşdeğer mm değeridir. Sokaktaki su derinliği değildir.
2. Yerel yönetimler için giriş yapın. Acil durum ekranında ekip kodu ve türü girin. Başlangıç ilçesini seçin ya da rastgele bırakın. Kişisel bilgi girmeyin. **Ekip ekle** ile kaydedin.
3. Haritada hedef ilçeyi seçip **Hareketi başlat** düğmesine basın. Gösterim kuş uçuşu animasyondur. Gerçek rota, süre veya sevk yoktur. Varınca ekip görevde olur. Yeniden kullanmak için durumunu uygun yapın. Liste bu sekmede oturum boyunca tutulur, yenileme veya çıkışta sıfırlanır. Sekme veya mod değişikliği devam eden hareketi iptal eder.
4. Yatırımda 1.000.000,50 gibi Türkçe biçimli tutar girebilirsiniz. İlk sunumdaki kaldırım örneği önceki sürüme aittir. Güncel yöntem ve sınırlar docs/Model.md sonundadır.

## Canlı veriye senaryo ekleme

**Canlı** görünümünde **Canlı veriye senaryo ekle** düğmesiyle seçili ilçeyi ve saat adımını koruyarak **Canlı + senaryo** görünümüne geçin. Tekrar saf hava verisine geçmek için **Yalnız canlı veriye dön** düğmesini kullanın. Çevrimdışı kullanım için ayrı Arşiv ve Senaryo seçenekleri vardır.

- Yağış, olasılık, rüzgâr, hamle, referans zamanı ve 72 saatlik model serisi aynı Open-Meteo sorgusundan gelir. Mevsimlik sekme ECMWF SEAS5 sorgusunu korur.
- Örnek zemin, drenaj ve geçirimsizlik parametreleri canlı yağış serisiyle birleştirilir. Birikim ve puan simülasyondur. Ekipler, maliyetler ve yatırım dağılımı da sentetiktir. Bu sonuçlar kalibre edilmemiştir ve otomatik alarm üretmez. Örnek yatırım hesabı 72 saatlik seriyi mevsime uzatmaz.
- Haritadaki oklar rüzgârın gittiği yöne hareket eder. Renkli halkalar yalnız yağış olan örnek noktalarda genişler. Ok hızı ve halka boyutu görselleştirme amaçlıdır. Radar veya taşkın sınırı gösterilmez. Hareketi azaltma tercihi varsa harita akışı başlangıçta kapalıdır. Akış ve 72 saatlik oynatma bağımsızdır.
- API için mode=hybrid seçeneği weather, risk, municipality/operations ve municipality/plan uçlarında desteklenir. mode=live sentetik veri içermez. Eski kayıtta ya da yağış serisi eksikse etkilenen saatlerde örnek sel puanı gösterilmez. Bağlantı hatasında örnek yağışa geçilmez.
