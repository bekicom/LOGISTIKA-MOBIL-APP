/**
 * FURAM backend bilan ishlash.
 *
 * Bitta backend — web bilan bir xil (`furam/src/app/api/...`). Farqi
 * shundaki, mobil klient sessiyani cookie'da emas, `Authorization: Bearer`
 * sarlavhasida olib yuradi. Server tomonda buni `getCurrentUser()`
 * qo'llab-quvvatlaydi (`furam/src/lib/auth.ts`).
 */
import Constants from "expo-constants";
import { router } from "expo-router";
import { getToken } from "./session";
import { isGuest } from "./guest";
import { currentLocale, onLocaleChosen, t, tOr } from "./i18n";

/**
 * Manzil qanday topiladi:
 *
 *  1. `EXPO_PUBLIC_API_URL` — qo'lda berilsa, o'sha ustun.
 *  2. Dev rejimida — Expo qaysi kompyuterdan uzatilayotgan bo'lsa, o'sha
 *     mashinaning IP'si. `localhost` YARAMAYDI: telefon uchun localhost —
 *     telefonning o'zi.
 *  3. Aks holda jonli sayt.
 */
function devHost(): string | null {
  const uri =
    Constants.expoConfig?.hostUri ??
     
    (Constants as any).expoGoConfig?.debuggerHost ??
    null;
  if (uri) {
    const host = String(uri).split(":")[0];
    if (host) return host;
  }
  /* Web'da `hostUri` bo'sh bo'ladi — brauzer qaysi manzilda ochilgan
     bo'lsa, backend ham o'sha mashinada. Busiz dev rejimida ilova
     jimgina JONLI saytga so'rov yuborardi. */
  if (typeof window !== "undefined" && window.location?.hostname) {
    return window.location.hostname;
  }
  return null;
}

const host = devHost();

/**
 * Backend porti.
 *
 * Qattiq yozilmaydi: Next.js dev serveri 3000 band bo'lsa 3100 ga
 * o'tib ketadi va ilova jimgina «ulanmadi» deb turaverardi. Bir marta
 * shu sababdan vaqt yo'qotilgan.
 *
 * `.env` da: `EXPO_PUBLIC_API_PORT=3100`
 */
const PORT = process.env.EXPO_PUBLIC_API_PORT ?? "3000";

export const API_BASE =
  process.env.EXPO_PUBLIC_API_URL ??
  (__DEV__ && host ? `http://${host}:${PORT}` : "https://furam.uz");

export type ApiError = {
  error: string;
  message?: string;
  details?: Record<string, string[]>;
  status: number;
  /** Javobning to'liq tanasi */
   
  data?: any;
};

/**
 * Xato matni — SERVERNIKI EMAS, LUG'ATDAN (2026-09-04, audit 02).
 *
 * Server 986 ta xato javobi beradi. 383 tasida `message` bor va u
 * O'ZBEKCHA yasalgan — web uchun to'g'ri, ilova uchun yo'q: rus
 * yoki xitoy tilidagi telefonda o'zbekcha jumla chiqardi. Qolgan
 * javoblarda `message` umuman yo'q va foydalanuvchi `BAD_FORM`
 * degan xom kodni ko'rardi.
 *
 * Endi tartib shunday:
 *   1. `apiErr.<KOD>` lug'atda bo'lsa — o'quvchining tilida
 *   2. Bo'lmasa — «umumiy xato» (kod emas)
 *
 * Server matni ATAYLAB ishlatilmaydi, hatto bor bo'lsa ham: aks
 * holda tarjima qilingan kod ham o'zbekcha chiqib qolardi.
 * Kodning o'zi `FuramError.code` da qoladi — ekran kerak bo'lsa
 * unga qarab boshqacha ish qiladi.
 */
function errorText(e: ApiError): string {
  /* `kut` — necha soniyadan keyin qayta so'rash mumkin («{n} soniyadan keyin») */
  return tOr(`apiErr.${e.error}`, t("mob.err.generic"), { n: e.data?.kut ?? 60 });
}

