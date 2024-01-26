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
    // const fileUri = recordingPath.replace("file://", "");
    // const file = { uri: fileUri, name: filename, type: "audio/mp3" };
    // const formData = new FormData();
    // formData.append("model", "whisper-1");
    // formData.append("file", file);
    // formData.append("response_format", "json");
    // // SEND DATA TO NODE
    // const responseFromNode = await fetch(
    //   "http://localhost:3000/create_transcription",
    //   {
    //     headers: {
    //       "Content-Type": "multipart/form-data",
    //     },
    //     method: "POST",
    //     body: formData,
    //   }
    // );
    // if (!responseFromNode.ok) {
    //   throw new Error("Request failed: ", responseFromNode.message);
    // }
    // const json = await responseFromNode.json();
    // console.log(json);

    // OLD STUFF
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
    console.log("json: ", json);

    // ////////////////////////////////////////////////////
    // const file = {
    //   uri: fileUri,
    //   name: "recording.m4a",
    //   type: "audio/m4a",
    //   // name: fileName,
    //   // type: "audio/mp3",
    // };
    // console.log(file);

    // form.append("file", new Blob([file]), { type: "audio/mp3" });
    // form.append("model", "whisper-1");
    // form.append("response_format", "text");

    // const requestOptions = {
    //   method: "POST",
    //   headers: {
    //     Authorization:
    //       "Bearer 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",
    //     "Content-Type": "multipart/form-data",
    //   },
    //   body: form,
    // };

    // console.log(requestOptions);
    // console.log("form here: ", form);
    // const response = await fetch(url, requestOptions);
    // if (!response.ok) {
    //   console.log("RESPPONSE err: ", response);
    //   throw new Error("Something went wrong");
    // }
    // const json = await response.text();
    // console.log(json);
  }

  async function handleResetButtonPress() {
    console.log("resetting the recording", recording);
    setRecording(null);
    console.log("recording reset: ", recording);
  }

  return (
    <>
      <View style={styles.container}>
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
      <View>
        <FlatList
          data={[{ key: "Devin" }, { key: "Dan" }]}
          renderItem={({ item }) => <Text style={styles.item}>{item.key}</Text>}
        ></FlatList>
      </View>
      <View style={styles.container}>
        <Pressable style={styles.button} onPress={handleResetButtonPress}>
          <FontAwesome name={"undo"} size={64} color="white" />
        </Pressable>
        <Text>Reset recording</Text>
      </View>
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
