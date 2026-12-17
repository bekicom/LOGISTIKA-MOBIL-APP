/**
 * C4 — yuk e'lonini joylash. To'rt bosqich + ko'rib chiqish.
 *
 * Nega bo'lingan: bitta sahifada 14 ta maydon telefonda to'ldirilmaydi.
 * Har bosqich bitta savolga javob beradi va «Davom etish» faqat o'sha
 * bosqich to'lganda yonadi.
 */
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { Text } from "@/components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Icon } from "@/components/Icon";
import { TruckTypeGrid } from "@/components/TruckImage";
import { LocationPicker, type Loc } from "@/components/FiltrSheet";
import { Route, Chip } from "@/components/cards";
import { Button, Field, Notice, Steps } from "@/components/ui";
import { api, FuramError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { notePushMoment } from "@/lib/push";
import { color, font, radius, shadow, space, themed } from "@/lib/theme";
import { t } from "@/lib/i18n";
import { sumKiritish } from "@/lib/sum";
import { TariffNotice } from "@/components/TariffNotice";
import { MatndanToldirish } from "@/components/MatndanToldirish";
import { NarxMaslahat } from "@/components/NarxMaslahat";
import { tariffBlocked } from "@/lib/features";
import { YUK_NOMLARI } from "@/lib/yuk-nomlari";
import { YukNomiMaydon } from "@/components/YukNomi";

type VehicleType = { id: number; key: string; name: string };

const CURRENCIES = ["UZS", "USD", "KZT", "RUB"];
/** `furam/src/lib/validation.ts:TOLOV_TURLARI` bilan bir xil */
const TOLOV_TURLARI = ["CASH", "TRANSFER", "CARD", "NDS", "MIXED"] as const;

/** Qo'shimcha turlar chegarasi — serverdagi `altVehicleTypeIds.max(3)` bilan bir xil */
const MAX_ALT = 3;

export default function YukJoylash() {
  const [step, setStep] = useState(1);
  const [picking, setPicking] = useState<null | "from" | "to">(null);

  const [from, setFrom] = useState<Loc | null>(null);
  const [to, setTo] = useState<Loc | null>(null);
  const [title, setTitle] = useState("");
  const [weight, setWeight] = useState("");
  const [volume, setVolume] = useState("");
  const [count, setCount] = useState(1);
  const [extra, setExtra] = useState(false);
  const [typeId, setTypeId] = useState<number | null>(null);
  const [alts, setAlts] = useState<number[]>([]);
  const [readyNow, setReadyNow] = useState(true);
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState("UZS");
  const [negotiable, setNegotiable] = useState(false);
  const [advance, setAdvance] = useState("");
  const [payment, setPayment] = useState<string | null>(null);
  const [gabarit, setGabarit] = useState(false);
  const [uzunlik, setUzunlik] = useState("");
  const [eni, setEni] = useState("");
  const [balandlik, setBalandlik] = useState("");
  const [soni, setSoni] = useState("");
  const [desc, setDesc] = useState("");

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const insets = useSafeAreaInsets();
  const router = useRouter();
  const types = useApi<{ items: VehicleType[] }>("/api/vehicle-types");

  const typeOf = (id: number | null) => types.data?.items.find((t) => t.id === id) ?? null;
  const num = (v: string) => Number(v.replace(/\s/g, "").replace(",", "."));

  const turKaliti = typeOf(typeId)?.key;
  /* Avtovozda — nechta mashina, skotovozda — nechta bosh (TZ-2 §18, ixtiyoriy) */
  const sanoq = turKaliti === "avtovoz" ? "carCount" : turKaliti === "skotovoz" ? "headCount" : null;

  const ready =
    step === 1 ? !!from && !!to :
    step === 2 ? title.trim().length >= 2 && num(weight) > 0 :
    step === 3 ? typeId != null :
    step === 4 ? negotiable || num(price) > 0 :
    true;

  function toggleAlt(id: number) {
    setAlts((a) =>
      a.includes(id) ? a.filter((x) => x !== id) : a.length < MAX_ALT ? [...a, id] : a,
    );
  }

  async function publish() {
    /* Oxirgi to'siq. Ekran boshida `TariffNotice` allaqachon
       ogohlantirgan — bu esa e'tibor bermay o'tib ketgan holat. */
    if (tariffBlocked("post_load")) return;
    setErr(null);
    setBusy(true);
    try {
      const res = await api<{ load: { id: string } }>("/api/loads", {
        method: "POST",
        body: {
          fromLocationId: from!.id,
          toLocationId: to!.id,
          vehicleTypeId: typeId,
          altVehicleTypeIds: alts,
          title: title.trim(),
          weightT: num(weight),
          ...(volume ? { volumeM3: num(volume) } : {}),
          vehicleCount: count,
          isExtraLoad: extra,
          isReadyNow: readyNow,
          ...(negotiable ? { isNegotiable: true } : { price: num(price) }),
          currency,
          ...(advance ? { advance: num(advance) } : {}),
          paymentType: payment,
          isOversize: gabarit,
          ...(gabarit && num(uzunlik) > 0 ? { lengthM: num(uzunlik) } : {}),
          ...(gabarit && num(eni) > 0 ? { widthM: num(eni) } : {}),
          ...(gabarit && num(balandlik) > 0 ? { heightM: num(balandlik) } : {}),
          ...(sanoq && num(soni) > 0 ? { [sanoq]: Math.round(num(soni)) } : {}),
          ...(desc.trim() ? { description: desc.trim() } : {}),
        },
      });
      notePushMoment();
      router.replace(`/yuk/${res.load.id}`);
    } catch (e) {
      setErr((e as FuramError).message ?? t("mob.post.failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={{ paddingTop: insets.top }}>
        <View style={s.header}>
          <Pressable
            onPress={() => (step === 1 ? router.back() : setStep(step - 1))}
            hitSlop={10}
            style={s.back}
          >
            <Icon name={step === 1 ? "close" : "back"} size={22} stroke={color.foreground} />
          </Pressable>
          <View style={{ flex: 1 }}>
            {step > 1 && from && to ? (
              <Text style={s.crumb} numberOfLines={1}>
                {from?.name} → {to?.name}
                {step > 2 && weight ? ` · ${weight} t` : ""}
              </Text>
            ) : null}
          </View>
        </View>
        <View style={{ paddingHorizontal: space.xl }}>
          <Steps total={5} current={step} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[s.body, { paddingBottom: space.xl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={s.caption}>{t("mob.common.stepOf", { n: step, k: 5 })}</Text>
        {/* `s.body` da `gap` yo'q — oraliq komponentning o'ziga beriladi */}
        <TariffNotice feature="post_load" top={space.lg} />

        {/* 1 — yo'nalish */}
        {step === 1 ? (
          <>
            <Text style={s.title}>{t("mob.post.whereFrom")}</Text>
            <View style={{ gap: space.md, marginTop: space.xxl }}>
              <Picker label={t("mob.loads.from")} value={from?.name ?? null} filled onPress={() => setPicking("from")} />
              <Picker label={t("mob.loads.to")} value={to?.name ?? null} onPress={() => setPicking("to")} />
            </View>
            {/* A4 (TZ v2 §3): Telegram'dan nusxalangan matn → maydonlar */}
            <View style={{ marginTop: space.xl }}>
              <MatndanToldirish
                onTaklif={(tk) => {
                  if (tk.from) setFrom(tk.from);
                  if (tk.to) setTo(tk.to);
                  if (tk.title) setTitle(tk.title);
                  if (tk.weightT != null) setWeight(String(tk.weightT));
                  if (tk.volumeM3 != null) setVolume(String(tk.volumeM3));
                  if (tk.vehicleCount != null) setCount(tk.vehicleCount);
                  if (tk.vehicleTypeId != null) setTypeId(tk.vehicleTypeId);
                  if (tk.price != null) setPrice(String(tk.price));
                  if (tk.currency && CURRENCIES.includes(tk.currency)) setCurrency(tk.currency);
                  if (tk.isExtraLoad) setExtra(true);
                  if (tk.description) setDesc(tk.description);
                }}
              />
            </View>
          </>
        ) : null}

        {/* 2 — yuk */}
        {step === 2 ? (
          <>
            <Text style={s.title}>{t("mob.post.whatCargo")}</Text>
            <View style={{ gap: space.lg, marginTop: space.xxl }}>
              <View>
                {/* Ma'lumotnomadan takliflar — lotin, kirill, ruscha bir xil (TZ-2 §17) */}
                <YukNomiMaydon
                  label={t("mob.post2.cargoName")}
                  placeholder={t("mob.post2.cargoPh")}
                  value={title}
                  onChange={setTitle}
                  boshda={YUK_NOMLARI.slice(0, 10).map((k) => t(`yukNomi.${k}`))}
                />
                <Text style={s.hint}>{t("mob.post.nameHint")}</Text>
              </View>

              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Field label={`${t("mob.trip.weight")} (t)`} placeholder={t("parkTur.masalan", { v: "18" })} keyboardType="numeric" value={weight} onChangeText={setWeight} />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label={`${t("mob.last.volume")} (m³)`} hint={t("mob.common.optional")} placeholder={t("parkTur.masalan", { v: "62" })} keyboardType="numeric" value={volume} onChangeText={setVolume} />
                </View>
              </View>

              <View>
                <Text style={s.label}>{t("mob.post.howMany")}</Text>
                <View style={s.counter}>
                  <Pressable style={s.cntBtn} onPress={() => setCount((c) => Math.max(1, c - 1))}>
                    <Text style={s.cntSign}>−</Text>
                  </Pressable>
                  <Text style={s.cntValue}>{count}</Text>
                  <Pressable style={[s.cntBtn, s.cntBtnOn]} onPress={() => setCount((c) => Math.min(100, c + 1))}>
                    <Icon name="plus" size={20} stroke="#fff" />
                  </Pressable>
                </View>
              </View>

              <Toggle
                title={t("mob.post.extraLoad")}
                note={t("mob.post.extraLoadNote")}
                on={extra}
                onPress={() => setExtra((v) => !v)}
              />

              {/* Gabaritsiz yuk va o'lchamlari (TZ-2 §18) */}
              <Toggle title={t("tz2.gabaritsizYuk")} note={t("tz2.olchamlar")} on={gabarit} onPress={() => setGabarit((v) => !v)} />
              {gabarit ? (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {(
                    [
                      ["uzunlik", uzunlik, setUzunlik, "15"],
                      ["eni", eni, setEni, "3.2"],
                      ["balandlik", balandlik, setBalandlik, "3.5"],
                    ] as const
                  ).map(([k, v, set, ph]) => (
                    <View key={k} style={{ flex: 1 }}>
                      <Field label={t(`tz2.${k}`)} placeholder={ph} keyboardType="numeric" value={v} onChangeText={set} />
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          </>
        ) : null}

        {/* 3 — transport */}
        {step === 3 ? (
          <>
            <Text style={s.title}>{t("mob.post.whatVehicle")}</Text>

            <Text style={[s.label, { marginTop: space.xxl }]}>{t("mob.post.mainType")}</Text>
            <TruckTypeGrid
              items={types.data?.items ?? []}
              isOn={(it) => typeId === it.id}
              onPress={(it) => {
                setTypeId(it.id);
                setAlts((a) => a.filter((x) => x !== it.id));
              }}
            />

            {sanoq ? (
              <View style={{ marginTop: space.lg }}>
                <Field
                  label={t(sanoq === "carCount" ? "tz2.mashinaSoni" : "tz2.boshSoni")}
                  hint={t("mob.common.optional")}
                  placeholder={t("parkTur.masalan", { v: sanoq === "carCount" ? "8" : "40" })}
                  keyboardType="numeric"
                  value={soni}
                  onChangeText={(v) => setSoni(v.replace(/\D/g, "").slice(0, sanoq === "carCount" ? 2 : 4))}
                />
              </View>
            ) : null}

            {typeId != null ? (
              <>
                <View style={[s.rowBetween, { marginTop: space.xxl }]}>
                  <Text style={s.label}>{t("mob.post.altTypes")}</Text>
                  <Text style={s.counterHint}>{alts.length} / {MAX_ALT}</Text>
                </View>
                <Text style={s.hint}>{t("mob.post.altHint")}</Text>
                <View style={[s.chipWrap, { marginTop: space.md }]}>
                  {(types.data?.items ?? [])
                    .filter((t) => t.id !== typeId)
                    .map((t) => {
                      const on = alts.includes(t.id);
                      const full = !on && alts.length >= MAX_ALT;
                      return (
                        <Pressable
                          key={t.id}
                          onPress={() => !full && toggleAlt(t.id)}
                          style={[s.altChip, on && s.altChipOn, full && { opacity: 0.35 }]}
                        >
                          <Text style={[s.altText, on && s.altTextOn]}>{t.name}</Text>
                        </Pressable>
                      );
                    })}
                </View>
                {alts.length >= MAX_ALT ? (
                  <Text style={s.hint}>
                    {t("mob.post.altMax")}
                  </Text>
                ) : null}
              </>
            ) : null}

            <Text style={[s.label, { marginTop: space.xxl }]}>{t("mob.post.when")}</Text>
            <View style={s.segment}>
              <Pressable style={[s.seg, readyNow && s.segOn]} onPress={() => setReadyNow(true)}>
                <Text style={[s.segText, readyNow && s.segTextOn]}>{t("mob.loads.readyNow")}</Text>
              </Pressable>
              <Pressable style={[s.seg, !readyNow && s.segOn]} onPress={() => setReadyNow(false)}>
                <Text style={[s.segText, !readyNow && s.segTextOn]}>{t("mob.post.later")}</Text>
              </Pressable>
            </View>
          </>
        ) : null}

        {/* 4 — narx */}
        {step === 4 ? (
          <>
            <Text style={s.title}>{t("mob.post.priceBlock")}</Text>

            <View style={{ marginTop: space.xxl, flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Field
                  label={t("mob.load.price")}
                  placeholder={t("parkTur.masalan", { v: "28 000 000" })}
                  keyboardType="numeric"
                  value={price}
                  onChangeText={(v) => setPrice(sumKiritish(v))}
                  editable={!negotiable}
                />
              </View>
              <View style={{ width: 100 }}>
                <Text style={s.label}>{t("mob.exp.currency")}</Text>
                <View style={s.chipWrap}>
                  {CURRENCIES.map((c) => (
                    <Pressable key={c} onPress={() => setCurrency(c)} style={[s.curChip, currency === c && s.curChipOn]}>
                      <Text style={[s.curText, currency === c && s.curTextOn]}>{c}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>

            {/* A11 (TZ v2 §3.4.3): narx bozor bilan solishtiriladi */}
            {!negotiable ? (
              <View style={{ marginTop: space.md }}>
                <NarxMaslahat from={from?.id ?? null} to={to?.id ?? null} vt={typeId} price={num(price) || null} currency={currency} />
              </View>
            ) : null}

            <Pressable style={s.check} onPress={() => setNegotiable((v) => !v)}>
              <View style={[s.box, negotiable && s.boxOn]}>
                {negotiable ? <Icon name="check" size={13} stroke="#fff" /> : null}
              </View>
              <Text style={s.checkText}>{t("mob.post.negotiable")}</Text>
            </Pressable>

            <View style={{ marginTop: space.lg }}>
              <Field
                label={t("mob.post2.prepay")}
                hint={t("mob.common.optional")}
                placeholder={t("parkTur.masalan", { v: "10 000 000" })}
                keyboardType="numeric"
                value={advance}
                onChangeText={(v) => setAdvance(sumKiritish(v))}
              />
              <Text style={s.hint}>{t("mob.post.prepayHint")}</Text>
            </View>

            <Text style={[s.label, { marginTop: space.xl }]}>{t("mob.post.payType")}</Text>
            {/* Tanlanmasa bo'sh qoladi — «Ko'rsatilmagan» (TZ-2 §7). Qayta bosilsa bekor bo'ladi */}
            <View style={s.chipWrap}>
              {TOLOV_TURLARI.map((k) => (
                <Pressable key={k} style={[s.altChip, payment === k && s.altChipOn]} onPress={() => setPayment((p) => (p === k ? null : k))} accessibilityRole="button" accessibilityState={{ selected: payment === k }}>
                  <Text style={[s.altText, payment === k && s.altTextOn]}>{t(`tz2.tolov.${k}`)}</Text>
                </Pressable>
              ))}
            </View>

            <View style={{ marginTop: space.xl }}>
              <View style={s.rowBetween}>
                <Text style={s.label}>{t("mob.exp.note")} <Text style={s.optional}>{t("mob.common.optional")}</Text></Text>
                <Text style={s.counterHint}>{desc.length} / 1000</Text>
              </View>
              <TextInput
                value={desc}
                onChangeText={(v) => setDesc(v.slice(0, 1000))}
                placeholder={t("mob.post.detailsPh")}
                placeholderTextColor={color.faintText}
                multiline
                style={s.textarea}
              />
            </View>
          </>
        ) : null}

        {/* 5 — ko'rib chiqish */}
        {step === 5 ? (
          <>
            <Text style={s.title}>{t("mob.post.review")}</Text>
            <Text style={s.sub}>{t("mob.post.previewHint")}</Text>

            <View style={[s.preview, { marginTop: space.xl }]}>
              <View style={s.rowBetween}>
                <Chip text={t("mob.loads.readyNow")} tone="success" />
                <Icon name="bookmark" size={20} stroke={color.iconFaint} />
              </View>
              <View style={{ marginTop: 11 }}>
                <Route from={from?.name ?? ""} to={to?.name ?? ""} />
              </View>
              <Text style={s.previewCargo}>{title}</Text>
              <View style={[s.chipWrap, { marginTop: 11 }]}>
                <Chip text={`${weight} t`} />
                {typeOf(typeId) ? <Chip text={typeOf(typeId)!.name} /> : null}
                {readyNow ? <Chip text={t("mob.loads.readyNow")} tone="success" /> : null}
              </View>
              <Text style={s.previewPrice}>
                {negotiable || !price
                  ? t("mob.loads.negotiable")
                  : `${new Intl.NumberFormat("ru-RU").format(num(price))} ${currency}`}
              </Text>
            </View>

            <View style={[s.summary, { marginTop: space.md }]}>
              <SumRow label={t("mob.loads.route")} value={`${from?.name ?? from?.name} → ${to?.name ?? to?.name}`} onEdit={() => setStep(1)} />
              <SumRow
                label={t("mob.trip.cargo")}
                value={`${title} · ${weight} t${volume ? ` · ${volume} m³` : ""} · ${t("mob.post.trucksN", { n: count })}`}
                onEdit={() => setStep(2)}
              />
              <SumRow
                label={t("mob.last.transport")}
                value={[typeOf(typeId)?.name, ...alts.map((a) => typeOf(a)?.name)].filter(Boolean).join(", ")}
                onEdit={() => setStep(3)}
              />
              <SumRow
                label={t("mob.load.price")}
                /* Yuqoridagi ko'rinish kartasi bilan BIR XIL: raqam
                   ajratgich bilan, «Kelishiladi» esa lug'atdan —
                   ilgari shu qator «25000000» va o'zbekcha qattiq
                   yozilgan so'z bilan chiqardi (2026-09-20 sinovi) */
                value={`${
                  negotiable
                    ? t("mob.loads.negotiable")
                    : `${new Intl.NumberFormat("ru-RU").format(num(price))} ${currency}`
                } · ${payment ? t(`tz2.tolov.${payment}`) : t("tz2.tolovYoq")}`}
                onEdit={() => setStep(4)}
                last
              />
            </View>

            <View style={{ marginTop: space.md }}>
              <Notice tone="info">
                {t("mob.post.liveDays")}
              </Notice>
            </View>

            {err ? <View style={{ marginTop: space.md }}><Notice tone="danger">{err}</Notice></View> : null}
          </>
        ) : null}
      </ScrollView>

      <View style={[s.foot, { paddingBottom: insets.bottom + space.lg }]}>
        <Button
          title={step === 5 ? t("mob.loads.publish") : t("mob.common.continueBtn")}
          onPress={() => (step === 5 ? publish() : setStep(step + 1))}
          disabled={!ready}
          loading={busy}
        />
        {!ready ? <Text style={s.footHint}>{hint(step)}</Text> : null}
      </View>

      <LocationPicker
        open={picking !== null}
        title={picking === "from" ? t("mob.loads.from") : t("mob.loads.to")}
        onClose={() => setPicking(null)}
        onPick={(l) => {
          if (picking === "from") setFrom(l);
          else setTo(l);
          setPicking(null);
        }}
      />
    </KeyboardAvoidingView>
  );
}

/* FUNKSIYA, o'zgarmas emas: modul yuklanganda til hali o'qilmagan
   bo'ladi va matn o'zbekchada qotib qolardi. */
const hint = (step: number): string => t(`mob.postHint.${step}`);

/* ─────────────────────────────────────────────── bo'laklar */

function Picker({ label, value, filled, onPress }: {
  label: string; value: string | null; filled?: boolean; onPress: () => void;
}) {
  return (
    <View>
      <Text style={s.label}>{label}</Text>
      <Pressable style={[s.pick, value && s.pickOn]} onPress={onPress}>
        <View style={[s.dot, filled ? s.dotDark : s.dotBrand]} />
        <Text style={[s.pickText, !value && s.pickPlaceholder]}>{value ?? t("mob.loads.cityPh")}</Text>
        <Icon name="chevron" size={16} stroke="#94a3b8" />
      </Pressable>
    </View>
  );
}

function Toggle({ title, note, on, onPress }: { title: string; note: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable style={s.toggle} onPress={onPress}>
      <View style={{ flex: 1 }}>
        <Text style={s.toggleTitle}>{title}</Text>
        <Text style={s.hint}>{note}</Text>
      </View>
      <View style={[s.switch, on && s.switchOn]}>
        <View style={[s.knob, on && s.knobOn]} />
      </View>
    </Pressable>
  );
}

function SumRow({ label, value, onEdit, last }: { label: string; value: string; onEdit: () => void; last?: boolean }) {
  return (
    <View style={[s.sumRow, !last && s.sumDivider]}>
      <View style={{ flex: 1 }}>
        <Text style={s.meta}>{label}</Text>
        <Text style={s.sumValue} numberOfLines={2}>{value}</Text>
      </View>
      <Pressable onPress={onEdit} hitSlop={8}>
        <Text style={s.edit}>{t("mob.post.edit")}</Text>
      </Pressable>
    </View>
  );
}

const s = themed(() => ({
  root: { flex: 1, backgroundColor: color.card },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 4 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  crumb: { fontSize: 14, fontWeight: "500", color: color.mutedForeground },

  body: { paddingHorizontal: space.xl, paddingTop: space.xl },
  caption: { fontSize: 12, fontWeight: "600", color: color.mutedForeground, letterSpacing: 0.5 },
  title: { fontSize: 26, fontWeight: "700", color: color.foreground, marginTop: 6, letterSpacing: -0.5 },
  sub: { fontSize: 14, color: color.mutedForeground, marginTop: 7, lineHeight: 21 },
  label: { fontSize: font.caption, fontWeight: "500", color: color.foreground, marginBottom: 8 },
  optional: { fontWeight: "400", color: color.mutedForeground },
  hint: { fontSize: 12, color: color.mutedForeground, marginTop: 6, lineHeight: 17 },
  meta: { fontSize: 12, color: color.mutedForeground },
  rowBetween: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  counterHint: { fontSize: 12, fontWeight: "600", color: color.brandText },

  nomlar: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 8 },
  nom: {
    paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999,
    borderWidth: 1, borderColor: color.border, backgroundColor: color.card,
  },
  nomText: { fontSize: 13, fontWeight: "600", color: color.foreground },
  pick: {
    height: 52, borderWidth: 1, borderColor: color.border, borderRadius: radius.control,
    flexDirection: "row", alignItems: "center", paddingHorizontal: 14, gap: 10,
  },
  pickOn: { borderWidth: 2, borderColor: color.brand },
  pickText: { flex: 1, fontSize: font.bodyLg, fontWeight: "600", color: color.foreground },
  pickPlaceholder: { fontWeight: "400", color: color.faintText },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotDark: { borderWidth: 3, borderColor: color.foreground },
  dotBrand: { backgroundColor: color.brand },

  counter: { flexDirection: "row", alignItems: "center", gap: 14 },
  cntBtn: {
    width: 52, height: 52, borderRadius: radius.control, borderWidth: 1,
    borderColor: color.border, alignItems: "center", justifyContent: "center",
  },
  cntBtnOn: { backgroundColor: color.brand, borderColor: color.brand },
  cntSign: { fontSize: 24, fontWeight: "600", color: color.foreground, marginTop: -2 },
  cntValue: { flex: 1, textAlign: "center", fontSize: 26, fontWeight: "700", color: color.foreground },

  toggle: {
    flexDirection: "row", alignItems: "center", gap: space.md, padding: 14,
    borderWidth: 1, borderColor: color.border, borderRadius: radius.control,
  },
  toggleTitle: { fontSize: 14, fontWeight: "500", color: color.foreground },
  switch: { width: 46, height: 27, borderRadius: 14, backgroundColor: color.border, padding: 3 },
  switchOn: { backgroundColor: color.brand },
  knob: { width: 21, height: 21, borderRadius: 11, backgroundColor: "#fff" },
  knobOn: { alignSelf: "flex-end" },


  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  altChip: { height: 34, paddingHorizontal: 12, borderRadius: radius.control, borderWidth: 1, borderColor: color.border, justifyContent: "center" },
  altChipOn: { borderWidth: 2, borderColor: color.brand, backgroundColor: "#f45a181a" },
  altText: { fontSize: 13, fontWeight: "500", color: color.icon },
  altTextOn: { fontWeight: "700", color: color.brandText },

  segment: { flexDirection: "row", gap: 8 },
  seg: {
    flex: 1, height: 46, borderRadius: radius.control, borderWidth: 1,
    borderColor: color.border, alignItems: "center", justifyContent: "center",
  },
  segOn: { borderWidth: 2, borderColor: color.brand, backgroundColor: "#f45a180f" },
  segText: { fontSize: 13, fontWeight: "500", color: color.icon },
  segTextOn: { fontWeight: "700", color: color.brandText },

  curChip: { paddingHorizontal: 9, height: 24, borderRadius: 6, backgroundColor: color.muted, justifyContent: "center" },
  curChipOn: { backgroundColor: color.brand },
  curText: { fontSize: 11, fontWeight: "600", color: color.icon },
  curTextOn: { color: "#fff" },

  check: { flexDirection: "row", alignItems: "center", gap: 11, marginTop: space.md },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: color.iconFaint, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: color.brand, borderColor: color.brand },
  checkText: { fontSize: 14, color: color.foreground },

  textarea: {
    minHeight: 92, borderWidth: 1, borderColor: color.border, borderRadius: radius.control,
    padding: 14, fontSize: font.body, color: color.foreground, textAlignVertical: "top",
  },

  preview: {
    backgroundColor: color.card, borderRadius: radius.card, borderWidth: 1,
    borderColor: color.border, padding: space.lg, ...shadow.card,
  },
  previewCargo: { fontSize: 14, color: color.icon, marginTop: 10 },
  previewPrice: { fontSize: 21, fontWeight: "700", color: color.foreground, marginTop: 13, letterSpacing: -0.3 },

  summary: { backgroundColor: color.card, borderRadius: radius.card, borderWidth: 1, borderColor: color.border },
  sumRow: { flexDirection: "row", alignItems: "center", gap: space.md, padding: 14 },
  sumDivider: { borderBottomWidth: 1, borderBottomColor: color.border },
  sumValue: { fontSize: 14, fontWeight: "600", color: color.foreground, marginTop: 2 },
  edit: { fontSize: 13, fontWeight: "600", color: color.brandText },

  foot: { paddingHorizontal: space.xl, paddingTop: 14, borderTopWidth: 1, borderTopColor: color.border, backgroundColor: color.card },
  footHint: { fontSize: 12, color: color.mutedForeground, textAlign: "center", marginTop: 10 },
}));
