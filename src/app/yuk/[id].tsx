/**
 * C3 — yuk tafsiloti.
 *
 * Mehmon ham ko'ra oladi (web'dagidek), lekin telefon raqam yopiq turadi.
 * Uni ochish alohida amal: `/api/contact-reveal`. Bu yerda faqat
 * «ochilganmi» degan javob keladi.
 */
import { PanelgaOlish } from "@/components/PanelgaOlish";
import { useEffect, useRef, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { Icon } from "@/components/Icon";
import { TruckImage } from "@/components/TruckImage";
import { Bekat, NarxQutisi, Qator, YolNuqtalari } from "@/components/ElonTafsilot";
import { Chip, ago, davlatNomi, elonNomi, tolovNomi } from "@/components/cards";
import { ManbaQatori } from "@/components/OchiqManba";
import { Button, Field, Notice } from "@/components/ui";
import { ErrorBox, Skeleton } from "@/components/state";
import { api, FuramError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { color, font, radius, shadow, space, themed } from "@/lib/theme";
import { currentLocale, t } from "@/lib/i18n";
import { guestBlocked } from "@/lib/guest-gate";
import { isGuest } from "@/lib/guest";
import { ShareButton } from "@/components/ShareSheet";
import { ReportRow, ReportSheet } from "@/components/ReportSheet";
import { Sheet } from "@/components/Sheet";
import { InviteOwner } from "@/components/InviteOwner";
import { ContactLinks, type Links } from "@/components/ContactLinks";
import { TakeLoad } from "@/components/TakeLoad";
import { AloqaTugmalari, KartaTakliflar } from "@/components/Takliflar";
import { NarxMaslahat } from "@/components/NarxMaslahat";
import { raqamYozuvi, useRaqam } from "@/components/Raqam";

type Load = {
  id: string; slug: string | null; title: string | null; description: string | null;
  isMine: boolean; isTaken: boolean; isTop: boolean;
  /* Serverning qarori: «Egasini chaqirish» ma'noli bo'ladigan
     yagona holat — Telegram e'loni va matnida raqam bor */
  canInviteOwner: boolean;
  /** «Panelimga olish» — faqat dispetcherga (TZ 29-okt §11.1); eski serverda yo'q */
  panel?: { bor: boolean } | null;
  /** Ochiq manbadan (Telegram) — yukni olishda narx so'raladi */
  ochiqManba?: boolean;
  aloqa?: "tel" | "profil" | null;
  /** Ochiq manba e'loni, egasi FURAMda — «Chatga yozish» (TZ-2 §24) */
  egasiBor?: boolean;
  canMessage?: boolean;
  cargoName?: string | null;
  views: number; createdAt: string;
  route: { from: string; fromCountry: string; to: string; toCountry: string };
  cargo: {
    weightT: number | null; volumeM3: number | null; vehicleCount: number;
    isExtraLoad: boolean; isReadyNow: boolean; loadingDate: string | null;
    isOversize?: boolean; lengthM?: number | null; widthM?: number | null; heightM?: number | null;
    carCount?: number | null; headCount?: number | null;
    vehicleType: { key: string; name: string };
    altVehicleTypes: { key: string; name: string }[];
  };
  price: {
    amount: number | null; currency: string; isNegotiable: boolean;
    advance: number | null; paymentType: string | null;
  };
  owner: {
    id: string; name: string; company: string | null; furamId: number;
    isVerified: boolean; memberSince: string;
    rating: number | null; ratingCount: number;
  } | null;
  contact: string | null;
  /* Bog'lanish yo'llari — QAROR SERVERDA (`lib/contact-links.ts`).
     Mehmonga telefonli havola kelmaydi, u yerda kesiladi. */
  links: Links | null;
  /** Asl Telegram e'lonida raqam bormi */
  hasPhone: boolean;
};

function money(n: number, cur: string) {
  return `${new Intl.NumberFormat("ru-RU").format(n)} ${cur}`;
}

export default function YukTafsiloti() {
  /* `taklif=1` — bosh sahifadagi «Taklif qilish» (TZ 28-okt §24): takliflar bo'limiga suriladi */
  const { id, taklif } = useLocalSearchParams<{ id: string; taklif?: string }>();
  const [offer, setOffer] = useState(false);
  /* «Taklif qilish» — takliflar bo'limiga suriladi (TZ v3 §13) */
  const scrollRef = useRef<ScrollView>(null);
  const [taklifY, setTaklifY] = useState<number | null>(null);
  useEffect(() => {
    if (taklif === "1" && taklifY != null) scrollRef.current?.scrollTo({ y: taklifY, animated: true });
  }, [taklif, taklifY]);
  /* Shikoyat varaqasi — do'kon talabi (2026-09-18, A12) */
  const [report, setReport] = useState(false);
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { data, loading, error, refreshing, refresh, reload } = useApi<Load>(
    id ? `/api/loads/${id}` : null,
    [id],
  );

  const raqam = useRaqam("load", String(id), reload);

  const c = data?.cargo;
  /* Raqam bo'lsa — qo'ng'iroq; raqamsiz e'londa egasining shaxsiy chati */
  async function bogla() {
    if (data?.contact) return void Linking.openURL(`tel:${data.contact}`);
    if (data?.aloqa !== "profil") return void raqam.ochish();
    const u = data.links?.telegram ?? (await raqam.ochish())?.links.telegram;
    if (u) void Linking.openURL(u);
  }

  /* ── TELEGRAM E'LONI: ASL POST KO'RSATILMAYDI (2026-09-21, Bekzod) ──
     `description` ga guruhdagi xabar butunlay tushadi: «📱 Tel: • • •»,
     guruh reklamasi («O'zbekiston ichidagi yuklar»), bot havolasi —
     FURAM ekranida begona matn. Kerakli qismi (yo'nalish, og'irlik,
     tur) allaqachon ajratilib, yuqorida o'z joyida turibdi.
     Nom ham shu matndan ajratiladi va ba'zan havola bo'lib qoladi
     («lar: https://t») — bunday nom ham chiqmaydi. Odamlar o'zi
     yozgan e'lonlarga tegilmaydi. */
  const tg = !!data?.ochiqManba;
  /* Server ochiq manbada faqat TOZALANGAN izoh beradi (TZ-2 §8): asl xabar
     yo'q, raqam va havolalar kesilgan */
  const izoh = data?.description ?? null;
  const nom = elonNomi(data?.title, tg);
  const raqamsiz = data?.aloqa === "profil";
  const yoq = t("tz2.korsatilmagan");
  const olcham = c?.isOversize ? [c.lengthM, c.widthM, c.heightM].some((x) => x != null) ? [c.lengthM, c.widthM, c.heightM].map((x) => x ?? "—").join(" × ") + " m" : t("tz2.ha") : null;
  const yozish = !tg || !!data?.egasiBor;

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      {/* Sarlavha o'rtada (raqobatchi namunasi). ♡ OLIB TASHLANDI — u
          tugma emas edi: `onPress` yo'q, bosilganda hech narsa bo'lmasdi */}
      <View style={s.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={s.back}
          accessibilityRole="button"
          accessibilityLabel={t("mob.common.back")}
        >
          <Icon name="back" size={22} stroke={color.foreground} />
        </Pressable>
        <Text style={s.headerTitle} numberOfLines={1}>
          {t("mob.load.detailTitle")}
        </Text>
        <View style={s.headerRight}>
          {data ? <ShareButton kind="load" id={data.id} href={data.slug ? `/loads/${data.slug}` : null} compact /> : null}
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[s.body, { paddingBottom: space.xl }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={color.brand} />}
        showsVerticalScrollIndicator={false}
      >
        {loading ? <Skeleton rows={2} /> : null}
        {error ? <ErrorBox message={error} onRetry={reload} /> : null}

        {data && c ? (
          <>
            {/* ── ASOSIY (dizayn, 2026-09-21) ─────────────────────────
                Bekzod raqobatchi ilovadagi «Transport ma'lumotlari»
                ekranini ko'rsatdi: «bu ro'yxat juda xunuk, shunday
                qil». Ilgari: ikki ustunli yo'nalish, to'rt katakli jadval
                va alohida narx kartasi. Endi: tur rasmi + ikonkali
                yo'nalish + «Narx» qutisi bitta kartada, qolgani ikonkali
                ro'yxatda. */}
            <View style={s.card}>
              <View style={s.heroTop}>
                <View style={s.heroThumb}>
                  <TruckImage typeKey={c.vehicleType.key} style={s.heroImg} />
                </View>
                <View style={s.heroInfo}>
                  <View style={s.typeRow}>
                    <View style={s.typeChip}>
                      <Icon name="truck" size={15} stroke={color.foreground} />
                      <Text style={s.typeChipText} numberOfLines={1}>
                        {c.vehicleType.name}
                      </Text>
                    </View>
                    {c.altVehicleTypes.map((a) => (
                      <View key={a.key} style={s.typeAlt}>
                        <Text style={s.typeAltText} numberOfLines={1}>{a.name}</Text>
                      </View>
                    ))}
                  </View>
                  <Text style={s.meta}>
                    {ago(data.createdAt)} · {t("mob.trucks.viewed", { n: data.views })}
                  </Text>
                </View>
                {data.isTop ? <Chip text="TOP" tone="brand" /> : null}
              </View>

              <View style={s.route}>
                <Bekat
                  icon="package"
                  city={data.route.from}
                  country={davlatNomi(data.route.fromCountry)}
                  right={c.isReadyNow ? t("mob.loads.readyNow") : c.loadingDate ? date(c.loadingDate) : undefined}
                  rightTone={c.isReadyNow ? color.successText : undefined}
                />
                <YolNuqtalari />
                <Bekat icon="border" city={data.route.to} country={davlatNomi(data.route.toCountry)} />
              </View>

              {nom ? (
                <View style={s.cargoRow}>
                  <Icon name="doc" size={16} stroke={color.mutedForeground} />
                  <Text style={s.cargoName}>{nom}</Text>
                </View>
              ) : null}

              <NarxQutisi
                kelishiladi={data.price.isNegotiable}
                narx={
                  data.price.isNegotiable || data.price.amount == null
                    ? null
                    : money(data.price.amount, data.price.currency)
                }
              />
              {/* A11 (TZ v2 §3.4.3): egasiga — «sizniki past», transportchiga —
                  «bozordan past, qarshi narx taklif qiling» */}
              {!data.price.isNegotiable && data.price.amount != null ? <NarxMaslahat load={data.id} /> : null}
            </View>

            {/* ── Ma'lumotlar — ikonkali ro'yxat ── */}
            <View style={[s.card, s.listCard]}>
              <Qator icon="package" label={t("mob.load.weight")} value={c.weightT != null ? `${c.weightT} t` : yoq} />
              <Qator icon="grid" label={t("mob.last.volume")} value={c.volumeM3 != null ? `${c.volumeM3} m³` : yoq} />
              {olcham ? <Qator icon="grid" label={t("tz2.gabaritsizYuk")} value={olcham} /> : null}
              {c.carCount != null ? <Qator icon="truck" label={t("tz2.mashinaSoni")} value={String(c.carCount)} /> : null}
              {c.headCount != null ? <Qator icon="package" label={t("tz2.boshSoni")} value={String(c.headCount)} /> : null}
              <Qator icon="truck" label={t("mob.last.truckCount")} value={String(c.vehicleCount)} />
              <Qator
                icon="clock"
                label={t("mob.load.loading")}
                value={c.isReadyNow ? t("mob.loads.readyNow") : c.loadingDate ? date(c.loadingDate) : yoq}
                tone={c.isReadyNow ? color.successText : undefined}
              />
              <Qator
                icon="wallet"
                label={t("mob.post.payType")}
                value={[
                  tolovNomi(data.price.paymentType),
                  data.price.advance
                    ? t("mob.load.advance", { sum: money(data.price.advance, data.price.currency) ?? "" })
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                last={!c.isExtraLoad && !izoh}
              />
              {c.isExtraLoad ? (
                <View style={[s.extraNote, !izoh && { borderBottomWidth: 0 }]}>
                  <Icon name="plus" size={15} stroke={color.blue} />
                  <Text style={s.extraText}>{t("mob.post2.extraHint")}</Text>
                </View>
              ) : null}
              {izoh ? (
                <View style={s.noteBox}>
                  <Text style={s.noteLabel}>{t("mob.exp.note")}</Text>
                  <Text style={s.desc}>{izoh}</Text>
                </View>
              ) : null}
            </View>

            {/* ── ALOQA E'LON OSTIDA (TZ v3 §13) ──────────────────────
                Ilgari aloqa eng pastda edi va odamlarning ko'pi uni
                topolmasdi. Endi tanlangan e'lonning darhol ostida:
                Qo'ng'iroq · Yozish (FURAM messenjer) · Taklif qilish.
                Ochiq manbada (Telegram) egasi platformada yo'q — u yerda
                faqat qo'ng'iroq va manba guruhi tugmasi */}
            {!data.isMine ? (
              <AloqaTugmalari elon={{ kind: "load", id: data.id }}
                raqamsiz={raqamsiz} raqamOchiq={!!data.contact}
                egaId={yozish && data.canMessage !== false ? (data.owner?.id ?? (data.egasiBor ? data.id : null)) : null}
                onQongiroq={() => {
                  void bogla();
                }}
                onTaklif={
                  data.ochiqManba || data.isTaken
                    ? null
                    : () => {
                        if (guestBlocked()) return;
                        if (taklifY != null) scrollRef.current?.scrollTo({ y: taklifY, animated: true });
                      }
                }
              />
            ) : null}

            {/* Ochiq manbada egasi kartasi yo'q — raqam shu yerdan ochiladi (TZ-2 §11–§13) */}
            {tg && !data.isMine ? (
              <>
                <ManbaQatori tur="load" id={data.id} onOzgardi={reload} />
                {data.contact || data.links?.telegram ? null : (
                  <View style={s.card}>
                    {raqamsiz ? <Text style={s.meta}>{t("tz2.profilIzoh")}</Text> : null}
                    {data.egasiBor ? <Text style={s.meta}>{t("tz2.egasiBor")}</Text> : null}
                    {raqam.xato ? <Text style={s.err}>{raqam.xato}</Text> : null}
                    <View style={{ marginTop: raqamsiz || data.egasiBor || raqam.xato ? space.md : 0 }}>
                      <Button
                        title={raqamsiz ? t("tz2.tgYozish") : raqamYozuvi(raqam)}
                        onPress={() => void (raqamsiz ? bogla() : raqam.ochish())}
                        loading={raqam.busy}
                      />
                    </View>
                  </View>
                )}
                {data.contact ? (
                  <Pressable style={[s.card, s.contactOpen]} onPress={() => Linking.openURL(`tel:${data.contact}`)}>
                    <Icon name="check" size={19} stroke={color.success} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.contactPhone}>{data.contact}</Text>
                      <Text style={s.contactNote}>{t("mob.load.tapToCall")}</Text>
                    </View>
                  </Pressable>
                ) : null}
              </>
            ) : null}

            {/* E'lon beruvchi */}
            {data.owner ? (
              <View style={s.card}>
                <View style={s.ownerRow}>
                  <View style={s.avatar}>
                    <Text style={s.avatarText}>{data.owner.name.slice(0, 2).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Text style={s.ownerName} numberOfLines={1}>
                        {data.owner.company || data.owner.name}
                      </Text>
                      {data.owner.isVerified ? (
                        <Svg width={16} height={16} viewBox="0 0 24 24">
                          <Path d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5z" fill={color.info} />
                          <Path d="m8.5 12 2.5 2.5 4.5-5" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                        </Svg>
                      ) : null}
                    </View>
                    <Text style={s.meta}>FURAM ID {data.owner.furamId}</Text>
                  </View>
                </View>

                {data.owner.rating != null ? (
                  <View style={s.trust}>
                    <Svg width={15} height={15} viewBox="0 0 24 24">
                      <Path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" fill={color.brand} />
                    </Svg>
                    <Text style={s.trustValue}>{data.owner.rating.toFixed(1)}</Text>
                    <Text style={s.meta}>· {t("mob.load.ratingsN", { n: data.owner.ratingCount })}</Text>
                  </View>
                ) : null}

                {/* Kontakt */}
                {data.contact ? (
                  <Pressable style={s.contactOpen} onPress={() => Linking.openURL(`tel:${data.contact}`)}>
                    <Icon name="check" size={19} stroke={color.success} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.contactPhone}>{data.contact}</Text>
                      <Text style={s.contactNote}>{t("mob.load.tapToCall")}</Text>
                    </View>
                  </Pressable>
                ) : (
                  <View style={s.contactLocked}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 11 }}>
                      <View style={s.lockIcon}>
                        <Svg width={18} height={18} viewBox="0 0 24 24">
                          <Path d="M3 11h18v11H3z" fill="none" stroke={color.mutedForeground} strokeWidth={2} strokeLinejoin="round" />
                          <Path d="M7 11V7a5 5 0 0 1 10 0v4" fill="none" stroke={color.mutedForeground} strokeWidth={2} strokeLinecap="round" />
                        </Svg>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.hiddenPhone}>+998 ** *** ** **</Text>
                        <Text style={s.meta}>{t("mob.load.phoneLocked")}</Text>
                      </View>
                    </View>

                    {raqam.xato ? <Text style={s.err}>{raqam.xato}</Text> : null}

                    <View style={{ marginTop: space.md, gap: 8 }}>
                      <Button title={raqamYozuvi(raqam)} onPress={() => void raqam.ochish()} loading={raqam.busy} />
                    </View>
                  </View>
                )}
              </View>
            ) : null}

            {/* «Bu yukni olaman» — reys ochish.
                O'z e'loniga va band yukka chiqmaydi; qolgan
                shartlarni (Telegram e'loni, holat) server hal
                qiladi va ro'yxat bo'sh kelsa oyna shuni aytadi. */}
            {/* Platformadagi yukda — avval taklif, egasi qabul qilgach reys (TZ v3 §5);
                ochiq manbada egasi yo'q — «Yukni olaman» narx bilan qoladi */}
            {!data.isMine && !data.isTaken && data.ochiqManba ? <TakeLoad loadId={data.id} ochiqManba /> : null}

            {/* Bog'lanish yo'llari — raqam ochilgach (TZ-1 §5) */}
            <ContactLinks links={data.links} />

            {/* Telegram e'loni: egasini FURAM'ga chaqirish.
                Shart SERVERDA hisoblangan — bu yerda takrorlansa,
                ikkita bir-biriga mos kelmaydigan qoida bo'lardi. */}
            {data.canInviteOwner ? <InviteOwner id={data.id} /> : null}

            {/* «Panelimga olish» — TG/WA yukida ham (TZ 29-okt §11.1) */}
            {data.panel ? <PanelgaOlish loadId={data.id} initial={data.panel.bor} /> : null}

            {/* Taklif oqimi bitta kartada (TZ v3 §5): bosqich, mos variantlar,
                takliflar, kelishilgan → reys / shartnoma */}
            {!data.ochiqManba && !isGuest() ? (
              <View onLayout={(e) => setTaklifY(e.nativeEvent.layout.y)}>
                <KartaTakliflar loadId={data.id} narx={{ price: data.price.amount, currency: data.price.currency }} />
              </View>
            ) : null}

            {/* O'z e'loni: kim olib keta oladi */}
            {data.isMine && !data.isTaken ? (
              <Pressable
                onPress={() =>
                  router.push({ pathname: "/moslar/[kind]/[id]", params: { kind: "yuk", id: data.id } })
                }
                style={({ pressed }) => [s.matchLink, pressed && { opacity: 0.85 }]}
              >
                <View style={s.matchIcon}>
                  <Icon name="sparkle" size={19} stroke={color.brand} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.matchTitle}>{t("mob.match.trucksTitle")}</Text>
                  <Text style={s.matchHint}>{t("mob.match.lead")}</Text>
                </View>
                <Icon name="chevron" size={17} stroke={color.iconFaint} />
              </Pressable>
            ) : null}

            {data.isTaken ? (
              <Notice tone="warning">{t("mob.load.alreadyTrip")}</Notice>
            ) : null}

            {/* Shikoyat — do'kon talabi (2026-09-18, A12). O'z e'loniga
                ko'rsatilmaydi: server ham `SELF` bilan rad qiladi. */}
            {!data.isMine ? (
              <ReportRow onPress={() => !guestBlocked() && setReport(true)} label={t("mob.abuse.listing")} />
            ) : null}
          </>
        ) : null}
      </ScrollView>

      {report && data ? (
        <ReportSheet
          open
          onClose={() => setReport(false)}
          target="load"
          targetId={String(id)}
          blockUserId={data.owner?.id ?? null}
          onDone={(blocked) => {
            /* Bloklangan bo'lsa e'lon lentada ham ko'rinmaydi —
               ekranda qolishning ma'nosi yo'q */
            if (blocked) router.back();
          }}
        />
      ) : null}

      {/* Pastki qotib turuvchi panel (TZ v3 §13): sahifa qancha surilsa ham
          o'sha 3 tugma ekran pastida. Ilgari bitta «Taklif» (dispetcher
          xizmat taklifi) edi — endi «Dispetcherlik qilaman» kartada */}
      {data && !data.isMine ? (
        <View style={[s.actions, { paddingBottom: insets.bottom + space.md }]}>
          <AloqaTugmalari elon={{ kind: "load", id: data.id }}
            ixcham
            raqamsiz={raqamsiz} raqamOchiq={!!data.contact}
            egaId={yozish && data.canMessage !== false ? (data.owner?.id ?? (data.egasiBor ? data.id : null)) : null}
            onQongiroq={() => {
              void bogla();
            }}
            onTaklif={
              data.ochiqManba || data.isTaken
                ? null
                : () => {
                    if (guestBlocked()) return;
                    if (taklifY != null) scrollRef.current?.scrollTo({ y: taklifY, animated: true });
                  }
            }
          />
        </View>
      ) : null}

      <OfferSheet
        open={offer}
        loadId={String(id)}
        suggested={data?.price.amount ?? null}
        currency={data?.price.currency ?? "UZS"}
        onClose={() => setOffer(false)}
        onDone={() => { setOffer(false); reload(); }}
      />
    </View>
  );
}

