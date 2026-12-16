/**
 * Profil → «Kirish usullari» (TZ-1 §11, §13): bitta hisob, bir nechta kirish
 * yo'li. Webdagi `/profile/kirish` ning o'zi: telefon, parol, Google, Telegram.
 */
import { useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { KodOynasi } from "@/components/KodOynasi";
import { ParolQoy } from "@/components/TelefonQosh";
import { AppleLogo, GoogleG } from "@/components/SocialButtons";
import { Sheet } from "@/components/Sheet";
import { TelegramKirish } from "@/components/TelegramKirish";
import { Text } from "@/components/Text";
import { ErrorBox, Skeleton } from "@/components/state";
import { Button, Header } from "@/components/ui";
import { api, FuramError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { googleUla } from "@/lib/social-auth";
import { color, radius, space, themed } from "@/lib/theme";
import { useApi } from "@/lib/use-api";
import { t } from "@/lib/i18n";

type Tur = "PHONE" | "PASSWORD" | "GOOGLE" | "TELEGRAM" | "APPLE";
type Javob = { usullar: { tur: Tur; yorliq: string | null }[]; google: boolean; telegram: boolean };

export default function KirishUsullari() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, refresh } = useAuth();
  const { data, loading, error, reload } = useApi<Javob>("/api/profile/kirish-usullari");
  const [oyna, setOyna] = useState<"raqam" | "parol" | "telegram" | null>(null);
  const [xabar, setXabar] = useState<{ matn: string; xato?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const bor = (x: Tur) => data?.usullar.find((u) => u.tur === x);

  function tayyor(matn: string) {
    setOyna(null);
    setXabar({ matn });
    void reload();
  }

  async function ulaGoogle() {
    setXabar(null);
    setBusy(true);
    const r = await googleUla();
    setBusy(false);
    if (r.tur === "ulandi") tayyor(t("kirish.ulandi", { nom: "Google" }));
    else if (r.tur === "xato") setXabar({ matn: r.matn, xato: true });
  }

  function uz(tur: "GOOGLE" | "TELEGRAM") {
    const nom = tur === "GOOGLE" ? "Google" : "Telegram";
    setXabar(null);
    Alert.alert(t("kirish.uzSavol", { nom }), t("kirish.uzIzoh"), [
      { text: t("kirish.bekor"), style: "cancel" },
      {
        text: t("kirish.uz"),
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          try {
            await api(`/api/profile/kirish-usullari?tur=${tur}`, { method: "DELETE" });
            tayyor(t("kirish.uzildi", { nom }));
          } catch (e) {
            setXabar({ matn: (e as FuramError).message, xato: true });
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  }

  const qator = (belgi: React.ReactNode, nom: string, holat: string, amal: string | null, bos?: () => void) => (
    <View style={s.qator} key={nom}>
      <View style={s.belgi}>{belgi}</View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.nom}>{nom}</Text>
        <Text style={s.holat} numberOfLines={1}>
          {holat}
        </Text>
      </View>
      {amal ? (
        <Pressable onPress={bos} disabled={busy} hitSlop={12} accessibilityRole="button" accessibilityLabel={`${nom}: ${amal}`}>
          <Text style={[s.amal, busy && { opacity: 0.5 }]}>{amal}</Text>
        </Pressable>
      ) : null}
    </View>
  );
  const holati = (x: Tur) => bor(x)?.yorliq ?? (bor(x) ? t("kirish.ulangan") : t("kirish.ulanmagan"));

  return (
    <View style={s.root}>
      <Header title={t("kirish.usullar")} />
      <ScrollView contentContainerStyle={[s.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        <Text style={s.izoh}>{t("kirish.usullarIzoh")}</Text>
        {xabar ? (
          <View style={[s.xabar, { backgroundColor: (xabar.xato ? color.danger : color.success) + "1a" }]}>
            <Text style={{ fontSize: 13.5, fontWeight: "600", color: xabar.xato ? color.danger : color.successText }}>{xabar.matn}</Text>
          </View>
        ) : null}
        {loading && !data ? <Skeleton rows={4} /> : null}
        {error && !data ? <ErrorBox message={error} onRetry={reload} /> : null}
        {data ? (
          <View style={s.karta}>
            {qator(<Text>📱</Text>, t("kirish.telefon"), user?.phone ?? t("kirish.ulanmagan"), user?.phone ? t("kirish.ozgartir") : t("kirish.qoy"), () => {
              setXabar(null);
              if (user?.phone) setOyna("raqam");
              else router.push("/profil/telefon");
            })}
            {qator(
              <Text>🔒</Text>,
              t("kirish.parol"),
              bor("PASSWORD") ? t("kirish.qoyilgan") : t("kirish.qoyilmagan"),
              bor("PASSWORD") ? t("kirish.ozgartir") : t("kirish.qoy"),
              () => {
                setXabar(null);
                if (bor("PASSWORD")) router.push("/profil/parol");
                else if (user?.phone) setOyna("parol");
                else router.push("/profil/telefon");
              },
            )}
            {data.google || bor("GOOGLE")
              ? qator(<GoogleG size={18} />, "Google", holati("GOOGLE"), bor("GOOGLE") ? t("kirish.uz") : t("kirish.ula"), () =>
                  bor("GOOGLE") ? uz("GOOGLE") : void ulaGoogle(),
                )
              : null}
            {data.telegram || bor("TELEGRAM")
              ? qator(<Text>✈️</Text>, "Telegram", holati("TELEGRAM"), bor("TELEGRAM") ? t("kirish.uz") : t("kirish.ula"), () => {
                  setXabar(null);
                  if (bor("TELEGRAM")) uz("TELEGRAM");
                  else setOyna("telegram");
                })
              : null}
            {bor("APPLE") ? qator(<AppleLogo size={18} fill={color.foreground} />, "Apple", holati("APPLE"), null) : null}
          </View>
        ) : null}
      </ScrollView>

      <Sheet open={oyna === "raqam"} onClose={() => setOyna(null)} title={t("kirish.raqamAlmash")}>
        <RaqamAlmash
          onTayyor={async (n) => {
            await refresh();
            tayyor(n > 0 ? t("kirish.almashdiN", { n }) : t("kirish.almashdi"));
          }}
        />
      </Sheet>
      <Sheet open={oyna === "parol"} onClose={() => setOyna(null)} title={t("kirish.parolQoyish")}>
        {user?.phone ? <ParolOynasi phone={user.phone} onTayyor={() => tayyor(t("kirish.parolSaqlandi"))} /> : null}
      </Sheet>
      <Sheet open={oyna === "telegram"} onClose={() => setOyna(null)} title={t("kirish.telegramUla")}>
        {oyna === "telegram" ? (
          <TelegramKirish ulash onTayyor={() => tayyor(t("kirish.ulandi", { nom: "Telegram" }))} onOrqaga={() => setOyna(null)} />
        ) : null}
      </Sheet>
    </View>
  );
}

/** Yangi raqam → kod → «e'lonlarda ham almashsinmi?» (§13) */
function RaqamAlmash({ onTayyor }: { onTayyor: (elonlar: number) => void | Promise<void> }) {
  const [tasdiq, setTasdiq] = useState<{ phone: string; token: string } | null>(null);
  const [xato, setXato] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function almash(elonlarda: boolean) {
    if (!tasdiq) return;
    setBusy(true);
    setXato(null);
    try {
      const r = await api<{ elonlar?: number }>("/api/profile/phone/almashtirish", {
        method: "POST",
        body: { phone: tasdiq.phone, verificationToken: tasdiq.token, elonlarda },
      });
      await onTayyor(r.elonlar ?? 0);
    } catch (e) {
      setXato((e as FuramError).message);
    } finally {
      setBusy(false);
    }
  }

  if (!tasdiq) {
    return (
      <View style={{ gap: space.md }}>
        <Text style={s.izoh}>{t("kirish.raqamAlmashIzoh")}</Text>
        <KodOynasi maqsad="change" onTasdiq={async (r) => setTasdiq(r)} />
      </View>
    );
  }
  return (
    <View style={{ gap: space.md }}>
      <Text style={s.savol}>{t("kirish.elonlardaSavol", { phone: tasdiq.phone })}</Text>
      {xato ? <Text style={s.err}>{xato}</Text> : null}
      <Button title={t("kirish.haHammasida")} onPress={() => void almash(true)} loading={busy} />
      <Button variant="secondary" title={t("kirish.yoq")} onPress={() => void almash(false)} disabled={busy} />
    </View>
  );
}

function ParolOynasi({ phone, onTayyor }: { phone: string; onTayyor: () => void }) {
  const [token, setToken] = useState<string | null>(null);
  return (
    <View style={{ gap: space.md }}>
      <Text style={s.izoh}>{token ? t("kirish.parolTaklif") : t("kirish.parolKodIzoh")}</Text>
      {token ? (
        <ParolQoy token={token} onTayyor={onTayyor} />
      ) : (
        <KodOynasi maqsad="parol" raqam={phone} onTasdiq={async (r) => setToken(r.token)} />
      )}
    </View>
  );
}

const s = themed(() => ({
  root: { flex: 1, backgroundColor: color.background },
  scroll: { padding: space.lg, gap: space.md },
  izoh: { fontSize: 13.5, color: color.mutedForeground, lineHeight: 19 },
  savol: { fontSize: 14.5, color: color.foreground, lineHeight: 21 },
  err: { fontSize: 13, color: color.danger },
  xabar: { borderRadius: radius.control, paddingHorizontal: 12, paddingVertical: 10 },
  karta: { backgroundColor: color.card, borderRadius: radius.card, borderWidth: 1, borderColor: color.border, paddingHorizontal: 14 },
  qator: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: color.border },
  belgi: { width: 36, height: 36, borderRadius: 10, backgroundColor: color.muted, alignItems: "center", justifyContent: "center" },
  nom: { fontSize: 14.5, fontWeight: "700", color: color.foreground },
  holat: { fontSize: 12.5, color: color.mutedForeground, marginTop: 1 },
  amal: { fontSize: 14, fontWeight: "700", color: color.brandText },
}));
