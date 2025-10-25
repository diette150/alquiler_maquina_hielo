import express from "express";
import http from "http";
import { Server } from "socket.io";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import Produccion from "./models/Produccion.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Opcional: servir frontend estático si pones los archivos en backend/public
import path from "path";
import { fileURLToPath } from "url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(path.join(__dirname, "public"))); // si pones frontend aquí

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Conexión a MongoDB
const MONGO_URI = process.env.MONGO_URI;
mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(()=> console.log("Conectado a MongoDB"))
  .catch(err => console.error("Error MongoDB:", err));

// SOCKET.IO: conexión
io.on("connection", (socket) => {
  console.log("Socket conectado:", socket.id);
  socket.on("subscribe", (room) => {
    socket.join(room);
  });
});

// RUTAS

// ping para que el ESP verifique backend
app.get("/api/ping", (req, res) => res.sendStatus(200));

// Producción: guardar en MongoDB (ESP envía aquí al terminar ciclo FRIO->CALOR)
app.post("/api/produccion", async (req, res) => {
  try {
    const { machineID, produccion, fecha } = req.body;
    // fecha puede venir como string; convertimos a Date
    const fechaDate = fecha ? new Date(fecha) : new Date();
    const p = await Produccion.create({
      machineID,
      produccion,
      fecha: fechaDate
    });
    // emitir a clientes conectados (frontend)
    io.emit("nuevaProduccion", p);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error("Error /api/produccion:", e);
    return res.status(500).json({ ok: false, error: e.message });
  }
});

// SCADA: recibe data cada 10s (no guarda) y la retransmite via socket
app.post("/api/scada", (req, res) => {
  try {
    const data = req.body; // { machineID, estado, tiempoRestante }
    // reenviar a todos; clientes pueden filtrar por machineID
    io.emit("updateScada", data);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error("Error /api/scada:", e);
    return res.status(500).json({ ok: false, error: e.message });
  }
});

// Obtener producciones (general)
app.get("/api/producciones", async (req, res) => {
  try {
    const prods = await Produccion.find().sort({ fecha: -1 }).limit(1000);
    res.json(prods);
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Producciones por maquina
app.get("/api/producciones/:machineID", async (req, res) => {
  try {
    const { machineID } = req.params;
    const prods = await Produccion.find({ machineID }).sort({ fecha: -1 }).limit(1000);
    res.json(prods);
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

const PORT = process.env.PORT || 3100;
server.listen(PORT, ()=> console.log("Backend escuchando en puerto", PORT));