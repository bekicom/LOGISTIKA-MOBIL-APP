/**
 * Ilova tili.
 *
 * MANBA — WEB LUG'ATI. Tarjimalar bu yerda yozilmaydi: ular
 * `furam/src/messages/*.json` da, sakkiz tilda, 4800 dan ortiq kalit
 * bilan turibdi. `src/messages/*.json` fayllari o'sha yerdan
 * KO'CHIRILADI:
 *
 *   cd furam && npx tsx scripts/sync-mobile-i18n.ts
 *
 * Nega ko'chiriladi, import qilinmaydi: mobil ilovaga web'ning
 * hamma kaliti kerak emas (admin panel, PDF, landing sahifa), va
 * ikkita repo bir-birining `node_modules` iga qaray olmaydi.
 *
 * Nega yangi lug'at yasalmaydi: sakkiz tilni ikki joyda yuritish —
 * ularning ajralib ketishi demak. Bir joyda tuzatilgan xato
 * ikkinchisida qolib ketardi.
 */
import { useSyncExternalStore } from "react";
import { I18n } from "i18n-js";
import { getLocales } from "expo-localization";
import { kvGet, kvSet } from "./secure-kv";

import uz from "@/messages/uz.json";
import uzCyrl from "@/messages/uz-Cyrl.json";
import ru from "@/messages/ru.json";
import en from "@/messages/en.json";
import kk from "@/messages/kk.json";
import ky from "@/messages/ky.json";
import tg from "@/messages/tg.json";
import tr from "@/messages/tr.json";
import zh from "@/messages/zh.json";

