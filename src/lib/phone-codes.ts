// Ro'yxatdan o'tish va kirishdagi davlat kodlari.
//
// 2026-09-14 (mijoz TZ): MDH va Yevropa ochildi — 40 kod.
// 2026-10-24 (Yakuniy TZ v2, Audit 2): «barcha davlat kodlari,
// qidiruv, IP bo'yicha avtomatik kod» — qabul mezoni «xitoylik +86
// bilan ro'yxatdan o'ta oladi va kod o'zi tanlanadi».
//
// 2026-12-16 (TZ-1 §14): hamma hudud (245), davlat NOMI uch yozuvda,
// raqam uzunligi va mijoz tartibi (UZ, KZ, KG, TJ, TM, RU, CN, TR birinchi).
//
// ⚠️ RO'YXAT YASALADI — qo'lda tahrirlamang: `scripts/yasa-phone-codes.ts`
// (libphonenumber + ICU nomlari). Mobil ilovada AYNAN shu fayl turadi
// (`mobil/src/lib/phone-codes.ts`), sinovi `test-telefon-kodlari.ts`.
// Raqamning YAKUNIY tekshiruvi serverda (`raqam-tekshir.ts`, libphonenumber);
// bu yerdagi uzunlik faqat xatoni darhol ko'rsatish uchun.
//
// ── AVTOMATIK TANLOV ────────────────────────────────────────────
//
// Serverda GeoIP bazasi yo'q, Cloudflare ham yo'q — IP dan davlatni
// bilib bo'lmaydi. Brauzer va telefon esa VAQT MINTAQASINI aniq
// biladi (Xitoyda «Asia/Shanghai»): `taxminiyKod()` shundan, bo'lmasa
// til hududidan («zh-CN» → CN), u ham bo'lmasa O'zbekiston.

export type PhoneCode = {
  /** ISO 3166-1 alpha-2 */
  iso: string;
  /** Xalqaro kod, «+» bilan */
  code: string;
  /** Nomlar: lotin, kirill, ruscha, inglizcha */
  nom: { uz: string; cyrl: string; ru: string; en: string };
  /** Koddan keyingi qismning mumkin bo'lgan uzunliklari */
  uzunlik: number[];
  /** Qidiruv so'zlari, kichik harf (ekranga chiqmaydi) */
  izlash: string;
};

