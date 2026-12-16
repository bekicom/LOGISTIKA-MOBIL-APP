/**
 * «Raqamni ko'rish» — hamma bo'limda BITTA yo'l (TZ-1 §5, §12).
 *
 * Raqam ro'yxat va tafsilot javobida KELMAYDI — faqat bosilganda
 * `/api/contact-reveal` dan. Mehmon bossa kirish ekrani ochiladi, kirgach
 * o'sha e'longa qaytadi va raqam o'zi ochiladi (`lib/kirgach.ts`).
 * Webdagi `components/raqam.tsx` bilan bir xil.
 */
import { useCallback, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { useFocusEffect, usePathname, useRouter } from "expo-router";
import { Text } from "@/components/Text";
import { hasAnyLink, type Links } from "@/components/ContactLinks";
import { api, FuramError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { kutilganmi, raqamKut } from "@/lib/kirgach";
import { color, radius, themed } from "@/lib/theme";
import { t } from "@/lib/i18n";

export type RaqamTur = "load" | "truck" | "ride" | "sorov" | "sale" | "part" | "shop";
type Ochilgan = { contact: { name: string; phone: string }; links: Links };

export function useRaqam(kind: RaqamTur, id: string, onOchildi?: (r: Ochilgan) => void) {
  const { user } = useAuth();
  const router = useRouter();
  const yol = usePathname();
  const [r, setR] = useState<Ochilgan | null>(null);
  const [busy, setBusy] = useState(false);
  const [xato, setXato] = useState<string | null>(null);
  const belgi = `${kind}:${id}`;
  const kirgan = !!user;

  const ochish = useCallback(async (): Promise<Ochilgan | null> => {
    if (!kirgan) {
      raqamKut(belgi, yol);
      router.push("/kirish");
      return null;
    }
    setBusy(true);
    setXato(null);
    try {
      const y = await api<Ochilgan>("/api/contact-reveal", { method: "POST", body: { kind, id } });
      setR(y);
      onOchildi?.(y);
      return y;
    } catch (e) {
      const f = e as FuramError;
      /* Telefon ekranini `api.ts` o'zi ochadi — qaytgach raqam ochiladi */
      if (f.code === "PHONE_REQUIRED") raqamKut(belgi, yol);
      else setXato(f.message);
      return null;
    } finally {
      setBusy(false);
    }
  }, [belgi, id, kind, kirgan, onOchildi, router, yol]);

  /* Kirishdan (yoki telefon tasdiqlashdan) qaytdi — shu e'lon kutilgan edi */
  const telefonBor = !!user?.phone;
  useFocusEffect(
    useCallback(() => {
      if (telefonBor && kutilganmi(belgi)) void ochish();
    }, [belgi, ochish, telefonBor]),
  );

  return { r, busy, xato, ochish, kirgan };
}

/** Tugma yozuvi: mehmonga «1 qadamda kiring» */
export function raqamYozuvi(x: { busy: boolean; kirgan: boolean }): string {
  return x.busy ? t("kirish.ochilmoqda") : x.kirgan ? t("kirish.raqamKor") : t("kirish.raqamKorMehmon");
}

/**
 * Telegram / WhatsApp — raqam ochilmagan paytda. Bosilsa avval raqam
 * ochiladi (mehmonga kirish ekrani), keyin chat. Havola oldindan berilmaydi:
 * `wa.me/998…` ichida raqamning o'zi turadi.
 */
export function MessenjerYopiq({ raqam }: { raqam: ReturnType<typeof useRaqam> }) {
  const och = async (tur: "telegram" | "whatsapp") => {
    const u = (await raqam.ochish())?.links[tur];
    if (u) void Linking.openURL(u);
  };
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {(["telegram", "whatsapp"] as const).map((k) => (
        <Pressable
          key={k}
          disabled={raqam.busy}
          onPress={() => void och(k)}
          accessibilityRole="button"
          style={({ pressed }) => [s.ikkinchi, pressed && { backgroundColor: color.muted }]}
        >
          <Text style={s.ikkinchiMatn}>{k === "telegram" ? "Telegram" : "WhatsApp"}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Ixcham tugma: safar, bozor, do'kon, xarita */
export function RaqamTugma({
  kind,
  id,
  messenjer = true,
  onOchildi,
}: {
  kind: RaqamTur;
  id: string;
  messenjer?: boolean;
  onOchildi?: () => void;
}) {
  const raqam = useRaqam(kind, id, onOchildi);
  const l = raqam.r?.links;
  return (
    <View style={{ gap: 8 }}>
      {raqam.r ? (
        <Pressable
          onPress={() => void Linking.openURL(`tel:${raqam.r!.contact.phone}`)}
          accessibilityRole="link"
          style={[s.asosiy, { backgroundColor: color.success }]}
        >
          <Text style={s.asosiyMatn}>📞 {raqam.r.contact.phone}</Text>
        </Pressable>
      ) : (
        <Pressable
          onPress={() => void raqam.ochish()}
          disabled={raqam.busy}
          accessibilityRole="button"
          style={({ pressed }) => [s.asosiy, (pressed || raqam.busy) && { opacity: 0.7 }]}
        >
          <Text style={s.asosiyMatn} numberOfLines={2}>
            📞 {raqamYozuvi(raqam)}
          </Text>
        </Pressable>
      )}
      {!messenjer ? null : !raqam.r ? (
        <MessenjerYopiq raqam={raqam} />
      ) : hasAnyLink(l) ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {(["telegram", "whatsapp"] as const).map((k) =>
            l?.[k] ? (
              <Pressable key={k} onPress={() => void Linking.openURL(l[k]!)} accessibilityRole="link" style={s.ikkinchi}>
                <Text style={s.ikkinchiMatn}>{k === "telegram" ? "Telegram" : "WhatsApp"}</Text>
              </Pressable>
            ) : null,
          )}
        </View>
      ) : null}
      {raqam.xato ? <Text style={s.err}>{raqam.xato}</Text> : null}
    </View>
  );
}

const s = themed(() => ({
  asosiy: {
    minHeight: 44,
    borderRadius: radius.control,
    backgroundColor: color.brand,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  asosiyMatn: { fontSize: 14, fontWeight: "700", color: "#ffffff", textAlign: "center" },
  ikkinchi: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: color.border,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  ikkinchiMatn: { fontSize: 13.5, fontWeight: "700", color: color.foreground },
  err: { fontSize: 12.5, color: color.danger },
}));
