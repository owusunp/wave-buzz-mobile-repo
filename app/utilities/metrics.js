import { Dimensions, Platform } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Base calculations
const baseWidth = 375; // iPhone X width as baseline
const baseHeight = 812; // iPhone X height as baseline

// Scale factors
const widthScale = SCREEN_WIDTH / baseWidth;
const heightScale = SCREEN_HEIGHT / baseHeight;
const scale = Math.min(widthScale, heightScale);

// Screen size categories
const isSmallScreen = SCREEN_HEIGHT < 700;
const isMediumScreen = SCREEN_HEIGHT >= 700 && SCREEN_HEIGHT < 800;
const isLargeScreen = SCREEN_HEIGHT >= 800;

// Platform-specific adjustments
const isAndroid = Platform.OS === 'android';
const isIOS = Platform.OS === 'ios';

// Dynamic spacing calculations
const getDynamicSpacing = (baseValue, multiplier = 1) => {
  if (isAndroid) {
    if (isSmallScreen) {
      return baseValue * 0.8 * multiplier;
    } else if (isMediumScreen) {
      return baseValue * 1.0 * multiplier;
    } else {
      return baseValue * 1.2 * multiplier;
    }
  }
  return baseValue * multiplier;
};

// Navigation positioning
const getNavigationTopPosition = () => {
  if (isAndroid) {
    if (isSmallScreen) return 25;
    if (isMediumScreen) return 35;
    return 35;
  }
  return 60; // iOS default
};

const getNavigationBottomPosition = () => {
  if (isAndroid) {
    if (isSmallScreen) return 10;
    if (isMediumScreen) return 15;
    return 20;
  }
  return 20; // iOS default
};

// Search bar positioning
const getSearchMarginTop = () => {
  if (isAndroid) {
    if (isSmallScreen) return 30;
    if (isMediumScreen) return 40;
    return 50;
  }
  return 0; // iOS default
};

// Tab bar positioning
const getTabBarMarginTop = () => {
  if (isAndroid) {
    if (isSmallScreen) return 60;
    if (isMediumScreen) return 70;
    return 80;
  }
  return 0; // iOS default
};

// Content padding
const getContentPaddingTop = () => {
  if (isAndroid) {
    if (isSmallScreen) return 80;
    if (isMediumScreen) return 90;
    return 100;
  }
  return 90; // iOS default
};

// Requests page specific padding
const getRequestsPaddingTop = () => {
  if (isAndroid) {
    if (isSmallScreen) return 45;
    if (isMediumScreen) return 55;
    return 65;
  }
  return 0; // iOS default
};

// Messages screen padding
const getMessagesPaddingTop = () => {
  if (isAndroid) {
    if (isSmallScreen) return 70; // Account for main tabs + sub tabs + spacing
    if (isMediumScreen) return 80;
    return 120;
  }
  return 0; // iOS default - account for navigation height
};

// Header padding for message details
const getHeaderPaddingTop = (insets) => {
  if (isAndroid) {
    if (isSmallScreen) return insets.top + 20;
    if (isMediumScreen) return insets.top + 25;
    return insets.top + 30;
  }
  return 24; // iOS default
};

// Font sizes
const getFontSize = (baseSize) => {
  if (isAndroid) {
    if (isSmallScreen) return baseSize * 0.9;
    if (isMediumScreen) return baseSize * 1.0;
    return baseSize * 1.1;
  }
  return baseSize;
};

// Button heights
const getButtonHeight = (baseHeight) => {
  if (isAndroid) {
    if (isSmallScreen) return baseHeight * 0.9;
    if (isMediumScreen) return baseHeight * 1.0;
    return baseHeight * 1.1;
  }
  return baseHeight;
};

// Padding and margins
const getPadding = (basePadding) => {
  if (isAndroid) {
    if (isSmallScreen) return basePadding * 0.8;
    if (isMediumScreen) return basePadding * 1.0;
    return basePadding * 1.2;
  }
  return basePadding;
};

// Floating action button positioning
const getFABBottomPosition = () => {
  if (isAndroid) {
    if (isSmallScreen) return 100;
    if (isMediumScreen) return 110;
    return 120;
  }
  return 120; // iOS default
};

// Alert positioning
const getAlertPadding = () => {
  if (isAndroid) {
    if (isSmallScreen) return 24;
    if (isMediumScreen) return 28;
    return 32;
  }
  return 24; // iOS default
};

export default {
  // Screen dimensions
  screenWidth: SCREEN_WIDTH,
  screenHeight: SCREEN_HEIGHT,
  
  // Scale factors
  scale,
  widthScale,
  heightScale,
  
  // Screen size flags
  isSmallScreen,
  isMediumScreen,
  isLargeScreen,
  
  // Platform flags
  isAndroid,
  isIOS,
  
  // Dynamic functions
  getDynamicSpacing,
  getNavigationTopPosition,
  getNavigationBottomPosition,
  getSearchMarginTop,
  getTabBarMarginTop,
  getContentPaddingTop,
  getRequestsPaddingTop,
  getMessagesPaddingTop,
  getHeaderPaddingTop,
  getFontSize,
  getButtonHeight,
  getPadding,
  getFABBottomPosition,
  getAlertPadding,
  
  // Common sizes
  basePadding: SCREEN_WIDTH * 0.05,
  baseFontSize: SCREEN_WIDTH * 0.04,
  
  // Standard spacing values
  spacing: {
    xs: getDynamicSpacing(4),
    sm: getDynamicSpacing(8),
    md: getDynamicSpacing(16),
    lg: getDynamicSpacing(24),
    xl: getDynamicSpacing(32),
    xxl: getDynamicSpacing(48),
  },
  
  // Standard font sizes
  fontSize: {
    xs: getFontSize(12),
    sm: getFontSize(14),
    md: getFontSize(16),
    lg: getFontSize(18),
    xl: getFontSize(20),
    xxl: getFontSize(24),
    xxxl: getFontSize(28),
  },
  
  // Standard button heights
  buttonHeight: {
    sm: getButtonHeight(32),
    md: getButtonHeight(44),
    lg: getButtonHeight(56),
  },
}; 