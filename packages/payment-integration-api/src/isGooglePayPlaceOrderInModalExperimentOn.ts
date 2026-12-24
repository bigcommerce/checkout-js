import { type PaymentMethod } from '@bigcommerce/checkout-sdk';

const hasPlaceOrderInModalFlag = (initializationData: unknown): boolean =>
    typeof initializationData === 'object' &&
    initializationData !== null &&
    'isPlaceOrderInModalExperimentOn' in initializationData &&
    initializationData.isPlaceOrderInModalExperimentOn === true;

export const isGooglePayPlaceOrderInModalExperimentOn = (methods: PaymentMethod[] = []): boolean =>
    methods.some(
        (method) =>
            method.id.startsWith('googlepay') &&
            hasPlaceOrderInModalFlag(method.initializationData),
    );
