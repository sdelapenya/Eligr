import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { isDiscarded } from "@/domain/filters";
import { RentalOption, RentalStatus } from "@/domain/types";
import { Text } from "@/ui/Text";
import { ColorPalette, radius, spacing } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";

type RentalQuickActionsSheetProps = {
  option: RentalOption;
  visible: boolean;
  onClose: () => void;
  onViewDetails: () => void;
  onEdit: () => void;
  onSetStatus: (status: RentalStatus) => void;
};

export function RentalQuickActionsSheet({ option, visible, onClose, onViewDetails, onEdit, onSetStatus }: RentalQuickActionsSheetProps) {
  const { colors } = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const discarded = isDiscarded(option);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
      accessibilityViewIsModal
      testID="rental-quick-actions-sheet"
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar acciones rápidas"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
          testID="rental-quick-actions-backdrop"
        />
        <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheet} bounces={false} accessibilityViewIsModal>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={styles.titleCopy}>
              <Text variant="label">ACCIONES RÁPIDAS</Text>
              <Text variant="subtitle" numberOfLines={2}>{option.title}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onClose} hitSlop={10} style={styles.closeButton} testID="rental-quick-actions-close">
              <Ionicons name="close" size={22} color={colors.accentDeep} />
            </Pressable>
          </View>

          <ActionRow icon="eye-outline" label="Ver detalle" onPress={onViewDetails} testID="rental-quick-actions-detail" />
          <ActionRow icon="create-outline" label="Editar anuncio" onPress={onEdit} testID="rental-quick-actions-edit" />
          {discarded ? (
            <ActionRow icon="refresh-outline" label="Reactivar anuncio" onPress={() => onSetStatus("new")} testID="rental-quick-actions-reactivate" />
          ) : (
            <>
              <ActionRow icon="heart-outline" label="Marcar como finalista" onPress={() => onSetStatus("favorite")} testID="rental-quick-actions-favorite" />
              <ActionRow icon="archive-outline" label="Descartar anuncio" destructive onPress={() => onSetStatus("discarded")} testID="rental-quick-actions-discard" />
            </>
          )}
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.cancel} testID="rental-quick-actions-cancel">
            <Text variant="subtitle">Cancelar</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

function ActionRow({ icon, label, onPress, destructive = false, testID }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; destructive?: boolean; testID: string }) {
  const { colors } = useThemeColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.actionPressed]} testID={testID}>
      <Ionicons name={icon} size={20} color={destructive ? colors.danger : colors.accentDeep} />
      <Text variant="subtitle" style={destructive ? { color: colors.danger } : undefined}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={destructive ? colors.danger : colors.muted} />
    </Pressable>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    overlay: { backgroundColor: "rgba(20, 29, 27, 0.42)", flex: 1, justifyContent: "flex-end" },
    sheetScroll: { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: "84%" },
    sheet: { gap: spacing.xs, padding: spacing.lg, paddingBottom: spacing.xl },
    handle: { alignSelf: "center", backgroundColor: colors.border, borderRadius: radius.pill, height: 4, marginBottom: spacing.xs, width: 42 },
    header: { alignItems: "flex-start", flexDirection: "row", gap: spacing.md, justifyContent: "space-between", marginBottom: spacing.sm },
    titleCopy: { flex: 1, gap: 2 },
    closeButton: { alignItems: "center", backgroundColor: colors.accentMuted, borderRadius: radius.pill, height: 36, justifyContent: "center", width: 36 },
    cancel: { alignItems: "center", marginTop: spacing.xs, minHeight: 46, justifyContent: "center" },
  });
}

const styles = StyleSheet.create({
  action: { alignItems: "center", flexDirection: "row", gap: spacing.md, minHeight: 52, paddingHorizontal: spacing.xs },
  actionPressed: { opacity: 0.62 },
});
