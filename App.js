import {
  ActivityIndicator,
  Text,
  View,
  StyleSheet,
  FlatList,
  SafeAreaView,
  SectionList,
  Pressable,
} from "react-native";
import React, { useState, useEffect } from "react";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system";
import { FontAwesome } from "@expo/vector-icons";
import uuid from "react-native-uuid";

export default function App() {
  const [recording, setRecording] = useState(null);
  const [recordingStatus, setRecordingStatus] = useState("idle");
  const [audioPermission, setAudioPermission] = useState(null);
  const [recordingPath, setRecordingPath] = useState(null);
  const [filename, setFilename] = useState(null);
  const [mealString, setMealString] = useState("");
  const [mealData, setMealData] = useState([]);
  const [loading, setLoading] = useState(null);

  useEffect(() => {
    // Ask to grant recording permission upon first render
    async function getPermission() {
      await Audio.requestPermissionsAsync()
        .then((permission) => {
          console.log("Permission Granted: " + permission.granted);
          setAudioPermission(permission.granted);
        })
        .catch((error) => {
          console.log(error);
        });
    }

    // Call function to get permission
    getPermission();
    // Cleanup upon first render
    return () => {
      if (recording) {
        stopRecording();
      }
    };
  }, []);

  async function startRecording() {
    try {
      // needed for IoS
      if (audioPermission) {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
        });
      }

      const newRecording = new Audio.Recording();
      console.log("Starting Recording");
      await newRecording.prepareToRecordAsync(
        Audio.RECORDING_OPTIONS_PRESET_HIGH_QUALITY
      );
      await newRecording.startAsync();
      setRecording(newRecording);
      setRecordingStatus("recording");
    } catch (error) {
      console.error("Failed to start recording", error);
    }
  }

  async function stopRecording() {
    console.log("attempting to stop recording");
    try {
      if (recordingStatus === "recording") {
        console.log("Stopping Recording");
        await recording.stopAndUnloadAsync();
        const recordingUri = recording.getURI();
        console.log(recordingUri);

        // Create a file name for the recording
        const recordingFilename = `recording-${Date.now()}.mp3`;
        setFilename(recordingFilename);
        console.log(recordingFilename);
        // Move the recording to the new directory with the new file name
        console.log("making directory");
        console.log(FileSystem.documentDirectory);

        await FileSystem.makeDirectoryAsync(
          FileSystem.documentDirectory + "recordings/",
          { intermediates: true }
        );
        console.log("moving recording");
        setRecordingPath(
          FileSystem.documentDirectory + "recordings/" + `${recordingFilename}`
        );
        await FileSystem.moveAsync({
          from: recordingUri,
          to:
            FileSystem.documentDirectory +
            "recordings/" +
            `${recordingFilename}`,
        });

        console.log("done with await statements, resetting values");
        // reset our states to record again
        setRecording(null);
        setRecordingStatus("stopped");
        console.log("Recording stopped");
      }
    } catch (error) {
      console.error("Failed to stop recording", error);
    }
  }

  async function handleRecordButtonPress() {
    if (recording) {
      const audioUri = await stopRecording(recording);
      if (audioUri) {
        console.log("Saved audio file to", savedUri);
      }
    } else {
      await startRecording();
    }
  }

  async function handleSendDataButtonPress() {
    const apiKey = process.env.EXPO_PUBLIC_OPEN_AI_API_KEY;
    console.log("using API KEY", apiKey);
    console.log("sending data to OpenAI");
    const url = "https://api.openai.com/v1/audio/transcriptions";

    const fileUri = recordingPath.replace("file://", "");
    const file = { uri: fileUri, name: filename, type: "audio/mp3" };
    const formData = new FormData();
    formData.append("model", "whisper-1");
    formData.append("file", file);
    formData.append("response_format", "json");
    console.log("FETCHING FROM OPENAI");

    setLoading(true);
    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      headers: {
        Authorization: "Bearer " + apiKey,
        "Content-Type": "multipart/form-data",
      },
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      setLoading(false);
      throw new Error("Request failed: ", res.message);
    }
    setLoading(false);
    console.log("RESPONSE FROM OPENAI");
    const json = await res.json();
    console.log("json: ");
    console.log(json);

    console.log(json.text);
    parseDataFromOpenAI(json["text"]);
  }

  function getMealType(string) {
    const mealsFound = [];
    ["breakfast", "lunch", "dinner", "snack"].map((meal) => {
      if (string.toLowerCase().includes(meal)) {
        mealsFound.push(meal);
      }
    });
    return mealsFound[0];
  }

  function getHealthiness(string) {
    const healthiness = [];
    // Need to do this order, otherwise healthiness[0] will grab healthy if you say unhealthy
    ["unhealthy", "neutral", "healthy"].map((rating) => {
      if (string.toLowerCase().includes(rating)) {
        healthiness.push(rating);
      }
    });
    return healthiness[0];
  }

  function extractMealItems(baseString, mealType, healthiness) {
    const trimmedString = baseString
      .toLowerCase()
      .replace(mealType.toLowerCase(), "")
      .replace(healthiness.toLowerCase(), "")
      .trim();
    return trimmedString;
  }

  function formatMealData(string) {
    const cleanString = string
      .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "")
      .replace(/\s{2,}/g, " ");
    return cleanString
      .trim()
      .split(" ")
      .map((str) => str)
      .join(", ");
  }

  function parseDataFromOpenAI(string) {
    const stringToParse = string.toLowerCase();
    console.log("string to parse: ", stringToParse);
    setMealString(stringToParse);

    const mealType = getMealType(stringToParse) || "Unknown meal type";
    const healthiness = getHealthiness(stringToParse) || "Unknown healthiness";
    const mealItems = extractMealItems(stringToParse, mealType, healthiness);
    const formattedMealData = formatMealData(mealItems);
    console.log("data for rendering: ", mealType, mealItems, healthiness);
    const uniqueId = uuid.v4();
    console.log("id for this meal: ", uniqueId);
    const parsedData = [
      {
        id: uniqueId,
        mealType,
        foods: formattedMealData,
        healthiness,
      },
    ];
    console.log("parsedData:", parsedData);
    const updatedMealData = [...mealData, ...parsedData];
    console.log(JSON.stringify(updatedMealData));
    setMealData(updatedMealData);
  }

  const mealNameToLetterMap = {
    breakfast: "B",
    lunch: "L",
    dinner: "D",
    snack: "S",
  };
  const healthinessToNumberOfStarsMap = {
    healthy: 3,
    neutral: 2,
    unhealthy: 1,
  };
  const HealthinessStarIcon = (number) => (
    <View style={styles.starContainer}>
      {new Array(number).fill(
        <FontAwesome
          style={styles.star}
          name={"star"}
          size={16}
          color="white"
        />
      )}
    </View>
  );
  // const DATA = [
  //   {
  //     id: 1,
  //     mealType: "Breakfast",
  //     foods: "Bacon, 2 Eggs, Coffee",
  //     healthiness: "Neutral",
  //   },
  // ];
  function handleRemoveItem(nativeEvent, id) {
    console.log("nativeEvent target? ", nativeEvent.target);
    console.log("CLICK handle remove for ", id);
    console.log("mealData: ", JSON.stringify(mealData));
    const mealsToKeep = mealData.filter((meal) => meal.id != id);
    console.log("mealsToKeep: ", JSON.stringify(mealsToKeep));
    setMealData(mealsToKeep);
  }
  function clearAllMeals() {
    console.log("clearing all meals");
    setMealData([]);
  }

  const Item = ({ id, mealType, healthiness, foods }) => (
    <View style={styles.mealItemRow} key={id}>
      {/* <Text style={styles.mealType}>ID: {id}</Text> */}
      <Text style={styles.date}>{new Date().toDateString()}</Text>
      <Text style={styles.mealType}>
        {mealNameToLetterMap[mealType.toLowerCase()]}
      </Text>
      <Text style={styles.foods}>{foods}</Text>
      <Text style={styles.healthiness}>
        {HealthinessStarIcon(
          healthinessToNumberOfStarsMap[healthiness.toLowerCase()]
        )}
      </Text>
      <Pressable
        onPress={(e) => handleRemoveItem(e, id)}
        style={({ pressed }) => [
          {
            backgroundColor: pressed ? "red" : "green",
          },
          { borderRadius: 6, padding: 6 },
        ]}
      >
        <FontAwesome name="trash" size={16}></FontAwesome>
      </Pressable>
    </View>
  );
  //// How to save multiple meals?
  //// How to delete a meal?

  return (
    <>
      {/* Instruction SECTION */}
      <View style={styles.container}>
        <View>
          <Text style={styles.mealSectionHeader}>How to record your meals</Text>
          <Text>1) State the type of meal (breakfast lunch dinner)</Text>
          <Text>2) State food items (e.g., eggs, bacon, coffee)</Text>
          <Text>3) State healthiness level (unhealthy neutral healthy)</Text>
        </View>
      </View>
      {/* Button SECTION */}
      <View style={styles.buttonSectionContainer}>
        <View style={styles.buttonWrapper}>
          <Pressable style={styles.button} onPress={handleRecordButtonPress}>
            <FontAwesome
              name={recording ? "stop-circle" : "microphone"}
              size={32}
              color="white"
            />
          </Pressable>
          <Text
            style={styles.buttonLabelText}
          >{`Status: ${recordingStatus}`}</Text>
        </View>

        <View style={styles.buttonWrapper}>
          <Pressable style={styles.button} onPress={handleSendDataButtonPress}>
            <FontAwesome name={"mail-forward"} size={32} color="white" />
          </Pressable>
          {loading ? <ActivityIndicator size="small" color="#0000ff" /> : null}
          <Text style={styles.buttonLabelText}>Translate</Text>
        </View>
      </View>
      {/* MEAL LIST SECTION */}
      <SafeAreaView style={styles.container}>
        <Text style={styles.mealSectionHeader}>Your Meals</Text>
        <Text>Debug: {mealString}</Text>
        <Pressable onPress={clearAllMeals}>
          <Text>Clear all meals</Text>
        </Pressable>
        <FlatList
          data={mealData}
          renderItem={({ item }) => (
            <Item
              id={item.id}
              mealType={item.mealType}
              foods={item.foods}
              healthiness={item.healthiness}
            />
          )}
          keyExtractor={(item) => item.id}
        />
      </SafeAreaView>
      {/* <SafeAreaView style={styles.container}>
        <Text style={{ fontWeight: "bold", fontSize: 30, marginBottom: 4 }}>
          Your Meals
        </Text>
        <Text>Debug: {mealString}</Text>
        <SectionList
          contentContainerStyle={styles.mealSectionContainer}
          sections={mealData}
          keyExtractor={(item, index) => item + index}
          renderItem={({ item }) => (
            <View style={styles.item}>
              <Text style={styles.mealText}>{item}</Text>
            </View>
          )}
          renderSectionHeader={({ section: { title } }) => (
            <Text style={styles.mealSectionHeader}>{title}</Text>
          )}
        />
      </SafeAreaView> */}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonSectionContainer: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "center",
    padding: 10,
    margin: 8,
  },
  buttonWrapper: {
    flexDirection: "column",
    margin: 8,
  },
  button: {
    alignItems: "center",
    justifyContent: "center",
    width: 64,
    height: 64,
    borderRadius: 64,
    backgroundColor: "green",
  },
  mealItemRow: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "center",
    padding: 10,
    margin: 8,
  },
  date: {
    marginRight: 12,
  },
  mealType: {
    marginRight: 12,
    fontWeight: "bold",
  },
  foods: {
    marginRight: 12,
  },
  healthiness: {
    // borderColor: "green",
  },
  mealSectionContainer: {
    flexDirection: "column",
    alignItems: "flex-start",
  },
  starContainer: {
    flexDirection: "row",
  },
  star: {
    alignItems: "center",
    justifyContent: "center",
    marginRight: 4,
    width: 16,
    height: 16,
    borderRadius: 50,
    color: "grey",
  },
  item: {
    margin: 4,
    padding: 8,
    borderWidth: 1,
    borderColor: "green",
    borderRadius: 30,
  },
  mealSectionHeader: {
    fontWeight: "bold",
    fontSize: 24,
    marginBottom: 4,
  },
  mealText: {
    fontSize: 16,
  },
  buttonLabelText: {
    marginTop: 16,
  },
  removeButton: {
    color: "white",
  },
});
