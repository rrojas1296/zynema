import { cssInterop } from "nativewind";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { GestureHandlerRootView } from "react-native-gesture-handler";

// These third-party views do not participate in NativeWind's core RN mappings.
cssInterop(Image, { className: "style" });
cssInterop(LinearGradient, { className: "style" });
cssInterop(GestureHandlerRootView, { className: "style" });
