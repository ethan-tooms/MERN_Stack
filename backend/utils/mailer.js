// Sends the 6-digit codes by email. Three ways, picked from .env (first match wins):
//
// 1. BREVO_API_KEY set: Brevo's email API over HTTPS (port 443). Use this on the droplet:
//    DigitalOcean blocks the normal email ports (25, 465, 587), so Gmail SMTP times out there.
//    Needs BREVO_API_KEY and SMTP_FROM (a sender address verified in Brevo).
// 2. SMTP_USER + SMTP_PASS set: Gmail over SMTP (works on a laptop, not on DigitalOcean).
//    SMTP_PASS is a Google App Password, not the normal Gmail password.
//    SMTP_FROM is optional, it defaults to SMTP_USER.
// 3. Neither: nothing is sent, the code is printed in the server log instead,
//    so the flow still works on a laptop.
//
// Every send gives up after SEND_TIMEOUT_MS, so a blocked or slow mail server makes the
// route answer 502 quickly instead of leaving the app spinning.
//
// The controllers call mailer.sendCodeEmail(...) (not a destructured copy) so the tests
// can replace it with a fake and read the code without sending real email.

const nodemailer = require('nodemailer');
const { CODE_TTL_MINUTES } = require('./codes');

const SEND_TIMEOUT_MS = 10000;
const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
const SENDER_NAME = 'PinPoint';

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

// ---- 1. Brevo (HTTPS API) ----
const sendWithBrevo = async (to, subject, text) => {
  const from = process.env.SMTP_FROM;
  if (!from) {
    throw new Error('SMTP_FROM is missing: set it to the sender address verified in Brevo');
  }
  const res = await fetch(BREVO_URL, {
    method: 'POST',
    headers: {
      'api-key': process.env.BREVO_API_KEY,
      'content-type': 'application/json',
      accept: 'application/json'
    },
    body: JSON.stringify({
      sender: { name: SENDER_NAME, email: from },
      to: [{ email: to }],
      subject,
      textContent: text
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS)
  });
  if (!res.ok) {
    // Brevo explains the problem (bad key, unverified sender...) in { code, message }
    const body = await res.json().catch(() => ({}));
    throw new Error(`Brevo answered ${res.status}: ${body.message || body.code || 'no details'}`);
  }
};

// ---- 2. Gmail (SMTP) ----
// Created on first use, once the .env values are known
let transporter = null;

const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: SEND_TIMEOUT_MS,
      greetingTimeout: SEND_TIMEOUT_MS,
      socketTimeout: SEND_TIMEOUT_MS
    });
  }
  return transporter;
};

const sendWithGmail = (to, subject, text) =>
  getTransporter().sendMail({
    from: `${SENDER_NAME} <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
    to,
    subject,
    text
  });

// purpose: 'verify' or 'reset'
const sendCodeEmail = async (to, code, purpose) => {
  const message = MESSAGES[purpose];
  if (process.env.BREVO_API_KEY) {
    return sendWithBrevo(to, message.subject, message.text(code));
  }
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    return sendWithGmail(to, message.subject, message.text(code));
  }
  console.log(`[mailer] Email not configured, email not sent. ${purpose} code for ${to}: ${code}`);
};

module.exports = { sendCodeEmail };
