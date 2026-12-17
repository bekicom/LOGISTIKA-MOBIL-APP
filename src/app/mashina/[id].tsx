/**
 * M2 — mashina tafsiloti.
 *
 * Uchta qaror dizayndan:
 *
 *  1. GALEREYA BIRINCHI EKRANNI EGALLAYDI. Yuk tafsilotida tepada
 *     yo'nalish turadi, bu yerda — surat. Mashinani odam ko'zi bilan
 *     tanlaydi: tenti yirtiqmi, refrijerator eskimi.
 *  2. «HUJJATLARI JOYIDA» — yozuv emas, HISOB. Egasi mashinani FURAM
 *     parkida yuritsa, texpasport va sug'urta muddati bazada.
 *     Yuritmaydigan odamda blok umuman chiqmaydi — «yo'q» demaymiz,
 *     chunki hujjat bor bo'lishi mumkin, shunchaki bizda yo'q.
 *  3. DAVLAT RAQAMI KONTAKT OCHILMAGUNCHA YOPIQ. Raqam bo'yicha
 *     mashinani boshqa joydan topib FURAM'ni chetlab o'tish mumkin;
 *     telefon raqami allaqachon shunday himoyalangan.
 *
 * ── 2026-09-21: YUK SAHIFASI BILAN BIR XIL ─────────────────────
 *
 * Yuk sahifasi Bekzod ko'rsatgan namunadagidek qayta chizilgan edi,
 * mashina sahifasi esa eskisida qolgandi: suratsiz e'londa (Telegram —
 * ro'yxatning ko'pi) tepada BO'SH to'q ko'k blok, katta «—» va
 * «Boshqa» turardi. Endi qismlar umumiy (`ElonTafsilot`): ikonkali
 * yo'nalish, «Narx» qutisi, ikonkali qatorlar. Surat bo'lsa — galereya
 * avvalgidek tepada (1-qaror), bo'lmasa oddiy sarlavha va tur rasmi.
 *
 * «Taklif yuborish» faqat chat RO'YXATINI ochardi — hech narsa
 * yuborilmasdi. Endi «Xabar yozish»: egasi bilan suhbat ochiladi
 * (`POST /api/chats`, webdagi kontakt kartasi bilan bir xil yo'l).
 * Telegram e'lonida yozib bo'lmaydi — tugma chiqmaydi, bog'lanish
 * havolalari sahifaning o'zida.
 */
import { useEffect, useRef, useState } from "react";
import { Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Button } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { ContactLinks, type Links } from "@/components/ContactLinks";
import { ago, davlatNomi, money, tolovNomi } from "@/components/cards";
import { ManbaQatori } from "@/components/OchiqManba";
import { InviteOwner } from "@/components/InviteOwner";
import { TruckImage } from "@/components/TruckImage";
import { Bekat, NarxQutisi, Qator, YolNuqtalari } from "@/components/ElonTafsilot";
import { ErrorBox, Skeleton } from "@/components/state";
import { vehiclePhoto } from "@/lib/img";
import { useApi } from "@/lib/use-api";
import { currentLocale, t } from "@/lib/i18n";
import { color, font, radius, shadow, space, themed } from "@/lib/theme";
import { guestBlocked } from "@/lib/guest-gate";
import { ShareButton } from "@/components/ShareSheet";
import { ReportRow, ReportSheet } from "@/components/ReportSheet";
import { AloqaTugmalari, KartaTakliflar } from "@/components/Takliflar";
import { isGuest } from "@/lib/guest";
import { raqamYozuvi, useRaqam } from "@/components/Raqam";

type Doc = { kind: string; state: string };

