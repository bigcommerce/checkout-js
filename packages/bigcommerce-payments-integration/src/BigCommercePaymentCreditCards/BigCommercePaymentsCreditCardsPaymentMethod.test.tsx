import {
    type CheckoutSelectors,
    type CheckoutService,
    createCheckoutService,
    createLanguageService,
    type PaymentMethod,
} from '@bigcommerce/checkout-sdk';
import { createBigCommercePaymentsCreditCardsPaymentStrategy } from '@bigcommerce/checkout-sdk/integrations/bigcommerce-payments';
import { Formik } from 'formik';
import { noop } from 'lodash';
import React, { type FunctionComponent } from 'react';

import {
    CheckoutProvider,
    LocaleContext,
    type LocaleContextType,
    PaymentFormContext,
    type PaymentFormService,
} from '@bigcommerce/checkout/contexts';
import { type CreditCardPaymentMethodValues } from '@bigcommerce/checkout/credit-card-integration';
import { createLocaleContext } from '@bigcommerce/checkout/locale';
import { type PaymentMethodProps } from '@bigcommerce/checkout/payment-integration-api';
import {
    getCardInstrument,
    getCart,
    getCheckout,
    getConsignment,
    getCustomer,
    getPaymentFormServiceMock,
    getPaymentMethod,
    getStoreConfig,
} from '@bigcommerce/checkout/test-mocks';
import { act, fireEvent, render, screen, waitFor } from '@bigcommerce/checkout/test-utils';

import BigCommercePaymentsCreditCardsPaymentMethod from './BigCommercePaymentsCreditCardsPaymentMethod';

