import cron from 'node-cron';
import nodemailer from 'nodemailer';
import { DocumentRecord } from '../models/DocumentRecord.js';

const REMINDER_DAYS = [30, 7, 1];

export function createTransporter() {
  if (!process.env.SMTP_HOST) {
    return nodemailer.createTransport({ jsonTransport: true });
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
}

export async function runExpiryReminderSweep(transporter = createTransporter(), now = new Date()) {
  const docs = await DocumentRecord.find({ expiresAt: { $ne: null } }).populate('owner', 'email name notificationPrefs');
  let sentCount = 0;

  for (const doc of docs) {
    if (!doc.owner?.email || doc.owner.notificationPrefs?.emailReminders === false) continue;
    const daysLeft = Math.ceil((new Date(doc.expiresAt) - now) / 86400000);
    const matchingThreshold = REMINDER_DAYS.find(
      (d) => daysLeft <= d && daysLeft >= 0 && !doc.remindersSent.includes(d)
    );
    if (!matchingThreshold) continue;

    await transporter.sendMail({
      from: process.env.SMTP_FROM || 'noreply@settlein.in',
      to: doc.owner.email,
      subject: `SettleIn Reminder: "${doc.label}" expires in ${daysLeft} day(s)`,
      text: `Hi ${doc.owner.name},\n\nYour document "${doc.label}" (${doc.type}) expires on ${new Date(
        doc.expiresAt
      ).toDateString()}.\n\nPlease renew or update it in SettleIn.`,
    });

    doc.remindersSent.push(matchingThreshold);
    await doc.save();
    sentCount += 1;
  }

  return sentCount;
}

export function startExpiryReminderJob() {
  return cron.schedule('0 9 * * *', () => {
    runExpiryReminderSweep().catch((err) => console.error('Expiry reminder job error:', err));
  });
}
