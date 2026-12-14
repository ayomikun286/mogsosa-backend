import sendEmail from "./emailService.js";
import verificationTemplate from "./templates/verificationTemplate.js";

const testEmail = async () => {
  try {
    const html = verificationTemplate({
      firstName: "Ayomikun",
      verificationUrl: "https://example.com/verify-email",
      crestUrl: process.env.MOGSOSA_CREST_URL || "",
      schoolImageUrl: process.env.MOGSOSA_SCHOOL_IMAGE_URL || "",
    });

    await sendEmail({
      to: "edegbaiayomikun@gmail.com",
      subject: "MOGSOSA Connect — Email Design Preview",
      html,
    });

    console.log("Test email sent successfully.");
  } catch (error) {
    console.error("Test email failed:", error.message);
  }
};

testEmail();