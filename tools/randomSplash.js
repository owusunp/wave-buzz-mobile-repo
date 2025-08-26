import React, { useEffect, useState } from "react";
import { View, Image, StyleSheet, Dimensions } from "react-native";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

const splashImages = [
  require("../assets/splash_images/1.png"),
  require("../assets/splash_images/2.png"),
  require("../assets/splash_images/3.png"),
  require("../assets/splash_images/4.png"),
];

export default function RandomSplash({ onFinish }) {
  const [image, setImage] = useState(null);

  useEffect(() => {
    // Pick random image
    const randomImage =
      splashImages[Math.floor(Math.random() * splashImages.length)];
    setImage(randomImage);

    // Simulate loading time (e.g., fonts/API)
    const timer = setTimeout(() => {
      onFinish();
    }, 2000); // show for 2 sec

    return () => clearTimeout(timer);
  }, []);

  if (!image) return null; // wait until image is picked

  return (
    <View style={styles.container}>
      <Image source={image} style={styles.image} resizeMode="cover" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000", // match background
    justifyContent: "center",
    alignItems: "center",
  },
  image: {
    width: screenWidth,
    height: screenHeight,
    position: "absolute",
    top: 0,
    left: 0,
  },
});
