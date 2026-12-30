# Pelit Park Hotel • Sanal POS entegrasyon ön bilgileri

**Banka teknik ekibine**

Pelit Park Hotel, Trabzon’daki konaklamalar için doğrudan rezervasyon sayfasına sanal POS eklemeyi planlıyor. Otelde ödeme şu anda tek ödeme seçeneğidir. Aşağıdaki bağlantılar entegrasyon planına aittir. Canlı bildirim kabulü ve çevrim içi tahsilat henüz açık değildir.

| Bilgi | Planlanan değer |
| --- | --- |
| İş yeri | Pelit Park Hotel |
| İnternet sitesi | https://pelitparkhotel.com/ |
| İletişim | info@pelitparkhotel.com · +90 552 151 00 12 |
| Adres | Üniversite Mh. Akif Saruhan Cd. No:77/1, Ortahisar, Trabzon |
| Para birimi | TRY · Tutarlar uygulamada kuruş olarak tutulur |
| Ödeme kanalı | Bankanın barındırdığı 3D Secure ödeme sayfası |
| Başarılı işlem dönüşü | https://pelitparkhotel.com/api/payments/return/success |
| Başarısız veya iptal edilen işlem dönüşü | https://pelitparkhotel.com/api/payments/return/failure |
| Sunucudan sunucuya bildirim | POST https://pelitparkhotel.com/api/payments/webhook |

Bu adresler ön taslaktır. Kesin adresleri ve gerekiyorsa sabit çıkış IP’sini test sunucusunu hazırladıktan sonra paylaşacağız. Alan adı ve üye iş yeri bilgilerini banka kaydı öncesinde birlikte doğrulayacağız.

## Tahsilat seçenekleri

- Misafir ilk gece bedelini öderse, kalan tutarı otele girişte ödeyecek. İlk gecenin indirimler sonrası kesin tutarı belirlenemiyorsa bu seçenek sunulmayacak.
- Misafir tüm konaklama bedelini tek işlemde ödeyebilecek.
- Tek gecelik rezervasyonlarda iki tutar aynı olacağı için tek ödeme seçeneği yeterli olacak.

Kart numarası ve güvenlik kodu otel formunda istenmeyecek. Misafir bankanın sayfasına yönlendirilecek. Bankadan gelen imzalı bildirimi ve işlem sorgusunu sunucuda doğrulayacağız. Sipariş numarası, tutar ve para birimi eşleşmeden ödemeyi kaydetmeyeceğiz. Aynı işlem tekrar bildirildiğinde ikinci bir tahsilat kaydı oluşmayacak. Ödeme ve otel rezervasyonu ayrı takip edilecek.

## Bankadan rica ettiğimiz bilgiler

1. 3D Secure ve banka ödeme sayfası için güncel entegrasyon kılavuzu, test ve canlı ortam adresleri, izin verilen yönlendirme alan adları.
2. Test üye iş yeri ve terminal bilgilerinin, gerekli sertifikaların ve şifrelerin iletileceği güvenli kanal. Test kartları ve örnek başarılı, başarısız, iptal ve zaman aşımı senaryoları.
3. İmza oluşturma ve doğrulama kuralları, zaman damgası ve karakter kodlaması, geri dönüş yöntemi, bildirim örnekleri, beklenen yanıt ve yeniden deneme takvimi.
4. Sipariş numarası biçimi, para birimi kodu, tutar formatı, işlem sorgulama, mükerrer işlem önleme, ön provizyon, provizyon kapama, iptal, tam ve kısmi iade yöntemleri.
5. Alan adı, IP, TLS, test ve canlıya geçiş şartları. Web sitesinde ve başvuruda istenen şirket bilgileri, sözleşmeler, iptal ve iade metinleri ile diğer belgelerin listesi.

Lütfen gizli anahtarları ve parolaları bankanın güvenli kanalı üzerinden paylaşın.
