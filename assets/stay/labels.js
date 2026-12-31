// Shared by the static page generator and the interactive date / guest picker.
(function (global) {
  const codes = ["tr", "en", "ar", "ka", "ru", "az", "fa", "de"];
  const labels = {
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
