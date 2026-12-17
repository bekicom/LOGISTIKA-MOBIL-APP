/**
 * C1 — yuklar ro'yxati.
 *
 * Ma'lumot `/api/loads/list` dan, u web'dagi `/loads` sahifasi bilan
 * BITTA kodni (`lib/feed.ts`) ishlatadi — natija bir xil bo'lishi kerak.
 *
 * Dizayn-2: sarlavha chegarasiz, qidiruv — oq karta soya bilan,
 * «Yuk joylash» suzuvchi tugmasi OLIB TASHLANDI — endi tab bardagi
 * «+» shu ishni qiladi, ikkita bir xil tugma chalg'itardi.
 * `?filtr=1` bilan ochilsa (bosh sahifadagi qidiruv kartasi) filtr
 * varag'i o'zi ochiladi.
 *
 * TZ-03 (2026-09-19): qidiruv kartasi ostida «Mening qidiruvlarim» —
 * odamning o'z saqlagan filtrlari, bir bosishda qo'llanadi; «Qidiruvni
 * saqlash» filtr qatorida doim turadi. `?qidiruv=<id>` — saqlangan
 * qidiruvlar ro'yxatidan bosib kelinganda o'sha qidiruv qo'llanadi.
 */
import { PanelgaOlish } from "@/components/PanelgaOlish";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { Text } from "@/components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Icon } from "@/components/Icon";
import { HeaderIcons } from "@/components/TabHeader";
import { TilTugma } from "@/components/TilTugma";
import { MehmonStatistika } from "@/components/MehmonStatistika";
import { ListingCard, fmtNum, type Listing } from "@/components/cards";
import { Empty, ErrorBox, Skeleton } from "@/components/state";
import { FiltrSheet, type Filtr, EMPTY_FILTR, filtrToQuery, filtrChips, JoylarYozuvi, YonalishAlmashtir } from "@/components/FiltrSheet";
import { YukYoq } from "@/components/YukNomi";
import { SaveSearch } from "@/components/SaveSearch";
import { QidiruvYorliqlari, useQidiruvYorliqlari } from "@/components/QidiruvYorliqlari";
import { filtrdanParams, paramsKaliti } from "@/lib/saqlangan-qidiruv";
import { useApi } from "@/lib/use-api";
import { tgSorov, useTgLenta } from "@/lib/tg-lenta";
import { TgToggle } from "@/components/TgToggle";
import { ReklamaJoyi } from "@/components/Reklama";
import { color, font, radius, shadow, space, themed } from "@/lib/theme";
import { t } from "@/lib/i18n";

type Feed = { items: Listing[]; page: number; total: number; hasMore: boolean };

