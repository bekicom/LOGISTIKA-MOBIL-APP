/**
 * Ochiq manbadan olingan e'lon qismlari (TZ-2 §8, §11, §12) — webdagi
 * `components/mening-elonim.tsx` bilan bir xil.
 *
 * Manba tarmog'i va guruh nomi HECH QAYERDA yozilmaydi: server ham bermaydi.
 */
import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, View } from "react-native";
import { useFocusEffect, usePathname, useRouter } from "expo-router";
import { Text } from "@/components/Text";
import { Sheet } from "@/components/Sheet";
import { KodMaydon } from "@/components/KodOynasi";
import { Button, Field, Notice } from "@/components/ui";
import { xabarcha } from "@/components/Xabarcha";
import { api, FuramError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { kutilganmi, raqamKut } from "@/lib/kirgach";
import { color, radius, space, themed } from "@/lib/theme";
import { t } from "@/lib/i18n";

export type EgaTuri = "load" | "truck" | "ride" | "request";
const MANZIL: Record<EgaTuri, string> = {
  load: "/elonlarim",
  truck: "/elonlarim",
  ride: "/yolovchi-safarlarim",
  request: "/yolovchi-mening",
};

/** Kartadagi va sahifadagi «Bu mening e'lonim» */
export function MeningElonim({ tur, id, onOzgardi }: { tur: EgaTuri; id: string; onOzgardi?: () => void }) {
  const { user } = useAuth();
  const router = useRouter();
  const yol = usePathname();
  const [ochiq, setOchiq] = useState(false);
  const [kodda, setKodda] = useState<{ raqam: string; devKod?: string } | null>(null);
  const [kod, setKod] = useState("");
  const [rasm, setRasm] = useState<{ id: string; rasm: string } | null>(null);
  const [javob, setJavob] = useState("");
  const [busy, setBusy] = useState(false);
  const [xato, setXato] = useState<string | null>(null);
  const belgi = `ega:${tur}:${id}`;
  const telefonBor = !!user?.phone;

  function yop() {
    setOchiq(false);
    setKodda(null);
    setKod("");
    setRasm(null);
    setXato(null);
  }
  const tamom = useCallback(
    (matn: string) => {
      setOchiq(false);
      setKodda(null);
      xabarcha({ matn });
      onOzgardi?.();
    },
    [onOzgardi],
  );

  const oldim = useCallback(async () => {
    setBusy(true);
    setXato(null);
    try {
      await api("/api/elon-egasi", { method: "POST", body: { amal: "oldim", tur, id } });
      tamom(t("tz2.olindi"));
      router.push(MANZIL[tur] as never);
    } catch (e) {
      const f = e as FuramError;
      if (f.code === "PHONE_REQUIRED") {
        raqamKut(belgi, yol);
        setOchiq(false);
      } else {
        setOchiq(true);
        setXato(f.message);
      }
    } finally {
      setBusy(false);
    }
  }, [belgi, id, router, tamom, tur, yol]);

  /* «O'zim boshqaraman» bosgan mehmon kirib qaytdi — davom etamiz */
  useFocusEffect(
    useCallback(() => {
      if (telefonBor && kutilganmi(belgi)) void oldim();
    }, [belgi, oldim, telefonBor]),
  );

  function ozim() {
    if (user) return void oldim();
    raqamKut(belgi, yol);
    yop();
    router.push("/kirish");
  }

  async function kodSora() {
    setBusy(true);
    setXato(null);
    try {
      const j = await api<{ ochirildi: boolean; raqam?: string; devCode?: string }>("/api/elon-egasi", {
        method: "POST",
        body: { amal: "kod", tur, id, ...(rasm ? { captchaId: rasm.id, captcha: javob } : {}) },
      });
      setRasm(null);
      if (j.ochirildi) return tamom(t("tz2.ochirildi"));
      setKod("");
      setKodda({ raqam: j.raqam ?? "", devKod: j.devCode });
    } catch (e) {
      const f = e as FuramError;
      if (f.code === "CAPTCHA_REQUIRED" || f.code === "CAPTCHA_WRONG") {
        setJavob("");
        setRasm(await api<{ id: string; rasm: string }>("/api/auth/captcha", { auth: false }).catch(() => null));
        if (f.code === "CAPTCHA_WRONG") setXato(f.message);
      } else setXato(f.message);
    } finally {
      setBusy(false);
    }
  }

  async function tekshir(v: string) {
    if (busy) return;
    setBusy(true);
    setXato(null);
    try {
      await api("/api/elon-egasi", { method: "POST", body: { amal: "ochir", tur, id, kod: v } });
      tamom(t("tz2.ochirildi"));
    } catch (e) {
      const f = e as FuramError;
      setKod("");
      if (f.code === "EXPIRED" || f.code === "TOO_MANY_ATTEMPTS") setKodda(null);
      setXato(f.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Pressable onPress={() => setOchiq(true)} hitSlop={8} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.6 }}>
        <Text style={s.link}>{t("tz2.meniki")}</Text>
      </Pressable>
      {ochiq ? (
        <Sheet open onClose={yop} title={t("tz2.meniki")}>
          <View style={{ gap: space.md }}>
            {kodda ? (
              <>
                <Text style={s.izoh}>{t("tz2.kodKetdi", { raqam: kodda.raqam })}</Text>
                {kodda.devKod ? <Text style={s.izoh}>[DEV] {kodda.devKod}</Text> : null}
                <KodMaydon qiymat={kod} onOzgar={setKod} onToliq={(v) => void tekshir(v)} disabled={busy} />
              </>
            ) : rasm ? (
              <>
                <Text style={s.tanlovNom}>{t("kirish.rasmSarlavha")}</Text>
                <Image source={{ uri: rasm.rasm }} style={s.rasm} accessibilityLabel={t("kirish.rasmSarlavha")} />
                <Field value={javob} onChangeText={(v) => setJavob(v.slice(0, 8))} autoCapitalize="characters" autoCorrect={false} autoFocus />
                <Button title={t("mob.common.continueBtn")} onPress={() => void kodSora()} loading={busy} disabled={javob.trim().length < 4} />
              </>
            ) : (
              <>
                <Text style={s.izoh}>{t("tz2.menikiIzoh")}</Text>
                <Pressable disabled={busy} onPress={() => void kodSora()} accessibilityRole="button" style={({ pressed }) => [s.tanlov, (pressed || busy) && { opacity: 0.6 }]}>
                  <Text style={[s.tanlovNom, { color: color.dangerText }]}>{t("tz2.ochirish")}</Text>
                  <Text style={s.izoh}>{t("tz2.ochirishIzoh")}</Text>
                </Pressable>
                <Pressable disabled={busy} onPress={ozim} accessibilityRole="button" style={({ pressed }) => [s.tanlov, (pressed || busy) && { opacity: 0.6 }]}>
                  <Text style={[s.tanlovNom, { color: color.brandText }]}>{t("tz2.ozim")}</Text>
                  <Text style={s.izoh}>{t("tz2.ozimIzoh")}</Text>
                </Pressable>
              </>
            )}
            {xato ? <Notice tone="danger">{xato}</Notice> : null}
          </View>
        </Sheet>
      ) : null}
    </>
  );
}

/** Tafsilot sahifasidagi izohli qator */
export function ManbaQatori({ tur, id, onOzgardi }: { tur: EgaTuri; id: string; onOzgardi?: () => void }) {
  return (
    <View style={s.qator}>
      <Text style={[s.izoh, { flex: 1, minWidth: 180 }]}>
        <Text style={{ fontWeight: "700" }}>{t("tz2.manba")}</Text> · {t("tz2.manbaIzoh")}
      </Text>
      <MeningElonim tur={tur} id={id} onOzgardi={onOzgardi} />
    </View>
  );
}

/** «Bu yuklar sizniki?» — kirgandan keyin bir marta (TZ-2 §11). Server qaroriga qaraydi */
export function SiznikiOyna() {
  const { user } = useAuth();
  const router = useRouter();
  const yol = usePathname();
  const [d, setD] = useState<{ yuk: number; mashina: number; namuna: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [xato, setXato] = useState<string | null>(null);
  const kim = user?.phone ? user.id : null;

  useEffect(() => {
    if (!kim) return;
    let tirik = true;
    /* Ilova ochilishi bilan emas: bosh sahifa chizilib olsin */
    const x = setTimeout(() => {
      void api<{ yuk: number; mashina: number; namuna: string[] }>("/api/elon-egasi")
        .then((j) => tirik && j.yuk + j.mashina > 0 && setD(j))
        .catch(() => null);
    }, 2500);
    return () => {
      tirik = false;
      clearTimeout(x);
    };
  }, [kim]);

  /* Kirish oqimi ustiga chiqmaydi — u yerda boshqa oynalar bor */
  if (!d || !kim || yol === "/kirish" || yol === "/royxat") return null;

  function yoq() {
    setD(null);
    void api("/api/elon-egasi", { method: "POST", body: { amal: "yoq" } }).catch(() => null);
  }
  async function ha() {
    setBusy(true);
    setXato(null);
    try {
      await api("/api/elon-egasi", { method: "POST", body: { amal: "oldim" } });
      setD(null);
      xabarcha({ matn: t("tz2.olindi") });
      router.push("/elonlarim" as never);
    } catch (e) {
      setXato((e as FuramError).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet open onClose={yoq} title={t("tz2.sizniki")}>
      <View style={{ gap: space.md }}>
        <Text style={s.izoh}>{t("tz2.siznikiIzoh", { n: d.yuk + d.mashina })}</Text>
        {d.namuna.map((n) => (
          <Text key={n} style={s.namuna} numberOfLines={2}>
            {n}
          </Text>
        ))}
        {xato ? <Notice tone="danger">{xato}</Notice> : null}
        <Button title={t("tz2.ha")} onPress={() => void ha()} loading={busy} />
        <Button title={t("tz2.yoq")} variant="secondary" onPress={yoq} disabled={busy} />
      </View>
    </Sheet>
  );
}

const s = themed(() => ({
  link: { fontSize: 12.5, fontWeight: "600", color: color.mutedForeground, textDecorationLine: "underline" },
  izoh: { fontSize: 13, lineHeight: 18, color: color.mutedForeground },
  qator: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.card,
  },
  tanlov: { borderWidth: 1, borderColor: color.border, borderRadius: radius.control, padding: space.lg, gap: 4 },
  tanlovNom: { fontSize: 15, fontWeight: "800", color: color.foreground },
  rasm: { width: 160, height: 56, borderRadius: 6, borderWidth: 1, borderColor: color.border, backgroundColor: "#ffffff" },
  namuna: { fontSize: 13.5, fontWeight: "600", color: color.foreground },
}));
