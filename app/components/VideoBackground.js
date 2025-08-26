import React from "react";
import { StyleSheet, View } from "react-native";
import { Video, ResizeMode } from "expo-av";
import { BlurView } from "expo-blur";

function VideoBackground({ children }) {
  return (
    <View style={styles.container}>
      <Video
        key="background-video"
        style={styles.video}
        source={require("../../assets/public/videos/background.mov")}
        shouldPlay
        isLooping
        isMuted
        resizeMode={ResizeMode.COVER}
        positionMillis={0}
        progressUpdateIntervalMillis={1000}
      />
      <BlurView intensity={90} style={styles.blurView} tint="dark">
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

export default VideoBackground;
