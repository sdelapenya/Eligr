import { router } from "expo-router";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { ScreenHeader } from "@/components/ScreenHeader";
import { getActiveOptions } from "@/domain/filters";
import { normalizeFormValues, RentalForm, RentalFormValues } from "@/components/RentalForm";
import { useEligrStore } from "@/store/useEligrStore";
import { showToast } from "@/store/toastStore";
import { goBackOrOptions } from "@/utils/navigation";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { spacing } from "@/ui/theme";

export default function FullRentalFormScreen() {
  const styles = useMemo(createStyles, []);
  const addRentalOption = useEligrStore((state) => state.addRentalOption);
  const rentalOptions = useEligrStore((state) => state.rentalOptions);
  const activeCount = getActiveOptions(rentalOptions).length;
  const needsSecond = activeCount === 1;

  const save = (values: RentalFormValues) => {
    const countBefore = activeCount;
    const added = addRentalOption(normalizeFormValues(values));
    if (!added) {
      showToast("No se pudo guardar la opción. Inténtalo de nuevo.");
      return;
    }
    if (countBefore === 0) {
      showToast("Primera opción guardada. Añade otra para ver el ranking.");
      goBackOrOptions();
      return;
    }
    if (countBefore === 1) {
      showToast("¡Dos opciones! Mira quién va ganando.");
      router.replace("/ranking");
      return;
    }
    showToast("Opción guardada");
    goBackOrOptions();
  };

  return (
    <Screen testID="rental-full-form-screen">
      <View style={styles.topBar}>
        <ScreenHeader
          eyebrow="Formulario completo"
          title="Todos los campos en una pantalla"
          description="Úsalo si prefieres editar todo de golpe. Para pegar anuncios, el asistente guiado está en «Nueva opción»."
        />
      </View>

      <Button label="Volver" variant="ghost" icon="arrow-back-outline" onPress={goBackOrOptions} testID="rental-full-form-back" />

      <Card variant="accent" style={styles.nudge} testID="rental-full-form-wizard-nudge">
          <Text variant="subtitle">¿Tienes el texto del anuncio?</Text>
          <Text>En «Nueva opción» pegas Idealista, Fotocasa o WhatsApp y detectamos precio y zona automáticamente.</Text>
          <View style={styles.nudgeActions}>
            <Button
              label="Ir al asistente"
              variant="secondary"
              icon="clipboard-outline"
              onPress={() => router.replace("/rental/new")}
              testID="rental-full-form-wizard-link"
            />
            <Button
              label="Añadir rápido"
              variant="secondary"
              icon="flash-outline"
              onPress={() => router.replace("/rental/quick")}
              testID="rental-full-form-quick-link"
            />
          </View>
      </Card>

      {needsSecond ? (
        <Card variant="muted" style={styles.nudge} testID="rental-full-form-second-hint">
          <Text variant="subtitle">1 de 2 para comparar</Text>
          <Text>Al guardar la segunda opción iremos al ranking para ver quién va ganando.</Text>
        </Card>
      ) : null}

      <RentalForm submitLabel="Guardar opción" onSubmit={save} />
    </Screen>
  );
}

function createStyles() {
  return StyleSheet.create({
    topBar: {
      alignItems: "flex-start",
      flexDirection: "row",
      gap: spacing.md,
      justifyContent: "space-between",
    },
    nudge: {
      gap: spacing.sm,
    },
    nudgeActions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
  });
}