/* Oy nomi tizimdan, tanlangan tilda — ilgari o'zbekcha ro'yxat
   qotib turardi va ruscha ekranda ham «sent» chiqardi */
function date(iso: string) {
  return new Date(iso).toLocaleDateString(currentLocale(), { day: "numeric", month: "short" });
}

/* ─────────────────────────────────────────────── taklif */

function OfferSheet({ open, loadId, suggested, currency, onClose, onDone }: {
  open: boolean; loadId: string; suggested: number | null; currency: string;
  onClose: () => void; onDone: () => void;
}) {
  const [fee, setFee] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const num = Number(fee.replace(/\s/g, "").replace(",", "."));

  async function submit() {
    setErr(null);
    setBusy(true);
    try {
      await api("/api/deals", {
        method: "POST",
        body: { kind: "LOAD", id: loadId, fee: num, currency, note: note.trim() || undefined },
      });
      setOk(true);
      setTimeout(() => { setOk(false); setFee(""); setNote(""); onDone(); }, 1200);
    } catch (e) {
      setErr((e as FuramError).message ?? t("mob.load.offerFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    /* ⚠️ UMUMIY `Sheet` GA O'TKAZILDI (2026-09-13).

       Ilgari bu qo'lda yozilgan `Modal` edi: yopish faqat pastdagi
       «Bekor qilish» tugmasi bilan bo'lardi. Narx maydoniga
       bosilganda klaviatura chiqib o'sha tugmani BOSIB QOLARDI va
       odam oynadan chiqolmasdi — Bekzod telefonda aynan shunga
       urildi.

       `Sheet` da yopishning uchta yo'li bor (surish, ✕, parda) va
       klaviatura kontentni bosmaydi. */
    <Sheet open={open} onClose={onClose} title={ok ? undefined : t("mob.load.offer")}>
      {ok ? (
        <View style={{ alignItems: "center", paddingVertical: space.xl }}>
          <View style={s.okCircle}>
            <Icon name="check" size={28} stroke={color.success} />
          </View>
          <Text style={s.okText}>{t("mob.load.offerSent")}</Text>
        </View>
      ) : (
        <>
          <Text style={s.sheetSub}>{t("mob.load.offerHint")}</Text>

          <View style={{ marginTop: space.lg }}>
            <Field
              label={t("mob.load.yourPrice", { cur: currency })}
              placeholder={suggested ? new Intl.NumberFormat("ru-RU").format(suggested) : "0"}
              keyboardType="numeric"
              value={fee}
              onChangeText={setFee}
            />
            {suggested ? (
              <Text style={s.hint}>
                {t("mob.loads.postedPrice", { sum: money(suggested, currency) })}
              </Text>
            ) : null}
          </View>

          <View style={{ marginTop: space.md }}>
            <Field
              label={t("mob.exp.note")}
              hint={t("mob.exp.optional")}
              placeholder={t("mob.post2.offerPh")}
              value={note}
              onChangeText={setNote}
            />
          </View>

          {err ? (
            <View style={{ marginTop: space.md }}>
              <Notice tone="danger">{err}</Notice>
            </View>
          ) : null}

          <View style={{ marginTop: space.lg }}>
            <Button
              title={t("mob.tripDocs.send")}
              onPress={submit}
              loading={busy}
              disabled={!(num > 0)}
            />
          </View>
        </>
      )}
    </Sheet>
  );
}

const s = themed(() => ({
  matchLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: color.card,
    borderRadius: radius.card,
    padding: space.md,
    ...shadow.card,
  },
  matchIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: color.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  matchTitle: { fontSize: 14.5, fontWeight: "700", color: color.foreground },
  matchHint: { fontSize: 12, color: color.mutedForeground, marginTop: 2, lineHeight: 17 },

  root: { flex: 1, backgroundColor: color.background },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 4 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "700", color: color.foreground },
  /* Chapdagi tugma bilan teng kenglik — sarlavha haqiqatan o'rtada tursin */
  headerRight: { width: 44, alignItems: "center", justifyContent: "center" },

  /* Asosiy karta */
  heroTop: { flexDirection: "row", alignItems: "center", gap: space.md },
  heroThumb: {
    width: 96, height: 66, borderRadius: 18, backgroundColor: color.muted,
    alignItems: "center", justifyContent: "center",
  },
  heroImg: { width: 86, height: 54 },
  heroInfo: { flex: 1, minWidth: 0, gap: 7 },
  typeChip: {
    maxWidth: "100%",
    flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start",
    height: 30, paddingHorizontal: 10, borderRadius: radius.control, backgroundColor: color.muted,
  },
  typeChipText: { fontSize: 14, fontWeight: "700", color: color.foreground, flexShrink: 1 },

  route: {
    marginTop: space.lg, paddingTop: space.lg,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border,
  },

  cargoRow: { flexDirection: "row", alignItems: "flex-start", gap: 9, marginTop: space.lg },


  /* Ma'lumotlar ro'yxati */
  listCard: { paddingVertical: 4 },
  extraNote: {
    flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border,
  },
  extraText: { flex: 1, fontSize: 13, fontWeight: "600", color: color.blue },
  noteBox: { paddingTop: 13, paddingBottom: 12, gap: 6 },
  noteLabel: { fontSize: 13, color: color.mutedForeground },

  body: { padding: space.lg, gap: space.md },
  card: {
    backgroundColor: color.card, borderRadius: radius.card, padding: space.lg, ...shadow.card,
  },
  cardTitle: { fontSize: font.body, fontWeight: "600", color: color.foreground, marginBottom: 8 },
  meta: { fontSize: 12, color: color.mutedForeground },

  cargoName: { flex: 1, fontSize: font.bodyLg, fontWeight: "600", color: color.foreground, lineHeight: 22 },


  typeRow: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  typeAlt: { height: 34, maxWidth: "100%", paddingHorizontal: 12, borderRadius: radius.control, backgroundColor: color.muted, justifyContent: "center" },
  typeAltText: { fontSize: 13, fontWeight: "500", color: color.icon },
  hint: { fontSize: 12, color: color.mutedForeground, marginTop: 8 },

  desc: { fontSize: 14, color: color.icon, lineHeight: 22 },

  ownerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: color.muted, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 16, fontWeight: "600", color: color.mutedForeground },
  ownerName: { fontSize: font.bodyLg, fontWeight: "600", color: color.foreground },
  trust: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: color.border },
  trustValue: { fontSize: 14, fontWeight: "700", color: color.foreground },

  contactOpen: {
    flexDirection: "row", alignItems: "center", gap: 11, marginTop: 14,
    padding: 13, borderRadius: radius.control, backgroundColor: "#16a34a12",
  },
  contactPhone: { fontSize: 16, fontWeight: "700", color: color.foreground },
  contactNote: { fontSize: 12, color: color.successText, marginTop: 1 },

  contactLocked: { marginTop: 14, padding: 16, borderRadius: radius.control, borderWidth: 1, borderColor: color.border, backgroundColor: color.surface },
  lockIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: color.border, alignItems: "center", justifyContent: "center" },
  hiddenPhone: { fontSize: 17, fontWeight: "700", color: color.faintText, letterSpacing: 1 },
  err: { fontSize: 12, color: color.danger, marginTop: 10 },

  actions: {
    flexDirection: "row", gap: 8, backgroundColor: color.card,
    paddingHorizontal: space.lg, paddingTop: space.md, ...shadow.bar },
  primary: { flex: 1, height: 52, borderRadius: radius.control, backgroundColor: color.brand, alignItems: "center", justifyContent: "center" },
  primaryText: { fontSize: font.body, fontWeight: "600", color: "#fff" },

  sheet: { backgroundColor: color.card, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  sheetSub: { fontSize: font.caption, color: color.mutedForeground, marginTop: 5, lineHeight: 20 },

  okCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#16a34a1f", alignItems: "center", justifyContent: "center" },
  okText: { fontSize: font.bodyLg, fontWeight: "700", color: color.foreground, marginTop: space.md },
}));
