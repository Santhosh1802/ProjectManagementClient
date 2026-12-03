import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type { ThemeColorKey } from "@/config/themeColors"

export type Theme = "dark" | "light" | "system"
export type ColorTheme = "zinc" | "slate" | "indigo" | "emerald" | "rose"
export type BorderRadiusPreset = "sharp" | "subtle" | "rounded" | "soft" | "pill"
export type UiStyleVariant = "default" | "flat" | "elevated" | "glass"

interface ThemeState {
  theme: Theme
  colorTheme: ColorTheme
  primaryColor: ThemeColorKey
  secondaryColor: ThemeColorKey
  borderRadius: BorderRadiusPreset
  uiStyle: UiStyleVariant
}

const initialState: ThemeState = {
  theme: "system",
  colorTheme: "indigo",
  primaryColor: "indigo",
  secondaryColor: "teal",
  borderRadius: "rounded",
  uiStyle: "default",
}

const themeSlice = createSlice({
  name: "theme",
  initialState,
  reducers: {
    setTheme: (state, action: PayloadAction<Theme>) => {
      state.theme = action.payload
    },
    setColorTheme: (state, action: PayloadAction<ColorTheme>) => {
      state.colorTheme = action.payload
    },
    setPrimaryColor: (state, action: PayloadAction<ThemeColorKey>) => {
      state.primaryColor = action.payload
    },
    setSecondaryColor: (state, action: PayloadAction<ThemeColorKey>) => {
      state.secondaryColor = action.payload
    },
    setBorderRadius: (state, action: PayloadAction<BorderRadiusPreset>) => {
      state.borderRadius = action.payload
    },
    setUiStyle: (state, action: PayloadAction<UiStyleVariant>) => {
      state.uiStyle = action.payload
    },
  },
})

export const {
  setTheme,
  setColorTheme,
  setPrimaryColor,
  setSecondaryColor,
  setBorderRadius,
  setUiStyle,
} = themeSlice.actions

export default themeSlice.reducer
