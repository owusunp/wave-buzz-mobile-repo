import { Platform } from "react-native";

// Import platform-specific implementations
import CheckoutPopupIOS from "./CheckoutPopup.ios";
import CheckoutPopupAndroid from "./CheckoutPopup.android";

// Platform-specific component selector
export default function CheckoutPopup(props) {
  if (Platform.OS === "ios") {
    return <CheckoutPopupIOS {...props} />;
      } else {
    return <CheckoutPopupAndroid {...props} />;
  }
}
