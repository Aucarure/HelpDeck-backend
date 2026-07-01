const express = require("express");
const prisma = require("../prisma");
const { verificarToken, permitirRoles } = require("../middleware/auth");

const router = express.Router();
router.use(verificarToken);

// Crear ticket (cualquier usuario autenticado = cliente)
router.post("/", async (req, res) => {
  try {
    const { titulo, descripcion } = req.body;
    if (!titulo || !descripcion) return res.status(400).json({ error: "Título y descripción son obligatorios" });

    const ticket = await prisma.ticket.create({
      data: { titulo, descripcion, clienteId: req.user.id }
    });
    res.status(201).json(ticket);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al crear ticket" });
  }
});

// Listar tickets (cliente ve los suyos, soporte/admin ven todos)
router.get("/", async (req, res) => {
  try {
    const where = req.user.role === "CLIENTE" ? { clienteId: req.user.id } : {};
    const tickets = await prisma.ticket.findMany({
      where,
      include: { cliente: { select: { id: true, nombre: true } }, asignado: { select: { id: true, nombre: true } } },
      orderBy: { createdAt: "desc" }
    });
    res.json(tickets);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al listar tickets" });
  }
});

// Ver un ticket con comentarios
router.get("/:id", async (req, res) => {
  try {
    const ticket = await prisma.ticket.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        cliente: { select: { id: true, nombre: true } },
        asignado: { select: { id: true, nombre: true } },
        comentarios: { include: { autor: { select: { id: true, nombre: true } } }, orderBy: { createdAt: "asc" } }
      }
    });
    if (!ticket) return res.status(404).json({ error: "Ticket no encontrado" });
    res.json(ticket);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al obtener ticket" });
  }
});

// Actualizar estado / asignar responsable (solo soporte/admin)
router.put("/:id", permitirRoles("SOPORTE", "ADMINISTRADOR"), async (req, res) => {
  try {
    const { estado, asignadoId } = req.body;
    const ticket = await prisma.ticket.update({
      where: { id: Number(req.params.id) },
      data: {
        ...(estado && { estado }),
        ...(asignadoId !== undefined && { asignadoId: asignadoId ? Number(asignadoId) : null })
      }
    });
    res.json(ticket);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al actualizar ticket" });
  }
});

// Eliminar ticket (solo admin)
router.delete("/:id", permitirRoles("ADMINISTRADOR"), async (req, res) => {
  try {
    await prisma.ticket.delete({ where: { id: Number(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al eliminar ticket" });
  }
});

// Agregar comentario
router.post("/:id/comentarios", async (req, res) => {
  try {
    const { texto } = req.body;
    if (!texto) return res.status(400).json({ error: "Texto requerido" });

    const comentario = await prisma.comment.create({
      data: { texto, ticketId: Number(req.params.id), autorId: req.user.id }
    });
    res.status(201).json(comentario);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al comentar" });
  }
});

module.exports = router;
