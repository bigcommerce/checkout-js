import { type PaymentMethod } from '@bigcommerce/checkout-sdk';

import { getPaymentMethod } from '@bigcommerce/checkout/test-mocks';

import {
    convertAmount,
    formatRate,
    getCountryName,
    getShopperCurrencyOffer,
    type ShopperCurrencyOffer,
} from './shopperCurrency';

describe('shopperCurrency', () => {
    it('rounds the converted amount half up to the minor unit', () => {
        expect(convertAmount(10.01, '1.5', 'EUR')).toBe(15.02);
        expect(convertAmount(100, '3.59', 'PLN')).toBe(359);
    });

    it('rounds half up amounts that floating point puts just below the half', () => {
        expect(convertAmount(1.005, '1', 'USD')).toBe(1.01);
        expect(convertAmount(1.15, '1.5', 'USD')).toBe(1.73);
        expect(convertAmount(2.675, '1', 'EUR')).toBe(2.68);
    });

    it('rounds to whole units for currencies without decimals', () => {
        expect(convertAmount(100, '152.345', 'JPY')).toBe(15235);
    });

    it('shows the rate with up to 4 decimals', () => {
        expect(formatRate('5.481535347546276')).toBe('5.4815');
        expect(formatRate('152.345')).toBe('152.345');
    });

    it('shows a rate below 1 with 4 significant digits', () => {
        expect(formatRate('0.0000631245')).toBe('0.00006312');
        expect(formatRate('0.92')).toBe('0.92');
    });

    it('names the country', () => {
        expect(getCountryName('PL')).toBe('Poland');
    });

    describe('getShopperCurrencyOffer', () => {
        const offer: ShopperCurrencyOffer = {
            currency: 'PLN',
            exchangeRate: '3.59',
            fxId: 'fx-pln',
            expiryTime: '2026-12-31T00:00:00Z',
            countryCode: 'PL',
            isSelected: true,
            hasShopperChoice: true,
        };

        const getMethod = (shopperCurrencyOffer: unknown): PaymentMethod => ({
            ...getPaymentMethod(),
            initializationData: { shopperCurrencyOffer },
        });

        it('returns the offer', () => {
            expect(getShopperCurrencyOffer(getMethod(offer))).toBe(offer);
        });

        it('returns nothing without an offer', () => {
            expect(getShopperCurrencyOffer(getMethod(undefined))).toBeUndefined();
            expect(
                getShopperCurrencyOffer({ ...getPaymentMethod(), initializationData: undefined }),
            ).toBeUndefined();
        });

        it.each([
            ['an invalid currency code', { currency: 'EURO' }],
            ['a lowercase currency code', { currency: 'pln' }],
            ['a rate that is not a number', { exchangeRate: 'abc' }],
            ['a zero rate', { exchangeRate: '0' }],
            ['a negative rate', { exchangeRate: '-3.59' }],
            ['no FX id', { fxId: undefined }],
            ['no expiry time', { expiryTime: undefined }],
            ['no country', { countryCode: undefined }],
            ['an invalid country code', { countryCode: 'POL' }],
        ])('returns nothing for an offer with %s', (_, override) => {
            expect(getShopperCurrencyOffer(getMethod({ ...offer, ...override }))).toBeUndefined();
        });
    });
});
