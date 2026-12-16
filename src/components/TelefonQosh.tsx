/**
 * Telefonsiz hisobga (Google, Apple, Telegram) raqam qo'shish — TZ-1 §1.
 *
 * Uch qadam: raqam + kod → saqlash → «Parol qo'yish (ixtiyoriy)». Raqam boshqa
 * hisobniki bo'lsa — o'sha hisobga kod bilan o'tish taklif qilinadi, Google
 * unga o'zi ulanadi (`/api/auth/google-kochir`).
 *
 * Ikki joyda ishlaydi: majburiy oyna (`TelefonDevor.tsx`) va profil sahifasi.
 */
import { useState } from "react";
import { Pressable, View } from "react-native";
import { KodOynasi } from "@/components/KodOynasi";
import { ParolMaydon } from "@/components/KirishOqimi";
import { Text } from "@/components/Text";
import { Button } from "@/components/ui";
import { api, FuramError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { color, radius, space, themed } from "@/lib/theme";
import { t } from "@/lib/i18n";

export function TelefonQosh({ onTayyor, onBoshqaHisob }: { onTayyor: () => void | Promise<void>; onBoshqaHisob?: () => void }) {
  const { signIn } = useAuth();
  const [birlash, setBirlash] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);

  if (token) {
    return (
      <View style={{ gap: space.md }}>
        <Text style={s.sarlavha}>{t("kirish.parolIxtiyoriy")}</Text>
        <Text style={s.izoh}>{t("kirish.parolTaklif")}</Text>
        <ParolQoy token={token} onTayyor={onTayyor} keyinroq />
      </View>
    );
  }

  if (birlash) {
    return (
      <View style={{ gap: space.md }}>
        <Text style={s.izoh}>{t("kirish.birlashIzoh", { phone: birlash })}</Text>
        <KodOynasi
          key="birlash"
          maqsad="birlash"
          raqam={birlash}
          onTasdiq={async (r) => {
            const j = await api<{ token?: string }>("/api/auth/google-kochir", {
              method: "POST",
              body: { phone: r.phone, verificationToken: r.token },
            });
            if (!j.token) return t("mob.signUp.noSession");
            await signIn(j.token);
            onBoshqaHisob?.();
          }}
        />
        <Pressable onPress={() => setBirlash(null)} hitSlop={10} accessibilityRole="button" style={{ alignSelf: "center" }}>
          <Text style={s.link}>← {t("kirish.boshqaRaqam")}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KodOynasi
      key="telefon"
      maqsad="telefon"
      onBand={(phone) => (
        <View style={s.band}>
          <Text style={s.bandSarlavha}>{t("kirish.raqamBand")}</Text>
          <Text style={s.izoh}>{t("kirish.raqamBandIzoh")}</Text>
          <View style={{ marginTop: 8 }}>
            <Button variant="secondary" title={t("kirish.shuHisobga")} onPress={() => setBirlash(phone)} />
          </View>
        </View>
      )}
      onTasdiq={async (r) => {
        await api("/api/profile/phone", { method: "POST", body: { phone: r.phone, verificationToken: r.token } });
        /* Parol allaqachon bo'lsa qayta so'ralmaydi */
        const u = await api<{ usullar: { tur: string }[] }>("/api/profile/kirish-usullari").catch(() => null);
        if (u?.usullar.some((x) => x.tur === "PASSWORD")) await onTayyor();
        else setToken(r.token);
      }}
    />
  );
}

/** Parolsiz hisobga parol: joriy parol emas, telefon kodi isbotlaydi (§11) */
export function ParolQoy({ token, onTayyor, keyinroq }: { token: string; onTayyor: () => void | Promise<void>; keyinroq?: boolean }) {
  const [parol, setParol] = useState("");
  const [xato, setXato] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function saqla() {
    if (parol.length < 6) return setXato(t("kirish.parolQisqa"));
    setBusy(true);
    setXato(null);
    try {
      await api("/api/profile/password", { method: "POST", body: { newPassword: parol, verificationToken: token } });
      await onTayyor();
    } catch (e) {
      setXato((e as FuramError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space.md }}>
      <ParolMaydon label={t("kirish.parol")} value={parol} onChange={setParol} yangi />
      {xato ? <Text style={s.err}>{xato}</Text> : null}
      <Button title={t("kirish.parolSaqla")} onPress={() => void saqla()} loading={busy} disabled={!parol} />
      {keyinroq ? <Button variant="ghost" title={t("kirish.keyinroq")} onPress={() => void onTayyor()} disabled={busy} /> : null}
    </View>
  );
}

const s = themed(() => ({
  sarlavha: { fontSize: 16, fontWeight: "700", color: color.foreground },
  izoh: { fontSize: 13, color: color.mutedForeground, lineHeight: 19 },
  link: { fontSize: 14, fontWeight: "600", color: color.blue },
  err: { fontSize: 13, color: color.danger },
  band: { borderWidth: 1, borderColor: color.danger + "4d", backgroundColor: color.danger + "0d", borderRadius: radius.control, padding: 12 },
  bandSarlavha: { fontSize: 13.5, fontWeight: "700", color: color.danger, marginBottom: 3 },
}));
