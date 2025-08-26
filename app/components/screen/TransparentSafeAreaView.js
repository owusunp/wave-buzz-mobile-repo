import React from "react";
import { SafeAreaView, StyleSheet } from "react-native";

const TransparentSafeAreaView = ({
  children,
  style,
  edges = ["top"],
  ...props
}) => {
  return (
    <SafeAreaView style={[styles.safeArea, style]} edges={edges} {...props}>
      {children}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "transparent",
  },
});

export default TransparentSafeAreaView;
