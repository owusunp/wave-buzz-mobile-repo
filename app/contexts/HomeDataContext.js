import React, { createContext, useContext, useState } from "react";

const HomeDataContext = createContext();

const initialState = {
  events: [],
  suggestedEvents: [],
  campusEvents: [],
  profileData: null,
  hasInitiallyLoaded: false,
  activeTab: "discover",
  currentIndex: 0,
  searchValue: "",
  pagination: {
    current_page: 1,
    total_pages: 1,
    has_next: false,
    loading_more: false,
  },
  campusTabAvailable: null,
  scrollPosition: 0,
};

export const HomeDataProvider = ({ children }) => {
  const [homeData, setHomeData] = useState(initialState);

  const updateHomeData = (updates) => {
    setHomeData(prev => ({ ...prev, ...updates }));
  };

  const resetHomeData = () => {
    setHomeData(initialState);
  };

  return (
    <HomeDataContext.Provider value={{ homeData, updateHomeData, resetHomeData }}>
      {children}
    </HomeDataContext.Provider>
  );
};

export const useHomeData = () => {
  const context = useContext(HomeDataContext);
  if (!context) {
    throw new Error("useHomeData must be used within HomeDataProvider");
  }
  return context;
};

