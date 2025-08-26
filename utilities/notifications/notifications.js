import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { Platform, Alert } from "react-native";
import Constants from "expo-constants";

export async function registerForPushNotificationsAsync(showAlert) {
  if (!Device.isDevice) {
    if (showAlert) {
      showAlert.showWarning(
        "Device Required",
        "Must use physical device for Push Notifications",
      );
    } else {
      Alert.alert("Must use physical device for Push Notifications");
    }
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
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
    return null;
  }

  try {
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;
    if (!projectId) throw new Error("Project ID not found");

    const { data: token } = await Notifications.getExpoPushTokenAsync({
      projectId,
    });
    console.log("Token:", token);
    return token;
  } catch (e) {
    console.warn("Error getting push token:", e);
    if (showAlert) {
      showAlert.showError(
        "Error",
        "Failed to get push notification token. Please try again.",
      );
    } else {
      Alert.alert("Failed to get push token for push notification!");
    }
    return null;
  }
}

// Helper function to get alert context when called from non-React components
export const createNotificationHelper = (showAlert) => {
  return {
    registerForPushNotifications: () =>
      registerForPushNotificationsAsync(showAlert),
  };
};
