import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image, FlatList, ActivityIndicator, Platform, ImageBackground, ScrollView } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getFont } from "../../components/FontProvider";
import apiService from "../../../utilities/apiService";

const CollegeInfoScreen = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const college = route?.params?.college;

  // Fetch members for the selected college
  const collegeId = college?.collegeId;
  const {
    data: membersData,
    isLoading: membersLoading,
    error: membersError,
  } = useQuery({
    queryKey: ["collegeMembersScreen", collegeId],
    queryFn: async () => {
      if (!collegeId) return null;
      const data = await apiService.college.getCollegeMembers(collegeId);
      return data;
    },
    enabled: !!collegeId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnMount: "stale",
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    retry: 2,
  });

  // Debug membersData
  console.log('CollegeInfoScreen membersData:', membersData);

  // Render each member with improved styling
  const renderMember = ({ item, index }) => (
    <View style={[styles.memberRow, { opacity: 0.95 }]}>
      <LinearGradient
        colors={[
          'rgba(255,255,255,0.1)', 
          'rgba(255,255,255,0.05)',
          'rgba(255,152,0,0.08)'
        ]}
        style={styles.memberGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <View style={styles.memberAvatarContainer}>
        <Image
          source={{ uri: item.profile_photo }}
          style={styles.memberAvatar}
          resizeMode="cover"
        />
      </View>
      <View style={styles.memberInfo}>
        <Text style={styles.memberName}>{item.first_name} {item.last_name}</Text>
        <View style={styles.usernameContainer}>
          <Ionicons name="at" size={14} color="#FF9800" />
          <Text style={styles.memberUsername}>{item.username}</Text>
        </View>
      </View>
    </View>
  );

  if (!college) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>College not found</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Background Image */}
      <ImageBackground
        source={college.campus_image ? { uri: college.campus_image } : null}
        style={styles.backgroundImage}
        blurRadius={20}
        imageStyle={styles.backgroundImageStyle}
      >
        <View style={styles.backgroundOverlay} />
        
        {/* Header */}
        <View style={[styles.header, { paddingTop: Platform.OS === "ios" ? 80 : 60 }]}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>Campus Details</Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>

        {/* Content */}
        <ScrollView
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* College Info Section */}
          <View style={styles.collegeInfoContainer}>
            <Text style={styles.collegeName} numberOfLines={3} ellipsizeMode="tail">
              {college.name}
            </Text>
            <View style={styles.statsContainer}>
              <View style={styles.statItem}>
                <Ionicons name="people" size={18} color="#FF9800" />
                <Text style={styles.statText}>
                  {membersData?.members?.length || 0} Members
                </Text>
              </View>
            </View>
          </View>

          {/* Members Section */}
          <View style={styles.membersContainer}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Campus Members</Text>
            </View>
            
            {membersLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#FF9800" />
                <Text style={styles.loadingText}>Loading members...</Text>
              </View>
            ) : membersError ? (
              <View style={styles.errorContainer}>
                <Ionicons name="alert-circle-outline" size={48} color="#F44336" />
                <Text style={styles.errorText}>Failed to load members</Text>
                <Text style={styles.errorSubtext}>Please try again later</Text>
              </View>
            ) : !membersData?.members?.length ? (
              <View style={styles.emptyStateContainer}>
                <View style={styles.emptyState}>
                  <View style={styles.emptyIconContainer}>
                    <Ionicons name="people-outline" size={64} color="#FF9800" style={{ opacity: 0.6 }} />
                  </View>
                  <Text style={styles.emptyTitle}>No members yet</Text>
                  <Text style={styles.emptySubtitle}>Be the first to join this campus community!</Text>
                </View>
              </View>
            ) : (
              <FlatList
                data={membersData.members}
                keyExtractor={(item) => item.id}
                renderItem={renderMember}
                contentContainerStyle={styles.membersList}
                showsVerticalScrollIndicator={false}
                scrollEnabled={false}
                ItemSeparatorComponent={() => <View style={styles.memberSeparator} />}
              />
            )}
          </View>
        </ScrollView>
      </ImageBackground>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
  },
  backgroundImage: {
    flex: 1,
  },
  backgroundImageStyle: {
    resizeMode: "cover",
  },
  backgroundOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 40,
    justifyContent: "space-between",
  },
  backButton: {
    width: 39,
    marginRight: 0,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 100,
    padding: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitleContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
    textAlign: "center",
  },
  headerSpacer: {
    width: 39, // Same width as back button to balance the layout
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  
  // College Info Section
  collegeInfoContainer: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 32,
    alignItems: "center",
  },
  collegeName: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    textAlign: "center",
    marginBottom: 8,
    lineHeight: 34,
  },
  collegeLocation: {
    fontSize: 16,
    color: "#FF9800",
    fontFamily: getFont("medium"),
    textAlign: "center",
    marginBottom: 16,
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 20,
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,152,0,0.2)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(255,152,0,0.3)",
  },
  statText: {
    color: "#FF9800",
    fontSize: 16,
    fontWeight: "600",
    fontFamily: getFont("semibold"),
  },
  
  // Members Section
  membersContainer: {
    paddingHorizontal: 20,
    flex: 1,
  },
  sectionHeader: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 22,
    color: "#fff",
    fontWeight: "bold",
    fontFamily: getFont("bold"),
    marginBottom: 8,
  },
  
  // Member List
  membersList: {
    paddingBottom: 20,
  },
  memberSeparator: {
    height: 16,
  },

  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 20,
    position: "relative",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    shadowColor: "rgba(0,0,0,0.2)",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  memberGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
  },

  memberAvatarContainer: {
    position: "relative",
    marginRight: 16,
    shadowColor: "rgba(0,0,0,0.3)",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  memberAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#333",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.2)",
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 18,
    color: "#fff",
    fontWeight: "bold",
    fontFamily: getFont("bold"),
    marginBottom: 4,
  },
  usernameContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  memberUsername: {
    fontSize: 15,
    color: "#FF9800",
    fontWeight: "500",
    fontFamily: getFont("medium"),
  },
  
  // Loading State
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
    paddingVertical: 60,
  },
  loadingText: {
    color: "#FF9800",
    fontSize: 18,
    fontWeight: "500",
    fontFamily: getFont("medium"),
  },
  
  // Error State
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    paddingVertical: 60,
  },
  errorText: {
    color: "#F44336",
    fontSize: 20,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
    textAlign: "center",
  },
  errorSubtext: {
    color: "#F44336",
    fontSize: 16,
    fontFamily: getFont("regular"),
    textAlign: "center",
    opacity: 0.8,
  },
  
  // Empty State
  emptyStateContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  emptyIconContainer: {
    backgroundColor: "rgba(255,152,0,0.15)",
    padding: 28,
    borderRadius: 36,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(255,152,0,0.3)",
  },
  emptyTitle: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
    textAlign: "center",
    marginBottom: 12,
  },
  emptySubtitle: {
    color: "#fff",
    fontSize: 18,
    fontFamily: getFont("regular"),
    textAlign: "center",
    opacity: 0.7,
    lineHeight: 26,
  },
});

export default CollegeInfoScreen;
