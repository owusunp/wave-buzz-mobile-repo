import React, { useEffect, useState } from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Platform } from "react-native";
import HomeScreenRouter from "../screens/HomeScreenRouter";
import SocialScreen from "../screens/SocialScreen";
import ProfileScreen from "../screens/profile/ProfileScreen";
import apiService from "../../utilities/apiService";

const Tab = createBottomTabNavigator();

export default function Tabs() {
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
          screen: "Tabs",
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };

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
      "Tabs Navigator Mount",
      "previous_screen",
      "Tabs",
      {},
      profileData,
    );
  }, []);

  const createScreenOptions = (tabName) => ({
    tabBarActiveTintColor: "#007AFF",
    tabBarInactiveTintColor: "gray",
    headerStyle: {
      backgroundColor: "#f8f8f8",
    },
    headerTintColor: "#000",
    headerTitleStyle: {
      fontWeight: "bold",
    },
  });

  const handleTabPress = (tabName, navigation) => {
    sendTrace(
      "navigation",
      "Bottom Tab Press",
      "current_tab",
      tabName,
      {
        tab_name: tabName,
      },
      profileData,
    );
  };

  return (
    <Tab.Navigator
      screenOptions={createScreenOptions}
      screenListeners={({ navigation }) => ({
        tabPress: (e) => {
          const routeName = e.target?.split("-")[0] || "unknown";
          handleTabPress(routeName, navigation);
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreenRouter}
        options={{
          tabBarLabel: "Home",
          headerTitle: "Home",
        }}
      />
      <Tab.Screen
        name="Social"
        component={SocialScreen}
        options={{
          tabBarLabel: "Social",
          headerTitle: "Social",
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: "Profile",
          headerTitle: "Profile",
        }}
      />
    </Tab.Navigator>
  );
}
