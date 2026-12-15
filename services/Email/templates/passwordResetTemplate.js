
import baseTemplate, {
    BRAND,
    escapeHtml,
} from "./baseTemplate.js";

const passwordResetTemplate = ({
    firstName,
    resetUrl,
    crestUrl,
    schoolImageUrl,
}) => {
    const name = escapeHtml(firstName || "Member");
    const safeUrl = escapeHtml(resetUrl);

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
            ACCOUNT SECURITY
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
            Reset your password
        </h1>

        <p style="
            margin:0 0 20px;
            color:${BRAND.text};
            font-family:Georgia,serif;
            font-size:20px;
        ">
            Dear ${name},
        </p>

        <p style="
            margin:0 0 20px;
            color:${BRAND.text};
            font-size:15px;
            line-height:1.8;
        ">
            We received a request to reset the password
            associated with your MOGSOSA Connect account.
        </p>

        <p style="
            margin:0 0 25px;
            color:${BRAND.text};
            font-size:15px;
            line-height:1.8;
        ">
            Click the button below to choose a new password
            and regain access to your account.
        </p>

        <!-- Security information -->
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
                        Password Reset
                    </div>

                    <div style="
                        color:#454545;
                        font-size:14px;
                        line-height:1.7;
                    ">
                        This link is valid for 30 minutes
                        and can only be used once.
                    </div>
                </td>
            </tr>
        </table>

        <!-- Reset Button -->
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
                        Reset My Password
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
            If the button does not work, copy and paste
            the password reset link into your browser.
        </p>

        <div style="
            border-top:1px solid #e5e5e5;
            padding-top:25px;
        ">
            <p style="
                margin:0 0 15px;
                color:#252525;
                font-size:14px;
                line-height:1.8;
            ">
                If you did not request a password reset,
                please ignore this email. Your current password
                will remain unchanged.
            </p>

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
        preheader: "Use the secure link to reset your MOGSOSA account password.",
        content,
        crestUrl,
        schoolImageUrl,
    });
};

export default passwordResetTemplate;
