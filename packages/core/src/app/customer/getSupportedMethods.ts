import { type PaymentMethod } from '@bigcommerce/checkout-sdk';

const APPLE_PAY = 'applepay';

// TODO: The API should tell UI which payment method offers its own checkout button
export const SUPPORTED_METHODS: string[] = [
    'amazonpay',
    APPLE_PAY,
    'chasepay',
    'bigcommerce_payments',
    'bigcommerce_payments_paylater',
    'bigcommerce_payments_venmo',
    'braintreevisacheckout',
    'braintreepaypal',
    'braintreepaypalcredit',
    'paypalcommerce',
    'paypalcommercevenmo',
    'paypalcommercecredit',
    'googlepayadyenv2',
    'googlepayadyenv3',
    'googlepayauthorizenet',
    'googlepaybnz',
    'googlepaybraintree',
    'googlepaycheckoutcom',
    'googlepaycybersourcev2',
    'googlepayorbital',
    'googlepaystripe',
    'googlepaystripeupe',
    'googlepayworldpayaccess',
    'googlepaypaypalcommerce',
    'googlepaytdonlinemart',
    'stripeocs',
    'sbcpayments',
    'googlepaystripeocs',
    'googlepay_bigcommerce_payments',
];

export const getSupportedMethodIds = (
    requestedMethodIds: string[],
    loadedPaymentMethods: PaymentMethod[] = [],
): string[] => {
    const hiddenMethodIds = loadedPaymentMethods
        .filter((method) => method.initializationData?.isHidden)
        .map((method) => method.id);

    return requestedMethodIds.filter(
        (methodId) => SUPPORTED_METHODS.includes(methodId) && !hiddenMethodIds.includes(methodId),
    );
};
