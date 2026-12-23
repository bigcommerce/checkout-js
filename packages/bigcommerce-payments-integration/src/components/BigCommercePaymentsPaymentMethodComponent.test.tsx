import {
    type AccountInstrument,
    createCheckoutService,
    type HostedInstrument,
    type LanguageService,
    type PaymentMethod,
} from '@bigcommerce/checkout-sdk';
import {
    createBigCommercePaymentsPaymentStrategy,
    createBigCommercePaymentsAlternativeMethodsPaymentStrategy,
    createBigCommercePaymentsPayLaterPaymentStrategy,
    createBigCommercePaymentsVenmoPaymentStrategy,
    createBigCommercePaymentsRedirectAlternativeMethodsPaymentStrategy,
} from '@bigcommerce/checkout-sdk/integrations/bigcommerce-payments';
import { render } from '@testing-library/react';
import { EventEmitter } from 'events';
import React from 'react';

import { InstrumentDeclinedError } from '@bigcommerce/checkout/error-handling-utils';
import { type PaymentFormService } from '@bigcommerce/checkout/payment-integration-api';
import { getPaymentFormServiceMock } from '@bigcommerce/checkout/test-mocks';

import { getBigCommercePaymentsMethod } from '../mocks/paymentMethods.mock';

import BigCommercePaymentsPaymentMethodComponent from './BigCommercePaymentsPaymentMethodComponent';