/**
 * Mehmon uchun 401 — «kirish kerak», «xato» emas (audit 06).
 *
 * Mehmon ochiq bo'limlarni ko'rib yuradi va ertami-kechmi hisob
 * talab qiladigan joyga tegib ketadi. O'shanda «Ruxsat yo'q»
 * degan qizil quti chiqsa, u ilova buzilgan deb o'ylaydi — aslida
 * hammasi joyida, faqat hisob yo'q.
 *
 * `guestBlocked()` ni har bir tugmaga qo'yish yetarli emas: yangi
 * ekran qo'shilganda unutiladi. Shuning uchun to'siq eng pastda,
 * so'rov qaytgan joyda ham turadi.
 */
function guestCode(status: number, code: string): string {
  return (status === 401 || status === 403) && isGuest() ? "GUEST" : code;
}

/**
 * `PHONE_REQUIRED` — telefon ekranini O'ZI ochadi (2026-09-17, A10).
 *
 * Google yoki Apple bilan kirgan odamda raqam yo'q, server esa e'lon
 * berish, kontakt ochish va bozorda shu kodni qaytaradi
 * (`furam/src/lib/phone-gate.ts`). Ilgari ilova kodni ushlamasdi:
 * odam «xato» degan qutini ko'rardi va boshi berk ko'chaga tushardi.
 *
 * NEGA SHU YERDA, har ekranda emas: to'siq o'ndan ortiq marshrutda
 * bor va yangisi qo'shilganda albatta unutilardi — mehmon to'sig'i
 * ham ayni shu sababdan eng pastga qo'yilgan.
 *
 * Xato BARIBIR uloqtiriladi: ekran o'z xabarini ko'rsataveradi,
 * bu yerda faqat chiqish yo'li ochiladi.
 */
let oxirgiTelefonYonaltirish = 0;
function telefonEkraniga(code: string) {
  if (code !== "PHONE_REQUIRED") return;
  /* Bir ekranda bir necha so'rov birdan qulasa, ekran ikki marta
     ochilib qolmasin */
  const endi = Date.now();
  if (endi - oxirgiTelefonYonaltirish < 3000) return;
  oxirgiTelefonYonaltirish = endi;
  /* Javob qayta ishlanayotgan payt — chizish oqimining o'rtasi
     bo'lishi mumkin; navigatsiya keyingi tiklga suriladi */
  setTimeout(() => router.push("/profil/telefon"), 0);
}

export class FuramError extends Error {
  code: string;
  status: number;
  details?: Record<string, string[]>;
  /**
   * Serverning to'liq javobi.
   *
   * Ba'zi xatolar `error` va `message` dan tashqari ma'lumot ham
   * beradi — masalan hisobni o'chirishdagi 409 yopilmagan reyslar
   * RO'YXATINI qaytaradi va ekran uni chizishi kerak. Busiz o'sha
   * ma'lumot yo'qolardi.
   */
   
  data?: any;

  constructor(e: ApiError) {
    super(errorText(e));
    this.code = e.error;
    this.status = e.status;
    this.details = e.details;
    this.data = e.data;
  }
}

/* ── AI ROZILIGI (2026-09-19, B3 — Apple 5.1.2(i)) ──────────────
   Server `AI_CONSENT_REQUIRED` qaytarsa, rozilik oynasi SHU YERDA
   ochiladi — telefon ekrani bilan bir xil sabab: AI ni chaqiradigan
   o'ndan ortiq ekran bor va yangisi qo'shilganda unutilardi.

   Javobdan keyin so'rov BIR MARTA qayta yuboriladi:
     «Roziman» — AI ishlaydi;
     «Yo'q»    — AI siz javobi bor marshrut (narx tahlili, nomzod
                 qidiruvi) natijani beradi, qolgani xato matnini
                 (`apiErr.AI_CONSENT_REQUIRED` — qayerda yoqishni aytadi);
     yopildi   — qaror yo'q, qayta yuborilmaydi.
   Server rozilikni tarmoqqa chiqishdan OLDIN tekshiradi, ya'ni qayta
   yuborish ikkinchi marta hech narsa qilmaydi. */
export type AiRozilikJavob = "ha" | "yoq" | "yopildi";
let aiSorovchi: (() => Promise<AiRozilikJavob>) | null = null;

