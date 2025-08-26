import React from "react";
import { StyleSheet, TouchableOpacity, View, Text, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function FloatingActionButton({
  onPress,
  visible,
  icon,
  label,
  style,
}) {
  const insets = useSafeAreaInsets();
  
  if (!visible) return null;
  
  return (
    <View style={[
      styles.container, 
      style,
      { 
        bottom: Platform.OS === "android" 
          ? insets.bottom + 100  // Account for Android navigation bar
          : 130 
      }
    ]}>
      <TouchableOpacity
        style={styles.button}
        onPress={onPress}
        activeOpacity={0.8}
      >
        {icon}
        <Text style={styles.buttonText}>{label}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    right: 20,
    zIndex: 1001,
  },
  button: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: "#008d95",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#008d95",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "bold",
    marginLeft: 8,
  },
});
