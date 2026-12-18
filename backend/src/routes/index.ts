import { Router } from "express";
import authRoutes from "./auth.routes";
import adminRoutes from "./admin.routes";
import assignmentRoutes from "./assignment.routes";
import catalogRoutes from "./catalog.routes";
import clarificationRoutes from "./clarification.routes";
import noticeRoutes from "./notice.routes";
import notificationRoutes from "./notification.routes";
import requestRoutes from "./request.routes";
import reportRoutes from "./report.routes";
import resolutionRoutes from "./resolution.routes";
import userRoutes from "./user.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/admin", adminRoutes);
router.use("/assignments", assignmentRoutes);
router.use("/catalog", catalogRoutes);
router.use("/clarifications", clarificationRoutes);
router.use("/notifications", notificationRoutes);
router.use("/notices", noticeRoutes);
router.use("/requests", requestRoutes);
router.use("/reports", reportRoutes);
router.use("/resolutions", resolutionRoutes);
router.use("/users", userRoutes);

export default router;
