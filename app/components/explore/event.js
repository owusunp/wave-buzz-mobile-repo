import React, { useEffect, useRef, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Dimensions,
  Animated,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { getFont } from "../FontProvider";
import apiService from "../../../utilities/apiService";

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get("window");

export default function Event({
  item,
  index,
  currentIndex,
  totalEvents,
  navigation,
  type, // add type prop
}) {
  const insets = useSafeAreaInsets();
  const rayAnimation = useRef(new Animated.Value(0.8)).current;
  const [profileData, setProfileData] = useState(null);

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
          screen: "Event",
          event_id: item?.eventId || "unknown",
          event_title: item?.title || "unknown",
          event_type: type || "discover",
          event_index: index,
          current_index: currentIndex,
          total_events: totalEvents,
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

    // Send component mount trace
    sendTrace(
      "navigation",
      "Event Component Mount",
      "EventsList",
      "Event",
      {
        has_image: !!item?.header_photo,
        event_date: item?.date,
        event_location:
          item?.city && item?.state ? `${item.city}, ${item.state}` : "unknown",
        event_ticketing: item?.ticketing || "unknown",
      },
      profileData,
    );
  }, []);

  // Track when event becomes visible
  useEffect(() => {
    if (currentIndex === index) {
      sendTrace(
        "interaction",
        "Event Card Viewed",
        "EventsList",
        "Event",
        {
          view_duration_estimate: "visible",
          is_current_card: true,
        },
        profileData,
      );
    }
  }, [currentIndex, index]);

  useEffect(() => {
    const heartbeat = () => {
      Animated.sequence([
        Animated.timing(rayAnimation, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: false,
        }),
        Animated.timing(rayAnimation, {
          toValue: 0.8,
          duration: 1500,
          useNativeDriver: false,
        }),
      ]).start(() => heartbeat());
    };

    // Send animation start trace
    sendTrace(
      "performance",
      "Event Animation Start",
      "Event",
      "Event",
      {
        animation_type: "ray_animation",
        animation_duration: 3000,
      },
      profileData,
    );

    heartbeat();
  }, [rayAnimation]);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const weekday = date.toLocaleDateString("en-US", { weekday: "short" });
    const month = date.toLocaleDateString("en-US", { month: "short" });
    const day = date.getDate();

    // Add ordinal suffix
    const getOrdinalSuffix = (num) => {
      const lastDigit = num % 10;
      const lastTwoDigits = num % 100;

      if (lastTwoDigits >= 11 && lastTwoDigits <= 13) {
        return "th";
      }

      switch (lastDigit) {
        case 1:
          return "st";
        case 2:
          return "nd";
        case 3:
          return "rd";
        default:
          return "th";
      }
    };

    return `${weekday}, ${month} ${day}${getOrdinalSuffix(day)}`;
  };

  const handleEventPress = () => {
    sendTrace(
      "interaction",
      "Event Card Press",
      "Event",
      "EventDetails",
      {
        interaction_type: "card_tap",
        has_navigation: !!(navigation && item.eventId),
        press_location: "main_card",
      },
      profileData,
    );

    if (navigation && item.eventId) {
      sendTrace(
        "navigation",
        "Navigate to Event Details",
        "Event",
        "EventDetails",
        {
          navigation_trigger: "card_press",
          event_id: item.eventId,
          event_index: index,
        },
        profileData,
      );

      navigation.navigate("EventDetails", {
        eventId: item.eventId,
        eventIndex: index,
      });
    } else {
      sendTrace(
        "error",
        "Event Navigation Failed",
        "Event",
        "Event",
        {
          error_reason: !navigation ? "no_navigation" : "no_event_id",
          has_navigation: !!navigation,
          has_event_id: !!item.eventId,
        },
        profileData,
      );
    }
  };

  return (
    <TouchableOpacity
      style={[styles.eventContainer, { height: SCREEN_HEIGHT }]}
      activeOpacity={0.95}
      onPress={handleEventPress}
    >
      {/* Background Image */}
      {item.header_photo ? (
        <Image source={{ uri: item.header_photo }} style={styles.eventImage} />
      ) : (
        <View style={styles.fallbackBackground}>
          <LinearGradient
            colors={["#2c2c2c", "#1a1a1a", "#000000"]}
            style={styles.fallbackGradient}
          />
        </View>
      )}
      <View style={styles.overlay} />
      <Animated.View style={[styles.blurOverlay, { opacity: rayAnimation }]}>
        <LinearGradient
          colors={[
            "rgba(0, 0, 0, 0.9)",
            "rgba(0, 0, 0, 0.5)",
            "rgba(255, 255, 255, 0.1)",
            "rgba(0, 0, 0, 0.5)",
            "rgba(0, 0, 0, 0.9)",
          ]}
          locations={[0, 0.3, 0.5, 0.7, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFillObject}
        />
      </Animated.View>
      {/* Center Image */}
      {item.header_photo ? (
        <Image source={{ uri: item.header_photo }} style={styles.centerImage} />
      ) : (
        <View style={styles.centerImageFallback}>
          <View style={styles.centerImagePlaceholder}>
            <Text style={styles.placeholderText}>📷</Text>
          </View>
        </View>
      )}
      <View style={[styles.eventContent, { paddingTop: insets.top + 20 }]}>
        <View style={styles.eventInfo}>
          <Text
            style={styles.eventTitle}
            numberOfLines={2}
            ellipsizeMode="tail"
          >
            {item.title}
          </Text>
          <View style={styles.eventDetailsRow}>
            <View style={styles.dateTypeRow}>
              <View style={styles.eventColumn}>
                {/* Only show date/location/ticketing if not suggested */}
                {type !== "suggested" ? (
                  <>
                    <Text style={styles.eventDate}>
                      {formatDate(item.date)}
                    </Text>
                    <Text style={styles.eventLocation}>
                      in {item.city}, {item.state}
                    </Text>
                  </>
                ) : (
                  <View style={styles.eventTag}>
                    <Text style={styles.eventTagText}>Suggested</Text>
                  </View>
                )}
              </View>
              <View>
                {/* Only show ticketing if not suggested */}
                {type !== "suggested" && (
                  <Text
                    style={[
                      styles.ticketing,
                      item.ticketing === "Free"
                        ? styles.freeTicket
                        : styles.paidTicket,
                    ]}
                  >
                    {item.ticketing}
                  </Text>
                )}
              </View>
            </View>
            <View style={styles.eventColumn}></View>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  eventContainer: {
    width: "100%",
    position: "relative",
  },
  eventImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
    position: "absolute",
  },
  fallbackBackground: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#1a1a1a",
  },
  fallbackGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    zIndex: 10,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.66)",
  },
  blurOverlay: {
    ...StyleSheet.absoluteFillObject,
    backdropFilter: "blur(10px)",
  },
  centerImage: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: SCREEN_WIDTH * 0.9,
    height: SCREEN_WIDTH * 0.9,
    marginTop: -(SCREEN_WIDTH * 0.6), // Half of the image height for perfect centering
    marginLeft: -(SCREEN_WIDTH * 0.45), // Half of the image width for perfect centering
    borderRadius: SCREEN_WIDTH * 0.05,
    resizeMode: "cover",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: SCREEN_HEIGHT * 0.005 },
    shadowOpacity: 0.3,
    shadowRadius: SCREEN_WIDTH * 0.02,
  },
  centerImageFallback: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: SCREEN_WIDTH * 0.9,
    height: SCREEN_WIDTH * 0.9,
    marginTop: -(SCREEN_WIDTH * 0.45),
    marginLeft: -(SCREEN_WIDTH * 0.45),
    borderRadius: SCREEN_WIDTH * 0.05,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  centerImagePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  placeholderText: {
    fontSize: 24,
    color: "rgba(255, 255, 255, 0.6)",
  },
  centerImageLoadingOverlay: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: SCREEN_WIDTH * 0.9,
    height: SCREEN_WIDTH * 0.9,
    marginTop: -(SCREEN_WIDTH * 0.45),
    marginLeft: -(SCREEN_WIDTH * 0.45),
    borderRadius: SCREEN_WIDTH * 0.05,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    zIndex: 15,
  },
  eventContent: {
    flex: 1,
    justifyContent: "space-between",
    padding: 24,
    zIndex: 1,
  },
  eventHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 20,
  },
  eventTag: {
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backdropFilter: "blur(10px)",
  },
  eventTagText: {
    fontSize: 14,
    color: "#fff",
    fontFamily: getFont("medium"),
    fontWeight: "600",
  },
  ticketing: {
    fontSize: 14,
    fontWeight: "bold",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    fontFamily: getFont("bold"),
  },
  freeTicket: {
    backgroundColor: "rgba(0, 180, 66, 0.62)",
    color: "#fff",
  },
  paidTicket: {
    backgroundColor: "rgb(255, 166, 0)",
    color: "#fff",
  },
  eventInfo: {
    position: "absolute",
    top: "50%",
    paddingHorizontal: 24,
    left: 0,
    right: 0,
    ...Platform.select({
      ios: { marginTop: SCREEN_WIDTH * 0.45 + 40 },
      android: { marginTop: SCREEN_WIDTH * 0.45 + 20 },
    }),
  },
  eventTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#fff",
    textAlign: "left",
    ...Platform.select({
      ios: { marginBottom: 24 },
      android: { marginBottom: 12 },
    }),
    fontFamily: getFont("bold"),
    lineHeight: 34,
    minHeight: 68,
    textShadowColor: "rgba(0, 0, 0, 0.7)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  dateTypeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    alignItems: "center",
  },
  eventDetailsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  eventColumn: {
    flex: 1,
    display: "flex",
    flexDirection: "row",
    gap: 4,
  },
  eventLabel: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.7)",
    textAlign: "left",
    marginBottom: 4,
    fontFamily: getFont("medium"),
    textTransform: "uppercase",
    letterSpacing: 0.5,
    textShadowColor: "rgba(0, 0, 0, 0.7)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  eventDate: {
    fontSize: 16,
    color: "#f0f0f0",
    textAlign: "left",
    fontFamily: getFont("medium"),
    textShadowColor: "rgba(0, 0, 0, 0.7)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  eventLocation: {
    fontSize: 16,
    color: "#f0f0f0",
    textAlign: "left",
    fontFamily: getFont("medium"),
    textShadowColor: "rgba(0, 0, 0, 0.7)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  eventIndicator: {
    alignItems: "center",
    marginBottom: 20,
  },
  indicatorText: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.7)",
    fontFamily: getFont("regular"),
    textShadowColor: "rgba(0, 0, 0, 0.7)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
