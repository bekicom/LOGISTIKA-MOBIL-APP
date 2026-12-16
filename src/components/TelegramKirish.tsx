/**
 * Telegram bilan kirish yoki ulash (TZ-1 §11) — webdagi
 * `components/auth/telegram-kirish.tsx` ning o'zi: bot ochiladi, odam START ni
 * bosadi, bot 6 xonali kod beradi, kod shu yerga yoziladi.
 */
import { useEffect, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { Text } from "@/components/Text";
import { KodMaydon } from "@/components/KodOynasi";
import { Button } from "@/components/ui";
import { api, FuramError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { kvDel, kvGet, kvSet } from "@/lib/secure-kv";
import { color, font, radius, space, themed } from "@/lib/theme";
import { t } from "@/lib/i18n";

const KALIT = "furam.tg";
type Holat = { id: string; url: string; ulash: boolean; at: number };
export type TgJavob = { token?: string; yangi?: boolean; kutilayotgan?: string; signedOutDevices?: number; ulandi?: boolean };

/** Bot sozlanganmi — sozlanmagan bo'lsa tugma chizilmaydi */
export function useTelegramTayyor(): boolean {
  return useApi<{ ready: boolean }>("/api/auth/telegram/boshlash").data?.ready === true;
}

/** Yarim qolgan oqim bormi — Telegramdan qaytganda ilova qayta yuklangan bo'lsa */
export async function telegramKutilyapti(): Promise<boolean> {
  const h = await oqi();
  return !!h && !h.ulash;
}

async function oqi(): Promise<Holat | null> {
  try {
    const h = JSON.parse((await kvGet(KALIT)) ?? "null") as Holat | null;
    return h && Date.now() - h.at < 9 * 60_000 ? h : null;
  } catch {
    return null;
  }
}

export function TelegramKirish({
  ulash = false,
  onTayyor,
  onOrqaga,
}: {
  ulash?: boolean;
  onTayyor: (j: TgJavob) => void | Promise<void>;
  onOrqaga: () => void;
}) {
  const [h, setH] = useState<Holat | null>(null);
  const [kod, setKod] = useState("");
  const [xato, setXato] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function boshla() {
    setXato(null);
    setKod("");
    try {
      const j = await api<{ id: string; url: string }>("/api/auth/telegram/boshlash", { method: "POST", auth: ulash, body: { ulash } });
      const y = { id: j.id, url: j.url, ulash, at: Date.now() };
      setH(y);
      void kvSet(KALIT, JSON.stringify(y)).catch(() => null);
    } catch (e) {
      setXato((e as FuramError).message);
    }
  }

  useEffect(() => {
    void oqi().then((x) => (x && x.ulash === ulash ? setH(x) : boshla()));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- faqat ochilganda bir marta
  }, []);

  const tozala = () => void kvDel(KALIT).catch(() => null);

  async function tekshir(code: string) {
    if (!h || busy) return;
    setBusy(true);
    setXato(null);
    try {
      const j = await api<TgJavob>("/api/auth/telegram/tasdiq", { method: "POST", auth: ulash, body: { id: h.id, code } });
      tozala();
      await onTayyor(j);
    } catch (e) {
      const f = e as FuramError;
      setKod("");
      setXato(f.code === "USUL_BAND" && typeof f.data?.furamId === "number" ? t("kirish.bandTelegram", { id: f.data.furamId }) : f.message);
      if (f.code === "KOD_ESKI" || f.code === "KOD_BEKOR") {
        tozala();
        setH(null);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space.md }}>
      <Text style={s.izoh}>{t("kirish.tgIzoh")}</Text>
      {h ? (
        <>
          <Pressable
            onPress={() => void Linking.openURL(h.url)}
            accessibilityRole="link"
            style={({ pressed }) => [s.tg, pressed && { opacity: 0.85 }]}
          >
            <Text style={s.tgMatn}>✈️ {t("kirish.telegramOch")}</Text>
          </Pressable>
          <Text style={s.label}>{t("kirish.tgKod")}</Text>
          <KodMaydon qiymat={kod} onOzgar={setKod} onToliq={(v) => void tekshir(v)} disabled={busy} />
        </>
      ) : xato ? (
        <Button variant="secondary" title={`↻ ${t("kirish.qaytaYubor")}`} onPress={() => void boshla()} />
      ) : null}
      {xato ? <Text style={s.err}>{xato}</Text> : null}
      <Pressable
        onPress={() => {
          tozala();
          onOrqaga();
        }}
        hitSlop={10}
        accessibilityRole="button"
        style={{ alignSelf: "center", paddingVertical: 6 }}
      >
        <Text style={s.link}>← {t("kirish.orqaga")}</Text>
      </Pressable>
    </View>
  );
}

const s = themed(() => ({
  izoh: { fontSize: 13.5, color: color.mutedForeground, lineHeight: 20 },
  label: { fontSize: 13.5, fontWeight: "700", color: color.foreground },
  link: { fontSize: 14, fontWeight: "600", color: color.blue },
  err: { fontSize: 13, color: color.danger },
  tg: { height: 46, borderRadius: radius.control, backgroundColor: "#229ED9", alignItems: "center", justifyContent: "center" },
  tgMatn: { fontSize: font.body, fontWeight: "700", color: "#ffffff" },
}));
