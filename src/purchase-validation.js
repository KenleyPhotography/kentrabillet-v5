export function normalizeHaitiPhone(value) {
    const digits = String(value || "").replace(/\D/g, "");

    if (/^\d{8}$/.test(digits)) {
        return "+509" + digits;
    }

    if (/^509\d{8}$/.test(digits)) {
        return "+" + digits;
    }

    return null;
}

export function validatePurchase(body) {
    const customerName = String(body.customer_name || "").trim();
    const email = String(body.customer_email || "").trim().toLowerCase();
    const whatsapp = normalizeHaitiPhone(body.customer_whatsapp);
    const payerPhone = normalizeHaitiPhone(body.payer_phone);
    const provider = String(body.provider || "").toLowerCase();
    const reference = String(body.reference || "").trim().toUpperCase();

    if (customerName.length < 2 || customerName.length > 120) {
        return { error: "Nom complet invalide." };
    }

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { error: "Adresse e-mail invalide." };
    }

    if (!whatsapp) {
        return { error: "Numero WhatsApp invalide." };
    }

    if (!payerPhone) {
        return { error: "Indiquez le numero ayant effectue le paiement." };
    }

    if (!["moncash", "natcash"].includes(provider)) {
        return { error: "Mode de paiement invalide." };
    }

    if (!/^[A-Z0-9_-]{4,100}$/.test(reference)) {
        return { error: "Reference de transaction invalide." };
    }

    return {
        customer_name: customerName,
        customer_email: email,
        customer_whatsapp: whatsapp,
        payer_phone: payerPhone,
        provider,
        reference
    };
}
