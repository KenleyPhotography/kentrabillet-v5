const escape = value => String(value ?? "").replace(
    /[&<>"']/g,
    c => ({
        "&":"&amp;",
        "<":"&lt;",
        ">":"&gt;",
        '"':"&quot;",
        "'":"&#39;"
    })[c]
);

export function emailTemplate(data) {

    const name = escape(data.name);
    const event = escape(data.event);
    const title = escape(data.title);
    const message = escape(data.message);
    const amount = escape(data.amount);
    const provider = escape(data.provider);

    const logo = escape(data.logoUrl);
    const link = escape(data.ticketUrl);

    return `
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
</head>

<body style="margin:0;background:#EEE9F1;font-family:Arial,sans-serif;color:#271237;">

<table width="100%" cellpadding="0" cellspacing="0">
<tr>
<td align="center" style="padding:24px 10px;">

<table width="100%" cellpadding="0" cellspacing="0"
style="max-width:600px;background:#FFFFFF;border-radius:18px;overflow:hidden;">

<tr>
<td align="center" style="background:#7018AA;padding:35px 20px;">

<img src="${logo}" alt="Kentra Billet"
width="150" style="display:block;margin:auto;">

<p style="color:#FFF0C6;font-size:14px;">
Des moments qui comptent.
</p>

</td>
</tr>

<tr>
<td style="padding:32px 24px;">

<h1 style="font-size:28px;color:#7018AA;margin-top:0;">
${title}
</h1>

<p>Bonjour ${name},</p>

<p style="line-height:1.8;">
${message}
</p>

<table width="100%" cellpadding="15" cellspacing="0"
style="background:#FFF0C6;border-radius:12px;">

<tr>
<td>
<h2 style="margin:0;color:#271237;">${event}</h2>

${amount ? `<p>Montant : <strong>${amount}</strong></p>` : ""}
${provider ? `<p>Paiement : <strong>${provider}</strong></p>` : ""}

</td>
</tr>

</table>

${link && /^https:\/\//.test(data.ticketUrl) ? `
<table width="100%" cellpadding="0" cellspacing="0">
<tr>
<td align="center" style="padding:30px 0;">
<a href="${link}"
style="background:#7018AA;color:#FFFFFF;padding:16px 30px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;">
Telecharger mon billet
</a>
</td>
</tr>
</table>
` : ""}

<p style="line-height:1.7;">
Merci de faire partie de notre aventure.
</p>

<p style="color:#7018AA;font-weight:bold;">
Les beaux moments commencent avec Kentra.
</p>

<p>L'equipe ${event}</p>

</td>
</tr>

<tr>
<td align="center" style="background:#271237;padding:25px;color:#FFFFFF;">

<p style="font-size:13px;">Envoye via Kentra Billet</p>

<p style="font-size:12px;color:#FFF0C6;">
Une solution Kentra Labs
</p>

<p style="font-size:11px;">
Copyright ${new Date().getFullYear()} Kentra Billet
</p>

</td>
</tr>

</table>

</td>
</tr>
</table>

</body>
</html>`;
}

export const emailMessages = {

    pending: {
        title: "Paiement en attente",
        message: "Votre reference de paiement a ete recue. Notre equipe procede actuellement a sa verification."
    },

    approved: {
        title: "Merci pour votre confiance !",
        message: "Votre paiement a ete confirme. Votre billet est disponible. Nous avons hate de vous retrouver."
    },

    rejected: {
        title: "Paiement non confirme",
        message: "Nous n'avons pas pu confirmer votre paiement. Veuillez contacter l'organisateur."
    },

    thanks: {
        title: "Merci d'avoir ete des notres !",
        message: "Votre presence a rendu cet evenement exceptionnel. Merci pour ces moments partages et a tres bientot."
    }

};
