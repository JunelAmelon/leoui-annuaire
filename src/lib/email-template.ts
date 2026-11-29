/**
 * Gabarit e-mail LeOui.net : mise en page éditoriale (logo carré, bandeau photo, serif, bouton franc),
 * compatible clients mails (tables, styles inline, fond de repli si les images sont bloquées).
 */

const BRAND = {
  rose: '#E11D48',
  roseDark: '#BE123C',
  rose50: '#FFF1F2',
  wine: '#5B1A2E',
  bg: '#F6F1EF',
  paper: '#FFFFFF',
  ink: '#1C1917',
  text: '#44403C',
  muted: '#78716C',
  line: '#EBE3E0',
};

export const appUrl = (path = ''): string =>
  `${(process.env.NEXT_PUBLIC_APP_URL || 'https://leoui.net').replace(/\/$/, '')}${path}`;

/** Échappe toute valeur saisie par un utilisateur avant insertion dans le HTML. */
export const esc = (s: unknown): string =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export type EmailHero = 'couple' | 'pro' | 'market' | 'support' | 'celebration' | 'none';

const HERO_IMAGES: Record<Exclude<EmailHero, 'none'>, string> = {
  couple: '/mariage%20(1).jpg',
  pro: '/mariage%20(3).jpg',
  market: '/mariage%20(4).jpg',
  support: '/support-agent.jpg',
  celebration: '/mariage%20(2).jpg',
};

export interface EmailTemplateOptions {
  title: string;
  preheader?: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  /** Ligne de texte affichée sous le bouton CTA (ex: lien de secours) */
  ctaFallbackHtml?: string;
  footerNote?: string;
  /** Petit libellé en capitales au-dessus du titre */
  kicker?: string;
  /** Bandeau photo en tête de message (par défaut : aucun) */
  hero?: EmailHero;
  /** Lien secondaire discret sous le bouton */
  secondaryLabel?: string;
  secondaryUrl?: string;
}

/* ── Briques de contenu réutilisables ── */

export const p = (html: string) => `<p style="margin:0 0 16px;">${html}</p>`;

export const quote = (text: string) =>
  `<table width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;"><tr>
    <td width="3" style="background:${BRAND.rose};font-size:0;line-height:0;">&nbsp;</td>
    <td style="padding:14px 18px;background:${BRAND.rose50};font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:1.55;color:#57534E;font-style:italic;">${text}</td>
  </tr></table>`;

