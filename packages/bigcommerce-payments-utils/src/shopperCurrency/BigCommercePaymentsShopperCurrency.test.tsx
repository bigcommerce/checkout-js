import { createCheckoutService, type PaymentMethod } from '@bigcommerce/checkout-sdk';
import { noop } from 'lodash';
import React from 'react';

import { CheckoutProvider } from '@bigcommerce/checkout/contexts';
import { getCart, getCheckout, getPaymentMethod } from '@bigcommerce/checkout/test-mocks';
import { act, render, screen } from '@bigcommerce/checkout/test-utils';

import BigCommercePaymentsShopperCurrency from './BigCommercePaymentsShopperCurrency';
import { type ShopperCurrencyOffer } from './shopperCurrency';

describe('BigCommercePaymentsShopperCurrency', () => {
    const checkoutService = createCheckoutService();
    const checkoutState = checkoutService.getState();

    const getMethod = (offer: Partial<ShopperCurrencyOffer> = {}): PaymentMethod => ({
        ...getPaymentMethod(),
        id: 'bigcommerce_payments',
        initializationData: {
            hasSectionOnTopOfPaymentsList: true,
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
        },
    });

    const flushPromises = () =>
        act(async () => {
            for (let i = 0; i < 5; i += 1) {
                // eslint-disable-next-line no-await-in-loop
                await Promise.resolve();
            }
        });

    const errorLogger = { log: jest.fn() };

    const renderSection = (method: PaymentMethod) =>
        render(
            <CheckoutProvider checkoutService={checkoutService} errorLogger={errorLogger}>
                <BigCommercePaymentsShopperCurrency method={method} />
            </CheckoutProvider>,
        );

    beforeEach(() => {
        errorLogger.log.mockClear();
        jest.spyOn(checkoutState.data, 'getCart').mockReturnValue(getCart());
        jest.spyOn(checkoutState.data, 'getCheckout').mockReturnValue({
            ...getCheckout(),
            outstandingBalance: 100,
        });
        jest.spyOn(checkoutService, 'loadPaymentMethods').mockResolvedValue(checkoutState);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('offers the cart amount in the shopper currency at the PayPal rate', () => {
        renderSection(getMethod());

        expect(screen.getByTestId('bcp-shopper-currency-option-PLN')).toHaveTextContent('359.00');
        expect(screen.getByTestId('bcp-shopper-currency-option-USD')).toHaveTextContent('$100.00');
        expect(screen.getByText(/1 USD = 3\.59 PLN/)).toBeInTheDocument();
        expect(screen.getByText(/Poland/)).toBeInTheDocument();
    });

    it('marks the currency the shopper pays in', () => {
        renderSection(getMethod());

        expect(screen.getByTestId('bcp-shopper-currency-option-PLN')).toHaveAttribute(
            'aria-pressed',
            'true',
        );
        expect(screen.getByTestId('bcp-shopper-currency-option-USD')).toHaveAttribute(
            'aria-pressed',
            'false',
        );
    });

    it('loads the payment methods of the cart currency when the shopper picks it', () => {
        renderSection(getMethod());

        screen.getByTestId('bcp-shopper-currency-option-USD').click();

        expect(checkoutService.loadPaymentMethods).toHaveBeenCalledWith({
            params: { presentmentCurrency: 'USD' },
        });
    });

    it('loads the payment methods of the shopper currency with the rate they saw', () => {
        renderSection(getMethod({ isSelected: false }));

        screen.getByTestId('bcp-shopper-currency-option-PLN').click();

        expect(checkoutService.loadPaymentMethods).toHaveBeenCalledWith({
            params: { presentmentCurrency: 'PLN', fxId: 'fx-pln' },
        });
    });

    it('preselects the shopper currency before the shopper chooses', () => {
        renderSection(getMethod({ isSelected: false, hasShopperChoice: false }));

        expect(checkoutService.loadPaymentMethods).toHaveBeenCalledWith({
            params: { presentmentCurrency: 'PLN', fxId: 'fx-pln' },
        });
    });

    it('does not preselect once the shopper chose', () => {
        renderSection(getMethod({ isSelected: false }));

        expect(checkoutService.loadPaymentMethods).not.toHaveBeenCalled();
    });

    it('does not preselect the shopper currency when it is already selected', () => {
        renderSection(getMethod({ isSelected: true, hasShopperChoice: false }));

        expect(checkoutService.loadPaymentMethods).not.toHaveBeenCalled();
    });

    it('does not show an error when the preselect fails', async () => {
        jest.spyOn(checkoutService, 'loadPaymentMethods').mockRejectedValue(new Error('failed'));

        renderSection(getMethod({ isSelected: false, hasShopperChoice: false }));

        await flushPromises();

        expect(checkoutService.loadPaymentMethods).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId('bcp-shopper-currency-error')).not.toBeInTheDocument();
    });

    it('renders nothing without an offer', () => {
        const { container } = renderSection({ ...getPaymentMethod(), initializationData: {} });

        expect(container).toBeEmptyDOMElement();
    });

    it('renders nothing and does not preselect when the offer is in the cart currency', () => {
        const { container } = renderSection(
            getMethod({ currency: 'USD', isSelected: false, hasShopperChoice: false }),
        );

        expect(container).toBeEmptyDOMElement();
        expect(checkoutService.loadPaymentMethods).not.toHaveBeenCalled();
    });

    it('tells the shopper when the currency could not be updated', async () => {
        jest.spyOn(checkoutService, 'loadPaymentMethods').mockRejectedValue(new Error('failed'));

        renderSection(getMethod());

        screen.getByTestId('bcp-shopper-currency-option-USD').click();

        expect(await screen.findByTestId('bcp-shopper-currency-error')).toBeInTheDocument();
        expect(screen.getByTestId('bcp-shopper-currency-option-USD')).toBeEnabled();
    });

    it('logs the error when the currency could not be updated', async () => {
        const error = new Error('failed');

        jest.spyOn(checkoutService, 'loadPaymentMethods').mockRejectedValue(error);

        renderSection(getMethod());

        screen.getByTestId('bcp-shopper-currency-option-USD').click();
        await screen.findByTestId('bcp-shopper-currency-error');

        expect(errorLogger.log).toHaveBeenCalledWith(error);
    });

    it('logs the error of a silent reload without showing it', async () => {
        const error = new Error('failed');

        jest.spyOn(checkoutService, 'loadPaymentMethods').mockRejectedValue(error);

        renderSection(getMethod({ isSelected: false, hasShopperChoice: false }));

        await flushPromises();

        expect(errorLogger.log).toHaveBeenCalledWith(error);
        expect(screen.queryByTestId('bcp-shopper-currency-error')).not.toBeInTheDocument();
    });

    it('clears the error once the currency is updated', async () => {
        jest.spyOn(checkoutService, 'loadPaymentMethods')
            .mockRejectedValueOnce(new Error('failed'))
            .mockResolvedValueOnce(checkoutState);

        renderSection(getMethod());

        screen.getByTestId('bcp-shopper-currency-option-USD').click();
        await screen.findByTestId('bcp-shopper-currency-error');

        screen.getByTestId('bcp-shopper-currency-option-USD').click();

        await act(async () => {
            await Promise.resolve();
        });

        expect(screen.queryByTestId('bcp-shopper-currency-error')).not.toBeInTheDocument();
    });

    describe('rate refresh', () => {
        const expiringIn = (ms: number) => new Date(Date.now() + ms).toISOString();

        beforeEach(() => {
            jest.useFakeTimers();
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        it('reloads the rate a minute before the quote expires', () => {
            renderSection(getMethod({ expiryTime: expiringIn(5 * 60 * 1000) }));

            act(() => {
                jest.advanceTimersByTime(4 * 60 * 1000 - 1);
            });

            expect(checkoutService.loadPaymentMethods).not.toHaveBeenCalled();

            act(() => {
                jest.advanceTimersByTime(1);
            });

            expect(checkoutService.loadPaymentMethods).toHaveBeenCalledWith({
                params: { presentmentCurrency: 'PLN' },
            });
        });

        it('waits before reloading a quote that is already about to expire', () => {
            renderSection(getMethod({ expiryTime: expiringIn(-60 * 1000) }));

            act(() => {
                jest.advanceTimersByTime(29 * 1000);
            });

            expect(checkoutService.loadPaymentMethods).not.toHaveBeenCalled();

            act(() => {
                jest.advanceTimersByTime(1000);
            });

            expect(checkoutService.loadPaymentMethods).toHaveBeenCalledTimes(1);
        });

        it('reloads each quote only once', () => {
            const expiryTime = expiringIn(-60 * 1000);
            const { rerender } = renderSection(getMethod({ expiryTime }));

            act(() => {
                jest.advanceTimersByTime(30 * 1000);
            });

            // The reload returns the same quote
            rerender(
                <CheckoutProvider checkoutService={checkoutService}>
                    <BigCommercePaymentsShopperCurrency method={getMethod({ expiryTime })} />
                </CheckoutProvider>,
            );

            act(() => {
                jest.advanceTimersByTime(10 * 60 * 1000);
            });

            expect(checkoutService.loadPaymentMethods).toHaveBeenCalledTimes(1);
        });

        it('tries the refresh again when it fails, without an error', async () => {
            jest.spyOn(checkoutService, 'loadPaymentMethods')
                .mockRejectedValueOnce(new Error('failed'))
                .mockResolvedValueOnce(checkoutState);

            renderSection(getMethod({ expiryTime: expiringIn(-60 * 1000) }));

            act(() => {
                jest.advanceTimersByTime(30 * 1000);
            });
            await flushPromises();

            expect(checkoutService.loadPaymentMethods).toHaveBeenCalledTimes(1);
            expect(screen.queryByTestId('bcp-shopper-currency-error')).not.toBeInTheDocument();

            act(() => {
                jest.advanceTimersByTime(30 * 1000);
            });
            await flushPromises();

            expect(checkoutService.loadPaymentMethods).toHaveBeenCalledTimes(2);

            // The quote is refreshed: no more reloads for it
            act(() => {
                jest.advanceTimersByTime(10 * 60 * 1000);
            });

            expect(checkoutService.loadPaymentMethods).toHaveBeenCalledTimes(2);
        });

        it('does not reload while another reload is in progress', () => {
            jest.spyOn(checkoutService, 'loadPaymentMethods').mockReturnValue(new Promise(noop));

            renderSection(
                getMethod({
                    expiryTime: expiringIn(-60 * 1000),
                    isSelected: false,
                    hasShopperChoice: false,
                }),
            );

            act(() => {
                jest.advanceTimersByTime(30 * 1000);
            });

            expect(checkoutService.loadPaymentMethods).toHaveBeenCalledTimes(1);
        });
    });
});