const d = (iso: string, code: string, uz: string, cyrl: string, ru: string, en: string, uzunlik: number[], q = ""): PhoneCode => ({
  iso,
  code,
  nom: { uz, cyrl, ru, en },
  uzunlik,
  izlash: `${uz} ${cyrl} ${ru} ${en} ${q}`.toLowerCase().replace(/['’`ʻ‘]/g, ""),
});

/** Tartib: avval O'zbekiston, MDH va Yevropa (mijozlarning asosiy qismi), keyin qo'shnilar, keyin hammasi ISO bo'yicha */
export const PHONE_CODES: PhoneCode[] = [
  d("UZ", "+998", "O'zbekiston", "Ўзбекистон", "Узбекистан", "Uzbekistan", [9]),
  d("KZ", "+7", "Qozog'iston", "Қозоғистон", "Казахстан", "Kazakhstan", [10], "qozoq kz"),
  d("KG", "+996", "Qirg'iziston", "Қирғизистон", "Киргизия", "Kyrgyzstan", [9], "kg кыргызстан"),
  d("TJ", "+992", "Tojikiston", "Тожикистон", "Таджикистан", "Tajikistan", [9], "tj"),
  d("TM", "+993", "Turkmaniston", "Туркманистон", "Туркменистан", "Turkmenistan", [8], "tm"),
  d("RU", "+7", "Rossiya", "Россия", "Россия", "Russia", [10]),
  d("CN", "+86", "Xitoy", "Хитой", "Китай", "China", [11], "cn kitay"),
  d("TR", "+90", "Turkiya", "Туркия", "Турция", "Türkiye", [10], "tr turkey"),
  d("AZ", "+994", "Ozarbayjon", "Озарбайжон", "Азербайджан", "Azerbaijan", [9]),
  d("AM", "+374", "Armaniston", "Арманистон", "Армения", "Armenia", [8], "am"),
  d("GE", "+995", "Gruziya", "Грузия", "Грузия", "Georgia", [9]),
  d("BY", "+375", "Belarus", "Беларус", "Беларусь", "Belarus", [9], "by"),
  d("UA", "+380", "Ukraina", "Украина", "Украина", "Ukraine", [9], "ua"),
  d("MD", "+373", "Moldova", "Молдова", "Молдова", "Moldova", [8], "md"),
  d("PL", "+48", "Polsha", "Польша", "Польша", "Poland", [9], "pl"),
  d("LT", "+370", "Litva", "Литва", "Литва", "Lithuania", [8], "lt"),
  d("LV", "+371", "Latviya", "Латвия", "Латвия", "Latvia", [8], "lv"),
  d("EE", "+372", "Estoniya", "Эстония", "Эстония", "Estonia", [7, 8], "ee"),
  d("DE", "+49", "Germaniya", "Германия", "Германия", "Germany", [10, 11], "de"),
  d("NL", "+31", "Niderlandiya", "Нидерландия", "Нидерланды", "Netherlands", [9, 11]),
  d("BE", "+32", "Belgiya", "Бельгия", "Бельгия", "Belgium", [9]),
  d("FR", "+33", "Fransiya", "Франция", "Франция", "France", [9]),
  d("IT", "+39", "Italiya", "Италия", "Италия", "Italy", [9, 10]),
  d("ES", "+34", "Ispaniya", "Испания", "Испания", "Spain", [9]),
  d("PT", "+351", "Portugaliya", "Португалия", "Португалия", "Portugal", [9]),
  d("AT", "+43", "Avstriya", "Австрия", "Австрия", "Austria", [7, 8, 9, 10, 11, 12, 13]),
  d("CH", "+41", "Shveytsariya", "Швейцария", "Швейцария", "Switzerland", [9]),
  d("CZ", "+420", "Chexiya", "Чехия", "Чехия", "Czechia", [9]),
  d("SK", "+421", "Slovakiya", "Словакия", "Словакия", "Slovakia", [9]),
  d("HU", "+36", "Vengriya", "Венгрия", "Венгрия", "Hungary", [9]),
  d("RO", "+40", "Ruminiya", "Руминия", "Румыния", "Romania", [9]),
  d("BG", "+359", "Bolgariya", "Болгария", "Болгария", "Bulgaria", [8, 9]),
  d("RS", "+381", "Serbiya", "Сербия", "Сербия", "Serbia", [8, 9, 10]),
  d("HR", "+385", "Xorvatiya", "Хорватия", "Хорватия", "Croatia", [8, 9]),
  d("SI", "+386", "Sloveniya", "Словения", "Словения", "Slovenia", [8]),
  d("GR", "+30", "Gretsiya", "Греция", "Греция", "Greece", [10]),
  d("FI", "+358", "Finlandiya", "Финляндия", "Финляндия", "Finland", [6, 7, 8, 9, 10]),
  d("SE", "+46", "Shvetsiya", "Швеция", "Швеция", "Sweden", [9]),
  d("NO", "+47", "Norvegiya", "Норвегия", "Норвегия", "Norway", [8]),
  d("DK", "+45", "Daniya", "Дания", "Дания", "Denmark", [8]),
  d("GB", "+44", "Buyuk Britaniya", "Буюк Британия", "Великобритания", "United Kingdom", [10]),
  d("AF", "+93", "Afg'oniston", "Афғонистон", "Афганистан", "Afghanistan", [9]),
  d("AX", "+358", "Aland orollari", "Аланд ороллари", "Аландские о-ва", "Åland Islands", [6, 7, 8, 9, 10]),
  d("AL", "+355", "Albaniya", "Албания", "Албания", "Albania", [9]),
  d("AS", "+1684", "Amerika Samoasi", "Америка Самоаси", "Американское Самоа", "American Samoa", [7]),
  d("AD", "+376", "Andorra", "Андорра", "Андорра", "Andorra", [6, 9]),
  d("AI", "+1264", "Angilya", "Ангилья", "Ангилья", "Anguilla", [7]),
  d("AO", "+244", "Angola", "Ангола", "Ангола", "Angola", [9]),
  d("AG", "+1268", "Antigua va Barbuda", "Антигуа ва Барбуда", "Антигуа и Барбуда", "Antigua & Barbuda", [7]),
  d("US", "+1", "AQSh", "АҚШ", "США", "United States", [10], "/ kanada usa amerika canada ca"),
  d("VI", "+1340", "AQSH Virgin orollari", "АҚШ Виргин ороллари", "Виргинские о-ва (США)", "U.S. Virgin Islands", [7]),
  d("AR", "+54", "Argentina", "Аргентина", "Аргентина", "Argentina", [10, 11]),
  d("AW", "+297", "Aruba", "Аруба", "Аруба", "Aruba", [7]),
  d("AU", "+61", "Avstraliya", "Австралия", "Австралия", "Australia", [9]),
  d("AE", "+971", "BAA (Amirliklar)", "БАА (Амирликлар)", "ОАЭ (Эмираты)", "United Arab Emirates", [9], "uae dubay dubai"),
  d("BS", "+1242", "Bagama orollari", "Багама ороллари", "Багамы", "Bahamas", [7]),
  d("BH", "+973", "Bahrayn", "Баҳрайн", "Бахрейн", "Bahrain", [8]),
  d("BD", "+880", "Bangladesh", "Бангладеш", "Бангладеш", "Bangladesh", [10]),
  d("BB", "+1246", "Barbados", "Барбадос", "Барбадос", "Barbados", [7]),
  d("BZ", "+501", "Beliz", "Белиз", "Белиз", "Belize", [7]),
  d("BJ", "+229", "Benin", "Бенин", "Бенин", "Benin", [10]),
  d("BM", "+1441", "Bermuda orollari", "Бермуда", "Бермудские о-ва", "Bermuda", [7]),
  d("BO", "+591", "Boliviya", "Боливия", "Боливия", "Bolivia", [8]),
  d("BQ", "+599", "Boneyr, Sint-Estatius va Saba", "Бонейр, Синт-Эстатиус ва Саба", "Бонэйр, Синт-Эстатиус и Саба", "Caribbean Netherlands", [7]),
  d("BA", "+387", "Bosniya va Gertsegovina", "Босния ва Герцеговина", "Босния и Герцеговина", "Bosnia & Herzegovina", [8, 9]),
  d("BW", "+267", "Botsvana", "Ботсванна", "Ботсвана", "Botswana", [8]),
  d("BR", "+55", "Braziliya", "Бразилия", "Бразилия", "Brazil", [10, 11]),
  d("VG", "+1284", "Britaniya Virgin orollari", "Британия Виргин ороллари", "Виргинские о-ва (Великобритания)", "British Virgin Islands", [7]),
  d("IO", "+246", "Britaniyaning Hind okeanidagi hududi", "Британиянинг Ҳинд океанидаги ҳудуди", "Британская территория в Индийском океане", "British Indian Ocean Territory", [7]),
  d("BN", "+673", "Bruney", "Бруней", "Бруней", "Brunei", [7]),
  d("BF", "+226", "Burkina-Faso", "Буркина-Фасо", "Буркина-Фасо", "Burkina Faso", [8]),
  d("BI", "+257", "Burundi", "Бурунди", "Бурунди", "Burundi", [8]),
  d("BT", "+975", "Butan", "Бутан", "Бутан", "Bhutan", [8]),
  d("DM", "+1767", "Dominika", "Доминика", "Доминика", "Dominica", [7]),
  d("DO", "+1809", "Dominikan Respublikasi", "Доминикан Республикаси", "Доминиканская Республика", "Dominican Republic", [7]),
  d("ET", "+251", "Efiopiya", "Эфиопия", "Эфиопия", "Ethiopia", [9]),
  d("EC", "+593", "Ekvador", "Эквадор", "Эквадор", "Ecuador", [9]),
  d("GQ", "+240", "Ekvatorial Gvineya", "Экваториал Гвинея", "Экваториальная Гвинея", "Equatorial Guinea", [9]),
  d("ER", "+291", "Eritreya", "Эритрея", "Эритрея", "Eritrea", [7]),
  d("IR", "+98", "Eron", "Эрон", "Иран", "Iran", [10]),
  d("PS", "+970", "Falastin", "Фаластин", "Палестина", "Palestinian Territories", [9]),
  d("FO", "+298", "Farer orollari", "Фарер ороллари", "Фарерские о-ва", "Faroe Islands", [6]),
  d("FJ", "+679", "Fiji", "Фижи", "Фиджи", "Fiji", [7]),
  d("PH", "+63", "Filippin", "Филиппин", "Филиппины", "Philippines", [10]),
  d("FK", "+500", "Folklend orollari", "Фолкленд ороллари", "Фолклендские о-ва", "Falkland Islands", [5]),
  d("GF", "+594", "Fransuz Gvianasi", "Француз Гвианаси", "Французская Гвиана", "French Guiana", [9]),
  d("PF", "+689", "Fransuz Polineziyasi", "Француз Полинезияси", "Французская Полинезия", "French Polynesia", [8]),
  d("GA", "+241", "Gabon", "Габон", "Габон", "Gabon", [7, 8]),
  d("HT", "+509", "Gaiti", "Гаити", "Гаити", "Haiti", [8]),
  d("GM", "+220", "Gambiya", "Гамбия", "Гамбия", "Gambia", [7, 9]),
  d("GH", "+233", "Gana", "Гана", "Гана", "Ghana", [9]),
  d("GY", "+592", "Gayana", "Гаяна", "Гайана", "Guyana", [7]),
  d("GG", "+44", "Gernsi", "Гернси", "Гернси", "Guernsey", [10]),
  d("GI", "+350", "Gibraltar", "Гибралтар", "Гибралтар", "Gibraltar", [8]),
  d("HN", "+504", "Gonduras", "Гондурас", "Гондурас", "Honduras", [8]),
  d("HK", "+852", "Gonkong", "Гонконг", "Гонконг", "Hong Kong SAR China", [8]),
  d("GD", "+1473", "Grenada", "Гренада", "Гренада", "Grenada", [7]),
  d("GL", "+299", "Grenlandiya", "Гренландия", "Гренландия", "Greenland", [6]),
  d("GU", "+1671", "Guam", "Гуам", "Гуам", "Guam", [7]),
  d("GP", "+590", "Gvadelupe", "Гваделупе", "Гваделупа", "Guadeloupe", [9], "gvadelupa"),
  d("GT", "+502", "Gvatemala", "Гватемала", "Гватемала", "Guatemala", [8]),
  d("GN", "+224", "Gvineya", "Гвинея", "Гвинея", "Guinea", [9]),
  d("GW", "+245", "Gvineya-Bisau", "Гвинея-Бисау", "Гвинея-Бисау", "Guinea-Bissau", [9]),
  d("IN", "+91", "Hindiston", "Ҳиндистон", "Индия", "India", [10]),
  d("ID", "+62", "Indoneziya", "Индонезия", "Индонезия", "Indonesia", [9, 10, 11, 12]),
  d("JO", "+962", "Iordaniya", "Иордания", "Иордания", "Jordan", [9]),
  d("IE", "+353", "Irlandiya", "Ирландия", "Ирландия", "Ireland", [9]),
  d("IQ", "+964", "Iroq", "Ироқ", "Ирак", "Iraq", [10]),
  d("IS", "+354", "Islandiya", "Исландия", "Исландия", "Iceland", [7, 9]),
  d("IL", "+972", "Isroil", "Исроил", "Израиль", "Israel", [9]),
  d("ZA", "+27", "Janubiy Afrika Respublikasi", "Жанубий Африка Республикаси", "Южно-Африканская Республика", "South Africa", [5, 6, 7, 8, 9]),
  d("KR", "+82", "Janubiy Koreya", "Жанубий Корея", "Республика Корея", "South Korea", [9, 10], "kr"),
  d("SS", "+211", "Janubiy Sudan", "Жанубий Судан", "Южный Судан", "South Sudan", [9]),
  d("DZ", "+213", "Jazoir", "Жазоир", "Алжир", "Algeria", [9]),
  d("JE", "+44", "Jersi", "Жерси", "Джерси", "Jersey", [10]),
  d("DJ", "+253", "Jibuti", "Жибути", "Джибути", "Djibouti", [8]),
  d("CV", "+238", "Kabo-Verde", "Кабо-Верде", "Кабо-Верде", "Cape Verde", [7]),
  d("KH", "+855", "Kambodja", "Камбоджа", "Камбоджа", "Cambodia", [8, 9]),
  d("CM", "+237", "Kamerun", "Камерун", "Камерун", "Cameroon", [9]),
  d("CA", "+1", "Kanada", "Канада", "Канада", "Canada", [10]),
  d("KY", "+1345", "Kayman orollari", "Кайман ороллари", "о-ва Кайман", "Cayman Islands", [7]),
  d("KE", "+254", "Keniya", "Кения", "Кения", "Kenya", [9]),
  d("CY", "+357", "Kipr", "Кипр", "Кипр", "Cyprus", [8]),
  d("KI", "+686", "Kiribati", "Кирибати", "Кирибати", "Kiribati", [8]),
  d("CC", "+61", "Kokos (Kiling) orollari", "Кокос (Килинг) ороллари", "Кокосовые о-ва", "Cocos (Keeling) Islands", [9]),
  d("CO", "+57", "Kolumbiya", "Колумбия", "Колумбия", "Colombia", [10]),
  d("KM", "+269", "Komor orollari", "Комор ороллари", "Коморы", "Comoros", [7]),
  d("CG", "+242", "Kongo – Brazzavil", "Конго Браззавиль", "Конго - Браззавиль", "Congo - Brazzaville", [9]),
  d("CD", "+243", "Kongo – Kinshasa", "Конго-Киншаса", "Конго - Киншаса", "Congo - Kinshasa", [7, 9], "dr"),
  d("XK", "+383", "Kosovo", "Косово", "Косово", "Kosovo", [8]),
  d("CR", "+506", "Kosta-Rika", "Коста-Рика", "Коста-Рика", "Costa Rica", [8]),
  d("CI", "+225", "Kot-d'Ivuar", "Кот-д’Ивуар", "Кот-д’Ивуар", "Côte d’Ivoire", [10], "кот-дивуар divoire"),
  d("CU", "+53", "Kuba", "Куба", "Куба", "Cuba", [8]),
  d("CK", "+682", "Kuk orollari", "Кук ороллари", "о-ва Кука", "Cook Islands", [5]),
  d("CW", "+599", "Kyurasao", "Кюрасао", "Кюрасао", "Curaçao", [7, 8]),
  d("LA", "+856", "Laos", "Лаос", "Лаос", "Laos", [9, 10]),
  d("LS", "+266", "Lesoto", "Лесото", "Лесото", "Lesotho", [8]),
  d("LR", "+231", "Liberiya", "Либерия", "Либерия", "Liberia", [7, 9]),
  d("LB", "+961", "Livan", "Ливан", "Ливан", "Lebanon", [7, 8]),
  d("LY", "+218", "Liviya", "Ливия", "Ливия", "Libya", [9]),
  d("LI", "+423", "Lixtenshteyn", "Лихтенштейн", "Лихтенштейн", "Liechtenstein", [7, 9]),
  d("LU", "+352", "Lyuksemburg", "Люксембург", "Люксембург", "Luxembourg", [9]),
  d("MG", "+261", "Madagaskar", "Мадагаскар", "Мадагаскар", "Madagascar", [9]),
  d("MO", "+853", "Makao", "Макао", "Макао", "Macao SAR China", [8]),
  d("MW", "+265", "Malavi", "Малави", "Малави", "Malawi", [9]),
  d("MY", "+60", "Malayziya", "Малайзия", "Малайзия", "Malaysia", [9, 10]),
  d("MV", "+960", "Maldiv orollari", "Мальдив ороллари", "Мальдивы", "Maldives", [7]),
  d("ML", "+223", "Mali", "Мали", "Мали", "Mali", [8]),
  d("MT", "+356", "Malta", "Мальта", "Мальта", "Malta", [8]),
  d("CF", "+236", "Markaziy Afrika Respublikasi", "Марказий Африка Республикаси", "Центрально-Африканская Республика", "Central African Republic", [8]),
  d("MA", "+212", "Marokash", "Марокаш", "Марокко", "Morocco", [9]),
  d("MQ", "+596", "Martinika", "Мартиника", "Мартиника", "Martinique", [9]),
  d("MH", "+692", "Marshall orollari", "Маршал ороллари", "Маршалловы о-ва", "Marshall Islands", [7]),
  d("MU", "+230", "Mavrikiy", "Маврикий", "Маврикий", "Mauritius", [8]),
  d("MR", "+222", "Mavritaniya", "Мавритания", "Мавритания", "Mauritania", [8]),
  d("YT", "+262", "Mayotta", "Майотта", "Майотта", "Mayotte", [9]),
  d("AC", "+247", "Me'roj oroli", "Меърож ороли", "о-в Вознесения", "Ascension Island", [5]),
  d("MX", "+52", "Meksika", "Мексика", "Мексика", "Mexico", [10]),
  d("IM", "+44", "Men oroli", "Мэн ороли", "о-в Мэн", "Isle of Man", [10]),
  d("FM", "+691", "Mikroneziya", "Микронезия", "Федеративные Штаты Микронезии", "Micronesia", [7]),
  d("EG", "+20", "Misr", "Миср", "Египет", "Egypt", [10]),
  d("MC", "+377", "Monako", "Монако", "Монако", "Monaco", [8, 9]),
  d("MN", "+976", "Mongoliya", "Монголия", "Монголия", "Mongolia", [8], "moguliston mn"),
  d("MS", "+1664", "Montserrat", "Монтсеррат", "Монтсеррат", "Montserrat", [7]),
  d("MZ", "+258", "Mozambik", "Мозамбик", "Мозамбик", "Mozambique", [9]),
  d("SH", "+290", "Muqaddas Yelena oroli", "Муқаддас Елена ороли", "о-в Св. Елены", "St. Helena", [5]),
  d("MM", "+95", "Myanma (Birma)", "Мьянма (Бирма)", "Мьянма (Бирма)", "Myanmar (Burma)", [7, 8, 9, 10]),
  d("NA", "+264", "Namibiya", "Намибия", "Намибия", "Namibia", [9]),
  d("NR", "+674", "Nauru", "Науру", "Науру", "Nauru", [7]),
  d("NP", "+977", "Nepal", "Непал", "Непал", "Nepal", [10]),
  d("NE", "+227", "Niger", "Нигер", "Нигер", "Niger", [8]),
  d("NG", "+234", "Nigeriya", "Нигерия", "Нигерия", "Nigeria", [10]),
  d("NI", "+505", "Nikaragua", "Никарагуа", "Никарагуа", "Nicaragua", [8]),
  d("NU", "+683", "Niue", "Ниуэ", "Ниуэ", "Niue", [4, 7]),
  d("NF", "+672", "Norfolk oroli", "Норфолк ороллари", "о-в Норфолк", "Norfolk Island", [6]),
  d("PW", "+680", "Palau", "Палау", "Палау", "Palau", [7]),
  d("PA", "+507", "Panama", "Панама", "Панама", "Panama", [7, 8]),
  d("PG", "+675", "Papua – Yangi Gvineya", "Папуа - Янги Гвинея", "Папуа — Новая Гвинея", "Papua New Guinea", [8], "papua-yangi"),
  d("PY", "+595", "Paragvay", "Парагвай", "Парагвай", "Paraguay", [9]),
  d("PE", "+51", "Peru", "Перу", "Перу", "Peru", [9]),
  d("PK", "+92", "Pokiston", "Покистон", "Пакистан", "Pakistan", [10], "pk"),
  d("PR", "+1787", "Puerto-Riko", "Пуэрто-Рико", "Пуэрто-Рико", "Puerto Rico", [7]),
  d("QA", "+974", "Qatar", "Қатар", "Катар", "Qatar", [8]),
  d("KW", "+965", "Quvayt", "Қувайт", "Кувейт", "Kuwait", [8]),
  d("RE", "+262", "Reyunion", "Реюнион", "Реюньон", "Réunion", [9], "reyunyon"),
  d("CX", "+61", "Rojdestvo oroli", "Рождество ороли", "о-в Рождества", "Christmas Island", [9]),
  d("RW", "+250", "Ruanda", "Руанда", "Руанда", "Rwanda", [9]),
  d("SV", "+503", "Salvador", "Салвадор", "Сальвадор", "El Salvador", [8]),
  d("WS", "+685", "Samoa", "Самоа", "Самоа", "Samoa", [7, 10]),
  d("SM", "+378", "San-Marino", "Сан-Марино", "Сан-Марино", "San Marino", [8]),
  d("ST", "+239", "San-Tome va Prinsipi", "Сан-Томе ва Принсипи", "Сан-Томе и Принсипи", "São Tomé & Príncipe", [7]),
  d("SA", "+966", "Saudiya Arabistoni", "Саудия Арабистони", "Саудовская Аравия", "Saudi Arabia", [9]),
  d("BL", "+590", "Sen-Bartelemi", "Сен-Бартелеми", "Сен-Бартелеми", "St. Barthélemy", [9]),
  d("PM", "+508", "Sen-Pyer va Mikelon", "Сент-Пьер ва Микелон", "Сен-Пьер и Микелон", "St. Pierre & Miquelon", [6, 9]),
  d("SN", "+221", "Senegal", "Сенегал", "Сенегал", "Senegal", [9]),
  d("KN", "+1869", "Sent-Kits va Nevis", "Сент-Китс ва Невис", "Сент-Китс и Невис", "St. Kitts & Nevis", [7]),
  d("LC", "+1758", "Sent-Lyusiya", "Сент-Люсия", "Сент-Люсия", "St. Lucia", [7]),
  d("MF", "+590", "Sent-Martin", "Сент-Мартин", "Сен-Мартен", "St. Martin", [9]),
  d("VC", "+1784", "Sent-Vinsent va Grenadin", "Сент-Винсент ва Гренадин", "Сент-Винсент и Гренадины", "St. Vincent & Grenadines", [7], "grenadinlar"),
  d("SC", "+248", "Seyshel orollari", "Сейшел ороллари", "Сейшельские о-ва", "Seychelles", [7]),
  d("SG", "+65", "Singapur", "Сингапур", "Сингапур", "Singapore", [8]),
  d("SX", "+1721", "Sint-Marten", "Синт-Мартен", "Синт-Мартен", "Sint Maarten", [7]),
  d("SB", "+677", "Solomon orollari", "Соломон ороллари", "Соломоновы о-ва", "Solomon Islands", [5, 7]),
  d("SO", "+252", "Somali", "Сомали", "Сомали", "Somalia", [7, 8, 9]),
  d("SD", "+249", "Sudan", "Судан", "Судан", "Sudan", [9]),
  d("SR", "+597", "Surinam", "Суринам", "Суринам", "Suriname", [7]),
  d("SY", "+963", "Suriya", "Сурия", "Сирия", "Syria", [9]),
  d("SZ", "+268", "Svazilend", "Свазиленд", "Эсватини", "Eswatini", [8], "esvatini"),
  d("SL", "+232", "Syerra-Leone", "Сьерра-Леоне", "Сьерра-Леоне", "Sierra Leone", [8]),
  d("TH", "+66", "Tailand", "Таиланд", "Таиланд", "Thailand", [9]),
  d("TZ", "+255", "Tanzaniya", "Танзания", "Танзания", "Tanzania", [9]),
  d("TW", "+886", "Tayvan", "Тайван", "Тайвань", "Taiwan", [9]),
  d("TL", "+670", "Timor-Leste", "Тимор-Лесте", "Восточный Тимор", "Timor-Leste", [8], "sharqiy"),
  d("TG", "+228", "Togo", "Того", "Того", "Togo", [8]),
  d("TK", "+690", "Tokelau", "Токелау", "Токелау", "Tokelau", [4, 5, 6, 7]),
  d("TO", "+676", "Tonga", "Тонга", "Тонга", "Tonga", [7]),
  d("TT", "+1868", "Trinidad va Tobago", "Тринидад ва Тобаго", "Тринидад и Тобаго", "Trinidad & Tobago", [7]),
  d("TA", "+290", "Tristan-da-Kunya", "Тристан-да-Куня", "Тристан-да-Кунья", "Tristan da Cunha", [4]),
  d("TN", "+216", "Tunis", "Тунис", "Тунис", "Tunisia", [8]),
  d("TC", "+1649", "Turks va Kaykos orollari", "Туркс ва Кайкос ороллари", "Тёркс и Кайкос", "Turks & Caicos Islands", [7], "terks"),
  d("TV", "+688", "Tuvalu", "Тувалу", "Тувалу", "Tuvalu", [6, 7]),
  d("UG", "+256", "Uganda", "Уганда", "Уганда", "Uganda", [9]),
  d("OM", "+968", "Ummon", "Уммон", "Оман", "Oman", [8]),
  d("WF", "+681", "Uollis va Futuna", "Уоллис ва Футуна", "Уоллис и Футуна", "Wallis & Futuna", [6]),
  d("UY", "+598", "Urugvay", "Уругвай", "Уругвай", "Uruguay", [8]),
  d("VU", "+678", "Vanuatu", "Вануату", "Вануату", "Vanuatu", [7]),
  d("VA", "+379", "Vatikan", "Ватикан", "Ватикан", "Vatican City", [8, 9]),
  d("VE", "+58", "Venesuela", "Венесуэла", "Венесуэла", "Venezuela", [10]),
  d("VN", "+84", "Vyetnam", "Вьетнам", "Вьетнам", "Vietnam", [9], "vetnam vn"),
  d("YE", "+967", "Yaman", "Яман", "Йемен", "Yemen", [9]),
  d("JM", "+1876", "Yamayka", "Ямайка", "Ямайка", "Jamaica", [7]),
  d("NC", "+687", "Yangi Kaledoniya", "Янги Каледония", "Новая Каледония", "New Caledonia", [6]),
  d("NZ", "+64", "Yangi Zelandiya", "Янги Зеландия", "Новая Зеландия", "New Zealand", [8, 9, 10]),
  d("JP", "+81", "Yaponiya", "Япония", "Япония", "Japan", [10], "jp"),
  d("ZM", "+260", "Zambiya", "Замбия", "Замбия", "Zambia", [9]),
  d("ZW", "+263", "Zimbabve", "Зимбабве", "Зимбабве", "Zimbabwe", [9]),
  d("EH", "+212", "G'arbiy Sahroi Kabir", "Ғарбий Саҳрои Кабир", "Западная Сахара", "Western Sahara", [9]),
  d("KP", "+850", "Shimoliy Koreya", "Шимолий Корея", "КНДР", "North Korea", [10]),
  d("MK", "+389", "Shimoliy Makedoniya", "Шимолий Македония", "Северная Македония", "North Macedonia", [8]),
  d("MP", "+1670", "Shimoliy Mariana orollari", "Шимолий Марианна ороллари", "Северные Марианские о-ва", "Northern Mariana Islands", [7]),
  d("SJ", "+47", "Shpitsbergen va Yan-Mayen", "Свалбард ва Ян-Майен", "Шпицберген и Ян-Майен", "Svalbard & Jan Mayen", [8]),
  d("LK", "+94", "Shri-Lanka", "Шри-Ланка", "Шри-Ланка", "Sri Lanka", [9]),
  d("TD", "+235", "Chad", "Чад", "Чад", "Chad", [8]),
  d("ME", "+382", "Chernogoriya", "Черногория", "Черногория", "Montenegro", [8]),
  d("CL", "+56", "Chili", "Чили", "Чили", "Chile", [9]),
];

/** Ro'yxat boshidagi asosiy qism (lenta qamrovi sinovi shularga qaraydi) */
export const ASOSIY_KODLAR_SONI = 41;

/** Bayroq ISO koddan — qo'lda yozilsa xato ketardi */
export function isoBayroq(iso: string): string {
  if (!/^[A-Z]{2}$/.test(iso)) return "🌐";
  return String.fromCodePoint(...[...iso].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/**
 * Raqamdan mos kodni topadi — ENG UZUN boshlanish yutadi
 * («+375…» → Belarus, «+3…» emas). +7 ikki davlatniki: 6 va 7 bilan
 * boshlangani Qozog'iston, qolgani Rossiya.
 */
export function kodTop(phone: string): PhoneCode | null {
  if (phone.startsWith("+7")) return PHONE_CODES.find((c) => c.iso === (/^\+7[67]/.test(phone) ? "KZ" : "RU")) ?? null;
  let eng: PhoneCode | null = null;
  for (const c of PHONE_CODES) {
    if (phone.startsWith(c.code) && (!eng || c.code.length > eng.code.length)) eng = c;
  }
  return eng;
}

/** Qidiruv: ISO, kod raqamlari yoki nom bo'yicha */
export function kodQidir(q: string): PhoneCode[] {
  const t = q.trim().toLowerCase().replace(/['’`ʻ‘]/g, "");
  if (!t) return PHONE_CODES;
  const raqam = t.replace(/[^0-9]/g, "");
  return PHONE_CODES.filter(
    (c) =>
      c.iso.toLowerCase() === t ||
      (raqam !== "" && raqam === t.replace(/^\+/, "") && c.code.slice(1).startsWith(raqam)) ||
      c.izlash.includes(t),
  );
}

/** Vaqt mintaqasi → davlat (faqat ko'p uchraydiganlari) */
const ZONA: Record<string, string> = {
  "Asia/Tashkent": "UZ", "Asia/Samarkand": "UZ", "Asia/Almaty": "KZ",
  "Asia/Qostanay": "KZ", "Asia/Aqtobe": "KZ", "Asia/Aqtau": "KZ",
  "Asia/Atyrau": "KZ", "Asia/Oral": "KZ", "Asia/Qyzylorda": "KZ",
  "Asia/Bishkek": "KG", "Asia/Dushanbe": "TJ", "Asia/Ashgabat": "TM",
  "Asia/Baku": "AZ", "Asia/Tbilisi": "GE", "Asia/Yerevan": "AM",
  "Europe/Moscow": "RU", "Europe/Samara": "RU", "Europe/Volgograd": "RU",
  "Europe/Saratov": "RU", "Europe/Ulyanovsk": "RU", "Europe/Astrakhan": "RU",
  "Europe/Kirov": "RU", "Europe/Kaliningrad": "RU", "Asia/Yekaterinburg": "RU",
  "Asia/Omsk": "RU", "Asia/Novosibirsk": "RU", "Asia/Barnaul": "RU",
  "Asia/Tomsk": "RU", "Asia/Novokuznetsk": "RU", "Asia/Krasnoyarsk": "RU",
  "Asia/Irkutsk": "RU", "Asia/Chita": "RU", "Asia/Yakutsk": "RU",
  "Asia/Khandyga": "RU", "Asia/Vladivostok": "RU", "Asia/Ust-Nera": "RU",
  "Asia/Magadan": "RU", "Asia/Sakhalin": "RU", "Asia/Srednekolymsk": "RU",
  "Asia/Kamchatka": "RU", "Asia/Anadyr": "RU", "Europe/Minsk": "BY",
  "Europe/Kiev": "UA", "Europe/Kyiv": "UA", "Europe/Chisinau": "MD",
  "Europe/Istanbul": "TR", "Asia/Istanbul": "TR", "Europe/Vilnius": "LT",
  "Europe/Riga": "LV", "Europe/Tallinn": "EE", "Asia/Shanghai": "CN",
  "Asia/Urumqi": "CN", "Asia/Chongqing": "CN", "Asia/Harbin": "CN",
  "Asia/Kashgar": "CN", "PRC": "CN", "Asia/Hong_Kong": "HK",
  "Asia/Macau": "MO", "Asia/Taipei": "TW", "Asia/Kabul": "AF",
  "Asia/Tehran": "IR", "Asia/Karachi": "PK", "Asia/Kolkata": "IN",
  "Asia/Calcutta": "IN", "Asia/Ulaanbaatar": "MN", "Asia/Hovd": "MN",
  "Asia/Seoul": "KR", "Asia/Pyongyang": "KP", "Asia/Tokyo": "JP",
  "Asia/Ho_Chi_Minh": "VN", "Asia/Saigon": "VN", "Asia/Bangkok": "TH",
  "Asia/Kuala_Lumpur": "MY", "Asia/Jakarta": "ID", "Asia/Manila": "PH",
  "Asia/Singapore": "SG", "Asia/Dhaka": "BD", "Asia/Colombo": "LK",
  "Asia/Kathmandu": "NP", "Asia/Yangon": "MM", "Asia/Dubai": "AE",
  "Asia/Riyadh": "SA", "Asia/Qatar": "QA", "Asia/Kuwait": "KW",
  "Asia/Bahrain": "BH", "Asia/Muscat": "OM", "Asia/Baghdad": "IQ",
  "Asia/Damascus": "SY", "Asia/Amman": "JO", "Asia/Beirut": "LB",
  "Asia/Jerusalem": "IL", "Asia/Tel_Aviv": "IL", "Asia/Gaza": "PS",
  "Asia/Aden": "YE", "Europe/Warsaw": "PL", "Europe/Berlin": "DE",
  "Europe/Paris": "FR", "Europe/Rome": "IT", "Europe/Madrid": "ES",
  "Europe/London": "GB", "Europe/Amsterdam": "NL", "Europe/Brussels": "BE",
  "Europe/Zurich": "CH", "Europe/Vienna": "AT", "Europe/Prague": "CZ",
  "Europe/Bratislava": "SK", "Europe/Budapest": "HU", "Europe/Bucharest": "RO",
  "Europe/Sofia": "BG", "Europe/Athens": "GR", "Europe/Belgrade": "RS",
  "Europe/Zagreb": "HR", "Europe/Ljubljana": "SI", "Europe/Sarajevo": "BA",
  "Europe/Skopje": "MK", "Europe/Podgorica": "ME", "Europe/Tirane": "AL",
  "Europe/Copenhagen": "DK", "Europe/Stockholm": "SE", "Europe/Oslo": "NO",
  "Europe/Helsinki": "FI", "Atlantic/Reykjavik": "IS", "Europe/Dublin": "IE",
  "Europe/Lisbon": "PT", "Europe/Luxembourg": "LU", "Europe/Malta": "MT",
  "Asia/Nicosia": "CY", "Europe/Nicosia": "CY", "America/New_York": "US",
  "America/Chicago": "US", "America/Denver": "US", "America/Los_Angeles": "US",
  "America/Phoenix": "US", "America/Anchorage": "US", "America/Toronto": "US",
  "America/Vancouver": "US", "America/Mexico_City": "MX", "America/Sao_Paulo": "BR",
  "America/Argentina/Buenos_Aires": "AR", "America/Santiago": "CL", "America/Bogota": "CO",
  "America/Caracas": "VE", "America/Lima": "PE", "America/Havana": "CU",
  "Africa/Cairo": "EG", "Africa/Johannesburg": "ZA", "Africa/Casablanca": "MA",
  "Africa/Algiers": "DZ", "Africa/Tunis": "TN", "Africa/Lagos": "NG",
  "Africa/Nairobi": "KE", "Africa/Addis_Ababa": "ET", "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU", "Australia/Perth": "AU", "Australia/Brisbane": "AU",
  "Pacific/Auckland": "NZ",
};

/**
 * Odam turgan davlatning kodi — vaqt mintaqasidan, bo'lmasa til
 * hududidan («zh-CN»), u ham bo'lmasa O'zbekiston.
 */
export function taxminiyKod(zona?: string | null, til?: string | null): PhoneCode {
  const iso = (zona && ZONA[zona]) || (til && /^[a-z]{2,3}[-_]([A-Z]{2})$/.exec(til)?.[1]) || "UZ";
  return PHONE_CODES.find((c) => c.iso === iso) ?? PHONE_CODES[0];
}

/** Davlat nomi tanlangan tilda. Ro'yxatda yo'q tillarda — brauzer lug'ati, u ham yo'q bo'lsa ruscha/inglizcha */
export function kodNomi(c: PhoneCode, til: string): string {
  if (til === "uz") return c.nom.uz;
  if (til === "uz-Cyrl") return c.nom.cyrl;
  if (til === "ru") return c.nom.ru;
  if (til !== "en" && typeof Intl !== "undefined" && "DisplayNames" in Intl) {
    try {
      const n = new Intl.DisplayNames([til], { type: "region", fallback: "none" }).of(c.iso);
      if (n) return n;
    } catch {
      /* eski brauzer */
    }
  }
  return til === "kk" || til === "ky" || til === "tg" ? c.nom.ru : c.nom.en;
}

/** Yozilgan raqam: faqat raqamlar; Rossiya va Qozog'istonda boshidagi 8 (ichki terish) olib tashlanadi */
export function mahalliyRaqam(c: PhoneCode, matn: string): string {
  let n = matn.replace(/\D/g, "");
  const kod = c.code.slice(1);
  const eng = Math.max(...c.uzunlik);
  /* Odam «+998 90…» ni to'liq joylab qo'ysa kod ikkilanmasin */
  if (n.length > eng && n.startsWith(kod)) n = n.slice(kod.length);
  if (c.code === "+7" && n.length === 11 && n[0] === "8") n = n.slice(1);
  return n.slice(0, eng);
}

/** Uzunlik to'g'rimi — «Raqam noto'g'ri» ni kod so'ramasdan ko'rsatish uchun */
export const raqamUzunligiTogri = (c: PhoneCode, mahalliy: string): boolean => c.uzunlik.includes(mahalliy.length);