export const infoTable = (rows: [string, string][]) =>
  `<table width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;border-top:1px solid ${BRAND.line};">${rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:11px 0;border-bottom:1px solid ${BRAND.line};font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:${BRAND.muted};width:38%;vertical-align:top;">${k}</td><td style="padding:11px 0;border-bottom:1px solid ${BRAND.line};font-size:14.5px;color:${BRAND.ink};vertical-align:top;">${v}</td></tr>`,
    )
    .join('')}</table>`;

export const checklist = (items: string[]) =>
  `<table width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;">${items
    .map(
      (i, n) =>
        `<tr><td width="40" style="padding:9px 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;color:#F4A6B7;vertical-align:top;">${String(n + 1).padStart(2, '0')}</td><td style="padding:9px 0;font-size:14.5px;color:${BRAND.text};line-height:1.6;border-bottom:1px solid ${BRAND.line};">${i}</td></tr>`,
    )
    .join('')}</table>`;

export const stars = (rating: number) =>
  `<div style="margin:0 0 14px;font-size:22px;letter-spacing:4px;color:${BRAND.rose};">${'&#9733;'.repeat(rating)}<span style="color:#E7E5E4;">${'&#9733;'.repeat(Math.max(0, 5 - rating))}</span></div>`;

/** Convertit un HTML d'e-mail en texte brut (version alternative pour les clients sans HTML). */
export function emailToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')
    .replace(/<\/(p|div|tr|li|h1|h2|blockquote|table)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#9733;/g, '*')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function renderEmailTemplate(opts: EmailTemplateOptions): string {
  const { title, preheader = '', bodyHtml, ctaLabel, ctaUrl, ctaFallbackHtml, footerNote, kicker, hero = 'none', secondaryLabel, secondaryUrl } = opts;
  const year = new Date().getFullYear();

  const heroBlock = hero !== 'none'
    ? `<tr><td style="padding:0;background:${BRAND.wine};">
        <img src="${appUrl(HERO_IMAGES[hero])}" width="600" height="220" alt="" style="display:block;width:100%;max-width:600px;height:220px;object-fit:cover;border:0;background:${BRAND.wine};" />
      </td></tr>`
    : `<tr><td style="height:4px;background:${BRAND.rose};font-size:0;line-height:0;">&nbsp;</td></tr>`;

  const cta = ctaLabel && ctaUrl
    ? `<table cellpadding="0" cellspacing="0" style="margin:30px 0 6px;"><tr><td style="background:${BRAND.rose};">
        <a href="${ctaUrl}" style="display:inline-block;padding:15px 34px;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#ffffff;text-decoration:none;">${ctaLabel}</a>
       </td></tr></table>
       ${secondaryLabel && secondaryUrl ? `<p style="margin:12px 0 0;font-size:13px;"><a href="${secondaryUrl}" style="color:${BRAND.rose};text-decoration:underline;">${secondaryLabel}</a></p>` : ''}
       ${ctaFallbackHtml ? `<p style="font-size:12px;color:${BRAND.muted};margin:16px 0 0;line-height:1.6;word-break:break-all;">${ctaFallbackHtml}</p>` : ''}`
    : '';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <meta name="x-apple-disable-message-reformatting"/>
  <meta name="color-scheme" content="light only"/>
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:${BRAND.bg};font-family:'Helvetica Neue',Arial,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased;color:${BRAND.ink};">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${BRAND.bg};font-size:1px;line-height:1px;">${preheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>` : ''}
  <table width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.bg};">
    <tr><td align="center" style="padding:0 12px;">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${BRAND.paper};">

        <!-- EN-TÊTE -->
        <tr><td style="padding:22px 36px;border-bottom:1px solid ${BRAND.line};">
          <table width="100%" cellpadding="0" cellspacing="0"><tr>
            <td align="left">
              <table cellpadding="0" cellspacing="0"><tr>
                <td style="width:30px;height:30px;border:1.5px solid ${BRAND.rose};text-align:center;vertical-align:middle;">
                  <span style="color:${BRAND.rose};font-size:14px;line-height:28px;">&#10084;</span>
                </td>
                <td style="padding-left:11px;font-family:Georgia,'Times New Roman',serif;font-size:22px;letter-spacing:0.02em;color:${BRAND.ink};"><a href="${appUrl()}" style="color:${BRAND.ink};text-decoration:none;">LeOui<span style="color:${BRAND.rose};">.net</span></a></td>
              </tr></table>
            </td>
            <td align="right" style="font-size:11px;letter-spacing:0.16em;text-transform:uppercase;"><a href="${appUrl('/login')}" style="color:${BRAND.muted};text-decoration:none;">Mon espace</a></td>
          </tr></table>
        </td></tr>

        ${heroBlock}

        <!-- CONTENU -->
        <tr><td style="padding:38px 40px 14px;">
          ${kicker ? `<p style="margin:0 0 10px;font-size:11px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:${BRAND.rose};">${kicker}</p>` : ''}
          <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:29px;font-weight:400;color:${BRAND.ink};line-height:1.25;margin:0 0 22px;letter-spacing:-0.01em;">${title}</h1>
          <div style="font-size:15px;line-height:1.75;color:${BRAND.text};">
            ${bodyHtml}
          </div>
          ${cta}
          <p style="margin:34px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:16px;font-style:italic;color:${BRAND.muted};">Avec toute notre attention,<br/><span style="color:${BRAND.ink};font-style:normal;">L'équipe LeOui.net</span></p>
        </td></tr>

        <tr><td style="padding:30px 40px 0;"><div style="height:1px;background:${BRAND.line};font-size:0;line-height:0;">&nbsp;</div></td></tr>

        <!-- PIED DE PAGE -->
        <tr><td style="padding:26px 40px 34px;text-align:center;">
          <p style="margin:0 0 14px;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;">
            <a href="${appUrl('/contact')}" style="color:${BRAND.text};text-decoration:none;">Contact</a>
            <span style="color:#D6CCC8;">&nbsp;&nbsp;|&nbsp;&nbsp;</span>
            <a href="${appUrl('/privacy')}" style="color:${BRAND.text};text-decoration:none;">Confidentialité</a>
            <span style="color:#D6CCC8;">&nbsp;&nbsp;|&nbsp;&nbsp;</span>
            <a href="${appUrl('/terms')}" style="color:${BRAND.text};text-decoration:none;">Conditions</a>
          </p>
          <p style="font-size:12px;color:${BRAND.muted};line-height:1.7;margin:0;">
            ${footerNote || `Vous recevez cet e-mail car vous avez un compte sur <strong style="color:${BRAND.rose};">LeOui.net</strong>.`}
          </p>
          <p style="font-size:11px;color:#A8A29E;line-height:1.7;margin:12px 0 0;">
            Une question&nbsp;? Écrivez-nous depuis la rubrique <a href="${appUrl('/contact')}" style="color:#A8A29E;">Contact</a> ou via l'assistance dans votre espace.<br/>
            &copy; ${year} LeOui.net, la plateforme du mariage.
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/* ── Couples ── */

