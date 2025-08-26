import { Platform } from "react-native";

// Import platform-specific implementations
import ShareEventModalIOS from "./ShareEventModal.ios";
import ShareEventModalAndroid from "./ShareEventModal.android";

// Platform-specific component selector
export default function ShareEventModal(props) {
  if (Platform.OS === "ios") {
    return <ShareEventModalIOS {...props} />;
  } else {
    return <ShareEventModalAndroid {...props} />;
  }
}

