/**
 * A3–A5 — ro'yxatdan o'tish. Kirish bilan BITTA oqim (TZ-1 §10): raqam bazada
 * bo'lsa — kiradi, yo'q bo'lsa — yangi hisob. Rol `rol.tsx` da tanlangan
 * bo'lsa parametr bilan keladi.
 */
import { useLocalSearchParams } from "expo-router";
import { KirishOqimi } from "@/components/KirishOqimi";

export default function Royxat() {
  const { role } = useLocalSearchParams<{ role?: string }>();
  return <KirishOqimi maqsad="royxat" rol={role} />;
}
