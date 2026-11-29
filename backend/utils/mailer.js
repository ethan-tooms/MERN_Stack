// Sends the 6-digit codes by email, through Gmail (SMTP).
// Needs in .env: SMTP_USER (the Gmail address) and SMTP_PASS (a Google App Password,
// not the normal Gmail password). SMTP_FROM is optional, it defaults to SMTP_USER.
//
// Without SMTP_USER / SMTP_PASS, nothing is sent: the code is printed in the server log
// instead, so the flow still works on a laptop. Set them on the droplet, or codes
// end up in its logs.
//
// The controllers call mailer.sendCodeEmail(...) (not a destructured copy) so the tests
// can replace it with a fake and read the code without sending real email.

const nodemailer = require('nodemailer');
const { CODE_TTL_MINUTES } = require('./codes');

// Created on first use, once the .env values are known
let transporter = null;

const getTransporter = () => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
  }
  return transporter;
};

const MESSAGES = {
  verify: {
    subject: 'Your PinPoint verification code',
    text: (code) =>
      `Your PinPoint verification code is ${code}.\n\n` +
      `Enter it in the app to finish creating your account. It expires in ${CODE_TTL_MINUTES} minutes.`
  },
  reset: {
    subject: 'Your PinPoint password reset code',
    text: (code) =>
      `Your PinPoint password reset code is ${code}.\n\n` +
      `Enter it in the app to choose a new password. It expires in ${CODE_TTL_MINUTES} minutes.\n` +
      `If you didn't ask for this, you can ignore this email.`
  }
};

// purpose: 'verify' or 'reset'
const sendCodeEmail = async (to, code, purpose) => {
  const message = MESSAGES[purpose];
  const transport = getTransporter();
  if (!transport) {
    console.log(`[mailer] SMTP not configured, email not sent. ${purpose} code for ${to}: ${code}`);
    return;
  }
  await transport.sendMail({
    from: `PinPoint <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
    to,
    subject: message.subject,
    text: message.text(code)
  });
};

module.exports = { sendCodeEmail };
