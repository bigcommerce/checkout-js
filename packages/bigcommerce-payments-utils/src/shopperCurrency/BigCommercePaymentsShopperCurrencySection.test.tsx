import { createCheckoutService, type PaymentMethod } from '@bigcommerce/checkout-sdk';
import React from 'react';

import { CheckoutProvider } from '@bigcommerce/checkout/contexts';
import { getUniquePaymentMethodId } from '@bigcommerce/checkout/payment-integration-api';
import { getCart, getCheckout, getPaymentMethod } from '@bigcommerce/checkout/test-mocks';
import { render, screen } from '@bigcommerce/checkout/test-utils';

import BigCommercePaymentsShopperCurrencySection from './BigCommercePaymentsShopperCurrencySection';
import { type ShopperCurrencyOffer } from './shopperCurrency';

describe('BigCommercePaymentsShopperCurrencySection', () => {
    const checkoutService = createCheckoutService();
    const checkoutState = checkoutService.getState();

    let container: HTMLDivElement;

    const getMethod = (
        offer: Partial<ShopperCurrencyOffer> | null = {},
        hasSectionOnTopOfPaymentsList = true,
    ): PaymentMethod => ({
        ...getPaymentMethod(),
        id: 'bigcommerce_payments',
        initializationData: {
            hasSectionOnTopOfPaymentsList,
            ...(offer
                ? {
                      shopperCurrencyOffer: {
                          currency: 'PLN',
                          exchangeRate: '3.59',
                          fxId: 'fx-pln',
                          expiryTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
                          countryCode: 'PL',
                          isSelected: true,
                          hasShopperChoice: true,
                          ...offer,
                      },
                  }
                : {}),
        },
    });

    const renderSectionElement = (method?: PaymentMethod) => (
        <CheckoutProvider checkoutService={checkoutService}>
            <BigCommercePaymentsShopperCurrencySection method={method} />
        </CheckoutProvider>
    );

    beforeEach(() => {
        jest.spyOn(checkoutState.data, 'getCart').mockReturnValue(getCart());
        jest.spyOn(checkoutState.data, 'getCheckout').mockReturnValue({
            ...getCheckout(),
            outstandingBalance: 100,
        });
        jest.spyOn(checkoutService, 'loadPaymentMethods').mockResolvedValue(checkoutState);

        container = document.createElement('div');
        container.id = `${getUniquePaymentMethodId('bigcommerce_payments')}-provider-section-on-top-of-payments-list`;
        document.body.appendChild(container);
    });

    afterEach(() => {
        container.remove();
        jest.restoreAllMocks();
    });

    it('renders the currency choice in the section above the payment methods list', () => {
        render(renderSectionElement(getMethod()));

        expect(container).toContainElement(screen.getByTestId('bcp-shopper-currency'));
    });

    it('renders nothing without a method', () => {
        render(renderSectionElement());

        expect(screen.queryByTestId('bcp-shopper-currency')).not.toBeInTheDocument();
    });

    it('renders nothing when the method has no section above the payment methods list', () => {
        render(renderSectionElement(getMethod({}, false)));

        expect(screen.queryByTestId('bcp-shopper-currency')).not.toBeInTheDocument();
    });

    it('renders nothing without an offer', () => {
        render(renderSectionElement(getMethod(null)));

        expect(screen.queryByTestId('bcp-shopper-currency')).not.toBeInTheDocument();
    });

    it('renders nothing when the section is not in the page', () => {
        container.remove();

        render(renderSectionElement(getMethod()));

        expect(screen.queryByTestId('bcp-shopper-currency')).not.toBeInTheDocument();
    });

    it('starts the currency choice over for an offer in a new country', () => {
        const getUnchosenOffer = (offer: Partial<ShopperCurrencyOffer>) =>
            getMethod({ isSelected: false, hasShopperChoice: false, ...offer });

        const { rerender } = render(renderSectionElement(getUnchosenOffer({})));

        expect(checkoutService.loadPaymentMethods).toHaveBeenCalledTimes(1);

        // The same offer does not preselect again
        rerender(renderSectionElement(getUnchosenOffer({})));

        expect(checkoutService.loadPaymentMethods).toHaveBeenCalledTimes(1);

        rerender(
            renderSectionElement(
                getUnchosenOffer({ countryCode: 'DE', currency: 'EUR', fxId: 'fx-eur' }),
            ),
        );

        expect(checkoutService.loadPaymentMethods).toHaveBeenCalledTimes(2);
        expect(checkoutService.loadPaymentMethods).toHaveBeenLastCalledWith({
            params: { presentmentCurrency: 'EUR', fxId: 'fx-eur' },
        });
    });
});
