import React, { createContext, useContext, useState, useEffect } from "react";
import { Platform } from "react-native";
import CustomAlert from "./alerts";
import apiService from "../../../utilities/apiService";

const AlertContext = createContext();

export const useAlert = () => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error("useAlert must be used within an AlertProvider");
  }
  return context;
};

export const AlertProvider = ({ children }) => {
  const [alertState, setAlertState] = useState({
    visible: false,
    title: "",
    message: "",
    type: "info",
    buttons: [{ text: "OK" }],
    onDismiss: null,
  });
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
          screen: "AlertProvider",
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };

  // Fetch user profile for tracing
  useEffect(() => {
    const fetchUserProfile = async () => {
      try {
        const data = await apiService.account.getUserProfileOverview();
        setProfileData(data);
      } catch (error) {
        console.warn("Failed to fetch user profile for tracing:", error);
      }
    };
    fetchUserProfile();
  }, []);

  const showAlert = ({
    title,
    message,
    type = "info",
    buttons = [{ text: "OK" }],
    onDismiss,
  }) => {
    // Send trace for alert show
    sendTrace(
      "interaction",
      "Alert Show",
      "current_screen",
      "Alert",
      {
        alert_type: type,
        alert_title: title,
        button_count: buttons.length,
        has_custom_buttons: buttons.length > 1 || buttons[0].text !== "OK",
      },
      profileData,
    );

    setAlertState({
      visible: true,
      title,
      message,
      type,
      buttons: buttons.map((button, index) => ({
        ...button,
        onPress: () => {
          // Send trace for button press
          sendTrace(
            "interaction",
            "Alert Button Press",
            "Alert",
            "current_screen",
            {
              alert_type: type,
              button_text: button.text,
              button_style: button.style || "default",
              button_index: index,
            },
            profileData,
          );

          if (button.onPress) {
            button.onPress();
          }
        },
      })),
      onDismiss: () => {
        // Send trace for alert dismiss
        sendTrace(
          "interaction",
          "Alert Dismiss",
          "Alert",
          "current_screen",
          {
            alert_type: type,
            dismiss_method: "onDismiss",
          },
          profileData,
        );

        if (onDismiss) {
          onDismiss();
        }
      },
    });
  };

  const hideAlert = () => {
    // Send trace for alert hide
    sendTrace(
      "interaction",
      "Alert Hide",
      "Alert",
      "current_screen",
      {
        alert_type: alertState.type,
        hide_method: "programmatic",
      },
      profileData,
    );

    setAlertState((prev) => ({
      ...prev,
      visible: false,
    }));

    // Call the original onDismiss if it exists
    if (alertState.onDismiss) {
      alertState.onDismiss();
    }
  };

  // Convenience methods for different alert types
  const showSuccess = (title, message, buttons, onDismiss) => {
    showAlert({ title, message, type: "success", buttons, onDismiss });
  };

  const showError = (title, message, buttons, onDismiss) => {
    showAlert({ title, message, type: "error", buttons, onDismiss });
  };

  const showWarning = (title, message, buttons, onDismiss) => {
    showAlert({ title, message, type: "warning", buttons, onDismiss });
  };

  const showInfo = (title, message, buttons, onDismiss) => {
    showAlert({ title, message, type: "info", buttons, onDismiss });
  };

  // Convenience method for confirmation dialogs
  const showConfirmation = (title, message, onConfirm, onCancel) => {
    sendTrace(
      "interaction",
      "Confirmation Dialog Show",
      "current_screen",
      "Alert",
      {
        confirmation_title: title,
      },
      profileData,
    );

    showAlert({
      title,
      message,
      type: "warning",
      buttons: [
        {
          text: "Cancel",
          style: "cancel",
          onPress: () => {
            sendTrace(
              "interaction",
              "Confirmation Cancel",
              "Alert",
              "current_screen",
              {
                confirmation_title: title,
              },
              profileData,
            );
            if (onCancel) onCancel();
          },
        },
        {
          text: "Confirm",
          style: "destructive",
          onPress: () => {
            sendTrace(
              "interaction",
              "Confirmation Confirm",
              "Alert",
              "current_screen",
              {
                confirmation_title: title,
              },
              profileData,
            );
            if (onConfirm) onConfirm();
          },
        },
      ],
      onDismiss: () => {
        sendTrace(
          "interaction",
          "Confirmation Dismiss",
          "Alert",
          "current_screen",
          {
            confirmation_title: title,
            dismiss_method: "swipe_or_outside_tap",
          },
          profileData,
        );
        if (onCancel) onCancel();
      },
    });
  };

  const value = {
    showAlert,
    hideAlert,
    showSuccess,
    showError,
    showWarning,
    showInfo,
    showConfirmation,
  };

  return (
    <AlertContext.Provider value={value}>
      {children}
      <CustomAlert
        visible={alertState.visible}
        title={alertState.title}
        message={alertState.message}
        type={alertState.type}
        buttons={alertState.buttons}
        onDismiss={hideAlert}
        profileData={profileData}
        sendTrace={sendTrace}
      />
    </AlertContext.Provider>
  );
};
