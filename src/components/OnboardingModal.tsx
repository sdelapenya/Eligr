import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EligrLogo } from "@/components/EligrLogo";
import { PriorityProfileChips } from "@/components/PriorityProfileChips";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Text } from "@/ui/Text";
import { ColorPalette, radius, spacing } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";
import { PriorityProfileId } from "@/domain/priority-profiles";

const STEPS = [
  {
    icon: "clipboard-outline" as const,
    eyebrow: "DECIDE CON CRITERIO",
    title: "Tu búsqueda, más clara",
    body: "Añade anuncios desde Idealista, Fotocasa o WhatsApp. Eligr ordena lo importante para que puedas elegir con calma.",
    highlights: ["Añade anuncios", "Compara lo importante", "Decide con confianza"],
  },
  {
    icon: "checkmark-done-outline" as const,
    eyebrow: "CUANDO YA TIENES OPCIONES",
    title: "Visita y decide",
    body: "Tras cada visita, registra impresiones en un minuto. El ranking te explica ventajas, límites y el siguiente paso.",
    highlights: ["Precio y entrada", "Zona y trayecto", "Tus impresiones"],
  },
];

type OnboardingModalProps = {
  visible: boolean;
  step: number;
  onNext: () => void;
  onComplete: () => void;
  onSkip: () => void;
  onStartFreshSearch?: () => void;
  onApplyProfile?: (profileId: PriorityProfileId) => void;
};

export function OnboardingModal({ visible, step, onNext, onComplete, onSkip, onStartFreshSearch, onApplyProfile }: OnboardingModalProps) {
  const { colors } = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [profileId, setProfileId] = useState<PriorityProfileId>("balanced");
  const current = STEPS[step] ?? STEPS[0];
  const isLast = step >= STEPS.length - 1;

  const applyProfile = () => onApplyProfile?.(profileId);

  const finishPaste = () => {
    applyProfile();
    // A person's first real listing must never be mixed with the optional demo.
    // The demo remains available only through its explicit action below.
    onStartFreshSearch?.();
    onComplete();
    router.push("/rental/new");
  };

  const finishFreshSearch = () => {
    applyProfile();
    onComplete();
    onStartFreshSearch?.();
  };

  const finishDemo = () => {
    applyProfile();
    onComplete();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onSkip} testID="onboarding-modal">
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]} testID="onboarding-screen">
        <View style={styles.header}>
          <EligrLogo size="lg" showTagline />
        </View>

        <View style={styles.content}>
          <Card variant="elevated" style={styles.stepCard} testID="onboarding-step-card">
            <View style={styles.heroRow}>
              <View style={styles.iconWrap}>
                <Ionicons name={current.icon} size={28} color={colors.accentDeep} />
              </View>
              <View style={styles.heroSparkles}>
                <Ionicons name="sparkles" size={18} color={colors.warning} />
                <Text variant="label" style={styles.heroEyebrow}>{current.eyebrow}</Text>
              </View>
            </View>
            <Text variant="label" testID="onboarding-step-label">
              Bienvenida · {step + 1} de {STEPS.length}
            </Text>
            <Text variant="title" style={styles.stepTitle}>
              {current.title}
            </Text>
            <Text style={styles.stepBody}>{current.body}</Text>
            <View style={styles.highlights}>
              {current.highlights.map((highlight) => (
                <View key={highlight} style={styles.highlight}>
                  <Ionicons name="checkmark" size={14} color={colors.accentDeep} />
                  <Text variant="caption" style={styles.highlightText}>{highlight}</Text>
                </View>
              ))}
            </View>
            <View style={styles.dots}>
              {STEPS.map((_, index) => (
                <View key={index} style={[styles.dot, index === step && styles.dotActive]} />
              ))}
            </View>
          </Card>
        </View>

        <View style={styles.footer}>
          {isLast ? (
            <>
              <PriorityProfileChips value={profileId} onChange={setProfileId} />
              <Text variant="caption" style={styles.authNote}>
                Tus datos se guardan en el móvil. Sin cuenta por ahora.
              </Text>
              <Button
                label="Pegar mi primer anuncio"
                icon="clipboard-outline"
                onPress={finishPaste}
                testID="onboarding-finish"
              />
              <Button
                label="Empezar mi búsqueda"
                variant="secondary"
                icon="home-outline"
                onPress={finishFreshSearch}
                testID="onboarding-fresh-search"
              />
              <Button label="Explorar demo" variant="ghost" onPress={finishDemo} testID="onboarding-explore-demo" />
            </>
          ) : (
            <View style={styles.actions}>
              <Button label="Saltar" variant="ghost" onPress={onSkip} testID="onboarding-skip" />
              <Button
                label="Pegar anuncio"
                variant="secondary"
                icon="clipboard-outline"
                onPress={finishPaste}
                testID="onboarding-paste-step"
              />
              <Button label="Siguiente" icon="arrow-forward-outline" onPress={onNext} testID="onboarding-next" />
            </View>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    screen: {
      backgroundColor: colors.background,
      flex: 1,
      paddingHorizontal: spacing.xl,
    },
    header: {
      alignItems: "center",
      paddingTop: spacing.xl,
      paddingBottom: spacing.lg,
    },
    content: {
      flex: 1,
      justifyContent: "center",
    },
    stepCard: {
      alignItems: "flex-start",
      gap: spacing.md,
    },
    iconWrap: {
      alignItems: "center",
      backgroundColor: colors.accentMuted,
      borderRadius: radius.lg,
      height: 56,
      justifyContent: "center",
      width: 56,
    },
    heroRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: spacing.md,
    },
    heroSparkles: {
      alignItems: "flex-start",
      flex: 1,
      gap: spacing.xs,
    },
    heroEyebrow: {
      color: colors.accentDeep,
      letterSpacing: 0.8,
    },
    stepTitle: {
      maxWidth: 320,
    },
    stepBody: {
      color: colors.textSecondary,
      fontSize: 16,
      lineHeight: 24,
      maxWidth: 340,
    },
    highlights: {
      alignSelf: "stretch",
      gap: spacing.sm,
    },
    highlight: {
      alignItems: "center",
      backgroundColor: colors.accentMuted,
      borderRadius: radius.sm,
      flexDirection: "row",
      gap: spacing.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.sm,
    },
    highlightText: {
      color: colors.textSecondary,
    },
    dots: {
      flexDirection: "row",
      gap: spacing.xs,
      marginTop: spacing.sm,
    },
    dot: {
      backgroundColor: colors.border,
      borderRadius: radius.pill,
      height: 8,
      width: 8,
    },
    dotActive: {
      backgroundColor: colors.accent,
      width: 24,
    },
    footer: {
      gap: spacing.sm,
      paddingBottom: spacing.md,
    },
    actions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
      justifyContent: "space-between",
    },
    authNote: {
      marginBottom: spacing.xs,
      textAlign: "center",
    },
  });
}