export function renderWelcomeEmail(opts: { name: string }) {
  return renderEmailTemplate({
    kicker: 'Bienvenue',
    hero: 'couple',
    title: `Bienvenue, ${esc(opts.name)}`,
    preheader: 'Votre espace mariage est prêt',
    bodyHtml: [
      p('Votre compte est actif. <strong>LeOui.net</strong> réunit au même endroit tout ce qu’il faut pour organiser votre mariage, sans rien laisser au hasard.'),
      checklist([
        '<strong>Trouvez vos prestataires</strong> : photographes, traiteurs, lieux et plus encore, avec avis vérifiés.',
        '<strong>Pilotez votre mariage</strong> : budget, invités, checklist et planning du jour J.',
        '<strong>Échangez en direct</strong> avec vos prestataires, documents et contrats au même endroit.',
      ]),
    ].join(''),
    ctaLabel: 'Accéder à mon espace',
    ctaUrl: appUrl('/espace-client'),
  });
}

export function renderClientMessageEmail(opts: { clientName: string; senderName: string; message: string }) {
  return renderEmailTemplate({
    kicker: 'Messagerie',
    title: `${esc(opts.senderName)} vous a écrit`,
    preheader: `${opts.senderName} vous a répondu via LeOui.net`,
    bodyHtml: p(`Bonjour <strong>${esc(opts.clientName)}</strong>,`) + p(`<strong>${esc(opts.senderName)}</strong> vous a envoyé un message&nbsp;:`) + quote(`«&nbsp;${esc(opts.message)}&nbsp;»`),
    ctaLabel: 'Lire et répondre',
    ctaUrl: appUrl('/espace-client/messages'),
    footerNote: 'Vous recevez cet e-mail car vous avez une conversation sur LeOui.net.',
  });
}

export function renderReviewReplyEmail(opts: { clientName: string; vendorName: string; reply: string }) {
  return renderEmailTemplate({
    kicker: 'Votre avis',
    title: `${esc(opts.vendorName)} a répondu à votre avis`,
    preheader: 'Votre avis a reçu une réponse',
    bodyHtml: p(`Bonjour <strong>${esc(opts.clientName)}</strong>,`) + p(`<strong>${esc(opts.vendorName)}</strong> a répondu à l’avis que vous avez laissé&nbsp;:`) + quote(`«&nbsp;${esc(opts.reply)}&nbsp;»`),
    ctaLabel: 'Voir la réponse',
    ctaUrl: appUrl('/espace-client/prestataires'),
  });
}

export function renderContractEmail(opts: { clientName: string; vendorName: string; contractName?: string }) {
  return renderEmailTemplate({
    kicker: 'Documents',
    title: 'Un contrat vous attend',
    preheader: `${opts.vendorName} vous a envoyé un contrat à signer`,
    bodyHtml:
      p(`Bonjour <strong>${esc(opts.clientName)}</strong>,`) +
      p(`<strong>${esc(opts.vendorName)}</strong> vous a envoyé ${opts.contractName ? `le contrat <strong>«&nbsp;${esc(opts.contractName)}&nbsp;»</strong>` : 'un contrat'} à consulter et signer.`) +
      `<p style="margin:0;color:${BRAND.muted};font-size:13.5px;">Vous le retrouvez à tout moment dans votre espace, rubrique Documents.</p>`,
    ctaLabel: 'Consulter le contrat',
    ctaUrl: appUrl('/espace-client/documents'),
  });
}

