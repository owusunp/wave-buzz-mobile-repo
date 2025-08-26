import React, { useEffect, useRef, useState } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Modal,
  TouchableWithoutFeedback,
  Text,
  Platform,
  PanResponder,
} from "react-native";
import { BlurView } from "expo-blur";
import Ionicons from "@expo/vector-icons/Ionicons";
import { getFont } from "../FontProvider";

const { height } = Dimensions.get("window");

export default function CustomAlert({
  visible,
  title,
  message,
  buttons = [{ text: "OK" }],
  onDismiss,
  type = "info",
  profileData = null,
  sendTrace = null,
}) {
  const slideAnim = useRef(new Animated.Value(height)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [modalVisible, setModalVisible] = useState(false);

  // OTEL Tracing helper
  const trace = async (name, attributes = {}) => {
    if (sendTrace) {
      await sendTrace(
        "interaction",
        name,
        "Alert",
        "Alert",
        {
          alert_type: type,
          alert_title: title,
          ...attributes,
        },
        profileData,
      );
    }
  };

  // Pan responder for swipe down gesture
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        // Only respond to vertical swipes down with minimal threshold
        return gestureState.dy > 5 && Math.abs(gestureState.dx) < 150;
      },
      onPanResponderGrant: () => {
        trace("Alert Swipe Start", {
          gesture_type: "swipe_down",
        });
        // Set current animated value when gesture starts
        slideAnim.setOffset(slideAnim._value);
        slideAnim.setValue(0);
      },
      onPanResponderMove: (evt, gestureState) => {
        // Only allow downward movement
        if (gestureState.dy >= 0) {
          slideAnim.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (evt, gestureState) => {
        slideAnim.flattenOffset();

        // If swiped down enough (more than 80px) or with sufficient velocity, dismiss
        if (gestureState.dy > 80 || gestureState.vy > 0.5) {
          trace("Alert Swipe Dismiss", {
            gesture_type: "swipe_down",
            swipe_distance: gestureState.dy,
            swipe_velocity: gestureState.vy,
            dismiss_triggered: true,
          });
          if (onDismiss) {
            onDismiss();
          }
        } else {
          trace("Alert Swipe Cancel", {
            gesture_type: "swipe_down",
            swipe_distance: gestureState.dy,
            swipe_velocity: gestureState.vy,
            dismiss_triggered: false,
          });
          // Snap back to original position
          Animated.spring(slideAnim, {
            toValue: 0,
            tension: 100,
            friction: 8,
            useNativeDriver: true,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        trace("Alert Swipe Terminate", {
          gesture_type: "swipe_down",
        });
        slideAnim.flattenOffset();
        // Snap back if gesture is terminated
        Animated.spring(slideAnim, {
          toValue: 0,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  useEffect(() => {
    if (visible) {
      trace("Alert Modal Show", {
        animation_direction: "slide_up",
      });
      setModalVisible(true);
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      trace("Alert Modal Hide", {
        animation_direction: "slide_down",
      });
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: height,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setModalVisible(false);
      });
    }
  }, [visible]);

  const handleButtonPress = (onPress) => {
    if (onPress) {
      onPress();
    }
    if (onDismiss) {
      onDismiss();
    }
  };

  const handleCloseButton = () => {
    trace("Alert Close Button Press", {
      interaction_type: "close_button",
    });
    if (onDismiss) {
      onDismiss();
    }
  };

  const handleOverlayPress = () => {
    trace("Alert Overlay Press", {
      interaction_type: "background_tap",
    });
    if (onDismiss) {
      onDismiss();
    }
  };

  const getIconName = () => {
    switch (type) {
      case "success":
        return "checkmark-circle";
      case "error":
        return "alert-circle";
      case "warning":
        return "warning";
      case "info":
      default:
        return "information-circle";
    }
  };

  const getIconColor = () => {
    switch (type) {
      case "success":
        return "#2ed573";
      case "error":
        return "#ff6b6b";
      case "warning":
        return "#008d95";
      case "info":
      default:
        return "#70a1ff";
    }
  };

  return (
    <Modal
      transparent
      visible={modalVisible}
      animationType="none"
      onRequestClose={onDismiss}
      statusBarTranslucent={true}
    >
      <TouchableWithoutFeedback onPress={handleOverlayPress}>
        <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
          <Animated.View
            style={[
              styles.alertContainer,
              { transform: [{ translateY: slideAnim }] },
            ]}
            {...panResponder.panHandlers}
          >
            <BlurView intensity={90} tint="dark" style={styles.blurView}>
              {/* Close Button */}
              <TouchableOpacity
                style={styles.closeButton}
                onPress={handleCloseButton}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>

              {/* Swipe Indicator */}
              <View style={styles.swipeIndicator}>
                <View style={styles.swipeHandle} />
              </View>

              <View style={styles.contentContainer}>
                <View style={styles.iconContainer}>
                  <Ionicons
                    name={getIconName()}
                    size={36}
                    color={getIconColor()}
                  />
                </View>

                <Text style={styles.title}>{title}</Text>
                <Text style={styles.message}>{message}</Text>

                <View style={styles.buttonContainer}>
                  {buttons.map((button, index) => {
                    const buttonStyle =
                      button.style === "destructive"
                        ? styles.destructiveButton
                        : button.style === "cancel"
                          ? styles.cancelButton
                          : styles.defaultButton;

                    const textStyle =
                      button.style === "destructive"
                        ? styles.destructiveButtonText
                        : button.style === "cancel"
                          ? styles.cancelButtonText
                          : styles.defaultButtonText;

                    return (
                      <TouchableOpacity
                        key={index}
                        style={[
                          styles.button,
                          buttonStyle,
                          index === 0 &&
                            buttons.length > 1 && {
                              marginRight: 10,
                            },
                        ]}
                        onPress={() => handleButtonPress(button.onPress)}
                        activeOpacity={0.8}
                      >
                        <Text style={textStyle}>{button.text}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </BlurView>
          </Animated.View>
        </Animated.View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

// Helper function to show alerts easily
export const showAlert = ({
  title,
  message,
  type = "info",
  buttons,
  onDismiss,
}) => {
  // This is a placeholder - in practice, you'd use a context or global state
  // For now, components will need to manage their own alert state
  console.warn(
    "showAlert helper: Use CustomAlert component directly with state management",
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
    alignItems: "center",
    zIndex: 9999,
    ...Platform.select({
      android: { elevation: 20 },
      ios: { elevation: 10 },
    }),
  },
  alertContainer: {
    width: "100%",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: "hidden",
    maxHeight: "80%",
    zIndex: 10000,
    ...Platform.select({
      android: { elevation: 22, backgroundColor: "#23272b" },
      ios: { elevation: 11 },
    }),
  },
  blurView: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: "hidden",
    position: "relative",
    ...Platform.select({
      android: { backgroundColor: "rgba(35, 39, 43, 0.98)" },
    }),
  },
  closeButton: {
    position: "absolute",
    top: 16,
    right: 16,
    zIndex: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  swipeIndicator: {
    alignItems: "center",
    paddingTop: Platform.OS === "android" ? 20 : 12,
    paddingBottom: Platform.OS === "android" ? 16 : 8,
  },
  swipeHandle: {
    width: 40,
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 2,
  },
  contentContainer: {
    padding: Platform.OS === "android" ? 32 : 24,
    paddingTop: Platform.OS === "android" ? 28 : 16,
    paddingBottom: Platform.OS === "android" ? 60 : 24,
  },
  iconContainer: {
    alignItems: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 12,
    fontFamily: getFont("bold"),
    color: "#fff",
  },
  message: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: Platform.OS === "android" ? 32 : 24,
    fontFamily: getFont("regular"),
    lineHeight: 22,
    color: "#f0f0f0",
  },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "center",
  },
  button: {
    flex: 1,
    borderRadius: 30,
    paddingVertical: Platform.OS === "android" ? 18 : 14,
    alignItems: "center",
    justifyContent: "center",
  },
  defaultButton: {
    ...Platform.select({
      android: { backgroundColor: "#0097b2" },
      ios: { backgroundColor: "#008d95" },
    }),
  },
  defaultButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  destructiveButton: {
    ...Platform.select({
      android: { backgroundColor: "#e74c3c" },
      ios: { backgroundColor: "#ff6b6b" },
    }),
  },
  destructiveButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  cancelButton: {
    ...Platform.select({
      android: { backgroundColor: "rgba(120, 120, 128, 0.35)" },
      ios: { backgroundColor: "rgba(120, 120, 128, 0.2)" },
    }),
  },
  cancelButtonText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("regular"),
  },
});
