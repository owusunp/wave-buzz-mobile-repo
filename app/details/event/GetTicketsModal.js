import { Platform } from "react-native";

// Import platform-specific implementations
import GetTicketsModalIOS from "./GetTicketsModal.ios";
import GetTicketsModalAndroid from "./GetTicketsModal.android";

// Platform-specific component selector
export default function GetTicketsModal(props) {
  if (Platform.OS === "ios") {
    return <GetTicketsModalIOS {...props} />;
  } else {
    return <GetTicketsModalAndroid {...props} />;
  }
}