export default function Yuklar() {
  const { filtr: openParam, qidiruv, turi, turiNomi } = useLocalSearchParams<{
    filtr?: string;
    qidiruv?: string;
    turi?: string;
    turiNomi?: string;
  }>();
  const [filtr, setFiltr] = useState<Filtr>(EMPTY_FILTR);
  const ss = useQidiruvYorliqlari("load", filtr, setFiltr, qidiruv);
  const [sheet, setSheet] = useState(false);
  const insets = useSafeAreaInsets();
  const router = useRouter();

  /* Bosh sahifadagi «Yuk qidirish» kartasi shu parametr bilan keladi */
  useEffect(() => {
    if (openParam === "1") setSheet(true);
  }, [openParam]);

  /* «Mos yuklar» soni (TZ 28-okt §38) shu turdagi lentani ochadi — son
     va ro'yxat bir xil (`mening-ishim.ts:mosYuklar`) */
  useEffect(() => {
    const id = Number(turi);
    if (Number.isInteger(id) && id > 0) {
      setFiltr({ ...EMPTY_FILTR, vehicleTypeIds: [id], vehicleNames: turiNomi ? [turiNomi] : [] });
    }
  }, [turi, turiNomi]);

  /* Son qalin, lekin uning O'RNI tilga qarab boshqa («9 ta e'lon» /
     «Объявлений: 9»). Ilgari son alohida qo'yilib, tarjima ham uni
     takrorlardi: «9 Объявлений: 9» */
  const [sonOldin, sonKeyin] = t("mob.loads.count", { n: "#N#" }).split("#N#");

  /* Ilova filtriga sig'magan saqlangan qidiruv — xom so'rov bilan */
  const [tg] = useTgLenta();
  const query = useMemo(
    () => tgSorov(ss.xom ? ss.xom.query : filtrToQuery(filtr), tg),
    [ss.xom, filtr, tg],
  );
  const { data, loading, error, refreshing, refresh, reload } = useApi<Feed>(
    `/api/loads/list?${query}`,
    [query],
  );
  /* Dispetchermi va paneldagi yuklar — bitta so'rov (TZ 29-okt §11.1) */
  const { data: panel } = useApi<{ dispetcher: boolean; ids: string[] }>("/api/panel/olish");
  const paneldagi = useMemo(() => new Set(panel?.ids ?? []), [panel]);

  const chips = filtrChips(filtr);
  const clearOne = useCallback(
    (key: keyof Filtr) => setFiltr((f) => ({ ...f, [key]: EMPTY_FILTR[key] })),
    [],
  );

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      {/* Sarlavha va qidiruv */}
      <View style={s.head}>
        <View style={s.headRow}>
          {/* TZ v3 §4: «Yuklar» — o'z yorlig'i, «Yuk qo'shish» shu panel ichida */}
          {/* Til — sarlavha boshida, har ekranda (TZ 29-okt §2.5) */}
          <TilTugma ixcham />
          <Text style={s.sarlavha} numberOfLines={1}>
            {t("nav5.loads")}
          </Text>
          <View style={{ flex: 1 }} />
          <HeaderIcons />
        </View>

        {/* Mehmonga statistika — tepada (TZ 29-okt §1); kirgan odamda chizilmaydi */}
        <MehmonStatistika />

        <Pressable style={({ pressed }) => [s.search, pressed && { opacity: 0.85 }]} onPress={() => setSheet(true)}>
          <View style={s.searchIcon}>
            <Icon name="search" size={19} stroke={color.brand} />
          </View>
          {ss.xom ? (
            <Text style={s.searchText} numberOfLines={1}>
              {ss.xom.nomi}
            </Text>
          ) : (
            <>
              {/* «Toshkent +2» — bir nechta hudud tanlanishi mumkin (TZ 5) */}
              <JoylarYozuvi
                joylar={filtr.from}
                bosh={t("mob.loads.from")}
                matnStyle={[s.searchJoy, !filtr.from.length && s.searchPlaceholder]}
              />
              <YonalishAlmashtir
                bor={filtr.from.length > 0 || filtr.to.length > 0}
                onPress={() => setFiltr((f) => ({ ...f, from: f.to, to: f.from }))}
              />
              <JoylarYozuvi
                joylar={filtr.to}
                bosh={t("mob.loads.to")}
                matnStyle={[s.searchJoy, !filtr.to.length && s.searchPlaceholder]}
              />
            </>
          )}
        </Pressable>

        {/* O'z saqlagan qidiruvlari — bir bosishda (TZ-03) */}
        <QidiruvYorliqlari rows={ss.rows} jami={ss.jami} faolId={ss.faolId} onQoll={ss.qoll} />

        {/* Filtr chiplari va sanoq */}
        <View style={s.chipRow}>
          <Pressable style={s.filterBtn} onPress={() => setSheet(true)}>
            {/* Ikonka ham mavzudan (2026-09-21): «#fff» qorong'i rejimda
                och fonda ko'rinmasdi — yozuvi 09-20 da tuzatilgan edi */}
            <Icon name="filter" size={15} stroke={color.card} />
            <Text style={s.filterText}>{t("mob.loads.filters")}</Text>
            {chips.length > 0 ? (
              <View style={s.filterBadge}>
                <Text style={s.filterBadgeText}>{chips.length}</Text>
              </View>
            ) : null}
          </Pressable>

          {/* «+ Telegram» — web'dagidek: o'chirilsa faqat odamlar o'zi
              joylagan e'lonlar qoladi (Bekzod, 2026-09-21) */}
          <TgToggle />

          {chips.map((c) => (
            <Pressable key={c.key} style={s.activeChip} onPress={() => clearOne(c.key)}>
              <Text style={s.activeChipText}>{c.label}</Text>
              <Icon name="close" size={13} stroke={color.brandText} />
            </Pressable>
          ))}

          {ss.xom ? (
            <Pressable style={s.activeChip} onPress={ss.tozala}>
              <Text style={s.activeChipText} numberOfLines={1}>
                {ss.xom.nomi}
              </Text>
              <Icon name="close" size={13} stroke={color.brandText} />
            </Pressable>
          ) : null}

          {data && chips.length === 0 ? (
            <Text style={s.count}>
              {sonOldin}
              {/* «20071» emas «20 071» — katta son bir qarashda o'qilsin (2026-09-21) */}
              <Text style={{ fontWeight: "700", color: color.foreground }}>{fmtNum(data.total)}</Text>
              {sonKeyin}
            </Text>
          ) : null}
        </View>

        {/* «Qidiruvni saqlash» — DOIM, bo'sh filtrda o'chiq (TZ-03, 2026-09-19).
            Ilgari faqat filtr qo'yilganda chiqardi va odam uning borligini
            bilmasdi. `key` — filtr o'zgarsa «✓ Saqlandi» holati tozalanadi */}
        <SaveSearch
          key={paramsKaliti(filtrdanParams(filtr))}
          kind="load"
          filtr={filtr}
          saqlangan={!!ss.faolId}
          onSaved={ss.reload}
        />
      </View>

      <FlatList
        data={data?.items ?? []}
        keyExtractor={(it) => it.id}
        renderItem={({ item, index }) => (
          <>
            <ListingCard item={item} index={index} onPress={() => router.push(`/yuk/${item.id}`)} />
            {/* «Panelimga olish» — dispetcherga (TZ 29-okt §11.1) */}
            {panel?.dispetcher ? (
              <View style={{ marginTop: 6 }}>
                <PanelgaOlish loadId={item.id} initial={paneldagi.has(item.id)} />
              </View>
            ) : null}
            {/* Reklama 5-qatordan keyin — webdagi `AD_PLACEMENTS.feed` bilan bir xil (TZ 29-okt §12.1) */}
            {index === 4 && <ReklamaJoyi joy="feed" section="loads" />}
          </>
        )}
        contentContainerStyle={[s.list, { paddingBottom: space.xxl * 2 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={color.brand} />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          loading ? (
            <Skeleton />
          ) : error ? (
            <ErrorBox message={error} onRetry={reload} />
          ) : filtr.yuk.trim() ? (
            /* «Bu nomli yuk hozir yo'q. Yangi chiqsa xabar beraymi?» (TZ-2 §17) */
            <YukYoq params={filtrdanParams(filtr)} onSaqlandi={ss.reload} />
          ) : chips.length > 0 || filtr.from.length > 0 || filtr.to.length > 0 || ss.xom ? (
            <Empty
              title={t("mob.loads.emptyFiltered")}
              text={t("mob.misc.widenFilters")}
              actionLabel={t("mob.misc.clearFilters")}
              onAction={() => {
                ss.tozala();
                setFiltr(EMPTY_FILTR);
              }}
            />
          ) : (
            <Empty title={t("mob.misc.noListings")} text={t("mob.misc.noListingsText")} />
          )
        }
      />

      <FiltrSheet
        kind="load"
        open={sheet}
        value={filtr}
        onClose={() => setSheet(false)}
        onApply={(f) => {
          setFiltr(f);
          setSheet(false);
        }}
        total={data?.total}
      />
      {/* «Qo'shish» — shu panel ichida (TZ v3 §4): pastki menyuda «+» yo'q */}
      <Pressable
        onPress={() => router.push("/yuk-joylash")}
        accessibilityRole="button"
        style={({ pressed }) => [s.qosh, pressed && { opacity: 0.85 }]}
      >
        <Icon name="plus" size={18} stroke="#ffffff" />
        <Text style={s.qoshText}>{t("ishStoli.yukQoshish")}</Text>
      </Pressable>
    </View>
  );
}

const s = themed(() => ({
  sarlavha: { fontSize: 24, fontWeight: "800", color: color.foreground, letterSpacing: -0.5, flexShrink: 1 },
  qosh: {
    position: "absolute",
    right: 16,
    bottom: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: color.brand,
    ...shadow.card,
  },
  qoshText: { fontSize: 14.5, fontWeight: "800", color: "#ffffff" },
  root: { flex: 1, backgroundColor: color.background },

  head: {
    paddingHorizontal: space.lg,
    paddingTop: 6,
    paddingBottom: space.sm,
    gap: space.md,
  },
  headRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  count: { fontSize: 13, color: color.mutedForeground, marginLeft: 4 },

  search: {
    height: 56,
    backgroundColor: color.card,
    borderRadius: radius.card,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 8,
    paddingRight: 14,
    gap: 10,
    ...shadow.card,
  },
  searchIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: color.brandSoft, alignItems: "center", justifyContent: "center" },
  searchText: { flex: 1, fontSize: font.body, fontWeight: "700", color: color.foreground },
  /* `JoylarYozuvi` uchun — `flex` siz (sababi o'sha komponent izohida) */
  searchJoy: { fontSize: font.body, fontWeight: "700", color: color.foreground },
  searchPlaceholder: { fontWeight: "500", color: color.faintText },

  chipRow: { flexDirection: "row", gap: 7, alignItems: "center", flexWrap: "wrap" },
  filterBtn: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: color.foreground,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  /* Fon `color.foreground` — yozuv ham mavzu bilan o'zgaradi:
     qattiq "#fff" qorong'i rejimda oq fonda oq bo'lib yo'qolardi
     (2026-09-20 avtomatik tekshiruvi) */
  filterText: { fontSize: 13, fontWeight: "600", color: color.card },
  filterBadge: {
    minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9,
    backgroundColor: color.brand, alignItems: "center", justifyContent: "center",
  },
  filterBadgeText: { fontSize: 10, fontWeight: "700", color: "#fff" },

  activeChip: {
    height: 34,
    paddingLeft: 12,
    paddingRight: 10,
    borderRadius: radius.pill,
    backgroundColor: color.brandSoft,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  activeChipText: { fontSize: 13, fontWeight: "600", color: color.brandText },

  list: { padding: space.lg, paddingTop: space.sm, gap: space.md },
}));
