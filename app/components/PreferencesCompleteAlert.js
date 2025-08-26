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
  PanResponder,
} from "react-native";
import { BlurView } from "expo-blur";
import Ionicons from "@expo/vector-icons/Ionicons";
import { getFont } from "./FontProvider";

const { height, width } = Dimensions.get("window");

export default function PreferencesCompleteAlert({
  visible,
  onDismiss,
  onCompleteProfile,
}) {
  const slideAnim = useRef(new Animated.Value(height)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [modalVisible, setModalVisible] = useState(false);

  // Pan responder for swipe down gesture
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        // Only respond to vertical swipes down with minimal threshold
        return gestureState.dy > 5 && Math.abs(gestureState.dx) < 150;
      },
      onPanResponderGrant: () => {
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
          if (onDismiss) {
            onDismiss();
          }
        } else {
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

  const handleCompleteProfile = () => {
    if (onCompleteProfile) {
      onCompleteProfile();
    }
    if (onDismiss) {
      onDismiss();
    }
  };

  return (
    <Modal
      transparent
      visible={modalVisible}
      animationType="none"
      onRequestClose={onDismiss}
    >
      <TouchableWithoutFeedback onPress={onDismiss}>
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
                onPress={onDismiss}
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
                    name="person-circle-outline"
                    size={48}
                    color="#FF9800"
                  />
                </View>

                <Text style={styles.title}>Complete Your Profile</Text>
                <Text style={styles.message}>
                  Your profile is incomplete. Please complete your interests,
                  vibe, and preferences to help others connect with you better.
                </Text>

                <View style={styles.buttonContainer}>
                  <TouchableOpacity
                    style={[styles.button, styles.secondaryButton]}
                    onPress={onDismiss}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.secondaryButtonText}>Later</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.button, styles.primaryButton]}
                    onPress={handleCompleteProfile}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.primaryButtonText}>Complete Now</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </BlurView>
          </Animated.View>
        </Animated.View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  alertContainer: {
    width: "100%",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: "hidden",
    maxHeight: "60%",
  },
  blurView: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: "hidden",
    position: "relative",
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
    paddingTop: 12,
    paddingBottom: 8,
  },
  swipeHandle: {
    width: 40,
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 2,
  },
  contentContainer: {
    padding: 24,
    paddingTop: 16,
  },
  iconContainer: {
    alignItems: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 12,
    fontFamily: getFont("bold"),
    color: "#fff",
  },
  message: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 32,
    fontFamily: getFont("regular"),
    lineHeight: 22,
    color: "#f0f0f0",
  },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
  },
  button: {
    flex: 1,
    borderRadius: 30,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButton: {
    backgroundColor: "#008d95",
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  secondaryButton: {
    backgroundColor: "rgba(120, 120, 128, 0.2)",
  },
  secondaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("regular"),
  },
});
