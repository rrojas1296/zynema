import BottomSheet, {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  type BottomSheetBackgroundProps,
} from "@gorhom/bottom-sheet";
import type { ReactNode } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { Modal, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useTheme } from "@/hooks/use-theme";
import { mobileGradients } from "@/constants/design-tokens";

const styles = StyleSheet.create({
  root: { flex: 1 },
  compact: { width: "100%", maxWidth: 576, alignSelf: "center" },
  background: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1 },
});

function SheetBackground({ style }: BottomSheetBackgroundProps) {
  return (
    <LinearGradient
      colors={mobileGradients.panel}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      locations={[0, 0.72]}
      style={style}
      pointerEvents="none"
    />
  );
}

function SheetHandle() {
  const { colors } = useTheme();
  return (
    <View aria-hidden testID="select-sheet-handle" className="h-7 items-center justify-center">
      <View className="h-1 w-10 rounded-full" style={{ backgroundColor: colors.muted }} />
    </View>
  );
}

function SheetBackdrop(props: BottomSheetBackdropProps) {
  return (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      opacity={0.6}
      pressBehavior="close"
      accessible={false}
      accessibilityRole={null}
      accessibilityLabel={null}
      accessibilityHint={null}
    />
  );
}

export function SelectSheet({
  onClose,
  draggable,
  children,
}: {
  onClose: () => void;
  draggable: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const { height } = useWindowDimensions();

  return (
    <Modal
      transparent
      animationType="none"
      // Android requires both flags for the dialog to draw behind the navigation indicator.
      statusBarTranslucent={Platform.OS === "android"}
      navigationBarTranslucent={Platform.OS === "android"}
      onRequestClose={onClose}
    >
      <GestureHandlerRootView
        style={styles.root}
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
      >
        <BottomSheet
          enableDynamicSizing
          maxDynamicContentSize={height * 0.82}
          enablePanDownToClose={draggable}
          enableHandlePanningGesture={draggable}
          enableContentPanningGesture={draggable}
          keyboardBehavior="interactive"
          keyboardBlurBehavior="restore"
          enableBlurKeyboardOnGesture
          android_keyboardInputMode="adjustResize"
          onClose={onClose}
          backdropComponent={SheetBackdrop}
          backgroundComponent={SheetBackground}
          style={draggable ? styles.compact : undefined}
          backgroundStyle={[
            styles.background,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
          handleComponent={SheetHandle}
          accessible={false}
          accessibilityRole={null}
          accessibilityLabel={null}
        >
          {children}
        </BottomSheet>
      </GestureHandlerRootView>
    </Modal>
  );
}
