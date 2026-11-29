def sub(p, pairs):
    s = open(p, encoding='utf8').read()
    for a, b in pairs:
        assert a in s, (p, a[:70])
        s = s.replace(a, b, 1)
    open(p, 'w', encoding='utf8').write(s)

sub('src/lib/email-template.ts', [(r"quote(esc(opts.reply)).replace(/\n/g, '<br/>')", r"quote(esc(opts.reply).replace(/\n/g, '<br/>'))")])
sub('src/lib/email.server.ts', [
    ("      html: params.html,\n      text: params.text,", "      html: params.html,\n      text: params.text ?? (params.html ? emailToText(params.html) : undefined),"),
    ("import nodemailer from 'nodemailer';", "import nodemailer from 'nodemailer';\nimport { emailToText } from './email-template';"),
])
sub('src/app/api/auth/register-vendor/route.ts', [
    ("`<strong>Nom</strong> : ${name}`", "`<strong>Nom</strong> : ${esc(name)}`"),
    ("`<strong>Entreprise</strong> : ${businessName || '-'}`", "`<strong>Entreprise</strong> : ${esc(businessName || '-')}`"),
    ("`<strong>Catégorie</strong> : ${category || '-'}`", "`<strong>Catégorie</strong> : ${esc(category || '-')}`"),
    ("`<strong>Ville</strong> : ${city || '-'}`", "`<strong>Ville</strong> : ${esc(city || '-')}`"),
    ("`<strong>Email</strong> : ${email}`", "`<strong>Email</strong> : ${esc(email)}`"),
    ("`<strong>Téléphone</strong> : ${phone || '-'}`", "`<strong>Téléphone</strong> : ${esc(phone || '-')}`"),
    ("import { renderWelcomeVendorEmail, renderAdminAlertEmail }", "import { renderWelcomeVendorEmail, renderAdminAlertEmail, esc }"),
    ("          title: 'Nouvelle inscription prestataire',", "          title: 'Nouvelle inscription prestataire',\n          ctaLabel: 'Voir les prestataires',\n          ctaPath: '/admin/prestataires',"),
])

# contact : accusé de réception à l'expéditeur
sub('src/app/api/contact/route.ts', [
    ("    if (!ok) {", "    void sendEmailServer({\n      to: email,\n      subject: 'Nous avons bien reçu votre message',\n      html: renderSupportReceivedEmail({ name, subject: subject || 'Question générale', category: 'Contact', message }),\n    });\n\n    if (!ok) {"),
    ("import { renderContactFormEmail }", "import { renderContactFormEmail, renderSupportReceivedEmail }"),
])

# support : mail staff + accusé demandeur
sub('src/app/api/support/tickets/route.ts', [
    ("""        subject: `[Support LeOui.net · ${CATEGORY_LABELS[ticket.category]}] ${staffNotice}`,
        text: `${ticket.requester_name} <${ticket.requester_email}> (${ticket.requester_role})\\n\\n${ticket.last_message_preview}\\n\\nRépondre : ${process.env.NEXT_PUBLIC_APP_URL || ''}/admin/support`,
      });
    }""", """        subject: `[Support LeOui.net · ${CATEGORY_LABELS[ticket.category]}] ${staffNotice}`,
        html: renderSupportStaffAlertEmail({
          name: ticket.requester_name,
          role: ticket.requester_role,
          email: ticket.requester_email,
          category: CATEGORY_LABELS[ticket.category],
          subject: ticket.subject,
          message: body?.message ?? ticket.last_message_preview,
        }),
      });
    }
    if (ticket.requester_email) {
      void sendEmailServer({
        to: ticket.requester_email,
        subject: `Votre demande a bien été reçue : ${ticket.subject}`,
        html: renderSupportReceivedEmail({
          name: ticket.requester_name,
          subject: ticket.subject,
          category: CATEGORY_LABELS[ticket.category],
          message: body?.message ?? ticket.last_message_preview,
        }),
      });
    }"""),
    ("import { CATEGORY_LABELS }", "import { renderSupportReceivedEmail, renderSupportStaffAlertEmail } from '@/lib/email-template';\nimport { CATEGORY_LABELS }"),
])
sub('src/app/api/admin/support/tickets/[id]/route.ts', [
    ("""        subject: `Re: ${ticket.subject}`,
        text: `${message.body}\\n\\n— L'équipe LeOui.net\\nRépondez directement depuis votre espace LeOui.`,""", """        subject: `Re: ${ticket.subject}`,
        html: renderSupportReplyEmail({ name: ticket.requester_name, subject: ticket.subject, reply: message.body }),"""),
    ("import { sendEmailServer } from '@/lib/email.server';", "import { sendEmailServer } from '@/lib/email.server';\nimport { renderSupportReplyEmail } from '@/lib/email-template';"),
])
