import React, { useState, useMemo, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  FlatList,
  ActivityIndicator,
  ImageBackground,
  StatusBar,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { getFont } from "../../components/FontProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import apiService from "../../../utilities/apiService";
import CollegeInfoPopup from "../../popups/campus/collegeInfo";
import ProfilePopup from "../../popups/profile/profile";
import { LinearGradient } from "expo-linear-gradient";

const CampusScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState("campus");
  const [collegeModalVisible, setCollegeModalVisible] = useState(false);
  const [selectedCollege, setSelectedCollege] = useState(null);
  const [profilePopupVisible, setProfilePopupVisible] = useState(false);
  const [selectedUsername, setSelectedUsername] = useState("");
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
          screen: "CampusScreen",
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };

  // Fetch user profile and send component mount trace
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
      "CampusScreen Mount",
      "previous_screen",
      "CampusScreen",
      {
        initial_tab: activeTab,
      },
      profileData,
    );
  }, []);

  // Enhanced tab switch with tracing
  const handleTabPress = (tabId) => {
    sendTrace(
      "interaction",
      "Campus Tab Switch",
      "CampusScreen",
      "CampusScreen",
      {
        from_tab: activeTab,
        to_tab: tabId,
      },
      profileData,
    );
    setActiveTab(tabId);
  };

  // Enhanced modal handlers with tracing
  const handleCollegePress = (college) => {
    sendTrace(
      "interaction",
      "College Card Press",
      "CampusScreen",
      "CollegeInfo",
      {
        college_id: college.collegeId,
        college_name: college.name,
        current_tab: activeTab,
      },
      profileData,
    );
    
    if (Platform.OS === "android") {
      // On Android, navigate to the college info screen
      navigation.navigate("CollegeInfo", { college });
    } else {
      // On iOS, show modal
      setSelectedCollege(college);
      setCollegeModalVisible(true);
    }
  };

  const handleProfilePress = (username) => {
    sendTrace(
      "interaction",
      "Campus Member Profile Press",
      "CampusScreen",
      "Profile",
      {
        viewed_username: username,
        current_tab: activeTab,
      },
      profileData,
    );
    setSelectedUsername(username);
    setProfilePopupVisible(true);
  };

  // Fetch user's college info
  const {
    data: collegeData,
    isLoading: collegeLoading,
    error: collegeError,
  } = useQuery({
    queryKey: ["userColleges", profileData?.college], // ✅ Match other screens
    queryFn: async () => {
      const data = await apiService.account.getUserColleges();
      return data;
    },
    staleTime: 15 * 60 * 1000, // ✅ Increased cache time
    gcTime: 30 * 60 * 1000,    // ✅ Longer garbage collection
    refetchOnMount: false,      // ✅ Use cache
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,  // ✅ Don't auto-refetch
    retry: 1,                   // ✅ Reduce retries
  });

  // Fetch college details if collegeId is available
  const collegeId = collegeData?.collegeId;
  const {
    data: collegeDetailsData,
    isLoading: detailsLoading,
    error: detailsError,
  } = useQuery({
    queryKey: ["collegeDetails", collegeId],
    queryFn: async () => {
      if (!collegeId) return null;
      const data = await apiService.college.getCollegeDetails(collegeId);
      return data;
    },
    enabled: !!collegeId,
    staleTime: 15 * 60 * 1000, // ✅ Longer cache time
    gcTime: 30 * 60 * 1000,    // ✅ Longer garbage collection  
    refetchOnMount: false,      // ✅ Use cache
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,  // ✅ Don't auto-refetch
    retry: 1,                   // ✅ Reduce retries
  });

  // Fetch college members if collegeId is available
  const {
    data: membersData,
    isLoading: membersLoading,
    error: membersError,
    refetch: refetchMembers,
  } = useQuery({
    queryKey: ["collegeMembers", collegeId],
    queryFn: async () => {
      if (!collegeId) return null;
      const data = await apiService.college.getCollegeMembers(collegeId);
      return data;
    },
    enabled: !!collegeId,
    staleTime: 15 * 60 * 1000, // ✅ Longer cache time
    gcTime: 30 * 60 * 1000,    // ✅ Longer garbage collection  
    refetchOnMount: false,      // ✅ Use cache
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,  // ✅ Don't auto-refetch
    retry: 1,                   // ✅ Reduce retries
  });

  // Fetch colleges for the 'Other' tab
  const {
    data: collegesData,
    isLoading: collegesLoading,
    error: collegesError,
  } = useQuery({
    queryKey: ["exploreColleges"],
    queryFn: async () => {
      const data = await apiService.college.exploreColleges();
      return data;
    },
    staleTime: 15 * 60 * 1000, // ✅ Longer cache time
    gcTime: 30 * 60 * 1000,    // ✅ Longer garbage collection  
    refetchOnMount: false,      // ✅ Use cache
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,  // ✅ Don't auto-refetch
    retry: 1,                   // ✅ Reduce retries
  });

  const handleBackPress = () => {
    navigation.goBack();
  };

  // Render each member
  const renderMember = ({ item, index }) => (
    <TouchableOpacity
      style={[styles.memberRow, { opacity: 0.95 }]}
      activeOpacity={0.8}
      onPress={() => handleProfilePress(item.username)}
    >
      <LinearGradient
        colors={[
          "rgba(255,255,255,0.1)",
          "rgba(255,255,255,0.05)",
          "rgba(255,152,0,0.08)",
        ]}
        style={styles.memberGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      {/* Glass highlight effect */}
      <View style={styles.glassHighlight} />
      <View style={styles.memberAvatarContainer}>
        <Image
          source={{ uri: item.profile_photo }}
          style={styles.memberAvatar}
          resizeMode="cover"
        />
      </View>
      <View style={styles.memberInfo}>
        <Text style={styles.memberName}>
          {item.first_name} {item.last_name}
        </Text>
        <View style={styles.usernameContainer}>
          <Text style={styles.memberUsername}>{item.username}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  // Render each college for the Other tab (card style)
  const renderCollege = ({ item }) => (
    <TouchableOpacity
      style={styles.collegeCard}
      activeOpacity={0.85}
      onPress={() => handleCollegePress(item)}
    >
      {/* Card content with improved styling */}
      <View style={styles.collegeCardContent}>
        {item.campus_image ? (
          <Image
            source={{ uri: item.campus_image }}
            style={styles.collegeCardImage}
            resizeMode="cover"
          />
        ) : (
          <View
            style={[styles.collegeCardImage, styles.collegeCardImagePlaceholder]}
          >
            <Ionicons name="school-outline" size={48} color="#FF9800" style={{ opacity: 0.5 }} />
          </View>
        )}
        <LinearGradient
          colors={[
            'rgba(0,0,0,0.0)',
            'rgba(0,0,0,0.3)',
            'rgba(0,0,0,0.7)'
          ]}
          style={styles.collegeCardGradient}
        />
        <View style={styles.collegeCardInfo}>
          <Text style={styles.collegeCardName} numberOfLines={2} ellipsizeMode="tail">
            {item.name}
          </Text>
          <Text style={styles.collegeCardLocation}>
            {item.city}, {item.state}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  // Extract details for display
  const collegeDetails = collegeDetailsData?.collegeDetails;
  const campusImage = collegeDetails?.campus_image;
  const locationString = collegeDetails
    ? `${collegeDetails.address}, ${collegeDetails.city}, ${collegeDetails.state} ${collegeDetails.zip_code}`
    : "";

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        translucent
        backgroundColor="transparent"
      />
      <ProfilePopup
        visible={profilePopupVisible}
        onClose={() => setProfilePopupVisible(false)}
        username={selectedUsername}
        navigation={navigation}
      />
      {/* College Info Popup - Only show on iOS */}
      {Platform.OS === "ios" && (
        <CollegeInfoPopup
          visible={collegeModalVisible}
          onClose={() => setCollegeModalVisible(false)}
          college={selectedCollege}
        />
      )}
      <ImageBackground
        source={campusImage ? { uri: campusImage } : null}
        style={styles.fullBackground}
        blurRadius={18}
        imageStyle={styles.campusBackgroundImage}
      >
        <View style={styles.campusOverlay} />

        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBackPress}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Campus</Text>
          <View style={styles.headerSpacer} />
        </View>

        {/* Tab Buttons */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[
              styles.tabButton,
              activeTab === "campus" && styles.activeTab,
            ]}
            activeOpacity={0.8}
            onPress={() => handleTabPress("campus")}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === "campus" && styles.activeTabText,
              ]}
            >
              Campus
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tabButton,
              activeTab === "other" && styles.activeTab,
            ]}
            activeOpacity={0.8}
            onPress={() => handleTabPress("other")}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === "other" && styles.activeTabText,
              ]}
            >
              Other
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content */}
        <View style={styles.content}>
          {activeTab === "campus" ? (
            collegeLoading || detailsLoading ? (
              <ActivityIndicator
                size="large"
                color="#FF9800"
                style={{ marginTop: 40 }}
              />
            ) : collegeError || detailsError ? (
              <Text style={styles.errorText}>Failed to load college info.</Text>
            ) : !collegeId ? (
              <Text style={styles.placeholderText}>
                You are not in a college.
              </Text>
            ) : (
              <>
                <View style={styles.campusInfoBox}>
                  <Text style={styles.campusName}>{collegeDetails?.name}</Text>
                  <Text style={styles.campusLocation}>{locationString}</Text>
                </View>
                <View style={styles.membersListWrapper}>
                  {membersLoading ? (
                    <ActivityIndicator
                      size="large"
                      color="#FF9800"
                      style={{ marginTop: 40 }}
                    />
                  ) : membersError ? (
                    <Text style={styles.errorText}>
                      Failed to load members.
                    </Text>
                  ) : !membersData?.members?.length ? (
                    <Text style={styles.placeholderText}>
                      No members found.
                    </Text>
                  ) : (
                    <FlatList
                      data={membersData.members}
                      keyExtractor={(item) => item.id}
                      renderItem={renderMember}
                      contentContainerStyle={styles.membersList}
                      showsVerticalScrollIndicator={false}
                    />
                  )}
                </View>
              </>
            )
          ) : collegesLoading ? (
            <ActivityIndicator
              size="large"
              color="#FF9800"
              style={{ marginTop: 40 }}
            />
          ) : collegesError ? (
            <Text style={styles.errorText}>Failed to load colleges.</Text>
          ) : !collegesData?.colleges?.length ? (
            <Text style={styles.placeholderText}>No colleges found.</Text>
          ) : (
            <FlatList
              data={collegesData.colleges.filter(
                (c) => c.collegeId !== collegeId,
              )}
              keyExtractor={(item) => item.collegeId}
              renderItem={renderCollege}
              contentContainerStyle={styles.collegesList}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      </ImageBackground>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  fullBackground: {
    flex: 1,
  },
  campusBackgroundImage: {
    resizeMode: "cover",
  },
  campusOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: "transparent",
    zIndex: 10,
    // Add this for Android safe area
    paddingTop:
      Platform.OS === "android"
        ? typeof insets !== "undefined" && insets.top
          ? insets.top
          : 24
        : 0,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  headerSpacer: {
    width: 40,
  },
  tabContainer: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 12,
  },
  tabButton: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  activeTab: {
    backgroundColor: "rgba(255, 152, 0, 0.2)",
    borderColor: "rgba(255, 152, 0, 0.4)",
  },
  tabText: {
    fontSize: 16,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.8)",
    fontFamily: getFont("semiBold"),
  },
  activeTabText: {
    color: "#FF9800",
  },
  content: {
    flex: 1,
    paddingHorizontal: 0,
    paddingTop: 0,
  },
  campusInfoBox: {
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 16,
    alignItems: "center",
    zIndex: 2,
  },
  campusName: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.4)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  campusLocation: {
    fontSize: 16,
    color: "#FF9800",
    fontFamily: getFont("medium"),
    textAlign: "center",
    marginTop: 8,
    textShadowColor: "rgba(0,0,0,0.4)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  membersListWrapper: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    zIndex: 2,
  },
  placeholderText: {
    fontSize: 16,
    color: "#fff",
    textAlign: "center",
    fontFamily: getFont("regular"),
    marginTop: 40,
  },
  errorText: {
    fontSize: 16,
    color: "#F44336",
    textAlign: "center",
    fontFamily: getFont("regular"),
    marginTop: 40,
  },
  membersList: {
    paddingBottom: 40,
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 15,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  memberAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 16,
    backgroundColor: "#222",
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 16,
    color: "#fff",
    fontFamily: getFont("medium"),
  },
  memberUsername: {
    fontSize: 14,
    color: "#FF9800",
    fontFamily: getFont("regular"),
    marginTop: 2,
  },
  collegeCard: {
    marginBottom: 20,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: Platform.OS === "android" ? "rgba(255,255,255,0.08)" : "transparent",
    borderWidth: Platform.OS === "android" ? 1 : 0,
    borderColor: Platform.OS === "android" ? "rgba(255,255,255,0.12)" : "transparent",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: Platform.OS === "android" ? 4 : 2 },
    shadowOpacity: Platform.OS === "android" ? 0.25 : 0.18,
    shadowRadius: Platform.OS === "android" ? 12 : 8,
    elevation: Platform.OS === "android" ? 8 : 4,
  },
  collegeCardContent: {
    position: "relative",
    borderRadius: 20,
    overflow: "hidden",
  },
  collegeCardImage: {
    width: "100%",
    height: Platform.OS === "android" ? 220 : 250,
    backgroundColor: "#222",
  },
  collegeCardImagePlaceholder: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Platform.OS === "android" ? "rgba(255,152,0,0.1)" : "#222",
    borderWidth: Platform.OS === "android" ? 1 : 0,
    borderColor: Platform.OS === "android" ? "rgba(255,152,0,0.2)" : "transparent",
  },
  collegeCardGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: Platform.OS === "android" ? 100 : 80,
  },
  collegeCardInfo: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Platform.OS === "android" ? 20 : 16,
    paddingVertical: Platform.OS === "android" ? 18 : 14,
    paddingBottom: Platform.OS === "android" ? 20 : 16,
  },
  collegeCardName: {
    fontSize: Platform.OS === "android" ? 22 : 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: Platform.OS === "android" ? 6 : 4,
    textShadowColor: "rgba(0,0,0,0.8)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
    lineHeight: Platform.OS === "android" ? 28 : 24,
  },
  collegeCardLocation: {
    fontSize: Platform.OS === "android" ? 16 : 15,
    color: Platform.OS === "android" ? "#FF9800" : "#b0b0b0",
    fontFamily: getFont(Platform.OS === "android" ? "medium" : "regular"),
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  collegesList: {
    paddingBottom: 40,
    paddingHorizontal: 20,
    paddingTop: 25,
  },
});

export default CampusScreen;
