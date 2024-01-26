require("dotenv").config();
const express = require("express");
const app = express();
const PORT = process.env.PORT || 3000;

const fs = require("fs");
const OpenAI = require("openai");

const openai = new OpenAI({ apiKey: process.env.REACT_APP_API_KEY });

async function createTranscription() {
  const transcription = await openai.audio.transcriptions.create({
    file: fs.createReadStream("audio.mp3"),
    model: "whisper-1",
  });

  console.log(transcription.text);
}

// Middleware
app.use(express.json());

console.log("No REACT_APP_API_KEY yet:", process.env.REACT_APP_API_KEY);

if (process.env.NODE_ENV !== "production") {
  require("dotenv").config();
}

console.log("Value for REACT_APP_API_KEY is:", process.env.REACT_APP_API_KEY);

app.listen(PORT, () => {
  console.log(`Server is listening on port ${PORT}`);
});

app.post("/create_transcript", (req, res, next) => {
  console.log(req.body);
  const response = createTranscription();
  console.log(response);
  res.status(201).json({
    message: "Transcription created successfully!",
  });
});
