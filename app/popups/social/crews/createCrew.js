import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Image,
  Dimensions,
  PanResponder,
  Animated,
  Platform,
  FlatList,
  KeyboardAvoidingView,
  Alert,
  Keyboard,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import apiService from "../../../../utilities/apiService";
import { getFont } from "../../../components/FontProvider";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width, height: SCREEN_HEIGHT } = Dimensions.get("window");

export default function CreateCrew({ visible, onClose, navigation }) {
  const [fields, setFields] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: "", bio: "", crew_image: null });
  const [error, setError] = useState(null);
  const [step, setStep] = useState(1);
  const [creating, setCreating] = useState(false);
  const [crewId, setCrewId] = useState(null);
  const [friends, setFriends] = useState([]);
  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [inviteStatus, setInviteStatus] = useState({});
  const [inviteError, setInviteError] = useState(null);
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
          screen: "CreateCrew",
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };

  // Animation for swipe to close/expand
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  // Modal height limits
  const MODAL_MIN_HEIGHT = SCREEN_HEIGHT * 0.3;
  const MODAL_MAX_HEIGHT = SCREEN_HEIGHT * 0.9;
  const MODAL_DEFAULT_HEIGHT = SCREEN_HEIGHT * 0.8;
  const MAX_UPWARD_MOVEMENT =
    ((MODAL_MAX_HEIGHT - MODAL_DEFAULT_HEIGHT) / SCREEN_HEIGHT) * SCREEN_HEIGHT;

  // Pan responder for swipe to close/expand
  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (evt, gestureState) => {
      return Math.abs(gestureState.dy) > 5 && Math.abs(gestureState.dx) < 100;
    },
    onPanResponderMove: (evt, gestureState) => {
      const { dy } = gestureState;
      if (dy > 0) {
        translateY.setValue(dy);
        const progress = Math.min(dy / 300, 1);
        opacity.setValue(1 - progress * 0.5);
      } else {
        const limitedDy = Math.max(dy, -MAX_UPWARD_MOVEMENT);
        translateY.setValue(limitedDy);
        const progress = Math.abs(limitedDy) / MAX_UPWARD_MOVEMENT;
        opacity.setValue(1 + progress * 0.1);
      }
    },
    onPanResponderRelease: (evt, gestureState) => {
      const { dy, vy } = gestureState;
      if (dy > 0) {
        if (dy > 150 || vy > 1.5) {
          Animated.parallel([
            Animated.timing(translateY, {
              toValue: SCREEN_HEIGHT,
              duration: 300,
              useNativeDriver: true,
            }),
            Animated.timing(opacity, {
              toValue: 0,
              duration: 300,
              useNativeDriver: true,
            }),
          ]).start(() => {
            onClose();
          });
        } else {
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: true,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(opacity, {
              toValue: 1,
              useNativeDriver: true,
            }),
          ]).start();
        }
      } else {
        if (Math.abs(dy) > 100 || Math.abs(vy) > 1.5) {
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: -MAX_UPWARD_MOVEMENT,
              useNativeDriver: true,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(opacity, {
              toValue: 1,
              useNativeDriver: true,
            }),
          ]).start();
        } else {
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: true,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(opacity, {
              toValue: 1,
              useNativeDriver: true,
            }),
          ]).start();
        }
      }
    },
  });

  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (visible) {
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
        "CreateCrew Modal Open",
        "SocialScreen",
        "CreateCrew",
        {
          step: 1,
        },
        profileData,
      );

      setStep(1);
      setCrewId(null);
      setForm({ name: "", bio: "", crew_image: null });
      setInviteStatus({});
      setInviteError(null);
      fetchFields();
      translateY.setValue(0);
      opacity.setValue(1);
    }
  }, [visible]);

  useEffect(() => {
    if (step === 2 && crewId) {
      fetchFriends();
    }
  }, [step, crewId]);

  const fetchFields = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiService.social.crew.getCreateCrewFormFields();
      setFields(res);
    } catch (err) {
      setError("Failed to load form fields");
    } finally {
      setLoading(false);
    }
  };

  const fetchFriends = async () => {
    setSearching(true);
    setInviteError(null);
    try {
      let res;
      if (search.trim()) {
        res = await apiService.social.crew.searchFriendsNotInCrew(
          crewId,
          search,
        );
      } else {
        res = await apiService.social.crew.getFriendsNotInCrew(crewId);
      }
      setFriends(res.friends || []);
    } catch (err) {
      setInviteError("Failed to load friends");
    } finally {
      setSearching(false);
    }
  };

  const handleChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handlePickImage = async () => {
    try {
      const { status: mediaStatus } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      const { status: cameraStatus } =
        await ImagePicker.requestCameraPermissionsAsync();
      if (mediaStatus !== "granted" && cameraStatus !== "granted") {
        Alert.alert(
          "Permission Required",
          "We need permission to access your media library or camera to select a crew image.",
        );
        return;
      }
      let result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images, // revert to stable API
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        let fileUri = asset.uri;
        let fileName = fileUri.split("/").pop();
        let fileType = asset.type || "image";
        let file = {
          uri: fileUri,
          name: fileName,
          type: asset.mimeType || `image/${fileName.split(".").pop()}`,
        };
        setForm((prev) => ({ ...prev, crew_image: file }));
        Keyboard.dismiss(); // Dismiss keyboard after image is picked
      } else if (result.canceled) {
        // User cancelled, do nothing
      } else {
        Alert.alert("Image Picker Error", "No image was selected.");
      }
    } catch (err) {
      console.error("Image picker error:", err);
      Alert.alert(
        "Image Picker Error",
        err.message || "An unknown error occurred while picking an image.",
      );
    }
  };

  const handleCreateCrew = async () => {
    setCreating(true);
    setError(null);
    try {
      const res = await apiService.social.crew.createCrew(form);
      setCrewId(res.crewId);
      setStep(2);
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          "Failed to create crew. Please try again.",
      );
    } finally {
      setCreating(false);
    }
  };

  const handleInvite = async (friend_user_id) => {
    setInviteStatus((prev) => ({ ...prev, [friend_user_id]: "loading" }));
    setInviteError(null);
    try {
      await apiService.social.crew.inviteFriendToCrew(crewId, friend_user_id);
      setInviteStatus((prev) => ({
        ...prev,
        [friend_user_id]: "invited",
      }));
    } catch (err) {
      setInviteStatus((prev) => ({ ...prev, [friend_user_id]: "error" }));
      setInviteError(err?.response?.data?.detail || "Failed to invite friend.");
    }
  };

  if (!visible) return null;

  const isFormValid = form.name.trim() && form.bio.trim() && form.crew_image;
  const hasInvitedFriend = Object.values(inviteStatus).includes("invited");

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => {
          Animated.spring(translateY, {
            toValue: SCREEN_HEIGHT * 0.2,
            useNativeDriver: true,
            tension: 100,
            friction: 8,
          }).start();
        }}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {}}
          style={{ flex: 1, justifyContent: "flex-end" }}
        >
          <Animated.View
            style={[
              styles.modalContainer,
              { transform: [{ translateY }], opacity },
            ]}
          >
            {/* Header with drag handle */}
            <View style={styles.header} {...panResponder.panHandlers}>
              <View style={styles.dragHandle} />
              <Text style={styles.title}>
                {step === 1 ? "Start Crew" : "Invite Friends"}
              </Text>
              <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            {/* Content */}
            <View style={styles.content}>
              {step === 1 ? (
                loading ? (
                  <View style={styles.centered}>
                    <ActivityIndicator size="large" color="#008d95" />
                  </View>
                ) : error ? (
                  <View style={styles.centered}>
                    <Text style={styles.error}>{error}</Text>
                  </View>
                ) : (
                  <KeyboardAvoidingView
                    behavior={Platform.OS === "ios" ? "padding" : "height"}
                    keyboardVerticalOffset={100}
                    style={{ flex: 1 }}
                  >
                    <ScrollView
                      contentContainerStyle={styles.form}
                      keyboardShouldPersistTaps="handled"
                      showsVerticalScrollIndicator={false}
                    >
                      {/* Name Field */}
                      <Text style={styles.label}>{fields.name.label}</Text>
                      <TextInput
                        style={styles.input}
                        placeholder={fields.name.label}
                        value={form.name}
                        onChangeText={(v) => handleChange("name", v)}
                        returnKeyType="next"
                      />
                      {/* Bio Field */}
                      <Text style={styles.label}>{fields.bio.label}</Text>
                      <TextInput
                        style={[styles.input, { height: 80 }]}
                        placeholder={fields.bio.label}
                        value={form.bio}
                        onChangeText={(v) => handleChange("bio", v)}
                        multiline
                        returnKeyType="done"
                      />
                      {/* Crew Image Field */}
                      <Text style={styles.label}>
                        {fields.crew_image.label}
                      </Text>
                      <TouchableOpacity
                        style={styles.imagePickerLarge}
                        onPress={handlePickImage}
                        activeOpacity={0.8}
                      >
                        {form.crew_image ? (
                          <Image
                            source={{
                              uri: form.crew_image.uri,
                            }}
                            style={styles.imageLargeFullWidth}
                          />
                        ) : (
                          <Ionicons name="image" size={64} color="#8E8E93" />
                        )}
                        <Text style={styles.imagePickerText}>
                          {form.crew_image
                            ? "Tap to replace image"
                            : "Select Image"}
                        </Text>
                      </TouchableOpacity>
                      <View style={{ height: 80 }} />
                    </ScrollView>
                    {/* Fixed Create Crew Button */}
                    <View
                      style={[
                        styles.fixedButtonContainer,
                        {
                          paddingBottom: 20 + insets.bottom,
                        },
                      ]}
                    >
                      <TouchableOpacity
                        style={[
                          styles.submitButton,
                          {
                            opacity: isFormValid && !creating ? 1 : 0.5,
                          },
                        ]}
                        onPress={handleCreateCrew}
                        disabled={!isFormValid || creating}
                      >
                        {creating ? (
                          <ActivityIndicator color="#fff" />
                        ) : (
                          <Text style={styles.submitButtonText}>Next</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </KeyboardAvoidingView>
                )
              ) : (
                <>
                  <View style={styles.inviteHeader}>
                    <TextInput
                      style={styles.searchInput}
                      placeholder="Search friends..."
                      value={search}
                      onChangeText={(v) => {
                        setSearch(v);
                        setTimeout(fetchFriends, 300);
                      }}
                      placeholderTextColor="#8E8E93"
                    />
                  </View>
                  {searching ? (
                    <View style={styles.centered}>
                      <ActivityIndicator size="large" color="#008d95" />
                    </View>
                  ) : inviteError ? (
                    <View style={styles.centered}>
                      <Text style={styles.error}>{inviteError}</Text>
                    </View>
                  ) : (
                    <View style={{ flex: 1 }}>
                      <FlatList
                        data={friends}
                        keyExtractor={(friend) => friend.user_id.toString()}
                        contentContainerStyle={styles.inviteList}
                        ListEmptyComponent={() => (
                          <Text style={styles.emptyText}>
                            No friends found.
                          </Text>
                        )}
                        renderItem={({ item: friend }) => (
                          <View key={friend.user_id} style={styles.friendRow}>
                            <Image
                              source={{
                                uri:
                                  friend.profile_image_url ||
                                  "https://via.placeholder.com/60",
                              }}
                              style={styles.friendAvatar}
                            />
                            <View style={styles.friendInfo}>
                              <Text style={styles.friendName}>
                                {friend.first_name} {friend.last_name}
                              </Text>
                              <Text style={styles.friendUsername}>
                                @{friend.username}
                              </Text>
                            </View>
                            <TouchableOpacity
                              style={styles.inviteButton}
                              onPress={() => handleInvite(friend.user_id)}
                              disabled={
                                inviteStatus[friend.user_id] === "invited" ||
                                inviteStatus[friend.user_id] === "loading"
                              }
                            >
                              {inviteStatus[friend.user_id] === "loading" ? (
                                <ActivityIndicator color="#fff" />
                              ) : inviteStatus[friend.user_id] === "invited" ? (
                                <Ionicons
                                  name="checkmark"
                                  size={20}
                                  color="#fff"
                                />
                              ) : (
                                <Text style={styles.inviteButtonText}>
                                  Invite
                                </Text>
                              )}
                            </TouchableOpacity>
                          </View>
                        )}
                        style={{ flex: 1 }}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        contentInset={{ bottom: 100 }}
                      />
                    </View>
                  )}
                  <View
                    style={[
                      styles.fixedButtonContainer,
                      {
                        paddingBottom: 20 + insets.bottom,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      style={[
                        styles.submitButton,
                        {
                          opacity: hasInvitedFriend ? 1 : 0.5,
                        },
                      ]}
                      onPress={onClose}
                      disabled={!hasInvitedFriend}
                    >
                      <Text style={styles.submitButtonText}>Done</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          </Animated.View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "rgba(0, 0, 0, 0.94)",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    height: SCREEN_HEIGHT * 0.8,
    paddingTop: 20,
    maxHeight: SCREEN_HEIGHT * 0.9,
    minHeight: SCREEN_HEIGHT * 0.3,
    overflow: "hidden",
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
    position: "absolute",
    left: "50%",
    top: 0,
  },
  title: {
    fontSize: 22,
    fontFamily: getFont("bold"),
    color: "#FFF",
    flex: 1,
    textAlign: "center",
    marginTop: 8,
  },
  closeButton: {
    position: "absolute",
    top: 0,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 200,
  },
  error: {
    color: "#FF3B30",
    fontSize: 16,
  },
  form: {
    paddingBottom: 32,
    paddingHorizontal: 16,
  },
  label: {
    color: "#fff",
    fontSize: 16,
    marginBottom: 4,
    fontFamily: getFont("medium"),
    marginTop: 16,
  },
  input: {
    backgroundColor: "#23262F",
    color: "#fff",
    borderRadius: 15,
    padding: 12,
    fontSize: 16,
    marginBottom: 8,
    fontFamily: getFont("medium"),
  },
  imagePicker: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#23262F",
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    marginTop: 4,
  },
  imagePickerText: {
    color: "#8E8E93",
    marginLeft: 12,
    fontSize: 16,
    fontFamily: getFont("medium"),
  },
  image: {
    width: 40,
    height: 40,
    borderRadius: 8,
    marginRight: 8,
  },
  submitButton: {
    backgroundColor: "#008d95",
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 24,
    width: "100%",
    alignSelf: "center",
    borderRadius: 30,
  },
  submitButtonText: {
    color: "#fff",
    fontSize: 18,
    fontFamily: getFont("bold"),
  },
  fixedButtonContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
    alignItems: "center",
    zIndex: 10,
  },
  inviteHeader: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: "rgba(0,0,0,0.94)",
  },
  searchInput: {
    backgroundColor: "#23262F",
    color: "#fff",
    borderRadius: 15,
    fontFamily: getFont("medium"),
    padding: 12,
    fontSize: 16,
    marginBottom: 8,
    marginTop: 16,
  },
  inviteList: {
    paddingBottom: 32,
    paddingHorizontal: 16,
  },
  friendRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  friendAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginRight: 12,
  },
  friendInfo: {
    flex: 1,
  },
  friendName: {
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("bold"),
  },
  friendUsername: {
    color: "#8E8E93",
    fontSize: 14,
  },
  inviteButton: {
    backgroundColor: "#008d95",
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 80,
  },
  inviteButtonText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("bold"),
  },
  emptyText: {
    color: "#8E8E93",
    fontSize: 16,
    textAlign: "center",
    marginTop: 32,
  },
  imagePickerLarge: {
    flexDirection: "column",
    alignItems: "center",
    backgroundColor: "#23262F",
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    marginTop: 8,
  },
  imageLarge: {
    width: 120,
    height: 120,
    borderRadius: 20,
    marginBottom: 12,
    backgroundColor: "#181A20",
  },
  imageLargeFullWidth: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 20,
    marginBottom: 12,
    backgroundColor: "#181A20",
  },
});
