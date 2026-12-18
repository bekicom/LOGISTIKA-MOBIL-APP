/**
 * KOD OYNASI — ilovadagi YAGONA (TZ-1 §2, §3, §9).
 *
 * Webdagi `components/auth/kod-oynasi.tsx` ning o'zi: kirish, ro'yxat, parol
 * tiklash, raqam qo'shish va almashtirish shu komponent, farqi faqat `maqsad`.
 * Ilgari har ekranda o'z nusxasi bor edi va ular bir-biridan uzoqlashib ketgan.
 *
 * KANAL TANLANMAYDI: server o'zi tanlaydi (Telegram → SMS) va `via` qayerga
 * ketganini aytadi. Kelmasa — 60 soniyadan keyin «Kod kelmadi».
 *
 * Holat telefonda saqlanadi: odam Telegramga o'tib qaytsa yoki tizim ilovani
 * o'chirib yuborsa oyna o'sha raqam va qolgan vaqt bilan ochiladi, yangi kod
 * SO'RALMAYDI.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Image, Linking, Pressable, TextInput, View } from "react-native";
import { Text } from "@/components/Text";
import { TelefonMaydon, type Telefon } from "@/components/TelefonMaydon";
import { Button, Field, Notice } from "@/components/ui";
import { api, FuramError } from "@/lib/api";
import { kvDel, kvGet, kvSet } from "@/lib/secure-kv";
import { color, font, radius, space, themed } from "@/lib/theme";
import { t } from "@/lib/i18n";

/** Server bilan bir xil ro'yxat (`furam/src/lib/kod-maqsad.ts`) */
export type KodMaqsad = "royxat" | "login" | "reveal" | "reset" | "telefon" | "birlash" | "change" | "parol";
type Via = "telegram" | "sms";
type Holat = { phone: string; id: string | null; via: Via | null; at: number; kutGacha: number };

/** Kodlar shu chatdan keladi (Telegram Gateway — hamma uchun bitta) */
const TG_KOD_CHATI = "https://t.me/VerificationCodes";
const KOD_AMALDA_MS = 5 * 60_000;
const kalit = (m: KodMaqsad) => `furam.kod.${m}`;
/** Bular faqat kirgan odamga — so'rov token bilan ketadi */
const HISOBDA: KodMaqsad[] = ["telefon", "birlash", "change", "parol"];

async function oqi(m: KodMaqsad): Promise<Holat | null> {
  try {
    const h = JSON.parse((await kvGet(kalit(m))) ?? "null") as Holat | null;
    return h && Date.now() - h.at < KOD_AMALDA_MS ? h : null;
  } catch {
    return null;
  }
}
function yoz(m: KodMaqsad, h: Holat | null) {
  void (h ? kvSet(kalit(m), JSON.stringify(h)) : kvDel(kalit(m))).catch(() => null);
}

