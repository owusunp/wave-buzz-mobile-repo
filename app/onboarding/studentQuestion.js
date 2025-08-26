import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getFont } from "../components/FontProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import TransparentSafeAreaView from "../components/screen/TransparentSafeAreaView";

export default function StudentQuestionScreen({
  onStudentSelected,
  onNonStudentSelected,
  onBack,
}) {
  const insets = useSafeAreaInsets();

  const handleStudentSelection = () => {
    if (onStudentSelected) {
      onStudentSelected();
    }
  };

  const handleNonStudentSelection = () => {
    if (onNonStudentSelected) {
      onNonStudentSelected();
    }
  };

  return (
    <TransparentSafeAreaView
      style={[styles.container, { paddingTop: insets.top }]}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Ionicons name="chevron-back-circle-outline" size={32} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>Are you a student?</Text>

        <View style={styles.optionsContainer}>
          <TouchableOpacity
            style={styles.option}
            onPress={handleStudentSelection}
          >
            <Text style={styles.optionText}>Yes, I am a student</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.option}
            onPress={handleNonStudentSelection}
          >
            <Text style={styles.optionText}>No, I am not a student</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TransparentSafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 40,
  },
  header: {
    paddingTop: 0,
    paddingTop: Platform.OS === "android" ? 30 : 0,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  backButton: {
    alignSelf: "flex-start",
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 50,
    paddingBottom: Platform.OS === "android" ? 0 : 50,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    marginBottom: 16,
    textAlign: "center",
    fontFamily: getFont("bold"),
    color: "#fff",
  },
  subtitle: {
    fontSize: 18,
    color: "#f0f0f0",
    textAlign: "center",
    marginBottom: 48,
    lineHeight: 24,
  },
  optionsContainer: {
    width: "100%",
  },
  option: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 35,
    padding: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "transparent",
  },
  selectedOption: {
    backgroundColor: "rgba(0, 122, 255, 0.3)",
    borderColor: "#007AFF",
  },
  optionText: {
    fontSize: 16,
    color: "#fff",
    textAlign: "center",
    fontFamily: getFont("medium"),
  },
  selectedOptionText: {
    color: "#fff",
    fontWeight: "600",
  },
  button: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  buttonDisabled: {
    backgroundColor: "rgba(0, 122, 255, 0.5)",
  },
  buttonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
  },
});
