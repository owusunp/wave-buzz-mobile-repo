import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Platform,
  TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import FontAwesome6 from "@expo/vector-icons/FontAwesome6";
import { getFont } from "../FontProvider";
import SearchEventsPopup from "../../popups/searchEvents";
import CheckoutPopup from "../../popups/details/CheckoutPopup";
import { useCart } from "../../../utilities/cartContext";
import apiService from "../../../utilities/apiService";
import metrics from "../../utilities/metrics";

export default function HomeScreenNav({
  activeTab,
  onTabPress,
  searchValue,
  onSearchChange,
  navigation,
  hasCollege, // <-- add this prop
}) {
  const insets = useSafeAreaInsets();
  const [showSearchPopup, setShowSearchPopup] = useState(false);
  const [showCartPopup, setShowCartPopup] = useState(false);
  const [userCollege, setUserCollege] = useState(null);
  const [isLoadingCollege, setIsLoadingCollege] = useState(true);
  const searchInputRef = useRef(null);
  const { getCartItemCount } = useCart();

  // Fetch user's college information on component mount
  useEffect(() => {
    if (!hasCollege) {
      setUserCollege(null);
      setIsLoadingCollege(false);
      return;
    }
    const fetchUserCollege = async () => {
      try {
        setIsLoadingCollege(true);
        const collegeData = await apiService.account.getUserColleges();
        // Check if the response has collegeId (user is in a college)
        if (collegeData && collegeData.collegeId) {
          setUserCollege(collegeData);
        } else {
          setUserCollege(null);
        }
      } catch (error) {
        console.error("Error fetching user college:", error);
        setUserCollege(null);
      } finally {
        setIsLoadingCollege(false);
      }
    };

    fetchUserCollege();
  }, [hasCollege]);

  // Define all possible tabs
  const allTabs = [
    {
      id: "discover",
      label: "For You",
      iconType: "ionicon",
      icon: "compass",
      iconOutline: "compass-outline",
    },
    {
      id: "campusEvents",
      label: "Campus",
      iconType: "ionicon",
      icon: "school-outline",
      iconOutline: "school-outline",
    },
    {
      id: "suggested",
      label: "Suggested",
      iconType: "ionicon",
      icon: "sparkles",
      iconOutline: "sparkles-outline",
    },
  ];

  // Filter tabs based on user's college membership
  // Use a stable reference to prevent unnecessary re-renders
  const tabs = useMemo(() => {
    return allTabs.filter((tab) => {
      // Always show "For You" and "Suggested" tabs
      if (tab.id === "discover" || tab.id === "suggested") {
        return true;
      }
      // Only show "Campus" tab if user is in a college
      if (tab.id === "campusEvents") {
        return userCollege && userCollege.collegeId;
      }
      return true;
    });
  }, [userCollege]);

  // Handle tab press with validation
  const handleTabPress = (tabId) => {
    // If campus tab is not available and user tries to access it, do nothing
    if (tabId === "campusEvents" && (!userCollege || !userCollege.collegeId)) {
      return;
    }
    onTabPress(tabId);
  };

  // If user is not in a college and the active tab is "campusEvents", switch to "discover"
  useEffect(() => {
    if (
      !isLoadingCollege &&
      activeTab === "campusEvents" &&
      (!userCollege || !userCollege.collegeId)
    ) {
      onTabPress("discover");
    }
  }, [isLoadingCollege, userCollege, activeTab, onTabPress]);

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

  const handleSearchPress = () => {
    setShowSearchPopup(true);
  };

  const handleSearchPopupClose = () => {
    setShowSearchPopup(false);
    // Blur the search input to remove focus
    if (searchInputRef.current) {
      searchInputRef.current.blur();
    }
    // Clear the search value
    onSearchChange("");
  };

  const handleFilterPress = () => {
    // Open search popup with filter focus
    setShowSearchPopup(true);
  };

  const handleCartPress = () => {
    setShowCartPopup(true);
  };

  const handleCloseCartPopup = () => {
    setShowCartPopup(false);
  };

  // Get responsive font size for tab labels
  const getTabLabelFontSize = () => {
    if (metrics.isSmallScreen) {
      return metrics.getFontSize(13); // Smaller font for small screens
    } else if (metrics.isMediumScreen) {
      return metrics.getFontSize(14); // Medium font for medium screens
    } else {
      return metrics.getFontSize(15); // Larger font for large screens
    }
  };

  // Get responsive font size for search input
  const getSearchInputFontSize = () => {
    if (metrics.isSmallScreen) {
      return metrics.getFontSize(14);
    } else if (metrics.isMediumScreen) {
      return metrics.getFontSize(15);
    } else {
      return metrics.getFontSize(16);
    }
  };

  return (
    <>
      <View style={styles.wrapper}>
        {/* Search Input - Independent */}

        {/* Navigation Tabs Container */}
        <View style={styles.container}>
          <View style={styles.navbar}>
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  style={styles.tab}
                  onPress={() => handleTabPress(tab.id)}
                  activeOpacity={0.7}
                  disabled={isLoadingCollege}
                >
                  <View style={styles.tabContent}>
                    <Text
                      style={[
                        styles.tabLabel,
                        {
                          color: isActive ? "#FFF" : "#8E8E93",
                          fontWeight: isActive ? "600" : "400",
                          opacity: isLoadingCollege ? 0.5 : 1,
                          fontSize: getTabLabelFontSize(),
                        },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit={true}
                      minimumFontScale={0.8}
                    >
                      {tab.label}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Search Input Container */}
        <View style={styles.searchInputContainer}>
          <Ionicons
            name="search"
            size={20}
            color="#fff"
            style={styles.searchIcon}
          />
          <TextInput
            ref={searchInputRef}
            style={[
              styles.searchInput,
              {
                fontSize: getSearchInputFontSize(),
              },
            ]}
            placeholder="Search experiences..."
            placeholderTextColor="#fff"
            value={searchValue}
            onChangeText={onSearchChange}
            onFocus={handleSearchPress}
            returnKeyType="search"
          />
        </View>
      </View>

      {/* Standalone Cart Button - Top Right Corner */}
      <TouchableOpacity
        style={styles.standaloneCartButton}
        onPress={handleCartPress}
        activeOpacity={0.8}
      >
        <View style={styles.cartIconContainer}>
          <Ionicons name="cart-outline" size={24} color="#fff" />
          {getCartItemCount() > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>
                {getCartItemCount() > 99 ? "99+" : getCartItemCount()}
              </Text>
            </View>
          )}
        </View>
      </TouchableOpacity>

      {/* Search Popup */}
      <SearchEventsPopup
        visible={showSearchPopup}
        onClose={handleSearchPopupClose}
        onSelectEvent={(event) => {
          // Navigate to event details page
          if (navigation && event.eventId) {
            navigation.navigate("EventDetails", {
              eventId: event.eventId,
              // No eventIndex for search results - user will return to main list
            });
          }
          console.log("Selected event:", event);
        }}
        searchValue={searchValue}
        onSearchChange={onSearchChange}
      />

      {/* Cart Popup */}
      <CheckoutPopup
        visible={showCartPopup}
        onClose={handleCloseCartPopup}
        navigation={navigation}
      />
    </>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    top: Platform.OS === "android" ? 35 : 60, // Use fixed values instead of dynamic calculations
    left: 20,
    right: 20,
    zIndex: 1000, // Higher than popup z-index (999)
    alignItems: "center",
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.8)", // More opaque to stand out above popup
    borderWidth: 1,
    borderColor: "rgba(80, 80, 80, 0.12)",
    borderRadius: 40,
    paddingHorizontal: 16,
    width: "100%",
    paddingVertical: Platform.OS === "android" ? 18 : 18, // Use consistent values
    marginTop: Platform.OS === "android" ? 2 : 0, // Reduced from 5 to 2
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: "#FFF",
    fontFamily: getFont("regular"),
    paddingVertical: 4,
    opacity: 0.9,
  },
  filterButton: {
    marginLeft: 8,
    padding: 4,
  },
  standaloneCartButton: {
    position: "absolute",
    top:
      Platform.OS === "android"
        ? metrics.getNavigationTopPosition() + metrics.getDynamicSpacing(2)
        : 60,
    right: 20,
    zIndex: 1001, // Higher than wrapper to ensure it's on top
    backgroundColor: "transparent",
    borderRadius: 25,
    width: 50,
    height: 50,
    justifyContent: "center",
    alignItems: "center",
  },
  cartIconContainer: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  cartBadge: {
    position: "absolute",
    top: -8,
    right: -8,
    backgroundColor: "#FF3B30",
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#000",
  },
  cartBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  container: {
    backdropFilter: "blur(10px)",
    borderBottomWidth: 0,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderRadius: 40,
    ...Platform.select({
      ios: {
        width: "80%",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: {
        width: "100%",
        elevation: 12,
      },
    }),
  },
  navbar: {
    flexDirection: "row",
    paddingTop: Platform.OS === "android" ? metrics.getDynamicSpacing(4) : 4, // Reduced from 8 to 6
    paddingBottom: Platform.OS === "android" ? metrics.getDynamicSpacing(4) : 4, // Reduced from 16 to 8
    paddingHorizontal:
      Platform.OS === "android" ? metrics.getDynamicSpacing(40) : 20,
    width: "100%",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    minHeight: 40, // Ensure minimum height for touch targets
  },
  tabContent: {
    alignItems: "center",
    paddingVertical: 4,
    width: "100%", // Ensure full width for text
  },
  tabLabel: {
    marginTop: 4,
    fontFamily: getFont("bold"),
    textAlign: "center", // Ensure text is centered
    width: "100%", // Ensure text takes full width
  },
});
