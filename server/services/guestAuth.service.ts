import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import prisma from '../models/prisma.js';
import { dispatchVerificationEmailAsync } from './mail.service.js';

/**
 * Guest Auto-Registration Service
 * Isolated service to securely handle guest account creation during checkout.
 * Adheres to strict Zero-Trust & Military-Grade Security standards.
 */
export const guestAutoRegistrationService = {
  /**
   * Generates a highly secure, complex random password
   * Includes at least one uppercase, lowercase, number, and special character
   */
  generateSecurePassword: (): string => {
    const length = 16;
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const numbers = '0123456789';
    const specials = '!@#$%^&*()_+-=[]{}|;:,.<>?';
    
    let password = '';
    
    // Ensure at least one of each required character type
    password += uppercase[crypto.randomInt(uppercase.length)];
    password += lowercase[crypto.randomInt(lowercase.length)];
    password += numbers[crypto.randomInt(numbers.length)];
    password += specials[crypto.randomInt(specials.length)];
    
    const allChars = uppercase + lowercase + numbers + specials;
    
    for (let i = password.length; i < length; i++) {
      password += allChars[crypto.randomInt(allChars.length)];
    }
    
    // Shuffle the password
    return password.split('').sort(() => 0.5 - Math.random()).join('');
  },

  /**
   * Pre-generates password and hash to be used inside a transaction later.
   * This prevents bcrypt from blocking the event loop and timing out Prisma transactions.
   */
  prepareGuestAccountData: async () => {
    const securePassword = guestAutoRegistrationService.generateSecurePassword();
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(securePassword, salt);
    return { securePassword, hashedPassword };
  },

  /**
   * Securely creates a guest account using pre-hashed password.
   */
  createGuestAccountWithHash: async (customerData: {
    email: string;
    name: string;
    phone: string;
    city: string;
    address: string;
  }, hashedPassword: string, securePassword: string, tx: any) => {
    const rawVerificationToken = crypto.randomBytes(32).toString('hex');
    const hashedVerificationToken = crypto.createHash('sha256').update(rawVerificationToken).digest('hex');
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await tx.user.create({
      data: {
        email: customerData.email,
        name: customerData.name,
        password: hashedPassword,
        role: "CLIENT",
        isApproved: false,
        isEmailVerified: false,
        verificationToken: hashedVerificationToken,
        verificationExpires: verificationExpires,
        phone: customerData.phone,
        city: customerData.city,
        address: customerData.address
      }
    });

    if (process.env.REQUIRE_EMAIL_VERIFICATION !== 'false') {
      dispatchVerificationEmailAsync(customerData.email, rawVerificationToken, customerData.name);
    }

    return {
      userId: user.id,
      email: user.email,
      rawPassword: securePassword,
    };
  },

  /**
   * Securely creates a guest account with a cryptographically strong hashed password.
   */
  createGuestAccount: async (customerData: {
    email: string;
    name: string;
    phone: string;
    city: string;
    address: string;
  }, tx = prisma) => {
    // Generate secure password
    const securePassword = guestAutoRegistrationService.generateSecurePassword();
    
    // Hash password with strict standards matching the main Auth system
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(securePassword, salt);
    
    const rawVerificationToken = crypto.randomBytes(32).toString('hex');
    const hashedVerificationToken = crypto.createHash('sha256').update(rawVerificationToken).digest('hex');
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // Save to database securely
    const user = await tx.user.create({
      data: {
        email: customerData.email,
        name: customerData.name,
        password: hashedPassword,
        role: "CLIENT",
        isApproved: false, // Default rules apply
        isEmailVerified: false,
        verificationToken: hashedVerificationToken,
        verificationExpires: verificationExpires,
        phone: customerData.phone,
        city: customerData.city,
        address: customerData.address
      }
    });

    if (process.env.REQUIRE_EMAIL_VERIFICATION !== 'false') {
      dispatchVerificationEmailAsync(customerData.email, rawVerificationToken, customerData.name);
    }

    return {
      userId: user.id,
      email: user.email,
      rawPassword: securePassword, // Return one-time raw password to show to user
    };
  }
};
