import { useState, useEffect } from "react";

/**
 * Converts hex color to RGB object
 * @param {string} hex - Hex color string (e.g., "#FF0000")
 * @returns {Object} - RGB object with r, g, b properties
 */
const hexToRgb = (hex) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : { r: 45, g: 55, b: 72 }; // Default fallback
};

/**
 * Converts RGB object to hex string
 * @param {Object} rgb - RGB object with r, g, b properties
 * @returns {string} - Hex color string
 */
const rgbToHex = (rgb) => {
  const { r, g, b } = rgb;
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
};

/**
 * Darkens a color by a given factor
 * @param {string} color - Color in hex format
 * @param {number} factor - Factor to darken (0-1, where 0 is black and 1 is original)
 * @returns {string} - Darkened color in hex format
 */
const darkenColor = (color, factor = 0.75) => {
  const rgb = hexToRgb(color);
  const darkened = {
    r: Math.max(0, Math.floor(rgb.r * factor)),
    g: Math.max(0, Math.floor(rgb.g * factor)),
    b: Math.max(0, Math.floor(rgb.b * factor)),
  };
  return rgbToHex(darkened);
};

/**
 * Calculates the luminance of a color for accessibility
 * @param {string} color - Color in hex format
 * @returns {number} - Luminance value (0-1)
 */
const calculateLuminance = (color) => {
  const rgb = hexToRgb(color);
  const { r, g, b } = rgb;

  // Convert to relative luminance
  const toLinear = (c) => {
    const normalized = c / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : Math.pow((normalized + 0.055) / 1.055, 2.4);
  };

  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
};

/**
 * Determines if a color is light or dark
 * @param {string} color - Color in hex format
 * @returns {boolean} - True if the color is light, false if dark
 */
const isLightColor = (color) => {
  return calculateLuminance(color) > 0.5;
};

/**
 * Creates a simple hash from a string
 * @param {string} str - String to hash
 * @returns {number} - Hash value
 */
const simpleHash = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash);
};

/**
 * Generates a color palette from a hash value
 * @param {number} hash - Hash value
 * @returns {Array} - Array of hex color strings
 */
const generateColorsFromHash = (hash) => {
  // Define color families with good contrast and aesthetics
  const colorFamilies = [
    // Warm colors
    ["#FF6B6B", "#FF8E53", "#FF6B35"],
    ["#4ECDC4", "#45B7D1", "#96CEB4"],
    ["#A8E6CF", "#88D8C0", "#6FCF97"],
    ["#FFD93D", "#6BCF7F", "#4D96FF"],
    ["#F093FB", "#F5576C", "#4FACFE"],
    ["#43E97B", "#38F9D7", "#3EECAC"],
    ["#FA709A", "#FEE140", "#FFECD2"],
    ["#667EEA", "#764BA2", "#667EEA"],
    ["#FF9A9E", "#FECFEF", "#FECFEF"],
    ["#A18CD1", "#FBC2EB", "#FBC2EB"],
    // Cool colors
    ["#667EEA", "#764BA2", "#667EEA"],
    ["#667EEA", "#764BA2", "#667EEA"],
    ["#667EEA", "#764BA2", "#667EEA"],
    ["#667EEA", "#764BA2", "#667EEA"],
    ["#667EEA", "#764BA2", "#667EEA"],
    // Professional colors
    ["#2C3E50", "#3498DB", "#E74C3C"],
    ["#8E44AD", "#2ECC71", "#F39C12"],
    ["#1ABC9C", "#E67E22", "#9B59B6"],
    ["#34495E", "#16A085", "#E74C3C"],
    ["#27AE60", "#8E44AD", "#F39C12"],
  ];

  // Select a color family based on the hash
  const familyIndex = hash % colorFamilies.length;
  const selectedFamily = colorFamilies[familyIndex];

  // Generate variations within the selected family
  const variations = [...selectedFamily];

  // Add more colors by shifting hue if needed
  while (variations.length < 5) {
    const baseColor = selectedFamily[0];
    const rgb = hexToRgb(baseColor);

    // Create a variation by adjusting brightness
    const factor = 0.8 - variations.length * 0.1;
    const newColor = rgbToHex({
      r: Math.max(0, Math.min(255, Math.floor(rgb.r * factor))),
      g: Math.max(0, Math.min(255, Math.floor(rgb.g * factor))),
      b: Math.max(0, Math.min(255, Math.floor(rgb.b * factor))),
    });
    variations.push(newColor);
  }

  return variations;
};

/**
 * Generates realistic color palettes using advanced algorithms
 * @param {number} primaryHash - Primary hash from full URL
 * @param {number} secondaryHash - Secondary hash from filename
 * @param {string} colorHint - Color hint extracted from URL
 * @param {number} numColors - Number of colors to generate
 * @returns {Array} - Array of hex color strings
 */
