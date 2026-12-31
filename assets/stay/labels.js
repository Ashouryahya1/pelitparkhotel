// Shared by the static page generator and the interactive date / guest picker.
(function (global) {
  const codes = ["tr", "en", "ar", "ka", "ru", "az", "fa", "de"];
  const labels = {
    previewPlans: "Ödeme seçeneklerini önizle · Örnek|Preview payment options · Example|معاينة خيارات الدفع · مثال فقط|გადახდის ვარიანტები · მაგალითი|Варианты оплаты · Пример|Ödəniş seçimlərinə baxın · Nümunə|پیش‌نمایش روش‌های پرداخت · نمونه|Zahlungsoptionen ansehen · Beispiel",
    bookingGuide: "İşlem rehberi|Booking guide|خطوات الحجز|დაჯავშნის გზამკვლევი|Как забронировать|Rezervasiya qaydası|راهنمای رزرو|Buchungsablauf",
    preInfo: "Ön bilgilendirme|Pre-contract information|معلومات قبل التعاقد|წინასახელშეკრულებო ინფორმაცია|Информация до заключения договора|Müqavilə öncəsi məlumat|اطلاعات پیش از قرارداد|Vorabinformationen",
    saleTerms: "Mesafeli satış sözleşmesi|Distance sales agreement|عقد البيع عن بُعد|დისტანციური გაყიდვის ხელშეკრულება|Договор дистанционной продажи|Məsafədən satış müqaviləsi|قرارداد فروش از راه دور|Fernabsatzvertrag",
    refundTerms: "İptal ve iade sözleşmesi|Cancellation and refund terms|شروط الإلغاء والاسترداد|გაუქმებისა და თანხის დაბრუნების პირობები|Условия отмены и возврата|Ləğv və geri ödəniş şərtləri|شرایط لغو و بازپرداخت|Stornierungs- und Erstattungsbedingungen",
    privacyTerms: "Gizlilik sözleşmesi ve KVKK|Privacy agreement|اتفاقية الخصوصية|კონფიდენციალურობის შეთანხმება|Соглашение о конфиденциальности|Məxfilik müqaviləsi|توافق‌نامه حریم خصوصی|Datenschutzvereinbarung",
    dueNow: "Şimdi|Due now|المستحق الآن|ახლა გადასახდელი|Сейчас|İndi|پرداخت اکنون|Jetzt fällig",
    dueArrival: "Girişte|Due at check-in|المستحق عند الوصول|ჩამოსვლისას|При заезде|Girişdə|هنگام ورود|Bei Anreise fällig",
    withdrawal: "Bu tarihli konaklamada genel 14 günlük cayma hakkı uygulanmaz.|The standard 14-day right of withdrawal does not apply to stays on specific dates.|لا ينطبق حق التراجع العام خلال 14 يومًا على الإقامة محددة التواريخ.|კონკრეტული თარიღებით დაჯავშნაზე უარის თქმის ზოგადი 14-დღიანი უფლება არ ვრცელდება.|Для проживания на определённые даты общее право на отказ в течение 14 дней не действует.|Müəyyən tarixlərdə qalmağa ümumi 14 günlük imtina hüququ tətbiq edilmir.|حق عمومی انصراف ۱۴ روزه برای اقامت در تاریخ‌های مشخص اعمال نمی‌شود.|Für Übernachtungen zu festen Terminen gilt das allgemeine 14-tägige Widerrufsrecht nicht.",
    acceptTerms: "Ön bilgilendirmeyi okudum, satış ve iptal koşullarını kabul ediyorum. Rezervasyon teyit edilirse toplam bedeli girişte ödeyeceğim.|I have read the pre-contract information and accept the sales and cancellation terms. If confirmed, I must pay the total at check-in.|قرأت معلومات ما قبل التعاقد وأوافق على شروط البيع والإلغاء. إذا تأكد الحجز ألتزم بدفع الإجمالي عند الوصول.|გავეცანი წინასახელშეკრულებო ინფორმაციას და ვეთანხმები გაყიდვისა და გაუქმების პირობებს. ჯავშნის დადასტურების შემთხვევაში სრულ თანხას ჩამოსვლისას გადავიხდი.|Я ознакомился с информацией до заключения договора и принимаю условия продажи и отмены. При подтверждении брони обязуюсь оплатить всю сумму при заезде.|Müqavilə öncəsi məlumatı oxudum, satış və ləğv şərtlərini qəbul edirəm. Rezervasiya təsdiqlənərsə, ümumi məbləği girişdə ödəyəcəyəm.|اطلاعات پیش از قرارداد را خواندم و شرایط فروش و لغو را می‌پذیرم. در صورت تأیید رزرو، متعهد به پرداخت کل مبلغ هنگام ورود هستم.|Ich habe die Vorabinformationen gelesen und akzeptiere die Verkaufs- und Stornierungsbedingungen. Bei Bestätigung muss ich den Gesamtbetrag bei Anreise zahlen.",
    bookingInfo: "Rezervasyon ve ödeme|Booking and payment|الحجز والدفع|ჯავშანი და გადახდა|Бронирование и оплата|Rezervasiya və ödəniş|رزرو و پرداخت|Buchung und Zahlung",
    cancellationInfo: "İptal ve iade|Cancellation and refunds|الإلغاء والاسترداد|გაუქმება და თანხის დაბრუნება|Отмена и возврат|Ləğv və geri ödəniş|لغو و بازپرداخت|Stornierung und Erstattung",
    privacyInfo: "Rezervasyon verileri ve gizlilik|Booking data and privacy|بيانات الحجز والخصوصية|ჯავშნის მონაცემები და კონფიდენციალურობა|Данные бронирования и конфиденциальность|Rezervasiya məlumatları və məxfilik|اطلاعات رزرو و حریم خصوصی|Buchungsdaten und Datenschutz",
    companyInfo: "İşletme ve iletişim|Company and contact|الشركة والتواصل|კომპანია და კონტაქტი|Компания и контакты|Şirkət və əlaqə|شرکت و تماس|Unternehmen und Kontakt",
    rooms: "Odalar|Rooms|الغرف|ნომრები|Номера|Otaqlar|اتاق‌ها|Zimmer",
    gallery: "Galeri|Gallery|الصور|გალერეა|Галерея|Qalereya|گالری|Galerie",
    location: "Konum|Location|الموقع|მდებარეობა|Как добраться|Ünvan|موقعیت|Lage",
    city: "Trabzon, Türkiye|Trabzon, Türkiye|طرابزون، تركيا|ტრაბზონი, თურქეთი|Трабзон, Турция|Trabzon, Türkiyə|ترابزون، ترکیه|Trabzon, Türkei",
    film: "Filmi izle|Play film|شاهد الجولة|ნახეთ ვიდეო|Смотреть тур|Tura baxın|تماشای تور|Rundgang ansehen",
    menu: "Menü|Menu|القائمة|მენიუ|Меню|Menyu|منو|Menü",
    in: "Giriş|Check-in|الوصول|ჩამოსვლა|Заезд|Giriş|ورود|Anreise",
    out: "Çıkış|Check-out|المغادرة|გამგზავრება|Выезд|Çıxış|خروج|Abreise",
    guests: "Misafirler|Guests|الضيوف|სტუმრები|Гости|Qonaqlar|مهمانان|Gäste",
    find: "Oda ara|Find rooms|ابحث عن غرفة|ძიება|Найти номер|Otaq axtar|جستجوی اتاق|Zimmer suchen",
    prev: "Önceki|Previous|السابق|წინა|Назад|Əvvəlki|قبلی|Zurück",
    next: "Sonraki|Next|التالي|შემდეგი|Далее|Növbəti|بعدی|Weiter",
    audio: "Sesi aç|Sound on|تشغيل الصوت|ხმის ჩართვა|Включить звук|Səsi aç|پخش صدا|Ton an",
    mute: "Sesi kapat|Mute|كتم الصوت|ხმის გამორთვა|Выключить звук|Səsi bağla|قطع صدا|Ton aus",
    stop: "Duraklat|Pause|إيقاف مؤقت|პაუზა|Пауза|Fasilə|مکث|Pause",
    inside:
      "Pelit Park’tan kareler|Inside Pelit Park|من داخل بيليت بارك|Pelit Park-ის ფოტოები|Отель Pelit Park|Pelit Parkdan görüntülər|نگاهی به پلیت پارک|Im Pelit Park",
    all: "Tüm fotoğraflar|All photos|كل الصور|ყველა ფოტო|Все фото|Bütün şəkillər|همه عکس‌ها|Alle Fotos",
    zoom: "Fotoğrafı büyüt|Enlarge photo|تكبير الصورة|გადიდება|Увеличить фото|Şəkli böyüt|بزرگنمایی|Foto vergrößern",
    deluxe:
      "Deniz Manzaralı Deluxe|Deluxe Sea View|ديلوكس بإطلالة بحرية|დელუქსი ზღვის ხედით|Делюкс с видом на море|Dəniz mənzərəli Deluxe|دلوکس رو به دریا|Deluxe mit Meerblick",
    standard:
      "Standart Oda|Standard Double|غرفة ستاندرد|სტანდარტული ნომერი|Стандарт|Standart otaq|استاندارد|Standardzimmer",
    twin: "İki Yataklı Oda|Twin Room|غرفة بسريرين منفصلين|ორი საწოლით|Две отдельные кровати|İki ayrı çarpayılı otaq|اتاق توئین|Zweibettzimmer",
    lobby: "Lobi|Lobby|الردهة|ლობი|Лобби|Lobbi|لابی|Lobby",
    detail:
      "Oda detayları|Room details|تفاصيل الغرفة|ნომრის დეტალები|Детали номера|Otaq detalları|جزئیات اتاق|Zimmerdetails",
    sea: "Karadeniz manzarası|Black Sea view|إطلالة البحر الأسود|შავი ზღვის ხედი|Вид на Чёрное море|Qara dəniz mənzərəsi|نمای دریای سیاه|Blick aufs Schwarze Meer",
    hotel:
      "Otel girişi|Hotel entrance|مدخل الفندق|სასტუმროს შესასვლელი|Вход в отель|Otelin girişi|ورودی هتل|Hoteleingang",
    bed: "Gün ışığı|Morning light|ضوء الصباح|დილის შუქი|Утренний свет|Səhər işığı|نور صبح|Morgenlicht",
    breakfast: "Kahvaltı|Breakfast|الإفطار|საუზმე|Завтрак|Səhər yeməyi|صبحانه|Frühstück",
    coast:
      "Ganita sahili|Ganita waterfront|ساحل غانيتا|განიტას სანაპირო|Набережная Ганита|Ganita sahili|ساحل گانیتا|Ganita-Ufer",
    town: "Boztepe|Boztepe|بوزتبه|ბოზთეფე|Бозтепе|Boztepe|بوزتپه|Boztepe",
    dusk: "Trabzon’da gün batımı|Dusk in Trabzon|غروب طرابزون|მზის ჩასვლა ტრაბზონში|Закат в Трабзоне|Trabzonda gün batımı|غروب ترابزون|Abend in Trabzon",
    adults: "Yetişkin|Adults|البالغون|ზრდასრულები|Взрослые|Böyüklər|بزرگسالان|Erwachsene",
    children: "Çocuk|Children|الأطفال|ბავშვები|Дети|Uşaqlar|کودکان|Kinder",
    age: "Çocuk yaşı|Child’s age|عمر الطفل|ბავშვის ასაკი|Возраст ребёнка|Uşağın yaşı|سن کودک|Alter des Kindes",
    childBirthday: "{n}. çocuğun doğum tarihi|Child {n} date of birth|تاريخ ميلاد الطفل {n}|ბავშვი {n} · დაბადების თარიღი|Дата рождения ребёнка {n}|{n}-ci uşağın doğum tarixi|تاریخ تولد کودک {n}|Geburtsdatum von Kind {n}",
    apply: "Uygula|Apply|تطبيق|არჩევა|Применить|Tətbiq et|اعمال|Übernehmen",
    dates:
      "Konaklama tarihleri|Stay dates|تواريخ الإقامة|თარიღები|Даты проживания|Qalma tarixləri|تاریخ اقامت|Reisedaten",
    chooseOut:
      "Çıkış gününü seçin|Select departure|اختر يوم المغادرة|აირჩიეთ გასვლა|Выберите дату выезда|Çıxış tarixini seçin|تاریخ خروج را انتخاب کنید|Abreisetag wählen",
    close: "Kapat|Close|إغلاق|დახურვა|Закрыть|Bağla|بستن|Schließen",
    night: "gece|nights|ليالٍ|ღამე|ночей|gecə|شب|Nächte",
    book: "Rezervasyon|Book|الحجز|დაჯავშნა|Бронировать|Rezervasiya|رزرو|Buchen",
    guides: "Rehberler|Guides|أدلة طرابزون|გზამკვლევები|Путеводители|Bələdçilər|راهنماها|Reiseführer",
    overview: "Tüm odalar|All rooms|جميع الغرف|ყველა ნომერი|Все номера|Bütün otaqlar|همه اتاق‌ها|Alle Zimmer",
    arrival:
      "Geliş ve ulaşım|Getting here|الوصول إلى الفندق|როგორ მოხვდეთ ჩვენთან|Как добраться|Bizə necə çatmaq olar|مسیر دسترسی|Anfahrt",
    whatsapp: "WhatsApp|WhatsApp|واتساب|WhatsApp|WhatsApp|WhatsApp|واتساپ|WhatsApp",
  };
  function forLanguage(lang) {
    const i = Math.max(codes.indexOf(lang), 0);
    return Object.fromEntries(Object.entries(labels).map(([key, value]) => [key, value.split("|")[i]]));
  }
  if (typeof module === "object" && module.exports) module.exports = { forLanguage, codes };
  else global.PelitLabels = forLanguage(document.documentElement.lang.split("-")[0]);
})(typeof window === "undefined" ? null : window);
