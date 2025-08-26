import React from "react";
import { Modal, View, Text, StyleSheet, TouchableOpacity, ImageBackground, Dimensions, Image, FlatList, ActivityIndicator } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery } from "@tanstack/react-query";
import apiService from "../../../utilities/apiService";

const { width, height } = Dimensions.get("window");

const CollegeInfoPopup = ({ visible, onClose, college }) => {
  // Fetch members for the selected college
  const collegeId = college?.collegeId;
  const {
    data: membersData,
    isLoading: membersLoading,
    error: membersError,
  } = useQuery({
    queryKey: ["collegeMembersPopup", collegeId],
    queryFn: async () => {
      if (!collegeId) return null;
      const data = await apiService.college.getCollegeMembers(collegeId);
      return data;
    },
    enabled: !!collegeId && visible,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnMount: "stale",
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    retry: 2,
  });

  // Debug membersData
  console.log('CollegeInfoPopup membersData:', membersData);

  // Render each member with improved styling
  const renderMember = ({ item, index }) => (
    <View style={[styles.memberRow, { opacity: 0.95 }]}>
      <LinearGradient
        colors={[
          'rgba(255,255,255,0.04)', 
          'rgba(255,255,255,0.02)',
          'rgba(255,152,0,0.03)'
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
          <Ionicons name="at" size={12} color="#FF9800" />
          <Text style={styles.memberUsername}>{item.username}</Text>
        </View>
      </View>
    </View>
  );

  if (!college) return null;
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.bottomSheetContainer}>
        <View style={styles.overlay} />
        <View style={styles.bottomSheet}>
          <ImageBackground
            source={college.campus_image ? { uri: college.campus_image } : null}
            style={styles.sheetBackground}
            blurRadius={10}
            imageStyle={styles.sheetBackgroundImage}
          >
            <LinearGradient
              colors={[
                "rgba(30,30,30,0.85)",
                "rgba(20,20,20,0.95)",
                "rgba(20,20,20,1)"
              ]}
              style={styles.sheetOverlay}
            />
            {/* Close Button */}
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={26} color="#fff" />
            </TouchableOpacity>
            
            {/* Content */}
            <View style={styles.contentBox}>
              {/* Header Section */}
              <View style={styles.headerSection}>
                <Text style={styles.collegeName} numberOfLines={2} ellipsizeMode="tail">
                  {college.name}
                </Text>
                <View style={styles.statsContainer}>
                  <View style={styles.statItem}>
                    <Ionicons name="people" size={16} color="#FF9800" />
                    <Text style={styles.statText}>
                      {membersData?.members?.length || 0} Members
                    </Text>
                  </View>
                </View>
              </View>

              {/* Members Section */}
              <View style={styles.membersSection}>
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
                    ItemSeparatorComponent={() => <View style={styles.memberSeparator} />}
                  />
                )}
              </View>
            </View>
          </ImageBackground>
        </View>
      </View>
    </Modal>
  );
};

const SHEET_HEIGHT = height * 0.88;
const SHEET_RADIUS = 32;

const styles = StyleSheet.create({
  bottomSheetContainer: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
    zIndex: 1,
  },
  bottomSheet: {
    width: width,
    height: SHEET_HEIGHT,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    overflow: "hidden",
    backgroundColor: "transparent",
    zIndex: 2,
    alignSelf: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
  sheetBackground: {
    flex: 1,
    width: "100%",
    height: "100%",
    justifyContent: "flex-start",
    alignItems: "stretch",
  },
  sheetBackgroundImage: {
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
  },
  sheetOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
  },
  closeButton: {
    position: "absolute",
    top: 30,
    left: 18,
    zIndex: 3,
    backgroundColor: "rgba(0,0,0,0.4)",
    borderRadius: 20,
    padding: 4,
  },
  contentBox: {
    flex: 1,
    paddingTop: 36,
    paddingHorizontal: 24,
  },
  
  // Header Section
  headerSection: {
    alignItems: "center",
    marginBottom: 32,
  },
  collegeName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    textAlign: "center",
    marginBottom: 12,
    marginHorizontal: 30,
    lineHeight: 30,
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 20,
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,152,0,0.15)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  statText: {
    color: "#FF9800",
    fontSize: 14,
    fontWeight: "600",
  },
  
  // Members Section
  membersSection: {
    flex: 1,
  },
  sectionHeader: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    color: "#fff",
    fontWeight: "bold",
    marginBottom: 8,
  },
  sectionDivider: {
    height: 2,
    backgroundColor: "#FF9800",
    width: 40,
    borderRadius: 1,
  },
  
  // Member List
  membersList: {
    paddingBottom: 20,
  },
  memberSeparator: {
    height: 12,
  },

  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 24,
    paddingVertical: 16,
    paddingHorizontal: 18,
    position: "relative",
    overflow: "hidden",
    // Transparent glass effect
    backdropFilter: "blur(15px)",
    shadowColor: "rgba(0,0,0,0.1)",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  memberGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 24,
    // Transparent glass gradient
    backgroundColor: "rgba(255,255,255,0.02)",
  },

  memberAvatarContainer: {
    position: "relative",
    marginRight: 16,
    shadowColor: "rgba(0,0,0,0.2)",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  memberAvatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#333",
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 16,
    color: "#fff",
    fontWeight: "bold",
    marginBottom: 2,
  },
  usernameContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  memberUsername: {
    fontSize: 13,
    color: "#FF9800",
    fontWeight: "500",
  },
  memberActionButton: {
    backgroundColor: "rgba(255,255,255,0.1)",
    padding: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    // Glass effect for button
    backdropFilter: "blur(10px)",
    shadowColor: "rgba(0,0,0,0.2)",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  
  // Loading State
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  loadingText: {
    color: "#FF9800",
    fontSize: 16,
    fontWeight: "500",
  },
  
  // Error State
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  errorText: {
    color: "#F44336",
    fontSize: 18,
    fontWeight: "bold",
    textAlign: "center",
  },
  errorSubtext: {
    color: "#F44336",
    fontSize: 14,
    textAlign: "center",
    opacity: 0.8,
  },
  
  // Empty State
  emptyStateContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  emptyIconContainer: {
    backgroundColor: "rgba(255,152,0,0.1)",
    padding: 24,
    borderRadius: 32,
    marginBottom: 16,
  },
  emptyTitle: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 8,
  },
  emptySubtitle: {
    color: "#fff",
    fontSize: 16,
    textAlign: "center",
    opacity: 0.7,
    lineHeight: 22,
  },
});

export default CollegeInfoPopup;
