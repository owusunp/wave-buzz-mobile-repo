import React from "react";
import { Platform } from "react-native";

// Platform-specific imports
import SurfPostPopupIOS from "./post.ios";

const SurfPostPopup = ({ visible, onClose, onPostCreated }) => {
  // Only iOS uses this component as a modal
  // Android will navigate to the screen directly via React Navigation
  if (Platform.OS === "ios") {
    return <SurfPostPopupIOS visible={visible} onClose={onClose} onPostCreated={onPostCreated} />;
  }
  
  // Android: Return null since it's handled by navigation
  return null;
};

export default SurfPostPopup;