/** Web'dagi `furam/src/lib/locale.ts` bilan bir xil ro'yxat */
export const LOCALES = ["uz", "uz-Cyrl", "ru", "en", "tr", "kk", "ky", "tg", "zh"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "uz";

export const LOCALE_INFO: Record<Locale, { native: string; flag: string }> = {
  uz: { native: "O'zbekcha", flag: "🇺🇿" },
  /* Kirill yozuvi (TZ v2 §1) — lug'at lotinchadan yasaladi (`furam/scripts/yasa-kirill.ts`) */
  "uz-Cyrl": { native: "Ўзбекча", flag: "🇺🇿" },
  ru: { native: "Русский", flag: "🇷🇺" },
  en: { native: "English", flag: "🇬🇧" },
  tr: { native: "Türkçe", flag: "🇹🇷" },
  kk: { native: "Қазақша", flag: "🇰🇿" },
  ky: { native: "Кыргызча", flag: "🇰🇬" },
  tg: { native: "Тоҷикӣ", flag: "🇹🇯" },
  zh: { native: "中文", flag: "🇨🇳" },
};

export const isLocale = (v: unknown): v is Locale =>
  typeof v === "string" && (LOCALES as readonly string[]).includes(v);

const KEY = "furam_locale";

export const i18n = new I18n({ uz, "uz-Cyrl": uzCyrl, ru, en, kk, ky, tg, tr, zh });

/* Kalit topilmasa o'zbekchaga tushadi — bo'sh matn yoki
   «[missing ...]» ko'rsatishdan ko'ra tushunarli. */
i18n.defaultLocale = DEFAULT_LOCALE;
i18n.enableFallback = true;
i18n.locale = DEFAULT_LOCALE;

/**
 * Birinchi ochilish tili — DAVLATGA qarab (TZ 29-okt §2.6). Web bilan bir
 * xil jadval (`furam/src/lib/locale.ts:COUNTRY_LOCALE`): O'zbekiston —
 * o'zbek kirill, Rossiya — rus, …, boshqa davlat — inglizcha, davlat
 * noma'lum — o'zbek kirill.
 *
 * Ilgari telefon TILI olinardi: ruscha telefondagi o'zbekistonlik
 * haydovchi ruscha ko'rardi. Davlat — telefon sozlamasidagi mintaqa.
 */
export const COUNTRY_LOCALE: Readonly<Record<string, Locale>> = {
  UZ: "uz-Cyrl",
  RU: "ru",
  KZ: "kk",
  CN: "zh",
  KG: "ky",
  TJ: "tg",
  TR: "tr",
};
export const FIRST_LOCALE: Locale = "uz-Cyrl";

export function localeForRegion(region: string | null | undefined): Locale {
  const r = region?.trim().toUpperCase();
  if (!r || !/^[A-Z]{2}$/.test(r)) return FIRST_LOCALE;
  return COUNTRY_LOCALE[r] ?? "en";
}

/** Qurilma mintaqasidan til — odam o'zi tanlamaguncha (§2.6) */
export function deviceLocale(): Locale {
  for (const l of getLocales()) {
    if (l.regionCode) return localeForRegion(l.regionCode);
  }
  return FIRST_LOCALE;
}

/** Saqlangan tilni o'qish. Hech qachon tashlamaydi. */
export async function readLocale(): Promise<Locale | null> {
  try {
    const v = await kvGet(KEY);
    return isLocale(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * Tilni o'rnatish va saqlash.
 *
 * `i18n.locale` DARHOL o'zgaradi: saqlash tugashini kutsak,
 * ekran bir zum eski tilda qolib ketardi.
 */
export async function setLocale(locale: Locale): Promise<void> {
  i18n.locale = locale;
  try {
    await kvSet(KEY, locale);
  } catch {
    // Saqlanmasa ham joriy seans to'g'ri tilda ishlayveradi
  }
  /* Hisobga ham (TZ 29-okt §2.7): web va push shu tilda. Kirmagan bo'lsa
     yoki tarmoq yo'q bo'lsa — jim; tanlov qurilmada saqlangan */
  tilKuzatuvchi?.(locale);
}

/** `api.ts` ulaydi (aylanma import bo'lmasin) — tanlangan tilni serverga yozish */
let tilKuzatuvchi: ((l: Locale) => void) | null = null;
export function onLocaleChosen(fn: (l: Locale) => void): void {
  tilKuzatuvchi = fn;
}

/**
 * Taxminiy tilni O'RNATISH, SAQLAMASDAN (§2.6–2.7): odam o'zi tanlamaguncha
 * davlat bo'yicha ochiladi; saqlansa, keyin boshqa davlatga o'tganda ham
 * o'sha «taxmin» qotib qolardi va u odam tanlovi deb hisoblanardi.
 */
export function tilniOrnat(locale: Locale): void {
  i18n.locale = locale;
}

/* ─────────────────────────────── Tilni JONLI almashtirish */

/**
 * Ochiq ekranlarni yangi tilda qayta chizish.
 *
 * ── NEGA KERAK ──────────────────────────────────────────────────
 *
 * `setLocale` faqat `i18n.locale` ni o'zgartiradi — bu React holati
 * emas, ya'ni ALLAQACHON chizilgan ekranlar eski tilda qolib
 * ketadi. Birinchi ochilishda bu bilinmaydi: u yerdan keyingi
 * ekranga o'tiladi va hammasi yangidan chiziladi. Ilova ichidan
 * (profil → «Til») almashtirilganda esa odam o'sha zahoti eski
 * tildagi ekranga qaytardi.
 *
 * ── NEGA HAR SAFAR EMAS ─────────────────────────────────────────
 *
 * Qayta chizish butun daraxtni yangilaydi va navigatsiya
 * boshiga qaytadi. Birinchi ochilishda bu ZARARLI bo'lardi: til
 * tanlangach tanishtiruvga o'tish kerak, daraxt yangilansa esa
 * odam yana til ekranida qolardi. Shuning uchun buni `setLocale`
 * emas, CHAQIRUVCHI hal qiladi — faqat ilova ichidagi tanlov
 * `applyLocaleNow()` ni chaqiradi.
 */
let localeVersion = 0;
const localeListeners = new Set<() => void>();

export function applyLocaleNow(): void {
  localeVersion++;
  for (const l of localeListeners) l();
}

function subscribeLocale(l: () => void): () => void {
  localeListeners.add(l);
  return () => localeListeners.delete(l);
}

/** Ildiz tartibi shuni KALIT sifatida ishlatadi (`_layout.tsx`) */
export function useLocaleVersion(): number {
  return useSyncExternalStore(subscribeLocale, () => localeVersion, () => localeVersion);
}

/**
 * Joriy til — `api.ts` `Accept-Language` uchun shuni o'qiydi.
 *
 * Sinxron: har so'rovda `await` qilinsa, tarmoq qatlami
 * xotiraga bog'lanib qolardi.
 */
export const currentLocale = (): Locale =>
  isLocale(i18n.locale) ? i18n.locale : DEFAULT_LOCALE;

/**
 * Tarjima.
 *
 * `t("pgProfile.title")` yoki o'rin almashtirish bilan:
 * `t("docs.daysLeft", { count: 18 })`.
 */
export function t(key: string, params?: Record<string, string | number>): string {
  return i18n.t(key, params);
}

/**
 * Kalit bo'lsa tarjima, bo'lmasa berilgan zaxira matn.
 *
 * ⚠️ ZAXIRA SIFATIDA SERVER MATNINI BERMANG (2026-09-04, audit).
 * Server `message` ni o'zbekcha yasaydi — web uchun to'g'ri,
 * ilova uchun yo'q: rus tilidagi telefonda o'zbekcha jumla
 * chiqardi. Zaxira umumiy tarjima qilingan matn bo'lsin
 * (`api.ts:errorText` shunday qiladi).
 */
export function tOr(key: string, fallback: string, params?: Record<string, string | number>): string {
  const v = i18n.t(key, { ...params, defaultValue: "" });
  return v || fallback;
}

/* ─────────────────────────────── Kalitdan yorliqqa */

/**
 * Server ENUM KALITINI yuboradi, tarjimani mijoz qiladi.
 *
 * Nega shunday: server bitta tilda yozib yuborsa, ruscha
 * interfeysda o'zbekcha matn chiqadi. Bu xato web'da bir marta
 * bo'lgan (hisobni o'chirishdagi reys holati), shuning uchun
 * yorliqning hammasi shu yerdan o'tadi.
 */
export const roleLabel = (key?: string | null) =>
  key ? t(`mob.role.${key}`) : "—";

/** Reys holati — web'dagi `tripStatus` lug'ati bilan bir manba */
export const tripStatusLabel = (key: string) => t(`tripStatus.${key}`);

/** Bildirishnoma bo'limi va kanali */
export const notifyCategoryLabel = (key: string) => t(`mob.notifyCat.${key}`);
export const notifyCategoryHint = (key: string) => t(`mob.notifyCatHint.${key}`);
export const notifyChannelLabel = (key: string) => t(`mob.notifyCh.${key}`);

/* ─────────────────────────── Bozor (sotuv) yorliqlari

   Server KALIT yuboradi, matn emas: `furam/src/lib/sale.ts` dagi
   `categoryLabel()` va `STATUS_LABELS` o'zbekcha qattiq yozilgan va
   ularni yuborsak rus haydovchi o'zbekcha yorliq ko'rardi. */

export const saleCategoryLabel = (key: string) => t(`saleCatalog.category.${key}`);
export const saleFeatureLabel = (key: string) => t(`saleCatalog.feature.${key}`);
export const salePriceKindLabel = (key: string) => t(`priceKind.${key}`);
export const saleStatusLabel = (key: string) => t(`saleStatus.${key}`);
/** Texnik jadval qatorining nomi: `engine`, `axles`, `euro`… */
export const saleSpecLabel = (key: string) => t(`mob.saleSpec.${key}`);

/* ─────────────────────────── Ustaxona yorliqlari

   `furam/src/lib/service.ts` dagi `SPECIALITIES`, `VEHICLE_KINDS`
   va `STATUS_LABELS` o'zbekcha qattiq yozilgan — server kalit
   yuboradi, tarjima shu yerda. */

export const serviceSpecLabel = (key: string) => t(`serviceCatalog.spec.${key}`);
export const serviceVehicleKindLabel = (key: string) => t(`serviceCatalog.kind.${key}`);
export const serviceStatusLabel = (key: string) => t(`mob.svcStatus.${key}`);

/* ─────────────────────────── Zapchast yorliqlari

   `furam/src/lib/service.ts` dagi `STOCK_LABELS`,
   `CONDITION_LABELS` va `PART_ORDER_LABELS` o'zbekcha qattiq
   yozilgan — server kalit yuboradi. */

export const partStockLabel = (key: string) => t(`mob.partStock.${key}`);
export const partConditionLabel = (key: string) => t(`mob.partCond.${key}`);
export const partOrderStatusLabel = (key: string) => t(`mob.partOrder.${key}`);

/* ─────────────────────────── Ish topish yorliqlari

   Moslik sabablari SERVERDA kalit bo'lib yasaladi
   (`furam/src/lib/jobs.ts:MatchNote`) va matn shu yerda
   yig'iladi — shunda «Tajriba yetarli: 8 yil» har tilda to'g'ri
   chiqadi. */

export const jobDirectionLabel = (key: string) => t(`jobCatalog.directions.${key}`);
export const jobProfessionLabel = (key: string) => t(`jobCatalog.professions.${key}`);
export const payKindLabel = (key: string) => t(`jobCatalog.payKinds.${key}`);
export const matchNote = (key: string, vars?: Record<string, string | number>) =>
  t(`matchNote.${key}`, vars);

/* ─────────────────────────── Moliya yorliqlari

   `furam/src/lib/finance.ts` dagi `DEBT_LABELS` va
   `BUDGET_CATEGORY_LABELS` o'zbekcha qattiq yozilgan — server
   kalit yuboradi. */

export const debtStatusLabel = (key: string) => t(`mob.debtStatus.${key}`);
export const expenseCategoryLabel = (key: string) => t(`mob.expCat.${key}`);
/** Budjet kategoriyalari xarajat kategoriyalari bilan bir xil to'plam */
export const budgetCategoryLabel = (key: string) => t(`mob.expCat.${key}`);
