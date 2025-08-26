import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  Platform,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useFont, getFont } from "../components/FontProvider";
import * as WebBrowser from "expo-web-browser";
import TransparentSafeAreaView from "../components/screen/TransparentSafeAreaView";
import apiService from "../../utilities/apiService";

export default function LandingScreen({ onGetStarted, onLogin }) {
  const insets = useSafeAreaInsets();
  const [profileData, setProfileData] = useState(null);

  // OTEL Tracing utility function
  const sendTrace = async (
    type,
    name,
    fromPage,
    toPage,
    attributes = {},
    userProfile = null,
  ) => {
    try {
      const trace = {
        type,
        name,
        timestamp: new Date().toISOString(),
        from_page: fromPage,
        to_page: toPage,
        latency_ms: Date.now() % 1000,
        user_id: userProfile?.username || null,
        attributes: {
          platform: Platform.OS,
          screen: "LandingScreen",
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };

  useEffect(() => {
    // Send component mount trace
    sendTrace(
      "navigation",
      "Landing Screen Mount",
      "app_start",
      "LandingScreen",
      {},
      null, // No user profile at landing screen
    );
  }, []);

  const openHelp = async () => {
    await sendTrace(
      "interaction",
      "Help Button Press",
      "LandingScreen",
      "external_browser",
      {
        help_url: "https://waveoncampus.com/support",
      },
      profileData,
    );

    try {
      await WebBrowser.openBrowserAsync("https://waveoncampus.com/support", {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.FORM_SHEET,
      });
    } catch (error) {
      console.error("Error opening help:", error);
      await sendTrace(
        "error",
        "Help Browser Open Failed",
        "LandingScreen",
        "LandingScreen",
        {
          error_message: error.message,
        },
        profileData,
      );
    }
  };

  const handleGetStarted = () => {
    sendTrace(
      "interaction",
      "Join Button Press",
      "LandingScreen",
      "onboarding",
      {},
      profileData,
    );
    onGetStarted();
  };

  const handleLogin = () => {
    sendTrace(
      "interaction",
      "Login Button Press",
      "LandingScreen",
      "login",
      {},
      profileData,
    );
    onLogin();
  };

  return (
    <TransparentSafeAreaView
      style={[styles.container, { paddingTop: insets.top }]}
    >
      <View style={styles.topSection}>
        <View style={styles.helpButtonContainer}>
          <TouchableOpacity style={styles.helpButton} onPress={openHelp}>
            <Text style={styles.helpText}>Help</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.mainHeading}>
        <View style={styles.mainHeadingTextContainer}>
          <Image
            source={require("../../assets/public/logo/logo.png")}
            style={styles.mainHeadingLogo}
          />
          <Text style={styles.mainHeadingText}>What's the move?</Text>
        </View>
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity style={styles.button} onPress={handleGetStarted}>
          <Text style={styles.buttonText}>Join</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.button} onPress={handleLogin}>
          <Text style={styles.buttonText}>Login</Text>
        </TouchableOpacity>
      </View>
    </TransparentSafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 30,
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
  },
  topSection: {
    paddingTop: Platform.OS === "android" ? 30 : 5,
  },
  helpButtonContainer: {
    alignItems: "flex-end",
  },
  helpButton: {
    paddingHorizontal: 5,
  },
  helpText: {
    fontSize: 15,
    fontWeight: "bold",
    fontFamily: getFont("medium"),
    textAlign: "center",
    color: "#fff",
  },
  centerContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  mainHeading: {
    alignItems: "center",
  },
  mainHeadingLogo: {
    width: 250,
    height: 250,
    resizeMode: "contain",
    marginBottom: -30,
  },
  mainHeadingTextContainer: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  mainHeadingText: {
    textAlign: "center",
    fontSize: 20,
    fontFamily: getFont("regular"),
    color: "#fff",
  },
  buttonContainer: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Platform.OS === "android" ? 60 : 20,
    width: "100%",
    paddingHorizontal: 0,
  },
  button: {
    backgroundColor: "#fff",
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 30,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    flex: 1,
    marginHorizontal: 7.5,
  },
  buttonText: {
    color: "#000",
    fontSize: 18,
    fontFamily: getFont("bold"),
    textAlign: "center",
  },
  bottomSpacer: {
    height: 50,
  },
});
