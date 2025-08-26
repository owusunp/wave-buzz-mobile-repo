import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { getFont } from "../components/FontProvider";
import { useAlert } from "../components/alerts";
import apiService from "../../utilities/apiService";
import Event from "../components/explore/event";
import HomeScreenNav from "../components/navigation/homeScreenNav";
import { useQuery } from "@tanstack/react-query";
const { height: SCREEN_HEIGHT } = Dimensions.get("window");

// AsyncStorage keys for persistent data
const STORAGE_KEYS = {
  EVENTS: 'homescreen_events',
  PROFILE: 'homescreen_profile',
  SUGGESTED_EVENTS: 'homescreen_suggested_events',
  CAMPUS_EVENTS: 'homescreen_campus_events',
  PAGINATION: 'homescreen_pagination',
  LAST_UPDATED: 'homescreen_last_updated',
  CURRENT_INDEX: 'homescreen_current_index' // NEW: Store scroll position
};

// Helper functions for AsyncStorage
const storeData = async (key, data) => {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.warn('Failed to store data:', error);
  }
};

const getData = async (key) => {
  try {
    const data = await AsyncStorage.getItem(key);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.warn('Failed to get data:', error);
    return null;
  }
};

const NonVerifiedHomeScreen = React.memo(function NonVerifiedHomeScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { showError } = useAlert();
  const [events, setEvents] = useState([]);
  const [suggestedEvents, setSuggestedEvents] = useState([]);
  const [campusEvents, setCampusEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [suggestedLoading, setSuggestedLoading] = useState(false);
  const [campusLoading, setCampusLoading] = useState(false);
  const [error, setError] = useState(null);
  const [suggestedError, setSuggestedError] = useState(null);
  const [campusError, setCampusError] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [suggestedRefreshing, setSuggestedRefreshing] = useState(false);
  const [campusRefreshing, setCampusRefreshing] = useState(false);
  // NON-VERIFIED USER: Always default to "suggested" tab (For You)
  const [activeTab, setActiveTab] = useState("suggested");
  const [searchValue, setSearchValue] = useState("");
  const [profileData, setProfileData] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [dataInitialized, setDataInitialized] = useState(false);

  // Pagination state
  const [pagination, setPagination] = useState({
    offset: 0,
    limit: 10,
    total_count: 0,
    has_more: true,
    loading_more: false,
  });

  // Separate references for each tab's FlatList to prevent conflicts
  const discoverFlatListRef = useRef(null);
  const suggestedFlatListRef = useRef(null);
  const campusFlatListRef = useRef(null);
  const isLoadingMore = useRef(false);
  
  // NEW: Enhanced scroll position management
  const lastScrollPosition = useRef(0);
  const isRestoringPosition = useRef(false);
  const hasRestoredPosition = useRef(false);
  const shouldPreventScrollUpdate = useRef(false);

  // Add refs to track component state and prevent unnecessary re-rendering
  const hasLoadedInitialData = useRef(false);
  const hasInitializedFromStorage = useRef(false);
  const isComponentMounted = useRef(true);

  // NEW: Effect to handle scroll position restoration when returning from EventDetails
  useEffect(() => {
    const restoreScrollPosition = async () => {
      // Only restore if we have savedEventIndex from navigation, haven't restored yet, and on discover tab
      if (navigation.savedEventIndex !== undefined && 
          navigation.savedEventIndex >= 0 && 
          !hasRestoredPosition.current &&
          events.length > 0 &&
          activeTab === "discover" &&
          discoverFlatListRef.current) {
        
        console.log('🔄 Attempting to restore scroll position to index:', navigation.savedEventIndex, 'events.length:', events.length, 'activeTab:', activeTab);
        
        hasRestoredPosition.current = true;
        isRestoringPosition.current = true;
        shouldPreventScrollUpdate.current = true;
        
        // Use a small delay to ensure FlatList is fully rendered
        setTimeout(() => {
          try {
            if (discoverFlatListRef.current && navigation.savedEventIndex < events.length) {
              discoverFlatListRef.current.scrollToIndex({
                index: navigation.savedEventIndex,
                animated: false, // No animation to prevent flash
                viewPosition: 0
              });
              
              // Update current index without triggering side effects
              setCurrentIndex(navigation.savedEventIndex);
              
              console.log('✅ Successfully restored scroll position to index:', navigation.savedEventIndex, 'currentIndex updated to:', navigation.savedEventIndex);
            }
          } catch (error) {
            console.warn('⚠️ Failed to restore scroll position:', error);
            // Fallback: try scrollToOffset
            if (discoverFlatListRef.current) {
              discoverFlatListRef.current.scrollToOffset({
                offset: navigation.savedEventIndex * SCREEN_HEIGHT,
                animated: false
              });
            }
          } finally {
            // Reset flags after restoration attempt
            setTimeout(() => {
              isRestoringPosition.current = false;
              shouldPreventScrollUpdate.current = false;
            }, 100);
          }
        }, 50);
      }
    };

    // Only restore if we have events and haven't restored yet
    if (events.length > 0 && navigation && navigation.savedEventIndex !== undefined && navigation.savedEventIndex >= 0) {
      console.log('📋 Conditions check - events:', events.length, 'savedIndex:', navigation.savedEventIndex, 'activeTab:', activeTab, 'hasRestored:', hasRestoredPosition.current);
      restoreScrollPosition();
    } else {
      console.log('❌ Scroll restoration conditions not met:', {
        eventsLength: events.length,
        hasSavedIndex: !!(navigation && navigation.savedEventIndex !== undefined && navigation.savedEventIndex >= 0),
        savedIndex: navigation?.savedEventIndex,
        activeTab: activeTab
      });
    }
  }, [events.length, navigation.savedEventIndex, activeTab]);

  // NEW: Store current scroll position when navigating away
  useEffect(() => {
    const storeCurrentPosition = async () => {
      if (currentIndex >= 0 && !isRestoringPosition.current) {
        await storeData(STORAGE_KEYS.CURRENT_INDEX, currentIndex);
      }
    };

    // Debounce storing position
    const timeoutId = setTimeout(storeCurrentPosition, 500);
    return () => clearTimeout(timeoutId);
  }, [currentIndex]);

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
          screen: "NonVerifiedHomeScreen",
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };

  // Load events with direct API call (no caching)
  const loadEvents = async (isRefresh = false) => {
    const startTime = Date.now();
    await sendTrace(
      "performance",
      "Fetch Events Start",
      "NonVerifiedHomeScreen",
      "NonVerifiedHomeScreen",
      {
        is_refresh: isRefresh,
        events_count: events.length,
      },
      profileData,
    );

    try {
      if (events.length === 0 && !hasLoadedInitialData.current && !dataInitialized) {
        setLoading(true);
      } else if (isRefresh) {
        setLoading(true);
      }
      setError(null);

      const offset = isRefresh ? 0 : pagination.offset;
      const limit = pagination.limit;

      const response = await apiService.explore.exploreEvents(offset, limit);
      const eventsList = response.events || [];
      const paginationData = response.pagination || {};

      setPagination({
        offset: paginationData.offset || 0,
        limit: paginationData.limit || 10,
        total_count: paginationData.total_count || 0,
        has_more: paginationData.has_more || false,
        loading_more: false,
      });

      if (isRefresh || events.length === 0) {
        setEvents(eventsList);
        await storeData(STORAGE_KEYS.EVENTS, eventsList);
        await storeData(STORAGE_KEYS.PAGINATION, paginationData);
        await storeData(STORAGE_KEYS.LAST_UPDATED, Date.now());
        
        // Reset scroll position for refresh
        if (isRefresh) {
          hasRestoredPosition.current = false;
          setCurrentIndex(0);
          if (discoverFlatListRef.current) {
            discoverFlatListRef.current.scrollToIndex({ index: 0, animated: false });
          }
        }
      }

      await sendTrace(
        "performance",
        "Fetch Events Success",
        "NonVerifiedHomeScreen",
        "NonVerifiedHomeScreen",
        {
          is_refresh: isRefresh,
          events_loaded: eventsList.length,
          latency_ms: Date.now() - startTime,
          total_events: paginationData.total_count || 0,
          has_more: paginationData.has_more || false,
        },
        profileData,
      );
    } catch (err) {
      console.error("Error loading events:", err);
      const errorMessage = err.response?.data?.error || "Failed to load events";
      setError(errorMessage);
      showError("Error", errorMessage);

      await sendTrace(
        "error",
        "Fetch Events Failed",
        "NonVerifiedHomeScreen",
        "NonVerifiedHomeScreen",
        {
          is_refresh: isRefresh,
          error_message: errorMessage,
          latency_ms: Date.now() - startTime,
        },
        profileData,
      );
    } finally {
      setLoading(false);
    }
  };

  // Load suggested events with direct API call (no caching)
  const loadSuggestedEvents = async () => {
    try {
      if (suggestedEvents.length === 0) {
        setSuggestedLoading(true);
      }
      setSuggestedError(null);

      const response =
        await apiService.social.recommendations.getEventsSuggestions();
      const suggestedEventsList = response.event_recommendations || [];

      const transformedEvents = suggestedEventsList.map((event, index) => ({
        eventId: event.event_id || `suggested_${Date.now()}_${index}`,
        title: event.title || "Untitled Event",
        header_photo: event.header_photo,
        match_score: event.match_score,
        description: "",
        start_date: "",
        end_date: "",
        start_time: "",
        end_time: "",
        location: "",
        category: "",
        ticketing: false,
        isFavorite: false,
      }));

      setSuggestedEvents(transformedEvents);
    } catch (err) {
      console.error("Error loading suggested events:", err);
      const errorMessage =
        err.response?.data?.error || "Failed to load suggested events";
      setSuggestedError(errorMessage);
      showError("Error", errorMessage);
    } finally {
      setSuggestedLoading(false);
    }
  };

  // Load campus events with direct API call
  const loadCampusEvents = async () => {
    try {
      if (campusEvents.length === 0) {
        setCampusLoading(true);
      }
      setCampusError(null);

      if (!userCollege || !userCollege.collegeId) {
        setCampusError("No college information available");
        return;
      }

      const response = await apiService.college.getCollegeEvents(
        userCollege.collegeId,
      );
      const campusEventsList = response.events || [];

      const transformedEvents = campusEventsList.map((event) => ({
        eventId: event.eventId,
        title: event.title,
        header_photo: event.header_photo,
        description: event.description,
        date: event.date,
        start_date: event.date,
        end_date: event.date,
        start_time: event.start_time || "",
        end_time: event.end_time || "",
        location: event.location,
        category: event.event_type,
        ticketing: event.ticketing || "Free",
        isFavorite: false,
        city: event.city,
        state: event.state,
      }));

      setCampusEvents(transformedEvents);
    } catch (err) {
      console.error("Error loading campus events:", err);
      const errorMessage =
        err.response?.data?.error || "Failed to load campus events";
      setCampusError(errorMessage);
      showError("Error", errorMessage);
    } finally {
      setCampusLoading(false);
    }
  };

  // Initialize data from AsyncStorage immediately to prevent loading states
  const initializeFromStorage = async () => {
    if (hasInitializedFromStorage.current) {
      return;
    }
    
    try {
      hasInitializedFromStorage.current = true;
      
      const [
        storedEvents,
        storedProfile,
        storedSuggestedEvents,
        storedCampusEvents,
        storedPagination,
        storedCurrentIndex
      ] = await Promise.all([
        getData(STORAGE_KEYS.EVENTS),
        getData(STORAGE_KEYS.PROFILE),
        getData(STORAGE_KEYS.SUGGESTED_EVENTS),
        getData(STORAGE_KEYS.CAMPUS_EVENTS),
        getData(STORAGE_KEYS.PAGINATION),
        getData(STORAGE_KEYS.CURRENT_INDEX)
      ]);

      if (!isComponentMounted.current) return;

      if (storedEvents && storedEvents.length > 0) {
        setEvents(storedEvents);
        hasLoadedInitialData.current = true;
        
        // Restore scroll position if no savedEventIndex from navigation
        if (navigation.savedEventIndex === undefined && storedCurrentIndex !== null && storedCurrentIndex >= 0) {
          setCurrentIndex(storedCurrentIndex);
        }
      }
      
      if (storedProfile) {
        setProfileData(storedProfile);
      }
      
      if (storedSuggestedEvents && storedSuggestedEvents.length > 0) {
        setSuggestedEvents(storedSuggestedEvents);
      }
      
      if (storedCampusEvents && storedCampusEvents.length > 0) {
        setCampusEvents(storedCampusEvents);
      }
      
      if (storedPagination) {
        setPagination(storedPagination);
      }

      setDataInitialized(true);
      
      if ((storedEvents || storedProfile) && isComponentMounted.current) {
        setTimeout(() => {
          if (isComponentMounted.current) {
            backgroundRefresh();
          }
        }, 100);
      } else if (!storedEvents && !storedProfile && isComponentMounted.current) {
        loadInitialData();
      }
      
    } catch (error) {
      console.warn('Failed to initialize from storage:', error);
      if (isComponentMounted.current) {
        setDataInitialized(true);
        loadInitialData();
      }
    }
  };

  // Background refresh without loading states
  const backgroundRefresh = async () => {
    try {
      const [profilePromise, eventsPromise] = await Promise.allSettled([
        silentFetchUserProfile(),
        silentLoadEvents(),
      ]);

      if (profilePromise.status === "rejected") {
        console.error("Background profile refresh failed:", profilePromise.reason);
      }
      if (eventsPromise.status === "rejected") {
        console.error("Background events refresh failed:", eventsPromise.reason);
      }
    } catch (error) {
      console.warn('Background refresh failed:', error);
    }
  };

  // Initialize from storage on component mount
  useEffect(() => {
    isComponentMounted.current = true;
    
    if (!hasInitializedFromStorage.current) {
      initializeFromStorage();
    }
    
    return () => {
      isComponentMounted.current = false;
    };
  }, []);

  const loadInitialData = async () => {
    await sendTrace(
      "navigation",
      "NonVerifiedHomeScreen Mount",
      "previous_screen",
      "NonVerifiedHomeScreen",
      {
        initial_tab: activeTab,
      },
      profileData,
    );

    const [profilePromise, eventsPromise] = await Promise.allSettled([
      fetchUserProfile(),
      loadEvents(),
    ]);

    if (profilePromise.status === "rejected") {
      console.error("Profile loading failed:", profilePromise.reason);
    }
    if (eventsPromise.status === "rejected") {
      console.error("Events loading failed:", eventsPromise.reason);
    }
    
    hasLoadedInitialData.current = true;
  };

  // Silent fetch functions that don't show loading states
  const silentFetchUserProfile = async () => {
    try {
      const data = await apiService.account.getUserProfileOverview();
      setProfileData(data);
      await storeData(STORAGE_KEYS.PROFILE, data);
    } catch (error) {
      console.error("Silent profile fetch failed:", error);
    }
  };

  const silentLoadEvents = async () => {
    try {
      const response = await apiService.explore.exploreEvents(0, pagination.limit);
      const eventsList = response.events || [];
      const paginationData = response.pagination || {};

      if (eventsList.length > 0) {
        setEvents(eventsList);
        setPagination({
          offset: paginationData.offset || 0,
          limit: paginationData.limit || 10,
          total_count: paginationData.total_count || 0,
          has_more: paginationData.has_more || false,
          loading_more: false,
        });
        
        await storeData(STORAGE_KEYS.EVENTS, eventsList);
        await storeData(STORAGE_KEYS.PAGINATION, paginationData);
        await storeData(STORAGE_KEYS.LAST_UPDATED, Date.now());
      }
    } catch (error) {
      console.error("Silent events fetch failed:", error);
    }
  };

  // Optimize state updates to prevent unnecessary re-renders
  useEffect(() => {
    if (!isComponentMounted.current || hasInitializedFromStorage.current) {
      return;
    }
    
    if (hasLoadedInitialData.current && events.length > 0 && loading) {
      setLoading(false);
    }
    if (profileData && profileLoading) {
      setProfileLoading(false);
    }
  }, [events.length, profileData, loading, profileLoading]);

  // Fetch user profile overview
  const fetchUserProfile = async () => {
    if (!profileData && !dataInitialized) {
      setProfileLoading(true);
    }
    setProfileError(null);
    try {
      const data = await apiService.account.getUserProfileOverview();
      setProfileData(data);
      await storeData(STORAGE_KEYS.PROFILE, data);
    } catch (error) {
      setProfileError(error);
      if (!profileData) {
        setProfileData(null);
      }
    } finally {
      if (!dataInitialized) {
        setProfileLoading(false);
      }
    }
  };

  // Memoize expensive computations to prevent re-calculations
  const hasCollege = useMemo(() => {
    return !!profileData &&
      typeof profileData === "object" &&
      profileData !== null &&
      profileData !== false &&
      !!profileData.college &&
      typeof profileData.college === "string" &&
      profileData.college.trim() !== "" &&
      profileData.college.toLowerCase() !== "none" &&
      profileData.college.toLowerCase() !== "null" &&
      profileData.college.toLowerCase() !== "undefined";
  }, [profileData]);

  const {
    data: userCollege,
    isLoading: collegeLoading,
    error: collegeError,
  } = useQuery({
    queryKey: ["userColleges", profileData?.college], // Add profile dependency to cache key
    queryFn: async () => {
      return await apiService.account.getUserColleges();
    },
    enabled: hasCollege,
    staleTime: 15 * 60 * 1000, // ✅ Increased to 15 minutes (less frequent)
    gcTime: 30 * 60 * 1000,    // ✅ Keep in cache for 30 minutes
    refetchOnMount: false,      // ✅ Don't refetch on mount (use cache)
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,  // ✅ Don't refetch on reconnect
    retry: 1,                   // ✅ Reduce retries
  });

  // Load more events for infinite scroll
  const loadMoreEvents = async () => {
    if (pagination.loading_more || !pagination.has_more) {
      return;
    }

    const startTime = Date.now();
    await sendTrace(
      "performance",
      "Load More Events Start",
      "NonVerifiedHomeScreen",
      "NonVerifiedHomeScreen",
      {
        current_offset: pagination.offset,
        current_events_count: events.length,
      },
      profileData,
    );

    try {
      isLoadingMore.current = true;
      setPagination((prev) => ({ ...prev, loading_more: true }));

      const nextOffset = pagination.offset + pagination.limit;
      const response = await apiService.explore.exploreEvents(
        nextOffset,
        pagination.limit,
      );
      const eventsList = response.events || [];
      const paginationData = response.pagination || {};

      setPagination({
        offset: paginationData.offset || nextOffset,
        limit: paginationData.limit || 10,
        total_count: paginationData.total_count || 0,
        has_more: paginationData.has_more || false,
        loading_more: false,
      });

      if (eventsList.length > 0) {
        setEvents((prevEvents) => {
          if (eventsList.length === 0) return prevEvents;

          const newList = [...prevEvents, ...eventsList];

          const seen = new Set();
          const deduped = newList.filter((e) => {
            if (seen.has(e.eventId)) return false;
            seen.add(e.eventId);
            return true;
          });

          return deduped;
        });
      }

      await sendTrace(
        "performance",
        "Load More Events Success",
        "NonVerifiedHomeScreen",
        "NonVerifiedHomeScreen",
        {
          events_loaded: eventsList.length,
          latency_ms: Date.now() - startTime,
          new_total_count: events.length + eventsList.length,
          has_more: paginationData.has_more || false,
        },
        profileData,
      );
    } catch (err) {
      console.error("Error loading more events:", err);
      setPagination((prev) => ({ ...prev, loading_more: false }));
      showError("Error", "Failed to load more events. Please try again.");

      await sendTrace(
        "error",
        "Load More Events Failed",
        "NonVerifiedHomeScreen",
        "NonVerifiedHomeScreen",
        {
          error_message: err.message,
          latency_ms: Date.now() - startTime,
        },
        profileData,
      );
    } finally {
      isLoadingMore.current = false;
    }
  };

  // Handle manual refresh with direct API call (no caching)
  const handleRefresh = async () => {
    await sendTrace(
      "interaction",
      "Pull to Refresh",
      "NonVerifiedHomeScreen",
      "NonVerifiedHomeScreen",
      {
        tab: activeTab,
      },
      profileData,
    );

    try {
      setRefreshing(true);
      setError(null);

      setPagination((prev) => ({ ...prev, offset: 0, has_more: true }));
      await loadEvents(true);
    } catch (err) {
      console.error("Error refreshing events:", err);
      setError("Failed to refresh events. Please try again.");
    } finally {
      setRefreshing(false);
    }
  };

  // Handle suggested events refresh with direct API call (no caching)
  const handleSuggestedRefresh = async () => {
    try {
      setSuggestedRefreshing(true);
      setSuggestedError(null);

      const response =
        await apiService.social.recommendations.getEventsSuggestions();
      const suggestedEventsList = response.event_recommendations || [];

      const transformedEvents = suggestedEventsList.map((event, index) => ({
        eventId: event.event_id || `suggested_refresh_${Date.now()}_${index}`,
        title: event.title || "Untitled Event",
        header_photo: event.header_photo,
        match_score: event.match_score,
        description: "",
        start_date: "",
        end_date: "",
        start_time: "",
        end_time: "",
        location: "",
        category: "",
        ticketing: false,
        isFavorite: false,
      }));

      setSuggestedEvents(transformedEvents);
    } catch (err) {
      console.error("Error refreshing suggested events:", err);
      setSuggestedError(
        "Failed to refresh suggested events. Please try again.",
      );
    } finally {
      setSuggestedRefreshing(false);
    }
  };

  // Handle campus events refresh with direct API call
  const handleCampusRefresh = async () => {
    try {
      setCampusRefreshing(true);
      setCampusError(null);

      if (!userCollege || !userCollege.collegeId) {
        setCampusError("No college information available");
        return;
      }

      const response = await apiService.college.getCollegeEvents(
        userCollege.collegeId,
      );
      const campusEventsList = response.events || [];

      const transformedEvents = campusEventsList.map((event) => ({
        eventId: event.eventId,
        title: event.title,
        header_photo: event.header_photo,
        description: event.description,
        date: event.date,
        start_date: event.date,
        end_date: event.date,
        start_time: "",
        end_time: "",
        location: event.location,
        category: event.event_type,
        ticketing: false,
        isFavorite: false,
        city: event.city,
        state: event.state,
      }));

      setCampusEvents(transformedEvents);
    } catch (err) {
      console.error("Error refreshing campus events:", err);
      setCampusError("Failed to refresh campus events. Please try again.");
    } finally {
      setCampusRefreshing(false);
    }
  };

  // Fetch events function for retry button
  const fetchEvents = async () => {
    setLoading(true);
    await loadEvents(false);
  };

  const handleTabPress = useCallback((tabId) => {
    sendTrace(
      "interaction",
      "Tab Switch",
      "NonVerifiedHomeScreen",
      "NonVerifiedHomeScreen",
      {
        from_tab: activeTab,
        to_tab: tabId,
      },
      profileData,
    );

    setActiveTab(tabId);
    if (tabId === "discover") {
      // Handle discover tab logic
    } else if (tabId === "suggested") {
      if (suggestedEvents.length === 0) {
        loadSuggestedEvents();
      }
    } else if (tabId === "campusEvents") {
      if (campusEvents.length === 0) {
        loadCampusEvents();
      }
    }
  }, [activeTab, profileData, suggestedEvents.length, campusEvents.length]);

  const handleSearchChange = useCallback((value) => {
    sendTrace(
      "interaction",
      "Search Input Change",
      "NonVerifiedHomeScreen",
      "NonVerifiedHomeScreen",
      {
        search_length: value.length,
        has_value: value.trim().length > 0,
      },
      profileData,
    );
    setSearchValue(value);
  }, [profileData]);

  // UPDATED: Enhanced onViewableItemsChanged to prevent unnecessary updates during restoration
  const onViewableItemsChanged = useCallback(({ viewableItems }) => {
    if (viewableItems.length > 0 && !isRestoringPosition.current && !shouldPreventScrollUpdate.current) {
      const newIndex = viewableItems[0].index;
      const oldIndex = currentIndex;
      
      // Only update if index actually changed
      if (newIndex !== oldIndex) {
        setCurrentIndex(newIndex);

        // Send scroll tracking for significant changes
        if (Math.abs(newIndex - oldIndex) > 2) {
          sendTrace(
            "interaction",
            "Scroll Events",
            "NonVerifiedHomeScreen",
            "NonVerifiedHomeScreen",
            {
              from_index: oldIndex,
              to_index: newIndex,
              tab: activeTab,
              total_events: events.length,
            },
            profileData,
          );
        }

        // Check if we need to load more events (trigger when reaching 5th event from bottom)
        if (activeTab === "discover") {
          const totalEvents = events.length;
          const triggerIndex = totalEvents - 5;

          if (
            newIndex >= triggerIndex &&
            pagination.has_more &&
            !pagination.loading_more
          ) {
            loadMoreEvents();
          }
        }
      }
    }
  }, [currentIndex, activeTab, events.length, pagination.has_more, pagination.loading_more, profileData]);

  const renderEventItem = ({ item, index }) => {
    return (
      <Event
        item={item}
        index={index}
        currentIndex={currentIndex}
        totalEvents={events.length}
        navigation={navigation}
        type="discover"
      />
    );
  };

  // Render loading footer for infinite scroll
  const renderLoadingFooter = () => {
    if (!pagination.loading_more) return null;

    return (
      <View style={styles.loadingFooter}>
        <ActivityIndicator size="small" color="#fff" />
        <Text style={styles.loadingFooterText}>Loading more events...</Text>
      </View>
    );
  };

  // Render suggested events (like For You)
  const renderSuggestedContent = () => {
    if (suggestedLoading) {
      return (
        <View style={styles.container}>
          <HomeScreenNav
            activeTab={activeTab}
            onTabPress={handleTabPress}
            searchValue={searchValue}
            onSearchChange={handleSearchChange}
            navigation={navigation}
            hasCollege={hasCollege}
          />
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={styles.loadingText}>Loading suggested events...</Text>
          </View>
        </View>
      );
    }
    if (suggestedError) {
      return (
        <View style={styles.container}>
          <HomeScreenNav
            activeTab={activeTab}
            onTabPress={handleTabPress}
            searchValue={searchValue}
            onSearchChange={handleSearchChange}
            navigation={navigation}
            hasCollege={hasCollege}
          />
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{suggestedError}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={handleSuggestedRefresh}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }
    return (
      <View style={styles.container}>
        <HomeScreenNav
          activeTab={activeTab}
          onTabPress={handleTabPress}
          searchValue={searchValue}
          onSearchChange={handleSearchChange}
          navigation={navigation}
          hasCollege={hasCollege}
        />
        {suggestedRefreshing && (
          <View style={[styles.refreshIndicator, { top: insets.top + 20 }]}>
            <ActivityIndicator size="small" color="#fff" />
          </View>
        )}
        <FlatList
          data={suggestedEvents}
          renderItem={({ item, index }) => (
            <Event
              item={item}
              index={index}
              currentIndex={currentIndex}
              totalEvents={suggestedEvents.length}
              navigation={navigation}
              type="suggested"
            />
          )}
          keyExtractor={(item, index) =>
            item.eventId?.toString() || `suggested_item_${index}`
          }
          pagingEnabled={true}
          showsVerticalScrollIndicator={false}
          snapToInterval={SCREEN_HEIGHT}
          snapToAlignment="start"
          decelerationRate="fast"
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
          refreshing={suggestedRefreshing}
          onRefresh={handleSuggestedRefresh}
          ref={suggestedFlatListRef}
          removeClippedSubviews={false}
          initialNumToRender={3}
          maxToRenderPerBatch={3}
          windowSize={5}
          getItemLayout={(data, index) => ({
            length: SCREEN_HEIGHT,
            offset: SCREEN_HEIGHT * index,
            index,
          })}
          extraData={suggestedEvents.length}
          initialScrollIndex={0}
        />
      </View>
    );
  };

  // Render campus events (same UI as For You)
  const renderCampusContent = () => {
    if (campusLoading) {
      return (
        <View style={styles.container}>
          <HomeScreenNav
            activeTab={activeTab}
            onTabPress={handleTabPress}
            searchValue={searchValue}
            onSearchChange={handleSearchChange}
            navigation={navigation}
            hasCollege={hasCollege}
          />
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={styles.loadingText}>Loading campus events...</Text>
          </View>
        </View>
      );
    }
    if (campusError) {
      return (
        <View style={styles.container}>
          <HomeScreenNav
            activeTab={activeTab}
            onTabPress={handleTabPress}
            searchValue={searchValue}
            onSearchChange={handleSearchChange}
            navigation={navigation}
            hasCollege={hasCollege}
          />
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{campusError}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={handleCampusRefresh}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }
    return (
      <View style={styles.container}>
        <HomeScreenNav
          activeTab={activeTab}
          onTabPress={handleTabPress}
          searchValue={searchValue}
          onSearchChange={handleSearchChange}
          navigation={navigation}
          hasCollege={hasCollege}
        />
        {campusRefreshing && (
          <View style={[styles.refreshIndicator, { top: insets.top + 20 }]}>
            <ActivityIndicator size="small" color="#fff" />
          </View>
        )}
        <FlatList
          data={campusEvents}
          renderItem={({ item, index }) => (
            <Event
              item={item}
              index={index}
              currentIndex={currentIndex}
              totalEvents={campusEvents.length}
              navigation={navigation}
              type="campus"
            />
          )}
          keyExtractor={(item, index) =>
            item.eventId?.toString() || `campus_item_${index}`
          }
          pagingEnabled={true}
          showsVerticalScrollIndicator={false}
          snapToInterval={SCREEN_HEIGHT}
          snapToAlignment="start"
          decelerationRate="fast"
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
          refreshing={campusRefreshing}
          onRefresh={handleCampusRefresh}
          ref={campusFlatListRef}
          removeClippedSubviews={false}
          initialNumToRender={3}
          maxToRenderPerBatch={3}
          windowSize={5}
          getItemLayout={(data, index) => ({
            length: SCREEN_HEIGHT,
            offset: SCREEN_HEIGHT * index,
            index,
          })}
          extraData={campusEvents.length}
          initialScrollIndex={0}
        />
      </View>
    );
  };

  // Show loading/error for profile fetch (only if no data exists yet AND not initialized from storage)
  if (profileLoading && !profileData && !dataInitialized) {
    return (
      <View style={styles.container}>
        <HomeScreenNav
          activeTab={activeTab}
          onTabPress={handleTabPress}
          searchValue={searchValue}
          onSearchChange={handleSearchChange}
          navigation={navigation}
          hasCollege={hasCollege}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.loadingText}>Riding the WAVE...</Text>
        </View>
      </View>
    );
  }
  if (profileError) {
    return (
      <View style={styles.container}>
        <HomeScreenNav
          activeTab={activeTab}
          onTabPress={handleTabPress}
          searchValue={searchValue}
          onSearchChange={handleSearchChange}
          navigation={navigation}
          hasCollege={hasCollege}
        />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>
            Failed to load profile. Please try again.
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={fetchUserProfile}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Show loading for initial events fetch (only if we don't have events yet AND haven't loaded initial data AND not initialized from storage)
  if (loading && events.length === 0 && !hasLoadedInitialData.current && !dataInitialized) {
    return (
      <View style={styles.container}>
        <HomeScreenNav
          activeTab={activeTab}
          onTabPress={handleTabPress}
          searchValue={searchValue}
          onSearchChange={handleSearchChange}
          navigation={navigation}
          hasCollege={hasCollege}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.loadingText}>Surfing experiences...</Text>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <HomeScreenNav
          activeTab={activeTab}
          onTabPress={handleTabPress}
          searchValue={searchValue}
          onSearchChange={handleSearchChange}
          navigation={navigation}
          hasCollege={hasCollege}
        />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchEvents}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (activeTab === "suggested") {
    return renderSuggestedContent();
  }

  if (activeTab === "campusEvents") {
    return renderCampusContent();
  }

  return (
    <View style={styles.container}>
      <HomeScreenNav
        activeTab={activeTab}
        onTabPress={handleTabPress}
        searchValue={searchValue}
        onSearchChange={handleSearchChange}
        navigation={navigation}
        hasCollege={hasCollege}
      />
      {refreshing && currentIndex === 0 && (
        <View style={[styles.refreshIndicator, { top: insets.top + 20 }]}>
          <ActivityIndicator size="small" color="#fff" />
        </View>
      )}
      <FlatList
        data={events}
        renderItem={renderEventItem}
        keyExtractor={(item, index) =>
          item.eventId?.toString() || `discover_item_${index}`
        }
        pagingEnabled={true}
        showsVerticalScrollIndicator={false}
        snapToInterval={SCREEN_HEIGHT}
        snapToAlignment="start"
        decelerationRate="fast"
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        ref={discoverFlatListRef}
        removeClippedSubviews={false}
        initialNumToRender={Platform.OS === "android" ? 1 : 3}
        maxToRenderPerBatch={Platform.OS === "android" ? 1 : 3}
        windowSize={Platform.OS === "android" ? 3 : 5}
        getItemLayout={(data, index) => ({
          length: SCREEN_HEIGHT,
          offset: SCREEN_HEIGHT * index,
          index,
        })}
        ListFooterComponent={renderLoadingFooter}
        extraData={events.length}
        initialScrollIndex={0}
        onScrollToIndexFailed={(info) => {
          // Fallback for scroll restoration failures
          console.warn('ScrollToIndex failed, using fallback:', info);
          if (discoverFlatListRef.current) {
            setTimeout(() => {
              discoverFlatListRef.current?.scrollToOffset({
                offset: info.index * SCREEN_HEIGHT,
                animated: false
              });
            }, 100);
          }
        }}
      />
    </View>
  );
}); // Close the React.memo component

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  refreshIndicator: {
    position: "absolute",
    left: "50%",
    marginLeft: -12,
    zIndex: 1000,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    borderRadius: 20,
    padding: 8,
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
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  errorText: {
    fontSize: 16,
    color: "#ef4444",
    textAlign: "center",
    marginBottom: 20,
    fontFamily: getFont("regular"),
  },
  retryButton: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  retryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("medium"),
  },
  loadingFooter: {
    height: SCREEN_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  loadingFooterText: {
    marginTop: 16,
    fontSize: 16,
    color: "#fff",
    fontFamily: getFont("regular"),
  },
});

export default NonVerifiedHomeScreen;
