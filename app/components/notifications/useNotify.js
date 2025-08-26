import { useEffect, useRef } from "react";
import { useAlert } from "../alerts";
import { createNotificationManagerWithAlerts } from "./notify/notification";

export const useNotify = () => {
  const { showAlert } = useAlert();
  const notificationManagerRef = useRef(null);

  useEffect(() => {
    // Create notification manager with custom alerts
    notificationManagerRef.current =
      createNotificationManagerWithAlerts(showAlert);
  }, [showAlert]);

  const registerForPushNotifications = async () => {
    if (notificationManagerRef.current) {
      return await notificationManagerRef.current.registerForPushNotifications();
    }
    return null;
  };

  return {
    registerForPushNotifications,
    notificationManager: notificationManagerRef.current,
  };
};
