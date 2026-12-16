import express from "express";
import memberAuth from "../../middleware/memberAuth.js";


import {
  updateVisibility,
  getClassSetDirectory,
  getGeneralDirectory,
} from "../../controllers/Member/directoryController.js";

import { downloadMemberData } from "../../controllers/Member/downloadMemberDataController.js";

const router = express.Router();
// /api/member/directory/ =====
// ============================ //


router.put("/visibility", memberAuth, updateVisibility);
router.get("/download-data", memberAuth, downloadMemberData);

// Class Set Directory
router.get("/class-set", memberAuth, getClassSetDirectory);

// General Member Directory
router.get("/all", memberAuth, getGeneralDirectory);
export default router;