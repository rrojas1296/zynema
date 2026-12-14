import type { PropsWithChildren } from "react";
import { Modal } from "react-native";

export type EpisodeDialogSurfaceProps = PropsWithChildren<{
  titleId: string;
  onClose: () => void;
}>;

export function EpisodeDialogSurface({ onClose, children }: EpisodeDialogSurfaceProps) {
  return (
    <Modal
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
      supportedOrientations={["portrait", "landscape"]}
    >
      {children}
    </Modal>
  );
}
