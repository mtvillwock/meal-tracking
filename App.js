import { Text, View, StyleSheet, Pressable, FlatList } from "react-native";
import React, { useState, useEffect } from "react";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system";
import { FontAwesome } from "@expo/vector-icons";

export default function App() {
  const [recording, setRecording] = useState(null);
  const [recordingStatus, setRecordingStatus] = useState("idle");
  const [audioPermission, setAudioPermission] = useState(null);
  const [recordingPath, setRecordingPath] = useState(null);
  const [filename, setFilename] = useState(null);
  const [mealString, setMealString] = useState("");
  const [mealData, setMealData] = useState([]);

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
    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      headers: {
        Authorization: "Bearer " + apiKey,
        "Content-Type": "multipart/form-data",
      },
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      throw new Error("Request failed: ", res.message);
    }
    console.log("RESPONSE FROM OPENAI");
    console.log(res);
    const json = await res.json();
    console.log("json: ");
    console.log(json);

    console.log(json.text);
    parseDataFromOpenAI(json["text"]);
  }

  function parseDataFromOpenAI(string) {
    console.log("string: ", string);
    setMealString(string);
    const splitString = string.split(", ");
    console.log(splitString);
    const parsedData = splitString.map((substring) => ({ key: substring }));
    console.log(parsedData);
    setMealData([...mealData, ...parsedData]);
  }

  return (
    <>
      <View style={styles.container}>
        <View>
          <Text>How to record your meals: </Text>
          <Text>State the type of meal (breakfast lunch dinner)</Text>
          <Text>State food items</Text>
          <Text>State the healthiness (low mid high?)</Text>
        </View>
        <Pressable style={styles.button} onPress={handleRecordButtonPress}>
          <FontAwesome
            name={recording ? "stop-circle" : "circle"}
            size={64}
            color="white"
          />
        </Pressable>
        <Text
          style={styles.recordingStatusText}
        >{`Recording status: ${recordingStatus}`}</Text>
      </View>
      {mealString && mealData ? (
        <View>
          <Text>MEALS HERE</Text>
          <Text>{mealString}</Text>
          <FlatList
            data={mealData}
            renderItem={({ item }) => (
              <Text style={styles.item}>{item.key}</Text>
            )}
          ></FlatList>
        </View>
      ) : null}
      <View style={styles.container}>
        <Pressable style={styles.button} onPress={handleSendDataButtonPress}>
          <FontAwesome name={"mail-forward"} size={64} color="white" />
        </Pressable>
        <Text>Send meal recording to OpenAI</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  button: {
    alignItems: "center",
    justifyContent: "center",
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: "green",
  },
  recordingStatusText: {
    marginTop: 16,
  },
});
