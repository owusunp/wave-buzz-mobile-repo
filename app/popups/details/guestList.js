import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Image,
  ActivityIndicator,
  Dimensions,
  PanResponder,
  Animated,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import apiService from "../../../utilities/apiService";
import { useDominantColor, createTheme } from "../../../tools/colorExtract";
import ProfilePopup from "../profile/profile";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

export default function GuestListPopup({
  visible,
  onClose,
  eventId,
  eventTitle,
  headerPhoto,
  navigation,
}) {
  const insets = useSafeAreaInsets();
  const { showError } = useAlert();

  // OTEL Tracing - User profile state
  const [profileData, setProfileData] = useState(null);

  const [guestList, setGuestList] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showProfilePopup, setShowProfilePopup] = useState(false);
  const [selectedProfileUsername, setSelectedProfileUsername] = useState("");

  // Extract colors from header photo for theming
  const colorData = useDominantColor(headerPhoto, 0.8, 3);
  const theme = createTheme(colorData);

  // OTEL Tracing utility function
  const sendTrace = async (
    traceType,
    name,
    fromPage,
    toPage,
    attributes = {},
    userProfile = null,
  ) => {
    try {
      const trace = {
        type: traceType,
        name,
        timestamp: new Date().toISOString(),
        from_page: fromPage,
        to_page: toPage,
        latency_ms: Date.now() % 1000,
        user_id: userProfile?.username || null,
        attributes: {
          platform: Platform.OS,
          screen: "GuestListPopup",
          event_id: eventId,
          event_title: eventTitle,
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };

  // Fetch user profile on component mount
  useEffect(() => {
    const fetchProfileData = async () => {
      try {
        const response = await apiService.account.getUserProfileOverview();
        setProfileData(response);
      } catch (error) {
        console.warn("Failed to fetch profile data for tracing:", error);
      }
    };
    fetchProfileData();
  }, []);

  // Function to get contrasting color for text
  const getContrastingColor = (backgroundColor) => {
    if (!backgroundColor) return "#fff";

    // Remove # if present
    const hex = backgroundColor.replace("#", "");

    // Convert to RGB
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);

    // Calculate luminance
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Return black for light colors, white for dark colors
    return luminance > 0.5 ? "#000" : "#fff";
  };

  // Animation for swipe to close/expand
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const scrollViewRef = useRef(null);

  // Define the limits for modal movement
  const MODAL_MIN_HEIGHT = SCREEN_HEIGHT * 0.3; // Minimum collapsed height
  const MODAL_MAX_HEIGHT = SCREEN_HEIGHT * 0.9; // Maximum expanded height
  const MODAL_DEFAULT_HEIGHT = SCREEN_HEIGHT * 0.8; // Default height

  // Calculate movement limits based on default position
  const MAX_UPWARD_MOVEMENT =
    ((MODAL_MAX_HEIGHT - MODAL_DEFAULT_HEIGHT) / SCREEN_HEIGHT) * SCREEN_HEIGHT;
  const MAX_DOWNWARD_MOVEMENT = SCREEN_HEIGHT;

  // Pan responder for swipe to close/expand
  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (evt, gestureState) => {
      // Only respond to significant vertical swipes
      return Math.abs(gestureState.dy) > 5 && Math.abs(gestureState.dx) < 100;
    },
    onPanResponderGrant: () => {
      sendTrace(
        "interaction",
        "Guest List Swipe Start",
        "GuestListPopup",
        "GuestListPopup",
        {
          gesture_type: "pan_start",
        },
        profileData,
      );
    },
    onPanResponderMove: (evt, gestureState) => {
      const { dy } = gestureState;

      if (dy > 0) {
        // Downward swipe - allow full movement for closing
        translateY.setValue(dy);
        const progress = Math.min(dy / 300, 1);
        opacity.setValue(1 - progress * 0.5);
      } else {
        // Upward swipe - limit movement to prevent going too high
        const limitedDy = Math.max(dy, -MAX_UPWARD_MOVEMENT);
        translateY.setValue(limitedDy);

        // Slightly fade in when expanding upward
        const progress = Math.abs(limitedDy) / MAX_UPWARD_MOVEMENT;
        opacity.setValue(1 + progress * 0.1);
      }
    },
    onPanResponderRelease: (evt, gestureState) => {
      const { dy, vy } = gestureState;

      if (dy > 0) {
        // Downward swipe
        if (dy > 150 || vy > 1.5) {
          // Close popup if swipe is significant enough
          sendTrace(
            "interaction",
            "Guest List Swipe Dismiss",
            "GuestListPopup",
            "EventDetails",
            {
              gesture_type: "swipe_down",
              swipe_distance: dy,
              swipe_velocity: vy,
              dismiss_triggered: true,
            },
            profileData,
          );
          Animated.parallel([
            Animated.timing(translateY, {
              toValue: SCREEN_HEIGHT,
              duration: 300,
              useNativeDriver: true,
            }),
            Animated.timing(opacity, {
              toValue: 0,
              duration: 300,
              useNativeDriver: true,
            }),
          ]).start(() => {
            onClose();
          });
        } else {
          // Reset to default position
          sendTrace(
            "interaction",
            "Guest List Swipe Cancel",
            "GuestListPopup",
            "GuestListPopup",
            {
              gesture_type: "swipe_down",
              swipe_distance: dy,
              swipe_velocity: vy,
              dismiss_triggered: false,
            },
            profileData,
          );
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: true,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(opacity, {
              toValue: 1,
              useNativeDriver: true,
            }),
          ]).start();
        }
      } else {
        // Upward swipe
        if (Math.abs(dy) > 100 || Math.abs(vy) > 1.5) {
          // Expand to maximum height
          sendTrace(
            "interaction",
            "Guest List Swipe Expand",
            "GuestListPopup",
            "GuestListPopup",
            {
              gesture_type: "swipe_up",
              swipe_distance: Math.abs(dy),
              swipe_velocity: Math.abs(vy),
              expand_triggered: true,
            },
            profileData,
          );
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: -MAX_UPWARD_MOVEMENT,
              useNativeDriver: true,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(opacity, {
              toValue: 1,
              useNativeDriver: true,
            }),
          ]).start();
        } else {
          // Reset to default position
          sendTrace(
            "interaction",
            "Guest List Swipe Cancel",
            "GuestListPopup",
            "GuestListPopup",
            {
              gesture_type: "swipe_up",
              swipe_distance: Math.abs(dy),
              swipe_velocity: Math.abs(vy),
              expand_triggered: false,
            },
            profileData,
          );
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: true,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(opacity, {
              toValue: 1,
              useNativeDriver: true,
            }),
          ]).start();
        }
      }
    },
    onPanResponderTerminate: () => {
      sendTrace(
        "interaction",
        "Guest List Swipe Terminate",
        "GuestListPopup",
        "GuestListPopup",
        {
          gesture_type: "pan_terminate",
        },
        profileData,
      );
    },
  });

  // Fetch guest list when popup becomes visible
  useEffect(() => {
    if (visible && eventId) {
      sendTrace(
        "navigation",
        "GuestListPopup Open",
        "EventDetails",
        "GuestListPopup",
        {
          modal_open: true,
        },
        profileData,
      );
      fetchGuestList();
    }
  }, [visible, eventId]);

  // Reset animation values when popup opens
  useEffect(() => {
    if (visible) {
      translateY.setValue(0);
      opacity.setValue(1);
    }
  }, [visible]);

  const fetchGuestList = async () => {
    const startTime = Date.now();
    sendTrace(
      "performance",
      "Fetch Guest List Start",
      "GuestListPopup",
      "GuestListPopup",
      {
        loading_start: true,
      },
      profileData,
    );

    try {
      setLoading(true);
      setError(null);
      const response = await apiService.explore.getFullGuestList(eventId);
      console.log("Guest list response:", response);
      setGuestList(response);

      const latency = Date.now() - startTime;
      sendTrace(
        "performance",
        "Fetch Guest List Success",
        "GuestListPopup",
        "GuestListPopup",
        {
          loading_success: true,
          latency_ms: latency,
          guests_count: response?.guests?.length || 0,
          has_guests: response?.guests?.length > 0,
        },
        profileData,
      );
    } catch (err) {
      console.error("Error fetching guest list:", err);
      const errorMessage =
        err.response?.data?.error || "Failed to load guest list";
      setError(errorMessage);
      showError("Error", errorMessage);

      const latency = Date.now() - startTime;
      sendTrace(
        "error",
        "Fetch Guest List Failed",
        "GuestListPopup",
        "GuestListPopup",
        {
          loading_failed: true,
          latency_ms: latency,
          error_message: errorMessage,
          error_code: err.response?.status,
        },
        profileData,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    sendTrace(
      "interaction",
      "Guest List Close Button",
      "GuestListPopup",
      "EventDetails",
      {
        interaction_type: "close_button",
      },
      profileData,
    );

    Animated.parallel([
      Animated.timing(translateY, {
        toValue: SCREEN_HEIGHT,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
    });
  };

  const handleMinimize = () => {
    sendTrace(
      "interaction",
      "Guest List Minimize",
      "GuestListPopup",
      "GuestListPopup",
      {
        interaction_type: "minimize",
      },
      profileData,
    );

    // Calculate the position to minimize to minimum height
    const minimizePosition = SCREEN_HEIGHT - MODAL_MIN_HEIGHT;

    Animated.parallel([
      Animated.spring(translateY, {
        toValue: minimizePosition,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
      Animated.spring(opacity, {
        toValue: 1,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleGuestPress = (username) => {
    sendTrace(
      "interaction",
      "Guest Profile Press",
      "GuestListPopup",
      "ProfilePopup",
      {
        interaction_type: "guest_click",
        target_username: username,
        guests_count: guestList?.guests?.length || 0,
      },
      profileData,
    );

    // Only show profile popup if we have a valid username
    if (username) {
      setSelectedProfileUsername(username);
      setShowProfilePopup(true);
    }
  };

  const handleCloseProfilePopup = () => {
    sendTrace(
      "interaction",
      "Guest Profile Close",
      "ProfilePopup",
      "GuestListPopup",
      {
        interaction_type: "profile_close",
        viewed_username: selectedProfileUsername,
      },
      profileData,
    );

    setShowProfilePopup(false);
    setSelectedProfileUsername("");
  };

  const renderGuestItem = (guest) => (
    <TouchableOpacity
      key={guest.id}
      style={styles.guestItem}
      onPress={() => handleGuestPress(guest.username)}
      activeOpacity={0.7}
    >
      <View style={styles.guestProfileContainer}>
        {guest.profile_photo ? (
          <Image
            source={{ uri: guest.profile_photo }}
            style={styles.guestProfileImage}
          />
        ) : (
          <View style={styles.guestProfilePlaceholder}>
            <Ionicons name="person" size={40} color="#666" />
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={handleMinimize}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {}}
          style={{ flex: 1, justifyContent: "flex-end" }}
        >
          <Animated.View
            style={[
              styles.modalContainer,
              {
                backgroundColor: theme.primary,
                transform: [{ translateY }],
                opacity,
              },
            ]}
          >
            {/* Header with drag handle */}
            <View style={styles.header} {...panResponder.panHandlers}>
              <View
                style={[
                  styles.dragHandle,
                  {
                    backgroundColor: getContrastingColor(theme.primary),
                  },
                ]}
              />
              <View style={styles.headerContent}>
                <Text
                  style={[
                    styles.title,
                    {
                      color: getContrastingColor(theme.primary),
                    },
                  ]}
                >
                  Who's Coming
                </Text>
              </View>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={handleClose}
              >
                <Ionicons
                  name="close"
                  size={24}
                  color={getContrastingColor(theme.primary)}
                />
              </TouchableOpacity>
            </View>

            {/* Content */}
            <View style={styles.content}>
              {loading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator
                    size="large"
                    color={getContrastingColor(theme.primary)}
                  />
                  <Text
                    style={[
                      styles.loadingText,
                      {
                        color: getContrastingColor(theme.primary),
                      },
                    ]}
                  >
                    Loading guest list...
                  </Text>
                </View>
              ) : error ? (
                <View style={styles.errorContainer}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={60}
                    color="#FF3B30"
                  />
                  <Text
                    style={[
                      styles.errorTitle,
                      {
                        color: getContrastingColor(theme.primary),
                      },
                    ]}
                  >
                    Failed to Load
                  </Text>
                  <Text
                    style={[
                      styles.errorText,
                      {
                        color: getContrastingColor(theme.primary),
                      },
                    ]}
                  >
                    {error}
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.retryButton,
                      { backgroundColor: theme.primary },
                    ]}
                    onPress={fetchGuestList}
                  >
                    <Text
                      style={[
                        styles.retryButtonText,
                        {
                          color: getContrastingColor(theme.primary),
                        },
                      ]}
                    >
                      Try Again
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : guestList &&
                guestList.guests &&
                guestList.guests.length > 0 ? (
                <ScrollView
                  ref={scrollViewRef}
                  style={styles.guestScrollView}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.guestScrollContent}
                  scrollEventThrottle={16}
                >
                  <View style={styles.guestGrid}>
                    {guestList.guests.map(renderGuestItem)}
                  </View>
                </ScrollView>
              ) : (
                <View style={styles.emptyContainer}>
                  <Ionicons
                    name="people-outline"
                    size={60}
                    color={getContrastingColor(theme.primary)}
                  />
                  <Text
                    style={[
                      styles.emptyTitle,
                      {
                        color: getContrastingColor(theme.primary),
                      },
                    ]}
                  >
                    No Guests Yet
                  </Text>
                  <Text
                    style={[
                      styles.emptyText,
                      {
                        color: getContrastingColor(theme.primary),
                      },
                    ]}
                  >
                    Be the first to RSVP to this event!
                  </Text>
                </View>
              )}
            </View>
          </Animated.View>
        </TouchableOpacity>
      </TouchableOpacity>

      {/* Profile Popup */}
      <ProfilePopup
        visible={showProfilePopup}
        onClose={handleCloseProfilePopup}
        username={selectedProfileUsername}
        navigation={navigation}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "rgba(0, 0, 0, 0.94)",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    height: SCREEN_HEIGHT * 0.8,
    paddingTop: 20,
    maxHeight: SCREEN_HEIGHT * 0.9,
    minHeight: SCREEN_HEIGHT * 0.3,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    position: "relative",
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  headerContent: {
    alignItems: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  closeButton: {
    position: "absolute",
    top: 20,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  errorText: {
    fontSize: 16,
    color: "#999",
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  retryButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginTop: 8,
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
    fontFamily: getFont("semibold"),
  },
  guestScrollView: {
    flex: 1,
  },
  guestScrollContent: {
    paddingVertical: 20,
  },
  guestGrid: {
    flexDirection: "row",
    display: "flex",
    flexWrap: "wrap",
    width: "100%",
  },
  guestItem: {
    width: "33.33%",
    alignItems: "center",
    padding: 12,
    borderRadius: 8,
  },
  guestProfileContainer: {
    marginBottom: 12,
  },
  guestProfileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  guestProfilePlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#333",
    justifyContent: "center",
    alignItems: "center",
  },
  guestName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
    fontFamily: getFont("semibold"),
    textAlign: "center",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  emptyText: {
    fontSize: 16,
    color: "#999",
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
});