export function KodOynasi({
  maqsad,
  onTasdiq,
  raqam,
  tugma,
  ostida,
  onBand,
  onBosqich,
  yashirin,
}: {
  maqsad: KodMaqsad;
  /** Kod to'g'ri. Xato matni qaytarilsa oynada ko'rsatiladi */
  onTasdiq: (r: { phone: string; token: string }) => Promise<string | null | void>;
  /** Raqam belgilangan (parol qo'yish) — o'zgartirib bo'lmaydi */
  raqam?: string;
  tugma?: string;
  /** Telefon bosqichi ostidagi qo'shimcha yo'llar (parol, Google…) */
  ostida?: ReactNode;
  /** Raqam boshqa hisobniki: matn o'rniga shu blok chiziladi */
  onBand?: (phone: string) => ReactNode;
  onBosqich?: (b: "telefon" | "kod") => void;
  /** Parol tiklash, FURAM ID/Gmail bilan: raqam o'rniga imzolangan belgi.
   *  `raqam` da esa yulduzchali ko'rinishi turadi (`/api/auth/tiklash`) */
  yashirin?: string;
}) {
  const [tel, setTel] = useState<Telefon>({ phone: raqam ?? "", togri: !!raqam });
  const [boshi, setBoshi] = useState<string | null>(null);
  const [holat, setHolat] = useState<Holat | null>(null);
  const [kod, setKod] = useState("");
  const [devKod, setDevKod] = useState<string | null>(null);
  const [xato, setXato] = useState<string | null>(null);
  const [band, setBand] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rasm, setRasm] = useState<{ id: string; rasm: string } | null>(null);
  const [javob, setJavob] = useState("");
  const [now, setNow] = useState(0);
  const kodRef = useRef<TextInput>(null);
  const auth = HISOBDA.includes(maqsad);

  const saqla = useCallback(
    (h: Holat | null) => {
      setHolat(h);
      yoz(maqsad, h);
    },
    [maqsad],
  );

  useEffect(() => {
    let tirik = true;
    void oqi(maqsad).then((h) => {
      if (tirik && h && (!raqam || h.phone === raqam)) setHolat(h);
    });
    return () => {
      tirik = false;
    };
  }, [maqsad, raqam]);

  const bosqich = holat ? "kod" : "telefon";
  useEffect(() => onBosqich?.(bosqich), [bosqich, onBosqich]);

  /* Qolgan vaqt SOATDAN hisoblanadi: ilova fonda turganda taymer to'xtaydi */
  const kodda = !!holat;
  useEffect(() => {
    if (!kodda) return;
    const yur = () => setNow(Date.now());
    const bosh = setTimeout(yur, 0);
    const id = setInterval(yur, 1000);
    const sub = AppState.addEventListener("change", yur);
    return () => {
      clearTimeout(bosh);
      clearInterval(id);
      sub.remove();
    };
  }, [kodda]);

  /* Telegram 30 soniyada yetkazmasa server kodni SMS bilan yuboradi —
     ekran ham buni aytadi, aks holda odam Telegramda kutib qoladi */
  const kutId = holat?.via === "telegram" ? holat.id : null;
  useEffect(() => {
    if (!kutId) return;
    let n = 0;
    const id = setInterval(async () => {
      if (++n > 15) return clearInterval(id);
      const r = await api<{ via?: Via }>(`/api/auth/send-code?holat=${kutId}`, { auth: false }).catch(() => null);
      if (r?.via !== "sms") return;
      clearInterval(id);
      setHolat((h) => {
        if (!h || h.id !== kutId) return h;
        const y = { ...h, via: "sms" as const };
        yoz(maqsad, y);
        return y;
      });
    }, 5000);
    return () => clearInterval(id);
  }, [kutId, maqsad]);

  async function yangiRasm() {
    setJavob("");
    setRasm(await api<{ id: string; rasm: string }>("/api/auth/captcha", { auth: false }).catch(() => null));
  }

  async function yubor(kanal?: Via) {
    const phone = raqam ?? holat?.phone ?? tel.phone;
    setXato(null);
    setBand(null);
    if (!raqam && !holat && !tel.togri) return setXato(t("apiErr.PHONE_INVALID"));
    setBusy(true);
    try {
      const r = await api<{ id?: string; via?: Via; devCode?: string }>("/api/auth/send-code", {
        method: "POST",
        auth,
        body: {
          ...(yashirin ? { ref: yashirin } : { phone }),
          purpose: maqsad,
          ...(kanal ? { channel: kanal } : {}),
          ...(rasm ? { captchaId: rasm.id, captcha: javob } : {}),
        },
      });
      setRasm(null);
      setKod("");
      setDevKod(r.devCode ?? null);
      saqla({ phone, id: r.id ?? null, via: r.via ?? null, at: Date.now(), kutGacha: Date.now() + 60_000 });
      setTimeout(() => kodRef.current?.focus(), 250);
    } catch (e) {
      const f = e as FuramError;
      if (f.code === "CAPTCHA_REQUIRED" || f.code === "CAPTCHA_WRONG") {
        if (f.code === "CAPTCHA_WRONG") setXato(f.message);
        if (holat) {
          setBoshi(holat.phone);
          saqla(null);
        }
        await yangiRasm();
        return;
      }
      setRasm(null);
      if (f.code === "PHONE_OTHER_ACCOUNT" && onBand) return setBand(phone);
      if (f.code === "KOD_KUT" && holat) saqla({ ...holat, kutGacha: Date.now() + Number(f.data?.kut ?? 60) * 1000 });
      setXato(f.message);
    } finally {
      setBusy(false);
    }
  }

  async function tekshir(qiymat: string) {
    if (!holat || busy) return;
    setXato(null);
    setBusy(true);
    try {
      const r = await api<{ verificationToken: string }>("/api/auth/verify-code", {
        method: "POST",
        auth: false,
        body: { ...(yashirin ? { ref: yashirin } : { phone: holat.phone }), code: qiymat, purpose: maqsad },
      });
      const m = await onTasdiq({ phone: holat.phone, token: r.verificationToken });
      if (m) setXato(m);
      else yoz(maqsad, null);
    } catch (e) {
      const f = e as FuramError;
      setKod("");
      /* Urinishlar tugadi yoki muddat o'tdi — yangi kod kerak */
      if (f.code === "TOO_MANY_ATTEMPTS" || f.code === "EXPIRED") {
        setBoshi(holat.phone);
        saqla(null);
      }
      setXato(f.message);
    } finally {
      setBusy(false);
    }
  }

  if (!holat) {
    return (
      <View style={{ gap: space.md }}>
        {raqam ? (
          <View style={s.qotgan}>
            <Text style={s.qotganMatn}>{raqam}</Text>
          </View>
        ) : (
          <TelefonMaydon key={boshi ?? "yangi"} boshi={boshi} label={t("kirish.telefon")} onChange={setTel} autoFocus />
        )}
        {rasm ? (
          <View style={s.quti}>
            <Text style={s.kuchli}>{t("kirish.rasmSarlavha")}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 8 }}>
              <Image source={{ uri: rasm.rasm }} style={s.rasm} accessibilityLabel={t("kirish.rasmSarlavha")} />
              <Pressable onPress={() => void yangiRasm()} hitSlop={10} accessibilityRole="button">
                <Text style={s.link}>{t("kirish.rasmBoshqa")}</Text>
              </Pressable>
            </View>
            <Field
              value={javob}
              onChangeText={(v) => setJavob(v.slice(0, 8))}
              autoCapitalize="characters"
              autoCorrect={false}
              autoFocus
            />
          </View>
        ) : null}
        {band && onBand ? onBand(band) : xato ? <Text style={s.err}>{xato}</Text> : null}
        <Button
          title={tugma ?? t("kirish.kodOlish")}
          onPress={() => void yubor()}
          loading={busy}
          disabled={!!rasm && javob.trim().length < 4}
        />
        {ostida}
      </View>
    );
  }

  const qoldi = now ? Math.max(0, Math.ceil((holat.kutGacha - now) / 1000)) : 60;
  const boshqa: Via = holat.via === "telegram" ? "sms" : "telegram";
  return (
    <View style={{ gap: space.md }}>
      {holat.via ? (
        <View style={s.ketdi}>
          <Text style={s.ketdiMatn}>
            {holat.via === "telegram" ? `✈️ ${t("kirish.ketdiTelegram")}` : `💬 ${t("kirish.ketdiSms")}`}
          </Text>
        </View>
      ) : null}

      <View style={s.sarlavha}>
        <Text style={s.kuchli}>{t("kirish.kodMaydoni")}</Text>
        {raqam ? null : (
          <Pressable
            onPress={() => {
              setBoshi(holat.phone);
              setXato(null);
              setKod("");
              saqla(null);
            }}
            hitSlop={10}
            accessibilityRole="button"
          >
            <Text style={s.link}>
              {holat.phone} · {t("kirish.ozgartirish")}
            </Text>
          </Pressable>
        )}
      </View>
      <KodMaydon ref={kodRef} qiymat={kod} onOzgar={setKod} onToliq={(v) => void tekshir(v)} disabled={busy} />
      <Text style={s.izoh}>{busy ? t("kirish.tekshirilmoqda") : t("kirish.kodMuddat", { n: 5 })}</Text>
      {devKod ? (
        <Notice tone="info" title={t("mob.ui.devMode")}>
          {t("mob.signUp.devCode", { code: devKod })}
        </Notice>
      ) : null}
      {xato ? <Text style={s.err}>{xato}</Text> : null}

      {holat.via === "telegram" ? (
        <Pressable
          onPress={() => void Linking.openURL(TG_KOD_CHATI)}
          accessibilityRole="link"
          style={({ pressed }) => [s.tg, pressed && { opacity: 0.85 }]}
        >
          <Text style={s.tgMatn}>✈️ {t("kirish.telegramOch")}</Text>
        </Pressable>
      ) : null}

      {qoldi > 0 ? (
        <Text style={[s.izoh, { textAlign: "center" }]}>{t("kirish.qaytaKut", { n: qoldi })}</Text>
      ) : (
        <View style={s.quti}>
          <Text style={[s.kuchli, { textAlign: "center", marginBottom: 8 }]}>{t("kirish.kelmadi")}</Text>
          <View style={{ gap: 8 }}>
            <Button
              variant="secondary"
              title={boshqa === "sms" ? `💬 ${t("kirish.smsBilan")}` : `✈️ ${t("kirish.telegramBilan")}`}
              onPress={() => void yubor(boshqa)}
              disabled={busy}
            />
            <Button
              variant="secondary"
              title={`↻ ${t("kirish.qaytaYubor")}`}
              onPress={() => void yubor(holat.via ?? undefined)}
              disabled={busy}
            />
          </View>
        </View>
      )}
    </View>
  );
}

