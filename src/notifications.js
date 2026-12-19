import { emailTemplate, emailMessages } from "./email-templates.js";

export async function sendKentraEmail(env, data) {

    if (!env.RESEND_API_KEY) {
        throw new Error("RESEND_API_KEY manquante");
    }

    const sender = String(
        data.senderName || "KentraBillet"
    ).replace(/[\x00-\x1f\x7f<>"\\]/g, "").trim().slice(0,100);

    const template = emailMessages[data.type];

    if (!template) {
        throw new Error("Template invalide");
    }

    const html = emailTemplate({
        ...data,
        ...template,
        logoUrl: "https://kentra-billet.kenleye997.workers.dev/logo.png"
    });

    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
            ...(data.idempotencyKey ? {"Idempotency-Key":data.idempotencyKey} : {})
        },
        body: JSON.stringify({
            from: `${sender || "KentraBillet"} <kentrabillet@kenleyelysee.com>`,
            to: [data.email],
            subject: template.title,
            html
        })
    });

    if (!response.ok) {
        throw new Error(`Resend error ${response.status}`);
    }

    return response.json();
}

export function notifyPaymentReceived(env,data) {
    return sendKentraEmail(env,{...data,type:"pending"});
}

export function notifyPaymentApproved(env,data) {
    return sendKentraEmail(env,{...data,type:"approved"});
}
