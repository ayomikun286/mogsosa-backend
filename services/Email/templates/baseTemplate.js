
const BRAND = {
  primary: "#8e1b1b",
  secondary: "#c9a227",
  background: "#fffaf0",
  text: "#252525",
  muted: "#686868",
};

const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });

const baseTemplate = ({
  preheader = "",
  content = "",
  crestUrl = "",
  schoolImageUrl = "",
}) => {
  const safeCrestUrl = escapeHtml(crestUrl);
  const safeSchoolImageUrl = escapeHtml(schoolImageUrl);

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />

  <title>MOGSOSA Connect</title>

  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f4f1e9;
      font-family: Arial, Helvetica, sans-serif;
    }

    table {
      border-spacing: 0;
      border-collapse: collapse;
    }

    img {
      border: 0;
      display: block;
    }

    @media only screen and (max-width: 620px) {
      .email-container {
        width: 100% !important;
      }

      .email-content {
        padding: 28px 20px !important;
      }

      .brand-title {
        font-size: 27px !important;
      }

      .email-heading {
        font-size: 27px !important;
      }

      .email-button {
        display: block !important;
        text-align: center !important;
      }
    }
  </style>
</head>

<body style="margin:0; padding:0; background-color:#f4f1e9;">

  <!-- Preheader -->
  <div style="
    display:none;
    max-height:0;
    overflow:hidden;
    opacity:0;
    color:transparent;
  ">
    ${escapeHtml(preheader)}
  </div>

  <table
    role="presentation"
    width="100%"
    bgcolor="#f4f1e9"
    style="padding:30px 10px;"
  >
    <tr>
      <td align="center">

        <table
          role="presentation"
          width="600"
          class="email-container"
          bgcolor="#ffffff"
          style="
            width:100%;
            max-width:600px;
            background-color:#ffffff;
            border:1px solid #e9e2d5;
          "
        >

          <!-- Top brand strip -->
          <tr>
            <td
              align="center"
              bgcolor="${BRAND.primary}"
              style="
                padding:13px 20px;
                color:#ffffff;
                font-size:12px;
                line-height:20px;
                letter-spacing:0.5px;
              "
            >
              <strong>MOGSOSA Connect</strong>
              &nbsp; • &nbsp;
              Reconnecting old students, strengthening our alma mater.
            </td>
          </tr>

          <!-- Brand header -->
          <tr>
            <td
              bgcolor="${BRAND.background}"
              style="padding:28px 30px 22px;"
            >
              <table role="presentation" width="100%">
                <tr>
                  ${
                    safeCrestUrl
                      ? `
                    <td width="75" valign="middle">
                      <img
                        src="${safeCrestUrl}"
                        width="65"
                        alt="MOGSOSA Crest"
                        style="width:65px; height:auto;"
                      />
                    </td>
                  `
                      : ""
                  }

                  <td
                    valign="middle"
                    style="
                      border-left:3px solid ${BRAND.secondary};
                      padding-left:18px;
                    "
                  >
                    <div
                      class="brand-title"
                      style="
                        color:${BRAND.primary};
                        font-family:Georgia,serif;
                        font-size:34px;
                        font-weight:bold;
                        line-height:1.1;
                      "
                    >
                      MOGSOSA
                    </div>

                    <div style="
                      margin-top:5px;
                      color:#393939;
                      font-size:12px;
                      font-weight:bold;
                      letter-spacing:1px;
                    ">
                      OLD STUDENTS ASSOCIATION
                    </div>

                    <div style="
                      margin-top:7px;
                      color:#777777;
                      font-size:11px;
                    ">
                      ODINJO, IBADAN · SINCE 1969
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${
            safeSchoolImageUrl
              ? `
            <tr>
              <td>
                <img
                  src="${safeSchoolImageUrl}"
                  width="600"
                  alt="Moslem Grammar School, Odinjo"
                  style="
                    width:100%;
                    max-width:600px;
                    height:auto;
                  "
                />
              </td>
            </tr>
          `
              : ""
          }

          <!-- Gold divider -->
          <tr>
            <td
              bgcolor="${BRAND.secondary}"
              height="4"
              style="height:4px; font-size:0; line-height:0;"
            >
              &nbsp;
            </td>
          </tr>

          <!-- Main email content -->
          <tr>
            <td
              class="email-content"
              style="padding:38px 38px 32px;"
            >
              ${content}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td
              align="center"
              bgcolor="${BRAND.primary}"
              style="
                padding:28px 20px;
                border-top:4px solid ${BRAND.secondary};
              "
            >
              <div style="
                color:#ffffff;
                font-family:Georgia,serif;
                font-size:17px;
                font-style:italic;
                line-height:25px;
              ">
                Connecting old students, strengthening our alma mater.
              </div>

              <div style="
                margin-top:18px;
                width:70%;
                border-top:1px solid ${BRAND.secondary};
              "></div>

              <div style="
                margin-top:15px;
                color:#ffffff;
                font-size:12px;
                line-height:20px;
              ">
                © ${new Date().getFullYear()} MOGSOSA.
                All rights reserved.
              </div>

              <div style="
                margin-top:6px;
                color:#f2dede;
                font-size:11px;
              ">
                MOGSOSA Connect · Official Association Communications
              </div>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>
  `;
};

export { BRAND, escapeHtml };
export default baseTemplate;
