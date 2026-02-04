import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  NativeModules,
  ActivityIndicator,
} from "react-native";
import { Canvas, Path, Skia, SkPath } from "@shopify/react-native-skia";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";

// Access our Java Module
const { InkRecognition } = NativeModules;

export default function App() {
  const [paths, setPaths] = useState<{ path: SkPath; color: string }[]>([]);
  const [recognizedText, setRecognizedText] = useState("Write here...");
  const [language, setLanguage] = useState("en-US");
  const [loading, setLoading] = useState(false);

  // REFS (These hold the real data for the AI instantly)
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const currentPathRef = useRef<SkPath | null>(null);
  const currentStrokePointsRef = useRef<{ x: number; y: number; t: number }[]>(
    [],
  );
  const allStrokesRef = useRef<{ x: number; y: number; t: number }[][]>([]);

  useEffect(() => {
    const downloadModels = async () => {
      if (!InkRecognition) return;
      try {
        setLoading(true);
        console.log("Downloading Models...");
        await InkRecognition.downloadModel("en-US");
        await InkRecognition.downloadModel("si");
        setLoading(false);
        console.log("Models Ready!");
      } catch (e) {
        console.error("Download Failed:", e);
        setLoading(false);
      }
    };
    downloadModels();
  }, []);

  const autoConvert = async () => {
    // Read directly from Ref to ensure we have the latest stroke
    const strokesToSend = allStrokesRef.current;

    if (!InkRecognition || strokesToSend.length === 0) return;

    try {
      const text = await InkRecognition.recognize(language, strokesToSend);
      if (text) {
        setRecognizedText(text);
        setPaths([]); // Clear Visuals
        allStrokesRef.current = []; // Clear Data Ref
      }
    } catch (e) {
      console.error("Recognition Error:", e);
    }
  };

  const panGesture = Gesture.Pan()
    .onBegin((event) => {
      if (timerRef.current) clearTimeout(timerRef.current);

      // Start new visual path
      const newPath = Skia.Path.Make();
      newPath.moveTo(event.x, event.y);
      currentPathRef.current = newPath;

      // Start new data stroke
      currentStrokePointsRef.current = [
        { x: event.x, y: event.y, t: Date.now() },
      ];

      // Update UI
      setPaths((old) => [...old, { path: newPath, color: "black" }]);
    })
    .onUpdate((event) => {
      if (currentPathRef.current) {
        // Update visual
        currentPathRef.current.lineTo(event.x, event.y);

        // Update data
        currentStrokePointsRef.current.push({
          x: event.x,
          y: event.y,
          t: Date.now(),
        });

        // Force re-render (Visual only)
        // Optimization: In a real app, use useSharedValue for smoother performance,
        // but this is fine for a demo.
        setPaths((old) => [...old]);
      }
    })
    .onEnd(() => {
      // Push the finished stroke to the History Ref
      if (currentStrokePointsRef.current.length > 0) {
        allStrokesRef.current.push([...currentStrokePointsRef.current]);
      }

      currentPathRef.current = null;
      currentStrokePointsRef.current = [];

      // Start 800ms timer
      timerRef.current = setTimeout(autoConvert, 800);
    })
    .minDistance(0);

  return (
    // CRITICAL: Must wrap in GestureHandlerRootView for Android
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>
            AI Board ({language === "si" ? "Sinhala" : "English"})
          </Text>
          <View style={styles.langContainer}>
            <TouchableOpacity
              onPress={() => setLanguage("en-US")}
              style={[styles.btn, language === "en-US" && styles.active]}
            >
              <Text style={styles.btnTxt}>English</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setLanguage("si")}
              style={[styles.btn, language === "si" && styles.active]}
            >
              <Text style={styles.btnTxt}>Sinhala</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.resultBox}>
          {loading ? (
            <ActivityIndicator color="blue" />
          ) : (
            <Text style={styles.resultText}>{recognizedText}</Text>
          )}
        </View>

        <View style={styles.canvasContainer}>
          <GestureDetector gesture={panGesture}>
            <Canvas style={{ flex: 1 }}>
              {paths.map((p, i) => (
                <Path
                  key={i}
                  path={p.path}
                  color={p.color}
                  style="stroke"
                  strokeWidth={4}
                />
              ))}
            </Canvas>
          </GestureDetector>
          <Text style={styles.hint}>Write & wait 1 second...</Text>
        </View>
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F0F0F0", paddingTop: 40 },
  header: { alignItems: "center", marginBottom: 10 },
  title: { fontSize: 20, fontWeight: "bold", color: "#333" },
  langContainer: { flexDirection: "row", marginTop: 10, gap: 15 },
  btn: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    backgroundColor: "#ddd",
    borderRadius: 20,
  },
  active: { backgroundColor: "#2196F3" },
  btnTxt: { color: "white", fontWeight: "bold" },
  resultBox: {
    backgroundColor: "white",
    marginHorizontal: 15,
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    minHeight: 60,
    elevation: 2,
  },
  resultText: { fontSize: 32, fontWeight: "bold", color: "black" },
  canvasContainer: {
    flex: 1,
    margin: 15,
    backgroundColor: "white",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ccc",
    overflow: "hidden",
  },
  hint: { position: "absolute", bottom: 10, right: 10, color: "#aaa" },
});
