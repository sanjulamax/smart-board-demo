import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  NativeModules,
  ActivityIndicator,
} from "react-native";
import {
  Canvas,
  Path,
  useTouchHandler,
  Skia,
} from "@shopify/react-native-skia";

// Access our Java Module
const { InkRecognition } = NativeModules;

export default function App() {
  const [paths, setPaths] = useState([]);
  const [currentStrokes, setCurrentStrokes] = useState([]);
  const [recognizedText, setRecognizedText] = useState("Write here...");
  const [language, setLanguage] = useState("en-US"); // Default English
  const [loading, setLoading] = useState(false);

  const timerRef = useRef(null);

  // 1. Download AI Models on Startup
  useEffect(() => {
    const downloadModels = async () => {
      if (!InkRecognition) {
        console.error("Native Module not found! Rebuild the app.");
        return;
      }
      try {
        setLoading(true);
        console.log("Downloading Models...");
        await InkRecognition.downloadModel("en-US"); // English
        await InkRecognition.downloadModel("si"); // Sinhala
        setLoading(false);
        console.log("Models Ready!");
      } catch (e) {
        console.error("Download Failed:", e);
        setLoading(false);
      }
    };
    downloadModels();
  }, []);

  // 2. Touch Handler (Drawing + Timer Logic)
  const touchHandler = useTouchHandler({
    onStart: ({ x, y }) => {
      // User started writing -> STOP the auto-convert timer
      if (timerRef.current) clearTimeout(timerRef.current);

      const newPath = Skia.Path.Make();
      newPath.moveTo(x, y);
      setPaths((old) => [...old, { path: newPath, color: "black" }]);
      setCurrentStrokes((old) => [...old, [{ x, y, t: Date.now() }]]);
    },
    onActive: ({ x, y }) => {
      const currentPath = paths[paths.length - 1];
      currentPath?.path.lineTo(x, y);
      const currentStroke = currentStrokes[currentStrokes.length - 1];
      currentStroke?.push({ x, y, t: Date.now() });
    },
    onEnd: () => {
      // User lifted pen -> START the timer
      // If they don't touch again in 800ms, we convert.
      timerRef.current = setTimeout(autoConvert, 800);
    },
  });

  // 3. The Recognition Function
  const autoConvert = async () => {
    if (!InkRecognition || currentStrokes.length === 0) return;
    try {
      const text = await InkRecognition.recognize(language, currentStrokes);
      if (text) {
        setRecognizedText(text); // Update text
        setPaths([]); // Clear ink
        setCurrentStrokes([]); // Clear data
      }
    } catch (e) {
      console.error("Recognition Error:", e);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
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

      {/* Result Display */}
      <View style={styles.resultBox}>
        {loading ? (
          <ActivityIndicator color="blue" />
        ) : (
          <Text style={styles.resultText}>{recognizedText}</Text>
        )}
      </View>

      {/* Canvas */}
      <View style={styles.canvasContainer}>
        <Canvas style={{ flex: 1 }} onTouch={touchHandler}>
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
        <Text style={styles.hint}>Write & wait 1 second...</Text>
      </View>
    </View>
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
