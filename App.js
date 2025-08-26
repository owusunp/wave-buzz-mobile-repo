import React, { useState, useEffect, useRef } from "react";
import { Platform, StatusBar, Alert, AppState } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { registerForPushNotificationsAsync } from "./utilities/notifications/notifications";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import AppIndex from "./app/index";
import apiService from "./utilities/apiService";
// ✅ Import notification components
import {
  setupNotificationHandler,
  notificationManager,
  registerForPushNotificationsAsync as registerFromComponents,
  handlePushNotification,
} from "./app/components/notifications";
// Import notification navigation service
import { processNotificationResponse } from "./app/components/notifications/notificationNavigation";
import deepLinking from "./app/services/deepLinking";
import * as Sentry from "@sentry/react-native";
import RandomSplash from "./tools/randomSplash";

Sentry.init({
  dsn: "https://bca3fa67fc3652005f666111d476c3ef@o4509776921296896.ingest.us.sentry.io/4509776937025536",

  // Adds more context data to events (IP address, cookies, user, etc.)
  // For more information, visit: https://docs.sentry.io/platforms/react-native/data-management/data-collected/
  sendDefaultPii: true,

  // Configure Session Replay
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1,
  integrations: [
    Sentry.mobileReplayIntegration(),
    Sentry.feedbackIntegration(),
  ],

  // uncomment the line below to enable Spotlight (https://spotlightjs.com)
  // spotlight: __DEV__,
});

// ✅ Setup notification handler
setupNotificationHandler();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true, // Changed from false to true
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// MainApp component containing all the current app logic
function MainApp() {
  const [expoPushToken, setExpoPushToken] = useState(null);
  const notificationListener = useRef();
  const responseListener = useRef();

  useEffect(() => {
    async function setupPush() {
      const token = await registerForPushNotificationsAsync();
      setExpoPushToken(token);

      if (token) {
        try {
          // Register the push token with the backend using apiService
          await apiService.notifications.registerPushTokenForCurrentUser(token);
          console.log("✅ Push token registered with backend successfully");
        } catch (err) {
          console.error("❌ Failed to register push token with backend:", err);
        }
      }
      console.log("✅ Push token obtained:", token ? "success" : "failed");
    }

    async function setupDeepLinking() {
      await deepLinking.initialize();
    }

    setupPush();
    setupDeepLinking();

    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        console.log("Notification received:", notification);
      });

    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        console.log("Notification response received:", response);
        // Use the notification navigation service to handle the response
        processNotificationResponse(response);
      });

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
      deepLinking.cleanup();
    };
  }, []);

  return (
    <>
      <StatusBar
        barStyle="light-content"
        backgroundColor="#000000"
        translucent={false}
        style="light"
      />
      <AppIndex />
    </>
  );
}

export default Sentry.wrap(function App() {
  const [isSplashDone, setSplashDone] = useState(false);

  return isSplashDone ? (
    <MainApp />
  ) : (
    <>
      <StatusBar
        barStyle="light-content"
        backgroundColor="#000000"
        translucent={false}
        hidden={true}
      />
      <RandomSplash onFinish={() => setSplashDone(true)} />
    </>
  );
});