/** Oyna (`components/AiRozilik.tsx`) o'zini shu yerda ro'yxatdan o'tkazadi */
export function setAiRozilikSorovchi(fn: (() => Promise<AiRozilikJavob>) | null): void {
  aiSorovchi = fn;
}

async function aiRozilikBilan<T>(ishla: () => Promise<T>): Promise<T> {
  try {
    return await ishla();
  } catch (e) {
    if (!(e instanceof FuramError) || e.code !== "AI_CONSENT_REQUIRED" || !aiSorovchi) throw e;
    if ((await aiSorovchi()) === "yopildi") throw e;
    return ishla();
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Kirishdan oldingi so'rovlarda token bo'lmaydi */
  auth?: boolean;
  locale?: string;
  /** Kutish chegarasi, ms. AI suhbati uzoq: vositalar zanjiri va
      lokatsiyada tashqi xarita manbasi 15 soniyadan oshishi mumkin */
  timeoutMs?: number;
};

/* Odam tanlagan til hisobga yoziladi (TZ 29-okt §2.7) — web va push ham shu
   tilda. Mehmon yoki tarmoqsiz — jim: tanlov telefonda saqlangan */
onLocaleChosen((locale) => {
  if (isGuest()) return;
  void getToken()
    .then((tok) => (tok ? api("/api/prefs", { method: "POST", body: { locale } }) : null))
    .catch(() => null);
});

export function api<T>(path: string, opts: Options = {}): Promise<T> {
  return aiRozilikBilan(() => apiBir<T>(path, opts));
}

async function apiBir<T>(path: string, opts: Options): Promise<T> {
  /* Til QATTIQ YOZILMAYDI. Server javobdagi joy nomlari, transport
     turlari va holat yorliqlarini shu sarlavhaga qarab tanlaydi
     (`furam/src/lib/locale-server.ts`). Ilgari doim "uz" ketardi va
     rus tilidagi foydalanuvchi o'zbekcha matn olardi. */
  const { method = "GET", body, auth = true, locale = currentLocale(), timeoutMs = 15000 } = opts;

  const headers: Record<string, string> = {
    "X-Client": "mobile",
    "Accept-Language": locale,
  };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  if (auth) {
    const token = await getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  // Sekin tarmoqda cheksiz kutib qolmaslik uchun
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    const aborted = e instanceof Error && e.name === "AbortError";
    throw new FuramError({
      error: aborted ? "TIMEOUT" : "NETWORK",
      message: aborted ? t("mob.err.timeout") : t("mob.err.network"),
      status: 0,
    });
  }
  clearTimeout(timer);

  const text = await res.text();
  const data = text ? safeJson(text) : null;

  if (!res.ok) {
    const kod = guestCode(res.status, data?.error ?? "HTTP_" + res.status);
    telefonEkraniga(kod);
    throw new FuramError({
      error: kod,
      message: data?.message,
      details: data?.details,
      status: res.status,
      data,
    });
  }

  return data as T;
}

 
function safeJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/* ─────────────────────────────────────────────── fayl yuborish */

export type Upload = { field: string; uri: string; name: string; type: string };

/**
 * Multipart so'rov — hujjat va chek suratlari uchun.
 *
 * Server tomonda bu yo'llar `req.formData()` kutadi, JSON emas.
 *
 * ⚠️ `Content-Type` QO'LDA QO'YILMAYDI. React Native `FormData` uchun uni
 * o'zi yozadi va ichiga `boundary` qo'shadi; qo'lda yozilsa boundary
 * tushib qoladi va server so'rovni umuman o'qiy olmaydi.
 *
 * Timeout uzunroq (60s): surat mobil internetda sekin ketadi.
 */
/**
 * Multipart so'rov — `fetch` EMAS, `XMLHttpRequest` (2026-09-06).
 *
 * ⚠️ SABAB, VA UNI QAYTA `fetch` GA O'TKAZMANG.
 *
 * Expo SDK 54 dan boshlab global `fetch` — Expo'ning WinterCG
 * amalga oshirilishi. Uning `FormData` o'giruvchisi FAYL URI'SINI
 * QO'LLAB-QUVVATLAMAYDI: `expo/src/winter/fetch/convertFormData.ts`
 * faqat matn, `Blob` yoki `bytes()` bor obyektni oladi, qolganida
 * «Unsupported FormDataPart implementation» deb tashlaydi. Ya'ni
 * `{ uri, name, type }` bilan yuborilgan HAR QANDAY fayl —
 * suratlar, hujjatlar, cheklar, ovozli xabar — jimgina «tarmoq
 * xatosi» bo'lib qaytardi (2026-09-06 da Bekzod chatda topdi).
 *
 * `XMLHttpRequest` esa RN'ning o'z tarmoq moduliga boradi va URI'ni
 * tushunadi. Ustiga faylni XOTIRAGA O'QIMAYDI — diskdan oqim bilan
 * yuboradi; 50 MB video uchun bu farq hal qiluvchi.
 */
export function postForm(
  path: string,
  headers: Record<string, string>,
  form: FormData,
  timeoutMs = 60000,
  method = "POST",
): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `${API_BASE}${path}`);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    /* `Content-Type` QO'YILMAYDI — XHR uni boundary bilan o'zi
       yozadi; qo'lda yozilsa boundary tushib qoladi. */
    xhr.timeout = timeoutMs;
    xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText ?? "" });
    xhr.onerror = () => reject(new Error("NETWORK"));
    xhr.ontimeout = () => reject(new Error("TIMEOUT"));
    xhr.send(form);
  });
}

