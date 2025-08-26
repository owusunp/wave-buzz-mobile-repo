import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getFont } from "../../../components/FontProvider";
import apiService from "../../../../utilities/apiService";
import { useAlert } from "../../../components/alerts";

const SurfPostScreen = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const [formFields, setFormFields] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState({
    content: "",
    event_id: "",
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [showEventDropdown, setShowEventDropdown] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isContentFocused, setIsContentFocused] = useState(false);
  const scrollViewRef = useRef(null);

  const { showError, showSuccess } = useAlert();

  // Get callback from route params
  const { onPostCreated } = route?.params || {};

  useEffect(() => {
    fetchFormFields();
    // Reset form data when screen opens
    setFormData({
      content: "",
      event_id: "",
    });
    setError(null);
    setSearchQuery("");
    setShowEventDropdown(false);
  }, []);

  // Keyboard event listeners
  useEffect(() => {
    const keyboardWillShow = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
        // Scroll to top when keyboard appears
        setTimeout(() => {
          scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        }, 100);
      },
    );

    const keyboardWillHide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => {
        setKeyboardHeight(0);
      },
    );

    return () => {
      keyboardWillShow?.remove();
      keyboardWillHide?.remove();
    };
  }, []);

  const fetchFormFields = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiService.social.surf.getSurfPostFields();
      setFormFields(data.form_fields);
    } catch (err) {
      console.error("Failed to fetch form fields:", err);
      setError("Failed to load form fields.");
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Filter events based on search query
  const getFilteredEvents = () => {
    if (!formFields?.event?.choices) return [];

    const choices = formFields.event.choices.filter(
      (choice) => choice.value !== "",
    ); // Remove the "---------" option

    if (!searchQuery.trim()) {
      return choices;
    }

    return choices.filter((choice) =>
      choice.label.toLowerCase().includes(searchQuery.toLowerCase()),
    );
  };

  // Get selected event name for display
  const getSelectedEventName = () => {
    if (!formData.event_id || !formFields?.event?.choices) return "";

    const selectedChoice = formFields.event.choices.find(
      (choice) => choice.value === formData.event_id,
    );

    return selectedChoice ? selectedChoice.label : "";
  };

  const validateForm = () => {
    if (!formData.content.trim()) {
      showError("Content Required", "Please enter what's on your mind.");
      return false;
    }
    if (!formData.event_id) {
      showError("Event Required", "Please select an experience.");
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    try {
      setSubmitting(true);
      console.log("Creating surf post with data:", formData);

      const response = await apiService.social.surf.createSurfPost(formData);
      console.log("Surf post created successfully:", response);

      showSuccess(
        "Post Created",
        "Your surf post has been created successfully!",
      );

      // Call the callback to notify parent component
      if (onPostCreated) {
        onPostCreated(response);
      }

      // Navigate back after success
      setTimeout(() => {
        navigation.goBack();
      }, 1000);
    } catch (err) {
      console.error("Failed to create surf post:", err);
      const errorMessage =
        err.response?.data?.message || err.message || "Failed to create post.";
      showError("Error", errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const renderEventChoices = () => {
    const filteredEvents = getFilteredEvents();

    if (filteredEvents.length === 0) {
      return (
        <View style={styles.noResultsContainer}>
          <Ionicons
            name="search-outline"
            size={40}
            color="rgba(255, 255, 255, 0.5)"
          />
          <Text style={styles.noResultsText}>
            {searchQuery.trim()
              ? `No events found for "${searchQuery}"`
              : "No events available"}
          </Text>
        </View>
      );
    }

    return (
      <ScrollView
        style={styles.choicesList}
        contentContainerStyle={styles.choicesListContent}
        showsVerticalScrollIndicator={true}
        bounces={false}
        scrollEnabled={true}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews={false}
      >
        {filteredEvents.map((choice, index) => (
          <TouchableOpacity
            key={`${choice.value}-${index}`}
            style={[
              styles.choiceItem,
              formData.event_id === choice.value && styles.choiceItemSelected,
            ]}
            onPress={() => {
              handleInputChange("event_id", choice.value);
              setShowEventDropdown(false);
              setSearchQuery("");
            }}
            activeOpacity={0.7}
            android_ripple={{
              color: "rgba(255, 255, 255, 0.1)",
              borderless: false,
            }}
          >
            <Text
              style={[
                styles.choiceText,
                formData.event_id === choice.value && styles.choiceTextSelected,
              ]}
            >
              {choice.label}
            </Text>
            {formData.event_id === choice.value && (
              <Ionicons name="checkmark" size={20} color="#FFFFFF" />
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: Platform.OS === "ios" ? 80 : 60 }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Create Surf</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      {/* Content */}
      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.loadingText}>Loading form...</Text>
          </View>
        ) : error ? (
          <View style={styles.errorContainer}>
            <Ionicons
              name="alert-circle-outline"
              size={60}
              color="#FF3B30"
            />
            <Text style={styles.errorTitle}>Failed to Load</Text>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={fetchFormFields}
            >
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : formFields ? (
          <View style={styles.formContainer}>
            <ScrollView
              ref={scrollViewRef}
              style={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContentContainer}
              scrollEnabled={!showEventDropdown}
              keyboardShouldPersistTaps="handled"
            >
              {/* Content Field */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>
                  {formFields.content.label}
                  {formFields.content.required && (
                    <Text style={styles.required}> *</Text>
                  )}
                </Text>
                <TextInput
                  style={[
                    styles.textArea,
                  ]}
                  placeholder="What's on your mind?"
                  placeholderTextColor="rgba(255, 255, 255, 0.4)"
                  value={formData.content}
                  onChangeText={(text) =>
                    handleInputChange("content", text)
                  }
                  onBlur={() => setIsContentFocused(false)}
                  multiline
                  textAlignVertical="top"
                  maxLength={500}
                />
                <Text style={styles.characterCount}>
                  {formData.content.length}
                  /500
                </Text>
              </View>

              {/* Event Selection Field */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>
                  {formFields.event.label}
                  {formFields.event.required && (
                    <Text style={styles.required}> *</Text>
                  )}
                </Text>

                {/* Event Selection Dropdown */}
                <TouchableOpacity
                  style={[
                    styles.eventSelector,
                    showEventDropdown
                  ]}
                  onPress={() =>
                    setShowEventDropdown(!showEventDropdown)
                  }
                  activeOpacity={0.8}
                >
                  <View style={styles.eventSelectorContent}>
                    <Text
                      style={[
                        styles.eventSelectorText,
                        !getSelectedEventName() &&
                          styles.eventSelectorPlaceholder,
                      ]}
                    >
                      {getSelectedEventName() ||
                        "Select an experience..."}
                    </Text>
                    <Ionicons
                      name={
                        showEventDropdown
                          ? "chevron-up"
                          : "chevron-down"
                      }
                      size={20}
                      color="rgba(255, 255, 255, 0.7)"
                    />
                  </View>
                </TouchableOpacity>

                {/* Search Input (only show when dropdown is open) */}
                {showEventDropdown && (
                  <View style={styles.searchContainer}>
                    <View style={styles.searchInputContainer}>
                      <Ionicons
                        name="search"
                        size={20}
                        color="rgba(255, 255, 255, 0.7)"
                        style={styles.searchIcon}
                      />
                      <TextInput
                        style={styles.searchInput}
                        placeholder="Search events..."
                        placeholderTextColor="rgba(255, 255, 255, 0.5)"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        autoFocus={true}
                      />
                      {searchQuery.length > 0 && (
                        <TouchableOpacity
                          style={styles.clearButton}
                          onPress={() => setSearchQuery("")}
                        >
                          <Ionicons
                            name="close-circle"
                            size={20}
                            color="rgba(255, 255, 255, 0.7)"
                          />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                )}

                {/* Dropdown List */}
                {showEventDropdown && (
                  <View style={styles.dropdownContainer}>
                    {renderEventChoices()}
                  </View>
                )}
              </View>
            </ScrollView>
          </View>
        ) : null}
      </KeyboardAvoidingView>
      
      {/* Submit Button - Fixed at bottom */}
      {formFields && (
        <View style={styles.submitButtonContainer}>
          <TouchableOpacity
            style={[
              styles.submitButton,
              (!formData.content.trim() ||
                !formData.event_id ||
                submitting) &&
                styles.submitButtonDisabled,
            ]}
            onPress={handleSubmit}
            disabled={
              !formData.content.trim() ||
              !formData.event_id ||
              submitting
            }
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="send" size={20} color="#FFFFFF" />
            )}
            <Text style={styles.submitButtonText}>
              {submitting ? "Creating..." : "Create Post"}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0a0a0a",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 20,
    justifyContent: "space-between",
    backgroundColor: "#000000",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  backButton: {
    width: 44,
    height: 44,
    marginRight: 0,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 22,
    padding: 8,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
  },
  headerTitleContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
    textAlign: "center",
    letterSpacing: 0.5,
  },
  headerSpacer: {
    width: 44, // Same width as back button to balance the layout
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 20,
    paddingVertical: 80,
  },
  loadingText: {
    fontSize: 18,
    color: "#FFFFFF",
    fontFamily: getFont("medium"),
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 20,
    paddingVertical: 80,
    paddingHorizontal: 40,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
    textAlign: "center",
  },
  errorText: {
    fontSize: 18,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  retryButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    marginTop: 16,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.25)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  retryButtonText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#FFFFFF",
    fontFamily: getFont("semibold"),
  },
  formContainer: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
  },
  scrollContent: {
    flex: 1,
    paddingHorizontal: 24,
  },
  scrollContentContainer: {
    paddingBottom: 120,
    paddingTop: 24,
  },
  fieldContainer: {
    marginBottom: 32,
  },
  fieldLabel: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 18,
    fontFamily: getFont("bold"),
    letterSpacing: 0.3,
  },
  required: {
    color: "#FF3B30",
  },
  textArea: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 20,
    padding: 24,
    fontSize: 18,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
    minHeight: 160,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.12)",
    textAlignVertical: "top",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  
  characterCount: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.5)",
    textAlign: "right",
    marginTop: 10,
    fontFamily: getFont("regular"),
  },
  eventSelector: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.12)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  eventSelectorActive: {
    borderColor: "#008d95",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    shadowColor: "#008d95",
    shadowOpacity: 0.2,
  },
  eventSelectorContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 22,
    paddingHorizontal: 24,
  },
  eventSelectorText: {
    fontSize: 18,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
    flex: 1,
  },
  eventSelectorPlaceholder: {
    color: "rgba(255, 255, 255, 0.5)",
    fontFamily: getFont("regular"),
  },
  searchContainer: {
    marginBottom: 16,
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.15)",
    paddingHorizontal: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 1,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 18,
    fontSize: 18,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
  },
  clearButton: {
    padding: 6,
  },
  dropdownContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.15)",
    maxHeight: 280,
    height: 280,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
    overflow: "hidden",
  },
  choicesList: {
    flex: 1,
    height: "100%",
  },
  choicesListContent: {
    flexGrow: 1,
    paddingVertical: 4,
  },
  choiceItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
    minHeight: 60,
  },
  choiceItemSelected: {
    backgroundColor: "rgba(0, 141, 149, 0.25)",
    borderLeftWidth: 4,
    borderLeftColor: "#008d95",
  },
  choiceText: {
    fontSize: 18,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
    flex: 1,
    lineHeight: 24,
  },
  choiceTextSelected: {
    color: "#FFFFFF",
    fontFamily: getFont("semibold"),
  },
  noResultsContainer: {
    padding: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  noResultsText: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.5)",
    textAlign: "center",
    marginTop: 12,
    fontFamily: getFont("regular"),
  },
  submitButtonContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    paddingVertical: 24,
    paddingBottom: 40,
    backgroundColor: "#000000",
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.08)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    zIndex: 1000,
  },
  submitButton: {
    backgroundColor: "#008d95",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 32,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    shadowColor: "#008d95",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  submitButtonDisabled: {
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    shadowOpacity: 0,
    elevation: 0,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
    letterSpacing: 0.5,
  },
});

export default SurfPostScreen;