export function renderReviewInvitationEmail(opts: { vendorName: string; link: string }) {
  return renderEmailTemplate({
    kicker: 'Votre avis compte',
    hero: 'celebration',
    title: `Comment s’est passée votre expérience avec ${esc(opts.vendorName)}&nbsp;?`,
    preheader: `${opts.vendorName} vous invite à partager votre expérience`,
    bodyHtml:
      p('Bonjour,') +
      p(`<strong>${esc(opts.vendorName)}</strong> vous invite à laisser un avis. Quelques mots suffisent&nbsp;: votre retour aide d’autres couples à choisir et soutient les professionnels que vous avez appréciés.`) +
      `<div style="text-align:center;margin:6px 0 4px;font-size:28px;letter-spacing:8px;color:${BRAND.rose};">&#9733;&#9733;&#9733;&#9733;&#9733;</div>`,
    ctaLabel: 'Donner mon avis',
    ctaUrl: opts.link,
    ctaFallbackHtml: `Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur&nbsp;:<br/><a href="${opts.link}" style="color:${BRAND.rose};text-decoration:none;">${opts.link}</a>`,
    footerNote: `Vous recevez cet e-mail à la demande de <strong style="color:${BRAND.rose};">${esc(opts.vendorName)}</strong> via LeOui.net.`,
  });
}

/* ── Prestataires ── */

export function renderContactEmail(opts: { vendorName: string; clientName: string; message: string; replyEmail?: string }) {
  return renderEmailTemplate({
    kicker: 'Nouvelle demande',
    title: `${esc(opts.clientName)} souhaite vous contacter`,
    preheader: `${opts.clientName} vous a envoyé un message via LeOui.net`,
    bodyHtml:
      p(`Bonjour <strong>${esc(opts.vendorName)}</strong>,`) +
      p(`Vous avez reçu un nouveau message de <strong>${esc(opts.clientName)}</strong>&nbsp;:`) +
      quote(`«&nbsp;${esc(opts.message)}&nbsp;»`) +
      (opts.replyEmail ? `<p style="margin:0;font-size:13px;color:${BRAND.muted};">Répondre à : <a href="mailto:${esc(opts.replyEmail)}" style="color:${BRAND.rose};text-decoration:none;">${esc(opts.replyEmail)}</a></p>` : '') +
      `<p style="margin:14px 0 0;font-size:13px;color:${BRAND.muted};">Répondre rapidement augmente nettement vos chances de décrocher la réservation.</p>`,
    ctaLabel: 'Répondre depuis mon espace',
    ctaUrl: appUrl('/espace-prestataire/contacts'),
    footerNote: 'Vous recevez cet e-mail car vous êtes prestataire sur LeOui.net.',
  });
}

export function renderNewReviewEmail(opts: { vendorName: string; clientName: string; rating: number; comment: string }) {
  return renderEmailTemplate({
    kicker: 'Nouvel avis',
    title: `${esc(opts.clientName)} a laissé un avis ${opts.rating}/5`,
    preheader: `${opts.clientName} a laissé un avis ${opts.rating}/5`,
    bodyHtml:
      p(`Bonjour <strong>${esc(opts.vendorName)}</strong>,`) +
      p(`<strong>${esc(opts.clientName)}</strong> vient de publier un avis sur votre profil&nbsp;:`) +
      stars(opts.rating) +
      quote(`«&nbsp;${esc(opts.comment)}&nbsp;»`) +
      `<p style="margin:0;color:${BRAND.muted};font-size:13.5px;">Une réponse courtoise et personnalisée valorise votre profil auprès des futurs couples.</p>`,
    ctaLabel: 'Voir et répondre',
    ctaUrl: appUrl('/espace-prestataire/avis'),
    footerNote: 'Vous recevez cet e-mail car vous êtes prestataire sur LeOui.net.',
  });
}

