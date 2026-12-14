# Doğrulama raporu • 14 Aralık 2026

| Kontrol | Gözlem |
|---|---|
| K1 | Fatih arşivinde 14.00 → 15.00, senaryoda 15 Aralık 00.00 ve Kadıköy seçimi tarayıcıda denendi. Mahalle bağlantıları veri kontrolünden geçti. |
| K2 | Yetkili girişinde Kadıköy ve saat korundu. Görsel test alarmı gösterildi. Çıkıştan sonra korumalı API 401 verdi. |
| K3 | Masaüstünde 1.000.000 TL bütçeden 990.000 TL harcandı. Telefon boyutunda 500.000 TL’den 450.000 TL harcandı. İki ekranda da sıfır TL sıfır harcama verdi. Bunlar simülasyondur. |
| Tarayıcı | Uygulama içi gerçek tarayıcı, 1440×1050 ve 390×844 CSS piksel. Fiziksel telefon testi yapılmadı. macOS bağımsız Chromium sürecini engelledi. |
| Hava72 | Kendi dizininde `node --test test.mjs extra.mjs audit.mjs` ile 88/88 geçti. Taklit yanıtlar ve arşiv içerir. |
| Yeni Python | Kök dizinde `.venv/bin/python -m unittest discover -s tests` ile 11/11 geçti. Konum, hücre, saat, kesinti, eksik değer, sınır, ileri veri, nüfus, tekrar, bütçe, yetki ve çıkış kapsandı. |
| Yeni TypeScript | `node --test tests/site.test.ts` ile 3/3 geçti. Kritik geçiş, tam kuruş ve alternatif saati sınar. |
| Kurulum | macOS üzerinde python3.12 baslat.py ve --offline yeniden açılışı, sağlık ve arşiv uçları denendi. Canlı mod çevrimdışıyken açıklamalı hata verdi. Windows ve Linux çalıştırılmadı. |
| Canlı | 39 noktalı Node isteği, FastAPI yanıtı ve Fatih ekranı görüldü. Bu deneme hizmet sürekliliğini kanıtlamaz. |
| Üretim | tsc ve Vite başarılı. Sıkıştırılmamış JS yaklaşık 749 kB olduğu için Vite boyut uyarısı verdi. Test istemcisinin httpx desteği için kullanımdan kaldırma uyarısı var. |
| Girdi bütünlüğü | Özgün iki klasöre karşı diff -qr fark vermedi. tests/audit.py doğrulandı. |

Fiziksel telefon, sesin duyulması, konum izni, gerçek 429, uzun süreli trafik, HTTPS dağıtımı, canlı kritik eşik geçişi ve saha doğruluğu doğrulanmadı. Geçiş tekrarı fonksiyon düzeyinde test edildi. Eksik fiziksel katmanlar varken gerçek alarm üretilemez. Resmî uyarılar bağlantı üzerinden izlenir. Canlı uyarı beslemesi yoktur.

## GitHub teslim kontrolü

- [x] Kaynaklar, kilitler, örnek ortam dosyası, testler, konuşma ve PDF pakette.
- [x] Parola, kişisel kullanıcı bilgisi, ses, .env, SQLite, .venv ve node_modules teslim ZIP’inin dışında.
- [x] Ham veriler ve Hava72 değişmedi. Tema yalnız adıyla kullanıldı.
- [ ] Üçüncü taraf veri ve kodun yeniden yayımlama haklarını kurumlarla doğrula.
- [ ] Jüri beş ayrı YZ istemi istiyorsa gerçek ek kayıtlar gerekli.
- [ ] Windows, Linux ve fiziksel telefon kontrollerini tamamla.
- [ ] Yayın için kullanıcı onayı gerekli. GitHub’a gönderim, dağıtım ve gerçek bildirim yapılmadı.

## Canlı + senaryo ek kontrolleri

Sürüm ekinde 22 Python, 6 TypeScript ve 88 Hava72 testi bulunur. Canlı ve karma uçlarda aynı alım zamanındaki 39 × 72 saat karşılaştırıldı. Yağış, 3 ve 72 saatlik toplam, olasılık, rüzgâr yönü, hız, hamle ve saat eşleşti. Eksik yağış, eski önbellek, çevrimdışı durum, halka kapalı puan ve rüzgâr yönü ayrıca test edildi. Tarayıcıda seçili saati koruma, hareketi açma ve kapatma, oynatma, yetkili girişi, ekip kontrolleri ve SEAS5 ile aynı ekranda örnek plan oluşturma kontrol edildi. Birleştirilmiş görünüm gerçek sel tahmini değildir.
