import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useAuth } from "../../../utilities/authContext";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import apiService from "../../../utilities/apiService";

const AccountStatusScreen = ({ navigation, route }) => {
  const { logout } = useAuth();
  const { showConfirmation, showError, showAlert } = useAlert();
  const [profileData, setProfileData] = useState(
    route?.params?.profileData || null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const formatJoinDate = (dateString) => {
    if (!dateString) return "Unknown";
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch (error) {
      return "Unknown";
    }
  };

  const deleteReasons = [
    "I don't find the app useful anymore",
    "Privacy concerns",
    "Too many notifications",
    "Found a better alternative",
    "Technical issues with the app",
    "Other",
  ];

  const handleDeleteAccount = () => {
    showConfirmation(
      "Delete Account",
      "Are you sure you want to delete your account? This action cannot be undone.",
      () => showReasonSelector(),
      () => {
        // Cancel action - do nothing
      },
    );
  };

  const showReasonSelector = () => {
    const reasonButtons = deleteReasons.map((reason) => ({
      text: reason,
      onPress: () => handleAccountDeletion(reason),
    }));

    reasonButtons.push({
      text: "Cancel",
      style: "cancel",
      onPress: () => {},
    });

    showAlert({
      title: "Why are you leaving?",
      message:
        "Help us improve by selecting a reason for deleting your account:",
      type: "warning",
      buttons: reasonButtons,
    });
  };

  const handleAccountDeletion = async (reason) => {
    setIsDeleting(true);

    try {
      await apiService.account.deleteUserProfile(reason.trim());

      showAlert({
        title: "Account Deleted",
        message:
          "Your account has been successfully deleted. You will now be logged out.",
        type: "success",
        buttons: [
          {
            text: "OK",
            onPress: async () => {
              await logout();
              // Navigate to landing page
              navigation.reset({
                index: 0,
                routes: [{ name: "Landing" }],
              });
            },
          },
        ],
      });
    } catch (error) {
      console.error("Delete account error:", error);
      let errorMessage = "Failed to delete account. Please try again.";

      if (error.response) {
        const status = error.response.status;
        const serverMessage =
          error.response.data?.message || error.response.data?.detail;

        switch (status) {
          case 404:
            errorMessage = "Account not found. Please contact support.";
            break;
          case 500:
            errorMessage = "Server error. Please try again later.";
            break;
          default:
            errorMessage = serverMessage || errorMessage;
        }
      } else if (error.request) {
        errorMessage =
          "Network error. Please check your connection and try again.";
      }

      showError("Error", errorMessage);
    } finally {
      setIsDeleting(false);
    }
  };

  const accountDetails = [
    {
      title: "Account Status",
      value: profileData?.is_active ? "Active" : "Inactive",
      icon: profileData?.is_active ? "checkmark-circle" : "remove-circle",
      iconColor: profileData?.is_active ? "#008d95" : "#FF9800",
    },
    {
      title: "Joined",
      value: formatJoinDate(profileData?.date_joined),
      icon: "calendar-outline",
      iconColor: "#2196F3",
    },
    {
      title: "Email",
      value: profileData?.email || "Not set",
      icon: "mail-outline",
      iconColor: "#9C27B0",
    },
    {
      title: "Campus Manager",
      value: profileData?.is_campus_manager ? "Yes" : "No",
      icon: "school-outline",
      iconColor: "#FF5722",
    },
    {
      title: "Was Host",
      value: profileData?.was_host ? "Yes" : "No",
      icon: "megaphone-outline",
      iconColor: "#607D8B",
    },
  ];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Account Details</Text>
        </View>
        <View style={styles.headerRightSpace} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Account Details */}
        <View style={styles.sectionContainer}>
          <BlurView intensity={30} style={styles.section}>
            {accountDetails.map((detail, index) => (
              <View key={index}>
                <View style={styles.detailItem}>
                  <View style={styles.detailHeader}>
                    <View
                      style={[
                        styles.iconContainer,
                        { backgroundColor: `${detail.iconColor}20` },
                      ]}
                    >
                      <Ionicons
                        name={detail.icon}
                        size={20}
                        color={detail.iconColor}
                      />
                    </View>
                    <Text style={styles.detailTitle}>{detail.title}</Text>
                  </View>
                  <Text
                    style={[
                      styles.detailValue,
                      detail.title === "Email" && styles.emailValue,
                    ]}
                    numberOfLines={detail.title === "Email" ? 3 : 2}
                    ellipsizeMode="tail"
                  >
                    {detail.value}
                  </Text>
                </View>
                {index < accountDetails.length - 1 && (
                  <View style={styles.divider} />
                )}
              </View>
            ))}
          </BlurView>
        </View>

        {/* Danger Zone */}
        <View style={styles.sectionContainer}>
          <BlurView intensity={30} style={styles.dangerSection}>
            <View style={styles.dangerHeader}>
              <View style={styles.dangerIconContainer}>
                <Ionicons name="warning-outline" size={24} color="#FF6B6B" />
              </View>
              <View style={styles.dangerHeaderText}>
                <Text style={styles.dangerSectionTitle}>Danger Zone</Text>
              </View>
            </View>

            <View style={styles.dangerContent}>
              <TouchableOpacity
                style={[
                  styles.deleteButton,
                  isDeleting && styles.deleteButtonDisabled,
                ]}
                onPress={handleDeleteAccount}
                disabled={isDeleting}
                activeOpacity={0.8}
              >
                <View style={styles.deleteButtonContent}>
                  <Ionicons name="trash-outline" size={20} color="#FF6B6B" />
                  <View style={styles.deleteButtonTextContainer}>
                    <Text style={styles.deleteButtonText}>Delete Account</Text>
                    <Text style={styles.deleteButtonSubtext}>
                      Permanently remove all data
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#FF6B6B" />
              </TouchableOpacity>

              <Text style={styles.deleteWarning}>
                This action cannot be undone. All your data, posts, and
                connections will be permanently deleted from our servers.
              </Text>
            </View>
          </BlurView>
        </View>
      </ScrollView>

      {/* Loading Overlay */}
      {isDeleting && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingContainerWrapper}>
            <BlurView intensity={20} style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#FFFFFF" />
              <Text style={styles.loadingText}>Deleting your account...</Text>
            </BlurView>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: Platform.OS === "ios" ? 80 : 60,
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
  headerRightSpace: {
    width: 39, // Same width as back button to balance the layout
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  sectionContainer: {
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 20,
    backgroundColor: "rgba(3, 3, 3, 0.33)",
    backdropFilter: "blur(10px)",
  },
  section: {
    flex: 1,
    padding: 24,
  },
  sectionTitle: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 20,
    fontFamily: getFont("bold"),
    textAlign: "left",
  },
  detailItem: {
    paddingVertical: 16,
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  detailLeft: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    fontFamily: getFont("medium"),
    flex: 1,
    paddingTop: 2,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  detailTitle: {
    fontSize: 18,
    color: "#FFFFFF",
    flex: 1,
    fontFamily: getFont("semibold"),
    letterSpacing: 0.3,
  },
  detailValue: {
    fontSize: 17,
    color: "#B8B8B8",
    fontFamily: getFont("regular"),
    lineHeight: 22,
    marginTop: 4,
    marginLeft: 44,
  },
  emailValue: {
    fontSize: 16,
    lineHeight: 20,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    marginVertical: 16,
    marginLeft: 44,
  },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255, 107, 107, 0.12)",
    borderRadius: 16,
    padding: 18,
    borderWidth: 1.5,
    borderColor: "rgba(255, 107, 107, 0.3)",
    marginBottom: 16,
  },
  deleteButtonDisabled: {
    opacity: 0.6,
  },
  deleteButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  deleteButtonTextContainer: {
    flexDirection: "column",
    flex: 1,
  },
  deleteButtonText: {
    color: "#FF6B6B",
    fontSize: 18,
    fontFamily: getFont("semibold"),
    letterSpacing: 0.2,
  },
  deleteButtonSubtext: {
    color: "#999999",
    fontSize: 15,
    fontFamily: getFont("regular"),
    marginTop: 2,
    lineHeight: 18,
  },
  deleteWarning: {
    fontSize: 15,
    color: "#888888",
    textAlign: "left",
    lineHeight: 20,
    fontFamily: getFont("regular"),
    marginTop: 8,
  },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  loadingContainerWrapper: {
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "rgba(20, 20, 20, 0.95)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  loadingContainer: {
    padding: 30,
    alignItems: "center",
  },
  loadingText: {
    color: "#FFFFFF",
    fontSize: 18,
    marginTop: 15,
    textAlign: "center",
  },
  dangerSection: {
    flex: 1,
    padding: 24,
  },
  dangerHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
    paddingBottom: 16,
  },
  dangerIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255, 107, 107, 0.1)",
    marginRight: 15,
  },
  dangerHeaderText: {
    flex: 1,
  },
  dangerSectionTitle: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
  },
  dangerSubtitle: {
    fontSize: 14,
    color: "#999999",
    fontFamily: getFont("regular"),
    marginTop: 4,
  },
  dangerContent: {
    // No padding needed since it's handled by parent dangerSection
  },
});

// Wrap with React.memo to prevent unnecessary re-renders
export default React.memo(AccountStatusScreen);