/** Faylni RN'ning `FormData` qismiga aylantiradi */
export function formPart(f: Upload): unknown {
  return { uri: f.uri, name: f.name, type: f.type };
}

export function apiUpload<T>(
  path: string,
  fields: Record<string, string | number | undefined>,
  files: Upload[] = [],
  /* Ba'zi marshrutlar faqat `PUT` qabul qiladi (profil anketalari:
     yozuv YARATILMAYDI, ustiga yoziladi). Ilgari bu yerda `POST`
     qattiq yozilgan edi va bunday marshrutga fayl umuman
     yuborib bo'lmasdi. */
  method: "POST" | "PUT" = "POST",
): Promise<T> {
  return aiRozilikBilan(() => apiUploadBir<T>(path, fields, files, method));
}

async function apiUploadBir<T>(
  path: string,
  fields: Record<string, string | number | undefined>,
  files: Upload[],
  method: "POST" | "PUT",
): Promise<T> {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined && v !== "") form.append(k, String(v));
  }
  for (const f of files) {
    form.append(f.field, formPart(f) as Blob);
  }

  const headers: Record<string, string> = { "X-Client": "mobile" };
  const token = await getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res: { status: number; text: string };
  try {
    res = await postForm(path, headers, form, 60000, method);
  } catch (e) {
    const aborted = e instanceof Error && e.message === "TIMEOUT";
    /* Sabab JURNALGA yoziladi (2026-09-06): ekranda faqat umumiy
       matn ko'rinadi va nosozlikni topib bo'lmasdi — «rasm
       ketmadi» degan gapdan keyin taxmin qilishga to'g'ri kelardi.
       Faqat `__DEV__` da: chiqarilgan ilovada jurnal yozilmaydi. */
    if (__DEV__) {
      console.warn("[apiUpload]", path, aborted ? "TIMEOUT" : "NETWORK", String(e));
    }
    throw new FuramError({
      error: aborted ? "TIMEOUT" : "NETWORK",
      message: aborted ? t("mob.err.uploadTimeout") : t("mob.err.network"),
      status: 0,
    });
  }

  const text = res.text;
  const data = text ? safeJson(text) : null;

  if (res.status < 200 || res.status >= 300) {
    if (__DEV__) {
      console.warn("[apiUpload]", path, res.status, text.slice(0, 300));
    }
    const kod = guestCode(res.status, data?.error ?? "HTTP_" + res.status);
    telefonEkraniga(kod);
    throw new FuramError({
      error: kod,
      message: data?.message,
      details: data?.details,
      status: res.status,
      data,
    });
  }
  return data as T;
}