export function renderWelcomeVendorEmail(opts: { name: string; businessName?: string }) {
  return renderEmailTemplate({
    kicker: 'Espace professionnel',
    hero: 'pro',
    title: `Bienvenue, ${esc(opts.name)}`,
    preheader: 'Votre espace prestataire est prêt',
    bodyHtml:
      p(`Votre compte prestataire${opts.businessName ? ` pour <strong>${esc(opts.businessName)}</strong>` : ''} est créé. Voici les trois gestes qui font la différence&nbsp;:`) +
      checklist([
        '<strong>Complétez votre fiche</strong> : photos, description et tarifs rassurent dès la première visite.',
        '<strong>Activez la collecte d’avis</strong> : invitez vos anciens clients à témoigner.',
        '<strong>Choisissez votre offre</strong> : Essentiel, Visibilité ou Signature selon vos ambitions.',
      ]),
    ctaLabel: 'Compléter ma fiche',
    ctaUrl: appUrl('/espace-prestataire/mon-annonce'),
    footerNote: 'Vous recevez cet e-mail car vous avez créé un compte prestataire sur LeOui.net.',
  });
}

export function renderVendorStatusEmail(opts: { name: string; active: boolean }) {
  return renderEmailTemplate({
    kicker: 'Votre annonce',
    title: opts.active ? 'Votre annonce est en ligne' : 'Votre annonce a été désactivée',
    preheader: opts.active ? 'Votre fiche est maintenant visible' : 'Information sur votre compte',
    bodyHtml: opts.active
      ? p(`Bonjour <strong>${esc(opts.name)}</strong>,`) + p('Bonne nouvelle&nbsp;: votre annonce a été <strong>validée et activée</strong> par notre équipe. Elle est désormais visible par les couples sur LeOui.net.')
      : p(`Bonjour <strong>${esc(opts.name)}</strong>,`) + p('Votre annonce a été <strong>désactivée</strong> et n’apparaît plus dans les résultats. Si vous pensez qu’il s’agit d’une erreur, répondez-nous depuis la rubrique Contact.'),
    ctaLabel: 'Accéder à mon espace',
    ctaUrl: appUrl('/espace-prestataire'),
    footerNote: 'Vous recevez cet e-mail car vous êtes prestataire sur LeOui.net.',
  });
}

/* ── Abonnements ── */

export function renderSubscriptionConfirmedEmail(opts: { name: string; planName: string; provider: string }) {
  return renderEmailTemplate({
    kicker: 'Abonnement',
    hero: 'pro',
    title: 'Votre abonnement est actif',
    preheader: `Abonnement ${opts.planName} confirmé`,
    bodyHtml:
      p(`Bonjour <strong>${esc(opts.name)}</strong>,`) +
      p('Merci pour votre confiance. Votre abonnement est activé et vos avantages sont disponibles immédiatement.') +
      infoTable([['Offre', esc(opts.planName)], ['Paiement', esc(opts.provider)], ['Statut', 'Actif']]),
    ctaLabel: 'Voir mon abonnement',
    ctaUrl: appUrl('/espace-prestataire/abonnement'),
    footerNote: 'Vous recevez cet e-mail suite à un paiement sur LeOui.net.',
  });
}

export function renderSubscriptionCanceledEmail(opts: { name: string }) {
  return renderEmailTemplate({
    kicker: 'Abonnement',
    title: 'Votre abonnement a été résilié',
    preheader: 'Confirmation de résiliation',
    bodyHtml:
      p(`Bonjour <strong>${esc(opts.name)}</strong>,`) +
      p('Votre abonnement LeOui.net est résilié. Votre compte repasse en formule gratuite&nbsp;: votre fiche reste visible avec les fonctionnalités de base.') +
      `<p style="margin:0;color:${BRAND.muted};font-size:13.5px;">Vous pouvez vous réabonner à tout moment depuis votre espace.</p>`,
    ctaLabel: 'Gérer mon abonnement',
    ctaUrl: appUrl('/espace-prestataire/abonnement'),
    footerNote: 'Vous recevez cet e-mail suite à un changement sur votre abonnement LeOui.net.',
  });
}

