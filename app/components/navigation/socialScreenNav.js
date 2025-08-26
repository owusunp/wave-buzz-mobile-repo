import React from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Platform,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { getFont } from "../FontProvider";
import Svg, { Path } from "react-native-svg";

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get("window");

export default function SocialScreenNav({
  activeTab,
  onTabPress,
  activeSubTab,
  onSubTabPress,
}) {
  const insets = useSafeAreaInsets();

  // Calculate dynamic positioning based on screen size and safe area
  const getTopPosition = () => {
    if (Platform.OS === "android") {
      // Use safe area top + dynamic offset based on screen height
      const baseOffset = SCREEN_HEIGHT < 700 ? 15 : 25;
      return insets.top + baseOffset;
    }
    // For iOS, position navigation below status bar (safe area)
    return insets.top + 10;
  };

  const tabs = [
    {
      id: "discover",
      label: "For You",
      iconType: "ionicon",
      icon: "compass",
      iconOutline: "compass-outline",
    },
    {
      id: "happening",
      label: "Surf",
      iconType: "fontawesome",
      icon: "podcast",
      iconOutline: "podcast",
    },
    {
      id: "inbox",
      label: "Inbox",
      iconType: "ionicon",
      icon: "albums",
      iconOutline: "albums",
    },
  ];

  const surfSubTabs = [
    {
      id: "Friends",
      label: "Friends",
    },
    {
      id: "Crews",
      label: "Crews",
    },
    {
      id: "Suggested",
      label: "Suggested",
    },
  ];

  const inboxSubTabs = [
    {
      id: "Requests",
      label: "Requests",
    },
    {
      id: "Messages",
      label: "Messages",
    },
  ];

  const renderIcon = (tab, isActive) => {
    if (tab.iconType === "fontawesome") {
      return (
        <FontAwesome
          name={isActive ? tab.icon : tab.iconOutline}
          size={24}
          color={isActive ? "#FFF" : "#8E8E93"}
        />
      );
    } else {
      return (
        <Ionicons
          name={isActive ? tab.icon : tab.iconOutline}
          size={24}
          color={isActive ? "#FFF" : "#8E8E93"}
        />
      );
    }
  };

  const showSubTabs = activeTab === "happening" || activeTab === "inbox";

  return (
    <View style={[styles.wrapper, { top: getTopPosition() }]}>
      {/* Main Navigation */}
      <View style={styles.container}>
        <View style={styles.navbar}>
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={styles.tab}
                onPress={() => onTabPress(tab.id)}
                activeOpacity={0.7}
              >
                <View style={styles.tabContent}>
                  {renderIcon(tab, isActive)}
                  <Text
                    style={[
                      styles.tabLabel,
                      {
                        color: isActive ? "#FFF" : "#8E8E93",
                        fontWeight: isActive ? "600" : "400",
                      },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Sub Navigation - Only show when Surf tab or Inbox tab is active */}
      {showSubTabs && (
        <View style={styles.subNavWrapper}>
          {(activeTab === "happening" ? surfSubTabs : inboxSubTabs).map(
            (subTab) => {
              const isActive = activeSubTab === subTab.id;
              return (
                <TouchableOpacity
                  key={subTab.id}
                  style={[
                    styles.subTabContainer,
                    isActive && styles.subTabActive,
                  ]}
                  onPress={() => onSubTabPress && onSubTabPress(subTab.id)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.subTabLabel,
                      {
                        color: isActive ? "#FFF" : "#8E8E93",
                        fontWeight: isActive ? "600" : "400",
                      },
                    ]}
                  >
                    {subTab.label}
                  </Text>
                </TouchableOpacity>
              );
            },
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 20,
    right: 20,
    zIndex: 1000,
  },
  container: {
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    backdropFilter: "blur(10px)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 45,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: {
          width: 0,
          height: 4,
        },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  navbar: {
    flexDirection: "row",
    paddingTop: 12,
    paddingBottom: 8,
    paddingHorizontal: 20,
  },
  tab: {
    flex: 1,
    alignItems: "center",
  },
  tabContent: {
    alignItems: "center",
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 12,
    marginTop: 4,
    fontFamily: getFont("regular"),
  },
  subNavWrapper: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    gap: 8,
    paddingBottom: Platform.OS === "android" ? 40 : 0,
  },
  subTabContainer: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    backdropFilter: "blur(10px)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 25,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: {
          width: 0,
          height: 2,
        },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  subTabActive: {
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  subTabLabel: {
    fontSize: 14,
    fontFamily: getFont("regular"),
  },
});