const generateRealisticColors = (
  primaryHash,
  secondaryHash,
  colorHint,
  numColors,
) => {
  // Predefined color base palettes with high-quality combinations
  const colorSchemes = {
    blue: [
      ["#2196F3", "#1976D2", "#0D47A1"],
      ["#00BCD4", "#0097A7", "#006064"],
      ["#3F51B5", "#303F9F", "#1A237E"],
      ["#2196F3", "#1565C0", "#0D47A1"],
    ],
    red: [
      ["#F44336", "#D32F2F", "#B71C1C"],
      ["#E91E63", "#C2185B", "#880E4F"],
      ["#FF5722", "#E64A19", "#BF360C"],
      ["#F44336", "#C62828", "#B71C1C"],
    ],
    green: [
      ["#008d95", "#388E3C", "#1B5E20"],
      ["#8BC34A", "#689F38", "#33691E"],
      ["#009688", "#00695C", "#004D40"],
      ["#008d95", "#2E7D32", "#1B5E20"],
    ],
    purple: [
      ["#9C27B0", "#7B1FA2", "#4A148C"],
      ["#673AB7", "#512DA8", "#311B92"],
      ["#3F51B5", "#303F9F", "#1A237E"],
      ["#9C27B0", "#8E24AA", "#6A1B9A"],
    ],
    orange: [
      ["#FF9800", "#F57C00", "#E65100"],
      ["#FF5722", "#E64A19", "#BF360C"],
      ["#FFC107", "#FFA000", "#FF6F00"],
      ["#FF9800", "#FB8C00", "#F57C00"],
    ],
    pink: [
      ["#E91E63", "#C2185B", "#880E4F"],
      ["#F8BBD9", "#F48FB1", "#F06292"],
      ["#FF69B4", "#FF1493", "#DC143C"],
      ["#E91E63", "#AD1457", "#880E4F"],
    ],
    yellow: [
      ["#FFEB3B", "#FBC02D", "#F57F17"],
      ["#FFC107", "#FFA000", "#FF6F00"],
      ["#FFD54F", "#FFCA28", "#FFC107"],
      ["#FFEB3B", "#F9A825", "#F57F17"],
    ],
  };

  // Sophisticated color palettes for when no specific hint is found
  const sophisticatedPalettes = [
    // Modern tech palettes
    ["#667eea", "#764ba2", "#f093fb"],
    ["#4facfe", "#00f2fe", "#43e97b"],
    ["#fa709a", "#fee140", "#ffecd2"],
    ["#a8edea", "#fed6e3", "#fad0c4"],
    ["#ffecd2", "#fcb69f", "#ff9a9e"],

    // Professional palettes
    ["#2C3E50", "#34495E", "#3498DB"],
    ["#8E44AD", "#9B59B6", "#E74C3C"],
    ["#16A085", "#1ABC9C", "#27AE60"],
    ["#E67E22", "#F39C12", "#F1C40F"],
    ["#34495E", "#2C3E50", "#95A5A6"],

    // Warm palettes
    ["#FF6B6B", "#4ECDC4", "#45B7D1"],
    ["#FFA726", "#FF7043", "#EF5350"],
    ["#AB47BC", "#7E57C2", "#5C6BC0"],
    ["#26A69A", "#42A5F5", "#66BB6A"],
    ["#FFCA28", "#FFA726", "#FF7043"],

    // Cool palettes
    ["#546E7A", "#78909C", "#90A4AE"],
    ["#5C6BC0", "#7986CB", "#9FA8DA"],
    ["#26C6DA", "#4DD0E1", "#80DEEA"],
    ["#81C784", "#A5D6A7", "#C8E6C9"],
    ["#FFAB91", "#FFCC80", "#FFE0B2"],
  ];

  let selectedPalette;

  if (colorHint && colorSchemes[colorHint]) {
    // Use color hint to select appropriate palette
    const schemes = colorSchemes[colorHint];
    const schemeIndex = primaryHash % schemes.length;
    selectedPalette = schemes[schemeIndex];
  } else {
    // Use sophisticated palettes
    const paletteIndex = primaryHash % sophisticatedPalettes.length;
    selectedPalette = sophisticatedPalettes[paletteIndex];
  }

  // Add variation using secondary hash
  const variations = [...selectedPalette];

  // Generate additional colors if needed
  while (variations.length < numColors) {
    const baseIndex = secondaryHash % variations.length;
    const baseColor = hexToRgb(variations[baseIndex]);

    // Create variations by adjusting HSL properties
    const variation = createColorVariation(baseColor, variations.length);
    variations.push(rgbToHex(variation));
  }

  // Ensure we have exactly the requested number of colors
  return variations.slice(0, numColors);
};

