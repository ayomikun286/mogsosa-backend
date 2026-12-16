import express from "express";
import memberAuth from "../../middleware/memberAuth.js";

import {
  getMyYearSet,
} from "../../controllers/Member/yearSetController.js";

const router = express.Router();


// /api/member/year-set
router.get("/", memberAuth, getMyYearSet);

export default router;