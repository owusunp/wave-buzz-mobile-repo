import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { NavigationContainer } from "@react-navigation/native";
import {
  SafeAreaProvider,
  initialWindowMetrics,
} from "react-native-safe-area-context";
import deepLinking from "./services/deepLinking";
import { Animated, Dimensions, View, LogBox, StatusBar, Platform } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Tabs from "./navigation/Tabs";
import LandingScreen from "./onboarding/landing";
import StudentQuestionScreen from "./onboarding/studentQuestion";
import LoginScreen from "./onboarding/authentication/login";
import StudentJoinScreen from "./onboarding/authentication/studentJoin";
import NonStudentJoinScreen from "./onboarding/authentication/nonStudentJoin";
import FontProvider from "./components/FontProvider";
import VideoBackground from "./components/VideoBackground";
import NonOnboardingBackground from "./components/backgrounds/nonOnboarding";
import Navbar from "./components/navigation/navbar";
import PostButton from "./components/navigation/PostButton";
import SurfPostPopup from "./popups/social/surfPost/post";
import { AuthProvider, useAuth } from "../utilities/authContext";
import { CartProvider } from "../utilities/cartContext";
import { AlertProvider, useAlert } from "./components/alerts";
import { useNotify } from "./components/notifications";
import apiService from "../utilities/apiService";
import { setNavigationRef } from "./components/notifications/notificationNavigation";

// Import individual screens
import HomeScreenRouter from "./screens/HomeScreenRouter";
import SocialScreen from "./screens/SocialScreen";
import ProfileScreen from "./screens/profile/ProfileScreen";
import AccountStatusScreen from "./screens/profile/AccountStatusScreen";
import ManageProfileScreen from "./screens/profile/ManageProfileScreen";
import PrivacySettingsScreen from "./popups/profile/PrivacySettings.android";
import CollegeInfoScreen from "./popups/campus/collegeInfo.android";
import SurfPostScreen from "./popups/social/surfPost/post.android";
import EventDetailsScreen from "./details/event/event";
import FavoritesScreen from "./screens/profile/FavoritesScreen";
import TicketsScreen from "./screens/profile/TicketsScreen";
import MySurfPostsScreen from "./screens/profile/MySurfPostsScreen";
import CampusScreen from "./screens/profile/CampusScreen";
import CartScreen from "./screens/CartScreen";
import MessageScreen from "./details/social/message";
import CrewDetailsScreen from "./details/social/crewDetails";
import ProfilePopup from "./popups/profile/profile";

LogBox.ignoreLogs(["Warning: useInsertionEffect must not schedule updates"]);

const { width: screenWidth } = Dimensions.get("window");

// Memoized screen components to prevent unnecessary re-renders
const MemoizedHomeScreenRouter = React.memo(HomeScreenRouter);
const MemoizedSocialScreen = React.memo(React.forwardRef((props, ref) => (
  <SocialScreen ref={ref} {...props} />
)));
const MemoizedProfileScreen = React.memo(ProfileScreen);
const MemoizedEventDetailsScreen = React.memo(EventDetailsScreen);

