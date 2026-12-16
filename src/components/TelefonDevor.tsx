/**
 * «Telefon raqamingizni tasdiqlang» — telefonsiz hisob ustidagi oyna (TZ-1 §1).
 *
 * ANDROID'DA MAJBURIY: faqat «Chiqish» bor, webdagidek.
 * IPHONE'DA «KEYINROQ» BOR (Bekzodning qarori, 2026-12-16): Apple 5.1.1
 * ilovaning ishiga shart bo'lmagan ma'lumotni MAJBURLASHNI taqiqlaydi va
 * ilova shu sababdan rad etilardi. Keyin raqam kerak bo'lgan joyda (e'lon,
 * kontakt) server `PHONE_REQUIRED` qaytaradi va o'sha ekran ochiladi.
 *
 * `Modal` EMAS, ustma-ust qatlam: iOS bir vaqtda ikkita modalni ochmaydi va
 * davlat kodi varag'i (`Sheet`) shu oyna ichidan ochilmay qolardi.
 */
import { useEffect, useState } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Logo } from "@/components/Logo";
import { TelefonQosh } from "@/components/TelefonQosh";
import { Text } from "@/components/Text";
import { useAuth } from "@/lib/auth-context";
import { kvGet, kvSet } from "@/lib/secure-kv";
import { color, radius, space, themed } from "@/lib/theme";
import { t } from "@/lib/i18n";

const KEYINROQ = "furam.telefon.keyinroq";
const IXTIYORIY = Platform.OS === "ios";

export function TelefonDevor() {
  const { user, refresh, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  /* «Parol qo'yish» qadami telefon SAQLANGANDAN keyin: `user.phone` paydo
     bo'lsa ham oyna odam tugatmaguncha turadi — shuning uchun hisob ID si
     eslanadi va `refresh` oxirida chaqiriladi */
  const [ochiq, setOchiq] = useState<string | null>(null);
  const id = user && !user.phone ? user.id : null;

  useEffect(() => {
    let tirik = true;
    void (async () => {
      const keyin = id && IXTIYORIY ? await kvGet(KEYINROQ).catch(() => null) : null;
      if (tirik) setOchiq(id && keyin !== id ? id : null);
    })();
    return () => {
      tirik = false;
    };
  }, [id]);

  useEffect(() => {
    if (!ochiq || IXTIYORIY) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => sub.remove();
  }, [ochiq]);

  if (!ochiq || !user) return null;
  return (
    <View style={s.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={[s.scroll, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl }]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <View style={{ alignItems: "center", marginBottom: space.lg }}>
            <Logo width={96} light />
            <Text style={s.sarlavha}>{t("kirish.devorSarlavha")}</Text>
            <Text style={s.izoh}>{t("kirish.devorIzoh")}</Text>
          </View>
          <View style={s.karta}>
            <TelefonQosh onTayyor={refresh} />
            <Pressable
              onPress={() => {
                if (!IXTIYORIY) return void signOut();
                void kvSet(KEYINROQ, ochiq).catch(() => null);
                setOchiq(null);
              }}
              hitSlop={10}
              accessibilityRole="button"
              style={s.pastki}
            >
              <Text style={s.pastkiMatn}>{IXTIYORIY ? t("kirish.keyinroq") : t("kirish.chiqish")}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = themed(() => ({
  root: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: color.blue, zIndex: 50, elevation: 50 },
  scroll: { flexGrow: 1, justifyContent: "center", paddingHorizontal: space.lg },
  sarlavha: { fontSize: 21, fontWeight: "800", color: "#ffffff", marginTop: 12, textAlign: "center" },
  izoh: { fontSize: 13.5, color: "#ffffffcc", marginTop: 5, textAlign: "center", lineHeight: 19 },
  karta: { backgroundColor: color.card, borderRadius: radius.sheet, padding: space.xl },
  pastki: { alignSelf: "center", marginTop: space.lg, paddingVertical: 6 },
  pastkiMatn: { fontSize: 14, fontWeight: "600", color: color.mutedForeground },
}));