type Detail = {
  id: string;
  slug: string | null;
  description: string | null;
  isMine: boolean;
  /** Manba tarmog'i aytilmaydi (TZ-2 §12) */
  ochiqManba?: boolean;
  aloqa?: "tel" | "profil" | null;
  egasiBor?: boolean;
  canMessage?: boolean;
  canInviteOwner?: boolean;
  views: number;
  createdAt: string;
  route: {
    from: string; fromFull: string; fromCountry: string;
    to: string; toFull: string; toCountry: string;
    /** Manzili aytilmagan bo'sh mashina (TZ-2 §16) */
    anyDirection?: boolean;
  };
  truck: {
    capacityT: number | null;
    volumeM3: number | null;
    isFreeNow: boolean;
    freeDate: string | null;
    takesExtraLoad: boolean;
    carCount?: number | null;
    vehicleType: { key: string; name: string };
  };
  price: {
    amount: number | null; currency: string; isNegotiable: boolean;
    advance: number | null; paymentType: string | null;
  };
  vehicle: {
    id: string;
    photos: string[];
    brand: string;
    model: string | null;
    year: number | null;
    plate: string | null;
    trailer: { plate: string | null; capacityT: number | null } | null;
    docsOk: boolean | null;
    docs: Doc[] | null;
  } | null;
  owner: {
    id: string; name: string; company: string | null; furamId: number;
    memberSince: string; rating: number | null; ratingCount: number;
    trustScore: number | null;
  } | null;
  contact: string | null;
  /* Bog'lanish yo'llari — yuk e'lonidagi bilan bir xil qoida
     (`components/ContactLinks`), qaror serverda */
  links: Links | null;
  hasPhone: boolean;
};

