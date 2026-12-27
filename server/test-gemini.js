
require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

async function testGemini() {
  console.log("API key loaded:", Boolean(process.env.GEMINI_API_KEY));
  console.log("Model:", process.env.GEMINI_MODEL);

  try {
    const start = Date.now();

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL,
      contents: "Reply with exactly: Gemini is working.",
      config: {
        temperature: 0,
        maxOutputTokens: 30,
        httpOptions: {
          timeout: 60000,
          retryOptions: {
            attempts: 1,
          },
        },
      },
    });

    console.log("Response:", response.text);
    console.log("Time:", Date.now() - start, "ms");
  } catch (error) {
    console.error("Gemini test failed:", {
      name: error.name,
      message: error.message,
      status: error.status,
      cause: error.cause?.code,
    });
  }
}

testGemini();
