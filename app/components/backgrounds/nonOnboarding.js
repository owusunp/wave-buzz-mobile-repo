import React from "react";
import { StyleSheet, View } from "react-native";
import { Video, ResizeMode } from "expo-av";
import { BlurView } from "expo-blur";

function NonOnboardingBackground({ children }) {
  console.log("NonOnboardingBackground component rendered");

  const handleVideoLoad = (status) => {
    console.log("Non-onboarding video load status:", status);
  };

  const handleVideoError = (error) => {
    console.log("Non-onboarding video error:", error);
  };

  return (
    <View style={styles.container}>
      <Video
        key="non-onboarding-background-video"
        style={styles.video}
        source={require("../../../assets/public/videos/bg_black.mov")}
        shouldPlay
        isLooping
        isMuted
        resizeMode={ResizeMode.COVER}
        positionMillis={0}
        progressUpdateIntervalMillis={1000}
        onLoad={handleVideoLoad}
        onError={handleVideoError}
        onPlaybackStatusUpdate={(status) => {
          if (status.error) {
            console.log("Video playback error:", status.error);
          }
        }}
      />
      <BlurView intensity={0} style={styles.blurView} tint="dark">
        <View style={styles.overlay}>{children}</View>
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  video: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    right: 0,
  },
  blurView: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.25)",
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.26)",
  },
});

export default NonOnboardingBackground;
