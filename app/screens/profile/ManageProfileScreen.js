import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  TextInput,
  KeyboardAvoidingView,
  Animated,
  Image,
  Vibration,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import { useAuth } from "../../../utilities/authContext";
import apiService from "../../../utilities/apiService";
import { useNotify } from "../../components/notifications/useNotify";

const ManageProfileScreen = ({ navigation, route }) => {
  const { showError, showAlert, showSuccess } = useAlert();
  const { logout } = useAuth();
  // We use vibration as tactile feedback instead of the removed `notify()`
  const { notificationManager } = useNotify(); // kept in case needed elsewhere

  const triggerFeedback = () => {
    // Simple haptic feedback
    Vibration.vibrate(50);
  };
  const insets = useSafeAreaInsets();

  // Loading states
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [validationStates, setValidationStates] = useState({});
  const [isValidating, setIsValidating] = useState({});

  // ----- Profile photo state -----
  const [newProfilePhoto, setNewProfilePhoto] = useState(null); // local URI of newly selected photo
  const [isPhotoPicking, setIsPhotoPicking] = useState(false);

  // Form data state
  const [profileData, setProfileData] = useState({
    first_name: "",
    last_name: "",
    email: "",
    username: "",
    profile_photo: "",
  });

  const [preferencesData, setPreferencesData] = useState({
    interests: [],
    vibe: null,
    people_to_meet: [],
    preferred_times: null,
  });

  const [formFields, setFormFields] = useState(null);

  const scrollViewRef = useRef(null);
  const validationTimeouts = useRef({});

  // Add refs for preferences sections to enable scrolling
  const preferencesStartRef = useRef(null);

  useEffect(() => {
    fetchAllData();
  }, []);

  // ----- Profile Photo Helpers -----
  const openProfilePhotoOptions = () => {
    showAlert({
      title: "Profile Photo",
      message: "Change your profile picture with a picture from your gallery",
      buttons: [
        {
          text: "Gallery",
          onPress: () => {
            // Defer launching the picker until after the alert is dismissed to prevent UI freeze
            setTimeout(() => {
              pickImage();
            }, 1000);
          },
        },
        { text: "Cancel", style: "cancel" },
      ],
    });
  };

  const pickImage = async () => {
    try {
      setIsPhotoPicking(true);
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        showError(
          "Permission Denied",
          "Permission to access gallery was denied. Please enable it from settings and try again.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        allowsMultipleSelection: false,
        quality: 0.7,
        aspect: [1, 1],
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        setNewProfilePhoto(uri);
        // Update preview immediately
        setProfileData((prev) => ({ ...prev, profile_photo: uri }));
      }
    } catch (error) {
      console.error("Error picking image:", error);
      showError("Error", "Failed to pick image. Please try again.");
    } finally {
      setIsPhotoPicking(false);
    }
  };

  // Trigger initial validation when data is loaded
  useEffect(() => {
    if (!isLoading && profileData.first_name) {
      // Small delay to allow UI to settle
      setTimeout(() => {
        validateForm();
      }, 100);
    }
  }, [isLoading, profileData, preferencesData]);

  // Handle automatic scrolling to preferences section
  useEffect(() => {
    if (!isLoading && route?.params?.scrollToPreferences) {
      // Delay scrolling to ensure the layout is complete
      setTimeout(() => {
        scrollToPreferences();
      }, 500);
    }
  }, [isLoading, route?.params?.scrollToPreferences]);

  // Clean up validation timeouts on unmount
  useEffect(() => {
    return () => {
      Object.values(validationTimeouts.current).forEach((timeout) => {
        if (timeout) clearTimeout(timeout);
      });
    };
  }, []);

  const scrollToPreferences = () => {
    if (scrollViewRef.current && preferencesStartRef.current) {
      preferencesStartRef.current.measureLayout(
        scrollViewRef.current,
        (x, y) => {
          scrollViewRef.current.scrollTo({
            x: 0,
            y: y - 20, // Add some padding above
            animated: true,
          });
        },
        () => {
          // Fallback if measureLayout fails
          console.warn(
            "Failed to measure preferences section, using fallback scroll",
          );
          scrollViewRef.current.scrollTo({
            x: 0,
            y: 600, // Approximate position of preferences section
            animated: true,
          });
        },
      );
    }
  };

  const fetchAllData = async () => {
    try {
      setIsLoading(true);
      console.log("🔄 Fetching all profile and preferences data...");

      // Fetch all required data in parallel
      const [editProfileData, userPreferences, preferencesForm] =
        await Promise.all([
          apiService.account.getEditProfileFields(),
          apiService.account.getCurrentUserPreferences(),
          apiService.account.getUserPreferencesForm(),
        ]);

      console.log("✅ Edit profile data:", editProfileData);
      console.log("✅ User preferences:", userPreferences);
      console.log("✅ Preferences form fields:", preferencesForm);

      // Helper function to parse preferred_times field (removes extra quotes)
      const parsePreferredTimes = (value) => {
        if (!value) return null;
        if (typeof value === "string") {
          // Remove extra quotes if they exist
          return value.replace(/^"(.*)"$/, "$1");
        }
        return value;
      };

      // Predefined options for validation
      const predefinedInterests = [
        "Music",
        "Sports",
        "Movies",
        "Reading",
        "Gaming",
        "Travel",
        "Photography",
        "Cooking",
        "Art",
        "Technology",
        "Fitness",
        "Dancing",
        "Fashion",
        "Nature",
        "Food",
        "Learning",
      ];

      const predefinedVibes = [
        "Chill",
        "Energetic",
        "Creative",
        "Academic",
        "Social",
        "Adventurous",
        "Laid-back",
        "Ambitious",
        "Artistic",
        "Athletic",
        "Thoughtful",
        "Outgoing",
      ];

      const predefinedPeopleToMeet = [
        "Study Partners",
        "Friends",
        "Workout Buddies",
        "Creative Collaborators",
        "Mentors",
        "Like-minded People",
        "Adventure Partners",
        "Gaming Friends",
        "Food Lovers",
        "Travel Companions",
        "Book Club Members",
        "Project Partners",
      ];

      const predefinedTimes = [
        "Early Morning (6-9 AM)",
        "Morning (9-12 PM)",
        "Afternoon (12-3 PM)",
        "Late Afternoon (3-6 PM)",
        "Evening (6-9 PM)",
        "Night (9-12 AM)",
        "Late Night (12-3 AM)",
        "Weekdays",
        "Weekends",
        "Anytime",
        "Study Hours",
        "Free Time",
      ];

      // Filter interests to only include predefined ones
      const filteredInterests = Array.isArray(userPreferences.interests)
        ? userPreferences.interests.filter((interest) =>
            predefinedInterests.includes(interest),
          )
        : [];

      // Filter people_to_meet to only include predefined ones
      const filteredPeopleToMeet = Array.isArray(userPreferences.people_to_meet)
        ? userPreferences.people_to_meet.filter((person) =>
            predefinedPeopleToMeet.includes(person),
          )
        : [];

      // Filter vibe to only include predefined ones
      const filteredVibe = predefinedVibes.includes(userPreferences.vibe)
        ? userPreferences.vibe
        : null;

      // Filter preferred times to only include predefined ones
      const parsedPreferredTimes = parsePreferredTimes(
        userPreferences.preferred_times || userPreferences.preferred_times,
      );
      const filteredPreferredTimes = predefinedTimes.includes(
        parsedPreferredTimes,
      )
        ? parsedPreferredTimes
        : null;

      // Set profile data
      setProfileData({
        first_name:
          editProfileData.first_name || userPreferences.first_name || "",
        last_name: editProfileData.last_name || userPreferences.last_name || "",
        email: editProfileData.email || userPreferences.email || "",
        username: editProfileData.username || "",
        profile_photo: editProfileData.profile_photo || "",
      });

      // Set preferences data with filtered values
      setPreferencesData({
        interests: filteredInterests,
        vibe: filteredVibe,
        people_to_meet: filteredPeopleToMeet,
        preferred_times: filteredPreferredTimes,
      });

      // Set form fields for preferences
      setFormFields(preferencesForm);
    } catch (error) {
      console.error("Error fetching profile data:", error);

      // Only log out if it's actually an authentication error
      const isAuthError =
        error.response?.status === 401 || error.response?.status === 403;

      if (isAuthError) {
        console.log("🔐 Authentication error detected, logging user out...");
        await logout();
        showError(
          "Session Expired",
          "Your session has expired. Please log in again.",
        );
        navigation.goBack();
      } else {
        // For other errors (network, server, etc.), show error but don't log out
        console.log("📱 Non-auth error occurred, keeping user logged in");
        const errorMessage =
          error.response?.data?.message ||
          error.message ||
          "Failed to load profile data. Please try again.";

        showError("Error", errorMessage);

        // Navigate back but don't log out
        navigation.goBack();
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Comprehensive validation functions
  const validateFirstName = (firstName) => {
    const trimmed = firstName?.trim() || "";

    if (!trimmed) {
      return { isValid: false, error: "First name is required" };
    }

    if (trimmed.length < 2) {
      return {
        isValid: false,
        error: "First name must be at least 2 characters",
      };
    }

    if (trimmed.length > 50) {
      return {
        isValid: false,
        error: "First name must be less than 50 characters",
      };
    }

    // Check for valid characters (letters, spaces, hyphens, apostrophes)
    const namePattern = /^[a-zA-Z\s'-]+$/;
    if (!namePattern.test(trimmed)) {
      return {
        isValid: false,
        error:
          "First name can only contain letters, spaces, hyphens, and apostrophes",
      };
    }

    return { isValid: true, error: null };
  };

  const validateLastName = (lastName) => {
    const trimmed = lastName?.trim() || "";

    if (!trimmed) {
      return { isValid: false, error: "Last name is required" };
    }

    if (trimmed.length < 2) {
      return {
        isValid: false,
        error: "Last name must be at least 2 characters",
      };
    }

    if (trimmed.length > 50) {
      return {
        isValid: false,
        error: "Last name must be less than 50 characters",
      };
    }

    // Check for valid characters (letters, spaces, hyphens, apostrophes)
    const namePattern = /^[a-zA-Z\s'-]+$/;
    if (!namePattern.test(trimmed)) {
      return {
        isValid: false,
        error:
          "Last name can only contain letters, spaces, hyphens, and apostrophes",
      };
    }

    return { isValid: true, error: null };
  };

  const validateEmail = (email) => {
    const trimmed = email?.trim() || "";

    if (!trimmed) {
      return { isValid: false, error: "Email address is required" };
    }

    // Enhanced email validation pattern
    const emailPattern =
      /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    if (!emailPattern.test(trimmed)) {
      return {
        isValid: false,
        error: "Please enter a valid email address",
      };
    }

    if (trimmed.length > 254) {
      return { isValid: false, error: "Email address is too long" };
    }

    // Check for common typos in domain
    const commonDomainTypos = [
      { typo: "gmial.com", correct: "gmail.com" },
      { typo: "gmai.com", correct: "gmail.com" },
      { typo: "yahooo.com", correct: "yahoo.com" },
      { typo: "hotmial.com", correct: "hotmail.com" },
      { typo: "outlok.com", correct: "outlook.com" },
    ];

    const domain = trimmed.split("@")[1]?.toLowerCase();
    const typo = commonDomainTypos.find((t) => t.typo === domain);
    if (typo) {
      return { isValid: false, error: `Did you mean ${typo.correct}?` };
    }

    return { isValid: true, error: null };
  };

  const validateInterests = (interests) => {
    if (!interests || !Array.isArray(interests) || interests.length === 0) {
      return {
        isValid: false,
        error: "Please select at least one interest",
      };
    }

    if (interests.length > 10) {
      return {
        isValid: false,
        error: "Please select no more than 10 interests",
      };
    }

    // Check for duplicate interests
    const uniqueInterests = [
      ...new Set(interests.map((i) => i.toLowerCase().trim())),
    ];
    if (uniqueInterests.length !== interests.length) {
      return {
        isValid: false,
        error: "Please remove duplicate interests",
      };
    }

    return { isValid: true, error: null };
  };

  const validatePeopleToMeet = (peopleToMeet) => {
    if (
      !peopleToMeet ||
      !Array.isArray(peopleToMeet) ||
      peopleToMeet.length === 0
    ) {
      return {
        isValid: false,
        error: "Please select at least one type of person you'd like to meet",
      };
    }

    if (peopleToMeet.length > 8) {
      return {
        isValid: false,
        error: "Please select no more than 8 types of people",
      };
    }

    return { isValid: true, error: null };
  };

  const validateVibe = (vibe) => {
    if (!vibe || typeof vibe !== "string" || !vibe.trim()) {
      return {
        isValid: false,
        error: "Please select or describe your vibe",
      };
    }

    if (vibe.trim().length > 100) {
      return {
        isValid: false,
        error: "Vibe description must be less than 100 characters",
      };
    }

    return { isValid: true, error: null };
  };

  const validatePreferredTimes = (preferredTimes) => {
    if (
      !preferredTimes ||
      typeof preferredTimes !== "string" ||
      !preferredTimes.trim()
    ) {
      return {
        isValid: false,
        error: "Please select your preferred activity times",
      };
    }

    if (preferredTimes.trim().length > 100) {
      return {
        isValid: false,
        error: "Preferred times description must be less than 100 characters",
      };
    }

    return { isValid: true, error: null };
  };

  // Real-time field validation with debouncing
  const validateFieldWithDelay = (fieldName, value, validationFunction) => {
    // Clear existing timeout
    if (validationTimeouts.current[fieldName]) {
      clearTimeout(validationTimeouts.current[fieldName]);
    }

    // Set validation state to "validating"
    setIsValidating((prev) => ({ ...prev, [fieldName]: true }));

    // Set timeout for validation
    validationTimeouts.current[fieldName] = setTimeout(() => {
      const result = validationFunction(value);

      setErrors((prev) => ({
        ...prev,
        [fieldName]: result.error,
      }));

      setValidationStates((prev) => ({
        ...prev,
        [fieldName]: result.isValid ? "valid" : "invalid",
      }));

      setIsValidating((prev) => ({ ...prev, [fieldName]: false }));
    }, 500); // 500ms delay for better UX
  };

  const validateForm = () => {
    const newErrors = {};
    const newValidationStates = {};

    // Validate profile fields
    const firstNameResult = validateFirstName(profileData.first_name);
    if (!firstNameResult.isValid) {
      newErrors.first_name = firstNameResult.error;
      newValidationStates.first_name = "invalid";
    } else {
      newValidationStates.first_name = "valid";
    }

    const lastNameResult = validateLastName(profileData.last_name);
    if (!lastNameResult.isValid) {
      newErrors.last_name = lastNameResult.error;
      newValidationStates.last_name = "invalid";
    } else {
      newValidationStates.last_name = "valid";
    }

    const emailResult = validateEmail(profileData.email);
    if (!emailResult.isValid) {
      newErrors.email = emailResult.error;
      newValidationStates.email = "invalid";
    } else {
      newValidationStates.email = "valid";
    }

    // Validate preferences
    const interestsResult = validateInterests(preferencesData.interests);
    if (!interestsResult.isValid) {
      newErrors.interests = interestsResult.error;
      newValidationStates.interests = "invalid";
    } else {
      newValidationStates.interests = "valid";
    }

    const peopleToMeetResult = validatePeopleToMeet(
      preferencesData.people_to_meet,
    );
    if (!peopleToMeetResult.isValid) {
      newErrors.people_to_meet = peopleToMeetResult.error;
      newValidationStates.people_to_meet = "invalid";
    } else {
      newValidationStates.people_to_meet = "valid";
    }

    const vibeResult = validateVibe(preferencesData.vibe);
    if (!vibeResult.isValid) {
      newErrors.vibe = vibeResult.error;
      newValidationStates.vibe = "invalid";
    } else {
      newValidationStates.vibe = "valid";
    }

    const preferredTimesResult = validatePreferredTimes(
      preferencesData.preferred_times,
    );
    if (!preferredTimesResult.isValid) {
      newErrors.preferred_times = preferredTimesResult.error;
      newValidationStates.preferred_times = "invalid";
    } else {
      newValidationStates.preferred_times = "valid";
    }

    setErrors(newErrors);
    setValidationStates(newValidationStates);
    return Object.keys(newErrors).length === 0;
  };

  // Check if form is valid for save button state
  const isFormValid = () => {
    const requiredFields = [
      "first_name",
      "last_name",
      "email",
      "interests",
      "people_to_meet",
      "vibe",
      "preferred_times",
    ];
    return requiredFields.every((field) => validationStates[field] === "valid");
  };

  const handleInputChange = (field, value) => {
    setProfileData((prev) => ({
      ...prev,
      [field]: value,
    }));

    // Clear error immediately when user starts typing
    if (errors[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: undefined,
      }));
    }

    // Reset validation state
    setValidationStates((prev) => ({
      ...prev,
      [field]: undefined,
    }));

    // Trigger real-time validation based on field
    switch (field) {
      case "first_name":
        validateFieldWithDelay(field, value, validateFirstName);
        break;
      case "last_name":
        validateFieldWithDelay(field, value, validateLastName);
        break;
      case "email":
        validateFieldWithDelay(field, value, validateEmail);
        break;
    }
  };

  const handlePreferenceChange = (field, value) => {
    setPreferencesData((prev) => ({
      ...prev,
      [field]: value,
    }));

    // Clear error immediately when user changes preferences
    if (errors[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: undefined,
      }));
    }

    // Reset validation state
    setValidationStates((prev) => ({
      ...prev,
      [field]: undefined,
    }));

    // Trigger validation for preferences
    if (field === "interests") {
      validateFieldWithDelay(field, value, validateInterests);
    } else if (field === "people_to_meet") {
      validateFieldWithDelay(field, value, validatePeopleToMeet);
    } else if (field === "vibe") {
      validateFieldWithDelay(field, value, validateVibe);
    } else if (field === "preferred_times") {
      validateFieldWithDelay(field, value, validatePreferredTimes);
    }
  };

  const handleSingleSelection = (field, value) => {
    const newValue = preferencesData[field] === value ? null : value;
    setPreferencesData((prev) => ({
      ...prev,
      [field]: newValue,
    }));

    // Clear any existing errors for this field
    if (errors[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: undefined,
      }));
    }

    // Reset validation state
    setValidationStates((prev) => ({
      ...prev,
      [field]: undefined,
    }));

    // Trigger validation for single selection fields
    if (field === "vibe") {
      validateFieldWithDelay(field, newValue, validateVibe);
    } else if (field === "preferred_times") {
      validateFieldWithDelay(field, newValue, validatePreferredTimes);
    }
  };

  const handleMultipleSelection = (field, value) => {
    const currentArray = preferencesData[field] || [];
    const isSelected = currentArray.includes(value);

    let newArray;
    if (isSelected) {
      newArray = currentArray.filter((item) => item !== value);
    } else {
      newArray = [...currentArray, value];
    }

    setPreferencesData((prev) => ({
      ...prev,
      [field]: newArray,
    }));

    // Trigger validation for the updated array
    handlePreferenceChange(field, newArray);
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      triggerFeedback();
      return;
    }

    try {
      setIsSaving(true);
      console.log("🚀 Saving profile and preferences...");

      // Prepare profile data with FormData for photo upload
      const formData = new FormData();
      formData.append("first_name", profileData.first_name.trim());
      formData.append("last_name", profileData.last_name.trim());
      formData.append("email", profileData.email.trim());

      // Append profile photo
      if (newProfilePhoto) {
        const filename =
          newProfilePhoto.split("/").pop() || "profile_photo.jpg";
        const match = /\.([a-zA-Z0-9]+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : "image";
        formData.append("profile_photo", {
          uri: newProfilePhoto,
          name: filename,
          type,
        });
      }

      // Save profile data and preferences in parallel
      const [profileResponse, preferencesResponse] = await Promise.all([
        apiService.account.editUserProfile(formData),
        apiService.account.setUserPreferences(preferencesData),
      ]);

      console.log("✅ Profile updated:", profileResponse);
      console.log("✅ Preferences updated:", preferencesResponse);

      // Provide tactile feedback
      triggerFeedback();

      showSuccess(
        "Profile Updated Successfully!",
        "Your profile and preferences have been saved.",
        [
          {
            text: "Continue",
            onPress: () => navigation.goBack(),
          },
        ],
      );
    } catch (error) {
      console.error("Error updating profile:", error);
      triggerFeedback();

      let errorMessage = "Failed to update profile. Please try again.";

      if (error.response) {
        const status = error.response.status;
        const serverMessage =
          error.response.data?.message || error.response.data?.detail;

        switch (status) {
          case 400:
            errorMessage =
              serverMessage ||
              "Invalid data provided. Please check your inputs.";
            break;
          case 500:
            errorMessage = "Server error. Please try again later.";
            break;
          default:
            errorMessage = serverMessage || errorMessage;
        }
      } else if (error.request) {
        errorMessage =
          "Network error. Please check your connection and try again.";
      }

      showError(
        "Error",
        typeof errorMessage === "string"
          ? errorMessage
          : errorMessage?.msg ||
              errorMessage?.message ||
              JSON.stringify(errorMessage),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const renderInputField = (label, field, placeholder, options = {}) => {
    const hasError = !!errors[field];
    const isValid = validationStates[field] === "valid";
    const isValidatingField = isValidating[field];

    return (
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>{label}</Text>
        <View style={styles.inputWrapper}>
          <TextInput
            style={[
              styles.input,
              options.editable === false && styles.inputDisabled,
            ]}
            value={profileData[field]}
            onChangeText={(value) => handleInputChange(field, value)}
            placeholder={placeholder}
            placeholderTextColor="#999999"
            editable={options.editable !== false}
            autoCapitalize={options.autoCapitalize || "words"}
            keyboardType={options.keyboardType || "default"}
            autoComplete={options.autoComplete || "off"}
          />
          {(isValidatingField || isValid || hasError) && (
            <View style={styles.validationIndicator}>
              {isValidatingField && (
                <ActivityIndicator size="small" color="#008d95" />
              )}
              {!isValidatingField && isValid && (
                <Ionicons name="checkmark-circle" size={16} color="#008d95" />
              )}
              {!isValidatingField && hasError && (
                <Ionicons name="close-circle" size={16} color="#ff0000" />
              )}
            </View>
          )}
        </View>
        {hasError && (
          <Text style={styles.errorText}>
            {typeof errors[field] === "string"
              ? errors[field]
              : JSON.stringify(errors[field])}
          </Text>
        )}
      </View>
    );
  };

  const renderNameFields = () => {
    const firstNameHasError = !!errors.first_name;
    const lastNameHasError = !!errors.last_name;
    const firstNameIsValid = validationStates.first_name === "valid";
    const lastNameIsValid = validationStates.last_name === "valid";
    const firstNameIsValidating = isValidating.first_name;
    const lastNameIsValidating = isValidating.last_name;

    return (
      <View style={styles.nameFieldsContainer}>
        {/* First Name Field */}
        <View style={styles.nameFieldContainer}>
          <Text style={styles.inputLabel}>First Name</Text>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              value={profileData.first_name}
              onChangeText={(value) => handleInputChange("first_name", value)}
              placeholder="Enter your first name"
              placeholderTextColor="#999999"
              autoCapitalize="words"
              autoComplete="given-name"
            />
            {(firstNameIsValidating ||
              firstNameIsValid ||
              firstNameHasError) && (
              <View style={styles.validationIndicator}>
                {firstNameIsValidating && (
                  <ActivityIndicator size="small" color="#008d95" />
                )}
                {!firstNameIsValidating && firstNameIsValid && (
                  <Ionicons name="checkmark-circle" size={16} color="#008d95" />
                )}
                {!firstNameIsValidating && firstNameHasError && (
                  <Ionicons name="close-circle" size={16} color="#ff0000" />
                )}
              </View>
            )}
          </View>
          {firstNameHasError && (
            <Text style={styles.errorText}>
              {typeof errors.first_name === "string"
                ? errors.first_name
                : JSON.stringify(errors.first_name)}
            </Text>
          )}
        </View>

        {/* Last Name Field */}
        <View style={styles.nameFieldContainer}>
          <Text style={styles.inputLabel}>Last Name</Text>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              value={profileData.last_name}
              onChangeText={(value) => handleInputChange("last_name", value)}
              placeholder="Enter your last name"
              placeholderTextColor="#999999"
              autoCapitalize="words"
              autoComplete="family-name"
            />
            {(lastNameIsValidating || lastNameIsValid || lastNameHasError) && (
              <View style={styles.validationIndicator}>
                {lastNameIsValidating && (
                  <ActivityIndicator size="small" color="#008d95" />
                )}
                {!lastNameIsValidating && lastNameIsValid && (
                  <Ionicons name="checkmark-circle" size={16} color="#008d95" />
                )}
                {!lastNameIsValidating && lastNameHasError && (
                         <Ionicons name="close-circle" size={16} color="#ff0000" />
                )}
              </View>
            )}
          </View>
          {lastNameHasError && (
            <Text style={styles.errorText}>
              {typeof errors.last_name === "string"
                ? errors.last_name
                : JSON.stringify(errors.last_name)}
            </Text>
          )}
        </View>
      </View>
    );
  };

  const renderBasicInfoSection = () => (
    <View style={styles.sectionContainer}>
      <BlurView intensity={30} style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Personal</Text>
        </View>

        {renderNameFields()}
        {renderInputField("Email", "email", "Enter your email address", {
          keyboardType: "email-address",
          autoCapitalize: "none",
          autoComplete: "email",
        })}
        {renderInputField(
          "Username",
          "username",
          "Username cannot be changed",
          {
            editable: false,
          },
        )}
      </BlurView>
    </View>
  );

  const renderProfilePhotoSection = () => {
    const displayImage = newProfilePhoto || profileData.profile_photo;

    return (
      <View style={styles.photoContainer}>
        <TouchableOpacity onPress={openProfilePhotoOptions} activeOpacity={0.8}>
          {displayImage ? (
            <Image source={{ uri: displayImage }} style={styles.profilePhoto} />
          ) : (
            <Ionicons name="person-circle" size={120} color="#CCCCCC" />
          )}
          <View style={styles.photoOverlay}>
            {isPhotoPicking ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="camera" size={20} color="#FFFFFF" />
            )}
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  const renderInterestsSection = () => {
    const selectedInterests = preferencesData.interests || [];
    const hasError = !!errors.interests;
    const isValid = validationStates.interests === "valid";

    const predefinedInterests = [
      "Music",
      "Sports",
      "Movies",
      "Reading",
      "Gaming",
      "Travel",
      "Photography",
      "Cooking",
      "Art",
      "Technology",
      "Fitness",
      "Dancing",
      "Fashion",
      "Nature",
      "Food",
      "Learning",
    ];

    const handleInterestToggle = (interest) => {
      const currentInterests = preferencesData.interests || [];
      const isSelected = currentInterests.includes(interest);

      if (isSelected) {
        setPreferencesData((prev) => ({
          ...prev,
          interests: currentInterests.filter((item) => item !== interest),
        }));
      } else {
        setPreferencesData((prev) => ({
          ...prev,
          interests: [...currentInterests, interest],
        }));
      }

      // Trigger validation
      const newInterests = isSelected
        ? currentInterests.filter((item) => item !== interest)
        : [...currentInterests, interest];
      handlePreferenceChange("interests", newInterests);
    };

    return (
      <View style={styles.sectionContainer}>
        <BlurView intensity={30} style={styles.section}>
          <View style={styles.sectionHeaderWithValidation}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Interests</Text>
            </View>
            {isValid && (
              <Ionicons name="checkmark-circle" size={20} color="#008d95" />
            )}
          </View>
          <Text style={styles.sectionSubtitle}>
            Tell us what you're passionate about (select at least 1, max 10)
          </Text>

          <View style={styles.interestTagsContainer}>
            {predefinedInterests.map((interest) => {
              const isSelected = selectedInterests.includes(interest);
              return (
                <TouchableOpacity
                  key={interest}
                  style={[
                    styles.interestTag,
                    isSelected && styles.interestTagSelected,
                  ]}
                  onPress={() => handleInterestToggle(interest)}
                >
                  <Text
                    style={[
                      styles.interestTagText,
                      isSelected && styles.interestTagTextSelected,
                    ]}
                  >
                    {interest}
                  </Text>
                  {isSelected && (
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color="#008d95"
                      style={styles.interestTagIcon}
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Validation Messages */}
          {hasError && (
            <Text style={styles.errorText}>
              {typeof errors.interests === "string"
                ? errors.interests
                : JSON.stringify(errors.interests)}
            </Text>
          )}
        </BlurView>
      </View>
    );
  };

  const renderVibeSection = () => {
    const hasError = !!errors.vibe;
    const isValid = validationStates.vibe === "valid";

    const predefinedVibes = [
      "Chill",
      "Energetic",
      "Creative",
      "Academic",
      "Social",
      "Adventurous",
      "Laid-back",
      "Ambitious",
      "Artistic",
      "Athletic",
      "Thoughtful",
      "Outgoing",
    ];

    return (
      <View style={styles.sectionContainer}>
        <BlurView intensity={30} style={styles.section}>
          <View style={styles.sectionHeaderWithValidation}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Vibe</Text>
            </View>
            {isValid && (
              <Ionicons name="checkmark-circle" size={20} color="#008d95" />
            )}
          </View>
          <Text style={styles.sectionSubtitle}>
            What describes your personality? (required)
          </Text>

          <View style={styles.interestTagsContainer}>
            {predefinedVibes.map((vibe) => {
              const isSelected = preferencesData.vibe === vibe;
              return (
                <TouchableOpacity
                  key={vibe}
                  style={[
                    styles.interestTag,
                    isSelected && styles.interestTagSelected,
                  ]}
                  onPress={() => handleSingleSelection("vibe", vibe)}
                >
                  <Text
                    style={[
                      styles.interestTagText,
                      isSelected && styles.interestTagTextSelected,
                    ]}
                  >
                    {vibe}
                  </Text>
                  {isSelected && (
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color="#008d95"
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Validation Messages */}
          {hasError && (
            <Text style={styles.errorText}>
              {typeof errors.vibe === "string"
                ? errors.vibe
                : JSON.stringify(errors.vibe)}
            </Text>
          )}
        </BlurView>
      </View>
    );
  };

  const renderPeopleToMeetSection = () => {
    const hasError = !!errors.people_to_meet;
    const isValid = validationStates.people_to_meet === "valid";

    const predefinedPeopleToMeet = [
      "Study Partners",
      "Friends",
      "Workout Buddies",
      "Creative Collaborators",
      "Mentors",
      "Like-minded People",
      "Adventure Partners",
      "Gaming Friends",
      "Food Lovers",
      "Travel Companions",
      "Book Club Members",
      "Project Partners",
    ];

    return (
      <View style={styles.sectionContainer}>
        <BlurView intensity={30} style={styles.section}>
          <View style={styles.sectionHeaderWithValidation}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>People You'd Like to Meet</Text>
            </View>
            {isValid && (
              <Ionicons name="checkmark-circle" size={20} color="#008d95" />
            )}
          </View>
          <Text style={styles.sectionSubtitle}>
            What types of connections are you looking for? (select at least 1,
            max 8)
          </Text>

          <View style={styles.interestTagsContainer}>
            {predefinedPeopleToMeet.map((person) => {
              const isSelected = (
                preferencesData.people_to_meet || []
              ).includes(person);
              return (
                <TouchableOpacity
                  key={person}
                  style={[
                    styles.interestTag,
                    isSelected && styles.interestTagSelected,
                  ]}
                  onPress={() =>
                    handleMultipleSelection("people_to_meet", person)
                  }
                >
                  <Text
                    style={[
                      styles.interestTagText,
                      isSelected && styles.interestTagTextSelected,
                    ]}
                  >
                    {person}
                  </Text>
                  {isSelected && (
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color="#008d95"
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Validation Messages */}
          {hasError && (
            <Text style={styles.errorText}>
              {typeof errors.people_to_meet === "string"
                ? errors.people_to_meet
                : JSON.stringify(errors.people_to_meet)}
            </Text>
          )}
        </BlurView>
      </View>
    );
  };

  const renderPreferredTimesSection = () => {
    const hasError = !!errors.preferred_times;
    const isValid = validationStates.preferred_times === "valid";

    const predefinedTimes = [
      "Early Morning (6-9 AM)",
      "Morning (9-12 PM)",
      "Afternoon (12-3 PM)",
      "Late Afternoon (3-6 PM)",
      "Evening (6-9 PM)",
      "Night (9-12 AM)",
      "Late Night (12-3 AM)",
      "Weekdays",
      "Weekends",
      "Anytime",
      "Study Hours",
      "Free Time",
    ];

    return (
      <View style={styles.sectionContainer}>
        <BlurView intensity={30} style={styles.section}>
          <View style={styles.sectionHeaderWithValidation}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>When Are You Most Active?</Text>
            </View>
            {isValid && (
              <Ionicons name="checkmark-circle" size={20} color="#008d95" />
            )}
          </View>
          <Text style={styles.sectionSubtitle}>
            Select your preferred times for activities (required)
          </Text>

          <View style={styles.interestTagsContainer}>
            {predefinedTimes.map((time) => {
              const isSelected = preferencesData.preferred_times === time;
              return (
                <TouchableOpacity
                  key={time}
                  style={[
                    styles.interestTag,
                    isSelected && styles.interestTagSelected,
                  ]}
                  onPress={() => handleSingleSelection("preferred_times", time)}
                >
                  <Text
                    style={[
                      styles.interestTagText,
                      isSelected && styles.interestTagTextSelected,
                    ]}
                  >
                    {time}
                  </Text>
                  {isSelected && (
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color="#008d95"
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Validation Messages */}
          {hasError && (
            <Text style={styles.errorText}>
              {typeof errors.preferred_times === "string"
                ? errors.preferred_times
                : JSON.stringify(errors.preferred_times)}
            </Text>
          )}
        </BlurView>
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>My Profile</Text>
          </View>
          <View style={styles.headerRightSpace} />
        </View>

        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#008d95" />
          <Text style={styles.loadingText}>Loading your profile...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>My Profile</Text>
        </View>
        <View style={styles.headerRightSpace} />
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {renderProfilePhotoSection()}
          {renderBasicInfoSection()}
          <View ref={preferencesStartRef}>{renderInterestsSection()}</View>
          {renderVibeSection()}
          {renderPeopleToMeetSection()}
          {renderPreferredTimesSection()}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Sticky Submit Button */}
      <View
        style={[
          styles.stickyButtonContainer,
          { paddingBottom: insets.bottom + 10 },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.submitButton,
            (isSaving || !isFormValid()) && styles.submitButtonDisabled,
          ]}
          onPress={handleSubmit}
          disabled={isSaving || !isFormValid()}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : isFormValid() ? (
            <Ionicons name="checkmark" size={20} color="#FFFFFF" />
          ) : (
            <Ionicons name="alert-circle" size={20} color="#FFFFFF" />
          )}
          <Text style={styles.submitButtonText}>
            {isSaving
              ? "Saving Changes..."
              : isFormValid()
                ? "Update Profile"
                : "Complete Required Fields"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: Platform.OS === "ios" ? 60 : 60,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  backButton: {
    width: 39,
    marginRight: 0,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 100,
    padding: 8,
  },
  headerTitleContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
    textAlign: "center",
  },
  headerRightSpace: {
    width: 39, // Same width as back button to balance the layout
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 100, // Add padding at the bottom for the sticky button
  },
  sectionContainer: {
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 20,
    backgroundColor: "rgba(3, 3, 3, 0.33)",
    backdropFilter: "blur(10px)",
  },
  section: {
    flex: 1,
    padding: 20,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 12,
    fontFamily: getFont("bold"),
    textAlign: "center",
  },
  sectionSubtitle: {
    fontSize: 14,
    color: "#CCCCCC",
    marginBottom: 20,
    fontFamily: getFont("regular"),
  },

  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 8,
    fontFamily: getFont("semibold"),
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  input: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: getFont("regular"),
  },

  inputDisabled: {
    color: "#CCCCCC",
  },
  errorText: {
    color: "#FF6B6B",
    fontSize: 13,
    marginTop: 6,
    marginLeft: 4,
    fontFamily: getFont("regular"),
    opacity: 0.9,
  },

  validationIndicator: {
    marginLeft: 8,
    justifyContent: "center",
    alignItems: "center",
    width: 20,
    height: 20,
  },

  interestTagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  interestTag: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  interestTagSelected: {
    backgroundColor: "rgba(0, 104, 122, 0.3)",
    borderColor: "#008d95",
  },
  interestTagText: {
    fontSize: 14,
    color: "#FFFFFF",
    fontFamily: getFont("medium"),
  },
  interestTagTextSelected: {
    color: "#008d95",
    fontWeight: "600",
  },
  interestTagIcon: {
    marginLeft: 2,
  },

  submitButton: {
    backgroundColor: "#008d95",
    borderRadius: 100,
    paddingVertical: 18,
    paddingHorizontal: 20,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    shadowColor: "#008d95",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  submitButtonDisabled: {
    backgroundColor: "#666666",
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
    marginLeft: 8,
    fontFamily: getFont("bold"),
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    color: "#FFFFFF",
    fontSize: 16,
    marginTop: 15,
    textAlign: "center",
    fontFamily: getFont("regular"),
  },
  stickyButtonContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 20,
    backgroundColor: "rgba(0, 0, 0, 0)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  sectionHeaderWithValidation: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  // ----- New styles for profile photo -----
  photoContainer: {
    alignItems: "center",
    marginBottom: 30,
  },
  profilePhoto: {
    width: 150,
    height: 150,
    borderRadius: 100,
  },
  photoOverlay: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 16,
    padding: 6,
  },
  // ----- New styles for name fields -----
  nameFieldsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
    gap: 10,
  },
  nameFieldContainer: {
    flex: 1,
  },
});

// Wrap with React.memo to prevent unnecessary re-renders
export default React.memo(ManageProfileScreen);
