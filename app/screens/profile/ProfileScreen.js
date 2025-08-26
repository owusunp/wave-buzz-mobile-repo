import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import {
  StyleSheet,
  Text,
  View,
  Image,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  ImageBackground,
  Dimensions,
  Animated,
  Button,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getFont } from "../../components/FontProvider";
import { useAuth } from "../../../utilities/authContext";
import { useAlert } from "../../components/alerts";
import PreferencesCompleteAlert from "../../components/PreferencesCompleteAlert";
import PrivacySettings from "../../popups/profile/PrivacySettings";
import apiService from "../../../utilities/apiService";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as WebBrowser from "expo-web-browser";
import TransparentSafeAreaView from "../../components/screen/TransparentSafeAreaView";
const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

const ProfileScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { logout } = useAuth();
  const { showConfirmation, showError, showInfo } = useAlert();
  const queryClient = useQueryClient();

  // Generate unique colors for icons - ensures each icon gets a very different color
  const generateUniqueColors = useCallback((count) => {
    const allColors = [
      "#FF6B6B", // Red
      "#4ECDC4", // Teal
      "#45B7D1", // Blue
      "#96CEB4", // Green
      "#FFEAA7", // Yellow
      "#DDA0DD", // Plum
      "#98D8C8", // Mint
      "#F7DC6F", // Gold
      "#BB8FCE", // Purple
      "#85C1E9", // Sky Blue
      "#F8C471", // Orange
      "#82E0AA", // Light Green
      "#F1948A", // Salmon
      "#D7BDE2", // Lavender
      "#FF9FF3", // Pink
      "#54A0FF", // Bright Blue
      "#5F27CD", // Deep Purple
      "#00D2D3", // Cyan
      "#FF9F43", // Deep Orange
      "#10AC84", // Emerald
      "#FF3838", // Bright Red
      "#2ED573", // Lime
      "#1E90FF", // Dodger Blue
      "#FF6348", // Tomato
      "#32CD32", // Lime Green
      "#9370DB", // Medium Purple
      "#20B2AA", // Light Sea Green
      "#FF69B4", // Hot Pink
      "#00CED1", // Dark Turquoise
      "#FF4500", // Orange Red
      "#8A2BE2", // Blue Violet
      "#00FA9A", // Medium Spring Green
      "#FF1493", // Deep Pink
      "#00BFFF", // Deep Sky Blue
      "#FFD700", // Gold
      "#32CD32", // Lime Green
      "#FF69B4", // Hot Pink
      "#00CED1", // Dark Turquoise
      "#FF4500", // Orange Red
      "#8A2BE2", // Blue Violet
      "#00FA9A", // Medium Spring Green
      "#FF1493", // Deep Pink
      "#00BFFF", // Deep Sky Blue
      "#FFD700", // Gold
    ];

    // Shuffle the colors and take the first 'count' items
    const shuffled = [...allColors].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }, []);

  // Generate random background colors for icons
  const generateRandomBgColor = useCallback((iconColor) => {
    // Convert hex to rgba with low opacity
    const hex = iconColor.replace("#", "");
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);
    return `rgba(${r}, ${g}, ${b}, 0.15)`;
  }, []);

  // Add state for image loading
  const [backgroundImageLoaded, setBackgroundImageLoaded] = useState(false);
  const [profileImageLoaded, setProfileImageLoaded] = useState(false);

  // Add state for preferences completion alert
  const [showPreferencesAlert, setShowPreferencesAlert] = useState(false);
  const [preferencesCheckLoading, setPreferencesCheckLoading] = useState(false);
  const [preferencesCheckCompleted, setPreferencesCheckCompleted] =
    useState(false);

  // Add state for privacy settings popup
  const [showPrivacySettings, setShowPrivacySettings] = useState(false);

  // Animated values for smooth fade-in effects
  const backgroundOpacity = useRef(new Animated.Value(0)).current;
  const profileOpacity = useRef(new Animated.Value(0)).current;

  // Add state for image errors and debugging
  const [imageError, setImageError] = useState(null);
  const [originalImageUrl, setOriginalImageUrl] = useState(null);
  const [processedImageUrl, setProcessedImageUrl] = useState(null);
  const [isProcessingUrl, setIsProcessingUrl] = useState(true);

  // Image URL validation and optimization
  const validateAndOptimizeImageUrl = useCallback((url) => {
    if (!url) {
      console.warn("⚠️ No image URL provided");
      return null;
    }

    // Log original URL for debugging
    console.log("🔍 Original image URL:", url);
    console.log("🔍 URL type:", typeof url);
    console.log("🔍 URL length:", url.length);

    // Check if URL is a string
    if (typeof url !== "string") {
      console.error("❌ Image URL is not a string:", url);
      return null;
    }

    // Check if URL is empty or just whitespace
    if (!url.trim()) {
      console.warn("⚠️ Image URL is empty or whitespace");
      return null;
    }

    // Check if URL starts with http/https
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      console.warn("⚠️ Image URL doesn't start with http/https:", url);
      // Try to fix relative URLs by adding the base URL
      const baseUrl = "https://wavecampus.net";
      if (url.startsWith("/")) {
        const fixedUrl = `${baseUrl}${url}`;
        console.log("🔧 Fixed relative URL:", fixedUrl);
        return fixedUrl;
      }
      return null;
    }

    // Check URL length (very long URLs might be problematic)
    if (url.length > 2000) {
      console.warn("⚠️ Image URL is very long:", url.length, "characters");
    }

    // Try to optimize the URL for better loading
    let optimizedUrl = url;

    // Add optimization parameters for common image services
    if (url.includes("amazonaws.com") || url.includes("cloudfront.net")) {
      // AWS S3/CloudFront optimization
      if (!url.includes("?")) {
        optimizedUrl = `${url}?w=240&h=240&fit=crop&auto=webp`;
      }
    } else if (url.includes("googleapis.com")) {
      // Google Cloud Storage optimization
      if (!url.includes("=")) {
        optimizedUrl = `${url}=w240-h240-c`;
      }
    }

    console.log("✅ Optimized image URL:", optimizedUrl);
    return optimizedUrl;
  }, []);

  // Fallback image URL for when profile photo fails
  const fallbackImageUrl =
    "https://via.placeholder.com/240x240/333333/FFFFFF?text=No+Image";

  // Use React Query for profile data with optimized caching behavior
  const {
    data: profileData,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      console.log("🔄 Fetching profile data from API...");
      const data = await apiService.account.getUserProfileOverview();
      console.log("✅ Profile data received:", {
        hasData: !!data,
        firstName: data?.first_name,
        lastName: data?.last_name,
        email: data?.email,
        hasPhoto: !!data?.profile_photo,
        photoUrl: data?.profile_photo,
        photoType: typeof data?.profile_photo,
        photoLength: data?.profile_photo?.length,
        college: data?.college,
        fullData: data, // Log full data for debugging
      });
      return data;
    },
    staleTime: 5 * 60 * 1000, // Consider data fresh for 5 minutes
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes (renamed from cacheTime in v5)
    refetchOnMount: "stale", // Only refetch if data is stale
    refetchOnWindowFocus: false, // Disable for mobile
    refetchOnReconnect: true, // Refetch when internet reconnects
    retry: 2, // Retry failed requests twice
  });

  // Use React Query for user's college data - only if profile has college data
  const {
    data: collegeData,
    isLoading: collegeLoading,
    error: collegeError,
  } = useQuery({
    queryKey: ["userColleges", profileData?.college], // ✅ Match HomeScreen cache key
    queryFn: async () => {
      console.log("🔄 Fetching user college data from API...");
      const data = await apiService.account.getUserColleges();
      console.log("✅ College data received:", {
        hasData: !!data,
        collegeId: data?.collegeId,
        collegeName: data?.collegeName,
        fullData: data, // Log full data for debugging
      });
      return data;
    },
    enabled: !!profileData?.college, // Only run query if profile has college data
    staleTime: 15 * 60 * 1000, // ✅ Increased to 15 minutes (match HomeScreen)
    gcTime: 30 * 60 * 1000,    // ✅ Keep in cache for 30 minutes  
    refetchOnMount: false,      // ✅ Use cache instead of refetching
    refetchOnWindowFocus: false, // Disable for mobile
    refetchOnReconnect: false,   // ✅ Don't refetch on reconnect
    retry: 1, // ✅ Reduce retry attempts
  });

  // Add preferences completion check
  const checkPreferencesCompletion = useCallback(async () => {
    if (preferencesCheckLoading || preferencesCheckCompleted) return;

    try {
      setPreferencesCheckLoading(true);
      console.log("🔍 Checking preferences completion status...");

      const preferencesCompleted =
        await apiService.auth.checkPreferencesCompleted();
      console.log("📊 Preferences completion status:", preferencesCompleted);

      // The API returns "false" as a string or boolean false for incomplete preferences
      if (preferencesCompleted === false || preferencesCompleted === "false") {
        console.log("⚠️ User preferences not completed, showing alert");
        setShowPreferencesAlert(true);
      } else {
        console.log("✅ User preferences already completed");
      }

      // Mark the check as completed for this profile visit
      setPreferencesCheckCompleted(true);
    } catch (error) {
      console.error("❌ Error checking preferences completion:", error);
      // Silently fail - don't show error to user for this background check
    } finally {
      setPreferencesCheckLoading(false);
    }
  }, []); // Removed preferencesCheckLoading from dependencies to prevent circular dependency

  // Check preferences completion when profile data loads and on every visit
  useEffect(() => {
    if (profileData && !isLoading && !error) {
      // Small delay to let the profile screen settle
      setTimeout(() => {
        checkPreferencesCompletion();
      }, 1000);
    }
  }, [profileData, isLoading, error, checkPreferencesCompletion]);

  // Reset preferences check flag and refresh data when screen is focused (for fresh checks on each visit)
  useEffect(() => {
    // Only add listener if navigation is available (React Navigation context)
    if (navigation && navigation.addListener) {
      const unsubscribe = navigation.addListener("focus", () => {
        console.log(
          "📍 Profile screen focused, refreshing data and resetting preferences check flag",
        );
        // Refresh profile data when screen comes into focus
        refetch();
        setPreferencesCheckCompleted(false);
      });

      return unsubscribe;
    }

    // If navigation is not available, just reset the flag immediately
    console.log("📍 Profile screen mounted, resetting preferences check flag");
    setPreferencesCheckCompleted(false);
  }, [navigation, refetch]);

  // Log current state for debugging
  console.log("📊 ProfileScreen State:", {
    isLoading,
    isFetching,
    hasData: !!profileData,
    hasError: !!error,
  });

  // Handle success and error logging (replacing deprecated callbacks)
  useEffect(() => {
    if (profileData && !isLoading) {
      console.log("🎉 Profile data successfully cached");
    }
  }, [profileData, isLoading]);

  useEffect(() => {
    if (error) {
      console.error("❌ Profile data fetch failed:", error.message);

      // If profile loading fails and there's no cached data, log user out
      if (!profileData) {
        console.log(
          "🔐 Profile loading failed with no cached data, logging user out...",
        );
        logout();
      }
    }
  }, [error, profileData, logout]);

  // Preload images when profile data is available
  useEffect(() => {
    let timeoutId;
    let loadingTimeoutId;

    // Store original URL for debugging
    setOriginalImageUrl(profileData?.profile_photo);

    // Start processing URL
    setIsProcessingUrl(true);

    // Validate and optimize the image URL
    const optimizedUrl = validateAndOptimizeImageUrl(
      profileData?.profile_photo,
    );
    setProcessedImageUrl(optimizedUrl);
    setIsProcessingUrl(false);

    if (optimizedUrl) {
      console.log("🖼️ Preloading profile images...");
      console.log("📊 Image URL Analysis:");
      console.log("  - Original:", profileData?.profile_photo);
      console.log("  - Optimized:", optimizedUrl);
      console.log("  - Same URL:", profileData?.profile_photo === optimizedUrl);

      // Reset loading states and animations when profile photo changes
      setProfileImageLoaded(false);
      setBackgroundImageLoaded(false);
      setImageError(null);
      profileOpacity.setValue(0);
      backgroundOpacity.setValue(0);

      // Set a maximum loading timeout (10 seconds)
      loadingTimeoutId = setTimeout(() => {
        console.warn("⏰ Image loading timed out after 10 seconds");
        setImageError("Loading timed out");
        setProfileImageLoaded(true);
        setBackgroundImageLoaded(true);
        profileOpacity.setValue(1);
        backgroundOpacity.setValue(1);
      }, 10000);

      // Test if the image URL is accessible
      const startTime = Date.now();
      console.log("⏱️ Starting image prefetch...");

      // Preload the optimized image
      Image.prefetch(optimizedUrl)
        .then(() => {
          const loadTime = Date.now() - startTime;
          console.log(`✅ Profile image preloaded in ${loadTime}ms`);

          // Clear loading timeout since we succeeded
          if (loadingTimeoutId) {
            clearTimeout(loadingTimeoutId);
          }

          // Add a small delay to prevent flashing
          timeoutId = setTimeout(() => {
            setProfileImageLoaded(true);
            setBackgroundImageLoaded(true);

            // Animate fade-in
            Animated.parallel([
              Animated.timing(profileOpacity, {
                toValue: 1,
                duration: 300,
                useNativeDriver: true,
              }),
              Animated.timing(backgroundOpacity, {
                toValue: 1,
                duration: 500,
                useNativeDriver: true,
              }),
            ]).start();
          }, 100);
        })
        .catch((error) => {
          const loadTime = Date.now() - startTime;
          console.error(
            `❌ Profile image preload failed after ${loadTime}ms:`,
            error,
          );
          console.error("❌ Failed URL:", optimizedUrl);
          setImageError(error.message || "Failed to load image");

          // Clear loading timeout
          if (loadingTimeoutId) {
            clearTimeout(loadingTimeoutId);
          }

          // Try fallback image if primary fails
          if (optimizedUrl !== fallbackImageUrl) {
            console.log("🔄 Trying fallback image...");
            Image.prefetch(fallbackImageUrl)
              .then(() => {
                console.log("✅ Fallback image loaded");
                setProcessedImageUrl(fallbackImageUrl);
                setProfileImageLoaded(true);
                setBackgroundImageLoaded(true);
                profileOpacity.setValue(1);
                backgroundOpacity.setValue(1);
              })
              .catch((fallbackError) => {
                console.error("❌ Fallback image also failed:", fallbackError);
                // Set as loaded anyway to prevent infinite loading
                setProfileImageLoaded(true);
                setBackgroundImageLoaded(true);
                profileOpacity.setValue(1);
                backgroundOpacity.setValue(1);
              });
          } else {
            // Set as loaded anyway to prevent infinite loading
            setProfileImageLoaded(true);
            setBackgroundImageLoaded(true);
            profileOpacity.setValue(1);
            backgroundOpacity.setValue(1);
          }
        });
    } else {
      // No valid profile photo URL, set as "loaded" to prevent loading states
      console.log("⚠️ No valid profile photo URL");
      setProfileImageLoaded(true);
      setBackgroundImageLoaded(true);
      profileOpacity.setValue(1);
      backgroundOpacity.setValue(1);
      setIsProcessingUrl(false);
    }

    // Cleanup timeouts on unmount or when dependency changes
    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      if (loadingTimeoutId) {
        clearTimeout(loadingTimeoutId);
      }
    };
  }, [profileData?.profile_photo, validateAndOptimizeImageUrl]);

  // Simple refresh handler for pull-to-refresh
  const onRefresh = () => {
    refetch(); // React Query handles all the caching logic
  };

  const handleLogout = async () => {
    showConfirmation(
      "Logout",
      "Are you sure you want to logout?",
      async () => {
        // Clear React Query cache before logout
        queryClient.clear();
        const success = await logout();
        if (!success) {
          showError("Error", "Failed to logout. Please try again.");
        }
      },
      () => {
        // Cancel action - do nothing
      },
    );
  };

  // Handle preferences alert dismissal
  const handlePreferencesAlertDismiss = useCallback(() => {
    setShowPreferencesAlert(false);
    // Reset the check flag so it can run again on next visit if needed
    setPreferencesCheckCompleted(false);
  }, []);

  // Handle navigation to ManageProfile with preferences scrolling
  const handleCompleteProfile = useCallback(() => {
    setShowPreferencesAlert(false);
    // Reset the check flag so it can run again when user returns from ManageProfile
    setPreferencesCheckCompleted(false);
    navigation.navigate("ManageProfile", {
      scrollToPreferences: true,
    });
  }, [navigation]);

  // Privacy settings handlers
  const handlePrivacySettingsPress = useCallback(() => {
    if (Platform.OS === "android") {
      // On Android, navigate to the privacy settings screen
      navigation.navigate("PrivacySettings");
    } else {
      // On iOS, show modal
      setShowPrivacySettings(true);
    }
  }, [navigation]);

  const handlePrivacySettingsClose = useCallback(() => {
    setShowPrivacySettings(false);
  }, []);

  const renderBlurredBackground = () => {
    if (!processedImageUrl) return null;

    return (
      <View style={styles.backgroundContainer}>
        {/* Placeholder background while image loads */}
        <View style={styles.backgroundPlaceholder} />

        {/* Actual background image with fade-in effect */}
        <Animated.View
          style={[
            styles.backgroundImage,
            {
              opacity: backgroundOpacity,
            },
          ]}
        >
          <ImageBackground
            source={{ uri: processedImageUrl }}
            style={styles.backgroundImage}
            blurRadius={30}
            onLoad={() => {
              console.log("🎨 Background image loaded successfully");
              setBackgroundImageLoaded(true);
            }}
            onError={(error) => {
              console.error(
                "❌ Background image failed to load:",
                error.nativeEvent,
              );
              console.error("❌ Background image URL:", processedImageUrl);
              setBackgroundImageLoaded(true);
            }}
          >
            <View style={styles.backgroundOverlay} />
          </ImageBackground>
        </Animated.View>
      </View>
    );
  };

  // Helper function to get the display name, avoiding username duplication
  const getDisplayName = () => {
    const firstName = profileData?.first_name;
    const lastName = profileData?.last_name;
    const username = profileData?.username;

    // Check if first name is actually the username (meaning it's not set)
    const isFirstNameReal = firstName && firstName !== username;
    // Check if last name is actually the username (meaning it's not set)
    const isLastNameReal = lastName && lastName !== username;

    if (isFirstNameReal && isLastNameReal) {
      // Both names are real, show both
      return `${firstName} ${lastName}`;
    } else if (isFirstNameReal) {
      // Only first name is real
      return firstName;
    } else if (isLastNameReal) {
      // Only last name is real
      return lastName;
    } else {
      // Neither name is real (both are username or empty), show username
      return username;
    }
  };

  const renderProfileHeader = () => (
    <View style={styles.headerContainer}>
      <View style={styles.profileImageContainer}>
        {processedImageUrl ? (
          <View style={styles.profileImageWrapper}>
            {/* Debug info (only in development and only when there's an actual error) */}
            {__DEV__ &&
              imageError &&
              profileImageLoaded &&
              !isProcessingUrl && (
                <View style={styles.debugInfo}>
                  <Text style={styles.debugText}>
                    Image Error: {imageError}
                  </Text>
                  <Text style={styles.debugText}>URL: {processedImageUrl}</Text>
                </View>
              )}

            {/* Actual profile image */}
            <Animated.Image
              source={{ uri: processedImageUrl }}
              style={[
                styles.profileImage,
                {
                  opacity: profileOpacity,
                },
              ]}
              onLoad={() => {
                console.log("👤 Profile image loaded successfully");
                setProfileImageLoaded(true);
              }}
              onError={(error) => {
                console.error(
                  "❌ Profile image failed to load:",
                  error.nativeEvent,
                );
                console.error("❌ Profile image URL:", processedImageUrl);
                setImageError(error.nativeEvent?.error || "Unknown error");
                setProfileImageLoaded(true);
              }}
            />
          </View>
        ) : isProcessingUrl || profileData === undefined ? (
          // Still loading profile data or processing URL - show blank
          <View style={styles.profileImagePlaceholder} />
        ) : (
          // No profile photo available - show default avatar
          <View style={styles.defaultAvatar}>
            <Ionicons name="person" size={60} color="#fff" />
          </View>
        )}
      </View>

      <View style={styles.userNameContainer}>
        <Text style={styles.fullName}>{getDisplayName()}</Text>
        {/* Only show @username if it's different from the display name */}
        {getDisplayName() !== profileData?.username && (
          <Text style={styles.username}>@{profileData?.username}</Text>
        )}

        {profileData?.college && (
          <Text style={styles.college}>{profileData.college}</Text>
        )}
      </View>

      <View style={styles.badgeContainer}>
        {profileData?.is_campus_manager && (
          <View style={styles.badge}>
            <Ionicons name="shield-checkmark" size={16} color="#008d95" />
            <Text style={styles.badgeText}>Campus Manager</Text>
          </View>
        )}
        {profileData?.was_host && (
          <View style={styles.badge}>
            <Ionicons name="star" size={16} color="#FF9800" />
            <Text style={styles.badgeText}>Event Host</Text>
          </View>
        )}
      </View>
    </View>
  );

  const renderMenuSection = (title, items) => (
    <View style={styles.menuSection}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {items.map((item, index) => (
        <TouchableOpacity
          key={index}
          style={[
            styles.menuItem,
            index === items.length - 1 && styles.lastMenuItem,
          ]}
          onPress={item.onPress}
        >
          <View style={styles.menuItemLeft}>
            <View style={[styles.menuIcon, { backgroundColor: item.iconBg }]}>
              <Ionicons name={item.icon} size={20} color={item.iconColor} />
            </View>
            <Text style={styles.menuItemText}>{item.title}</Text>
          </View>
          <View style={styles.menuItemRight}>
            {item.badge && (
              <View
                style={[
                  styles.menuBadge,
                  item.badgeColor && {
                    backgroundColor: item.badgeColor,
                  },
                ]}
              >
                <Text style={styles.menuBadgeText}>{item.badge}</Text>
              </View>
            )}
            <Ionicons name="chevron-forward" size={20} color="#666" />
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );

  // Memoize navigation handlers to prevent unnecessary re-renders
  const handleAccountStatusPress = useCallback(() => {
    navigation.navigate("AccountStatus", { profileData });
  }, [navigation, profileData]);

  const handleManageProfilePress = useCallback(() => {
    navigation.navigate("ManageProfile");
  }, [navigation]);

  const handleFavoritesPress = useCallback(() => {
    navigation.navigate("Favorites");
  }, [navigation]);

  const handleTicketsPress = useCallback(() => {
    navigation.navigate("Tickets");
  }, [navigation]);

  const handleSurfPostsPress = useCallback(() => {
    navigation.navigate("MySurfPosts");
  }, [navigation]);

  const handleStartHostingPress = useCallback(() => {
    WebBrowser.openBrowserAsync("https://wave.buzz/host");
  }, []);

  const handleCreateEventPress = useCallback(() => {
    WebBrowser.openBrowserAsync("https://wave.buzz/host");
  }, []);

  const handleLogoutPress = useCallback(() => {
    showConfirmation(
      "Logout",
      "Are you sure you want to logout?",
      async () => {
        // Clear React Query cache before logout
        queryClient.clear();
        const success = await logout();
        if (!success) {
          showError("Error", "Failed to logout. Please try again.");
        }
      },
      () => {
        // Cancel action - do nothing
      },
    );
  }, [showConfirmation, queryClient, logout, showError]);

  const profileMenuItems = useMemo(() => {
    const colors = generateUniqueColors(3);

    return [
      {
        title: "Manage Profile",
        icon: "person-circle-outline",
        iconColor: colors[0],
        iconBg: generateRandomBgColor(colors[0]),
        onPress: handleManageProfilePress,
      },
      {
        title: "Account Details",
        icon: "shield-checkmark-outline",
        iconColor: colors[1],
        iconBg: generateRandomBgColor(colors[1]),
        onPress: handleAccountStatusPress,
      },
      {
        title: "Privacy Settings",
        icon: "lock-closed-outline",
        iconColor: colors[2],
        iconBg: generateRandomBgColor(colors[2]),
        onPress: handlePrivacySettingsPress,
      },
    ];
  }, [
    profileData,
    handleManageProfilePress,
    handleAccountStatusPress,
    handlePrivacySettingsPress,
    generateUniqueColors,
    generateRandomBgColor,
  ]);

  const activityMenuItems = useMemo(() => {
    const items = [];
    const maxItems =
      collegeData && collegeData.collegeId && collegeData.collegeName ? 4 : 3;
    const colors = generateUniqueColors(maxItems);

    // Only add Campus menu item if user is in a college
    if (collegeData && collegeData.collegeId && collegeData.collegeName) {
      items.push({
        title: "Campus",
        icon: "business-outline",
        iconColor: colors[0],
        iconBg: generateRandomBgColor(colors[0]),
        onPress: () => navigation.navigate("Campus"),
      });
    }

    // Always add these items
    const startIndex =
      collegeData && collegeData.collegeId && collegeData.collegeName ? 1 : 0;
    items.push(
      {
        title: "My Tickets",
        icon: "qr-code-outline",
        iconColor: colors[startIndex],
        iconBg: generateRandomBgColor(colors[startIndex]),
        onPress: handleTicketsPress,
      },
      {
        title: "Favorites",
        icon: "heart-outline",
        iconColor: colors[startIndex + 1],
        iconBg: generateRandomBgColor(colors[startIndex + 1]),
        onPress: handleFavoritesPress,
      },
      {
        title: "Surf Posts",
        icon: "chatbubble",
        iconColor: colors[startIndex + 2],
        iconBg: generateRandomBgColor(colors[startIndex + 2]),
        onPress: handleSurfPostsPress,
      },
    );

    return items;
  }, [
    handleTicketsPress,
    handleFavoritesPress,
    handleSurfPostsPress,
    navigation,
    collegeData,
    generateUniqueColors,
    generateRandomBgColor,
  ]);

  const hostingMenuItems = useMemo(() => {
    const colors = generateUniqueColors(2);

    return [
      {
        title: "How to host",
        icon: "people-outline",
        iconColor: colors[0],
        iconBg: generateRandomBgColor(colors[0]),
        onPress: handleStartHostingPress,
      },
      {
        title: "Create event",
        icon: "add-circle-outline",
        iconColor: colors[1],
        iconBg: generateRandomBgColor(colors[1]),
        onPress: handleStartHostingPress,
      },
    ];
  }, [handleStartHostingPress, generateUniqueColors, generateRandomBgColor]);

  const supportMenuItems = useMemo(() => {
    const colors = generateUniqueColors(2);

    return [
      {
        title: "Help & Support",
        icon: "help-circle-outline",
        iconColor: colors[0],
        iconBg: generateRandomBgColor(colors[0]),
        onPress: () =>
          WebBrowser.openBrowserAsync("https://waveoncampus.com/support"),
      },
      {
        title: "Logout",
        icon: "log-out-outline",
        iconColor: colors[1],
        iconBg: generateRandomBgColor(colors[1]),
        onPress: handleLogoutPress,
      },
    ];
  }, [handleLogoutPress, generateUniqueColors, generateRandomBgColor]);

  if (isLoading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#008d95" />
          <Text style={styles.loadingText}>Loading your profile...</Text>
        </View>
      </View>
    );
  }

  // Replace your error return statement with:
  if (error && !profileData) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={60} color="#F44336" />
          <Text style={styles.errorText}>
            {error?.message || "Failed to load profile data"}
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => refetch()}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Replace your main return statement with:
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {renderBlurredBackground()}
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isFetching}
            onRefresh={onRefresh}
            tintColor="#008d95"
            colors={["#008d95"]}
          />
        }
      >
        {/* Background refresh indicator */}
        {isFetching && profileData && (
          <View style={styles.refreshIndicator}>
            <ActivityIndicator size="small" color="#008d95" />
            <Text style={styles.refreshText}>Updating...</Text>
          </View>
        )}

        {renderProfileHeader()}

        {renderMenuSection("Profile", profileMenuItems)}
        {renderMenuSection("Activity", activityMenuItems)}
        {renderMenuSection("Hosting", hostingMenuItems)}
        {renderMenuSection("Support", supportMenuItems)}
      </ScrollView>

      {/* Preferences Completion Alert */}
      <PreferencesCompleteAlert
        visible={showPreferencesAlert}
        onDismiss={handlePreferencesAlertDismiss}
        onCompleteProfile={handleCompleteProfile}
      />

      {/* Privacy Settings Popup - Only show on iOS */}
      {Platform.OS === "ios" && (
        <PrivacySettings
          visible={showPrivacySettings}
          onClose={handlePrivacySettingsClose}
        />
      )}
    </View>
  );
};

