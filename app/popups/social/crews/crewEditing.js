import React, { useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Animated,
  PanResponder,
  ActivityIndicator,
  TextInput,
  Image,
  Alert,
  Dimensions,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { getFont } from "../../../components/FontProvider";
import { useDominantColor, createTheme } from "../../../../tools/colorExtract";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");
const MODAL_MIN_HEIGHT = SCREEN_HEIGHT * 0.3;
const MODAL_MAX_HEIGHT = SCREEN_HEIGHT * 0.9;
const MODAL_DEFAULT_HEIGHT = SCREEN_HEIGHT * 0.6;
const MAX_UPWARD_MOVEMENT =
  ((MODAL_MAX_HEIGHT - MODAL_DEFAULT_HEIGHT) / SCREEN_HEIGHT) * SCREEN_HEIGHT;

const CrewEditingPopup = ({
  visible,
  onClose,
  field, // "image" | "name" | "bio"
  value,
  onChange,
  onSubmit,
  loading,
  error,
  previewImage, // for image field, current image url
  title,
  updateLabel = "Update",
  cancelLabel = "Cancel",
}) => {
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  // Always use the crew image as background - prioritize previewImage
  const backgroundImageUri =
    previewImage || (field === "image" && value?.uri ? value.uri : null);

  // Extract colors from crew image for theming
  const colorData = useDominantColor(backgroundImageUri, 0.8, 3);
  const theme = createTheme(colorData);

  // Function to get contrasting color for text
  const getContrastingColor = (backgroundColor) => {
    if (!backgroundColor) return "#fff";

    // Remove # if present
    const hex = backgroundColor.replace("#", "");

    // Convert to RGB
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);

    // Calculate luminance
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Return black for light colors, white for dark colors
    return luminance > 0.5 ? "#000" : "#fff";
  };

  useEffect(() => {
    if (visible) {
      translateY.setValue(0);
      opacity.setValue(1);
    }
  }, [visible]);

  const panResponder = useRef(
    PanResponder.create({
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
              onClose && onClose();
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
    }),
  ).current;

  // Image picker handler (only for image field)
  const handlePickImage = async () => {
    try {
      const { status: mediaStatus } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (mediaStatus !== "granted") {
        Alert.alert(
          "Permission Required",
          "We need permission to access your media library to select a crew image.",
        );
        return;
      }
      let result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        let fileUri = asset.uri;
        let fileName = fileUri.split("/").pop();
        let file = {
          uri: fileUri,
          name: fileName,
          type: asset.mimeType || `image/${fileName.split(".").pop()}`,
        };
        onChange && onChange(file);
      }
    } catch (err) {
      Alert.alert(
        "Image Picker Error",
        err.message || "An unknown error occurred while picking an image.",
      );
    }
  };

  const handleMinimize = () => {
    const minimizePosition = SCREEN_HEIGHT - MODAL_MIN_HEIGHT;
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: minimizePosition,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
      Animated.spring(opacity, {
        toValue: 1,
        useNativeDriver: true,
      }),
    ]).start();
  };

  // Handle return key press to submit
  const handleReturnKeyPress = () => {
    if (!loading && onSubmit) {
      onSubmit();
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={handleMinimize}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => {}}
            style={{ flex: 1, justifyContent: "flex-end" }}
          >
            <Animated.View
              style={[
                styles.modalContainer,
                {
                  backgroundColor: theme.primary || "rgba(0, 0, 0, 0.95)",
                  transform: [{ translateY }],
                  opacity,
                },
              ]}
            >
              {/* Background Image with Blur Overlay - Always use crew image */}
              {backgroundImageUri && (
                <ImageBackground
                  source={{ uri: backgroundImageUri }}
                  style={styles.backgroundImage}
                  blurRadius={10}
                >
                  <View style={styles.backgroundOverlay} />
                </ImageBackground>
              )}

              {/* Header with drag handle */}
              <View style={styles.header} {...panResponder.panHandlers}>
                <View
                  style={[
                    styles.dragHandle,
                    {
                      backgroundColor: getContrastingColor(theme.primary),
                    },
                  ]}
                />
                <View style={styles.headerContent}>
                  <Text
                    style={[
                      styles.title,
                      {
                        color: getContrastingColor(theme.primary),
                      },
                    ]}
                  >
                    {title ||
                      (field === "image"
                        ? "Edit Crew Image"
                        : field === "name"
                          ? "Edit Crew Name"
                          : "Edit Crew Bio")}
                  </Text>
                </View>
                <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                  <Ionicons
                    name="close"
                    size={24}
                    color={getContrastingColor(theme.primary)}
                  />
                </TouchableOpacity>
              </View>

              {/* Scrollable Content */}
              <ScrollView
                style={styles.scrollContent}
                contentContainerStyle={styles.scrollContentContainer}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {field === "image" ? (
                  <TouchableOpacity
                    style={[
                      styles.imagePicker,
                      {
                        borderColor: getContrastingColor(theme.primary),
                      },
                    ]}
                    activeOpacity={0.8}
                    onPress={handlePickImage}
                    disabled={loading}
                  >
                    {value?.uri ? (
                      <Image
                        source={{ uri: value.uri }}
                        style={styles.imagePreview}
                      />
                    ) : previewImage ? (
                      <Image
                        source={{ uri: previewImage }}
                        style={[styles.imagePreview, { opacity: 0.7 }]}
                      />
                    ) : (
                      <View style={styles.imagePlaceholder}>
                        <Ionicons
                          name="image-outline"
                          size={60}
                          color={getContrastingColor(theme.primary)}
                        />
                      </View>
                    )}
                    <View style={styles.imagePickerOverlay}>
                      <Ionicons
                        name="camera"
                        size={48}
                        color={getContrastingColor(theme.primary)}
                        style={{ opacity: 0.8 }}
                      />
                      <Text
                        style={[
                          styles.imagePickerText,
                          {
                            color: getContrastingColor(theme.primary),
                          },
                        ]}
                      >
                        Select to change
                      </Text>
                    </View>
                  </TouchableOpacity>
                ) : (
                  <TextInput
                    style={[
                      styles.textInput,
                      {
                        color: getContrastingColor(theme.primary),
                        borderColor: getContrastingColor(theme.primary),
                      },
                    ]}
                    placeholder={
                      field === "name"
                        ? "Enter new crew name"
                        : "Enter new crew bio"
                    }
                    placeholderTextColor={`${getContrastingColor(theme.primary)}80`}
                    value={value}
                    onChangeText={onChange}
                    multiline={field === "bio"}
                    numberOfLines={field === "name" ? 1 : 4}
                    editable={!loading}
                    autoFocus
                    returnKeyType={field === "name" ? "done" : "default"}
                    onSubmitEditing={
                      field === "name" ? handleReturnKeyPress : undefined
                    }
                    blurOnSubmit={field === "name"}
                  />
                )}
                {error ? <Text style={styles.errorText}>{error}</Text> : null}
              </ScrollView>

              {/* Fixed Bottom Buttons */}
              <View style={styles.fixedButtonContainer}>
                <View style={styles.buttonRow}>
                  <TouchableOpacity
                    style={[
                      styles.cancelButton,
                      {
                        backgroundColor: "#FF3B30",
                      },
                    ]}
                    onPress={onClose}
                    disabled={loading}
                  >
                    <Text
                      style={[
                        styles.cancelButtonText,
                        {
                          color: "#fff",
                        },
                      ]}
                    >
                      {cancelLabel}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.updateButton,
                      {
                        backgroundColor: theme.secondary || "#008d95",
                        opacity: loading ? 0.7 : 1,
                      },
                    ]}
                    onPress={onSubmit}
                    disabled={loading}
                  >
                    {loading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.updateButtonText}>{updateLabel}</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </Animated.View>
          </TouchableOpacity>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0)",
    justifyContent: "flex-end",
    margin: 0,
    padding: 0,
  },
  modalContainer: {
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    height: MODAL_DEFAULT_HEIGHT,
    maxHeight: MODAL_MAX_HEIGHT,
    minHeight: MODAL_MIN_HEIGHT,
    overflow: "hidden",
    paddingBottom: 0,
    marginBottom: 0,
    display: "flex",

    flexDirection: "column",
  },
  backgroundImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
  },
  backgroundOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 35,
    paddingBottom: 20,
    position: "relative",
    zIndex: 10,
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  headerContent: {
    alignItems: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 4,
  },
  closeButton: {
    position: "absolute",
    top: 40,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  scrollContent: {
    flex: 1,
    zIndex: 10,
  },
  scrollContentContainer: {
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    minHeight: "100%",
    paddingBottom: 20,
  },
  imagePicker: {
    width: 200,
    height: 200,
    borderRadius: 100,
    overflow: "hidden",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    position: "relative",
  },
  imagePreview: {
    width: 200,
    height: 200,
    borderRadius: 100,
  },
  imagePlaceholder: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  imagePickerOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    borderRadius: 100,
  },
  imagePickerText: {
    color: "#fff",
    marginTop: 8,
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
    fontFamily: getFont("semibold"),
  },
  textInput: {
    width: "100%",
    minHeight: 50,
    maxHeight: 150,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    color: "#fff",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 20,
    textAlignVertical: "top",
    borderWidth: 1,
    fontFamily: getFont("regular"),
  },
  errorText: {
    color: "#FF6B6B",
    marginBottom: 16,
    textAlign: "center",
    fontSize: 14,
    fontFamily: getFont("regular"),
  },
  fixedButtonContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
    zIndex: 20,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  cancelButton: {
    backgroundColor: "#FF3B30",
    borderRadius: 25,
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  cancelButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  updateButton: {
    backgroundColor: "#008d95",
    borderRadius: 25,
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  updateButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
});

export default CrewEditingPopup;
