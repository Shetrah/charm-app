const nodemailer = process.env.SMTP_HOST ? require('nodemailer') : null;

const SUBJECT = {
  en: (name) => `${name} invited you to Sokogo`,
  sw: (name) => `${name} amekualika kwenye Sokogo`,
  zh: (name) => `${name} 邀请您加入 Sokogo`,
};
const BODY = {
  en: (name, link, code) => `${name} invited you to shop on Sokogo Marketplace.\n\nUse this link to sign up:\n${link}\n\nOr enter referral code: ${code}`,
  sw: (name, link, code) => `${name} amekualika kununua kwenye Sokogo Marketplace.\n\nTumia kiungo hiki kujisajili:\n${link}\n\nAu weka msimbo wa rufaa: ${code}`,
  zh: (name, link, code) => `${name} 邀请您在 Sokogo Marketplace 购物。\n\n请使用以下链接注册：\n${link}\n\n或输入推荐码：${code}`,
};

let transport = null;
function getTransport() {
  if (transport !== null) return transport;
  transport = process.env.SMTP_HOST
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: +(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === '1',
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      })
    : false; // no SMTP configured: log instead of sending
  return transport;
}

async function sendReferralInvite({ to, lang, senderName, code, siteUrl }) {
  const l = SUBJECT[lang] ? lang : 'en';
  const link = `${siteUrl}/?ref=${encodeURIComponent(code)}`;
  const message = {
    from: process.env.MAIL_FROM || 'Sokogo <no-reply@sokogo.local>',
    to,
    subject: SUBJECT[l](senderName),
    text: BODY[l](senderName, link, code),
  };
  const t = getTransport();
  if (!t) {
    console.log('[mail:dev] would send to', to, '\n', message.text);
    return { sent: false, dev: true };
  }
  await t.sendMail(message);
  return { sent: true };
}

module.exports = { sendReferralInvite };
