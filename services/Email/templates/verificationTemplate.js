
import baseTemplate, {
  BRAND,
  escapeHtml,
} from "./baseTemplate.js";

const verificationTemplate = ({
  firstName,
  verificationUrl,
  crestUrl,
  schoolImageUrl,
}) => {
  const name = escapeHtml(firstName || "Member");
  const safeUrl = escapeHtml(verificationUrl);

  const content = `
    <!-- Email category -->
    <div style="
      display:inline-block;
      background-color:${BRAND.primary};
      border-left:5px solid ${BRAND.secondary};
      padding:9px 18px;
      color:#ffffff;
      font-size:12px;
      font-weight:bold;
      letter-spacing:1px;
    ">
      MEMBERSHIP SERVICES
    </div>

    <!-- Heading -->
    <h1
      class="email-heading"
      style="
        margin:22px 0 28px;
        color:${BRAND.primary};
        font-family:Georgia,serif;
        font-size:36px;
        line-height:1.2;
      "
    >
      Verify your email address
    </h1>

    <p style="
      margin:0 0 20px;
      color:#252525;
      font-family:Georgia,serif;
      font-size:20px;
    ">
      Dear ${name},
    </p>

    <p style="
      margin:0 0 16px;
      color:${BRAND.text};
      font-size:15px;
      line-height:1.8;
    ">
      Thank you for registering with MOGSOSA Connect.
      We're pleased to welcome you to our alumni community.
    </p>

    <p style="
      margin:0 0 25px;
      color:${BRAND.text};
      font-size:15px;
      line-height:1.8;
    ">
      To continue with your registration, please confirm
      that this email address belongs to you.
    </p>

    <!-- Verification information -->
    <table
      role="presentation"
      width="100%"
      bgcolor="#fff8e8"
      style="
        background-color:#fff8e8;
        border:1px solid #ead9a8;
        border-radius:8px;
      "
    >
      <tr>
        <td style="padding:20px;">
          <div style="
            color:${BRAND.primary};
            font-family:Georgia,serif;
            font-size:21px;
            font-weight:bold;
            margin-bottom:8px;
          ">
            Email Verification
          </div>

          <div style="
            color:#454545;
            font-size:14px;
            line-height:1.7;
          ">
            Use the button below to verify your email address
            and continue your membership registration.
          </div>
        </td>
      </tr>
    </table>

    <!-- Button -->
    <table
      role="presentation"
      align="center"
      style="margin:28px auto 20px;"
    >
      <tr>
        <td
          align="center"
          bgcolor="${BRAND.primary}"
          style="
            background-color:${BRAND.primary};
            border:3px solid ${BRAND.secondary};
            border-radius:7px;
          "
        >
          <a
            href="${safeUrl}"
            target="_blank"
            class="email-button"
            style="
              display:inline-block;
              padding:16px 34px;
              color:#ffffff;
              font-size:16px;
              font-weight:bold;
              text-decoration:none;
            "
          >
            Verify Email Address
          </a>
        </td>
      </tr>
    </table>

    <p style="
      margin:0 0 25px;
      color:#666666;
      font-family:Georgia,serif;
      font-size:13px;
      font-style:italic;
      line-height:1.7;
      text-align:center;
    ">
      If the button does not work, copy and paste the
      verification link into your browser.
    </p>

    <div style="
      border-top:1px solid #e5e5e5;
      padding-top:25px;
    ">
      <p style="
        margin:0;
        color:#252525;
        font-family:Georgia,serif;
        font-size:16px;
        line-height:1.7;
      ">
        Warm regards,<br />

        <strong style="color:${BRAND.primary};">
          MOGSOSA Connect Team
        </strong>
      </p>
    </div>
  `;

  return baseTemplate({
    preheader: "Verify your email address to continue your MOGSOSA registration.",
    content,
    crestUrl,
    schoolImageUrl,
  });
};

export default verificationTemplate;
