import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { NavigationContainer, useNavigation } from "@react-navigation/native";
import { Platform, Alert, AppState } from "react-native";
import * as Device from "expo-device";
import Constants from "expo-constants";
import apiService from "../../../../utilities/apiService";

// ✅ Notification handler config
export const setupNotificationHandler = () => {
  Notifications.setNotificationHandler({
    handleNotification: async () => {
      const isActive = AppState.currentState === "active";
      return {
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: !isActive, // Only show banner if not active
        shouldShowAlert: !isActive, // Only show alert if not active
        shouldShowList: !isActive, // Only show in notification center if not active
      };
    },
  });
};

// 🔔 Push notification handling
export const handlePushNotification = async (notification) => {
  try {
    console.log("📱 Received push notification:", notification);

    // Handle different types of push notifications
    const { type } = notification.data || {};

    switch (type) {
      case "new_event":
        console.log("📅 Handling new event push notification");
        break;
      case "event_reminder":
        console.log("⏰ Handling event reminder push notification");
        break;
      case "friend_request":
        console.log("👥 Handling friend request push notification");
        break;
      case "message":
        console.log("💬 Handling message push notification");
        break;
      default:
        console.log("📱 Handling generic push notification");
    }
  } catch (error) {
    console.error("❌ Error handling push notification:", error);
  }
};

// 🔔 Notification management class
export class NotificationManager {
  constructor() {
    this.pushToken = null;
  }

  // 🔔 Check if user is authenticated
  async isUserAuthenticated() {
    try {
      const token = await SecureStore.getItemAsync("auth_token");
      return !!token;
    } catch (error) {
      console.error("Error checking authentication:", error);
      return false;
    }
  }

  // 🔔 Set push token for server-side notifications
  setPushToken(token) {
    this.pushToken = token;
    console.log("📱 Push token set:", token);
  }

  // 🔔 Get push token
  getPushToken() {
    return this.pushToken;
  }

  // 🔔 Cleanup method
  async cleanup() {
    // Cleanup logic if needed
  }
}

// ✅ Schedules a local notification (use it if needed)
export async function schedulePushNotification() {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "You've got mail! 📬",
      body: "Here is the notification body",
      data: { data: "goes here" },
    },
    trigger: {
      seconds: 2,
    },
  });
}

// ✅ Registers and returns the Expo push token
export async function registerForPushNotificationsAsync(showAlert) {
  let token;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("myNotificationChannel", {
      name: "A channel is needed for the permissions prompt to appear",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#FF231F7C",
    });
  }

  if (Device.isDevice) {
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      if (showAlert) {
        showAlert.showError(
          "Permission Denied",
          "Failed to get push notification permissions. Please enable notifications in your device settings.",
        );
      } else {
        Alert.alert("Failed to get push token for push notification!");
      }
      return;
    }

    try {
      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ??
        Constants?.easConfig?.projectId;
      if (!projectId) throw new Error("Project ID not found");

      token = (
        await Notifications.getExpoPushTokenAsync({
          projectId,
        })
      ).data;

      console.log("Expo Push Token:", token);
    } catch (e) {
      console.warn("Error getting push token:", e);
      token = `${e}`;
    }
  } else {
    if (showAlert) {
      showAlert.showWarning(
        "Device Required",
        "Must use physical device for Push Notifications",
      );
    } else {
      Alert.alert("Must use physical device for Push Notifications");
    }
  }

  return token;
}

// 🔔 Create and export a singleton instance
export const notificationManager = new NotificationManager();

// Helper function to create a notification manager with custom alerts
export const createNotificationManagerWithAlerts = (showAlert) => {
  return {
    ...notificationManager,
    registerForPushNotifications: () =>
      registerForPushNotificationsAsync(showAlert),
  };
};