describe('BigCommercePaymentsCreditCardPaymentMethod', () => {
    let initialValues: CreditCardPaymentMethodValues;
    let method: PaymentMethod;
    let checkoutService: CheckoutService;
    let checkoutState: CheckoutSelectors;
    let defaultProps: PaymentMethodProps;
    let localeContext: LocaleContextType;
    let PaymentMethodTest: FunctionComponent<PaymentMethodProps>;
    let paymentForm: PaymentFormService;

    beforeEach(() => {
        initialValues = {
            ccCustomerCode: '',
            ccCvv: '',
            ccExpiry: '',
            ccName: '',
            ccNumber: '',
            instrumentId: '',
        };
        paymentForm = getPaymentFormServiceMock();
        checkoutService = createCheckoutService();
        checkoutState = checkoutService.getState();
        localeContext = createLocaleContext(getStoreConfig());
        method = { ...getPaymentMethod(), id: 'bigcommerce_payments_creditcards' };

        defaultProps = {
            method,
            checkoutService,
            checkoutState,
            paymentForm,
            language: createLanguageService(),
            onUnhandledError: jest.fn(),
        };

        jest.spyOn(checkoutService, 'loadInstruments').mockResolvedValue(checkoutState);
        jest.spyOn(checkoutService, 'deinitializePayment').mockResolvedValue(checkoutState);
        jest.spyOn(checkoutService, 'initializePayment').mockResolvedValue(checkoutState);

        jest.spyOn(checkoutState.data, 'getCart').mockReturnValue(getCart());
        jest.spyOn(checkoutState.data, 'getConfig').mockReturnValue(getStoreConfig());
        jest.spyOn(checkoutState.data, 'getConsignments').mockReturnValue([getConsignment()]);
        jest.spyOn(checkoutState.data, 'getCustomer').mockReturnValue(getCustomer());
        jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([]);
        jest.spyOn(checkoutState.data, 'isPaymentDataRequired').mockReturnValue(true);
        jest.spyOn(checkoutState.data, 'getCheckout').mockReturnValue(getCheckout());

        PaymentMethodTest = (props) => (
            <CheckoutProvider checkoutService={checkoutService}>
                <PaymentFormContext.Provider value={{ paymentForm }}>
                    <LocaleContext.Provider value={localeContext}>
                        <Formik initialValues={initialValues} onSubmit={noop}>
                            <BigCommercePaymentsCreditCardsPaymentMethod {...props} />
                        </Formik>
                    </LocaleContext.Provider>
                </PaymentFormContext.Provider>
            </CheckoutProvider>
        );
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('renders as credit card payment method component', () => {
        render(<PaymentMethodTest {...defaultProps} />);

        expect(document.querySelector('.paymentMethod--creditCard')).toBeInTheDocument();
    });

    it('initializes payment method when component mounts', async () => {
        render(<PaymentMethodTest {...defaultProps} />);

        await new Promise((resolve) => process.nextTick(resolve));

        expect(checkoutService.initializePayment).toHaveBeenCalledWith(
            expect.objectContaining({
                integrations: [createBigCommercePaymentsCreditCardsPaymentStrategy],
            }),
        );
    });

    it('calls initializePayment with correct arguments', async () => {
        render(<PaymentMethodTest {...defaultProps} />);

        await new Promise((resolve) => process.nextTick(resolve));

        expect(checkoutService.initializePayment).toHaveBeenCalledWith(
            expect.objectContaining({
                methodId: 'bigcommerce_payments_creditcards',
                bigcommerce_payments_creditcards: expect.any(Object),
            }),
        );
    });

    it('calls deinitializePayment with correct arguments on unmount', () => {
        const { unmount } = render(<PaymentMethodTest {...defaultProps} />);

        unmount();

        expect(checkoutService.deinitializePayment).toHaveBeenCalledWith({
            methodId: 'bigcommerce_payments_creditcards',
        });
    });

    it('calls getHostedFormOptions and returns styles with all expected child options', async () => {
        render(<PaymentMethodTest {...defaultProps} />);
        await new Promise((resolve) => process.nextTick(resolve));

        const call = (checkoutService.initializePayment as jest.Mock).mock.calls[0][0];

        if (call.bigcommerce_payments_creditcards?.form) {
            const options = await call.bigcommerce_payments_creditcards.form();

            expect(options).toHaveProperty('styles');
            ['default', 'error', 'focus'].forEach((styleKey) => {
                expect(options.styles).toHaveProperty(styleKey);
                expect(options.styles[styleKey]).toHaveProperty('color');
                expect(options.styles[styleKey]).toHaveProperty('fontFamily');
                expect(options.styles[styleKey]).toHaveProperty('fontSize');
                expect(options.styles[styleKey]).toHaveProperty('fontWeight');
            });
        }
    });

    it('calls all functions in getHostedFormOptions', async () => {
        render(<PaymentMethodTest {...defaultProps} />);
        await new Promise((resolve) => process.nextTick(resolve));

        const call = (checkoutService.initializePayment as jest.Mock).mock.calls[0][0];

        if (call.bigcommerce_payments_creditcards?.form) {
            const options = await call.bigcommerce_payments_creditcards.form();

            expect(typeof options.onBlur).toBe('function');
            expect(typeof options.onCardTypeChange).toBe('function');
            expect(typeof options.onEnter).toBe('function');
            expect(typeof options.onFocus).toBe('function');
            expect(typeof options.onValidate).toBe('function');

            // Call each function to ensure they are callable
            expect(() => options.onBlur({ fieldType: 'cardNumber' })).not.toThrow();
            expect(() => options.onCardTypeChange({ cardType: 'visa' })).not.toThrow();
            expect(() => options.onEnter()).not.toThrow();
            expect(() => options.onFocus({ fieldType: 'cardNumber' })).not.toThrow();
            expect(() =>
                options.onValidate({
                    errors: {
                        cardNumber: [{ type: 'required' }],
                    },
                }),
            ).not.toThrow();
        }
    });

    it('getHostedFormOptions returns correct fields for selectedInstrument with required verifications', async () => {
        // Simulate selectedInstrument with both isInstrumentCardNumberRequired and isInstrumentCardCodeRequired returning true
        const selectedInstrument = {
            bigpayToken: 'test-token',
        };

        const isInstrumentCardNumberRequiredSelector = jest.fn().mockReturnValue(true);
        const isInstrumentCardCodeRequiredSelector = jest.fn().mockReturnValue(true);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (defaultProps.checkoutState as any).data.isInstrumentCardNumberRequired =
            isInstrumentCardNumberRequiredSelector;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (defaultProps.checkoutState as any).data.isInstrumentCardCodeRequired =
            isInstrumentCardCodeRequiredSelector;

        render(<PaymentMethodTest {...defaultProps} />);
        await new Promise((resolve) => process.nextTick(resolve));

        const call = (checkoutService.initializePayment as jest.Mock).mock.calls[0][0];

        if (call.bigcommerce_payments_creditcards?.form) {
            const options = await call.bigcommerce_payments_creditcards.form(selectedInstrument);

            expect(options.fields.cardCodeVerification).toEqual(
                expect.objectContaining({
                    accessibilityLabel: expect.any(String),
                    containerId: expect.any(String),
                    instrumentId: selectedInstrument.bigpayToken,
                }),
            );
            expect(options.fields.cardNumberVerification).toEqual(
                expect.objectContaining({
                    accessibilityLabel: expect.any(String),
                    containerId: expect.any(String),
                    instrumentId: selectedInstrument.bigpayToken,
                }),
            );
            expect(options.fields.cardExpiryVerification).toEqual(
                expect.objectContaining({
                    accessibilityLabel: expect.any(String),
                    containerId: expect.any(String),
                    instrumentId: selectedInstrument.bigpayToken,
                }),
            );
        }
    });

    it('getHostedFormOptions returns correct fields for selectedInstrument with no required verifications', async () => {
        // Simulate selectedInstrument with both isInstrumentCardNumberRequired and isInstrumentCardCodeRequired returning false
        const selectedInstrument = {
            bigpayToken: 'test-token',
        };

        const isInstrumentCardNumberRequiredSelector = jest.fn().mockReturnValue(false);
        const isInstrumentCardCodeRequiredSelector = jest.fn().mockReturnValue(false);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (defaultProps.checkoutState as any).data.isInstrumentCardNumberRequired =
            isInstrumentCardNumberRequiredSelector;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (defaultProps.checkoutState as any).data.isInstrumentCardCodeRequired =
            isInstrumentCardCodeRequiredSelector;

        render(<PaymentMethodTest {...defaultProps} />);
        await new Promise((resolve) => process.nextTick(resolve));

        const call = (checkoutService.initializePayment as jest.Mock).mock.calls[0][0];

        if (call.bigcommerce_payments_creditcards?.form) {
            const options = await call.bigcommerce_payments_creditcards.form(selectedInstrument);

            expect(options.fields.cardCodeVerification).toBeUndefined();
            expect(options.fields.cardNumberVerification).toBeUndefined();
            expect(options.fields.cardExpiryVerification).toBeUndefined();
        }
    });

    it('getHostedFormOptions returns correct fields when not using instrument', async () => {
        render(<PaymentMethodTest {...defaultProps} />);
        await new Promise((resolve) => process.nextTick(resolve));

        const call = (checkoutService.initializePayment as jest.Mock).mock.calls[0][0];

        if (call.bigcommerce_payments_creditcards?.form) {
            const options = await call.bigcommerce_payments_creditcards.form();

            expect(options.fields.cardCode).toEqual(
                expect.objectContaining({
                    accessibilityLabel: expect.any(String),
                    containerId: expect.any(String),
                }),
            );
            expect(options.fields.cardExpiry).toEqual(
                expect.objectContaining({
                    accessibilityLabel: expect.any(String),
                    containerId: expect.any(String),
                    placeholder: expect.any(String),
                }),
            );
            expect(options.fields.cardName).toEqual(
                expect.objectContaining({
                    accessibilityLabel: expect.any(String),
                    containerId: expect.any(String),
                }),
            );
            expect(options.fields.cardNumber).toEqual(
                expect.objectContaining({
                    accessibilityLabel: expect.any(String),
                    containerId: expect.any(String),
                }),
            );
        }
    });

    it('getHostedFormOptions returns empty styles object if styleContainerId is undefined', async () => {
        // Simulate selectedInstrument with isInstrumentCardCodeRequired returning false
        const selectedInstrument = {
            bigpayToken: 'test-token',
        };

        const isInstrumentCardNumberRequiredSelector = jest.fn().mockReturnValue(false);
        const isInstrumentCardCodeRequiredSelector = jest.fn().mockReturnValue(false);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (defaultProps.checkoutState as any).data.isInstrumentCardNumberRequired =
            isInstrumentCardNumberRequiredSelector;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (defaultProps.checkoutState as any).data.isInstrumentCardCodeRequired =
            isInstrumentCardCodeRequiredSelector;

        render(<PaymentMethodTest {...defaultProps} />);
        await new Promise((resolve) => process.nextTick(resolve));

        const call = (checkoutService.initializePayment as jest.Mock).mock.calls[0][0];

        if (call.bigcommerce_payments_creditcards?.form) {
            const options = await call.bigcommerce_payments_creditcards.form(selectedInstrument);

            expect(options.styles).toEqual({});
        }
    });

    it('renders fallback form when isHostedFormEnabled is false', () => {
        defaultProps.method.config.isHostedFormEnabled = false;

        render(<PaymentMethodTest {...defaultProps} />);

        expect(document.querySelector('.paymentMethod--creditCard')).toBeInTheDocument();
    });

    it('renders with required customer code and cardholder name fields', () => {
        defaultProps.method.config.requireCustomerCode = true;
        defaultProps.method.config.showCardHolderName = true;

        render(<PaymentMethodTest {...defaultProps} />);

        expect(screen.getByText('Customer Code')).toBeInTheDocument();
        expect(screen.getByLabelText(/Name on Card/i)).toBeInTheDocument();
    });

    it('renders card code field if cardCode is true', () => {
        defaultProps.method.config.cardCode = true;

        render(<PaymentMethodTest {...defaultProps} />);

        expect(
            screen.getByRole('textbox', { name: /CVV|Security Code|Card Code/i }),
        ).toBeInTheDocument();
    });

    it('calls onUnhandledError if error occurs during initializePayment', async () => {
        (checkoutService.initializePayment as jest.Mock).mockRejectedValueOnce(
            new Error('init error'),
        );

        render(<PaymentMethodTest {...defaultProps} />);

        await new Promise((resolve) => process.nextTick(resolve));

        expect(defaultProps.onUnhandledError).toHaveBeenCalled();
    });

    it('sets validation schema if payment is required', () => {
        jest.spyOn(checkoutState.data, 'isPaymentDataRequired').mockReturnValue(true);

        render(<PaymentMethodTest {...defaultProps} />);

        expect(paymentForm.setValidationSchema).toHaveBeenCalled();
    });

    it('deinitializes payment method when component unmounts', () => {
        const { unmount } = render(<PaymentMethodTest {...defaultProps} />);

        expect(checkoutService.deinitializePayment).not.toHaveBeenCalled();

        unmount();

        expect(checkoutService.deinitializePayment).toHaveBeenCalled();
    });

    it('renders loading overlay while waiting for method to initialize', () => {
        jest.spyOn(checkoutState.statuses, 'isLoadingInstruments').mockReturnValue(true);

        render(<PaymentMethodTest {...defaultProps} />);

        expect(document.getElementsByClassName('loadingOverlay')).toHaveLength(1);
    });

    it('renders customer code field if requireCustomerCode is true', () => {
        defaultProps.method.config.requireCustomerCode = true;

        render(<PaymentMethodTest {...defaultProps} />);

        expect(screen.getByText('Customer Code')).toBeInTheDocument();
    });

    it('renders save card checkbox if vaulting is enabled', async () => {
        defaultProps.method.config.isVaultingEnabled = true;

        jest.spyOn(checkoutState.data, 'getCustomer').mockReturnValue(getCustomer());
        jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([]);

        render(<PaymentMethodTest {...defaultProps} />);

        await waitFor(() => {
            expect(screen.getByText('Save this card for future transactions')).toBeInTheDocument();
        });
    });

    it('uses PaymentMethod to retrieve instruments', () => {
        render(<PaymentMethodTest {...defaultProps} />);

        expect(checkoutState.data.getInstruments).toHaveBeenCalledWith(defaultProps.method);
    });

    it('renders with save card checkbox if vaulting is enabled and no instruments', async () => {
        defaultProps.method.config.isVaultingEnabled = true;
        jest.spyOn(checkoutState.data, 'getCustomer').mockReturnValue(getCustomer());
        jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([]);

        render(<PaymentMethodTest {...defaultProps} />);

        await waitFor(() => {
            expect(screen.getByText('Save this card for future transactions')).toBeInTheDocument();
        });
    });

    it('does not render save card checkbox if vaulting is disabled', () => {
        defaultProps.method.config.isVaultingEnabled = false;
        jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([]);

        render(<PaymentMethodTest {...defaultProps} />);

        expect(
            screen.queryByText('Save this card for future transactions'),
        ).not.toBeInTheDocument();
    });

    it('does not show instruments fieldset when there are no stored instruments', () => {
        defaultProps.method.config.isVaultingEnabled = false;

        jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([]);

        render(<PaymentMethodTest {...defaultProps} />);

        expect(screen.queryByTestId('account-instrument-fieldset')).not.toBeInTheDocument();
    });

    describe('when the shopper chooses a currency', () => {
        const getMethodWithOffer = (isSelected: boolean): PaymentMethod => ({
            ...method,
            config: { ...method.config, isHostedFormEnabled: true },
            initializationData: {
                ...method.initializationData,
                shopperCurrencyOffer: {
                    currency: 'EUR',
                    exchangeRate: '0.92',
                    fxId: 'fx-id',
                    expiryTime: '2026-12-31T00:00:00Z',
                    countryCode: 'DE',
                    isSelected,
                    hasShopperChoice: isSelected,
                },
            },
        });

        const completeLoad = (callIndex: number) => {
            const options = (checkoutService.initializePayment as jest.Mock).mock.calls[
                callIndex
            ][0];

            act(() => {
                options.bigcommerce_payments_creditcards.onLoadComplete();
            });
        };

        const getOverlays = () => document.querySelectorAll('.loadingOverlay');

        it('re-initializes the card fields in the chosen currency', async () => {
            const props = { ...defaultProps, method: getMethodWithOffer(false) };
            const { rerender } = render(<PaymentMethodTest {...props} />);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1));
            expect(checkoutService.deinitializePayment).not.toHaveBeenCalled();

            rerender(<PaymentMethodTest {...props} method={getMethodWithOffer(true)} />);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(2));
            expect(checkoutService.deinitializePayment).toHaveBeenCalledTimes(1);
            expect(
                (checkoutService.deinitializePayment as jest.Mock).mock.invocationCallOrder[0],
            ).toBeLessThan(
                (checkoutService.initializePayment as jest.Mock).mock.invocationCallOrder[1],
            );
        });

        it('keeps the card form on the page while the card fields reload', async () => {
            const props = { ...defaultProps, method: getMethodWithOffer(false) };
            const { rerender } = render(<PaymentMethodTest {...props} />);
            const form = screen.getByTestId('credit-cart-payment-method');

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1));
            completeLoad(0);

            rerender(<PaymentMethodTest {...props} method={getMethodWithOffer(true)} />);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(2));
            completeLoad(1);

            expect(screen.getByTestId('credit-cart-payment-method')).toBe(form);
        });

        it('re-initializes the card fields when the shopper goes back to the cart currency', async () => {
            const props = { ...defaultProps, method: getMethodWithOffer(true) };
            const { rerender } = render(<PaymentMethodTest {...props} />);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1));

            rerender(<PaymentMethodTest {...props} method={getMethodWithOffer(false)} />);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(2));
        });

        it('calls onUnhandledError when the card fields can not be loaded in the new currency', async () => {
            const error = new Error('error');
            const props = { ...defaultProps, method: getMethodWithOffer(false) };
            const { rerender } = render(<PaymentMethodTest {...props} />);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1));

            jest.spyOn(checkoutService, 'initializePayment').mockRejectedValue(error);
            rerender(<PaymentMethodTest {...props} method={getMethodWithOffer(true)} />);

            await waitFor(() => expect(props.onUnhandledError).toHaveBeenCalledWith(error));
        });

        it('does not load the card fields when the form unmounts while preparing its options', async () => {
            const props = { ...defaultProps, method: getMethodWithOffer(false) };
            const { unmount } = render(<PaymentMethodTest {...props} />);

            expect(checkoutService.initializePayment).not.toHaveBeenCalled();
            unmount();
            await new Promise((resolve) => setTimeout(resolve, 0));

            expect(checkoutService.initializePayment).not.toHaveBeenCalled();
        });

        it('does not re-initialize the card fields when the currency is unchanged', async () => {
            const props = { ...defaultProps, method: getMethodWithOffer(true) };
            const { rerender } = render(<PaymentMethodTest {...props} />);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1));

            rerender(<PaymentMethodTest {...props} method={getMethodWithOffer(true)} />);
            await new Promise((resolve) => process.nextTick(resolve));

            expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1);
            expect(checkoutService.deinitializePayment).not.toHaveBeenCalled();
        });

        it('shows the loading overlay again until the card fields reload', async () => {
            const props = { ...defaultProps, method: getMethodWithOffer(false) };
            const { rerender } = render(<PaymentMethodTest {...props} />);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1));
            completeLoad(0);
            expect(getOverlays()).toHaveLength(0);

            rerender(<PaymentMethodTest {...props} method={getMethodWithOffer(true)} />);

            expect(getOverlays()).toHaveLength(1);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(2));
            completeLoad(1);
            expect(getOverlays()).toHaveLength(0);
        });

        it('keeps the loading overlay when a load started before the currency change completes', async () => {
            const props = { ...defaultProps, method: getMethodWithOffer(false) };
            const { rerender } = render(<PaymentMethodTest {...props} />);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1));

            // The currency changes while the first load is still running
            rerender(<PaymentMethodTest {...props} method={getMethodWithOffer(true)} />);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(2));

            completeLoad(0);
            expect(getOverlays()).toHaveLength(1);

            completeLoad(1);
            expect(getOverlays()).toHaveLength(0);
        });

        it('keeps the loading overlay when the earlier load completes before the new load starts', async () => {
            const props = { ...defaultProps, method: getMethodWithOffer(false) };
            const { rerender } = render(<PaymentMethodTest {...props} />);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1));

            rerender(<PaymentMethodTest {...props} method={getMethodWithOffer(true)} />);

            // The first load finishes while the new one is still preparing its options
            expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1);
            completeLoad(0);
            expect(getOverlays()).toHaveLength(1);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(2));
            expect(getOverlays()).toHaveLength(1);

            completeLoad(1);
            expect(getOverlays()).toHaveLength(0);
        });

        describe('with stored cards', () => {
            const getMethodWithVaulting = (isSelected: boolean): PaymentMethod => {
                const methodWithOffer = getMethodWithOffer(isSelected);

                return {
                    ...methodWithOffer,
                    config: {
                        ...methodWithOffer.config,
                        cardCode: true,
                        isVaultingCvvEnabled: true,
                        isVaultingEnabled: true,
                    },
                };
            };

            const storedCard = {
                ...getCardInstrument(),
                bigpayToken: '123',
                brand: 'visa',
                trustedShippingAddress: false,
            };
            const otherStoredCard = {
                ...storedCard,
                bigpayToken: '456',
                defaultInstrument: false,
                last4: '1111',
            };

            const getLoadedFields = (callIndex: number) =>
                (checkoutService.initializePayment as jest.Mock).mock.calls[callIndex][0]
                    .bigcommerce_payments_creditcards.form.fields;

            beforeEach(() => {
                jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([
                    storedCard,
                    otherStoredCard,
                ]);
                // The payment form has not received the selected card yet
                jest.spyOn(paymentForm, 'getFieldValue').mockReturnValue('');
            });

            it('keeps the stored card the shopper chose when the currency changes', async () => {
                const props = { ...defaultProps, method: getMethodWithVaulting(false) };
                const { rerender } = render(<PaymentMethodTest {...props} />);

                await waitFor(() =>
                    expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1),
                );

                fireEvent.click(screen.getByTestId('instrument-select'));
                fireEvent.click(screen.getByText('Visa ending in 1111'));

                await waitFor(() =>
                    expect(checkoutService.initializePayment).toHaveBeenCalledTimes(2),
                );

                rerender(<PaymentMethodTest {...props} method={getMethodWithVaulting(true)} />);

                await waitFor(() =>
                    expect(checkoutService.initializePayment).toHaveBeenCalledTimes(3),
                );
                expect(getLoadedFields(2).cardCodeVerification.instrumentId).toBe('456');
            });

            it('keeps the new card form when the currency changes', async () => {
                const props = { ...defaultProps, method: getMethodWithVaulting(false) };
                const { rerender } = render(<PaymentMethodTest {...props} />);

                await waitFor(() =>
                    expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1),
                );

                fireEvent.click(screen.getByTestId('instrument-select'));
                fireEvent.click(screen.getByTestId('instrument-select-option-use-new'));

                await waitFor(() =>
                    expect(checkoutService.initializePayment).toHaveBeenCalledTimes(2),
                );

                rerender(<PaymentMethodTest {...props} method={getMethodWithVaulting(true)} />);

                await waitFor(() =>
                    expect(checkoutService.initializePayment).toHaveBeenCalledTimes(3),
                );
                expect(getLoadedFields(2)).toHaveProperty('cardNumber');
            });

            it('keeps the default card when the currency changes before the shopper chooses', async () => {
                const props = { ...defaultProps, method: getMethodWithVaulting(false) };
                const { rerender } = render(<PaymentMethodTest {...props} />);

                await waitFor(() =>
                    expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1),
                );

                rerender(<PaymentMethodTest {...props} method={getMethodWithVaulting(true)} />);

                await waitFor(() =>
                    expect(checkoutService.initializePayment).toHaveBeenCalledTimes(2),
                );
                expect(getLoadedFields(1).cardCodeVerification.instrumentId).toBe('123');
            });

            it('loads the card the payment form has when it differs from the last loaded one', async () => {
                const props = { ...defaultProps, method: getMethodWithVaulting(false) };
                const { rerender } = render(<PaymentMethodTest {...props} />);

                await waitFor(() =>
                    expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1),
                );

                // E.g. the default card was deleted, so the form moved to the next one
                jest.spyOn(paymentForm, 'getFieldValue').mockReturnValue('456');
                rerender(<PaymentMethodTest {...props} method={getMethodWithVaulting(true)} />);

                await waitFor(() =>
                    expect(checkoutService.initializePayment).toHaveBeenCalledTimes(2),
                );
                expect(getLoadedFields(1).cardCodeVerification.instrumentId).toBe('456');
            });

            it('loads the card chosen last when the currency changes while the card is switching', async () => {
                let finishDeinitialize: () => void = noop;

                const props = { ...defaultProps, method: getMethodWithVaulting(false) };
                const { rerender } = render(<PaymentMethodTest {...props} />);

                await waitFor(() =>
                    expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1),
                );
                completeLoad(0);

                jest.spyOn(checkoutService, 'deinitializePayment').mockReturnValueOnce(
                    new Promise((resolve) => {
                        finishDeinitialize = () => resolve(checkoutState);
                    }),
                );

                // The form starts to switch to a new card and waits for the fields to close
                fireEvent.click(screen.getByTestId('instrument-select'));
                fireEvent.click(screen.getByTestId('instrument-select-option-use-new'));

                rerender(<PaymentMethodTest {...props} method={getMethodWithVaulting(true)} />);

                await waitFor(() =>
                    expect(checkoutService.initializePayment).toHaveBeenCalledTimes(2),
                );

                await act(async () => {
                    finishDeinitialize();
                    await new Promise((resolve) => setTimeout(resolve, 0));
                });

                // The new card fields replace the ones loaded by the currency change
                expect(checkoutService.initializePayment).toHaveBeenCalledTimes(3);
                expect(getLoadedFields(2)).toHaveProperty('cardNumber');

                const { invocationCallOrder: deinitializeOrder } = (
                    checkoutService.deinitializePayment as jest.Mock
                ).mock;
                const { invocationCallOrder: initializeOrder } = (
                    checkoutService.initializePayment as jest.Mock
                ).mock;

                expect(deinitializeOrder[deinitializeOrder.length - 1]).toBe(
                    initializeOrder[2] - 1,
                );

                completeLoad(1);
                expect(getOverlays()).toHaveLength(1);

                completeLoad(2);
                expect(getOverlays()).toHaveLength(0);
            });
        });

        it('loads the card fields once when the currency changes before the first load starts', async () => {
            const props = { ...defaultProps, method: getMethodWithOffer(false) };
            const { rerender } = render(<PaymentMethodTest {...props} />);

            // The currency changes while the first load is still preparing its options
            expect(checkoutService.initializePayment).not.toHaveBeenCalled();
            rerender(<PaymentMethodTest {...props} method={getMethodWithOffer(true)} />);

            await waitFor(() => expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1));
            await new Promise((resolve) => process.nextTick(resolve));

            expect(checkoutService.initializePayment).toHaveBeenCalledTimes(1);

            completeLoad(0);
            expect(getOverlays()).toHaveLength(0);
        });
    });
});
