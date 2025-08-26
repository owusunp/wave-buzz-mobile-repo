import React from "react";
import { Ionicons } from "@expo/vector-icons";
import FloatingActionButton from "./FloatingActionButton";

export default function PostButton({ onPress, visible }) {
  return (
    <FloatingActionButton
      onPress={onPress}
      visible={visible}
      icon={<Ionicons name="add" size={20} color="#FFFFFF" />}
      label="Post"
    />
  );
}
