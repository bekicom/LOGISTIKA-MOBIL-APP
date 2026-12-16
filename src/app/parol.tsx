/**
 * A7 — parolni tiklash: telefon → kod → yangi parol.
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
import { Button } from "@/components/ui";
import { api, FuramError } from "@/lib/api";
import { t } from "@/lib/i18n";
import { color, radius, space, themed } from "@/lib/theme";

export default function Parol() {
  const router = useRouter();
  const [tasdiq, setTasdiq] = useState<{ phone: string; token: string } | null>(null);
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
        body: { phone: tasdiq.phone, newPassword: password, verificationToken: tasdiq.token },
      });
      setDone(true);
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
      subtitle={tasdiq ? t("mob.reset.newHint") : t("mob.reset.phoneHint")}
      compact
      onBack={() => (tasdiq ? setTasdiq(null) : router.canGoBack() ? router.back() : router.replace("/kirish"))}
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
      ) : (
        <KodOynasi maqsad="reset" onTasdiq={async (r) => setTasdiq(r)} />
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
