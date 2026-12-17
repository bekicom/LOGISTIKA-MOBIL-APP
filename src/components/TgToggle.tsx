/**
 * «Ochiq manbalardan» — lentada ochiq manbalardan yig'ilgan e'lonlar ham
 * ko'rinsinmi (webdagi bilan bir xil, TZ-2 §12: tarmoq nomi aytilmaydi).
 * O'chirilsa faqat odamlar o'zi joylagan e'lonlar (`tg=0`).
 *
 * RN'ning o'z `Switch` i ishlatilmadi: iOS'da u 51×31 va 34 px lik filtr
 * qatoriga sig'maydi, Android'da esa boshqacha ko'rinadi.
 */
import { useEffect, useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { Text } from "@/components/Text";
import { useTgLenta } from "@/lib/tg-lenta";
import { SPRING, useReduceMotion } from "@/lib/motion";
import { color, radius, themed } from "@/lib/theme";
import { t } from "@/lib/i18n";

const YO_L = 38 - 18 - 4; // yo'lak kengligi − tugmacha − ikki chekka

export function TgToggle() {
  const [on, set] = useTgLenta();
  const reduce = useReduceMotion();
  const [x] = useState(() => new Animated.Value(on ? 1 : 0));

  useEffect(() => {
    if (reduce) {
      x.setValue(on ? 1 : 0);
      return;
    }
    Animated.spring(x, { toValue: on ? 1 : 0, useNativeDriver: true, ...SPRING }).start();
  }, [on, reduce, x]);

  return (
    <Pressable
      onPress={() => set(!on)}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={t("tz2.manbaHint")}
      hitSlop={4}
      style={({ pressed }) => [s.pill, pressed && { opacity: 0.8 }]}
    >
      <View style={[s.track, { backgroundColor: on ? color.brand : color.border }]}>
        <Animated.View
          style={[
            s.knob,
            { transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, YO_L] }) }] },
          ]}
        />
      </View>
      <Text style={[s.yozuv, on && { color: color.foreground }]}>{t("tz2.manbalardan")}</Text>
    </Pressable>
  );
}

const s = themed(() => ({
  pill: {
    height: 34,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: color.card,
    borderWidth: 1,
    borderColor: color.border,
  },
  yozuv: { fontSize: 13, fontWeight: "600", color: color.mutedForeground },
  track: { width: 38, height: 22, borderRadius: 11, padding: 2, justifyContent: "center" },
  knob: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#ffffff",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
}));
