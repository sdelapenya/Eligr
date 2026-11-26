import { router } from "expo-router";
import { useMemo } from "react";
import { StyleSheet } from "react-native";

import { getActiveOptions } from "@/domain/filters";

import { RentalIntakeWizard } from "@/components/RentalIntakeWizard";
import { ScreenHeader } from "@/components/ScreenHeader";
import { normalizeFormValues, RentalFormValues } from "@/components/RentalForm";
import { useEligrStore } from "@/store/useEligrStore";
import { showToast } from "@/store/toastStore";
import { goBackOrOptions } from "@/utils/navigation";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";

export default function NewRentalScreen() {
  const styles = useMemo(createStyles, []);
  const addRentalOption = useEligrStore((state) => state.addRentalOption);
  const rentalOptions = useEligrStore((state) => state.rentalOptions);
  const activeCount = getActiveOptions(rentalOptions).length;
  const firstSession = activeCount === 0;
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
    <Screen testID="rental-new-screen">
      <ScreenHeader
        eyebrow="Nueva opción"
        title={firstSession ? "Añade tu primer anuncio" : needsSecond ? "Añade una segunda opción" : "Añade una candidata"}
        description="Elige una captura, pega el anuncio o añade solo lo esencial. Revisarás los datos antes de guardar."
      />

      <Button label="Volver" variant="ghost" icon="arrow-back-outline" onPress={goBackOrOptions} style={styles.backButton} testID="rental-new-back" />

      <RentalIntakeWizard key={`intake-${activeCount}`} onSave={save} />
    </Screen>
  );
}

function createStyles() {
  return StyleSheet.create({
    backButton: { alignSelf: "flex-start", minHeight: 40, paddingHorizontal: 0 },
  });
}
