/**
 * Telefon raqamini tasdiqlash — TELEFONSIZ hisob uchun (A10; TZ-1 §1).
 *
 * Server e'lon berish va kontakt ochishda `PHONE_REQUIRED` qaytarsa `api.ts`
 * shu ekranni ochadi (iPhone'da «Keyinroq» bosgan odam). Oqimning o'zi —
 * `components/TelefonQosh.tsx`. Raqam ALMASHTIRISH — `profil/kirish.tsx`.
 */
import { useEffect, useRef } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { TelefonQosh } from "@/components/TelefonQosh";
import { Text } from "@/components/Text";
import { Header } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { color, font, space, themed } from "@/lib/theme";
import { t } from "@/lib/i18n";

export default function TelefonQoshish() {
  const router = useRouter();
  const { user, refresh } = useAuth();
  const chiq = () => (router.canGoBack() ? router.back() : router.replace("/bosh"));

  /* ⚠️ Faqat EKRAN OCHILGANDAGI holat: raqam saqlangach ekran o'zi yopiladi —
     shart har o'zgarishda ishlasa ikkinchi qaytish keraksiz ekranni yopardi */
  const boshdaBor = useRef(!!user?.phone);
  useEffect(() => {
    if (boshdaBor.current) router.replace("/profil/kirish");
  }, [router]);

  return (
    <View style={s.root}>
      <Header title={t("mob.phone.title")} />
      <ScrollView contentContainerStyle={s.scroll} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
        <Text style={s.why}>{t("mob.phone.why")}</Text>
        <TelefonQosh
          onTayyor={async () => {
            /* Hisob ma'lumoti yangilanmasa to'siq ochilganini ilova bilmaydi */
            await refresh();
            chiq();
          }}
          onBoshqaHisob={() => router.replace("/bosh")}
        />
      </ScrollView>
    </View>
  );
}

const s = themed(() => ({
  root: { flex: 1, backgroundColor: color.background },
  scroll: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2 },
  why: { fontSize: font.caption, color: color.mutedForeground, lineHeight: 19 },
}));
