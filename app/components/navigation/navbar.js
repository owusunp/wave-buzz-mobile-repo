import React from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { getFont } from "../FontProvider";

export default function Navbar({ activeTab, onTabPress }) {
  const insets = useSafeAreaInsets();

  const tabs = [
    {
      id: "home",
      label: "Explore",
      iconType: "ionicon",
      icon: "radio",
      iconOutline: "radio",
    },
    {
      id: "social",
      label: "Social",
      iconType: "fontawesome",
      icon: "heartbeat",
      iconOutline: "heartbeat",
    },
    {
      id: "profile",
      label: "Profile",
      iconType: "ionicon",
      icon: "person-circle-outline",
      iconOutline: "person-circle-outline",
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

  return (
    <View style={[styles.container, { bottom: insets.bottom + 10 }]}>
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
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 20,
    right: 20,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    backdropFilter: "blur(10px)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 45,
    zIndex: 1000,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: {
          width: 0,
          height: 3,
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
});
