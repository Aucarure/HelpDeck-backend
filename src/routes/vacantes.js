const express = require("express");
const prisma = require("../prisma");
const { verificarToken, permitirRoles } = require("../middleware/auth");

const router = express.Router();

// GET /api/vacantes — público, filtra por estado (default: ACTIVA)
router.get("/", async (req, res) => {
  try {
    const { estado } = req.query;
    const estadosValidos = ["ACTIVA", "PAUSADA", "CERRADA"];
    const where = estado && estadosValidos.includes(estado) ? { estado } : { estado: "ACTIVA" };

    const vacantes = await prisma.vacante.findMany({
      where,
      include: {
        creador: { select: { id: true, nombre: true } },
        _count: { select: { postulaciones: true } }
      },
      orderBy: { createdAt: "desc" }
    });
    res.json(vacantes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al listar vacantes" });
  }
});

// GET /api/vacantes/:id — público
router.get("/:id", async (req, res) => {
  try {
    const vacante = await prisma.vacante.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        creador: { select: { id: true, nombre: true } },
        _count: { select: { postulaciones: true } }
      }
    });
    if (!vacante) return res.status(404).json({ error: "Vacante no encontrada" });
    res.json(vacante);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al obtener vacante" });
  }
});

// POST /api/vacantes — solo ADMINISTRADOR y RECLUTADOR
router.post("/", verificarToken, permitirRoles("ADMINISTRADOR", "RECLUTADOR"), async (req, res) => {
  try {
    const { titulo, descripcion, requisitos, ubicacion, salario, estado } = req.body;
    if (!titulo || !descripcion || !requisitos) {
      return res.status(400).json({ error: "Título, descripción y requisitos son obligatorios" });
    }
    const estadosValidos = ["ACTIVA", "PAUSADA"];
    const vacante = await prisma.vacante.create({
      data: {
        titulo, descripcion, requisitos, ubicacion, salario,
        creadorId: req.user.id,
        ...(estado && estadosValidos.includes(estado) ? { estado } : {})
      }
    });
    res.status(201).json(vacante);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al crear vacante" });
  }
});

// PUT /api/vacantes/:id — solo ADMINISTRADOR y RECLUTADOR
router.put("/:id", verificarToken, permitirRoles("ADMINISTRADOR", "RECLUTADOR"), async (req, res) => {
  try {
    const { titulo, descripcion, requisitos, ubicacion, salario, estado } = req.body;
    const estadosValidos = ["ACTIVA", "PAUSADA", "CERRADA"];
    if (estado && !estadosValidos.includes(estado)) {
      return res.status(400).json({ error: "Estado inválido", validos: estadosValidos });
    }
    const vacante = await prisma.vacante.update({
      where: { id: Number(req.params.id) },
      data: {
        ...(titulo && { titulo }),
        ...(descripcion && { descripcion }),
        ...(requisitos && { requisitos }),
        ...(ubicacion !== undefined && { ubicacion }),
        ...(salario !== undefined && { salario }),
        ...(estado && { estado })
      }
    });
    res.json(vacante);
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Vacante no encontrada" });
    console.error(err);
    res.status(500).json({ error: "Error al actualizar vacante" });
  }
});

// DELETE /api/vacantes/:id — solo ADMINISTRADOR
router.delete("/:id", verificarToken, permitirRoles("ADMINISTRADOR"), async (req, res) => {
  try {
    await prisma.vacante.delete({ where: { id: Number(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Vacante no encontrada" });
    console.error(err);
    res.status(500).json({ error: "Error al eliminar vacante" });
  }
});

module.exports = router;
