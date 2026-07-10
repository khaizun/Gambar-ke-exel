import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Set higher limit for body size to support base64 images
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // API Route: Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // API Route: Recap Bill using Gemini
  app.post("/api/recap-bill", async (req, res) => {
    try {
      const { image, prompt } = req.body;
      if (!image) {
        return res.status(400).json({ error: "Image data is required" });
      }

      // Check for Gemini API Key
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        console.error("GEMINI_API_KEY is not defined in environment variables");
        return res.status(500).json({ error: "Gemini API Key is not configured on the server." });
      }

      // Initialize Google Gen AI SDK
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      // Prepare image part
      // Image data is passed as base64 string, remove headers if standard data URI
      const base64Data = image.replace(/^data:image\/\w+;base64,/, "");
      
      // Dynamic MIME type extraction
      let mimeType = "image/jpeg";
      const mimeMatch = image.match(/^data:(image\/\w+);base64,/);
      if (mimeMatch) {
        mimeType = mimeMatch[1];
      }
      
      const imagePart = {
        inlineData: {
          mimeType: mimeType,
          data: base64Data,
        },
      };

      const systemInstruction = `You are an expert pharmaceutical billing and invoice document processing system.
Analisis gambar slip tagihan apotek yang diberikan, temukan list data tagihan, lalu lakukan translasi data menjadi objek JSON yang rapi sesuai tipe data.
Identifikasi kolom-kolom seperti:
1. Kolom tanggal (misal DD/MM/YYYY seperti 04/06/2026 atau 05/05/2026). Ambil tanggal tagihan/jatuh tempo yang relevan.
2. Kolom nomor faktur/nomor tagihan (misal SBS-2605-002504).
3. Kolom nama apotek (misal PRAPATAN FARMA AP, FARZA FARMA).
4. Kolom kota/lokasi (misal BLORA).
5. Kolom nilai uang/tagihan (misal 1,622,690.00 atau 560,052.00).

Ekstrak setiap baris ke dalam objek JSON yang sesuai skema. Pastikan angka nominal dikonversi menjadi tipe NUMBER integer murni (misal 1622690). 
Untuk nomor faktur pendek (invoiceNumberShort), ambil digit-digit serial angka terakhir yang signifikan (misal: '002504' dari 'SBS-2605-002504' atau '007511' dari yang setara).`;

      console.log("Calling Gemini API...");
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [
          imagePart,
          { text: prompt || "Ekstrak semua data tagihan apotek dari gambar ini menjadi list data terstruktur." }
        ],
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                pharmacyName: {
                  type: Type.STRING,
                  description: "Nama apotek, contoh: PRAPATAN FARMA AP, FARZA FARMA",
                },
                invoiceDate: {
                  type: Type.STRING,
                  description: "Tanggal faktur/tagihan dalam format DD/MM/YYYY, contoh: 04/06/2026",
                },
                invoiceNumber: {
                  type: Type.STRING,
                  description: "Nomor faktur lengkap, contoh: SBS-2605-002504",
                },
                invoiceNumberShort: {
                  type: Type.STRING,
                  description: "Nomor faktur pendek (6 digit terakhir), contoh: 002504",
                },
                amount: {
                  type: Type.NUMBER,
                  description: "Nilai nominal tagihan murni angka, contoh: 1622690",
                },
                location: {
                  type: Type.STRING,
                  description: "Blora atau kota asal apotek, contoh: BLORA",
                }
              },
              required: ["pharmacyName", "invoiceDate", "invoiceNumber", "amount"]
            },
          },
        },
      });

      console.log("Gemini response received");
      const extractedText = response.text;
      if (!extractedText) {
        throw new Error("No text content returned from Gemini model");
      }

      // Safe markdown JSON parser block
      let cleanJson = extractedText.trim();
      if (cleanJson.startsWith("```json")) {
        cleanJson = cleanJson.substring(7);
      } else if (cleanJson.startsWith("```")) {
        cleanJson = cleanJson.substring(3);
      }
      if (cleanJson.endsWith("```")) {
        cleanJson = cleanJson.substring(0, cleanJson.length - 3);
      }
      cleanJson = cleanJson.trim();

      const extractedData = JSON.parse(cleanJson);
      res.json({ success: true, data: extractedData });
    } catch (error) {
      console.error("Error processing bill recap:", error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : String(error) 
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
