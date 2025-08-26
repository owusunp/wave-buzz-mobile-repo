import React, { useState, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  Animated,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getFont } from "../../components/FontProvider";
import SuccessPopup from "../../components/SuccessPopup";
import PreferencesPopup from "../../popups/preferences";
import Ionicons from "@expo/vector-icons/Ionicons";
import TransparentSafeAreaView from "../../components/screen/TransparentSafeAreaView";
// Import the auth context and alert context
import { useAuth } from "../../../utilities/authContext";
import { useAlert } from "../../components/alerts";
import apiService from "../../../utilities/apiService";

export default function LoginScreen({ onLogin, onBack }) {
  const { login } = useAuth();
  const { showError } = useAlert();
  const insets = useSafeAreaInsets();
  const [currentStep, setCurrentStep] = useState("email"); // 'email' or 'password'
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [showPreferencesPopup, setShowPreferencesPopup] = useState(false);
  const [emailError, setEmailError] = useState("");

  // Animation refs
  const emailAnimY = useRef(new Animated.Value(0)).current;
  const emailAnimOpacity = useRef(new Animated.Value(1)).current;
  const passwordAnimY = useRef(new Animated.Value(100)).current;
  const passwordAnimOpacity = useRef(new Animated.Value(0)).current;

  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email.trim());
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));

    // Clear email error when user types
    if (field === "email" && emailError) {
      setEmailError("");
    }
  };

  const handleEmailSubmit = () => {
    const email = formData.email.trim();

    if (!email) {
      setEmailError("Please enter your email address");
      return;
    }

    if (!validateEmail(email)) {
      setEmailError("Please enter a valid email address");
      return;
    }

    // Clear any existing error
    setEmailError("");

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

  const handleBackToEmail = () => {
    // Animate password field out and email field back in
    Animated.parallel([
      Animated.timing(passwordAnimY, {
        toValue: 100,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(passwordAnimOpacity, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // Reset to email step
      setCurrentStep("email");
      // Reset email animations
      emailAnimY.setValue(0);
      emailAnimOpacity.setValue(1);
      // Clear password for security
      setFormData((prev) => ({ ...prev, password: "" }));
    });
  };

  const handlePasswordSubmit = () => {
    if (formData.password.trim()) {
      handleLogin();
    }
  };

  const handleLogin = async () => {
    if (isLoading) return;

    setIsLoading(true);

    try {
      // Call the login function from auth context
      const result = await login(formData.email, formData.password);

      if (result.success) {
        // Show success popup
        setShowSuccessPopup(true);

        // Wait for popup to finish, then check preferences completion
        setTimeout(async () => {
          try {
            // Check if user has completed preferences
            const preferencesStatus =
              await apiService.auth.checkPreferencesCompleted();

            // The API returns boolean false or string "false" for incomplete preferences
            if (preferencesStatus === false || preferencesStatus === "false") {
              // Hide success popup and show preferences popup
              setShowSuccessPopup(false);
              setShowPreferencesPopup(true);
            } else {
              // Preferences already completed, proceed with login
              if (onLogin) {
                onLogin(formData);
              }
            }
          } catch (error) {
            console.error("Error checking preferences status:", error);
            // If preferences check fails, proceed with login anyway
            if (onLogin) {
              onLogin(formData);
            }
          }
        }, 3600); // 3 seconds + 300ms fade out + 300ms buffer
      } else {
        // Show error alert with try again option
        showError(
          "Login Failed",
          result.error || "Invalid credentials. Please try again.",
          [
            {
              text: "Try Again",
              style: "default",
              onPress: () => {
                // Clear password field for security and better UX
                setFormData((prev) => ({
                  ...prev,
                  password: "",
                }));
                // Reset to password step if user wants to try again
                if (currentStep === "password") {
                  // Focus will be automatically set when component re-renders
                }
              },
            },
          ],
        );
      }
    } catch (error) {
      console.error("Unexpected login error:", error);
      showError(
        "Connection Error",
        "Unable to connect to the server. Please check your internet connection and try again.",
        [
          {
            text: "Try Again",
            style: "default",
            onPress: () => {
              // Clear password field for security
              setFormData((prev) => ({ ...prev, password: "" }));
            },
          },
        ],
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handlePopupHide = () => {
    setShowSuccessPopup(false);
  };

  const handlePreferencesClose = () => {
    setShowPreferencesPopup(false);
    // Even if user closes preferences without completing, proceed with login
    if (onLogin) {
      onLogin(formData);
    }
  };

  const handlePreferencesComplete = () => {
    setShowPreferencesPopup(false);
    // Preferences completed, proceed with login
    if (onLogin) {
      onLogin(formData);
    }
  };

  return (
    <TransparentSafeAreaView
      style={[styles.container, { paddingTop: insets.top }]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={insets.top + 0}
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

        <View style={styles.content}>
          <Text style={styles.subtitle}>
            {currentStep === "email"
              ? "Enter your email"
              : "Enter your password"}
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
                <TextInput
                  style={styles.input}
                  placeholder=""
                  placeholderTextColor="#ccc"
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
                <TextInput
                  style={styles.input}
                  placeholder=""
                  placeholderTextColor="#ccc"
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
              </Animated.View>
            )}
          </View>

          {/* Email Error Message */}
          {currentStep === "email" && emailError ? (
            <Text style={styles.errorText}>{emailError}</Text>
          ) : null}

          {/* Back to Email Button (when on password step) */}
          {currentStep === "password" && (
            <TouchableOpacity
              style={styles.backToEmailButton}
              onPress={handleBackToEmail}
            >
              <Text style={styles.backToEmailText}>
                ← Change Email ({formData.email})
              </Text>
            </TouchableOpacity>
          )}

          {currentStep === "password" && (
            <TouchableOpacity
              style={[
                styles.loginButton,
                isLoading && styles.loginButtonDisabled,
              ]}
              onPress={handleLogin}
              disabled={isLoading}
            >
              <Text style={styles.loginButtonText}>
                {isLoading ? "Signing In..." : "Sign In"}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* Success Popup */}
      <SuccessPopup
        message="You have logged in!"
        visible={showSuccessPopup}
        onHide={handlePopupHide}
      />

      {/* Preferences Popup */}
      <PreferencesPopup
        visible={showPreferencesPopup}
        onClose={handlePreferencesClose}
        onComplete={handlePreferencesComplete}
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
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 30,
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
  input: {
    backgroundColor: "transparent",
    borderRadius: 0,
    padding: 0,
    marginBottom: 16,
    fontSize: 20,
    color: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#fff",
    borderStyle: "solid",
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  loginButton: {
    backgroundColor: "#008d95",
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
  loginButtonDisabled: {
    backgroundColor: "rgba(0, 122, 255, 0.5)",
    elevation: 0,
    shadowOpacity: 0,
  },
  loginButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
    fontFamily: getFont("semibold"),
  },
  errorText: {
    color: "#FF6B6B",
    fontSize: 14,
    textAlign: "center",
    marginTop: 8,
    fontFamily: getFont("regular"),
  },
  backToEmailButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  backToEmailText: {
    color: "#ccc",
    fontSize: 14,
    textAlign: "center",
    fontFamily: getFont("regular"),
  },
});