/** Olti katak — bitta ko'rinmas maydon. Klaviatura SMS kodini o'zi taklif qiladi (§9) */
export function KodMaydon({
  ref,
  qiymat,
  onOzgar,
  onToliq,
  disabled,
}: {
  ref?: React.RefObject<TextInput | null>;
  qiymat: string;
  onOzgar: (v: string) => void;
  onToliq: (v: string) => void;
  disabled?: boolean;
}) {
  const ichki = useRef<TextInput>(null);
  const r = ref ?? ichki;
  return (
    <Pressable onPress={() => r.current?.focus()} style={s.boxes} accessibilityLabel={t("kirish.kodMaydoni")}>
      {Array.from({ length: 6 }, (_, i) => (
        <View key={i} style={[s.box, qiymat.length === i && s.boxActive]}>
          <Text style={s.boxText}>{qiymat[i] ?? ""}</Text>
        </View>
      ))}
      <TextInput
        ref={r}
        value={qiymat}
        onChangeText={(v) => {
          const d = v.replace(/\D/g, "").slice(0, 6);
          onOzgar(d);
          if (d.length === 6) onToliq(d);
        }}
        editable={!disabled}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        style={s.hidden}
      />
    </Pressable>
  );
}

const s = themed(() => ({
  qotgan: { borderRadius: radius.control, backgroundColor: color.muted, paddingHorizontal: 14, paddingVertical: 12 },
  qotganMatn: { fontSize: font.body, fontWeight: "700", color: color.foreground },
  quti: { borderWidth: 1, borderColor: color.border, borderRadius: radius.control, padding: 12 },
  rasm: { width: 160, height: 56, borderRadius: 6, borderWidth: 1, borderColor: color.border, backgroundColor: "#ffffff" },
  kuchli: { fontSize: 13.5, fontWeight: "700", color: color.foreground },
  link: { fontSize: 13, fontWeight: "600", color: color.blue },
  err: { fontSize: 13, color: color.danger },
  izoh: { fontSize: 12.5, color: color.mutedForeground },
  ketdi: { borderWidth: 1, borderColor: color.brand + "40", backgroundColor: color.brand + "0d", borderRadius: radius.control, paddingHorizontal: 12, paddingVertical: 9 },
  ketdiMatn: { fontSize: 13.5, color: color.foreground },
  sarlavha: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 12, rowGap: 2 },
  tg: { height: 46, borderRadius: radius.control, backgroundColor: "#229ED9", alignItems: "center", justifyContent: "center" },
  tgMatn: { fontSize: font.body, fontWeight: "700", color: "#ffffff" },

  boxes: { flexDirection: "row", gap: 8 },
  box: {
    flex: 1,
    height: 58,
    borderRadius: radius.control,
    borderWidth: 1.5,
    borderColor: color.border,
    backgroundColor: color.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  boxActive: { borderWidth: 2, borderColor: color.brand, backgroundColor: color.card },
  boxText: { fontSize: 24, fontWeight: "700", color: color.foreground },
  hidden: { position: "absolute", opacity: 0, height: 1, width: 1 },
}));
