import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Switch,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import apiService from "../../../utilities/apiService";

const PrivacySettingsScreen = ({ navigation, route }) => {
  const { showError, showSuccess } = useAlert();
  const insets = useSafeAreaInsets();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [privacySettings, setPrivacySettings] = useState({
    show_on_guestlist: false,
    show_others_your_name: false,
    show_yourself_as_a_college_member: false,
    allow_notifications_from_email: false,
    allow_notifications_from_mobile: false,
  });

  const settingsConfig = [
    {
      key: "show_on_guestlist",
      title: "Show on Guest Lists",
      description: "Allow your name to appear on event guest lists",
      icon: "list-outline",
      iconColor: "#008d95",
    },
    {
      key: "show_others_your_name",
      title: "Show Your Name to Others",
      description: "Let other users see your name in search results",
      icon: "person-outline",
      iconColor: "#2196F3",
    },
    {
      key: "show_yourself_as_a_college_member",
      title: "Show as College Member",
      description: "Display your college affiliation to other users",
      icon: "school-outline",
      iconColor: "#FF9800",
    },
    {
      key: "allow_notifications_from_email",
      title: "Email Notifications",
      description: "Receive notifications via email",
      icon: "mail-outline",
      iconColor: "#9C27B0",
    },
    {
      key: "allow_notifications_from_mobile",
      title: "Push Notifications",
      description: "Receive push notifications on your device",
      icon: "notifications-outline",
      iconColor: "#F44336",
    },
  ];

  useEffect(() => {
    fetchPrivacySettings();
  }, []);

  const fetchPrivacySettings = async () => {
    try {
      setIsLoading(true);
      const response = await apiService.account.getPrivacySettings();
      setPrivacySettings({
        show_on_guestlist: response.show_on_guestlist || false,
        show_others_your_name: response.show_others_your_name || false,
        show_yourself_as_a_college_member:
          response.show_yourself_as_a_college_member || false,
        allow_notifications_from_email:
          response.allow_notifications_from_email || false,
        allow_notifications_from_mobile:
          response.allow_notifications_from_mobile || false,
      });
    } catch (error) {
      console.error("Error fetching privacy settings:", error);
      showError("Error", "Failed to load privacy settings");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSettingChange = (key, value) => {
    setPrivacySettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      console.log("🔄 Starting to save privacy settings...");
      console.log("📝 Data being sent:", privacySettings);

      // Add a timeout to prevent hanging
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error("Request timeout")), 30000);
      });

      // Use timeout protection to prevent hanging
      await Promise.race([
        apiService.account.setPrivacySettings(privacySettings),
        timeoutPromise,
      ]);

      console.log("✅ Privacy settings saved successfully");

      // Show success message
      showSuccess("Success", "Privacy settings updated successfully!");
      
      // Navigate back after success
      setTimeout(() => {
        navigation.goBack();
      }, 1000);
    } catch (error) {
      console.error("❌ Error saving privacy settings:", error);
      showError("Error", "Failed to save privacy settings. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const renderSettingItem = (setting) => {
    const value = privacySettings[setting.key];

    return (
      <View key={setting.key} style={styles.settingItem}>
        <View style={styles.settingInfo}>
          <View
            style={[
              styles.iconContainer,
              { backgroundColor: `${setting.iconColor}15` },
            ]}
          >
            <Ionicons name={setting.icon} size={20} color={setting.iconColor} />
          </View>
          <View style={styles.settingText}>
            <Text style={styles.settingTitle}>{setting.title}</Text>
            <Text style={styles.settingDescription}>{setting.description}</Text>
          </View>
        </View>
        <Switch
          value={value}
          onValueChange={(newValue) =>
            handleSettingChange(setting.key, newValue)
          }
          trackColor={{
            false: "rgba(255, 255, 255, 0.3)",
            true: "#008d95",
          }}
          thumbColor={value ? "#ffffff" : "#ffffff"}
          style={styles.switch}
        />
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: Platform.OS === "ios" ? 80 : 60 }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Privacy Settings</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.loadingText}>
              Loading privacy settings...
            </Text>
          </View>
        ) : (
          <View style={styles.settingsContainer}>
            <Text style={styles.sectionDescription}>
              Manage how your information is shared with other users and how you receive notifications.
            </Text>
            {settingsConfig.map((setting) => renderSettingItem(setting))}
          </View>
        )}
      </ScrollView>

      {/* Footer */}
      {!isLoading && (
        <View style={styles.footer}>
          <TouchableOpacity
            style={[
              styles.saveButton,
              isSaving && styles.saveButtonDisabled,
            ]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>Update Privacy Settings</Text>
            )}
          </TouchableOpacity>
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
    paddingBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 100,
  },
  loadingText: {
    fontSize: 16,
    fontFamily: getFont("medium"),
    color: "#FFFFFF",
    marginTop: 12,
  },
  settingsContainer: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  sectionDescription: {
    fontSize: 14,
    fontFamily: getFont("regular"),
    color: "rgba(255, 255, 255, 0.7)",
    lineHeight: 20,
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
  },
  settingInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  settingText: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontFamily: getFont("semibold"),
    color: "#FFFFFF",
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 14,
    fontFamily: getFont("regular"),
    color: "rgba(255, 255, 255, 0.7)",
    lineHeight: 20,
  },
  switch: {
    marginLeft: 16,
    transform: [{ scaleX: 1.1 }, { scaleY: 1.1 }],
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.1)",
  },
  saveButton: {
    backgroundColor: "#008d95",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonDisabled: {
    backgroundColor: "rgba(255, 255, 255, 0.3)",
  },
  saveButtonText: {
    fontSize: 16,
    fontFamily: getFont("semibold"),
    color: "#FFFFFF",
  },
});

export default PrivacySettingsScreen;