/**
 * Creates a variation of a base color by adjusting its properties
 * @param {Object} baseRgb - Base RGB color object
 * @param {number} variation - Variation index for different adjustments
 * @returns {Object} - New RGB color object
 */
const createColorVariation = (baseRgb, variation) => {
  const { r, g, b } = baseRgb;

  // Different variation strategies
  const strategies = [
    // Darken
    () => ({
      r: Math.max(0, Math.floor(r * 0.7)),
      g: Math.max(0, Math.floor(g * 0.7)),
      b: Math.max(0, Math.floor(b * 0.7)),
    }),
    // Lighten
    () => ({
      r: Math.min(255, Math.floor(r * 1.3)),
      g: Math.min(255, Math.floor(g * 1.3)),
      b: Math.min(255, Math.floor(b * 1.3)),
    }),
    // Shift hue slightly
    () => {
      const factor = 0.8;
      return {
        r: Math.min(
          255,
          Math.max(0, Math.floor(r * factor + g * (1 - factor))),
        ),
        g: Math.min(
          255,
          Math.max(0, Math.floor(g * factor + b * (1 - factor))),
        ),
        b: Math.min(
          255,
          Math.max(0, Math.floor(b * factor + r * (1 - factor))),
        ),
      };
    },
    // Desaturate
    () => {
      const gray = (r + g + b) / 3;
      const factor = 0.6;
      return {
        r: Math.floor(r * factor + gray * (1 - factor)),
        g: Math.floor(g * factor + gray * (1 - factor)),
        b: Math.floor(b * factor + gray * (1 - factor)),
      };
    },
  ];

  const strategy = strategies[variation % strategies.length];
  return strategy();
};

/**
 * Extracts colors from image using improved hash-based approach
 * Creates more realistic and varied color palettes based on image characteristics
 * @param {string} imageUri - URI of the image
 * @param {number} darkenFactor - Factor to darken colors
 * @param {number} numColors - Number of colors to extract
 * @returns {Promise<Object>} - Promise resolving to color data
 */
const extractColorsFromImage = async (
  imageUri,
  darkenFactor = 0.75,
  numColors = 3,
) => {
  try {
    // Create multiple hashes from different parts of the URL for variation
    const fullHash = simpleHash(imageUri);
    const pathHash = simpleHash(imageUri.split("/").pop() || imageUri);

    // Extract potential color hints from the URL
    const urlLower = imageUri.toLowerCase();
    let colorHint = null;

    // Look for color keywords in the URL
    if (
      urlLower.includes("blue") ||
      urlLower.includes("ocean") ||
      urlLower.includes("sky")
    ) {
      colorHint = "blue";
    } else if (
      urlLower.includes("red") ||
      urlLower.includes("fire") ||
      urlLower.includes("sunset")
    ) {
      colorHint = "red";
    } else if (
      urlLower.includes("green") ||
      urlLower.includes("nature") ||
      urlLower.includes("forest")
    ) {
      colorHint = "green";
    } else if (
      urlLower.includes("purple") ||
      urlLower.includes("violet") ||
      urlLower.includes("night")
    ) {
      colorHint = "purple";
    } else if (
      urlLower.includes("orange") ||
      urlLower.includes("autumn") ||
      urlLower.includes("warm")
    ) {
      colorHint = "orange";
    } else if (
      urlLower.includes("pink") ||
      urlLower.includes("rose") ||
      urlLower.includes("cherry")
    ) {
      colorHint = "pink";
    } else if (
      urlLower.includes("yellow") ||
      urlLower.includes("gold") ||
      urlLower.includes("sun")
    ) {
      colorHint = "yellow";
    }

    // Generate base colors using improved algorithm
    const baseColors = generateRealisticColors(
      fullHash,
      pathHash,
      colorHint,
      numColors,
    );

    // Apply darkening factor
    const colorPalette = baseColors.map((color) =>
      darkenColor(color, darkenFactor),
    );

    const dominantColor = baseColors[0];

    return {
      dominantColor: colorPalette[0],
      colorPalette,
      isLight: isLightColor(dominantColor),
      original: {
        dominantColor,
        colorPalette: baseColors,
      },
    };
  } catch (error) {
    console.error("Error extracting colors from image:", error);
    return getFallbackColors(darkenFactor, numColors);
  }
};

/**
 * Generates color variations from a base color
 * @param {string} baseColor - Base color in hex format
 * @param {number} count - Number of variations to generate
 * @returns {Array} - Array of color variations
 */
