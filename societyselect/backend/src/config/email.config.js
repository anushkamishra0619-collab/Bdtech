import { BrevoClient } from "@getbrevo/brevo";

const apiKey = process.env.BREVO_API_KEY;

export const sendEmail = async ({ to, subject, html, text }) => {
    if (!apiKey) {
        const emailError = new Error(
            "Email service is not configured. Set BREVO_API_KEY and MAIL_FROM."
        );
        emailError.statusCode = 503;
        throw emailError;
    }

    const brevo = new BrevoClient({apiKey});

    try {
        const result = await brevo.transactionalEmails.sendTransacEmail({
            sender: {
                name: process.env.MAIL_FROM_NAME || "SocietySelect AI",
                email: process.env.MAIL_FROM
            },
            to: [{ email: to }],
            subject,
            htmlContent: html,
            textContent: text
        });

        return result;
    } catch (error) {
        console.error("Brevo email error:", error);
        const emailError = new Error(
            "Unable to send verification email."
        );
        emailError.statusCode = 503;
        throw emailError;
    }
};
