import React from "react";
import { Platform } from "react-native";

// Platform-specific imports
import CollegeInfoPopupIOS from "./collegeInfo.ios";

const CollegeInfoPopup = ({ visible, onClose, college }) => {
  // Only iOS uses this component as a modal
  // Android will navigate to the screen directly via React Navigation
  if (Platform.OS === "ios") {
    return <CollegeInfoPopupIOS visible={visible} onClose={onClose} college={college} />;
  }
  
  // Android: Return null since it's handled by navigation
  return null;
};

export default CollegeInfoPopup;