// Path: src/routes/customer.routes.ts
import { Router } from "express";
import multer from "multer";
import {
  uploadCustomers,
  uploadOrders,
  listCustomers,
  dashboardStats,
  customerInsights,
} from "@/controllers/customer.controller";

const router = Router();

// Store file in memory (buffer) — no disk writes on Railway
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "text/csv" || file.originalname.endsWith(".csv")) {
      cb(null, true);
    } else {
      cb(new Error("Only CSV files are accepted"));
    }
  },
});

router.post("/upload", upload.single("file"), uploadCustomers);
router.post("/upload-orders", upload.single("file"), uploadOrders);
router.get("/", listCustomers);
router.get("/dashboard-stats", dashboardStats);
router.get("/stats", dashboardStats);
router.get("/insights", customerInsights);

export default router;