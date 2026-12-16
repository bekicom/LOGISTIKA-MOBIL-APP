/**
 * Kirgandan KEYIN qayerga (TZ-1 §12).
 *
 * Mehmon e'londa «Raqamni ko'rish» ni bosib kirsa — bosh sahifaga emas,
 * O'SHA E'LONGA qaytadi va raqam o'zi ochiladi (`components/Raqam.tsx`).
 * Xotirada: ilova o'chib yonsa yo'qoladi, odam shunchaki bosh sahifaga tushadi.
 */
import { router } from "expo-router";

const AMALDA_MS = 15 * 60_000;
let kut: { belgi: string; yol: string; at: number } | null = null;

const tirik = () => (kut && Date.now() - kut.at < AMALDA_MS ? kut : null);

/** Raqam uchun kirish kerak bo'ldi — e'lon eslab qolinadi */
export function raqamKut(belgi: string, yol: string): void {
  kut = { belgi, yol, at: Date.now() };
}

/** Kirish ekrani sarlavhasi: «1 qadamda kiring» */
export const raqamKutilyapti = (): boolean => !!tirik();

/** Shu e'lon kutilganmi — bir marta javob beradi */
export function kutilganmi(belgi: string): boolean {
  if (tirik()?.belgi !== belgi) return false;
  kut = null;
  return true;
}

/** Odam kirish ekranini yopdi — kutish bekor */
export function kutBekor(): void {
  kut = null;
}

/** Kirish/ro'yxat tugadi: kutilgan e'longa, bo'lmasa bosh sahifaga */
export function kirgach(): void {
  const k = tirik();
  if (k) router.dismissTo(k.yol as never);
  else router.replace("/bosh");
}