export function renderPaymentFailedEmail(opts: { name: string }) {
  return renderEmailTemplate({
    kicker: 'Action requise',
    title: 'Un paiement n’a pas abouti',
    preheader: 'Action requise sur votre abonnement',
    bodyHtml:
      p(`Bonjour <strong>${esc(opts.name)}</strong>,`) +
      p('Le dernier paiement de votre abonnement LeOui.net <strong>n’a pas abouti</strong>. Pour conserver vos avantages, mettez à jour votre moyen de paiement.'),
    ctaLabel: 'Mettre à jour mon paiement',
    ctaUrl: appUrl('/espace-prestataire/abonnement'),
    footerNote: 'Vous recevez cet e-mail suite à un échec de paiement sur LeOui.net.',
  });
}

/* ── Assistance ── */

export function renderSupportReceivedEmail(opts: { name: string; subject: string; category: string; message: string }) {
  return renderEmailTemplate({
    kicker: 'Assistance',
    hero: 'support',
    title: 'Nous avons bien reçu votre demande',
    preheader: `Votre demande « ${opts.subject} » est prise en charge`,
    bodyHtml:
      p(`Bonjour <strong>${esc(opts.name)}</strong>,`) +
      p('Merci de nous avoir écrit. Un membre de l’équipe vous répond sous 24h ouvrées.') +
      infoTable([['Objet', esc(opts.subject)], ['Type', esc(opts.category)]]) +
      quote(esc(opts.message)),
    ctaLabel: 'Suivre ma demande',
    ctaUrl: appUrl('/espace-client'),
    footerNote: 'Vous recevez cet e-mail car vous avez contacté l’assistance LeOui.net.',
  });
}

export function renderSupportReplyEmail(opts: { name: string; subject: string; reply: string }) {
  return renderEmailTemplate({
    kicker: 'Assistance',
    hero: 'support',
    title: 'Nous avons répondu à votre demande',
    preheader: `Réponse à « ${opts.subject} »`,
    bodyHtml: p(`Bonjour <strong>${esc(opts.name)}</strong>,`) + infoTable([['Objet', esc(opts.subject)]]) + quote(esc(opts.reply).replace(/\n/g, '<br/>')) + `<p style="margin:0;color:${BRAND.muted};font-size:13.5px;">Poursuivez la conversation depuis l’assistance, en bas à droite de votre espace.</p>`,
    ctaLabel: 'Ouvrir la conversation',
    ctaUrl: appUrl('/espace-client'),
    footerNote: 'Vous recevez cet e-mail car vous avez contacté l’assistance LeOui.net.',
  });
}

/* ── LeOui Market ── */

export function renderMarketOrderEmail(opts: { role: 'buyer' | 'seller'; name: string; listing: string; amount: string; orderId: string }) {
  const buyer = opts.role === 'buyer';
  return renderEmailTemplate({
    kicker: 'LeOui Market',
    hero: 'market',
    title: buyer ? 'Votre commande est confirmée' : 'Vous avez une nouvelle commande',
    preheader: buyer ? `Paiement sécurisé pour « ${opts.listing} »` : `« ${opts.listing} » vient d’être acheté`,
    bodyHtml:
      p(`Bonjour <strong>${esc(opts.name)}</strong>,`) +
      p(buyer
        ? 'Votre paiement est bien reçu et <strong>sécurisé sous séquestre</strong>&nbsp;: le vendeur n’est réglé qu’une fois la réception confirmée.'
        : 'Le paiement est <strong>bloqué sous séquestre</strong>. Préparez l’envoi ou la remise en main propre&nbsp;: vous êtes réglé dès la confirmation de réception.') +
      infoTable([['Article', esc(opts.listing)], ['Montant', esc(opts.amount)], ['Référence', esc(opts.orderId)]]),
    ctaLabel: 'Voir la commande',
    ctaUrl: appUrl(buyer ? '/app/market/mes-commandes' : '/app/market/mes-ventes'),
    footerNote: 'Vous recevez cet e-mail car vous avez une commande sur LeOui Market.',
  });
}