// Wrap with React.memo to prevent unnecessary re-renders
export default React.memo(ProfileScreen);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  backgroundContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: screenWidth,
    height: screenHeight,
  },
  backgroundPlaceholder: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(20, 20, 20, 0.8)",
  },
  backgroundImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: screenWidth,
    height: screenHeight,
  },
  backgroundOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.51)",
  },
  scrollView: {
    flex: 1,
    zIndex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 100,
  },
  refreshIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(76, 175, 80, 0.1)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    marginBottom: 16,
    alignSelf: "center",
    gap: 8,
  },
  refreshText: {
    color: "#008d95",
    fontSize: 14,
    fontFamily: getFont("medium"),
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#fff",
    fontFamily: getFont("regular"),
  },
  debugInfo: {
    position: "absolute",
    top: -60,
    left: 0,
    right: 0,
    backgroundColor: "rgba(255, 0, 0, 0.8)",
    padding: 8,
    borderRadius: 8,
    zIndex: 10,
  },
  debugText: {
    color: "#fff",
    fontSize: 10,
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    color: "#F44336",
    textAlign: "center",
    marginVertical: 16,
    fontFamily: getFont("regular"),
  },
  retryButton: {
    backgroundColor: "#008d95",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
  },
  retryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  headerContainer: {
    alignItems: "center",
    marginBottom: 30,
    padding: 30,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    borderRadius: 25,
    backdropFilter: "blur(10px)",
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  profileImageContainer: {
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  profileImageWrapper: {
    position: "relative",
    width: 120,
    height: 120,
  },
  profileImagePlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "transparent",
  },
  profileImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  defaultAvatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 4,
    borderColor: "#fff",
  },
  userNameContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  fullName: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#fff",
    textAlign: "center",
    fontFamily: getFont("bold"),
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  username: {
    fontSize: 18,
    color: "#E0E0E0",
    marginTop: 4,
    fontFamily: getFont("regular"),
  },

  college: {
    fontSize: 16,
    color: "#B0B0B0",
    marginTop: 4,
    textAlign: "center",
    fontFamily: getFont("regular"),
  },
  badgeContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.4)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  badgeText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
    fontFamily: getFont("semiBold"),
  },
  menuSection: {
    marginBottom: 25,
    backgroundColor: "rgba(3, 3, 3, 0.6)",
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.08)",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    margin: 20,
    marginBottom: 10,
    fontFamily: getFont("bold"),
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  lastMenuItem: {
    borderBottomWidth: 0,
  },
  menuItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  menuItemText: {
    fontSize: 16,
    color: "#fff",
    fontWeight: "500",
    fontFamily: getFont("medium"),
    flex: 1,
  },
  menuItemRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  menuBadge: {
    backgroundColor: "#008d95",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    minWidth: 24,
    alignItems: "center",
  },
  menuBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
});
