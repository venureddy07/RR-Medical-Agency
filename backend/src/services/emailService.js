import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.ethereal.email',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_PORT === '465',
  auth: {
    user: process.env.SMTP_EMAIL || 'verification@rrmedicals.in',
    pass: process.env.SMTP_PASSWORD || 'rrmedical_password_123'
  }
});

export const emailService = {
  /**
   * Sends an email using Nodemailer. Falls back to console logging if sending fails.
   */
  async sendEmail(to, subject, text) {
    const fromName = process.env.SMTP_FROM_NAME || 'RR Medical Agency';
    const fromEmail = process.env.SMTP_EMAIL || 'verification@rrmedicals.in';

    const mailOptions = {
      from: `"${fromName}" <${fromEmail}>`,
      to,
      subject,
      text
    };

    console.log(`================ EMAIL LOG ================`);
    console.log(`To: ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body:\n${text}`);
    console.log(`===========================================`);

    try {
      await transporter.sendMail(mailOptions);
      console.log(`Email sent successfully via SMTP to ${to}`);
    } catch (error) {
      console.warn(`SMTP Delivery failed, email logged to console only:`, error.message);
    }
  },

  /**
   * Send Registration Verification OTP Email
   */
  async sendVerificationOTP(to, otp) {
    const subject = 'Registration Email Verification OTP';
    const text = `Hello,

Your email verification code for RR Medical Agency registration is: ${otp}

This code is valid for 10 minutes. Please enter it on the verification page to complete your registration request.

Thank you.`;
    await this.sendEmail(to, subject, text);
  },

  /**
   * Send Forgot Password OTP Email
   */
  async sendPasswordResetOTP(to, otp) {
    const subject = 'Password Reset Request OTP';
    const text = `Hello,

Your verification code to reset your RR Medical Agency account password is: ${otp}

This code is valid for 10 minutes. If you did not request a password reset, please ignore this email.

Thank you.`;
    await this.sendEmail(to, subject, text);
  },

  /**
   * Send Password Changed Confirmation Email
   */
  async sendPasswordChangedConfirmation(to) {
    const subject = 'Password Changed Successfully';
    const text = `Hello,

Your RR Medical Agency account password was changed successfully.

If you did not perform this action, contact RR Medical Agency immediately.

Thank you.`;
    await this.sendEmail(to, subject, text);
  }
};

export default emailService;
