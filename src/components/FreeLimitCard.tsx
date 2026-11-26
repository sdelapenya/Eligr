import { Href, router } from "expo-router";
import { StyleSheet, View } from "react-native";

import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Text } from "@/ui/Text";
import { spacing } from "@/ui/theme";

type FreeLimitCardProps = {
  activeCount: number;
  onViewDiscarded?: () => void;
};

export function FreeLimitCard({ activeCount, onViewDiscarded }: FreeLimitCardProps) {
  return (
    <Card variant="muted" testID="free-limit-card">
      <Text variant="subtitle">Organiza tus opciones</Text>
      <Text>
        Tienes {activeCount} opciones activas. Marca como descartadas las que ya no quieras comparar para mantener la lista clara.
      </Text>
      <View style={styles.actions}>
        {onViewDiscarded ? (
          <Button label="Ver descartadas" variant="secondary" icon="archive-outline" onPress={onViewDiscarded} />
        ) : null}
        <Button
          label="Ver premium"
          variant="secondary"
          icon="sparkles-outline"
          onPress={() => router.push("/(tabs)/premium" as Href)}
          testID="free-limit-premium-button"
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
});
