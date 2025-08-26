import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  TextInput,
  Modal,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import apiService from "../../../utilities/apiService";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

const PreferencesPopup = ({ visible, onClose, onComplete }) => {
  const { showError, showSuccess } = useAlert();
  const insets = useSafeAreaInsets();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  const [preferencesData, setPreferencesData] = useState({
    interests: [],
    vibe: null,
    people_to_meet: [],
    preffered_times: null,
  });

  const [formFields, setFormFields] = useState(null);
  const [customInputs, setCustomInputs] = useState({
    interests: "",
    people_to_meet: "",
    vibe: "",
    preffered_times: "",
  });

  const steps = [
    { title: "Interests", field: "interests" },
    { title: "Vibe", field: "vibe" },
    { title: "People to Meet", field: "people_to_meet" },
    { title: "Preferred Times", field: "preffered_times" },
  ];

  useEffect(() => {
    if (visible) {
      fetchPreferencesForm();
    }
  }, [visible]);

  const fetchPreferencesForm = async () => {
    try {
      setIsLoading(true);
      const formData = await apiService.account.getUserPreferencesForm();
      setFormFields(formData);
    } catch (error) {
      console.error("Error fetching preferences form:", error);
      showError("Error", "Failed to load preferences form");
    } finally {
      setIsLoading(false);
    }
  };

  const handlePreferenceChange = (field, value) => {
    setPreferencesData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSingleSelection = (field, value) => {
    setPreferencesData((prev) => ({
      ...prev,
      [field]: prev[field] === value ? null : value,
    }));
  };

  const handleMultipleSelection = (field, value) => {
    setPreferencesData((prev) => {
      const currentArray = prev[field] || [];
      const isSelected = currentArray.includes(value);

      if (isSelected) {
        return {
          ...prev,
          [field]: currentArray.filter((item) => item !== value),
        };
      } else {
        return {
          ...prev,
          [field]: [...currentArray, value],
        };
      }
    });
  };

  const handleCustomInput = (field, text) => {
    setCustomInputs((prev) => ({
      ...prev,
      [field]: text,
    }));
  };

  const addCustomItem = (field) => {
    const customValue = customInputs[field].trim();
    if (customValue) {
      const currentValues = preferencesData[field] || [];
      if (!currentValues.includes(customValue)) {
        setPreferencesData((prev) => ({
          ...prev,
          [field]: [...currentValues, customValue],
        }));
      }
      setCustomInputs((prev) => ({
        ...prev,
        [field]: "",
      }));
    }
  };

  const removeCustomItem = (field, itemToRemove) => {
    setPreferencesData((prev) => ({
      ...prev,
      [field]: prev[field].filter((item) => item !== itemToRemove),
    }));
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleSubmit();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async () => {
    try {
      setIsSaving(true);
      console.log("Saving preferences:", preferencesData);

      await apiService.account.setUserPreferences(preferencesData);

      showSuccess("Success", "Preferences saved successfully!");
      onComplete && onComplete();
      onClose();
    } catch (error) {
      console.error("Error saving preferences:", error);
      showError("Error", "Failed to save preferences. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const renderStepContent = (step) => {
    const field = step.field;
    const fieldData = formFields?.[field];

    // Check if fieldData is valid and not empty
    if (!fieldData || !Array.isArray(fieldData) || fieldData.length === 0) {
      console.log(
        `⚠️ Preferences: Skipping field "${field}" - invalid or empty fieldData:`,
        fieldData,
      );
      return null;
    }

    // Filter out any null, undefined, or empty string values
    const validOptions = fieldData.filter(
      (option) =>
        option !== null &&
        option !== undefined &&
        option !== "" &&
        typeof option === "string" &&
        option.trim() !== "",
    );

    // If no valid options remain after filtering, don't render the section
    if (validOptions.length === 0) {
      console.log(
        `⚠️ Preferences: Skipping field "${field}" - no valid options after filtering. Original data:`,
        fieldData,
      );
      return null;
    }

    // Log successful filtering
    if (validOptions.length !== fieldData.length) {
      console.log(
        `✅ Preferences: Field "${field}" filtered from ${fieldData.length} to ${validOptions.length} valid options`,
      );
    }

    if (field === "interests" || field === "people_to_meet") {
      return (
        <View style={styles.stepContent}>
          <Text style={styles.stepTitle}>{step.title}</Text>
          <Text style={styles.stepDescription}>
            Select all that apply (you can choose multiple)
          </Text>

          <View style={styles.optionsContainer}>
            {validOptions.map((option) => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.optionButton,
                  preferencesData[field]?.includes(option) &&
                    styles.selectedOption,
                ]}
                onPress={() => handleMultipleSelection(field, option)}
              >
                <Text
                  style={[
                    styles.optionText,
                    preferencesData[field]?.includes(option) &&
                      styles.selectedOptionText,
                  ]}
                >
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.customInputContainer}>
            <TextInput
              style={styles.customInput}
              placeholder={`Add custom ${field.replace("_", " ")}`}
              placeholderTextColor="#666"
              value={customInputs[field]}
              onChangeText={(text) => handleCustomInput(field, text)}
              onSubmitEditing={() => addCustomItem(field)}
            />
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => addCustomItem(field)}
            >
              <Ionicons name="add" size={20} color="#008d95" />
            </TouchableOpacity>
          </View>

          {preferencesData[field]?.length > 0 && (
            <View style={styles.selectedItemsContainer}>
              {preferencesData[field].map((item) => (
                <TouchableOpacity
                  key={item}
                  style={styles.selectedItem}
                  onPress={() => removeCustomItem(field, item)}
                >
                  <Text style={styles.selectedItemText}>{item}</Text>
                  <Ionicons name="close" size={16} color="#fff" />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      );
    } else {
      return (
        <View style={styles.stepContent}>
          <Text style={styles.stepTitle}>{step.title}</Text>
          <Text style={styles.stepDescription}>Select one option</Text>

          <View style={styles.optionsContainer}>
            {validOptions.map((option) => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.optionButton,
                  preferencesData[field] === option && styles.selectedOption,
                ]}
                onPress={() => handleSingleSelection(field, option)}
              >
                <Text
                  style={[
                    styles.optionText,
                    preferencesData[field] === option &&
                      styles.selectedOptionText,
                  ]}
                >
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <BlurView intensity={10} style={styles.header}>
          <View style={[styles.headerContent, { paddingTop: insets.top }]}>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Complete Your Profile</Text>
            <View style={styles.headerRight} />
          </View>

          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${((currentStep + 1) / steps.length) * 100}%`,
                  },
                ]}
              />
            </View>
            <Text style={styles.progressText}>
              {currentStep + 1} of {steps.length}
            </Text>
          </View>
        </BlurView>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#008d95" />
            <Text style={styles.loadingText}>Loading preferences...</Text>
          </View>
        ) : (
          <>
            <ScrollView
              style={styles.content}
              showsVerticalScrollIndicator={false}
            >
              {renderStepContent(steps[currentStep])}
            </ScrollView>

            <View style={styles.footer}>
              <TouchableOpacity
                style={[styles.footerButton, styles.backButton]}
                onPress={handleBack}
                disabled={currentStep === 0}
              >
                <Text
                  style={[
                    styles.footerButtonText,
                    currentStep === 0 && styles.disabledText,
                  ]}
                >
                  Back
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.footerButton, styles.nextButton]}
                onPress={handleNext}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.footerButtonText}>
                    {currentStep === steps.length - 1 ? "Complete" : "Next"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  header: {
    paddingBottom: 20,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  closeButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: getFont("semibold"),
    color: "#fff",
  },
  headerRight: {
    width: 40,
  },
  progressContainer: {
    paddingHorizontal: 20,
    alignItems: "center",
  },
  progressBar: {
    width: "100%",
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 2,
    marginBottom: 8,
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#008d95",
    borderRadius: 2,
  },
  progressText: {
    fontSize: 12,
    fontFamily: getFont("regular"),
    color: "#888",
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  stepContent: {
    paddingTop: 20,
  },
  stepTitle: {
    fontSize: 24,
    fontFamily: getFont("bold"),
    color: "#fff",
    marginBottom: 8,
  },
  stepDescription: {
    fontSize: 16,
    fontFamily: getFont("regular"),
    color: "#888",
    marginBottom: 24,
  },
  optionsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 24,
  },
  optionButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    margin: 4,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  selectedOption: {
    backgroundColor: "#008d95",
    borderColor: "#008d95",
  },
  optionText: {
    fontSize: 14,
    fontFamily: getFont("regular"),
    color: "#fff",
  },
  selectedOptionText: {
    color: "#fff",
    fontFamily: getFont("semibold"),
  },
  customInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  customInput: {
    flex: 1,
    height: 44,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: getFont("regular"),
    color: "#fff",
    marginRight: 12,
  },
  addButton: {
    width: 44,
    height: 44,
    backgroundColor: "rgba(76, 175, 80, 0.2)",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  selectedItemsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 16,
  },
  selectedItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#008d95",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    margin: 4,
  },
  selectedItemText: {
    fontSize: 14,
    fontFamily: getFont("regular"),
    color: "#fff",
    marginRight: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontSize: 16,
    fontFamily: getFont("regular"),
    color: "#888",
    marginTop: 16,
  },
  footer: {
    flexDirection: "row",
    padding: 20,
    paddingBottom: 40,
  },
  footerButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 8,
  },
  backButton: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  nextButton: {
    backgroundColor: "#008d95",
  },
  footerButtonText: {
    fontSize: 16,
    fontFamily: getFont("semibold"),
    color: "#fff",
  },
  disabledText: {
    color: "#666",
  },
});

export default PreferencesPopup;
