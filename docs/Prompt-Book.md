# Prompt Book ve YZ Kullanım Beyanı

Tek özgün kullanıcı istemi tam metniyle [Gorev.txt](Gorev.txt) dosyasındadır. Codex bu istemi proje gereksinimlerini ayırmak, kod yazmak, hata ayıklamak, metin hazırlamak ve testleri yürütmek için kullandı. İlk tarayıcı denemesinde oturum geçiş hatası saptandı. Veri geçişi düzeltildi, test tekrarlandı. Tamamlanmayan doğrulamalar Test.md içinde.

## Gerçek komut günlüğü

| Araç | Amaç | Tam komut | Çıktı özeti | Doğrulama | Yapılan değişiklik |
|---|---|---|---|---|---|
| Node, moduller/hava72 | Özgün test | `node --test test.mjs extra.mjs audit.mjs` | 88 geçti | Hata sayısı 0 | Modül korunuyor |
| Node, proje kökü | Arşiv köprüsü | `node backend/bridge.mjs > ../work/archive` | 39 nokta | Referans ve ortak hücre kontrol edildi | Arşiv saati açık geçirildi |
| Node, proje kökü | Canlı bağlantı | `node backend/bridge.mjs live > ../work/live 2> ../work/error` | 39 yanıt | Referans ve eksik alanlar incelendi | Tek toplu çağrı bağlandı |
| npm, frontend | Üretim paketi | `npm run build` | Vite paketi | TypeScript derlendi | Oturum geçişinden sonra yeniden derlendi |
| Python, proje kökü | API ve model | `.venv/bin/python -m unittest discover -s tests` | 11 geçti | Yetki ve kısıt kontrolleri | Test veritabanı ayrıldı |
| Node, proje kökü | Arayüz kararları | `node --test tests/site.test.ts` | İlk çalıştırma modül hatası, ardından 3 geçti | Eşik ve bütçe doğrulandı | frontend paketi ES modülüne çevrildi |
| Python, proje kökü | Veri denetimi | `.venv/bin/python tests/audit.py` | Dokuz tablo | Toplam ve anahtar kontrolleri | Temizleme raporu oluşturuldu |

Yedi gerçek terminal kaydı vardır. Bunlar bağımsız kullanıcı istemleri değildir. Beş ayrı YZ istemi isteniyorsa yalnız bir tanesi belgelenebildi. Diğerleri uydurulmadı.

## Araçların rolü

OpenAI Codex kodu, model örneğini, Türkçe arayüzü ve belgeleri üretti. Web araması AFAD rehberindeki ifadeleri kontrol etmekte kullanıldı. Node, npm ve Python kurulum, veri işleme ve test araçlarıydı. Playwright bağımsız başlatılamadı. Codex uygulama içi tarayıcısı ile canlı sayfada etkileşim ve ekran kaydı yerine ekran görüntüsü alındı. Shapely kıyı geometrisini kırptı. Ruff ve Prettier kodu biçimlendirdi. PyMuPDF sunumu üretti ve sayfaları görsel kontrol için işledi. Üretken görsel, insan sesi ve video kullanılmadı. Saha doğrulaması yapılmadı.
