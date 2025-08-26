import React, { useState, useRef, useEffect } from "react";
import { StyleSheet, Text, View, Dimensions, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getFont } from "../components/FontProvider";
import SocialScreenNav from "../components/navigation/socialScreenNav";
import ForYouContent from "../components/social/forYou/ForYouContent";
import FriendsList from "../components/social/surf/friends";
import SuggestedList from "../details/social/suggested";
import RequestsList from "../details/social/requests";
import MessagesScreen from "./social/MessagesScreen";
import Crews from "../components/social/surf/crews";
import FloatingActionButton from "../components/navigation/FloatingActionButton";
import { Ionicons } from "@expo/vector-icons";
import CreateCrew from "../popups/social/crews/createCrew";
import apiService from "../../utilities/apiService";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const SocialScreen = ({
  navigation,
  activeTab,
  onTabPress,
  activeSubTab,
  onSubTabPress,
}) => {
  const insets = useSafeAreaInsets();
  // Use props if provided, otherwise fall back to local state
  const [localActiveTab, setLocalActiveTab] = useState("discover");
  const [localActiveSubTab, setLocalActiveSubTab] = useState("Friends");
  const [profileData, setProfileData] = useState(null);
  const currentActiveTab = activeTab !== undefined ? activeTab : localActiveTab;
  const currentActiveSubTab =
    activeSubTab !== undefined ? activeSubTab : localActiveSubTab;

  // Create ref for ForYouContent
  const forYouRef = useRef(null);
  const [showCreateCrew, setShowCreateCrew] = useState(false);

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
          screen: "SocialScreen",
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
      "SocialScreen Mount",
      "previous_screen",
      "SocialScreen",
      {
        initial_tab: currentActiveTab,
        initial_sub_tab: currentActiveSubTab,
      },
      profileData,
    );
  }, []);

  // Enhanced tab press handlers with tracing
  const handleTabPress = (tabId) => {
    sendTrace(
      "interaction",
      "Tab Switch",
      "SocialScreen",
      "SocialScreen",
      {
        from_tab: currentActiveTab,
        to_tab: tabId,
        sub_tab: currentActiveSubTab,
      },
      profileData,
    );

    if (onTabPress) {
      onTabPress(tabId);
    } else {
      setLocalActiveTab(tabId);
    }
  };

  const handleSubTabPress = (subTabId) => {
    sendTrace(
      "interaction",
      "Sub Tab Switch",
      "SocialScreen",
      "SocialScreen",
      {
        main_tab: currentActiveTab,
        from_sub_tab: currentActiveSubTab,
        to_sub_tab: subTabId,
      },
      profileData,
    );

    if (onSubTabPress) {
      onSubTabPress(subTabId);
    } else {
      setLocalActiveSubTab(subTabId);
    }
  };

  const handleCreateCrewPress = () => {
    sendTrace(
      "interaction",
      "Create Crew Button Press",
      "SocialScreen",
      "CreateCrew",
      {
        current_tab: currentActiveTab,
        current_sub_tab: currentActiveSubTab,
      },
      profileData,
    );
    setShowCreateCrew(true);
  };

  const handleCreateCrewClose = () => {
    sendTrace(
      "interaction",
      "Create Crew Close",
      "CreateCrew",
      "SocialScreen",
      {
        current_tab: currentActiveTab,
        current_sub_tab: currentActiveSubTab,
      },
      profileData,
    );
    setShowCreateCrew(false);
  };

  // Calculate dynamic content padding based on screen size
  const getContentPaddingTop = () => {
    if (Platform.OS === "android") {
      // Adjust padding based on screen height for better consistency
      if (SCREEN_HEIGHT < 700) {
        return 80; // Smaller screens
      } else if (SCREEN_HEIGHT < 800) {
        return 90; // Medium screens
      } else {
        return 100; // Larger screens
      }
    }
    // For iOS, account for status bar + navigation height
    // Navigation tabs are ~60px, sub-tabs add ~50px when present
    const baseNavHeight = 60;
    const subTabHeight = (activeTab === "happening" || activeTab === "inbox") ? 50 : 0;
    return insets.top + baseNavHeight + subTabHeight + 10; // 10px spacing
  };

  const renderForYouContent = () => {
    return <ForYouContent navigation={navigation} onRefetch={forYouRef} />;
  };

  const renderSurfContent = () => {
    if (currentActiveSubTab === "Friends") {
      return <FriendsList navigation={navigation} />;
    }
    if (currentActiveSubTab === "Crews") {
      return <Crews navigation={navigation} />;
    }
    if (currentActiveSubTab === "Suggested") {
      return <SuggestedList navigation={navigation} />;
    }
    return null;
  };

  const renderInboxContent = () => {
    if (currentActiveSubTab === "Requests") {
      return <RequestsList navigation={navigation} />;
    }
    if (currentActiveSubTab === "Messages") {
      return <MessagesScreen navigation={navigation} />;
    }
    return null;
  };

  return (
    <View style={styles.container}>
      {/* Navigation Component */}
      <SocialScreenNav
        activeTab={currentActiveTab}
        onTabPress={handleTabPress}
        activeSubTab={currentActiveSubTab}
        onSubTabPress={handleSubTabPress}
        subTabs={
          currentActiveTab === "happening"
            ? ["Friends", "Crews", "Suggested"]
            : currentActiveTab === "inbox"
              ? ["Requests", "Messages"]
              : undefined
        }
      />

      {/* Content based on active tab */}
      <View
        style={[
          styles.content,
          {
            paddingTop: getContentPaddingTop(),
          },
        ]}
      >
        {currentActiveTab === "discover"
          ? renderForYouContent()
          : currentActiveTab === "happening"
            ? renderSurfContent()
            : currentActiveTab === "inbox"
              ? renderInboxContent()
              : // Default to discover content if no valid tab is selected
                renderForYouContent()}
      </View>

      {/* Floating New Crew Button (only on Crews sub-tab) */}
      <FloatingActionButton
        onPress={handleCreateCrewPress}
        visible={currentActiveTab === "happening" && currentActiveSubTab === "Crews"}
        icon={<Ionicons name="people" size={20} color="#FFFFFF" />}
        label="New Crew"
      />

      {/* Create Crew Modal/Page */}
      {showCreateCrew && (
        <CreateCrew
          visible={showCreateCrew}
          onClose={handleCreateCrewClose}
          navigation={navigation}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    // Allow content to extend to full screen edges including behind status bar
    paddingTop: 0,
  },
  content: {
    flex: 1,
  },
  tabContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    marginBottom: 16,
    color: "#fff",
    textAlign: "center",
    fontFamily: getFont("bold"),
  },
  subtitle: {
    fontSize: 18,
    color: "#f0f0f0",
    textAlign: "center",
    lineHeight: 24,
    fontFamily: getFont("regular"),
  },
  contentText: {
    fontSize: 16,
    color: "#f0f0f0",
    textAlign: "center",
    lineHeight: 24,
    fontFamily: getFont("regular"),
  },
});

export default SocialScreen;
