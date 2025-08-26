import React, { useState, useRef, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import apiService from "../../../utilities/apiService";
import Ionicons from "@expo/vector-icons/Ionicons";
import PreferencesPopup from "../../popups/preferences";
import TransparentSafeAreaView from "../../components/screen/TransparentSafeAreaView";
export default function NonStudentJoinScreen({ onContinue, onBack }) {
  const insets = useSafeAreaInsets();
  const { showError } = useAlert();
  const [currentStep, setCurrentStep] = useState("email"); // 'email' or 'password'
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [formFields, setFormFields] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [isValidating, setIsValidating] = useState({});
  const [validationSuccess, setValidationSuccess] = useState({});
  const [showPreferencesPopup, setShowPreferencesPopup] = useState(false);

  // Animation refs
  const emailAnimY = useRef(new Animated.Value(0)).current;
  const emailAnimOpacity = useRef(new Animated.Value(1)).current;
  const passwordAnimY = useRef(new Animated.Value(100)).current;
  const passwordAnimOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fetchJoinForm();
  }, []);

  const fetchJoinForm = async () => {
    try {
      setIsLoading(true);
      const response = await apiService.auth.getJoinForm();
      setFormFields(response);
    } catch (error) {
      console.error("Error fetching join form:", error);
      showError(
        "Error",
        "Failed to load registration form. Please try again.",
        [
          {
            text: "Retry",
            onPress: fetchJoinForm,
          },
          {
            text: "Go Back",
            style: "cancel",
            onPress: onBack,
          },
        ],
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Frontend validation functions
  const validateEmail = (email) => {
    if (!email || !email.trim()) {
      return { valid: false, error: null };
    }

    const emailTrimmed = email.trim();

    // Basic email format validation
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(emailTrimmed)) {
      return {
        valid: false,
        error: "Please enter a valid email address",
      };
    }

    // Check for .edu domains (not allowed for non-students)
    const domain = emailTrimmed.split("@")[1].toLowerCase();
    if (domain.endsWith(".edu")) {
      return {
        valid: false,
        error: "College emails should use student registration instead.",
      };
    }

    // Check for common university domains that might not end in .edu
    const universityDomains = [
      "ac.uk",
      "edu.au",
      "edu.ca",
      "university.edu",
      "college.edu",
      "uni.edu",
      "school.edu",
      "campus.edu",
    ];

    if (universityDomains.some((uniDomain) => domain.endsWith(uniDomain))) {
      return {
        valid: false,
        error: "College emails should use student registration instead.",
      };
    }

    return { valid: true, error: null };
  };

  const validatePassword = (password) => {
    if (!password || !password.trim()) {
      return { valid: false, error: null };
    }

    if (password.length < 8) {
      return {
        valid: false,
        error: "Password must be at least 8 characters long",
      };
    }

    return { valid: true, error: null };
  };

  // Debounced validation function
  const validateField = useRef(null);

  useEffect(() => {
    validateField.current = debounce((field, value) => {
      if (!value || !value.trim()) {
        setValidationErrors((prev) => ({ ...prev, [field]: null }));
        setValidationSuccess((prev) => ({ ...prev, [field]: false }));
        setIsValidating((prev) => ({ ...prev, [field]: false }));
        return;
      }

      setIsValidating((prev) => ({ ...prev, [field]: true }));

      // Simulate a brief validation delay for better UX
      setTimeout(() => {
        let validationResult;

        if (field === "email") {
          validationResult = validateEmail(value);
        } else if (field === "password") {
          validationResult = validatePassword(value);
        } else {
          validationResult = { valid: true, error: null };
        }

        if (validationResult.valid) {
          setValidationErrors((prev) => ({ ...prev, [field]: null }));
          setValidationSuccess((prev) => ({
            ...prev,
            [field]: true,
          }));
        } else {
          setValidationErrors((prev) => ({
            ...prev,
            [field]: validationResult.error,
          }));
          setValidationSuccess((prev) => ({
            ...prev,
            [field]: false,
          }));
        }

        setIsValidating((prev) => ({ ...prev, [field]: false }));
      }, 200); // Small delay to show loading state
    }, 300); // Reduced debounce time since no API call
  }, []);

  // Simple debounce function
  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));

    // Clear previous validation state when user starts typing
    setValidationErrors((prev) => ({ ...prev, [field]: null }));
    setValidationSuccess((prev) => ({ ...prev, [field]: false }));

    // Trigger validation with debounce
    if (validateField.current) {
      validateField.current(field, value);
    }
  };

  const handleEmailSubmit = () => {
    const email = formData.email.trim();

    if (!email) {
      setValidationErrors((prev) => ({
        ...prev,
        email: "Email is required",
      }));
      return;
    }

    // Don't proceed if there are validation errors or validation is in progress
    if (validationErrors.email || isValidating.email) {
      return;
    }

    // Animate email field out (slide up and fade)
    Animated.parallel([
      Animated.timing(emailAnimY, {
        toValue: -100,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(emailAnimOpacity, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // After email animation completes, animate password field in
      setCurrentStep("password");
      Animated.parallel([
        Animated.timing(passwordAnimY, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(passwordAnimOpacity, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
      ]).start();
    });
  };

  const handlePasswordSubmit = () => {
    const password = formData.password.trim();

    if (!password) {
      setValidationErrors((prev) => ({
        ...prev,
        password: "Password is required",
      }));
      return;
    }

    // Basic password validation
    if (password.length < 8) {
      setValidationErrors((prev) => ({
        ...prev,
        password: "Password must be at least 8 characters long",
      }));
      return;
    }

    handleJoin();
  };

  const handleJoin = async () => {
    console.log("🚀 handleJoin called");
    if (isSubmitting) {
      console.log("❌ Already submitting, returning early");
      return;
    }

    // Final validation check
    const email = formData.email.trim();
    const password = formData.password.trim();

    console.log("📧 Email:", email);
    console.log("🔐 Password length:", password.length);
    console.log("⚠️ Current validation errors:", validationErrors);

    if (!email) {
      console.log("❌ No email provided");
      setValidationErrors((prev) => ({
        ...prev,
        email: "Email is required",
      }));
      return;
    }

    if (!password) {
      console.log("❌ No password provided");
      setValidationErrors((prev) => ({
        ...prev,
        password: "Password is required",
      }));
      return;
    }

    if (password.length < 8) {
      console.log("❌ Password too short");
      setValidationErrors((prev) => ({
        ...prev,
        password: "Password must be at least 8 characters long",
      }));
      return;
    }

    // Clear any lingering validation errors for current fields if they're actually valid
    const emailValidation = validateEmail(email);
    const passwordValidation = validatePassword(password);

    if (!emailValidation.valid) {
      console.log("❌ Email validation failed:", emailValidation.error);
      setValidationErrors((prev) => ({
        ...prev,
        email: emailValidation.error,
      }));
      return;
    }

    if (!passwordValidation.valid) {
      console.log("❌ Password validation failed:", passwordValidation.error);
      setValidationErrors((prev) => ({
        ...prev,
        password: passwordValidation.error,
      }));
      return;
    }

    // Clear validation errors before API call
    setValidationErrors({});

    console.log("✅ All validation passed, calling API...");
    setIsSubmitting(true);
    try {
      // Prepare the form data with password duplicated as required by API
      const submissionData = {
        email: email,
        password1: password,
        password2: password, // Duplicate password as requested
      };

      console.log("📤 Calling joinAsNonStudent API with data:", submissionData);

      // Call the non-student registration API
      const registrationResponse =
        await apiService.auth.joinAsNonStudent(submissionData);

      console.log("✅ Registration successful:", registrationResponse);

      // Auto-login the user with the same credentials
      console.log("🔐 Attempting auto-login...");
      try {
        const loginResponse = await apiService.auth.login(email, password);
        console.log("✅ Auto-login successful:", loginResponse);

        // Proceed to next page with both registration and login data
        if (onContinue) {
          console.log("🎉 Calling onContinue with combined response");
          await onContinue({
            registration: registrationResponse,
            login: loginResponse,
            autoLoginSuccessful: true,
          });

          // Set up 30-second delay to check if user has completed preferences
          console.log("⏰ Setting up 30-second preference check timer");
          setTimeout(async () => {
            try {
              console.log("🔍 Checking user preferences completion status...");
              const preferencesCompleted =
                await apiService.auth.checkPreferencesCompleted();
              console.log(
                "📊 Preferences completion status:",
                preferencesCompleted,
              );

              // The API returns "false" as a string, so check for falsy values
              if (
                preferencesCompleted === false ||
                preferencesCompleted === "false"
              ) {
                console.log(
                  "⚠️ User preferences not completed, showing reminder alert",
                );
                showError(
                  "Complete Your Profile",
                  "Don't forget to complete your profile! Name, preferences, & interests!",
                  [
                    {
                      text: "Later",
                      style: "cancel",
                    },
                    {
                      text: "Complete Now",
                      onPress: () => {
                        console.log("👤 User chose to complete profile now");
                        setShowPreferencesPopup(true);
                      },
                    },
                  ],
                );
              } else {
                console.log("✅ User preferences already completed");
              }
            } catch (error) {
              console.error("❌ Error checking preferences completion:", error);
              // Silently fail - don't show error to user for this background check
            }
          }, 30000); // 30 seconds delay
        }
      } catch (loginError) {
        console.error("❌ Auto-login failed:", loginError);

        // Still proceed since registration was successful, but inform about login failure
        if (onContinue) {
          console.log("⚠️ Proceeding despite login failure");
          await onContinue({
            registration: registrationResponse,
            login: null,
            autoLoginSuccessful: false,
            loginError: loginError.message,
          });
        }
      }
    } catch (error) {
      console.error("Error during registration:", error);

      // Handle specific API errors
      if (error.response?.data) {
        const errors = error.response.data;
        console.log("📋 Processing backend errors:", errors);

        // Check for field-specific errors and decide whether to show as alert or validation error
        let hasShownAlert = false;

        // Handle email errors
        if (errors.email && Array.isArray(errors.email)) {
          const emailError = errors.email[0];
          console.log("📧 Email error:", emailError);

          // Show certain email errors as alerts instead of validation errors
          if (
            emailError.toLowerCase().includes("already registered") ||
            emailError.toLowerCase().includes("already exists") ||
            emailError.toLowerCase().includes("already taken")
          ) {
            showError("Email Already Registered", emailError);
            hasShownAlert = true;
          } else {
            // Show as validation error for format issues
            setValidationErrors((prev) => ({
              ...prev,
              email: emailError,
            }));
          }
        }

        // Handle password errors
        if (errors.password1 && Array.isArray(errors.password1)) {
          const passwordError = errors.password1[0];
          console.log("🔐 Password1 error:", passwordError);

          // Show password errors as validation errors (they're usually format related)
          setValidationErrors((prev) => ({
            ...prev,
            password: passwordError,
          }));
        }

        if (errors.password2 && Array.isArray(errors.password2)) {
          const password2Error = errors.password2[0];
          console.log("🔐 Password2 error:", password2Error);

          // Show password mismatch as validation error
          setValidationErrors((prev) => ({
            ...prev,
            password: password2Error,
          }));
        }

        // Handle general errors
        if (errors.general && Array.isArray(errors.general)) {
          showError("Registration Failed", errors.general[0]);
          hasShownAlert = true;
        } else if (errors.error) {
          // Handle single error message
          showError("Registration Failed", errors.error);
          hasShownAlert = true;
        } else if (typeof errors === "string") {
          // Handle string error response
          showError("Registration Failed", errors);
          hasShownAlert = true;
        } else if (!hasShownAlert) {
          // Only show fallback if no specific error was shown
          showError(
            "Registration Failed",
            "Please check your information and try again.",
          );
        }
      } else if (error.response?.status === 400) {
        showError(
          "Registration Failed",
          "Please check your information and try again.",
        );
      } else if (error.response?.status === 500) {
        showError(
          "Server Error",
          "We're experiencing technical difficulties. Please try again later.",
        );
      } else if (error.request) {
        showError(
          "Network Error",
          "Please check your internet connection and try again.",
        );
      } else {
        showError(
          "Registration Failed",
          "An unexpected error occurred. Please try again.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <TransparentSafeAreaView
        style={[styles.container, { paddingTop: insets.top }]}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Ionicons
              name="chevron-back-circle-outline"
              size={32}
              color="#fff"
            />
          </TouchableOpacity>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </TransparentSafeAreaView>
    );
  }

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
        <Text style={styles.subtitle}>
          {currentStep === "email"
            ? "Enter your email to begin"
            : "Create a password"}
        </Text>

        <View style={styles.form}>
          {currentStep === "email" && (
            <Animated.View
              style={[
                styles.inputContainer,
                {
                  transform: [{ translateY: emailAnimY }],
                  opacity: emailAnimOpacity,
                },
              ]}
            >
              <View style={styles.inputWrapper}>
                <TextInput
                  style={[
                    styles.input,
                    validationErrors.email && styles.inputError,
                    validationSuccess.email && styles.inputSuccess,
                  ]}
                  placeholder="your.email@example.com"
                  placeholderTextColor="#999"
                  value={formData.email}
                  onChangeText={(value) => handleInputChange("email", value)}
                  onSubmitEditing={handleEmailSubmit}
                  autoFocus={true}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  keyboardAppearance="dark"
                  returnKeyType="next"
                />
                <View style={styles.validationIndicator}>
                  {isValidating.email && (
                    <ActivityIndicator size="small" color="#007AFF" />
                  )}
                  {validationSuccess.email && !isValidating.email && (
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color="#008d95"
                    />
                  )}
                  {validationErrors.email && !isValidating.email && (
                    <Ionicons name="close-circle" size={20} color="#FF4444" />
                  )}
                </View>
              </View>
              {validationErrors.email && (
                <Text style={styles.errorText}>{validationErrors.email}</Text>
              )}
            </Animated.View>
          )}

          {currentStep === "password" && (
            <Animated.View
              style={[
                styles.inputContainer,
                {
                  transform: [{ translateY: passwordAnimY }],
                  opacity: passwordAnimOpacity,
                },
              ]}
            >
              <View style={styles.inputWrapper}>
                <TextInput
                  style={[
                    styles.input,
                    validationErrors.password && styles.inputError,
                  ]}
                  placeholder="Enter a secure password"
                  placeholderTextColor="#999"
                  value={formData.password}
                  onChangeText={(value) => handleInputChange("password", value)}
                  onSubmitEditing={handlePasswordSubmit}
                  autoFocus={true}
                  secureTextEntry={true}
                  autoCorrect={false}
                  autoComplete="off"
                  keyboardAppearance="dark"
                  returnKeyType="done"
                />
                <View style={styles.validationIndicator}>
                  {formData.password.length >= 8 && (
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color="#008d95"
                    />
                  )}
                </View>
              </View>
              {validationErrors.password && (
                <Text style={styles.errorText}>
                  {validationErrors.password}
                </Text>
              )}
              {formData.password.length > 0 && formData.password.length < 8 && (
                <Text style={styles.hintText}>
                  Password must be at least 8 characters
                </Text>
              )}
            </Animated.View>
          )}
        </View>

        {currentStep === "password" && (
          <TouchableOpacity
            style={[
              styles.joinButton,
              isSubmitting && styles.joinButtonDisabled,
            ]}
            onPress={handleJoin}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.joinButtonText}>Create Account</Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Preferences Popup */}
      <PreferencesPopup
        visible={showPreferencesPopup}
        onClose={() => setShowPreferencesPopup(false)}
        onComplete={() => {
          console.log("✅ User preferences completed successfully");
          setShowPreferencesPopup(false);
          // Optionally refresh the preferences check or update UI
        }}
      />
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
  backText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("medium"),
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 50,
    paddingBottom: Platform.OS === "android" ? 0 : 50,
    paddingHorizontal: 20,
  },
  subtitle: {
    fontSize: 22,
    color: "#f0f0f0",
    textAlign: "center",
    marginBottom: 48,
    lineHeight: 24,
    fontFamily: getFont("semibold"),
  },
  form: {
    width: "100%",
    marginBottom: 32,
    height: 60, // Fixed height to prevent layout shifts
    paddingHorizontal: 10,
  },
  inputContainer: {
    width: "100%",
  },
  inputWrapper: {
    position: "relative",
    width: "100%",
  },
  input: {
    backgroundColor: "transparent",
    borderRadius: 0,
    padding: 0,
    paddingRight: 30,
    marginBottom: 16,
    fontSize: 20,
    color: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#fff",
    borderStyle: "solid",
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  inputError: {
    borderBottomColor: "#FF4444",
  },
  inputSuccess: {
    borderBottomColor: "#008d95",
  },
  validationIndicator: {
    position: "absolute",
    right: 0,
    bottom: 18,
    width: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  errorText: {
    color: "#FF4444",
    fontSize: 14,
    textAlign: "center",
    marginTop: -12,
    marginBottom: 16,
    fontFamily: getFont("regular"),
  },
  hintText: {
    color: "#999",
    fontSize: 14,
    textAlign: "center",
    marginTop: -12,
    marginBottom: 16,
    fontFamily: getFont("regular"),
  },
  joinButton: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 30,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    width: "100%",
  },
  joinButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
    fontFamily: getFont("semibold"),
  },
  joinButtonDisabled: {
    backgroundColor: "#666666",
    opacity: 0.7,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  loadingText: {
    color: "#f0f0f0",
    fontSize: 16,
    fontFamily: getFont("regular"),
  },
});
