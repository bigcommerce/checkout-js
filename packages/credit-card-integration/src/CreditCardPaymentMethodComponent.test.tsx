import {
    type CheckoutSelectors,
    type CheckoutService,
    createCheckoutService,
    type PaymentMethod,
} from '@bigcommerce/checkout-sdk';
import EventEmitter from 'events';
import { Formik } from 'formik';
import { noop } from 'lodash';
import React, { type FunctionComponent } from 'react';
import { object, type Schema, string } from 'yup';

import {
    CheckoutContext,
    LocaleContext,
    type LocaleContextType,
    PaymentFormContext,
    type PaymentFormService,
} from '@bigcommerce/checkout/contexts';
import {
    getCreditCardValidationSchema,
    getInstrumentValidationSchema,
} from '@bigcommerce/checkout/instrument-utils';
import { createLocaleContext } from '@bigcommerce/checkout/locale';
import { type PaymentMethodProps } from '@bigcommerce/checkout/payment-integration-api';
import {
    getCardInstrument,
    getCart,
    getConsignment,
    getCustomer,
    getInstruments,
    getPaymentFormServiceMock,
    getPaymentMethod,
    getStoreConfig,
} from '@bigcommerce/checkout/test-mocks';
import {
    fireEvent,
    renderWithoutWrapper as render,
    screen,
    waitFor,
} from '@bigcommerce/checkout/test-utils';

import {
    type CreditCardPaymentMethodProps,
    type CreditCardPaymentMethodValues,
} from './CreditCardPaymentMethodComponent';
import CreditCardPaymentMethodComponent from './CreditCardPaymentMethodContainer';

