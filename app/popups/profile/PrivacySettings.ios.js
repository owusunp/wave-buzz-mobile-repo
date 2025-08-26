import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  Dimensions,
  Switch,
  Animated,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import apiService from "../../../utilities/apiService";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

const PrivacySettingsPopup = ({ visible, onClose }) => {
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

  // Animation for slide-down dismissal
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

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
    if (visible) {
      fetchPrivacySettings();
      // Reset animation values when popup opens
      translateY.setValue(0);
      opacity.setValue(1);
    }
  }, [visible]);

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

      // Close immediately without showing success message to test
      handleClose();

      // Show success after closing
      setTimeout(() => {
        showSuccess("Success", "Privacy settings updated successfully!");
      }, 100);
    } catch (error) {
      console.error("❌ Error saving privacy settings:", error);
      showError("Error", "Failed to save privacy settings. Please try again.");
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    console.log("🔄 Closing modal...");

    // Reset all states immediately
    setIsSaving(false);
    translateY.setValue(0);
    opacity.setValue(1);

    // Close immediately without animation to test
    onClose();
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
            <Ionicons name={setting.icon} size={18} color={setting.iconColor} />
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
          ios_backgroundColor="rgba(255, 255, 255, 0.3)"
          style={styles.switch}
        />
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity
          style={styles.overlayTouchable}
          activeOpacity={1}
          onPress={handleClose}
        />
        <View style={styles.modalWrapper}>
          <Animated.View
            style={[
              styles.modalContainer,
              {
                transform: [{ translateY }],
                opacity,
              },
            ]}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.dragHandle} />
              <Text style={styles.headerTitle}>Privacy Settings</Text>
              <TouchableOpacity
                onPress={handleClose}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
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
                    <Text style={styles.saveButtonText}>Update Privacy</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0)",
  },
  overlayTouchable: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalWrapper: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "#110d0d",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    height: screenHeight * 0.7,
    paddingTop: 20,
    maxHeight: screenHeight * 0.85,
    minHeight: screenHeight * 0.7,
    overflow: "hidden",
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    position: "relative",
    alignItems: "center",
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: getFont("bold"),
    color: "#FFFFFF",
    marginBottom: 4,
  },
  closeButton: {
    position: "absolute",
    top: 20,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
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
    paddingVertical: 60,
  },
  loadingText: {
    fontSize: 16,
    fontFamily: getFont("medium"),
    color: "#FFFFFF",
    marginTop: 12,
  },
  settingsContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
  },
  settingInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  iconContainer: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  settingText: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontFamily: getFont("semibold"),
    color: "#FFFFFF",
    marginBottom: 2,
  },
  settingDescription: {
    fontSize: 13,
    fontFamily: getFont("regular"),
    color: "rgba(255, 255, 255, 0.7)",
    lineHeight: 18,
  },
  switch: {
    marginLeft: 12,
    transform: [{ scaleX: 1.0 }, { scaleY: 1.0 }],
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  saveButton: {
    backgroundColor: "#008d95",
    paddingVertical: 16,
    borderRadius: 50,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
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

export default PrivacySettingsPopup;
