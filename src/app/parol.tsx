/**
 * A7 — parolni tiklash: login → kod → yangi parol.
 *
 * LOGIN — telefon, FURAM ID yoki Gmail dan biri (mijoz so'rovi, 2026-12-18),
 * webdagi `forgot-password/reset-form.tsx` bilan bir xil. FURAM ID/Gmail
 * yozilganda kod hisobdagi raqamga ketadi, raqam esa yulduzchali turadi.
 *
 * Kod — umumiy oynadan (`KodOynasi`, TZ-1 §3). Raqam bazada yo'qligi
 * AYTILMAYDI: javob har doim bir xil (raqam terib chiqishga qarshi).
 *
 * TIKLASHDAN KEYIN BARCHA SESSIYALAR YOPILADI (server shunday qiladi):
 * parolni kimdir o'g'irlagan bo'lsa, uning ochiq seansi qolib ketmasin.
 */
import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { AuthShell } from "@/components/AuthShell";
import { KodOynasi } from "@/components/KodOynasi";
import { ParolMaydon } from "@/components/KirishOqimi";
import { Text } from "@/components/Text";
import { Button, Field } from "@/components/ui";
import { api, FuramError } from "@/lib/api";
import { t } from "@/lib/i18n";
import { color, radius, space, themed } from "@/lib/theme";

type Kim =
  | { tur: "telefon"; phone: string }
  | { tur: "kod"; ref: string; niqob: string }
  | { tur: "google" }
  | { tur: "yoq" };

export default function Parol() {
  const router = useRouter();
  const [tasdiq, setTasdiq] = useState<{ phone: string; token: string } | null>(null);
  const [login, setLogin] = useState("");
  const [kim, setKim] = useState<Kim | null>(null);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function save() {
    if (!tasdiq) return;
    if (password.length < 6) return setErr(t("kirish.parolQisqa"));
    if (password !== again) return setErr(t("mob.reset.mismatch"));
    setErr(null);
    setBusy(true);
    try {
      await api("/api/auth/reset-password", {
        method: "POST",
        auth: false,
        /* FURAM ID/Gmail bilan kelganda raqam yo'q — server tokendan oladi */
        body: { ...(tasdiq.phone ? { phone: tasdiq.phone } : {}), newPassword: password, verificationToken: tasdiq.token },
      });
      setDone(true);
    } catch (e) {
      setErr((e as FuramError).message);
    } finally {
      setBusy(false);
    }
  }

  async function aniqla() {
    setErr(null);
    setBusy(true);
    try {
      setKim(await api<Kim>("/api/auth/tiklash", { method: "POST", auth: false, body: { login: login.trim() } }));
    } catch (e) {
      setErr((e as FuramError).message);
    } finally {
      setBusy(false);
    }
  }

  /* Tugadi — «orqaga» yo'li yopiladi: eski parol endi ishlamaydi */
  if (done) {
    return (
      <AuthShell title={t("mob.reset.doneTitle")} compact>
        <View style={s.doneWrap}>
          <View style={s.doneIcon}>
            <Text style={s.doneTick}>✓</Text>
          </View>
          <Text style={s.doneText}>{t("mob.reset.doneText")}</Text>
          <View style={{ alignSelf: "stretch", marginTop: space.xxl }}>
            <Button title={t("mob.reset.toSignIn")} onPress={() => router.replace("/kirish")} />
          </View>
        </View>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t("mob.reset.title")}
      subtitle={tasdiq ? t("mob.reset.newHint") : kim ? undefined : t("pgForgotPassword.loginHint")}
      compact
      onBack={() =>
        tasdiq ? setTasdiq(null) : kim ? setKim(null) : router.canGoBack() ? router.back() : router.replace("/kirish")
      }
    >
      {tasdiq ? (
        <View style={{ gap: space.md }}>
          <ParolMaydon label={t("mob.reset.newLabel")} value={password} onChange={setPassword} yangi />
          <ParolMaydon label={t("mob.reset.againLabel")} value={again} onChange={setAgain} yangi />
          {/* Sessiyalar yopilishi OLDINDAN aytiladi, keyin emas */}
          <View style={s.notice}>
            <Text style={s.noticeText}>{t("mob.reset.sessionsNote")}</Text>
          </View>
          {err ? <Text style={s.err}>{err}</Text> : null}
          <Button title={t("mob.reset.save")} onPress={() => void save()} loading={busy} disabled={!password || !again} />
        </View>
      ) : !kim ? (
        <View style={{ gap: space.md }}>
          <Field
            label={t("kirish.login")}
            placeholder={t("kirish.loginJoy")}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            value={login}
            onChangeText={(v) => setLogin(v.slice(0, 120))}
          />
          {err ? <Text style={s.err}>{err}</Text> : null}
          <Button title={t("pgForgotPassword.davom")} onPress={() => void aniqla()} loading={busy} disabled={!login.trim()} />
        </View>
      ) : kim.tur === "google" || kim.tur === "yoq" ? (
        <View style={{ gap: space.md }}>
          <View style={s.notice}>
            <Text style={s.noticeText}>{kim.tur === "google" ? t("pgForgotPassword.faqatGoogle") : t("pgForgotPassword.raqamYoq")}</Text>
          </View>
          {kim.tur === "google" ? <Button title={t("mob.reset.toSignIn")} onPress={() => router.replace("/kirish")} /> : null}
          <Button variant="secondary" title={t("pgForgotPassword.boshqaLogin")} onPress={() => setKim(null)} />
        </View>
      ) : (
        <View style={{ gap: space.md }}>
          {kim.tur === "kod" ? <Text style={s.noticeText}>{t("pgForgotPassword.kodKetadi")}</Text> : null}
          <KodOynasi
            key={kim.tur === "kod" ? kim.ref : kim.phone}
            maqsad="reset"
            raqam={kim.tur === "kod" ? kim.niqob : kim.phone}
            yashirin={kim.tur === "kod" ? kim.ref : undefined}
            onTasdiq={async (r) => setTasdiq(kim.tur === "kod" ? { phone: "", token: r.token } : r)}
          />
        </View>
      )}
    </AuthShell>
  );
}

const s = themed(() => ({
  err: { fontSize: 13, color: color.danger },
  notice: { backgroundColor: color.muted, borderRadius: radius.control, padding: 12 },
  noticeText: { fontSize: 12.5, color: color.mutedForeground, lineHeight: 18 },
  doneWrap: { alignItems: "center", paddingVertical: space.lg },
  doneIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: color.success + "1f",
    alignItems: "center",
    justifyContent: "center",
  },
  doneTick: { fontSize: 30, fontWeight: "800", color: color.success },
  doneText: { fontSize: 14, color: color.mutedForeground, textAlign: "center", marginTop: space.md, lineHeight: 21 },
}));