describe('CreditCardPaymentMethod', () => {
    let checkoutService: CheckoutService;
    let checkoutState: CheckoutSelectors;
    let defaultProps: jest.Mocked<CreditCardPaymentMethodProps & PaymentMethodProps>;
    let initialValues: CreditCardPaymentMethodValues;
    let localeContext: LocaleContextType;
    let paymentForm: PaymentFormService;
    let subscribeEventEmitter: EventEmitter;
    let CreditCardPaymentMethodTest: FunctionComponent<
        CreditCardPaymentMethodProps & PaymentMethodProps
    >;

    beforeEach(() => {
        initialValues = {
            ccCustomerCode: '',
            ccCvv: '',
            ccExpiry: '',
            ccName: '',
            ccNumber: '',
            instrumentId: '',
        };

        checkoutService = createCheckoutService();
        checkoutState = checkoutService.getState();
        localeContext = createLocaleContext(getStoreConfig());
        subscribeEventEmitter = new EventEmitter();
        paymentForm = getPaymentFormServiceMock();

        defaultProps = {
            checkoutService,
            checkoutState,
            language: localeContext.language,
            onUnhandledError: jest.fn(),
            paymentForm,
            method: getPaymentMethod(),
            deinitializePayment: jest.fn(),
            initializePayment: jest.fn(),
        };

        jest.spyOn(checkoutService, 'getState').mockReturnValue(checkoutState);

        jest.spyOn(checkoutService, 'subscribe').mockImplementation((subscriber) => {
            subscribeEventEmitter.on('change', () => subscriber(checkoutState));
            subscribeEventEmitter.emit('change');

            return noop;
        });

        jest.spyOn(checkoutService, 'loadInstruments').mockResolvedValue(checkoutState);

        jest.spyOn(checkoutState.data, 'getCart').mockReturnValue(getCart());

        jest.spyOn(checkoutState.data, 'getConfig').mockReturnValue(getStoreConfig());

        jest.spyOn(checkoutState.data, 'getConsignments').mockReturnValue([getConsignment()]);

        jest.spyOn(checkoutState.data, 'getCustomer').mockReturnValue(getCustomer());

        jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([]);

        jest.spyOn(checkoutState.data, 'isPaymentDataRequired').mockReturnValue(true);

        CreditCardPaymentMethodTest = (props) => {
            return (
                <LocaleContext.Provider value={createLocaleContext(getStoreConfig())}>
                    <CheckoutContext.Provider value={{ checkoutService, checkoutState }}>
                        <PaymentFormContext.Provider value={{ paymentForm }}>
                            <Formik initialValues={initialValues} onSubmit={noop}>
                                <CreditCardPaymentMethodComponent {...props} />
                            </Formik>
                        </PaymentFormContext.Provider>
                    </CheckoutContext.Provider>
                </LocaleContext.Provider>
            );
        };
    });

    it('initializes payment method when component mounts', () => {
        const instruments = getInstruments();

        jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue(instruments);

        render(<CreditCardPaymentMethodTest {...defaultProps} />);

        expect(defaultProps.initializePayment).toHaveBeenCalledWith(
            {
                gatewayId: defaultProps.method.gateway,
                methodId: defaultProps.method.id,
            },
            instruments[0],
        );
    });

    it('sets validation schema for credit cards when component mounts', () => {
        render(<CreditCardPaymentMethodTest {...defaultProps} />);

        expect(paymentForm.setValidationSchema).toHaveBeenCalled();

        const schema: Schema<any> = (paymentForm.setValidationSchema as jest.Mock).mock.calls[0][1];
        const expectedSchema = getCreditCardValidationSchema({
            isCardCodeRequired: true,
            language: localeContext.language,
        });

        expect(Object.keys(schema.describe().fields)).toEqual(
            Object.keys(expectedSchema.describe().fields),
        );
    });

    it('uses custom validation schema if passed', () => {
        const expectedSchema = object({
            ccCvv: string(),
            ccExpiry: string(),
            ccName: string(),
            ccNumber: string(),
        });

        render(
            <CreditCardPaymentMethodTest {...defaultProps} cardValidationSchema={expectedSchema} />,
        );

        expect(paymentForm.setValidationSchema).toHaveBeenCalled();

        const schema: Schema<any> = (paymentForm.setValidationSchema as jest.Mock).mock.calls[0][1];

        expect(Object.keys(schema.describe().fields)).toEqual(
            Object.keys(expectedSchema.describe().fields),
        );
    });

    it('does not set validation schema if payment is not required', () => {
        jest.spyOn(checkoutState.data, 'isPaymentDataRequired').mockReturnValue(false);

        render(<CreditCardPaymentMethodTest {...defaultProps} />);

        expect(paymentForm.setValidationSchema).toHaveBeenCalledWith(defaultProps.method, null);
    });

    it('deinitializes payment method when component unmounts', () => {
        jest.spyOn(checkoutService, 'deinitializePayment').mockResolvedValue(
            checkoutService.getState(),
        );

        const { unmount } = render(<CreditCardPaymentMethodTest {...defaultProps} />);

        unmount();

        expect(defaultProps.deinitializePayment).toHaveBeenCalled();
    });

    it('renders loading overlay while waiting for method to initialize', () => {
        const { container } = render(
            <CreditCardPaymentMethodTest {...defaultProps} isInitializing />,
        );

        // eslint-disable-next-line testing-library/no-container
        expect(container.querySelector('.loadingOverlay-container')).not.toBeNull();
    });

    it('renders custom credit card fieldset if passed', () => {
        const FoobarFieldset = <div>Foobar</div>;

        render(<CreditCardPaymentMethodTest {...defaultProps} cardFieldset={FoobarFieldset} />);

        expect(screen.getByText('Foobar')).toBeInTheDocument();
    });

    it('does not render credit card code fieldset if card code is false', () => {
        const newMethod = { ...getPaymentMethod(), config: { cardCode: false } };

        render(<CreditCardPaymentMethodTest {...defaultProps} method={newMethod} />);

        expect(
            screen.queryByText(localeContext.language.translate('payment.credit_card_cvv_label')),
        ).not.toBeInTheDocument();
    });

    describe('if stored instrument feature is available', () => {
        let vaultedMethod: PaymentMethod;

        beforeEach(() => {
            jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue(getInstruments());

            jest.spyOn(checkoutService, 'initializePayment').mockResolvedValue(checkoutState);

            vaultedMethod = {
                ...getPaymentMethod(),
                config: {
                    ...getPaymentMethod().config,
                    isVaultingEnabled: true,
                },
            };
        });

        it('initializes payment method with stored card validation fieldset', async () => {
            const getStoredCardValidationFieldset = jest.fn();

            render(
                <CreditCardPaymentMethodTest
                    {...defaultProps}
                    getStoredCardValidationFieldset={getStoredCardValidationFieldset}
                    method={vaultedMethod}
                />,
            );

            expect(checkoutService.loadInstruments).toHaveBeenCalledWith();

            await waitFor(() => {
                expect(getStoredCardValidationFieldset).toHaveBeenCalled();
            });
        });

        it('sets validation schema for stored instruments when component mounts', async () => {
            jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([
                {
                    ...getCardInstrument(),
                    trustedShippingAddress: false,
                },
            ]);

            render(<CreditCardPaymentMethodTest {...defaultProps} method={vaultedMethod} />);

            await waitFor(() => {
                expect(paymentForm.setValidationSchema).toHaveBeenCalled();
            });

            const schema: Schema<any> = (paymentForm.setValidationSchema as jest.Mock).mock
                .calls[0][1];
            const expectedSchema = getInstrumentValidationSchema({
                instrumentBrand: 'american_express',
                instrumentLast4: '4444',
                isCardCodeRequired: true,
                isCardNumberRequired: true,
                language: localeContext.language,
            });

            expect(Object.keys(schema.describe().fields)).toEqual(
                Object.keys(expectedSchema.describe().fields),
            );
        });

        describe('when the form starts from a card choice', () => {
            const defaultCard = { ...getCardInstrument(), bigpayToken: '123', brand: 'visa' };
            const otherCard = {
                ...getCardInstrument(),
                bigpayToken: '456',
                brand: 'visa',
                defaultInstrument: false,
                last4: '1111',
            };

            beforeEach(() => {
                jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([
                    defaultCard,
                    otherCard,
                ]);
            });

            it('selects the stored card it is given', async () => {
                render(
                    <CreditCardPaymentMethodTest
                        {...defaultProps}
                        initialInstrumentId="456"
                        method={vaultedMethod}
                    />,
                );

                await waitFor(() => {
                    expect(defaultProps.initializePayment).toHaveBeenCalledWith(
                        expect.any(Object),
                        otherCard,
                    );
                });
                expect(screen.getByText('Visa ending in 1111')).toBeInTheDocument();
            });

            it('shows the new card form when it is given an empty choice', async () => {
                render(
                    <CreditCardPaymentMethodTest
                        {...defaultProps}
                        initialInstrumentId=""
                        method={vaultedMethod}
                    />,
                );

                await waitFor(() => {
                    expect(defaultProps.initializePayment).toHaveBeenCalledWith(
                        expect.any(Object),
                        undefined,
                    );
                });
                expect(
                    screen.getByRole('textbox', { name: 'Credit Card Number' }),
                ).toBeInTheDocument();
            });

            it('reports the card choice the shopper makes', async () => {
                const onCardChoiceChange = jest.fn();

                render(
                    <CreditCardPaymentMethodTest
                        {...defaultProps}
                        method={vaultedMethod}
                        onCardChoiceChange={onCardChoiceChange}
                    />,
                );

                // The default card is used until the shopper chooses
                await waitFor(() => expect(onCardChoiceChange).toHaveBeenCalledWith(undefined));

                fireEvent.click(screen.getByTestId('instrument-select'));
                fireEvent.click(screen.getByText('Visa ending in 1111'));

                expect(onCardChoiceChange).toHaveBeenLastCalledWith('456');

                // The menu stays open in the test
                fireEvent.click(screen.getByTestId('instrument-select-option-use-new'));

                expect(onCardChoiceChange).toHaveBeenLastCalledWith('');
            });

            it('selects the default card when the card it is given is not stored', async () => {
                render(
                    <CreditCardPaymentMethodTest
                        {...defaultProps}
                        initialInstrumentId="999"
                        method={vaultedMethod}
                    />,
                );

                await waitFor(() => {
                    expect(defaultProps.initializePayment).toHaveBeenCalledWith(
                        expect.any(Object),
                        defaultCard,
                    );
                });
            });
        });

        it('does not show instruments fieldset when there are no stored instruments', () => {
            jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([]);

            render(<CreditCardPaymentMethodTest {...defaultProps} />);
            expect(screen.queryByText('payment.instrument_text')).not.toBeInTheDocument();
        });

        it('shows save credit card form when there are no stored instruments', async () => {
            jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([]);

            render(<CreditCardPaymentMethodTest {...defaultProps} method={vaultedMethod} />);

            expect(
                await screen.findByText(
                    localeContext.language.translate(
                        'payment.instrument_save_payment_method_label',
                    ),
                ),
            ).toBeInTheDocument();
        });

        it('uses PaymentMethod to retrieve instruments', () => {
            render(<CreditCardPaymentMethodTest {...defaultProps} />);

            expect(checkoutState.data.getInstruments).toHaveBeenCalledWith(defaultProps.method);
        });

        it('switches to "use new card" view if all instruments are deleted', async () => {
            const { rerender } = render(
                <CreditCardPaymentMethodTest {...defaultProps} method={vaultedMethod} />,
            );

            expect(
                screen.queryByText(
                    localeContext.language.translate(
                        'payment.instrument_save_payment_method_label',
                    ),
                ),
            ).not.toBeInTheDocument();

            jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([]);

            subscribeEventEmitter.emit('change');

            rerender(<CreditCardPaymentMethodTest {...defaultProps} method={vaultedMethod} />);

            expect(
                await screen.findByText(
                    localeContext.language.translate(
                        'payment.instrument_save_payment_method_label',
                    ),
                ),
            ).toBeInTheDocument();
        });

        it('silently falls back to the card form when loading instruments fails with a 40x', async () => {
            jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([]);
            jest.spyOn(checkoutService, 'loadInstruments').mockRejectedValue({ status: 401 });

            render(<CreditCardPaymentMethodTest {...defaultProps} method={vaultedMethod} />);

            expect(
                await screen.findByRole('textbox', { name: 'Credit Card Number' }),
            ).toBeInTheDocument();
            expect(defaultProps.onUnhandledError).not.toHaveBeenCalled();
        });

        it('mounts and calls onUnhandledError when loading instruments fails with a non-40x error', async () => {
            const error = Object.assign(new Error('Server error'), { status: 500 });

            jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue([]);
            jest.spyOn(checkoutService, 'loadInstruments').mockRejectedValue(error);

            render(<CreditCardPaymentMethodTest {...defaultProps} method={vaultedMethod} />);

            expect(
                await screen.findByRole('textbox', { name: 'Credit Card Number' }),
            ).toBeInTheDocument();

            await waitFor(() => {
                expect(defaultProps.onUnhandledError).toHaveBeenCalledWith(error);
            });
        });

        it('deletes the last stored instrument and shows "use new card" view', async () => {
            const instruments = getInstruments();
            const singleInstrument = [instruments[0]];

            jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue(singleInstrument);

            const { rerender } = render(
                <CreditCardPaymentMethodTest {...defaultProps} method={vaultedMethod} />,
            );

            expect(
                screen.queryByText(
                    localeContext.language.translate(
                        'payment.instrument_save_payment_method_label',
                    ),
                ),
            ).not.toBeInTheDocument();

            jest.spyOn(checkoutService, 'deleteInstrument').mockResolvedValue(checkoutState);

            await checkoutService.deleteInstrument(singleInstrument[0].bigpayToken);

            expect(checkoutService.deleteInstrument).toHaveBeenCalledWith(
                singleInstrument[0].bigpayToken,
            );

            const remainingInstruments = singleInstrument.filter(
                (instrument) => instrument.bigpayToken !== singleInstrument[0].bigpayToken,
            );

            expect(remainingInstruments).toHaveLength(0);

            jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue(remainingInstruments);

            subscribeEventEmitter.emit('change');

            rerender(<CreditCardPaymentMethodTest {...defaultProps} method={vaultedMethod} />);

            expect(
                await screen.findByText(
                    localeContext.language.translate(
                        'payment.instrument_save_payment_method_label',
                    ),
                ),
            ).toBeInTheDocument();

            expect(screen.getByRole('textbox', { name: 'Credit Card Number' })).toBeInTheDocument();
            expect(screen.getByRole('textbox', { name: 'Name on Card' })).toBeInTheDocument();
        });
    });
});
