import { useFonts } from "expo-font";

// Font mapping object
const FONTS = {
  "WantedSans-Regular": require("../../assets/public/fonts/WantedSans-Regular.otf"),
  "WantedSans-Medium": require("../../assets/public/fonts/WantedSans-Medium.otf"),
  "WantedSans-SemiBold": require("../../assets/public/fonts/WantedSans-SemiBold.otf"),
  "WantedSans-Bold": require("../../assets/public/fonts/WantedSans-Bold.otf"),
  "WantedSans-ExtraBold": require("../../assets/public/fonts/WantedSans-ExtraBold.otf"),
  "WantedSans-Black": require("../../assets/public/fonts/WantedSans-Black.otf"),
  "WantedSans-ExtraBlack": require("../../assets/public/fonts/WantedSans-ExtraBlack.otf"),
  "WantedSans-Variable": require("../../assets/public/fonts/WantedSans-Variable.ttf"),
};

// Font weight mapping for cleaner usage
const FONT_WEIGHTS = {
  regular: "WantedSans-Regular",
  medium: "WantedSans-Medium",
  semibold: "WantedSans-SemiBold",
  bold: "WantedSans-Bold",
  extrabold: "WantedSans-ExtraBold",
  black: "WantedSans-Black",
  extrablack: "WantedSans-ExtraBlack",
  variable: "WantedSans-Variable",
};

// Custom hook to use fonts
export const useFont = (weight = "regular") => {
  const [fontsLoaded] = useFonts(FONTS);

  const fontFamily = FONT_WEIGHTS[weight.toLowerCase()] || FONT_WEIGHTS.regular;

  return {
    fontFamily: fontsLoaded ? fontFamily : "System", // Fallback to system font
    fontsLoaded,
  };
};

// Alternative function-based approach for use in StyleSheet objects
export const getFont = (weight = "regular") => {
  const fontFamily = FONT_WEIGHTS[weight.toLowerCase()] || FONT_WEIGHTS.regular;
  return fontFamily;
};

// Font utility functions for direct use
export const fonts = {
  regular: () => getFont("regular"),
  medium: () => getFont("medium"),
  semibold: () => getFont("semibold"),
  bold: () => getFont("bold"),
  extrabold: () => getFont("extrabold"),
  black: () => getFont("black"),
  extrablack: () => getFont("extrablack"),
  variable: () => getFont("variable"),
};

// Provider component to wrap your app
export default function FontProvider({ children }) {
  const [fontsLoaded] = useFonts(FONTS);

  if (!fontsLoaded) {
    return null; // or a loading screen
  }

  return children;
}
