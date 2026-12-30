import { type CheckoutSelectors, type PaymentMethod } from '@bigcommerce/checkout-sdk';

import { getShopperCurrencyOffer } from '@bigcommerce/checkout/bigcommerce-payments-utils';

/**
 * The currency the shopper chose to pay in instead of the cart one. The offer is taken from the
 * PayPal method, which shows the choice, when the method does not have it, as checkout-sdk does
 */
export default function getSelectedShopperCurrency(
    method: PaymentMethod,
    checkoutState: CheckoutSelectors,
): string | undefined {
    const hasOwnOffer = method.initializationData?.shopperCurrencyOffer !== undefined;
    const offerMethod = hasOwnOffer
        ? method
        : checkoutState.data.getPaymentMethod('bigcommerce_payments');
    const offer = offerMethod && getShopperCurrencyOffer(offerMethod);

    return offer?.isSelected ? offer.currency : undefined;
}
