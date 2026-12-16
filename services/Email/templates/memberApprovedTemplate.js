
import baseTemplate, {
  BRAND,
  escapeHtml,
} from "./baseTemplate.js";

const memberApprovedTemplate = ({
  firstName,
  alumniId,
  yearSetName,
  graduationYear,
  portalUrl,
  crestUrl,
  schoolImageUrl,
}) => {
  const name = escapeHtml(firstName || "Member");
  const safeAlumniId = escapeHtml(alumniId);
  const safeYearSet = escapeHtml(
    yearSetName || `Class of ${graduationYear}`
  );
  const safeYear = escapeHtml(graduationYear);
  const safePortalUrl = escapeHtml(portalUrl);

  const content = `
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
      MEMBERSHIP CONFIRMATION
    </div>

    <h1 style="
      margin:22px 0 25px;
      color:${BRAND.primary};
      font-family:Georgia,serif;
      font-size:34px;
      line-height:1.2;
    ">
      Congratulations!
    </h1>

    <p style="
      color:${BRAND.text};
      font-family:Georgia,serif;
      font-size:20px;
    ">
      Dear ${name},
    </p>

    <p style="
      color:${BRAND.text};
      font-size:15px;
      line-height:1.8;
    ">
      We are delighted to inform you that your MOGSOSA
      membership application has been reviewed and approved.
      Welcome to the MOGSOSA family!
    </p>

    <table role="presentation" width="100%" bgcolor="#fff8e8"
      style="
        background-color:#fff8e8;
        border:1px solid #ead9a8;
        border-radius:8px;
        margin:25px 0;
      ">
      <tr>
        <td align="center" style="padding:25px 15px;">
          <div style="
            color:#686868;
            font-size:12px;
            font-weight:bold;
            letter-spacing:1px;
          ">
            YOUR MOGSOSA ALUMNI ID
          </div>

          <div style="
            margin:12px 0;
            color:${BRAND.primary};
            font-family:Georgia,serif;
            font-size:28px;
            font-weight:bold;
            letter-spacing:1px;
          ">
            ${safeAlumniId}
          </div>

          <div style="
            color:${BRAND.text};
            font-size:14px;
            line-height:1.7;
          ">
            ${safeYearSet} · ${safeYear}
          </div>
        </td>
      </tr>
    </table>

    <p style="
      color:${BRAND.text};
      font-size:15px;
      line-height:1.8;
    ">
      Your account is now active. You can log in to the
      MOGSOSA Members Portal using your registered email
      address and password.
    </p>

    <table role="presentation" align="center"
      style="margin:28px auto;">
      <tr>
        <td align="center"
          bgcolor="${BRAND.primary}"
          style="
            background-color:${BRAND.primary};
            border:3px solid ${BRAND.secondary};
            border-radius:7px;
          ">
          <a href="${safePortalUrl}"
            target="_blank"
            style="
              display:inline-block;
              padding:16px 34px;
              color:#ffffff;
              font-size:16px;
              font-weight:bold;
              text-decoration:none;
            ">
            Access Members Portal
          </a>
        </td>
      </tr>
    </table>

    <div style="
      border-top:1px solid #e5e5e5;
      padding-top:25px;
    ">
      <p style="
        color:${BRAND.text};
        font-size:14px;
        line-height:1.8;
      ">
        We look forward to your participation and continued
        contribution to our alumni community.
      </p>

      <p style="
        color:${BRAND.text};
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
    preheader: "Your MOGSOSA membership has been approved. Welcome!",
    content,
    crestUrl,
    schoolImageUrl,
  });
};

export default memberApprovedTemplate;