export default function MashinaTafsilot() {
  /* `taklif=1` — bosh sahifadagi «Taklif qilish» (TZ 28-okt §24): takliflar bo'limiga suriladi */
  const { id, taklif } = useLocalSearchParams<{ id: string; taklif?: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [shot, setShot] = useState(0);
  /* Shikoyat varaqasi — do'kon talabi (2026-09-18, A12) */
  const [report, setReport] = useState(false);

  const { data, loading, error, refreshing, refresh, reload } = useApi<Detail>(
    id ? `/api/trucks/${id}` : null,
    [id],
  );

  /* «Taklif qilish» — takliflar bo'limiga suriladi (TZ v3 §13) */
  const scrollRef = useRef<ScrollView>(null);
  const [taklifY, setTaklifY] = useState<number | null>(null);
  useEffect(() => {
    if (taklif === "1" && taklifY != null) scrollRef.current?.scrollTo({ y: taklifY, animated: true });
  }, [taklif, taklifY]);
  const ochiqManba = !!data?.ochiqManba;
  const raqamsiz = data?.aloqa === "profil";
  const yoq = t("tz2.korsatilmagan");
  const egaId = data && data.canMessage !== false && (!ochiqManba || data.egasiBor) ? (data.owner?.id ?? (data.egasiBor ? data.id : null)) : null;
  const raqam = useRaqam("truck", String(id), reload);
  /* Raqam bo'lsa — qo'ng'iroq; raqamsiz e'londa egasining shaxsiy chati (TZ-2 §11) */
  const qongiroq = async () => {
    if (data?.contact) return void Linking.openURL(`tel:${data.contact}`);
    if (!raqamsiz) return void raqam.ochish();
    const u = data?.links?.telegram ?? (await raqam.ochish())?.links.telegram;
    if (u) void Linking.openURL(u);
  };
  const taklifga = () => {
    if (guestBlocked()) return;
    if (taklifY != null) scrollRef.current?.scrollTo({ y: taklifY, animated: true });
  };


  if (loading && !data) {
    return (
      <View style={[s.root, { paddingTop: insets.top + space.lg }]}>
        <View style={{ padding: space.lg }}>
          <Skeleton rows={5} />
        </View>
      </View>
    );
  }
  if (error || !data) {
    return (
      <View style={[s.root, { paddingTop: insets.top + space.lg }]}>
        <View style={{ padding: space.lg }}>
          <ErrorBox message={error ?? t("mob.trucks.notFound")} onRetry={reload} />
        </View>
      </View>
    );
  }

  const v = data.vehicle;
  const photos = v?.photos ?? [];
  const rasmli = photos.length > 0 && !!v;
  const price = money(data.price.amount, data.price.currency, data.price.isNegotiable);

  return (
    <View style={s.root}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ paddingBottom: space.xxl }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={color.brand} />
        }
      >
        {/* Surat bo'lsa — galereya tepada (1-qaror). Bo'lmasa bo'sh to'q
            blok o'rniga oddiy sarlavha: yuk sahifasi bilan bir xil */}
        {rasmli && v ? (
          <View style={s.gallery}>
            <Image source={vehiclePhoto(v.id, photos[shot])} style={s.shot} resizeMode="cover" />

            <Pressable
              onPress={() => router.back()}
              style={[s.round, { top: insets.top + 4, left: 12 }]}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={t("mob.common.back")}
            >
              <Icon name="back" size={21} stroke="#fff" />
            </Pressable>

            {/* Ulashish — surat ustida, «orqaga» ning ro'parasida */}
            <View style={[s.shareWrap, { top: insets.top + 4 }]}>
              <ShareButton kind="truck" id={data.id} href={data.slug ? `/trucks/${data.slug}` : null} />
            </View>

            {photos.length > 1 ? (
              <>
                <View style={s.counter}>
                  <Text style={s.counterText}>
                    {shot + 1} / {photos.length}
                  </Text>
                </View>
                <View style={s.dots}>
                  {photos.map((_, i) => (
                    <Pressable key={i} onPress={() => setShot(i)} hitSlop={8}>
                      <View style={[s.dot, i === shot && s.dotOn]} />
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
          </View>
        ) : (
          <View style={[s.header, { paddingTop: insets.top + 4 }]}>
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
              {t("mob.trucks.detailTitle")}
            </Text>
            <View style={s.headerRight}>
              <ShareButton kind="truck" id={data.id} href={data.slug ? `/trucks/${data.slug}` : null} compact />
            </View>
          </View>
        )}

        <View style={s.body}>
          {/* ── Asosiy karta: tur · yo'nalish · narx ── */}
          <View style={s.card}>
            <View style={s.heroTop}>
              {!rasmli ? (
                <View style={s.heroThumb}>
                  <TruckImage typeKey={data.truck.vehicleType.key} style={s.heroImg} />
                </View>
              ) : null}
              <View style={s.heroInfo}>
                <View style={s.typeChip}>
                  <Icon name="truck" size={15} stroke={color.foreground} />
                  <Text style={s.typeChipText} numberOfLines={1}>
                    {data.truck.vehicleType.name}
                  </Text>
                </View>
                <Text style={s.meta}>
                  {ago(data.createdAt)} · {t("mob.trucks.viewed", { n: data.views })}
                </Text>
              </View>
            </View>

            <View style={s.route}>
              <Bekat
                icon="truck"
                city={data.route.from}
                country={davlatNomi(data.route.fromCountry)}
                right={
                  data.truck.isFreeNow
                    ? t("mob.trucks.freeNow")
                    : data.truck.freeDate
                      ? t("mob.trucks.freeFrom", { d: sana(data.truck.freeDate) })
                      : undefined
                }
                rightTone={data.truck.isFreeNow ? color.successText : undefined}
              />
              <YolNuqtalari />
              <Bekat icon="border" city={data.route.anyDirection ? t("tz2.istalgan") : data.route.to} country={data.route.anyDirection ? "" : davlatNomi(data.route.toCountry)} />
            </View>

            <NarxQutisi narx={price} kelishiladi={data.price.isNegotiable} />
          </View>

          {/* Hujjatlari joyidami — faqat park mashinasida */}
          {v?.docsOk === true ? (
            <View style={[s.banner, s.bannerOk]}>
              <Icon name="check" size={19} stroke={color.success} />
              <View style={{ flex: 1 }}>
                <Text style={s.bannerTitleOk}>{t("mob.trucks.docsOk")}</Text>
                <Text style={s.bannerTextOk}>{t("mob.trucks.docsOkText")}</Text>
              </View>
            </View>
          ) : v?.docsOk === false ? (
            <View style={[s.banner, s.bannerWarn]}>
              <Icon name="alert" size={19} stroke={color.warning} />
              <View style={{ flex: 1 }}>
                <Text style={s.bannerTitleWarn}>{t("mob.trucks.docsBad")}</Text>
                <Text style={s.bannerTextWarn}>{t("mob.trucks.docsBadText")}</Text>
              </View>
            </View>
          ) : null}

          {/* ── Ma'lumotlar — ikonkali ro'yxat (yuk sahifasidagidek) ── */}
          <View style={[s.card, s.listCard]}>
            <Qator
              icon="package"
              label={t("mob.trucks.capShort")}
              value={data.truck.capacityT != null ? `${data.truck.capacityT} t` : yoq}
            />
            <Qator
              icon="grid"
              label={t("mob.last.volume")}
              value={data.truck.volumeM3 != null ? `${data.truck.volumeM3} m³` : yoq}
            />
            {data.truck.carCount != null ? <Qator icon="truck" label={t("tz2.mashinaSoni")} value={String(data.truck.carCount)} /> : null}
            {v ? (
              <Qator icon="truck" label={t("mob.trucks.brand")} value={[v.brand, v.model].filter(Boolean).join(" ") || "—"} />
            ) : null}
            {v?.year ? <Qator icon="clock" label={t("mob.trucks.year")} value={String(v.year)} /> : null}
            {v?.trailer ? (
              <Qator
                icon="route"
                label={t("mob.trucks.trailer")}
                value={v.trailer.plate ?? t("mob.trucks.hidden")}
                locked={!v.trailer.plate}
              />
            ) : null}
            {v ? (
              <Qator icon="doc" label={t("mob.trucks.plate")} value={v.plate ?? "01 A ••• ••"} locked={!v.plate} />
            ) : null}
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
              last={!data.truck.takesExtraLoad}
            />
            {data.truck.takesExtraLoad ? (
              <View style={s.extraNote}>
                <Icon name="plus" size={15} stroke={color.blue} />
                <Text style={s.extraText}>{t("mob.trucks.takesExtra")}</Text>
              </View>
            ) : null}
          </View>

          {/* Aloqa e'lon OSTIDA (TZ v3 §13): Qo'ng'iroq · Yozish · Taklif qilish */}
          {!data.isMine ? (
            <View style={{ marginTop: space.md }}>
              <AloqaTugmalari elon={{ kind: "truck", id: data.id }} raqamsiz={raqamsiz} raqamOchiq={!!data.contact} egaId={egaId} onQongiroq={() => void qongiroq()} onTaklif={ochiqManba ? null : taklifga} />
            </View>
          ) : null}

          {/* Taklif oqimi bitta kartada (TZ v3 §5) */}
          {!ochiqManba && !isGuest() ? (
            <View onLayout={(e) => setTaklifY(e.nativeEvent.layout.y)}>
              <KartaTakliflar truckId={data.id} narx={{ price: data.price.amount, currency: data.price.currency }} />
            </View>
          ) : null}

          {/* Egasi — Telegram e'lonida «egasi» guruh boti: «Telegram, — — 0»
              degan ma'nosiz karta chiqardi (2026-09-21) */}
          {data.owner && !ochiqManba ? (
            <View style={s.sec}>
              <View style={s.ownerRow}>
                <View style={s.avatar}>
                  <Text style={s.avatarText}>
                    {data.owner.name.slice(0, 2).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.ownerName}>{data.owner.company || data.owner.name}</Text>
                  <Text style={s.meta}>
                    {t("mob.trucks.memberSince", { y: data.owner.memberSince.slice(0, 4) })}
                  </Text>
                </View>
              </View>
              <View style={s.stats}>
                <Stat label={t("mob.trucks.trust")} value={data.owner.trustScore ?? "—"} good />
                <Stat label={t("mob.trucks.rating")} value={data.owner.rating ?? "—"} />
                <Stat label={t("mob.trucks.reviews")} value={data.owner.ratingCount} />
              </View>
            </View>
          ) : null}

          {/* Izoh — Telegram e'lonida ko'rsatilmaydi (Bekzod, 2026-09-21: «tg dan
              kelgan datani ko'rsatma»): u yerdagi matn guruhning xom posti */}
          {data.description ? (
            <View style={s.sec}>
              <Text style={s.secTitle}>{t("mob.trucks.ownerNote")}</Text>
              <Text style={s.note}>{data.description}</Text>
            </View>
          ) : null}

          {ochiqManba && !data.isMine ? <ManbaQatori tur="truck" id={data.id} onOzgardi={reload} /> : null}

          {/* Kontakt */}
          <View style={s.sec}>
            {data.contact ? (
              <Pressable
                style={s.contactOpen}
                onPress={() => Linking.openURL(`tel:${data.contact}`)}
                accessibilityRole="button"
              >
                <Icon name="user" size={20} stroke={color.success} />
                <View style={{ flex: 1 }}>
                  <Text style={s.contactPhone}>{data.contact}</Text>
                  <Text style={s.meta}>{t("mob.load.tapToCall")}</Text>
                </View>
              </Pressable>
            ) : raqamsiz ? (
              data.links?.telegram ? null : (
                <View style={{ gap: 10 }}>
                  <Text style={s.meta}>{t("tz2.profilIzoh")}</Text>
                  {raqam.xato ? <Text style={s.err}>{raqam.xato}</Text> : null}
                  <Button title={t("tz2.tgYozish")} onPress={() => void qongiroq()} loading={raqam.busy} />
                </View>
              )
            ) : (
              <View style={{ gap: 10 }}>
                <Text style={s.secTitle}>{t("mob.trucks.contactLocked")}</Text>
                {raqam.xato ? <Text style={s.err}>{raqam.xato}</Text> : null}
                <Button title={raqamYozuvi(raqam)} onPress={() => void raqam.ochish()} loading={raqam.busy} />
              </View>
            )}

            {/* Telegram / WhatsApp / SMS — raqamsiz e'londa asl
                postga havola yagona yo'l bo'lib qoladi */}
            <ContactLinks links={data.links} />
          </View>

          {data.canInviteOwner ? <InviteOwner kind="truck" id={data.id} /> : null}

          {/* Shikoyat — do'kon talabi (2026-09-18, A12) */}
          {!data.isMine ? (
            <ReportRow onPress={() => !guestBlocked() && setReport(true)} label={t("mob.abuse.listing")} />
          ) : null}
        </View>
      </ScrollView>

      {report && data ? (
        <ReportSheet
          open
          onClose={() => setReport(false)}
          target="vehicle"
          targetId={String(id)}
          blockUserId={data.owner?.id ?? null}
          onDone={(blocked) => {
            if (blocked) router.back();
          }}
        />
      ) : null}

      {/* O'z e'loni: shu mashinaga qanday yuk bor */}
      {data.isMine ? (
        <View style={[s.foot, { paddingBottom: insets.bottom + 14 }]}>
          <View style={{ flex: 1 }}>
            <Button
              title={t("mob.match.loadsTitle")}
              onPress={() =>
                router.push({
                  pathname: "/moslar/[kind]/[id]",
                  params: { kind: "mashina", id: data.id },
                })
              }
              icon={<Icon name="sparkle" size={18} stroke="#fff" />}
            />
          </View>
        </View>
      ) : null}

      {/* Pastki qotib turuvchi panel (TZ v3 §13): o'sha 3 tugma doim ko'rinadi */}
      {!data.isMine ? (
        <View style={[s.foot, { paddingBottom: insets.bottom + 14 }]}>
          <View style={{ flex: 1 }}>
            <AloqaTugmalari elon={{ kind: "truck", id: data.id }} ixcham raqamsiz={raqamsiz} raqamOchiq={!!data.contact} egaId={egaId} onQongiroq={() => void qongiroq()} onTaklif={ochiqManba ? null : taklifga} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Stat({ label, value, good }: { label: string; value: string | number; good?: boolean }) {
  return (
    <View>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={[s.statValue, good && { color: color.successText }]}>{value}</Text>
    </View>
  );
}

const s = themed(() => ({
  shareWrap: { position: "absolute", right: 12 },

  root: { flex: 1, backgroundColor: color.background },

  gallery: { height: 260, backgroundColor: "#b9c3cf" },
  shot: { width: "100%", height: 260 },
  round: {
    position: "absolute",
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(15,23,42,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  counter: {
    position: "absolute",
    bottom: 12,
    right: 12,
    height: 26,
    paddingHorizontal: 11,
    borderRadius: 13,
    backgroundColor: "rgba(15,23,42,0.55)",
    justifyContent: "center",
  },
  counterText: { fontSize: 12, fontWeight: "600", color: "#fff" },
  dots: {
    position: "absolute",
    bottom: 14,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: 5,
  },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.5)" },
  dotOn: { width: 18, backgroundColor: "#fff" },

  body: { padding: space.lg, gap: space.md },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingBottom: 4 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "700", color: color.foreground },
  headerRight: { width: 44, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: color.card, borderRadius: radius.card, padding: space.lg, ...shadow.card },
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
  listCard: { paddingVertical: 4 },
  extraNote: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 13 },
  extraText: { flex: 1, fontSize: 13, fontWeight: "600", color: color.blue },

  sec: {
    backgroundColor: color.card,
    borderRadius: radius.card,
    padding: space.lg,
    ...shadow.card,
  },
  secTitle: { fontSize: font.caption, fontWeight: "700", color: color.foreground },

  meta: { fontSize: 12, color: color.mutedForeground },

  banner: { flexDirection: "row", gap: 11, borderRadius: radius.card, padding: 14 },
  bannerOk: { backgroundColor: color.successSoft },
  bannerWarn: { backgroundColor: color.warningSoft },
  bannerTitleOk: { fontSize: font.caption, fontWeight: "700", color: color.successText },
  bannerTextOk: { fontSize: 12, color: color.successText, marginTop: 3, lineHeight: 18 },
  bannerTitleWarn: { fontSize: font.caption, fontWeight: "700", color: color.warning },
  bannerTextWarn: { fontSize: 12, color: color.warning, marginTop: 3, lineHeight: 18 },


  ownerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: color.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 15, fontWeight: "600", color: color.mutedForeground },
  ownerName: { fontSize: font.body, fontWeight: "700", color: color.foreground },
  stats: {
    flexDirection: "row",
    gap: 22,
    marginTop: 14,
    paddingTop: 13,
    borderTopWidth: 1,
    borderTopColor: color.border,
  },
  statLabel: { fontSize: 11, color: color.mutedForeground },
  statValue: { fontSize: 17, fontWeight: "700", color: color.foreground, marginTop: 1 },

  note: { fontSize: 14, color: color.icon, marginTop: 7, lineHeight: 22 },

  contactOpen: { flexDirection: "row", alignItems: "center", gap: 12 },
  contactPhone: { fontSize: font.bodyLg, fontWeight: "700", color: color.foreground },
  err: { fontSize: font.caption, color: color.danger },

  foot: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: color.card,
    paddingHorizontal: space.lg,
    paddingTop: 12,
    ...shadow.bar,
  },
}));


/** «2026-09-25» → «25-sen» — tanlangan tilda */
function sana(iso: string) {
  return new Date(iso).toLocaleDateString(currentLocale(), { day: "numeric", month: "short" });
}
