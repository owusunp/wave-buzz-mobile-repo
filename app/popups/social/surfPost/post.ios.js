import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ActivityIndicator,
  Dimensions,
  PanResponder,
  Animated,
  TextInput,
  Alert,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../../components/FontProvider";
import apiService from "../../../../utilities/apiService";
import { useAlert } from "../../../components/alerts";

const { width, height: SCREEN_HEIGHT } = Dimensions.get("window");

const SurfPostPopup = ({ visible, onClose, onPostCreated }) => {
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
  const scrollViewRef = useRef(null);

  const { showError, showSuccess } = useAlert();

  // Animation for swipe to close/expand
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  // Define the limits for modal movement
  const MODAL_MIN_HEIGHT = SCREEN_HEIGHT * 0.3;
  const MODAL_MAX_HEIGHT = SCREEN_HEIGHT * 0.9;
  const MODAL_DEFAULT_HEIGHT = SCREEN_HEIGHT * 0.8;

  // Calculate movement limits
  const MAX_UPWARD_MOVEMENT =
    ((MODAL_MAX_HEIGHT - MODAL_DEFAULT_HEIGHT) / SCREEN_HEIGHT) * SCREEN_HEIGHT;
  const MAX_DOWNWARD_MOVEMENT = SCREEN_HEIGHT;

  // Pan responder for swipe to close/expand
  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (evt, gestureState) => {
      return Math.abs(gestureState.dy) > 5 && Math.abs(gestureState.dx) < 100;
    },
    onPanResponderMove: (evt, gestureState) => {
      const { dy } = gestureState;

      if (dy > 0) {
        translateY.setValue(dy);
        const progress = Math.min(dy / 300, 1);
        opacity.setValue(1 - progress * 0.5);
      } else {
        const limitedDy = Math.max(dy, -MAX_UPWARD_MOVEMENT);
        translateY.setValue(limitedDy);
        const progress = Math.abs(limitedDy) / MAX_UPWARD_MOVEMENT;
        opacity.setValue(1 + progress * 0.1);
      }
    },
    onPanResponderRelease: (evt, gestureState) => {
      const { dy, vy } = gestureState;

      if (dy > 0) {
        if (dy > 150 || vy > 1.5) {
          Animated.parallel([
            Animated.timing(translateY, {
              toValue: SCREEN_HEIGHT,
              duration: 300,
              useNativeDriver: true,
            }),
            Animated.timing(opacity, {
              toValue: 0,
              duration: 300,
              useNativeDriver: true,
            }),
          ]).start(() => {
            onClose();
          });
        } else {
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: true,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(opacity, {
              toValue: 1,
              useNativeDriver: true,
            }),
          ]).start();
        }
      } else {
        if (Math.abs(dy) > 100 || Math.abs(vy) > 1.5) {
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: -MAX_UPWARD_MOVEMENT,
              useNativeDriver: true,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(opacity, {
              toValue: 1,
              useNativeDriver: true,
            }),
          ]).start();
        } else {
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: true,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(opacity, {
              toValue: 1,
              useNativeDriver: true,
            }),
          ]).start();
        }
      }
    },
  });

  useEffect(() => {
    if (visible) {
      fetchFormFields();
      // Reset form data when popup opens
      setFormData({
        content: "",
        event_id: "",
      });
      setError(null);
      setSearchQuery("");
      setShowEventDropdown(false);
    }
  }, [visible]);

  // Reset animation values when popup opens
  useEffect(() => {
    if (visible) {
      translateY.setValue(0);
      opacity.setValue(1);
    }
  }, [visible]);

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

  const handleClose = () => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: SCREEN_HEIGHT,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
    });
  };

  const handleMinimize = () => {
    const minimizePosition = SCREEN_HEIGHT - MODAL_MIN_HEIGHT;
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: minimizePosition,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
      Animated.spring(opacity, {
        toValue: 1,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleClickOutside = () => {
    if (showEventDropdown) {
      setShowEventDropdown(false);
      setSearchQuery("");
    } else {
      handleMinimize();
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

      // Close the popup
      handleClose();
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
      <FlatList
        data={filteredEvents}
        keyExtractor={(item, index) => `${item.value}-${index}`}
        renderItem={({ item: choice }) => (
          <TouchableOpacity
            style={[
              styles.choiceItem,
              formData.event_id === choice.value && styles.choiceItemSelected,
            ]}
            onPress={() => {
              handleInputChange("event_id", choice.value);
              setShowEventDropdown(false);
              setSearchQuery("");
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
        )}
        showsVerticalScrollIndicator={false}
        style={styles.choicesList}
      />
    );
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={handleClickOutside}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {}}
          style={{ flex: 1, justifyContent: "flex-end" }}
        >
          <Animated.View
            style={[
              styles.modalContainer,
              {
                transform: [{ translateY }],
                opacity,
                height:
                  keyboardHeight > 0
                    ? SCREEN_HEIGHT * 0.9
                    : SCREEN_HEIGHT * 0.8,
              },
            ]}
          >
            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
            >
              {/* Header with drag handle */}
              <View style={styles.header} {...panResponder.panHandlers}>
                <View style={styles.dragHandle} />
                <View style={styles.headerContent}>
                  <Text style={styles.title}>Create Surf</Text>
                </View>
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={handleClose}
                >
                  <Ionicons name="close" size={24} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {/* Content */}
              <View style={styles.content}>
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
                          style={styles.textArea}
                          placeholder="What's on your mind?"
                          placeholderTextColor="rgba(255, 255, 255, 0.5)"
                          value={formData.content}
                          onChangeText={(text) =>
                            handleInputChange("content", text)
                          }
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
                          style={styles.eventSelector}
                          onPress={() =>
                            setShowEventDropdown(!showEventDropdown)
                          }
                          activeOpacity={0.7}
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

                    {/* Submit Button - Fixed at bottom */}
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
                  </View>
                ) : null}
              </View>
            </KeyboardAvoidingView>
          </Animated.View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "rgb(0, 0, 0)",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    paddingTop: 20,
    maxHeight: SCREEN_HEIGHT * 0.9,
    minHeight: SCREEN_HEIGHT * 0.3,
    overflow: "hidden",
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    position: "relative",
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  headerContent: {
    alignItems: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
    marginBottom: 4,
  },
  closeButton: {
    position: "absolute",
    top: 20,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
  },
  errorText: {
    fontSize: 16,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  retryButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    marginTop: 8,
  },
  retryButtonText: {
    fontSize: 16,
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
    paddingHorizontal: 16,
  },
  scrollContentContainer: {
    paddingBottom: 20,
  },
  fieldContainer: {
    marginBottom: 24,
  },
  fieldLabel: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 12,
    fontFamily: getFont("bold"),
  },
  required: {
    color: "#FF3B30",
  },
  textArea: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
    minHeight: 120,
  },
  characterCount: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.5)",
    textAlign: "right",
    marginTop: 8,
    fontFamily: getFont("regular"),
  },
  choicesContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    maxHeight: 300,
  },
  choiceItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  choiceItemSelected: {
    backgroundColor: "rgba(0, 141, 149, 0.3)",
  },
  choiceText: {
    fontSize: 16,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
    flex: 1,
  },
  choiceTextSelected: {
    color: "#FFFFFF",
    fontFamily: getFont("semibold"),
  },
  choiceTextDisabled: {
    color: "rgba(255, 255, 255, 0.3)",
    fontStyle: "italic",
  },
  // New styles for searchable dropdown
  eventSelector: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    marginBottom: 8,
  },
  eventSelectorContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  eventSelectorText: {
    fontSize: 16,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
    flex: 1,
  },
  eventSelectorPlaceholder: {
    color: "rgba(255, 255, 255, 0.5)",
  },
  searchContainer: {
    marginBottom: 8,
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
  },
  clearButton: {
    padding: 4,
  },
  dropdownContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    maxHeight: 250,
  },
  choicesList: {
    maxHeight: 250,
  },
  noResultsContainer: {
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  noResultsText: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.5)",
    textAlign: "center",
    marginTop: 8,
    fontFamily: getFont("regular"),
  },
  submitButtonContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    paddingBottom: 20,
  },
  submitButton: {
    backgroundColor: "#008d95",
    borderRadius: 30,
    paddingVertical: 16,
    paddingHorizontal: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  submitButtonDisabled: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
});

export default SurfPostPopup;
