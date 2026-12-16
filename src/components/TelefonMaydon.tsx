/**
 * Davlat kodi + raqam — ilovadagi YAGONA telefon maydoni (TZ-1 §14).
 *
 * Kirish, ro'yxat, parolni tiklash, raqam qo'shish va almashtirish shu
 * komponentdan o'tadi. Tashqariga faqat to'liq raqam («+998901234567»)
 * chiqadi; uzunlik davlatga qarab tekshiriladi, oxirgi so'z serverda.
 */
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/Text";
import { Field } from "@/components/ui";
import { PhoneCodePick, boshlangichKod } from "@/components/PhoneCodePick";
import { PHONE_CODES, kodTop, mahalliyRaqam, raqamUzunligiTogri } from "@/lib/phone-codes";
import { color, font, themed } from "@/lib/theme";

export type Telefon = { phone: string; togri: boolean };

export function TelefonMaydon({
  boshi,
  onChange,
  autoFocus,
  label,
}: {
  /** Oldingi raqam — «o'zgartirish» bosilganda qaytadan terilmasin */
  boshi?: string | null;
  onChange: (t: Telefon) => void;
  autoFocus?: boolean;
  label?: string;
}) {
  const [idx, setIdx] = useState(() => {
    const k = boshi ? kodTop(boshi) : null;
    return k ? PHONE_CODES.indexOf(k) : boshlangichKod();
  });
  const [matn, setMatn] = useState(() => (boshi ? boshi.slice((kodTop(boshi)?.code ?? "").length) : ""));
  const kod = PHONE_CODES[idx] ?? PHONE_CODES[0];
  const mahalliy = mahalliyRaqam(kod, matn);

  useEffect(() => {
    onChange({ phone: kod.code + mahalliy, togri: raqamUzunligiTogri(kod, mahalliy) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onChange har chizishda yangi, faqat qiymat muhim
  }, [kod, mahalliy]);

  return (
    <View>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={{ flexDirection: "row", gap: 8 }}>
      <PhoneCodePick index={idx} onChange={setIdx} />
      <View style={{ flex: 1 }}>
        <Field
          placeholder={kod.iso === "UZ" ? "90 123 45 67" : "0".repeat(kod.uzunlik[0])}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          value={matn}
          /* Klaviatura «+998 90 …» ni to'liq taklif qiladi — kod ikkilanmaydi */
          onChangeText={(v) => setMatn(mahalliyRaqam(kod, v))}
          autoFocus={autoFocus}
        />
      </View>
      </View>
    </View>
  );
}

const s = themed(() => ({
  label: { fontSize: font.caption, fontWeight: "500", color: color.foreground, marginBottom: 6 },
}));
