import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  Image,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Platform,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import apiService from "../../../../utilities/apiService";
import { getFont } from "../../FontProvider";
import ProfilePopup from "../../../popups/profile/profile";
import metrics from "../../../utilities/metrics";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const SurfSearch = ({ navigation }) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState({
    users: [],
    crews: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [profilePopupVisible, setProfilePopupVisible] = useState(false);
  const [selectedUsername, setSelectedUsername] = useState("");
  const searchTimeoutRef = useRef(null);

  // Calculate dynamic search margin for Android
  const getSearchMarginTop = () => {
    // Add extra spacing to account for sub-tabs (Friends, Crews, Suggested)
    const baseMargin = metrics.getSearchMarginTop();
    const subTabSpacing = metrics.getDynamicSpacing(60); // Extra space for sub-tabs
    return baseMargin + subTabSpacing;
  };

  // Debounced search function
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (searchQuery.trim().length >= 2) {
      searchTimeoutRef.current = setTimeout(() => {
        performSearch();
      }, 300); // 300ms delay
    } else {
      setSearchResults({ users: [], crews: [] });
    }

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);

  const performSearch = async () => {
    try {
      setLoading(true);
      setError(null);
      const results = await apiService.social.search(searchQuery);
      setSearchResults(results);
    } catch (err) {
      console.error("Search error:", err);
      setError("Failed to perform search.");
    } finally {
      setLoading(false);
    }
  };

  const handleUserPress = (username) => {
    setSelectedUsername(username);
    setProfilePopupVisible(true);
  };

  const handleCloseProfile = () => {
    setProfilePopupVisible(false);
    setSelectedUsername("");
  };

  const renderSearchBar = () => (
    <View style={[styles.searchContainer, { marginTop: getSearchMarginTop() }]}>
      <View style={styles.searchBar}>
        <Ionicons
          name="search"
          size={20}
          color="#8E8E93"
          style={styles.searchIcon}
        />
        <TextInput
          style={[styles.searchInput, { fontFamily: getFont("regular") }]}
          placeholder="Search users and crews..."
          placeholderTextColor="#8E8E93"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearchQuery("")}
            style={styles.clearButton}
          >
            <Ionicons name="close-circle" size={20} color="#8E8E93" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderUserItem = ({ item }) => (
    <TouchableOpacity
      style={styles.userItem}
      onPress={() => handleUserPress(item.username)}
      activeOpacity={0.7}
    >
      <Image
        source={{
          uri: item.profile_photo || "https://via.placeholder.com/80",
        }}
        style={styles.avatar}
      />
      <View style={styles.infoContainer}>
        <Text style={[styles.fullName, { fontFamily: getFont("semibold") }]}>
          {item.first_name} {item.last_name}
        </Text>
        <Text style={[styles.username, { fontFamily: getFont("regular") }]}>
          {item.username}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const handleCrewPress = (crew) => {
    if (navigation && navigation.navigate) {
      navigation.navigate("CrewDetails", { crewId: crew.crewId });
    }
  };

  const renderCrewItem = ({ item }) => (
    <TouchableOpacity
      style={styles.crewItem}
      onPress={() => handleCrewPress(item)}
      activeOpacity={0.7}
    >
      <View style={styles.crewIcon}>
        <Ionicons name="people" size={24} color="#FFFFFF" />
      </View>
      <View style={styles.infoContainer}>
        <Text style={[styles.crewName, { fontFamily: getFont("semibold") }]}>
          {item.name}
        </Text>
        <Text style={[styles.crewLabel, { fontFamily: getFont("regular") }]}>
          Crew
        </Text>
      </View>
    </TouchableOpacity>
  );

  const renderSection = (title, data, renderItem, keyExtractor) => {
    if (!data || data.length === 0) return null;

    return (
      <View style={styles.section}>
        <FlatList
          data={data}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalList}
        />
      </View>
    );
  };

  const renderContent = () => {
    if (searchQuery.trim().length < 2) {
      return (
        <View style={styles.centered}>
          <Ionicons name="search" size={60} color="#8E8E93" />
          <Text style={[styles.emptyText, { fontFamily: getFont("regular") }]}>
            Start typing to search for users and crews
          </Text>
        </View>
      );
    }

    if (loading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text
            style={[styles.loadingText, { fontFamily: getFont("regular") }]}
          >
            Searching...
          </Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.centered}>
          <Ionicons name="alert-circle" size={60} color="#FF6B6B" />
          <Text style={[styles.errorText, { fontFamily: getFont("regular") }]}>
            {error}
          </Text>
        </View>
      );
    }

    const hasResults =
      searchResults.users.length > 0 || searchResults.crews.length > 0;

    if (!hasResults) {
      return (
        <View style={styles.centered}>
          <Ionicons name="search-outline" size={60} color="#8E8E93" />
          <Text style={[styles.emptyText, { fontFamily: getFont("regular") }]}>
            No results found for "{searchQuery}"
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.resultsContainer}>
        {renderSection(
          searchResults.users,
          renderUserItem,
          (item) => item.user_id,
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {renderSearchBar()}
      {renderContent()}

      <ProfilePopup
        visible={profilePopupVisible}
        onClose={handleCloseProfile}
        username={selectedUsername}
        navigation={navigation}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 100,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    borderRadius: 30,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0)",
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 16,
    paddingVertical: 8,
  },
  clearButton: {
    marginLeft: 8,
    padding: 4,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorText: {
    color: "#FF6B6B",
    fontSize: 16,
    textAlign: "center",
    marginTop: 12,
  },
  emptyText: {
    color: "#8E8E93",
    fontSize: 16,
    textAlign: "center",
    marginTop: 12,
  },
  loadingText: {
    color: "#8E8E93",
    fontSize: 16,
    textAlign: "center",
    marginTop: 12,
  },
  resultsContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 12,
  },
  horizontalList: {
    paddingHorizontal: 4,
  },
  userItem: {
    width: 120,
    alignItems: "center",
    marginHorizontal: 6,
  },
  crewItem: {
    width: 120,
    alignItems: "center",
    marginHorizontal: 6,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: 8,
  },
  crewIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  infoContainer: {
    alignItems: "center",
    width: "100%",
  },
  username: {
    fontSize: 12,
    color: "#8E8E93",
    textAlign: "center",
  },
  fullName: {
    fontWeight: "bold",
    fontSize: 14,
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: 2,
  },
  crewName: {
    fontWeight: "bold",
    fontSize: 14,
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: 2,
  },
  crewLabel: {
    fontSize: 12,
    color: "#8E8E93",
    textAlign: "center",
  },
});

export default SurfSearch;
