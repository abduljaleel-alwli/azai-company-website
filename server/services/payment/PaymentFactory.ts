import { PaymentProvider } from './PaymentProvider.js';
import { PayPalProvider } from './PayPalProvider.js';
import { CyberSourceProvider } from './CyberSourceProvider.js';

export class PaymentFactory {
  static getProvider(gateway: string): PaymentProvider {
    const key = (gateway || '').toUpperCase();
    switch (key) {
      case 'PAYPAL':
        return new PayPalProvider();
      case 'CYBERSOURCE':
      case 'ARAB_BANK':
      case 'ARABBANK':
      case 'CYBERSOURCE_ARAB_BANK':
        return new CyberSourceProvider();
      default:
        throw new Error(`Payment gateway ${gateway} is not supported`);
    }
  }
}
