const express = require("express");
const prisma = require("../prisma");
const { verificarToken, permitirRoles } = require("../middleware/auth");

const router = express.Router();
router.use(verificarToken);
router.use(permitirRoles("ADMINISTRADOR"));

const ROLES_VALIDOS = ["ADMINISTRADOR", "RECLUTADOR", "POSTULANTE"];

// GET /api/users — lista todos los usuarios
router.get("/", async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        nombre: true,
        email: true,
        role: true,
        createdAt: true,
        _count: {
          select: {
            vacantesCreadas: true,
            postulaciones: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al listar usuarios" });
  }
});

// PUT /api/users/:id/role — cambiar rol de un usuario
router.put("/:id/role", async (req, res) => {
  try {
    const { role } = req.body;
    if (!role || !ROLES_VALIDOS.includes(role)) {
      return res.status(400).json({ error: "Rol inválido", validos: ROLES_VALIDOS });
    }
    const id = Number(req.params.id);
    if (id === req.user.id) {
      return res.status(400).json({ error: "No puedes cambiar tu propio rol" });
    }
    const user = await prisma.user.update({
      where: { id },
      data: { role },
      select: { id: true, nombre: true, email: true, role: true, createdAt: true },
    });
    res.json(user);
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Usuario no encontrado" });
    console.error(err);
    res.status(500).json({ error: "Error al actualizar rol" });
  }
});

// DELETE /api/users/:id — eliminar usuario
router.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (id === req.user.id) {
      return res.status(400).json({ error: "No puedes eliminar tu propia cuenta" });
    }
    await prisma.user.delete({ where: { id } });
    res.json({ ok: true });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Usuario no encontrado" });
    console.error(err);
    res.status(500).json({ error: "Error al eliminar usuario" });
  }
});

module.exports = router;
