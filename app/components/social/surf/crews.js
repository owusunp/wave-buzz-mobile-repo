import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Platform,
  Dimensions,
} from "react-native";
import { getFont } from "../../FontProvider";
import apiService from "../../../../utilities/apiService";
import CrewCard from "./crewCard";
import { Ionicons } from "@expo/vector-icons";
import { TextInput, TouchableOpacity } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import metrics from "../../../utilities/metrics";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const Crews = ({ navigation, onCrewPress }) => {
  const [crews, setCrews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [backgroundRefreshing, setBackgroundRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const searchTimeoutRef = React.useRef(null);

  const insets = useSafeAreaInsets();

  // Calculate dynamic search margin for Android
  const getSearchMarginTop = () => {
    // Add extra spacing to account for sub-tabs (Friends, Crews, Suggested)
    const baseMargin = metrics.getSearchMarginTop();
    const subTabSpacing = metrics.getDynamicSpacing(40); // Extra space for sub-tabs
    return baseMargin + subTabSpacing;
  };

  // Padding for FlatList (match friends.js)
  const crewsListContentPadding = {
    paddingVertical: 8,
    paddingHorizontal: 10,
    paddingBottom: 100,
  };

  // Cache keys
  const CACHE_KEY = "crews_list_cache";
  const CACHE_TIMESTAMP_KEY = "crews_list_timestamp";
  const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  // Cache helpers
  const saveToCache = async (data) => {
    try {
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(data));
      await AsyncStorage.setItem(CACHE_TIMESTAMP_KEY, Date.now().toString());
    } catch (error) {
      console.error("Failed to save to cache:", error);
    }
  };

  const loadFromCache = async () => {
    try {
      const cachedData = await AsyncStorage.getItem(CACHE_KEY);
      const timestamp = await AsyncStorage.getItem(CACHE_TIMESTAMP_KEY);
      if (cachedData && timestamp) {
        const age = Date.now() - parseInt(timestamp);
        if (age < CACHE_DURATION) {
          return JSON.parse(cachedData);
        }
      }
      return null;
    } catch (error) {
      console.error("Failed to load from cache:", error);
      return null;
    }
  };

  const clearCache = async () => {
    try {
      await AsyncStorage.removeItem(CACHE_KEY);
      await AsyncStorage.removeItem(CACHE_TIMESTAMP_KEY);
    } catch (error) {
      console.error("Failed to clear cache:", error);
    }
  };

  const fetchCrews = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      // Try to load from cache first (only for initial load, not refresh)
      if (!isRefresh) {
        const cachedData = await loadFromCache();
        if (cachedData) {
          setCrews(cachedData);
          setLoading(false);

          // Refresh in background if cache is stale
          const timestamp = await AsyncStorage.getItem(CACHE_TIMESTAMP_KEY);
          if (timestamp) {
            const age = Date.now() - parseInt(timestamp);
            if (age >= CACHE_DURATION) {
              refreshInBackground();
            }
          }
          return;
        }
      }

      // Fetch fresh data
      const data = await apiService.social.getUserCrews();
      const crewsList = data.crews || [];
      setCrews(crewsList);

      // Save to cache on successful fetch
      await saveToCache(crewsList);
    } catch (err) {
      setError("Failed to load crews.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const refreshInBackground = async () => {
    try {
      setBackgroundRefreshing(true);
      const data = await apiService.social.getUserCrews();
      const crewsList = data.crews || [];
      setCrews(crewsList);
      await saveToCache(crewsList);
    } catch (err) {
      console.error("Background refresh failed:", err);
    } finally {
      setBackgroundRefreshing(false);
    }
  };

  const refreshCrewsList = async () => {
    await fetchCrews(true);
  };

  useEffect(() => {
    fetchCrews();
  }, [fetchCrews]);

  // Debounced search
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    if (searchQuery.trim().length >= 2) {
      searchTimeoutRef.current = setTimeout(() => {
        performSearch();
      }, 300);
    } else {
      setSearchResults([]);
      setSearchError(null);
    }
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);

  const performSearch = async () => {
    try {
      setSearchLoading(true);
      setSearchError(null);
      const results = await apiService.social.search(searchQuery);
      setSearchResults(results.crews || []);
    } catch (err) {
      console.error("Search error:", err);
      setSearchError("Failed to perform search.");
    } finally {
      setSearchLoading(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchCrews();
  };

  const handleCrewPress = (crew) => {
    console.log("🔧 handleCrewPress called with crew:", crew);

    // Handle field mapping for search results vs regular crew list
    const crewId = crew.crewId || crew.crew_id;

    console.log("🔧 Using crewId:", crewId);

    if (onCrewPress) {
      onCrewPress(crew);
    } else if (navigation && navigation.navigate) {
      navigation.navigate("CrewDetails", { crewId: crewId });
    }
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
          placeholder="Search crews..."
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

  const renderCrewItem = ({ item }) => (
    <CrewCard crew={item} onPress={handleCrewPress} />
  );

  const isSearching = searchQuery.trim().length >= 2;

  const renderSearchContent = () => {
    if (searchLoading) {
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
    if (searchError) {
      return (
        <View style={styles.centered}>
          <Ionicons name="alert-circle" size={60} color="#FF6B6B" />
          <Text style={[styles.errorText, { fontFamily: getFont("regular") }]}>
            {searchError}
          </Text>
        </View>
      );
    }
    if (!searchResults.length) {
      return (
        <View style={styles.centered}>
          <Ionicons name="search-outline" size={60} color="#8E8E93" />
          <Text style={[styles.emptyText, { fontFamily: getFont("regular") }]}>
            No crews found for "{searchQuery}"
          </Text>
        </View>
      );
    }
    return (
      <FlatList
        data={searchResults}
        keyExtractor={(item) => item.crew_id || item.crewId}
        renderItem={renderCrewItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    );
  };

  if (loading && !isSearching) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={styles.loadingText}>Loading crews...</Text>
      </View>
    );
  }

  if (error && !isSearching) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <Text style={styles.retryText} onPress={handleRefresh}>
          Tap to retry
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {renderSearchBar()}
      {isSearching ? (
        renderSearchContent()
      ) : (
        <View style={{ flex: 1 }}>
          {/* Background refresh indicator */}
          {backgroundRefreshing && (
            <View style={styles.backgroundRefreshIndicator}>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.backgroundRefreshText}>
                Updating crews list...
              </Text>
            </View>
          )}
          <FlatList
            data={crews}
            keyExtractor={(item) => item.crewId}
            renderItem={({ item }) => (
              <CrewCard crew={item} onPress={handleCrewPress} />
            )}
            contentContainerStyle={crewsListContentPadding}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refreshCrewsList}
                tintColor="#fff"
                colors={["#fff"]}
              />
            }
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  loadingText: {
    marginTop: 16,
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("regular"),
  },
  errorText: {
    color: "#ff3b30",
    fontSize: 16,
    fontFamily: getFont("bold"),
    marginBottom: 8,
    textAlign: "center",
  },
  retryText: {
    color: "#007AFF",
    fontSize: 16,
    fontFamily: getFont("semibold"),
    marginTop: 8,
    textDecorationLine: "underline",
  },
  emptyText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("regular"),
    opacity: 0.7,
    textAlign: "center",
  },
  listContent: {
    padding: 16,
    paddingTop: 24,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    // marginTop will be applied dynamically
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

  backgroundRefreshIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 20,
  },
  backgroundRefreshText: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.8)",
    marginLeft: 8,
    fontFamily: getFont("regular"),
  },
});

export default Crews;
