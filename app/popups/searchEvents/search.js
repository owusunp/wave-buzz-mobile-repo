import React, { useState, useRef, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ScrollView,
  Animated,
  Dimensions,
  ActivityIndicator,
  TextInput,
  PanResponder,
  KeyboardAvoidingView,
  Platform,
  Image,
} from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import apiService from "../../../utilities/apiService";
import Ionicons from "@expo/vector-icons/Ionicons";
import FontAwesome6 from "@expo/vector-icons/FontAwesome6";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");
const NAV_HEIGHT = 140; // Height to account for nav + search bar
const POPUP_HEIGHT = SCREEN_HEIGHT; // Full screen height

export default function SearchEventsPopup({
  visible,
  onClose,
  onSelectEvent,
  searchValue = "",
  onSearchChange,
  navigation,
}) {
  const { showError } = useAlert();
  const insets = useSafeAreaInsets();
  const [isLoading, setIsLoading] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);

  // Animation refs
  const translateY = useRef(new Animated.Value(POPUP_HEIGHT)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const searchTimeoutRef = useRef(null);

  // Pan responder for swipe down to dismiss
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        return gestureState.dy > 10 && Math.abs(gestureState.dx) < 100;
      },
      onPanResponderMove: (evt, gestureState) => {
        if (gestureState.dy > 0) {
          translateY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (evt, gestureState) => {
        if (gestureState.dy > 100) {
          handleClose();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        }
      },
    }),
  ).current;

  useEffect(() => {
    if (visible) {
      showPopup();
    } else {
      hidePopup();
    }
  }, [visible]);

  // Handle search when searchValue changes with debouncing
  useEffect(() => {
    if (visible) {
      // Clear any existing timeout
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }

      // Set a new timeout for debounced search
      searchTimeoutRef.current = setTimeout(() => {
        handleSearch(searchValue);
      }, 300); // 300ms delay

      // Cleanup function to clear timeout
      return () => {
        if (searchTimeoutRef.current) {
          clearTimeout(searchTimeoutRef.current);
        }
      };
    }
  }, [searchValue, visible]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  const showPopup = () => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const hidePopup = () => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: POPUP_HEIGHT,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleClose = () => {
    hidePopup();
    setTimeout(() => {
      setSearchResults([]);
      setHasSearched(false);
      onClose();
    }, 200);
  };

  const handleSearch = async (searchTerm) => {
    if (!searchTerm.trim()) {
      setSearchResults([]);
      setHasSearched(false);
      return;
    }

    setIsLoading(true);
    setHasSearched(true);

    try {
      // Use the new live search API endpoint
      const response = await apiService.explore.searchEvents({
        q: searchTerm,
        limit: 50, // Increase limit for better search results
      });

      // The API returns events in response.events
      setSearchResults(response.events || []);
    } catch (error) {
      console.error("Search error:", error);

      // More specific error handling
      let errorTitle = "Search Failed";
      let errorMessage = "Failed to search events. Please try again.";

      if (error.response) {
        // Server responded with error status
        if (error.response.status === 404) {
          errorTitle = "Search Unavailable";
          errorMessage =
            "Search service is currently unavailable. Please try again later.";
        } else if (error.response.status === 500) {
          errorTitle = "Server Error";
          errorMessage =
            "Server error occurred while searching. Please try again.";
        } else if (
          error.response.status >= 400 &&
          error.response.status < 500
        ) {
          errorTitle = "Search Error";
          errorMessage =
            "Invalid search request. Please check your search terms.";
        }
      } else if (error.request) {
        // Network error
        errorTitle = "Connection Error";
        errorMessage =
          "Unable to connect to search service. Please check your internet connection.";
      }

      showError(errorTitle, errorMessage);
      setSearchResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  const renderSearchResults = () => {
    if (isLoading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>
            {searchValue.trim()
              ? `Searching for "${searchValue.trim()}"...`
              : "Searching events..."}
          </Text>
        </View>
      );
    }

    if (!hasSearched) {
      return (
        <View style={styles.placeholderContainer}>
          <Ionicons name="search" size={60} color="#666" />
          <Text style={styles.placeholderTitle}>Search Events</Text>
          <Text style={styles.placeholderText}>
            Enter keywords to find events, locations, or activities
          </Text>
        </View>
      );
    }

    if (searchResults.length === 0) {
      return (
        <View style={styles.placeholderContainer}>
          <Ionicons name="search-outline" size={60} color="#666" />
          <Text style={styles.placeholderTitle}>No Results Found</Text>
          <Text style={styles.placeholderText}>
            {searchValue.trim()
              ? `No events found for "${searchValue.trim()}". Try different keywords or check your spelling.`
              : "Try different keywords or check your spelling"}
          </Text>
        </View>
      );
    }

    return (
      <TouchableWithoutFeedback onPress={handleClose}>
        <View style={styles.resultsContainer}>
          <ScrollView
            style={styles.scrollViewContent}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContentContainer}
            keyboardShouldPersistTaps="handled"
            contentInsetAdjustmentBehavior="automatic"
          >
            {searchResults.map((event, index) => (
              <TouchableOpacity
                key={index}
                style={styles.resultItem}
                onPress={() => {
                  if (onSelectEvent) {
                    onSelectEvent(event);
                  }
                  handleClose();
                }}
              >
                {/* Event Image */}
                <View style={styles.resultImageContainer}>
                  {event.header_photo ? (
                    <Image
                      source={{ uri: event.header_photo }}
                      style={styles.resultImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.resultImagePlaceholder}>
                      <Ionicons name="image-outline" size={24} color="#666" />
                    </View>
                  )}
                </View>

                <View style={styles.resultContent}>
                  <Text
                    style={styles.resultTitle}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {event.title}
                  </Text>
                  <Text style={styles.resultTypeText}>
                    {new Date(event.date).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </TouchableWithoutFeedback>
    );
  };

  if (!visible) return null;

  return (
    <Animated.View style={[styles.overlay, { opacity }]}>
      <BlurView intensity={20} style={styles.blurOverlay} />

      <Animated.View
        style={[
          styles.popup,
          {
            transform: [{ translateY }],
          },
        ]}
        {...panResponder.panHandlers}
      >
        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? 120 : 100}
        >
          {/* Swipe indicator */}
          <View style={styles.swipeIndicator} />

          {/* Results */}
          <TouchableWithoutFeedback
            onPress={() => {
              // Only close if there are no search results or if search hasn't been performed
              if (!hasSearched || searchResults.length === 0) {
                handleClose();
              }
            }}
          >
            <View style={styles.content}>{renderSearchResults()}</View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999, // Lower z-index so nav stays above
  },
  blurOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.78)",
  },
  popup: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: POPUP_HEIGHT,
    backgroundColor: "rgba(0, 0, 0, 0.77)",
  },
  keyboardAvoidingView: {
    flex: 1,
    paddingTop: NAV_HEIGHT + 20, // Start content below navbar with some spacing
  },
  swipeIndicator: {
    width: 40,
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 2,
    alignSelf: "center",
    marginTop: 8,
    marginBottom: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  headerLeft: {
    flex: 1,
    marginRight: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: "600",
    color: "#fff",
    fontFamily: getFont("semibold"),
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  closeButton: {
    padding: 4,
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
  placeholderContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  placeholderTitle: {
    fontSize: 24,
    fontWeight: "600",
    color: "#fff",
    marginTop: 16,
    marginBottom: 8,
    fontFamily: getFont("semibold"),
  },
  placeholderText: {
    fontSize: 16,
    color: "#999",
    textAlign: "center",
    lineHeight: 22,
    fontFamily: getFont("regular"),
  },
  resultsContainer: {
    flex: 1,
    paddingTop: 8,
    minHeight: 0, // Allow container to shrink when keyboard appears
  },
  scrollViewContent: {
    flex: 1,
    paddingHorizontal: 0, // Remove horizontal padding to let content use full width
  },
  scrollContentContainer: {
    flexGrow: 1,
    gap: 10,
    paddingBottom: 250,
  },
  resultItem: {
    flexDirection: "row",
    gap: 16,
    alignItems: "center",
  },
  resultImageContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  resultImage: {
    width: "100%",
    height: "100%",
    borderRadius: 15,
  },
  resultImagePlaceholder: {
    width: "100%",
    height: "100%",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  resultContent: {
    flex: 1,
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#fff",
    marginBottom: 4,
    fontFamily: getFont("semibold"),
  },
  resultType: {
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderRadius: 4,
    padding: 4,
    marginBottom: 8,
  },
  resultTypeText: {
    fontSize: 14,
    color: "#ccc",
    fontFamily: getFont("regular"),
  },
  resultLocation: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
    gap: 4,
  },
  resultLocationText: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  resultDate: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  resultDateText: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  resultTicketing: {
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderRadius: 4,
    padding: 4,
    marginTop: 8,
  },
  resultTicketingText: {
    fontSize: 14,
    color: "#ccc",
    fontFamily: getFont("regular"),
  },
  freeTicket: {
    color: "#007AFF",
  },
  paidTicket: {
    color: "#FF3B30",
  },
  resultsHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  resultsCount: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
    fontFamily: getFont("semibold"),
  },
});