// Main App Component that uses authentication context
function MainAppContent() {
  const { authUser, isLoading, setAuthUser } = useAuth();
  const { registerForPushNotifications } = useNotify();
  const [currentScreen, setCurrentScreen] = useState("landing");
  const [activeTab, setActiveTab] = useState("home"); // For main app navigation
  const [socialActiveTab, setSocialActiveTab] = useState("discover"); // For social screen tab navigation
  const [socialActiveSubTab, setSocialActiveSubTab] = useState("Friends"); // For social screen sub-tab navigation
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [subScreen, setSubScreen] = useState(null); // For handling sub-screens like AccountStatus
  const [subScreenParams, setSubScreenParams] = useState(null);
  const [savedEventIndex, setSavedEventIndex] = useState(0); // Track the event index to restore
  const [showSurfPostPopup, setShowSurfPostPopup] = useState(false); // For surf post popup
  const [showProfilePopup, setShowProfilePopup] = useState(false); // For profile popup
  const [selectedProfileUsername, setSelectedProfileUsername] = useState(""); // For profile popup
  const socialScreenRef = useRef(null); // Ref for SocialScreen to trigger refresh

  // Animation values for slide transitions
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  // Cache for screen instances to prevent re-mounting
  const screenInstancesRef = useRef({});

  // Ensure status bar is always configured for dark mode
  useEffect(() => {
    StatusBar.setBarStyle("light-content", true);
    StatusBar.setBackgroundColor("#000000", true);
  }, []);

  useEffect(() => {
    deepLinking.setEventLinkCallback((eventId, params) => {
      console.log("🔗 Deep link to event:", eventId, params);
      setCurrentScreen("eventDetails");
      setSubScreen("eventDetails");
      setSubScreenParams({ eventId, ...params });
    });

    deepLinking.setProfileLinkCallback((username, params) => {
      console.log("🔗 Deep link to profile:", username, params);
      // Show profile popup instead of navigating to profile screen
      setShowProfilePopup(true);
      setSelectedProfileUsername(username);
    });

    if (deepLinking.initialURL) {
      deepLinking.processURL(deepLinking.initialURL);
    }
  }, []);

  // Register for push notifications with custom alerts when user is authenticated
  useEffect(() => {
    if (authUser) {
      registerForPushNotifications().then(async (token) => {
        if (token) {
          console.log("✅ Push notifications registered with custom alerts");

          // Register the token with the backend
          try {
            await apiService.notifications.registerPushTokenForCurrentUser(
              token,
            );
            console.log("✅ Push token registered with backend");
          } catch (error) {
            console.error(
              "❌ Failed to register push token with backend:",
              error,
            );
          }
        }
      });
    }
  }, [authUser, registerForPushNotifications]);

  // Memoized transition function to prevent recreating on every render
  const transitionToScreen = useCallback((newScreen) => {
    if (isTransitioning || newScreen === currentScreen) return;

    setIsTransitioning(true);

    // Fade out current screen
    Animated.timing(screenOpacity, {
      toValue: 0,
      duration: 400,
      useNativeDriver: true,
    }).start(() => {
      // Change screen while invisible
      setCurrentScreen(newScreen);

      // Fade in new screen
      Animated.timing(screenOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start(() => {
        setIsTransitioning(false);
      });
    });
  }, [isTransitioning, currentScreen, screenOpacity]);

  // Memoized handlers to prevent recreation
  const handleGetStarted = useCallback(() => {
    transitionToScreen("studentQuestion");
  }, [transitionToScreen]);

  const handleLogin = useCallback(() => {
    transitionToScreen("login");
  }, [transitionToScreen]);

  const handleBackToLanding = useCallback(() => {
    transitionToScreen("landing");
  }, [transitionToScreen]);

  const handleBackToStudentQuestion = useCallback(() => {
    transitionToScreen("studentQuestion");
  }, [transitionToScreen]);

  const handleStudentSelected = useCallback(() => {
    transitionToScreen("studentJoin");
  }, [transitionToScreen]);

  const handleNonStudentSelected = useCallback(() => {
    transitionToScreen("nonStudentJoin");
  }, [transitionToScreen]);

  const handleLoginComplete = useCallback((credentials) => {
    // Update authentication state and let the main auth check handle the transition
    setAuthUser(true);
  }, [setAuthUser]);

  const handleStudentJoinComplete = useCallback((formData) => {
    console.log("Student join data:", formData);
    // Update authentication state and let the main auth check handle the transition
    setAuthUser(true);
  }, [setAuthUser]);

  const handleNonStudentJoinComplete = useCallback((formData) => {
    console.log("Non-student join data:", formData);
    // Update authentication state and let the main auth check handle the transition
    setAuthUser(true);
  }, [setAuthUser]);

  // Memoized tab press handler to prevent unnecessary re-renders
  const handleTabPress = useCallback((tabId) => {
    // Prevent unnecessary state updates if the same tab is already active
    if (activeTab === tabId) {
      console.log(`Tab ${tabId} is already active, skipping state update`);
      return;
    }

    setActiveTab(tabId);
    // Reset sub-screen when changing tabs
    setSubScreen(null);
    setSubScreenParams(null);
  }, [activeTab]);

  // Memoized social tab handlers
  const handleSocialTabPress = useCallback((tabId) => {
    setSocialActiveTab(prevTab => {
      if (prevTab === tabId) return prevTab; // Prevent unnecessary updates
      
      // Reset sub-tab when switching main tabs
      if (tabId === "happening") {
        setSocialActiveSubTab("Friends");
      } else if (tabId === "inbox") {
        setSocialActiveSubTab("Requests");
      } else {
        // For other tabs (like discover), reset to default
        setSocialActiveSubTab("Friends");
      }
      
      return tabId;
    });
  }, []);

  const handleSocialSubTabPress = useCallback((subTabId) => {
    setSocialActiveSubTab(prevSubTab => {
      if (prevSubTab === subTabId) return prevSubTab; // Prevent unnecessary updates
      return subTabId;
    });
  }, []);

  // Optimized navigation functions for sub-screens
  const navigateToSubScreen = useCallback((screenName, params = null) => {
    if (screenName === "EventDetails") {
      // Save the current event index if provided
      if (params && params.eventIndex !== undefined) {
        console.log("🎯 Saving event index for restoration:", params.eventIndex);
        setSavedEventIndex(params.eventIndex);
      } else {
        // If no index provided (e.g., from search), don't restore position
        console.log("⚠️ No event index provided, will not restore position");
        setSavedEventIndex(-1);
      }

      // Slide in from right for EventDetails
      slideAnim.setValue(screenWidth);
      setSubScreen(screenName);
      setSubScreenParams(params);

      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      // Regular navigation for other screens
      setSubScreen(screenName);
      setSubScreenParams(params);
    }
  }, [slideAnim]);

  const goBackFromSubScreen = useCallback(() => {
    if (subScreen === "EventDetails") {
      // Slide out to right for EventDetails
      Animated.timing(slideAnim, {
        toValue: screenWidth,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        setSubScreen(null);
        setSubScreenParams(null);
        slideAnim.setValue(0);
        // Delay clearing the savedEventIndex to allow HomeScreen scroll restoration to complete
        setTimeout(() => {
          setSavedEventIndex(-1);
        }, 1000); // Give enough time for scroll restoration
      });
    } else {
      // Regular navigation for other screens
      setSubScreen(null);
      setSubScreenParams(null);
    }
  }, [subScreen, slideAnim]);

  // Memoized navigation object to prevent recreation on every render
  const navigation = useMemo(() => ({
    navigate: navigateToSubScreen,
    goBack: goBackFromSubScreen,
    savedEventIndex: savedEventIndex,
    reset: ({ routes }) => {
      if (routes && routes.length > 0) {
        const route = routes[0];
        if (route.name === "Landing") {
          setCurrentScreen("landing");
          setActiveTab("home");
          setSubScreen(null);
          setSubScreenParams(null);
        }
      }
    },
    switchToTab: (tabId) => {
      setSubScreen(null);
      setSubScreenParams(null);
      setActiveTab(tabId);
    },
    setSocialTabs: (mainTab, subTab) => {
      setSocialActiveTab(mainTab);
      setSocialActiveSubTab(subTab);
    },
  }), [navigateToSubScreen, goBackFromSubScreen, savedEventIndex]);

  // Set the navigation reference for notification handling
  useEffect(() => {
    setNavigationRef(navigation);
  }, [navigation]);

  // Memoized post button press handler
  const handlePostButtonPress = useCallback(() => {
    console.log("Post button pressed");
    if (Platform.OS === "android") {
      // On Android, navigate to the surf post screen
      navigateToSubScreen("SurfPost", { 
        onPostCreated: (response) => {
          console.log("Surf post created:", response);
          // Trigger background refresh of ForYou content with a small delay
          setTimeout(() => {
            if (socialScreenRef.current) {
              socialScreenRef.current.refreshForYou();
            }
          }, 500); // Small delay to ensure post is fully created
        }
      });
    } else {
      // On iOS, show modal
      setShowSurfPostPopup(true);
    }
  }, [navigateToSubScreen]);

  // Memoized post creation handler
  const handlePostCreated = useCallback((response) => {
    console.log("Surf post created:", response);
    // Trigger background refresh of ForYou content with a small delay
    setTimeout(() => {
      if (socialScreenRef.current) {
        socialScreenRef.current.refreshForYou();
      }
    }, 500); // Small delay to ensure post is fully created
    setShowSurfPostPopup(false);
  }, []);

  // Memoized screen renderer to prevent unnecessary re-renders
  const renderMainAppScreen = useCallback(() => {
    // If we have a sub-screen, render it instead
    if (subScreen) {
      const screenKey = `${subScreen}-${JSON.stringify(subScreenParams)}`;
      
      // Use cached screen instance if available and params haven't changed
      if (screenInstancesRef.current[screenKey] && subScreen !== "EventDetails") {
        return screenInstancesRef.current[screenKey];
      }

      let screenComponent;
      
      switch (subScreen) {
        case "AccountStatus":
          screenComponent = (
            <AccountStatusScreen
              navigation={navigation}
              route={{ params: subScreenParams }}
            />
          );
          break;
        case "ManageProfile":
          screenComponent = (
            <ManageProfileScreen
              navigation={navigation}
              route={{ params: subScreenParams }}
            />
          );
          break;
        case "PrivacySettings":
          screenComponent = (
            <PrivacySettingsScreen
              navigation={navigation}
              route={{ params: subScreenParams }}
            />
          );
          break;
        case "CollegeInfo":
          screenComponent = (
            <CollegeInfoScreen
              navigation={navigation}
              route={{ params: subScreenParams }}
            />
          );
          break;
        case "SurfPost":
          screenComponent = (
            <SurfPostScreen
              navigation={navigation}
              route={{ params: subScreenParams }}
            />
          );
          break;
        case "Favorites":
          screenComponent = (
            <FavoritesScreen
              navigation={navigation}
              route={{ params: subScreenParams }}
            />
          );
          break;
        case "HostingGuide":
          screenComponent = (
            <HostingGuideScreen
              navigation={navigation}
              route={{ params: subScreenParams }}
            />
          );
          break;
        case "Tickets":
          screenComponent = (
            <TicketsScreen
              navigation={navigation}
              route={{ params: subScreenParams }}
            />
          );
          break;
        case "MySurfPosts":
          screenComponent = (
            <MySurfPostsScreen
              navigation={navigation}
              route={{ params: subScreenParams }}
            />
          );
          break;
        case "Campus":
          screenComponent = (
            <CampusScreen
              navigation={navigation}
              route={{ params: subScreenParams }}
            />
          );
          break;
        case "Cart":
          screenComponent = (
            <CartScreen
              navigation={navigation}
              route={{ params: subScreenParams }}
            />
          );
          break;
        case "EventDetails":
          // Don't cache EventDetails as it needs fresh animations
          screenComponent = (
            <Animated.View
              style={{
                flex: 1,
                transform: [{ translateX: slideAnim }],
              }}
            >
              <MemoizedEventDetailsScreen
                navigation={navigation}
                route={{ params: subScreenParams }}
              />
            </Animated.View>
          );
          break;
        case "Message":
          screenComponent = (
            <MessageScreen
              navigation={navigation}
              route={{ params: subScreenParams }}
            />
          );
          break;
        case "CrewDetails":
          screenComponent = (
            <CrewDetailsScreen
              navigation={navigation}
              route={{ params: subScreenParams }}
            />
          );
          break;
        default:
          screenComponent = <MemoizedHomeScreenRouter navigation={navigation} />;
      }

      // Cache non-animated screens
      if (subScreen !== "EventDetails") {
        screenInstancesRef.current[screenKey] = screenComponent;
      }

      return screenComponent;
    }

    // Clear screen cache when returning to main tabs
    screenInstancesRef.current = {};

    // Render main tab screens with memoized components
    switch (activeTab) {
      case "home":
        return <MemoizedHomeScreenRouter navigation={navigation} />;
      case "social":
        return (
          <MemoizedSocialScreen
            ref={socialScreenRef}
            navigation={navigation}
            activeTab={socialActiveTab}
            onTabPress={handleSocialTabPress}
            activeSubTab={socialActiveSubTab}
            onSubTabPress={handleSocialSubTabPress}
          />
        );
      case "profile":
        return <MemoizedProfileScreen navigation={navigation} />;
      default:
        return <MemoizedHomeScreenRouter navigation={navigation} />;
    }
  }, [subScreen, subScreenParams, activeTab, navigation, slideAnim, socialActiveTab, socialActiveSubTab, handleSocialTabPress, handleSocialSubTabPress]);

  // Memoized onboarding screen renderer
  const renderScreen = useCallback((screenName) => {
    switch (screenName) {
      case "landing":
        return (
          <LandingScreen
            onGetStarted={handleGetStarted}
            onLogin={handleLogin}
          />
        );
      case "studentQuestion":
        return (
          <StudentQuestionScreen
            onStudentSelected={handleStudentSelected}
            onNonStudentSelected={handleNonStudentSelected}
            onBack={handleBackToLanding}
          />
        );
      case "studentJoin":
        return (
          <StudentJoinScreen
            onContinue={handleStudentJoinComplete}
            onBack={handleBackToStudentQuestion}
          />
        );
      case "nonStudentJoin":
        return (
          <NonStudentJoinScreen
            onContinue={handleNonStudentJoinComplete}
            onBack={handleBackToStudentQuestion}
          />
        );
      case "login":
        return (
          <LoginScreen
            onLogin={handleLoginComplete}
            onBack={handleBackToLanding}
          />
        );
      case "mainApp":
        return (
          <NonOnboardingBackground style={{ flex: 1 }}>
            <View style={{ flex: 1 }}>{renderMainAppScreen()}</View>
            
            {/* Post Button - Only show when on social tab and For You section */}
            <PostButton
              visible={
                !subScreen &&
                activeTab === "social" &&
                socialActiveTab === "discover"
              }
              onPress={handlePostButtonPress}
            />

            {/* Only show navbar when not in a sub-screen */}
            {!subScreen && (
              <Navbar activeTab={activeTab} onTabPress={handleTabPress} />
            )}

            {/* Surf Post Popup - Only show on iOS */}
            {Platform.OS === "ios" && (
              <SurfPostPopup
                visible={showSurfPostPopup}
                onClose={() => setShowSurfPostPopup(false)}
                onPostCreated={handlePostCreated}
              />
            )}

            {/* Profile Popup */}
            <ProfilePopup
              visible={showProfilePopup}
              onClose={() => setShowProfilePopup(false)}
              username={selectedProfileUsername}
              navigation={navigation}
            />
          </NonOnboardingBackground>
        );
      default:
        return (
          <LandingScreen
            onGetStarted={handleGetStarted}
            onLogin={handleLogin}
          />
        );
    }
  }, [
    handleGetStarted, handleLogin, handleStudentSelected, handleNonStudentSelected,
    handleBackToLanding, handleStudentJoinComplete, handleBackToStudentQuestion,
    handleNonStudentJoinComplete, handleLoginComplete, renderMainAppScreen,
    subScreen, activeTab, socialActiveTab, handlePostButtonPress, handleTabPress,
    showSurfPostPopup, handlePostCreated, showProfilePopup, selectedProfileUsername, navigation
  ]);

  // Show loading screen while checking authentication status
  if (isLoading) {
    return (
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        <FontProvider>
          <VideoBackground>
            <View
              style={{
                flex: 1,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              {/* You can add a loading spinner here */}
            </View>
          </VideoBackground>
        </FontProvider>
      </SafeAreaProvider>
    );
  }

  // Determine which screen to show based on authentication status
  const shouldShowMainApp = authUser;
  const screenToShow = shouldShowMainApp ? "mainApp" : currentScreen;
  const isOnboardingScreen = !shouldShowMainApp;

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      <FontProvider>
        {isOnboardingScreen ? (
          <VideoBackground>
            <Animated.View style={{ flex: 1, opacity: screenOpacity }}>
              {renderScreen(screenToShow)}
            </Animated.View>
          </VideoBackground>
        ) : (
          renderScreen(screenToShow)
        )}
      </FontProvider>
    </SafeAreaProvider>
  );
}

// Create a QueryClient with optimized defaults for React Native
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0, // Treat data as stale immediately
      gcTime: 5 * 60 * 1000, // Keep in cache for 5 minutes (renamed from cacheTime in v5)
      refetchOnMount: true,
      refetchOnWindowFocus: false, // Disable for mobile
      refetchOnReconnect: true,
      retry: 2,
    },
  },
});

export default function AppIndex() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CartProvider>
          <AlertProvider>
            <MainAppContent />
          </AlertProvider>
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}