import { type PaymentMethod } from '@bigcommerce/checkout-sdk';

import { isGooglePayPlaceOrderInModalExperimentOn } from './isGooglePayPlaceOrderInModalExperimentOn';

const getMethod = (id: string, initializationData?: unknown): PaymentMethod =>
    ({ id, initializationData }) as PaymentMethod;

describe('isGooglePayPlaceOrderInModalExperimentOn', () => {
    it('returns true when a Google Pay method has the flag on', () => {
        expect(
            isGooglePayPlaceOrderInModalExperimentOn([
                getMethod('googlepaystripe', { isPlaceOrderInModalExperimentOn: true }),
            ]),
        ).toBe(true);
    });

    it('returns false when the flag is off, missing or has a non-boolean value', () => {
        expect(
            isGooglePayPlaceOrderInModalExperimentOn([
                getMethod('googlepaystripe', { isPlaceOrderInModalExperimentOn: false }),
                getMethod('googlepayadyenv3', {}),
                getMethod('googlepaybraintree'),
                getMethod('googlepayauthorizenet', { isPlaceOrderInModalExperimentOn: 'true' }),
            ]),
        ).toBe(false);
    });

    it('ignores the flag on non Google Pay methods', () => {
        expect(
            isGooglePayPlaceOrderInModalExperimentOn([
                getMethod('applepay', { isPlaceOrderInModalExperimentOn: true }),
            ]),
        ).toBe(false);
    });

    it('returns false when there are no methods', () => {
        expect(isGooglePayPlaceOrderInModalExperimentOn()).toBe(false);
    });
});