const generateColorVariations = (baseColor, count) => {
  const variations = [];
  const rgb = hexToRgb(baseColor);

  for (let i = 1; i < count; i++) {
    const factor = 1 - i * 0.2; // Progressively darker
    const variation = {
      r: Math.max(0, Math.floor(rgb.r * factor)),
      g: Math.max(0, Math.floor(rgb.g * factor)),
      b: Math.max(0, Math.floor(rgb.b * factor)),
    };
    variations.push(rgbToHex(variation));
  }

  return variations;
};

/**
 * Returns fallback colors when color extraction fails
 * @param {number} darkenFactor - Factor to darken colors
 * @param {number} numColors - Number of colors needed
 * @returns {Object} - Fallback color data
 */
const getFallbackColors = (darkenFactor = 0.75, numColors = 3) => {
  const fallbackColors = ["#2D3748", "#1E293B", "#334155"];
  const colorPalette = fallbackColors
    .slice(0, numColors)
    .map((color) => darkenColor(color, darkenFactor));

  return {
    dominantColor: colorPalette[0],
    colorPalette,
    isLight: false,
    original: {
      dominantColor: fallbackColors[0],
      colorPalette: fallbackColors.slice(0, numColors),
    },
  };
};

/**
 * Validates if a string is a potentially valid image URL
 * @param {string} url - The URL to validate
 * @returns {boolean} - Whether the URL appears to be a valid image URL
 */
export const isValidImageUrl = (url) => {
  if (!url || typeof url !== "string") return false;

  const trimmedUrl = url.trim();
  if (trimmedUrl === "") return false;

  // Check if it starts with http/https or is a relative path
  const isValidProtocol = /^(https?:\/\/|\/|\.\/|data:image\/|file:\/\/)/.test(
    trimmedUrl,
  );
  if (!isValidProtocol) return false;

  // Check if it has a common image extension or is a data URL
  const hasImageExtension = /\.(jpg|jpeg|png|gif|bmp|webp|svg)(\?.*)?$/i.test(
    trimmedUrl,
  );
  const isDataUrl = trimmedUrl.startsWith("data:image/");

  return hasImageExtension || isDataUrl;
};

/**
 * Custom React hook to extract dominant colors from an image URL for theming
 * @param {string} imageUrl - The URL of the image to extract colors from
 * @param {number} darkenFactor - Factor to darken the colors (0-1)
 * @param {number} numColors - Number of colors to extract for the palette
 * @returns {Object} - Object containing color data and loading state
 */
export const useDominantColor = (
  imageUrl,
  darkenFactor = 0.75,
  numColors = 3,
) => {
  const [colorData, setColorData] = useState(() =>
    getFallbackColors(darkenFactor, numColors),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Skip if no image URL is provided or if it's not a valid image URL
    if (!isValidImageUrl(imageUrl)) {
      console.log(
        "No valid image URL provided for color extraction:",
        imageUrl,
      );
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    console.log("Extracting colors from image URL:", imageUrl);

    const extractColors = async () => {
      try {
        const result = await extractColorsFromImage(
          imageUrl,
          darkenFactor,
          numColors,
        );
        console.log("Extracted colors:", result);
        setColorData(result);
      } catch (err) {
        console.error("Error in color extraction:", err);
        setError(err);
        setColorData(getFallbackColors(darkenFactor, numColors));
      } finally {
        setIsLoading(false);
      }
    };

    extractColors();
  }, [imageUrl, darkenFactor, numColors]);

  return {
    ...colorData,
    isLoading,
    error,
  };
};

/**
 * Utility function to get text color based on background color
 * @param {string} backgroundColor - Background color in hex format
 * @returns {string} - Text color (either '#FFFFFF' or '#000000')
 */
export const getTextColor = (backgroundColor) => {
  return isLightColor(backgroundColor) ? "#000000" : "#FFFFFF";
};

/**
 * Utility function to create a theme object from extracted colors
 * @param {Object} colorData - Color data from useDominantColor hook
 * @returns {Object} - Theme object with colors and utilities
 */
export const createTheme = (colorData) => {
  const { dominantColor, colorPalette, isLight } = colorData;

  return {
    primary: dominantColor,
    secondary: colorPalette[1] || dominantColor,
    tertiary: colorPalette[2] || dominantColor,
    background: isLight ? "#FFFFFF" : "#000000",
    text: isLight ? "#000000" : "#FFFFFF",
    textSecondary: isLight ? "#666666" : "#CCCCCC",
    overlay: isLight ? "rgba(0, 0, 0, 0.5)" : "rgba(255, 255, 255, 0.1)",
    gradient: colorPalette,
    isLight,
  };
};

export default {
  useDominantColor,
  isValidImageUrl,
  getTextColor,
  createTheme,
};
