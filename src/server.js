require("dotenv").config();
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth");
const vacantesRoutes = require("./routes/vacantes");
const postulacionesRoutes = require("./routes/postulaciones");
const usersRoutes = require("./routes/users");

const app = express();

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim())
  : ["http://localhost:3000"];

app.use(
  cors({
    origin: (origin, callback) => {
      // Permitir requests sin origin (Postman, curl, server-to-server)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error(`CORS: origen no permitido: ${origin}`));
    },
    credentials: true
  })
);

app.use(express.json());

app.get("/api/health", (req, res) =>
  res.json({ ok: true, service: "ats-backend", timestamp: new Date().toISOString() })
);

app.use("/api/auth", authRoutes);
app.use("/api/vacantes", vacantesRoutes);
app.use("/api/postulaciones", postulacionesRoutes);
app.use("/api/users", usersRoutes);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`ATS Backend corriendo en puerto ${PORT}`));
