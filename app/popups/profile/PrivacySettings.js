import React from "react";
import { Platform } from "react-native";

// Platform-specific imports
import PrivacySettingsPopupIOS from "./PrivacySettings.ios";

const PrivacySettings = ({ visible, onClose }) => {
  // Only iOS uses this component as a modal
  // Android will navigate to the screen directly via React Navigation
  if (Platform.OS === "ios") {
    return <PrivacySettingsPopupIOS visible={visible} onClose={onClose} />;
  }
  
  // Android: Return null since it's handled by navigation
  return null;
};

export default PrivacySettings;
