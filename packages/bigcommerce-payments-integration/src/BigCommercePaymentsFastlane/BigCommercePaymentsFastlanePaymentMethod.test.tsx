import {
    createCheckoutService,
    createLanguageService,
    type PaymentMethod,
} from '@bigcommerce/checkout-sdk';
import { createBigCommercePaymentsFastlanePaymentStrategy } from '@bigcommerce/checkout-sdk/integrations/bigcommerce-payments';
import React from 'react';

import { PaymentFormProvider, ThemeContext } from '@bigcommerce/checkout/contexts';
import { getPaymentFormServiceMock } from '@bigcommerce/checkout/test-mocks';
import { render } from '@bigcommerce/checkout/test-utils';

import BigCommercePaymentsFastlanePaymentMethod from './BigCommercePaymentsFastlanePaymentMethod';

describe('BigCommercePaymentsFastlanePaymentMethod', () => {
    const checkoutService = createCheckoutService();
    const checkoutState = checkoutService.getState();
    const paymentForm = getPaymentFormServiceMock();

    const method = {
        clientToken: 'token',
        config: {
            displayName: 'Credit Card',
            testMode: true,
        },
        id: 'bigcommerce_payments_fastlane',
        initializationData: {
            isAcceleratedCheckoutEnabled: true,
        },
        logoUrl: 'http://logo_url_path',
        method: 'credit-card',
        skipRedirectConfirmationAlert: false,
        supportedCards: ['VISA', 'MC'],
        type: 'PAYMENT_TYPE_API',
    };

    const props = {
        method,
        checkoutService,
        checkoutState,
        paymentForm: getPaymentFormServiceMock(),
        language: createLanguageService(),
        onUnhandledError: jest.fn(),
    };

    it('initializes BigCommercePaymentsFastlanePaymentMethod without enhanced styles when enhancedThemeV1 is disabled', () => {
        const initializePayment = jest
            .spyOn(checkoutService, 'initializePayment')
            .mockResolvedValue(checkoutState);

        render(
            <ThemeContext.Provider value={{ enhancedThemeV1: false }}>
                <PaymentFormProvider paymentForm={paymentForm}>
                    <BigCommercePaymentsFastlanePaymentMethod {...props} />
                </PaymentFormProvider>
            </ThemeContext.Provider>,
        );

        expect(initializePayment).toHaveBeenCalledWith({
            methodId: props.method.id,
            integrations: [createBigCommercePaymentsFastlanePaymentStrategy],
            bigcommerce_payments_fastlane: {
                onInit: expect.any(Function),
                onChange: expect.any(Function),
                onError: expect.any(Function),
                onErrorLog: expect.any(Function),
            },
        });
    });

    it('initializes BigCommercePaymentsFastlanePaymentMethod with enhanced styles when enhancedThemeV1 is enabled', () => {
        const initializePayment = jest
            .spyOn(checkoutService, 'initializePayment')
            .mockResolvedValue(checkoutState);

        render(
            <ThemeContext.Provider value={{ enhancedThemeV1: true }}>
                <PaymentFormProvider paymentForm={paymentForm}>
                    <BigCommercePaymentsFastlanePaymentMethod {...props} />
                </PaymentFormProvider>
            </ThemeContext.Provider>,
        );

        expect(initializePayment).toHaveBeenCalledWith({
            methodId: props.method.id,
            integrations: [createBigCommercePaymentsFastlanePaymentStrategy],
            bigcommerce_payments_fastlane: {
                onInit: expect.any(Function),
                onChange: expect.any(Function),
                onError: expect.any(Function),
                onErrorLog: expect.any(Function),
                styles: {
                    root: {
                        backgroundColorPrimary: '#f4f6ff',
                    },
                    input: {
                        borderRadius: '12px',
                    },
                },
            },
        });
    });

    it('deinitializes BigCommercePaymentsFastlanePaymentMethod with required props', () => {
        const deinitializePayment = jest
            .spyOn(checkoutService, 'deinitializePayment')
            .mockResolvedValue(checkoutState);

        const view = render(
            <PaymentFormProvider paymentForm={paymentForm}>
                <BigCommercePaymentsFastlanePaymentMethod {...props} />
            </PaymentFormProvider>,
        );

        view.unmount();

        expect(deinitializePayment).toHaveBeenCalledWith({
            methodId: props.method.id,
        });
    });

    describe('when the shopper chooses a currency', () => {
        const getMethodWithOffer = (isSelected: boolean, exchangeRate = '0.79') => ({
            ...method,
            initializationData: {
                ...method.initializationData,
                shopperCurrencyOffer: {
                    currency: 'GBP',
                    exchangeRate,
                    fxId: 'fx-id',
                    expiryTime: '2026-12-31T00:00:00Z',
                    countryCode: 'GB',
                    isSelected,
                    hasShopperChoice: isSelected,
                },
            },
        });

        const getComponent = (paymentMethod: PaymentMethod) => (
            <PaymentFormProvider paymentForm={paymentForm}>
                <BigCommercePaymentsFastlanePaymentMethod {...props} method={paymentMethod} />
            </PaymentFormProvider>
        );

        let initializePayment: jest.SpyInstance;
        let deinitializePayment: jest.SpyInstance;
        let renderCardComponents: jest.Mock[];

        beforeEach(() => {
            renderCardComponents = [];
            initializePayment = jest
                .spyOn(checkoutService, 'initializePayment')
                .mockImplementation((options) => {
                    const renderCardComponent = jest.fn();

                    renderCardComponents.push(renderCardComponent);
                    options.bigcommerce_payments_fastlane?.onInit?.(renderCardComponent);

                    return Promise.resolve(checkoutState);
                });
            deinitializePayment = jest
                .spyOn(checkoutService, 'deinitializePayment')
                .mockResolvedValue(checkoutState);

            initializePayment.mockClear();
            deinitializePayment.mockClear();
        });

        it('starts over when the currency changes, and again when it changes back', () => {
            const view = render(getComponent(getMethodWithOffer(false)));

            expect(initializePayment).toHaveBeenCalledTimes(1);

            view.rerender(getComponent(getMethodWithOffer(true)));

            expect(deinitializePayment).toHaveBeenCalledTimes(1);
            expect(initializePayment).toHaveBeenCalledTimes(2);

            view.rerender(getComponent(getMethodWithOffer(false)));

            expect(deinitializePayment).toHaveBeenCalledTimes(2);
            expect(initializePayment).toHaveBeenCalledTimes(3);
        });

        it('starts over when the currency of the PayPal method changes and fastlane has no offer data', () => {
            const getPaymentMethod = jest
                .spyOn(checkoutState.data, 'getPaymentMethod')
                .mockReturnValue(getMethodWithOffer(false));
            const view = render(getComponent(method));

            getPaymentMethod.mockReturnValue(getMethodWithOffer(true));
            view.rerender(getComponent(method));

            expect(deinitializePayment).toHaveBeenCalledTimes(1);
            expect(initializePayment).toHaveBeenCalledTimes(2);

            getPaymentMethod.mockRestore();
        });

        it('renders only the card form of the new currency after the change', () => {
            const view = render(getComponent(getMethodWithOffer(false)));

            view.rerender(getComponent(getMethodWithOffer(false)));

            expect(renderCardComponents[0]).toHaveBeenCalledTimes(1);

            view.rerender(getComponent(getMethodWithOffer(true)));
            view.rerender(getComponent(getMethodWithOffer(true)));

            expect(renderCardComponents[0]).toHaveBeenCalledTimes(1);
            expect(renderCardComponents[1]).toHaveBeenCalledTimes(1);
        });

        it('does not start over when only the rate changes', () => {
            const view = render(getComponent(getMethodWithOffer(true)));

            view.rerender(getComponent(getMethodWithOffer(true, '0.8')));

            expect(deinitializePayment).not.toHaveBeenCalled();
            expect(initializePayment).toHaveBeenCalledTimes(1);
        });
    });
});
