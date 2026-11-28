import { Router } from "express";
import { currentUser, login, logout, signup } from "../controllers/auth.controller";

const router = Router();

router.post("/signup", signup);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", currentUser);

export default router;
