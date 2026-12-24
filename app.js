import "./config/env.js";

import mongoose from "mongoose";
import session from "express-session";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import indexRoutes  from "./routes/index.js";
import {corsOptions} from "./config/cors.js";
import {sessionConfig} from "./config/session.js";
import connectDB from "./config/db.js";
import dns from "dns";
import authRoutes from "./routes/Auth/authRoutes.js";
import handleUploadErrors from "./middleware/handleUploadErrors.js";


import adminRoute from "./routes/Admin/adminRoute.js";
import membersRoute from "./routes/member/memberRoutes.js";
import yearSetRoutes from "./routes/YearSet/yearSetRoutes.js";
import announcementRoutes from "./routes/announcement/announcementRoutes.js";
import socialMediaLinkRoutes from "./routes/SocialMedia/socialMediaLinkRoutes.js";
import mediaRoutes from "./routes/mediaRoutes.js";
import heritageRoutes from "./routes/heritageRoutes.js";
import eventRoute from "./routes/Event/eventRoutes.js";
import document from "./routes/documentRoutes.js";
dns.setServers(["8.8.8.8", "1.1.1.1"]);
dns.setDefaultResultOrder("ipv4first");
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cookieParser());
app.use(express.json());
app.use(cors(corsOptions));
app.use(session(sessionConfig));



app.use(indexRoutes);
app.use("/api/auth", authRoutes);

app.use("/api/year-sets", yearSetRoutes);
app.use("/api/admin", adminRoute)
app.use("/api/member", membersRoute)
app.use("/api/announcements", announcementRoutes);
app.use("/api/social-media-links", socialMediaLinkRoutes);
app.use("/api/media", mediaRoutes);
app.use("/api/heritage", heritageRoutes);

app.use("/api/events", eventRoute)
app.use("/api/document", document)




app.use(handleUploadErrors);


 const startServer = async () => {
  try {
    await connectDB();

    
    // ========================================
    // INITIALIZE SERVER
    // ========================================

    // await initializeGeoLocation();

    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });

  } catch (error) {
    console.error("❌ Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();


