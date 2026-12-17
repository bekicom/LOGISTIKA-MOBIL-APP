/**
 * Yuk nomi bo'yicha qidiruv (TZ-2 §17) — webdagi `yuk-nomi-maydon.tsx` va
 * `yuk-yoq.tsx` bilan bir xil: takliflar ma'lumotnomadan (`/api/yuk-nomi`),
 * lotin, kirill va ruscha yozilgani bitta nomni topadi.
 */
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/Text";
import { Button, Field } from "@/components/ui";
import { api, FuramError } from "@/lib/api";
import { guestBlocked } from "@/lib/guest-gate";
import type { QidiruvParams } from "@/lib/saqlangan-qidiruv";
import { color, radius, space, themed } from "@/lib/theme";
import { t } from "@/lib/i18n";

export function YukNomiMaydon({
  value,
  onChange,
  label,
  placeholder,
  boshda = [],
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
  placeholder?: string;
  /** Hali yozilmaganda ko'rinadigan nomlar (yuk formasida) */
  boshda?: string[];
}) {
  const [r, setR] = useState<{ q: string; nomlar: string[] }>({ q: "", nomlar: [] });
  const q = value.trim();

  useEffect(() => {
    if (!q) return;
    let tirik = true;
    const x = setTimeout(() => {
      void api<{ nomlar: string[] }>(`/api/yuk-nomi?q=${encodeURIComponent(q)}`, { auth: false })
        .then((j) => tirik && setR({ q, nomlar: j.nomlar }))
        .catch(() => null);
    }, 250);
    return () => {
      tirik = false;
      clearTimeout(x);
    };
  }, [q]);

  const nomlar = (q ? (r.q === q ? r.nomlar : []) : boshda).filter((n) => n.toLowerCase() !== q.toLowerCase());
  return (
    <View>
      <Field label={label ?? t("tz2.yukNomi")} placeholder={placeholder ?? t("tz2.yukNomiPh")} value={value} onChangeText={onChange} maxLength={60} autoCorrect={false} />
      {nomlar.length ? (
        <View style={s.nomlar}>
          {nomlar.slice(0, 8).map((n) => (
            <Pressable key={n} onPress={() => onChange(n)} accessibilityRole="button" style={({ pressed }) => [s.nom, pressed && { opacity: 0.6 }]}>
              <Text style={s.nomText}>{n}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** «Bu nomli yuk hozir yo'q. Yangi chiqsa xabar beraymi?» */
export function YukYoq({ params, onSaqlandi }: { params: QidiruvParams; onSaqlandi?: () => void }) {
  const [holat, setHolat] = useState<"savol" | "busy" | "ok">("savol");
  const [xato, setXato] = useState<string | null>(null);

  async function ha() {
    if (guestBlocked()) return;
    setHolat("busy");
    setXato(null);
    try {
      await api("/api/saved-search", { method: "POST", body: { action: "save", kind: "load", params } });
    } catch (e) {
      const f = e as FuramError;
      /* Allaqachon saqlangan — natija bir xil: xabar keladi */
      if (f.code !== "EXISTS") {
        setHolat("savol");
        setXato(f.message);
        return;
      }
    }
    setHolat("ok");
    onSaqlandi?.();
  }
  return (
    <View style={s.yoq}>
      <Text style={s.yoqNom}>{t("tz2.bunomYoq")}</Text>
      {holat === "ok" ? (
        <Text style={[s.yoqMatn, { color: color.successText, fontWeight: "700" }]}>🔔 {t("tz2.xabarBeramiz")}</Text>
      ) : (
        <>
          <Text style={s.yoqMatn}>{t("tz2.xabarBeraymi")}</Text>
          <Button title={`🔔 ${t("tz2.ha")}`} onPress={() => void ha()} loading={holat === "busy"} />
        </>
      )}
      {xato ? <Text style={[s.yoqMatn, { color: color.dangerText }]}>{xato}</Text> : null}
    </View>
  );
}

const s = themed(() => ({
  nomlar: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 8 },
  nom: { minHeight: 34, justifyContent: "center", paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: color.border, backgroundColor: color.card },
  nomText: { fontSize: 13, fontWeight: "600", color: color.foreground },
  yoq: { padding: space.xl, gap: space.md, borderRadius: radius.card, backgroundColor: color.card, borderWidth: 1, borderColor: color.border },
  yoqNom: { fontSize: 16, fontWeight: "800", color: color.foreground, textAlign: "center" },
  yoqMatn: { fontSize: 14, color: color.mutedForeground, textAlign: "center" },
}));
