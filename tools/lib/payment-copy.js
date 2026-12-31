"use strict";

// Turkish, English, Arabic, Georgian, Russian, Azerbaijani, Persian, German.
const { codes } = require("../../assets/stay/labels");
const copy = {
  flexible: "Esnek tarife|Flexible rate|السعر المرن|მოქნილი ტარიფი|Гибкий тариф|Çevik tarif|نرخ انعطاف‌پذیر|Flexibler Tarif",
  strict: "İade edilmez tarife|Non-refundable rate|السعر غير القابل للاسترداد|დაუბრუნებელი ტარიფი|Невозвратный тариф|Geri qaytarılmayan tarif|نرخ غیرقابل استرداد|Nicht erstattbarer Tarif",
  strictRule: "Bu tarifede online ödeme açıldığında konaklama tutarının tamamı peşin ödenir.|Once online payment is available, this rate requires full prepayment.|عند تفعيل الدفع الإلكتروني، يُدفع كامل مبلغ الإقامة مقدمًا لهذه التعريفة.|ონლაინ გადახდის ამოქმედების შემდეგ ამ ტარიფით სრული თანხა წინასწარ გადაიხდება.|После подключения онлайн-оплаты по этому тарифу потребуется полная предоплата.|Onlayn ödəniş aktiv olduqda bu tarif üzrə bütün məbləğ əvvəlcədən ödənilir.|با فعال شدن پرداخت آنلاین، کل مبلغ این نرخ از پیش پرداخت می‌شود.|Sobald die Onlinezahlung verfügbar ist, muss dieser Tarif vollständig im Voraus bezahlt werden.",
  preview: "Önizleme|Preview|معاينة|წინასწარი ნახვა|Предпросмотр|Önizləmə|پیش‌نمایش|Vorschau",
  title: "Ödeme seçenekleri|Payment options|خيارات الدفع|გადახდის ვარიანტები|Варианты оплаты|Ödəniş seçimləri|گزینه‌های پرداخت|Zahlungsoptionen",
  note: "Tutarlar örnektir. Online ödeme henüz açık değil. Şu anda ödemenizi otele girişte yaparsınız.|These are sample amounts. Online payment is not yet available. You currently pay at check-in.|المبالغ للتوضيح فقط. الدفع الإلكتروني غير متاح حاليًا، والدفع عند الوصول إلى الفندق.|თანხები მხოლოდ მაგალითია. ონლაინ გადახდა ჯერ მიუწვდომელია. ამჟამად თანხას სასტუმროში შესვლისას იხდით.|Суммы приведены для примера. Онлайн-оплата пока недоступна. Сейчас оплата производится при заезде.|Məbləğlər nümunədir. Onlayn ödəniş hələ açıq deyil. Hazırda ödəniş otelə girişdə edilir.|مبالغ نمونه هستند. پرداخت آنلاین هنوز فعال نیست. در حال حاضر هزینه را هنگام ورود به هتل می‌پردازید.|Die Beträge sind Beispiele. Onlinezahlung ist noch nicht verfügbar. Derzeit zahlen Sie bei der Anreise.",
  first_night: "İlk geceyi öde|Pay the first night|دفع أول ليلة|პირველი ღამის გადახდა|Оплатить первую ночь|İlk gecəni ödə|پرداخت شب اول|Erste Nacht bezahlen",
  first_night_detail: "Kalan tutar girişte ödenir.|Pay the balance at check-in.|الباقي عند الوصول إلى الفندق.|დარჩენილ თანხას შესვლისას იხდით.|Остаток оплачивается при заезде.|Qalan məbləğ girişdə ödənilir.|باقی مبلغ هنگام ورود پرداخت می‌شود.|Den Rest zahlen Sie bei Anreise.",
  full: "Tamamını öde|Pay in full|دفع المبلغ بالكامل|სრული თანხის გადახდა|Оплатить полностью|Tam məbləği ödə|پرداخت کل مبلغ|Gesamtbetrag bezahlen",
  full_detail: "Girişte konaklama borcu kalmaz.|No accommodation balance at check-in.|لن يتبقى شيء من قيمة الإقامة عند الوصول.|შესვლისას საცხოვრებლის საფასური აღარ დაგრჩებათ.|При заезде за проживание доплачивать не нужно.|Girişdə qalmaq üçün borc qalmır.|هنگام ورود مبلغی برای اقامت باقی نمی‌ماند.|Bei Anreise ist die Unterkunft bereits bezahlt.",
  stay: "3 gecelik örnek konaklama|Example · 3 nights|مثال لإقامة ٣ ليالٍ|მაგალითი · 3 ღამე|Пример · 3 ночи|Nümunə · 3 gecə|نمونه اقامت ۳ شبه|Beispiel · 3 Nächte",
  night: "{n}. gece|Night {n}|الليلة {n}|ღამე {n}|Ночь {n}|{n}-ci gecə|شب {n}|Nacht {n}",
  total: "Konaklama toplamı|Stay total|إجمالي الإقامة|ჯამური ღირებულება|Стоимость проживания|Ümumi məbləğ|کل هزینه اقامت|Gesamtpreis",
  upfront: "Ön ödeme|Prepayment|الدفعة المقدمة|წინასწარი გადახდა|Предоплата|Öncədən ödəniş|پیش‌پرداخت|Vorauszahlung",
  remaining: "Girişte kalan|At check-in|الباقي عند الوصول|შესვლისას|При заезде|Girişdə qalan|مانده هنگام ورود|Bei Anreise",
  rule: "İlk gece için o gecenin kendi fiyatı kullanılır. Tek gecelik konaklamada iki tutar eşit olduğu için yalnızca tam ödeme gösterilir.|The first night uses that night’s price. For one-night stays, both amounts are equal, so only full payment is shown.|تُحسب الدفعة الأولى بسعر الليلة الأولى. للإقامة ليلة واحدة يظهر خيار الدفع الكامل فقط لتساوي المبلغين.|პირველი ღამისთვის გამოიყენება იმ ღამის ფასი. ერთი ღამით დარჩენისას ორივე თანხა ტოლია და ჩანს მხოლოდ სრული გადახდა.|Учитывается цена именно первой ночи. При проживании одну ночь суммы совпадают, поэтому доступна только полная оплата.|İlk gecənin öz qiyməti əsas götürülür. Bir gecəlik qalma zamanı məbləğlər eynidir, ona görə yalnız tam ödəniş göstərilir.|مبنای محاسبه، قیمت خود شب اول است. برای اقامت یک‌شبه، مبالغ برابرند و فقط پرداخت کامل نشان داده می‌شود.|Für die erste Nacht gilt der Preis dieser Nacht. Bei nur einer Nacht sind die Beträge gleich, daher wird nur die vollständige Zahlung angezeigt.",
  safety: "Bu seçim rezervasyonunuzu değiştirmez. Kart bilgisi istenmez ve ödeme alınmaz.|Your choice does not change your booking. No card details are requested and no payment is taken.|اختيارك هنا لا يغيّر الحجز. لن نطلب بيانات بطاقة أو نحصّل أي مبلغ.|არჩევანი ჯავშანს არ ცვლის. ბარათის მონაცემებს არ ვითხოვთ და თანხა არ ჩამოიჭრება.|Выбор не меняет бронирование. Данные карты не требуются, деньги не списываются.|Seçim rezervasiyanı dəyişmir. Kart məlumatı tələb olunmur və ödəniş alınmır.|این انتخاب رزرو را تغییر نمی‌دهد. اطلاعات کارت درخواست نمی‌شود و مبلغی دریافت نخواهد شد.|Ihre Auswahl ändert die Buchung nicht. Es werden keine Kartendaten abgefragt und keine Zahlungen ausgelöst.",
  back: "Rezervasyona dönmek için bu sekmeyi kapatın.|Close this tab to return to your booking.|أغلق علامة التبويب هذه للعودة إلى الحجز.|ჯავშანზე დასაბრუნებლად დახურეთ ეს ჩანართი.|Закройте эту вкладку, чтобы вернуться к бронированию.|Rezervasiyaya qayıtmaq üçün bu vərəqi bağlayın.|برای بازگشت به رزرو، این زبانه را ببندید.|Schließen Sie diesen Tab, um zur Buchung zurückzukehren.",
};

function paymentCopy(lang) {
  const index = codes.indexOf(lang);
  return Object.fromEntries(Object.entries(copy).map(([key, value]) => {
    const parts = value.split("|");
    if (parts.length !== codes.length || !parts[index]) throw Error("Missing payment copy " + key + "/" + lang);
    return [key, parts[index]];
  }));
}

module.exports = { paymentCopy };
