import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Image,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
  Modal,
  Animated,
  PanResponder,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import apiService from "../../../utilities/apiService";
import { useDominantColor, createTheme } from "../../../tools/colorExtract";

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get("window");
const POPUP_HEIGHT = SCREEN_HEIGHT;

export default function PreviewPhotos({
  visible,
  onClose,
  eventId,
  eventTitle = "Event Photos",
  headerPhoto,
}) {
  const { showError } = useAlert();

  // OTEL Tracing - User profile state
  const [profileData, setProfileData] = useState(null);

  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const scrollViewRef = useRef(null);

  // Extract dominant colors from the event header photo
  const colorData = useDominantColor(headerPhoto, 0.8, 3);
  const theme = createTheme(colorData);

  // Animation values
  const slideAnim = useRef(new Animated.Value(POPUP_HEIGHT)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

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
          screen: "PreviewPhotos",
          event_id: eventId,
          event_title: eventTitle,
          current_photo_index: currentPhotoIndex,
          total_photos: photos.length,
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

  // Pan responder for swipe to close
  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: (evt, gestureState) => {
      return true;
    },
    onMoveShouldSetPanResponder: (evt, gestureState) => {
      // Only respond to downward swipes to prevent upward scrolling
      return (
        gestureState.dy > 5 &&
        Math.abs(gestureState.dy) > Math.abs(gestureState.dx)
      );
    },
    onPanResponderGrant: (evt, gestureState) => {
      sendTrace(
        "interaction",
        "Preview Photos Swipe Start",
        "PreviewPhotos",
        "PreviewPhotos",
        {
          gesture_type: "pan_start",
        },
        profileData,
      );
    },
    onPanResponderMove: (evt, gestureState) => {
      // Only allow swipe down to close, prevent upward scrolling
      if (gestureState.dy > 0) {
        // Swiping down - allow closing
        slideAnim.setValue(gestureState.dy);
      }
      // Remove upward swipe handling to prevent scrolling up
    },
    onPanResponderRelease: (evt, gestureState) => {
      const swipeVelocity = gestureState.vy;
      const swipeDistance = gestureState.dy;

      // Close if swiped down significantly or with high velocity
      if (swipeDistance > 100 || swipeVelocity > 1000) {
        sendTrace(
          "interaction",
          "Preview Photos Swipe Dismiss",
          "PreviewPhotos",
          "EventDetails",
          {
            gesture_type: "swipe_down",
            swipe_distance: swipeDistance,
            swipe_velocity: swipeVelocity,
            dismiss_triggered: true,
          },
          profileData,
        );
        closePopup();
      } else {
        sendTrace(
          "interaction",
          "Preview Photos Swipe Cancel",
          "PreviewPhotos",
          "PreviewPhotos",
          {
            gesture_type: "swipe_down",
            swipe_distance: swipeDistance,
            swipe_velocity: swipeVelocity,
            dismiss_triggered: false,
          },
          profileData,
        );
        // Snap back to position with spring animation
        Animated.spring(slideAnim, {
          toValue: 0,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }).start();
      }
    },
    onPanResponderTerminate: (evt, gestureState) => {
      sendTrace(
        "interaction",
        "Preview Photos Swipe Terminate",
        "PreviewPhotos",
        "PreviewPhotos",
        {
          gesture_type: "pan_terminate",
        },
        profileData,
      );
      // If gesture is interrupted, snap back
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }).start();
    },
  });

  useEffect(() => {
    if (visible) {
      sendTrace(
        "navigation",
        "Preview Photos Open",
        "EventDetails",
        "PreviewPhotos",
        {
          modal_open: true,
        },
        profileData,
      );
      fetchEventPhotos();
      openPopup();
    }
  }, [visible, eventId]);

  const fetchEventPhotos = async () => {
    if (!eventId) return;

    const startTime = Date.now();
    sendTrace(
      "performance",
      "Fetch Event Photos Start",
      "PreviewPhotos",
      "PreviewPhotos",
      {
        loading_start: true,
      },
      profileData,
    );

    try {
      setLoading(true);
      const response = await apiService.explore.getEventPhotos(eventId);
      setPhotos(response.photos || []);
      setCurrentPhotoIndex(0);

      const latency = Date.now() - startTime;
      sendTrace(
        "performance",
        "Fetch Event Photos Success",
        "PreviewPhotos",
        "PreviewPhotos",
        {
          loading_success: true,
          latency_ms: latency,
          photos_count: response.photos?.length || 0,
          has_photos: response.photos?.length > 0,
        },
        profileData,
      );
    } catch (error) {
      console.error("Error fetching event photos:", error);
      showError("Error", "Failed to load event photos");

      const latency = Date.now() - startTime;
      sendTrace(
        "error",
        "Fetch Event Photos Failed",
        "PreviewPhotos",
        "PreviewPhotos",
        {
          loading_failed: true,
          latency_ms: latency,
          error_message: error.message,
          error_code: error.response?.status,
        },
        profileData,
      );
    } finally {
      setLoading(false);
    }
  };

  const openPopup = () => {
    sendTrace(
      "interaction",
      "Preview Photos Animation Start",
      "PreviewPhotos",
      "PreviewPhotos",
      {
        animation_type: "slide_up",
      },
      profileData,
    );

    // Animate popup opening
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closePopup = () => {
    sendTrace(
      "interaction",
      "Preview Photos Close",
      "PreviewPhotos",
      "EventDetails",
      {
        interaction_type: "close",
        photos_viewed: Math.max(1, currentPhotoIndex + 1),
        total_photos: photos.length,
      },
      profileData,
    );

    // Animate popup closing
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: POPUP_HEIGHT,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
    });
  };

  const handlePhotoScroll = (event) => {
    const { contentOffset, layoutMeasurement } = event.nativeEvent;
    const photoIndex = Math.round(contentOffset.x / layoutMeasurement.width);
    if (photoIndex !== currentPhotoIndex) {
      sendTrace(
        "interaction",
        "Photo Scroll Navigation",
        "PreviewPhotos",
        "PreviewPhotos",
        {
          interaction_type: "scroll",
          from_photo_index: currentPhotoIndex,
          to_photo_index: photoIndex,
          navigation_direction:
            photoIndex > currentPhotoIndex ? "right" : "left",
          total_photos: photos.length,
        },
        profileData,
      );
      setCurrentPhotoIndex(photoIndex);
    }
  };

  const renderPhotoIndicators = () => {
    if (photos.length <= 1) return null;

    return (
      <View style={styles.indicatorContainer}>
        {photos.map((_, index) => (
          <View
            key={index}
            style={[
              styles.indicator,
              {
                opacity: index === currentPhotoIndex ? 1 : 0.3,
              },
            ]}
          />
        ))}
      </View>
    );
  };

  const scrollToPhoto = (direction) => {
    if (!scrollViewRef.current) return;

    const targetIndex =
      direction === "left"
        ? Math.max(0, currentPhotoIndex - 1)
        : Math.min(photos.length - 1, currentPhotoIndex + 1);

    sendTrace(
      "interaction",
      "Photo Button Navigation",
      "PreviewPhotos",
      "PreviewPhotos",
      {
        interaction_type: "button_nav",
        from_photo_index: currentPhotoIndex,
        to_photo_index: targetIndex,
        navigation_direction: direction,
        total_photos: photos.length,
      },
      profileData,
    );

    scrollViewRef.current.scrollTo({
      x: targetIndex * SCREEN_WIDTH,
      animated: true,
    });
  };

  const renderPhotos = () => {
    if (loading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.loadingText}>Loading photos...</Text>
        </View>
      );
    }

    if (photos.length === 0) {
      return (
        <View style={styles.noPhotosContainer}>
          <Ionicons name="images-outline" size={60} color="#666" />
          <Text style={styles.noPhotosText}>No photos available</Text>
        </View>
      );
    }

    return (
      <>
        <View style={styles.photoViewContainer}>
          <ScrollView
            ref={scrollViewRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={handlePhotoScroll}
            scrollEventThrottle={16}
            style={styles.photosScroll}
          >
            {photos.map((photo, index) => (
              <View key={index} style={styles.photoContainer}>
                <Image
                  source={{ uri: photo.photo_url }}
                  style={styles.photoImage}
                  resizeMode="cover"
                />
              </View>
            ))}
          </ScrollView>

          {/* Navigation Buttons */}
          {photos.length > 1 && (
            <>
              {/* Left Button */}
              {currentPhotoIndex > 0 && (
                <TouchableOpacity
                  style={[styles.navButton, styles.leftButton]}
                  onPress={() => scrollToPhoto("left")}
                >
                  <Ionicons name="chevron-back" size={24} color="#fff" />
                </TouchableOpacity>
              )}

              {/* Right Button */}
              {currentPhotoIndex < photos.length - 1 && (
                <TouchableOpacity
                  style={[styles.navButton, styles.rightButton]}
                  onPress={() => scrollToPhoto("right")}
                >
                  <Ionicons name="chevron-forward" size={24} color="#fff" />
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
        {renderPhotoIndicators()}
      </>
    );
  };

  const getCurrentPhoto = () => {
    if (photos.length > 0 && photos[currentPhotoIndex]) {
      return photos[currentPhotoIndex].photo_url;
    }
    return null;
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={closePopup}
      statusBarTranslucent={true}
    >
      {/* Remove SafeAreaView wrapper entirely */}
      {/* Backdrop */}
      <Animated.View
        style={[
          styles.backdrop,
          {
            opacity: Animated.multiply(
              backdropOpacity,
              slideAnim.interpolate({
                inputRange: [0, POPUP_HEIGHT * 0.5],
                outputRange: [1, 0.3],
                extrapolate: "clamp",
              }),
            ),
          },
        ]}
      >
        <TouchableOpacity
          style={styles.backdropTouchable}
          onPress={closePopup}
          activeOpacity={1}
        />
      </Animated.View>

      {/* Popup Container */}
      <Animated.View
        style={[
          styles.popupContainer,
          {
            transform: [{ translateY: slideAnim }],
            opacity: slideAnim.interpolate({
              inputRange: [0, POPUP_HEIGHT * 0.3],
              outputRange: [1, 0.8],
              extrapolate: "clamp",
            }),
          },
        ]}
        {...panResponder.panHandlers}
      >
        {/* Blurred Background Image */}
        {getCurrentPhoto() && (
          <Image
            source={{ uri: getCurrentPhoto() }}
            style={styles.backgroundImage}
            blurRadius={20}
            resizeMode="cover"
          />
        )}
        {/* Background Overlay */}
        <View style={styles.backgroundOverlay} />

        {/* Drag Handle */}
        <View style={styles.dragHandle} />

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeButton} onPress={closePopup}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Photos Content */}
        <View style={styles.content}>{renderPhotos()}</View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.85)",
  },
  backdropTouchable: {
    flex: 1,
  },
  popupContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT, // Changed from SCREEN_HEIGHT * 0.7 to full height
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 15,
    paddingBottom: 0,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: -10,
    },
    shadowOpacity: 0.5,
    shadowRadius: 25,
    elevation: 30,
    overflow: "hidden",
  },
  backgroundImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT, // Changed to full screen height
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  backgroundOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT, // Changed to full screen height
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  dragHandle: {
    width: 50,
    height: 5,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    borderRadius: 3,
    alignSelf: "center",
    marginTop: 8,
    marginBottom: 25,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 10,
    zIndex: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    paddingHorizontal: 20,
    paddingBottom: 20,
    marginBottom: 15,
    position: "relative",
    zIndex: 10,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
    marginTop: 2,
  },
  closeButton: {
    width: 45,
    height: 45,
    borderRadius: 23,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 15,
    zIndex: 10,
  },
  content: {
    flex: 1,
    zIndex: 5,
    justifyContent: "flex-end", // Push content towards bottom
    paddingBottom: 80, // Add space for indicators
  },
  photoViewContainer: {
    position: "relative",
    marginBottom: 20, // Space from bottom
  },
  photosScroll: {
    zIndex: 5,
  },
  photoContainer: {
    width: SCREEN_WIDTH - 40, // Account for padding (20px on each side)
    height: SCREEN_HEIGHT * 0.6, // 60% of screen height as requested
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 20,
    borderRadius: 25,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.6,
    shadowRadius: 25,
    elevation: 20,
    zIndex: 5,
  },
  photoImage: {
    width: "100%",
    height: "100%",
    borderRadius: 25,
  },
  navButton: {
    position: "absolute",
    top: "50%",
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
    zIndex: 15,
    transform: [{ translateY: -25 }], // Center vertically
  },
  leftButton: {
    left: 15,
  },
  rightButton: {
    right: 15,
  },
  indicatorContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 20,
    gap: 10,
    position: "absolute",
    bottom: 20,
    left: 0,
    right: 0,
    marginHorizontal: 60,
    paddingHorizontal: 15,
    paddingVertical: 12,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 15,
    zIndex: 10,
  },
  indicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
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
  noPhotosContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  noPhotosText: {
    fontSize: 18,
    color: "#666",
    fontFamily: getFont("regular"),
  },
});
