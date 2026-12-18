/**
 * KIRISH — ilovadagi yagona oqim (TZ-1 §10, §12).
 *
 * `/kirish` va `/royxat` shu komponentning o'zi. Webdagi
 * `components/auth/kirish.tsx` bilan bir xil.
 *
 * KIRISHDA BIRINCHI «LOGIN + PAROL» (mijoz so'rovi, 2026-12-18): bitta
 * katakka telefon, FURAM ID yoki Gmail. Ostida «SMS kod bilan» — telefon →
 * kod → ichkarida, raqam yangi bo'lsa shu yerda rol tanlanadi. `/royxat`
 * kod bilan boshlanadi. Google, Apple va Telegram — ikkala bosqichda ham.
 */
import { useEffect, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { AuthShell } from "@/components/AuthShell";
import { Icon } from "@/components/Icon";
import { KodOynasi } from "@/components/KodOynasi";
import { RolePicker, RolTanlangan } from "@/components/RolePicker";
import { SocialButtons } from "@/components/SocialButtons";
import { TelegramKirish, telegramKutilyapti, useTelegramTayyor, type TgJavob } from "@/components/TelegramKirish";
import { Text } from "@/components/Text";
import { Button, Field } from "@/components/ui";
import { api, FuramError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { kirgach, kutBekor, raqamKutilyapti } from "@/lib/kirgach";
import { boshlangichRol, eskiRol, type RoyxatRol } from "@/lib/rollar";
import { kvDel, kvGet, kvSet } from "@/lib/secure-kv";
import { kutilayotganTelegram } from "@/lib/social-auth";
import { color, font, radius, space, themed } from "@/lib/theme";
import { t } from "@/lib/i18n";

type Sessiya = { token?: string; signedOutDevices?: number };
type Tasdiq = { phone: string; token: string };

const YANGI = "furam.kirish.yangi";
/** Tasdiq belgisi 15 daqiqa amal qiladi (`createVerifyToken`) */
const YANGI_MS = 14 * 60_000;

export function KirishOqimi({ maqsad, rol }: { maqsad: "login" | "royxat"; rol?: string }) {
  const router = useRouter();
  const { signIn } = useAuth();
  const telegram = useTelegramTayyor();
  /* Yangi odamda parol yo'q — ro'yxat kod bilan boshlanadi */
  const boshQadam = maqsad === "royxat" ? "kod" : "parol";
  const [qadam, setQadam] = useState<"kod" | "parol" | "telegram">(boshQadam);
  const [bosqich, setBosqich] = useState<"telefon" | "kod">("telefon");
  const [yangi, setYangiHolat] = useState<Tasdiq | null>(null);
  const [xato, setXato] = useState<string | null>(null);
  /* Mehmon «Raqamni ko'rish» ni bosib kelgan (§12) */
  const [raqamUchun] = useState(raqamKutilyapti);

  function setYangi(m: Tasdiq | null) {
    setYangiHolat(m);
    void (m ? kvSet(YANGI, JSON.stringify({ m, at: Date.now() })) : kvDel(YANGI)).catch(() => null);
  }

  /* Kod tasdiqlangan, forma to'ldirilayotganda ilova o'chib yonsa — raqam
     qayta so'ralmaydi. Telegramdan qaytganda ham o'sha bosqich (§9) */
  useEffect(() => {
    void (async () => {
      const s = JSON.parse((await kvGet(YANGI).catch(() => null)) ?? "null") as { m: Tasdiq; at: number } | null;
      if (s && Date.now() - s.at < YANGI_MS) setYangiHolat(s.m);
      else if (await telegramKutilyapti()) setQadam("telegram");
      /* Kod yuborilgan-u, ilova qayta ochilgan — kod oynasiga qaytiladi */
      else if (await kvGet(`furam.kod.${raqamKutilyapti() ? "reveal" : maqsad}`).catch(() => null)) setQadam("kod");
    })().catch(() => null);
  }, [maqsad]);

  async function kirdi(j: Sessiya): Promise<string | null> {
    if (!j.token) return t("mob.signUp.noSession");
    setYangi(null);
    await signIn(j.token);
    /* Bitta hisobda ko'pi bilan ikki qurilma: eng eskisi chiqarilganini
       hozir kirgan odam bilib qoladi. Kirishni to'smaydi */
    if (j.signedOutDevices && j.signedOutDevices > 0) {
      Alert.alert(t("mob.signIn.deviceLimitTitle"), t("mob.signIn.deviceLimitBody", { n: j.signedOutDevices }));
    }
    kirgach();
    return null;
  }

  function orqaga() {
    setXato(null);
    if (yangi) return setYangi(null);
    if (qadam !== boshQadam) return setQadam(boshQadam);
    kutBekor();
    if (router.canGoBack()) router.back();
    else router.replace("/tanishtiruv");
  }

  const sarlavha = yangi
    ? t("kirish.yangiSarlavha")
    : raqamUchun
      ? t("kirish.modalSarlavha")
      : maqsad === "royxat"
        ? t("kirish.royxatSarlavha")
        : t("kirish.sarlavha");
  const izoh = yangi
    ? t("kirish.yangiIzoh")
    : raqamUchun
      ? t("kirish.modalIzoh")
      : qadam === "parol"
        ? t("kirish.izohLogin")
        : t("kirish.izoh");

  const qoshimcha = (
    <>
      <View style={s.yokiQator}>
        <View style={s.chiziq} />
        <Text style={s.yoki}>{t("kirish.yoki")}</Text>
        <View style={s.chiziq} />
      </View>
      {/* Apple 4.8: Apple tugmasi Google bilan teng va undan oldin */}
      <SocialButtons role={rol} />
      {telegram ? (
        <Pressable
          onPress={() => setQadam("telegram")}
          accessibilityRole="button"
          style={({ pressed }) => [s.qator, pressed && { backgroundColor: color.muted }]}
        >
          <Text style={s.qatorMatn}>✈️  {t("kirish.telegramKirish")}</Text>
        </Pressable>
      ) : null}
    </>
  );

  return (
    <AuthShell
      title={sarlavha}
      subtitle={izoh}
      compact={!!yangi || bosqich === "kod"}
      onBack={orqaga}
    >
      {yangi ? (
        <YangiHisob
          tasdiq={yangi}
          rol={rol}
          onTayyor={kirdi}
          onEskirdi={() => {
            setYangi(null);
            setXato(t("apiErr.EXPIRED"));
          }}
        />
      ) : qadam === "telegram" ? (
        <TelegramKirish
          onOrqaga={() => setQadam(boshQadam)}
          onTayyor={async (j: TgJavob) => {
            if (!j.yangi) return void (await kirdi(j));
            kutilayotganTelegram(j.kutilayotgan ?? "");
            setQadam(boshQadam);
            router.push({ pathname: "/ijtimoiy-royxat", params: rol ? { role: rol } : {} });
          }}
        />
      ) : qadam === "parol" ? (
        <View style={{ gap: space.md }}>
          <ParolKirish onKirdi={kirdi} onKod={() => setQadam("kod")} />
          {xato ? <Text style={s.err}>{xato}</Text> : null}
          {qoshimcha}
        </View>
      ) : (
        <>
          <KodOynasi
            maqsad={raqamUchun ? "reveal" : maqsad}
            onBosqich={setBosqich}
            onTasdiq={async ({ phone, token }) => {
              const j = await api<Sessiya & { yangi?: boolean }>("/api/auth/kod-kirish", {
                method: "POST",
                auth: false,
                body: { phone, verificationToken: token },
              });
              if (!j.yangi) return kirdi(j);
              setYangi({ phone, token });
            }}
          />
          {bosqich === "telefon" ? (
            <View style={{ marginTop: space.md, gap: space.md }}>
              {xato ? <Text style={s.err}>{xato}</Text> : null}
              <Pressable onPress={() => setQadam("parol")} hitSlop={10} accessibilityRole="button" style={s.markaz}>
                <Text style={s.link}>{t("kirish.parolBilan")}</Text>
              </Pressable>
              {qoshimcha}
            </View>
          ) : null}
        </>
      )}
    </AuthShell>
  );
}

/** Yangi raqam: ism, rol, ixtiyoriy parol, oferta */
function YangiHisob({
  tasdiq,
  rol: rolParam,
  onTayyor,
  onEskirdi,
}: {
  tasdiq: Tasdiq;
  rol?: string;
  onTayyor: (j: Sessiya) => Promise<string | null>;
  onEskirdi: () => void;
}) {
  const router = useRouter();
  /* Oldindan tanlanmagan bo'lsa STANDART QIYMAT QO'YILMAYDI: odamlar
     birinchi tanish so'zni tanlab o'tib ketardi (TZ-04) */
  const preset = boshlangichRol(rolParam);
  const [rol, setRol] = useState<RoyxatRol | null>(preset);
  const [tanlovOchiq, setTanlovOchiq] = useState(!preset);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function yubor() {
    if (!rol) return;
    if (password && password.length < 6) return setErr(t("kirish.parolQisqa"));
    setErr(null);
    setBusy(true);
    try {
      const j = await api<Sessiya>("/api/auth/register", {
        method: "POST",
        auth: false,
        body: {
          phone: tasdiq.phone,
          verificationToken: tasdiq.token,
          firstName: firstName.trim(),
          lastName: lastName.trim() || undefined,
          password: password || undefined,
          role: eskiRol(rol),
          roleKey: rol,
          ownerFuramId: rol === "DRIVER" && Number(ownerId) > 0 ? Number(ownerId) : undefined,
          acceptOffer: true,
        },
      });
      setErr(await onTayyor(j));
    } catch (e) {
      const f = e as FuramError;
      if (f.code === "PHONE_NOT_VERIFIED" || f.code === "EXPIRED") onEskirdi();
      else setErr(f.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space.lg }}>
      <View>
        {rol && !tanlovOchiq ? (
          <>
            <Text style={s.label}>{t("mob.signUp.whoAreYou")}</Text>
            <RolTanlangan rol={rol} onChange={() => setTanlovOchiq(true)} />
          </>
        ) : (
          <RolePicker value={rol} onChange={setRol} />
        )}
      </View>
      {rol === "DRIVER" ? (
        <Field
          label={t("googleAuth.ownerId")}
          placeholder="10005"
          keyboardType="number-pad"
          value={ownerId}
          onChangeText={(v) => setOwnerId(v.replace(/\D/g, "").slice(0, 9))}
        />
      ) : null}
      <Field label={t("mob.profile.firstName")} value={firstName} onChangeText={setFirstName} autoComplete="given-name" />
      <Field
        label={t("mob.profile.lastName")}
        hint={t("mob.common.optional")}
        value={lastName}
        onChangeText={setLastName}
        autoComplete="family-name"
      />
      <View>
        <ParolMaydon label={t("kirish.parolIxtiyoriy")} value={password} onChange={setPassword} yangi />
        <Text style={s.izoh}>{t("kirish.parolIzoh")}</Text>
      </View>

      <Pressable
        onPress={() => setAgreed((v) => !v)}
        style={s.offer}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
      >
        <View style={[s.check, agreed && s.checkOn]}>
          {agreed ? (
            <Svg width={13} height={13} viewBox="0 0 24 24">
              <Path d="M20 6 9 17l-5-5" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          ) : null}
        </View>
        <Text style={s.offerText}>
          {t("mob.signUp.agreePre")}{" "}
          <Text style={s.link} onPress={() => router.push("/huquqiy")}>
            {t("mob.signUp.offer")}
          </Text>{" "}
          {t("mob.signUp.agreeAnd")}{" "}
          <Text style={s.link} onPress={() => router.push("/huquqiy")}>
            {t("mob.signUp.privacy")}
          </Text>{" "}
          {t("mob.signUp.agreePost")}
        </Text>
      </Pressable>

      {err ? <Text style={s.err}>{err}</Text> : null}
      <Button
        title={t("kirish.hisobOch")}
        onPress={() => void yubor()}
        loading={busy}
        disabled={!rol || !agreed || firstName.trim().length < 2}
      />
      {!agreed ? <Text style={[s.izoh, { textAlign: "center" }]}>{t("mob.signUp.offerRequired")}</Text> : null}
    </View>
  );
}

/**
 * LOGIN + PAROL. Bitta katak: telefon, FURAM ID yoki Gmail — qaysi biri
 * ekanini server aniqlaydi (`login-aniqla.ts`). Oxirgi yozilgani eslab
 * qolinadi: keyingi safar faqat parol yoziladi.
 */
const OXIRGI_LOGIN = "furam.login";

function ParolKirish({ onKirdi, onKod }: { onKirdi: (j: Sessiya) => Promise<string | null>; onKod: () => void }) {
  const router = useRouter();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [xato, setXato] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void kvGet(OXIRGI_LOGIN)
      .then((v) => {
        if (v) setLogin((x) => x || v);
      })
      .catch(() => null);
  }, []);

  async function yubor() {
    setXato(null);
    const l = login.trim();
    if (!l) return setXato(t("apiErr.LOGIN_NOTOGRI"));
    setBusy(true);
    try {
      const j = await api<Sessiya>("/api/auth/login", {
        method: "POST",
        auth: false,
        body: { login: l, password },
      });
      void kvSet(OXIRGI_LOGIN, l).catch(() => null);
      setXato(await onKirdi(j));
    } catch (e) {
      setXato((e as FuramError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space.md }}>
      <View>
        <Field
          label={t("kirish.login")}
          placeholder={t("kirish.loginJoy")}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          value={login}
          onChangeText={(v) => setLogin(v.slice(0, 120))}
        />
        <Text style={s.izoh}>{t("kirish.loginIzoh")}</Text>
      </View>
      <ParolMaydon label={t("kirish.parol")} value={password} onChange={setPassword} />
      <Pressable onPress={() => router.push("/parol")} hitSlop={10} accessibilityRole="button" style={{ alignSelf: "flex-end" }}>
        <Text style={s.link}>{t("kirish.parolUnutdim")}</Text>
      </Pressable>
      {xato ? <Text style={s.err}>{xato}</Text> : null}
      <Button title={t("kirish.kir")} onPress={() => void yubor()} loading={busy} disabled={!password || !login.trim()} />
      <Button variant="secondary" title={t("kirish.smsKodBilan")} onPress={onKod} />
    </View>
  );
}

/** Parol maydoni, ko'z belgisi bilan */
export function ParolMaydon({
  label,
  value,
  onChange,
  yangi,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  yangi?: boolean;
}) {
  const [ochiq, setOchiq] = useState(false);
  return (
    <Field
      label={label}
      secureTextEntry={!ochiq}
      autoCapitalize="none"
      autoComplete={yangi ? "new-password" : "current-password"}
      textContentType={yangi ? "newPassword" : "password"}
      value={value}
      onChangeText={onChange}
      right={
        <Pressable onPress={() => setOchiq((v) => !v)} hitSlop={12} accessibilityRole="button">
          <Icon name={ochiq ? "eye-off" : "eye"} size={20} stroke={color.mutedForeground} />
        </Pressable>
      }
    />
  );
}

const s = themed(() => ({
  label: { fontSize: font.caption, fontWeight: "500", color: color.foreground, marginBottom: 6 },
  izoh: { fontSize: 12, color: color.mutedForeground, marginTop: 4 },
  err: { fontSize: 13, color: color.danger },
  link: { fontSize: 14, fontWeight: "600", color: color.blue },
  markaz: { alignSelf: "center", paddingVertical: 4 },

  yokiQator: { flexDirection: "row", alignItems: "center", gap: 10 },
  chiziq: { flex: 1, height: 1, backgroundColor: color.border },
  yoki: { fontSize: 12, color: color.mutedForeground },
  qator: {
    minHeight: 48,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: color.border,
    alignItems: "center",
    justifyContent: "center",
  },
  qatorMatn: { fontSize: font.body, fontWeight: "600", color: color.foreground },

  offer: { flexDirection: "row", gap: 11, alignItems: "flex-start" },
  check: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: color.iconFaint,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkOn: { backgroundColor: color.brand, borderColor: color.brand },
  offerText: { flex: 1, fontSize: 13, color: color.foreground, lineHeight: 20 },
}));