export function renderMarketShippedEmail(opts: { name: string; listing: string; carrier: string; tracking: string; orderId: string }) {
  return renderEmailTemplate({
    kicker: 'LeOui Market',
    hero: 'market',
    title: 'Votre colis est en route',
    preheader: `« ${opts.listing} » a été expédié`,
    bodyHtml:
      p(`Bonjour <strong>${esc(opts.name)}</strong>,`) +
      p('Le vendeur vient d’expédier votre commande. Une fois le colis reçu, confirmez la réception pour libérer le paiement au vendeur.') +
      infoTable([['Article', esc(opts.listing)], ['Transporteur', esc(opts.carrier)], ['N° de suivi', esc(opts.tracking)], ['Référence', esc(opts.orderId)]]),
    ctaLabel: 'Suivre ma commande',
    ctaUrl: appUrl('/app/market/mes-commandes'),
    footerNote: 'Vous recevez cet e-mail car vous avez une commande sur LeOui Market.',
  });
}

export function renderMarketDisputeEmail(opts: { name: string; listing: string; reason: string; orderId: string }) {
  return renderEmailTemplate({
    kicker: 'LeOui Market',
    title: 'Un litige a été ouvert',
    preheader: `Litige sur « ${opts.listing} »`,
    bodyHtml:
      p(`Bonjour <strong>${esc(opts.name)}</strong>,`) +
      p('Un litige est ouvert sur l’une de vos commandes. Les fonds sont <strong>gelés</strong> le temps de l’examen par notre équipe, qui arbitre en toute neutralité.') +
      infoTable([['Article', esc(opts.listing)], ['Référence', esc(opts.orderId)]]) +
      quote(esc(opts.reason)),
    ctaLabel: 'Consulter le litige',
    ctaUrl: appUrl('/app/market/litiges'),
    footerNote: 'Vous recevez cet e-mail car vous êtes partie à une commande sur LeOui Market.',
  });
}

/* ── Équipe LeOui.net (admin) ── */

export function renderAdminAlertEmail(opts: { title: string; lines: string[]; ctaLabel?: string; ctaPath?: string }) {
  return renderEmailTemplate({
    kicker: 'Notification interne',
    title: opts.title,
    preheader: opts.title,
    bodyHtml: infoTable(
      opts.lines.map((l): [string, string] => {
        const m = l.match(/^<strong>(.*?)<\/strong>\s*:\s*([\s\S]*)$/);
        return m ? [m[1], m[2]] : ['', l];
      }),
    ),
    ctaLabel: opts.ctaLabel ?? 'Ouvrir l’administration',
    ctaUrl: appUrl(opts.ctaPath ?? '/admin'),
    footerNote: 'Notification interne LeOui.net, réservée à l’équipe.',
  });
}

export function renderContactFormEmail(opts: { name: string; email: string; subject: string; message: string }) {
  return renderEmailTemplate({
    kicker: 'Formulaire de contact',
    title: esc(opts.subject),
    preheader: `Nouveau message de ${opts.name} via le formulaire de contact`,
    bodyHtml:
      infoTable([['Nom', esc(opts.name)], ['E-mail', `<a href="mailto:${esc(opts.email)}" style="color:${BRAND.rose};text-decoration:none;">${esc(opts.email)}</a>`]]) +
      quote(esc(opts.message).replace(/\n/g, '<br/>')),
    ctaLabel: 'Répondre par e-mail',
    ctaUrl: `mailto:${esc(opts.email)}`,
    footerNote: 'Notification interne LeOui.net, formulaire de contact public.',
  });
}

export function renderSupportStaffAlertEmail(opts: { name: string; role: string; email: string; category: string; subject: string; message: string }) {
  return renderEmailTemplate({
    kicker: `Assistance · ${esc(opts.category)}`,
    title: esc(opts.subject),
    preheader: `${opts.name} (${opts.role}) a ouvert une demande`,
    bodyHtml:
      infoTable([['De', esc(opts.name)], ['Profil', esc(opts.role)], ['E-mail', esc(opts.email) || '-'], ['Type', esc(opts.category)]]) +
      quote(esc(opts.message).replace(/\n/g, '<br/>')),
    ctaLabel: 'Répondre depuis l’administration',
    ctaUrl: appUrl('/admin/support'),
    footerNote: 'Notification interne LeOui.net, assistance.',
  });
}