describe('BigCommercePaymentsPaymentMethodComponent', () => {
    let eventEmitter: EventEmitter;
    const paymentForm: PaymentFormService = getPaymentFormServiceMock();

    const checkoutService = createCheckoutService();
    const checkoutState = checkoutService.getState();
    const props = {
        checkoutService,
        checkoutState,

        language: { translate: jest.fn() } as unknown as LanguageService,
        method: getBigCommercePaymentsMethod(),
        onUnhandledError: jest.fn(),
        paymentForm,
        onInitButton: jest.fn(),
        providerOptionsKey: 'bigcommerce_payments',
    };

    const untrustedAccountInstrument: AccountInstrument = {
        bigpayToken: '31415',
        provider: 'bigcommerce_payments',
        externalId: 'untrusted@external-id.com',
        trustedShippingAddress: false,
        defaultInstrument: false,
        method: 'paypal',
        type: 'account',
    };

    const trustedAccountInstrument: AccountInstrument = {
        bigpayToken: '31415',
        provider: 'bigcommerce_payments',
        externalId: 'trusted@external-id.com',
        trustedShippingAddress: true,
        defaultInstrument: true,
        method: 'paypal',
        type: 'account',
    };

    beforeEach(() => {
        jest.spyOn(checkoutState.data, 'isPaymentDataRequired').mockReturnValue(true);
        jest.spyOn(paymentForm, 'validateForm').mockResolvedValue({});

        eventEmitter = new EventEmitter();
    });

    it('initializes BigCommercePayments with required props', () => {
        const initializePayment = jest
            .spyOn(checkoutService, 'initializePayment')
            .mockResolvedValue(checkoutState);

        render(<BigCommercePaymentsPaymentMethodComponent {...props} />);

        expect(initializePayment).toHaveBeenCalledWith({
            gatewayId: props.method.gateway,
            methodId: props.method.id,
            integrations: [
                createBigCommercePaymentsPaymentStrategy,
                createBigCommercePaymentsAlternativeMethodsPaymentStrategy,
                createBigCommercePaymentsPayLaterPaymentStrategy,
                createBigCommercePaymentsVenmoPaymentStrategy,
                createBigCommercePaymentsRedirectAlternativeMethodsPaymentStrategy,
            ],
            bigcommerce_payments: {
                container: '#checkout-payment-continue',
                onInit: expect.any(Function),
                submitForm: expect.any(Function),
                onRenderButton: expect.any(Function),
                onError: expect.any(Function),
                onValidate: expect.any(Function),
                onInitButton: expect.any(Function),
                getFieldsValues: expect.any(Function),
                shouldRenderPayPalButtonOnInitialization: false,
            },
        });
    });

    it('initializes BigCommercePayments with extended initialization options', () => {
        const initializePayment = jest
            .spyOn(checkoutService, 'initializePayment')
            .mockResolvedValue(checkoutState);

        const newProps = {
            ...props,
            providerOptionsKey: 'bigcommerce_payments_apms',
            providerOptionsData: {
                apmFieldsStyles: {
                    variables: {
                        borderRadius: '4px',
                    },
                },
            },
        };

        render(<BigCommercePaymentsPaymentMethodComponent {...newProps} />);

        expect(initializePayment).toHaveBeenCalledWith({
            gatewayId: props.method.gateway,
            methodId: props.method.id,
            integrations: [
                createBigCommercePaymentsPaymentStrategy,
                createBigCommercePaymentsAlternativeMethodsPaymentStrategy,
                createBigCommercePaymentsPayLaterPaymentStrategy,
                createBigCommercePaymentsVenmoPaymentStrategy,
                createBigCommercePaymentsRedirectAlternativeMethodsPaymentStrategy,
            ],
            bigcommerce_payments_apms: {
                container: '#checkout-payment-continue',
                onError: expect.any(Function),
                onValidate: expect.any(Function),
                submitForm: expect.any(Function),
                onRenderButton: expect.any(Function),
                onInitButton: expect.any(Function),
                getFieldsValues: expect.any(Function),
                shouldRenderPayPalButtonOnInitialization: false,
                onInit: expect.any(Function),
                apmFieldsStyles: {
                    variables: {
                        borderRadius: '4px',
                    },
                },
            },
        });
    });

    it('deinitializes BigCommercePayments with required props', () => {
        const deinitializePayment = jest
            .spyOn(checkoutService, 'deinitializePayment')
            .mockResolvedValue(checkoutState);

        /* eslint-disable testing-library/render-result-naming-convention */
        const component = render(<BigCommercePaymentsPaymentMethodComponent {...props} />);

        component.unmount();

        expect(deinitializePayment).toHaveBeenCalledWith({
            gatewayId: props.method.gateway,
            methodId: props.method.id,
        });
    });

    it('catches error during BigCommercePayments initialization', async () => {
        jest.spyOn(checkoutService, 'initializePayment').mockRejectedValue(new Error('test error'));
        render(<BigCommercePaymentsPaymentMethodComponent {...props} />);

        await new Promise((resolve) => process.nextTick(resolve));

        expect(props.onUnhandledError).toHaveBeenCalled();
    });

    it('catches error during BigCommercePayments deinitialization', async () => {
        jest.spyOn(checkoutService, 'deinitializePayment').mockRejectedValue(
            new Error('test error'),
        );

        /* eslint-disable testing-library/render-result-naming-convention */
        const component = render(<BigCommercePaymentsPaymentMethodComponent {...props} />);

        await new Promise((resolve) => process.nextTick(resolve));

        component.unmount();

        await new Promise((resolve) => process.nextTick(resolve));

        expect(props.onUnhandledError).toHaveBeenCalled();
    });

    it('renders provided child component', async () => {
        const testId = 'big-commerce-payments-test-id';

        const component = (
            <BigCommercePaymentsPaymentMethodComponent {...props}>
                <div data-test={testId} />
            </BigCommercePaymentsPaymentMethodComponent>
        );

        const { getByTestId } = render(component);

        await new Promise((resolve) => process.nextTick(resolve));

        // eslint-disable-next-line testing-library/prefer-screen-queries
        expect(getByTestId(testId)).toBeInTheDocument();
    });

    it('hides payment submit button by calling onRenderButton callback', async () => {
        jest.spyOn(checkoutService, 'initializePayment').mockImplementation((options) => {
            eventEmitter.on('onRenderButton', () => {
                if (options.bigcommerce_payments?.onRenderButton) {
                    options.bigcommerce_payments.onRenderButton();
                }
            });

            return Promise.resolve(checkoutState);
        });

        render(<BigCommercePaymentsPaymentMethodComponent {...props} />);

        await new Promise((resolve) => process.nextTick(resolve));

        eventEmitter.emit('onRenderButton');

        expect(paymentForm.hidePaymentSubmitButton).toHaveBeenCalledWith(props.method, true);
    });

    it('shows payment submit button if we have selected vaulted instrument', async () => {
        render(
            <BigCommercePaymentsPaymentMethodComponent
                {...props}
                currentInstrument={trustedAccountInstrument}
                shouldConfirmInstrument={false}
            />,
        );

        await new Promise((resolve) => process.nextTick(resolve));

        expect(paymentForm.hidePaymentSubmitButton).toHaveBeenCalledWith(props.method, false);
    });

    it('hides payment submit button if we have selected untrusted vaulted instrument', async () => {
        render(
            <BigCommercePaymentsPaymentMethodComponent
                {...props}
                currentInstrument={untrustedAccountInstrument}
                shouldConfirmInstrument
            />,
        );

        await new Promise((resolve) => process.nextTick(resolve));

        expect(paymentForm.hidePaymentSubmitButton).toHaveBeenCalledWith(props.method, true);
    });

    it('calls the getFieldsValues method with shouldSaveInstrument true if we need to confirm the selected instrument', async () => {
        let shouldSaveInstrument: boolean | undefined;

        jest.spyOn(checkoutService, 'initializePayment').mockImplementation((options) => {
            if (options.bigcommerce_payments?.getFieldsValues) {
                const formFields: HostedInstrument = options.bigcommerce_payments.getFieldsValues();

                shouldSaveInstrument = formFields.shouldSaveInstrument;
            }

            return Promise.resolve(checkoutState);
        });

        render(
            <BigCommercePaymentsPaymentMethodComponent
                {...props}
                currentInstrument={untrustedAccountInstrument}
                shouldConfirmInstrument
            />,
        );

        await new Promise((resolve) => process.nextTick(resolve));

        expect(shouldSaveInstrument).toBeTruthy();
    });

    it('submits payment form by calling submitForm callback', async () => {
        jest.spyOn(checkoutService, 'initializePayment').mockImplementation((options) => {
            eventEmitter.on('submitForm', () => {
                if (options.bigcommerce_payments?.submitForm) {
                    options.bigcommerce_payments.submitForm();
                }
            });

            return Promise.resolve(checkoutState);
        });

        render(<BigCommercePaymentsPaymentMethodComponent {...props} />);

        await new Promise((resolve) => process.nextTick(resolve));

        eventEmitter.emit('submitForm');

        expect(paymentForm.setSubmitted).toHaveBeenCalledWith(true);
        expect(paymentForm.submitForm).toHaveBeenCalled();
    });

    it('disables submit button and throws an error by calling onError callback', async () => {
        const errorMock = new Error();

        jest.spyOn(checkoutService, 'initializePayment').mockImplementation((options) => {
            eventEmitter.on('onError', () => {
                if (options.bigcommerce_payments?.onError) {
                    options.bigcommerce_payments.onError(errorMock);
                }
            });

            return Promise.resolve(checkoutState);
        });

        render(<BigCommercePaymentsPaymentMethodComponent {...props} />);

        eventEmitter.emit('onError');

        await new Promise((resolve) => process.nextTick(resolve));

        expect(paymentForm.disableSubmit).toHaveBeenCalled();
        expect(props.onUnhandledError).toHaveBeenCalledWith(errorMock);
    });

    it('throws specific error text when receive INSTRUMENT_DECLINED error message', async () => {
        const providerError = new Error('INSTRUMENT_DECLINED');
        const onUnhandledErrorMock = jest.fn();
        const newProps = {
            ...props,
            onUnhandledError: onUnhandledErrorMock,
        };

        jest.spyOn(checkoutService, 'initializePayment').mockImplementation((options) => {
            eventEmitter.on('onError', () => {
                if (options.bigcommerce_payments?.onError) {
                    options.bigcommerce_payments.onError(providerError);
                }
            });

            return Promise.resolve(checkoutState);
        });

        render(<BigCommercePaymentsPaymentMethodComponent {...newProps} />);
        await new Promise((resolve) => process.nextTick(resolve));

        eventEmitter.emit('onError');

        expect(onUnhandledErrorMock).toHaveBeenCalledWith(new InstrumentDeclinedError());
    });

    it('passed form validation by calling onValidate callback', async () => {
        jest.spyOn(checkoutService, 'initializePayment').mockImplementation((options) => {
            eventEmitter.on('onValidate', async (resolve, reject) => {
                if (options.bigcommerce_payments?.onValidate) {
                    await options.bigcommerce_payments.onValidate(resolve, reject);
                }
            });

            return Promise.resolve(checkoutState);
        });

        const validationSuccess = jest.fn();

        render(<BigCommercePaymentsPaymentMethodComponent {...props} />);

        eventEmitter.emit('onValidate', validationSuccess, () => {});

        await new Promise((resolve) => process.nextTick(resolve));

        expect(paymentForm.validateForm).toHaveBeenCalled();
        expect(validationSuccess).toHaveBeenCalled();
    });

    it('is not passing form validation by calling onValidate callback', async () => {
        jest.spyOn(paymentForm, 'validateForm').mockResolvedValue({
            field1: 'validation error message',
            field2: 'validation error message',
        });

        jest.spyOn(checkoutService, 'initializePayment').mockImplementation((options) => {
            eventEmitter.on('onValidate', async (resolve, reject) => {
                if (options.bigcommerce_payments?.onValidate) {
                    await options.bigcommerce_payments.onValidate(resolve, reject);
                }
            });

            return Promise.resolve(checkoutState);
        });

        const validationReject = jest.fn();

        render(<BigCommercePaymentsPaymentMethodComponent {...props} />);

        eventEmitter.emit('onValidate', () => {}, validationReject);

        await new Promise((resolve) => process.nextTick(resolve));

        expect(paymentForm.validateForm).toHaveBeenCalled();
        expect(paymentForm.setSubmitted).toHaveBeenCalled();
        expect(paymentForm.setFieldTouched).toHaveBeenCalledTimes(2);
        expect(validationReject).toHaveBeenCalled();
    });

    describe('billing address saving during onValidate callback', () => {
        const renderAndValidate = async (paymentFormMock: PaymentFormService) => {
            jest.spyOn(checkoutService, 'initializePayment').mockImplementation((options) => {
                eventEmitter.on('onValidate', async (resolve, reject) => {
                    if (options.bigcommerce_payments?.onValidate) {
                        await options.bigcommerce_payments.onValidate(resolve, reject);
                    }
                });

                return Promise.resolve(checkoutState);
            });

            const validationSuccess = jest.fn();
            const validationReject = jest.fn();

            render(
                <BigCommercePaymentsPaymentMethodComponent
                    {...props}
                    paymentForm={paymentFormMock}
                />,
            );

            eventEmitter.emit('onValidate', validationSuccess, validationReject);

            await new Promise((resolve) => process.nextTick(resolve));

            return { validationSuccess, validationReject };
        };

        it('resolves validation when billing address is saved', async () => {
            const paymentFormMock: PaymentFormService = {
                ...getPaymentFormServiceMock(),
                validateForm: jest.fn().mockResolvedValue({}),
                ensureBillingAddressSaved: jest.fn().mockResolvedValue(true),
            };

            const { validationSuccess, validationReject } =
                await renderAndValidate(paymentFormMock);

            expect(paymentFormMock.ensureBillingAddressSaved).toHaveBeenCalled();
            expect(paymentFormMock.setSubmitted).not.toHaveBeenCalled();
            expect(validationSuccess).toHaveBeenCalled();
            expect(validationReject).not.toHaveBeenCalled();
        });

        it('rejects validation when billing address is not saved', async () => {
            const paymentFormMock: PaymentFormService = {
                ...getPaymentFormServiceMock(),
                validateForm: jest.fn().mockResolvedValue({}),
                ensureBillingAddressSaved: jest.fn().mockResolvedValue(false),
            };

            const { validationSuccess, validationReject } =
                await renderAndValidate(paymentFormMock);

            expect(paymentFormMock.ensureBillingAddressSaved).toHaveBeenCalled();
            expect(paymentFormMock.setSubmitted).toHaveBeenCalledWith(true);
            expect(validationReject).toHaveBeenCalled();
            expect(validationSuccess).not.toHaveBeenCalled();
        });

        it('resolves validation when billing address saving result is undefined', async () => {
            const paymentFormMock: PaymentFormService = {
                ...getPaymentFormServiceMock(),
                validateForm: jest.fn().mockResolvedValue({}),
                ensureBillingAddressSaved: jest.fn().mockResolvedValue(undefined),
            };

            const { validationSuccess, validationReject } =
                await renderAndValidate(paymentFormMock);

            expect(paymentFormMock.ensureBillingAddressSaved).toHaveBeenCalled();
            expect(validationSuccess).toHaveBeenCalled();
            expect(validationReject).not.toHaveBeenCalled();
        });

        it('does not save billing address when form validation fails', async () => {
            const paymentFormMock: PaymentFormService = {
                ...getPaymentFormServiceMock(),
                validateForm: jest.fn().mockResolvedValue({ field1: 'validation error message' }),
                ensureBillingAddressSaved: jest.fn().mockResolvedValue(true),
            };

            const { validationSuccess, validationReject } =
                await renderAndValidate(paymentFormMock);

            expect(paymentFormMock.ensureBillingAddressSaved).not.toHaveBeenCalled();
            expect(validationReject).toHaveBeenCalled();
            expect(validationSuccess).not.toHaveBeenCalled();
        });
    });

    describe('when the shopper chooses a currency', () => {
        const getMethodWithOffer = (isSelected: boolean): PaymentMethod => ({
            ...props.method,
            initializationData: {
                ...props.method.initializationData,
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

        const flushButtonRendering = () => new Promise((resolve) => setTimeout(resolve, 0));

        let renderButtons: jest.Mock[];
        let initializePayment: jest.SpyInstance;
        let deinitializePayment: jest.SpyInstance;

        beforeEach(() => {
            renderButtons = [];

            initializePayment = jest
                .spyOn(checkoutService, 'initializePayment')
                .mockImplementation((options) => {
                    const renderButton = jest.fn();

                    renderButtons.push(renderButton);
                    options.bigcommerce_payments?.onInit?.(renderButton);

                    return Promise.resolve(checkoutState);
                });
            deinitializePayment = jest
                .spyOn(checkoutService, 'deinitializePayment')
                .mockResolvedValue(checkoutState);

            initializePayment.mockClear();
            deinitializePayment.mockClear();
        });

        afterEach(() => {
            initializePayment.mockRestore();
            deinitializePayment.mockRestore();
        });

        it('re-initializes the payment method in the chosen currency', () => {
            const { rerender } = render(
                <BigCommercePaymentsPaymentMethodComponent
                    {...props}
                    method={getMethodWithOffer(false)}
                />,
            );

            expect(initializePayment).toHaveBeenCalledTimes(1);
            expect(deinitializePayment).not.toHaveBeenCalled();

            rerender(
                <BigCommercePaymentsPaymentMethodComponent
                    {...props}
                    method={getMethodWithOffer(true)}
                />,
            );

            expect(deinitializePayment).toHaveBeenCalledTimes(1);
            expect(initializePayment).toHaveBeenCalledTimes(2);
            expect(deinitializePayment.mock.invocationCallOrder[0]).toBeLessThan(
                initializePayment.mock.invocationCallOrder[1],
            );
        });

        it('re-initializes a method without offer data when the currency of the PayPal method changes', () => {
            const getPaymentMethod = jest
                .spyOn(checkoutState.data, 'getPaymentMethod')
                .mockReturnValue(getMethodWithOffer(false));
            const { rerender } = render(<BigCommercePaymentsPaymentMethodComponent {...props} />);

            getPaymentMethod.mockReturnValue(getMethodWithOffer(true));
            rerender(<BigCommercePaymentsPaymentMethodComponent {...props} />);

            expect(getPaymentMethod).toHaveBeenCalledWith('bigcommerce_payments');
            expect(deinitializePayment).toHaveBeenCalledTimes(1);
            expect(initializePayment).toHaveBeenCalledTimes(2);

            getPaymentMethod.mockRestore();
        });

        it('does not re-initialize the payment method when the currency is unchanged', () => {
            const { rerender } = render(
                <BigCommercePaymentsPaymentMethodComponent
                    {...props}
                    method={getMethodWithOffer(true)}
                />,
            );

            rerender(
                <BigCommercePaymentsPaymentMethodComponent
                    {...props}
                    method={getMethodWithOffer(true)}
                />,
            );

            expect(initializePayment).toHaveBeenCalledTimes(1);
            expect(deinitializePayment).not.toHaveBeenCalled();
        });

        it('renders the PayPal button again after re-initialization', async () => {
            const renderComponent = (isSelected: boolean) => (
                <BigCommercePaymentsPaymentMethodComponent
                    {...props}
                    method={getMethodWithOffer(isSelected)}
                />
            );

            const { rerender } = render(renderComponent(false));

            // The checkout state update after initialization re-renders the component
            rerender(renderComponent(false));
            await flushButtonRendering();

            expect(renderButtons[0]).toHaveBeenCalledTimes(1);

            rerender(renderComponent(true));
            rerender(renderComponent(true));
            await flushButtonRendering();

            expect(renderButtons).toHaveLength(2);
            expect(renderButtons[1]).toHaveBeenCalledTimes(1);
        });
    });
});
