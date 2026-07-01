const express = require("express");
const prisma = require("../prisma");
const { verificarToken, permitirRoles } = require("../middleware/auth");

const router = express.Router();
router.use(verificarToken);

// GET /api/postulaciones/vacante/:vacanteId — postulantes de una vacante (admin/reclutador)
// Definido ANTES de /:id para evitar conflicto de rutas
router.get(
  "/vacante/:vacanteId",
  permitirRoles("ADMINISTRADOR", "RECLUTADOR"),
  async (req, res) => {
    try {
      const postulaciones = await prisma.postulacion.findMany({
        where: { vacanteId: Number(req.params.vacanteId) },
        include: {
          postulante: { select: { id: true, nombre: true, email: true } }
        },
        orderBy: { createdAt: "desc" }
      });
      res.json(postulaciones);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Error al listar postulantes" });
    }
  }
);

// POST /api/postulaciones — postularse a una vacante (solo POSTULANTE)
router.post("/", permitirRoles("POSTULANTE"), async (req, res) => {
  try {
    const { vacanteId, cartaPresentacion } = req.body;
    if (!vacanteId) return res.status(400).json({ error: "vacanteId es obligatorio" });

    const vacante = await prisma.vacante.findUnique({ where: { id: Number(vacanteId) } });
    if (!vacante) return res.status(404).json({ error: "Vacante no encontrada" });
    if (vacante.estado !== "ACTIVA") {
      return res.status(400).json({ error: "La vacante no está activa" });
    }

    const postulacion = await prisma.postulacion.create({
      data: {
        postulanteId: req.user.id,
        vacanteId: Number(vacanteId),
        cartaPresentacion: cartaPresentacion || null
      },
      include: {
        vacante: { select: { id: true, titulo: true } },
        postulante: { select: { id: true, nombre: true } }
      }
    });
    res.status(201).json(postulacion);
  } catch (err) {
    if (err.code === "P2002") {
      return res.status(409).json({ error: "Ya te postulaste a esta vacante" });
    }
    console.error(err);
    res.status(500).json({ error: "Error al postularse" });
  }
});

// GET /api/postulaciones — admin/reclutador: todas; postulante: solo las suyas
router.get("/", async (req, res) => {
  try {
    const where = req.user.role === "POSTULANTE" ? { postulanteId: req.user.id } : {};
    const postulaciones = await prisma.postulacion.findMany({
      where,
      include: {
        vacante: { select: { id: true, titulo: true, ubicacion: true } },
        postulante: { select: { id: true, nombre: true, email: true } }
      },
      orderBy: { createdAt: "desc" }
    });
    res.json(postulaciones);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al listar postulaciones" });
  }
});

// GET /api/postulaciones/:id — ver postulación individual
router.get("/:id", async (req, res) => {
  try {
    const postulacion = await prisma.postulacion.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        vacante: { select: { id: true, titulo: true, descripcion: true, ubicacion: true } },
        postulante: { select: { id: true, nombre: true, email: true } }
      }
    });
    if (!postulacion) return res.status(404).json({ error: "Postulación no encontrada" });

    if (req.user.role === "POSTULANTE" && postulacion.postulanteId !== req.user.id) {
      return res.status(403).json({ error: "No tienes permiso para ver esta postulación" });
    }
    res.json(postulacion);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al obtener postulación" });
  }
});

// PUT /api/postulaciones/:id/estado — cambiar estado (admin/reclutador)
router.put("/:id/estado", permitirRoles("ADMINISTRADOR", "RECLUTADOR"), async (req, res) => {
  try {
    const { estado } = req.body;
    const validos = ["PENDIENTE", "EN_REVISION", "ENTREVISTA", "RECHAZADO", "ACEPTADO"];
    if (!estado || !validos.includes(estado)) {
      return res.status(400).json({ error: "Estado inválido", validos });
    }
    const postulacion = await prisma.postulacion.update({
      where: { id: Number(req.params.id) },
      data: { estado },
      include: {
        vacante: { select: { id: true, titulo: true } },
        postulante: { select: { id: true, nombre: true, email: true } }
      }
    });
    res.json(postulacion);
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Postulación no encontrada" });
    console.error(err);
    res.status(500).json({ error: "Error al actualizar estado" });
  }
});

// DELETE /api/postulaciones/:id — admin o el propio postulante puede retirar
router.delete("/:id", async (req, res) => {
  try {
    const postulacion = await prisma.postulacion.findUnique({
      where: { id: Number(req.params.id) }
    });
    if (!postulacion) return res.status(404).json({ error: "Postulación no encontrada" });

    if (req.user.role === "RECLUTADOR") {
      return res.status(403).json({ error: "Los reclutadores no pueden eliminar postulaciones" });
    }
    if (req.user.role === "POSTULANTE" && postulacion.postulanteId !== req.user.id) {
      return res.status(403).json({ error: "Solo puedes retirar tus propias postulaciones" });
    }

    await prisma.postulacion.delete({ where: { id: Number(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al eliminar postulación" });
  }
});

module.exports = router;
