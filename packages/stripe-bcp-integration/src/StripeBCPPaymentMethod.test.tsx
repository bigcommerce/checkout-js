import {
    type CheckoutSelectors,
    type CheckoutService,
    createCheckoutService,
    createLanguageService,
    type PaymentInitializeOptions,
    type PaymentMethod,
    type WithStripeBCPPaymentInitializeOptions,
} from '@bigcommerce/checkout-sdk';
import { createStripeBCPCheckoutSessionPaymentStrategy } from '@bigcommerce/checkout-sdk/integrations/stripe-bcp';
import { act, render } from '@testing-library/react';
import { Formik } from 'formik';
import { noop } from 'lodash';
import React, { type FunctionComponent } from 'react';

import {
    CheckoutProvider,
    LocaleContext,
    type LocaleContextType,
    ThemeContext,
} from '@bigcommerce/checkout/contexts';
import { createLocaleContext } from '@bigcommerce/checkout/locale';
import { type PaymentMethodProps } from '@bigcommerce/checkout/payment-integration-api';
import {
    getCheckout,
    getCustomer,
    getInstruments,
    getPaymentFormServiceMock,
    getPaymentMethod,
    getStoreConfig,
} from '@bigcommerce/checkout/test-mocks';
import { screen } from '@bigcommerce/checkout/test-utils';
import { AccordionContext, type AccordionContextProps } from '@bigcommerce/checkout/ui';

import * as getStripeBCPStyles from './getStripeBCPStyles';
import { StripeBCPPaymentMethod } from './StripeBCPPaymentMethod';

jest.mock('./getStripeBCPStyles', () => ({
    ...jest.requireActual<typeof import('./getStripeBCPStyles')>('./getStripeBCPStyles'),
    getAppearanceForStripeBCPElement: jest.fn(),
    getFonts: jest.fn(),
}));

const { CheckoutTheme } =
    jest.requireActual<typeof import('./getStripeBCPStyles')>('./getStripeBCPStyles');

describe('when using Stripe BCP payment', () => {
    const methodId = 'checkout_session';
    const gatewayId = 'sbcpayments';
    const methodSelectorPrefix = `${gatewayId}-${methodId}`;
    const expectedContainerId = `${methodSelectorPrefix}-component-field`;
    const expectedCurrencySelectorContainerId = `${methodSelectorPrefix}-provider-section-on-top-of-payments-list`;
    const defaultAccordionLayout = {
        defaultCollapsed: false,
        radios: 'always',
        spacedAccordionItems: false,
        type: 'accordion',
        visibleAccordionItemsCount: 0,
        linkInAccordion: true,
    };
    let method: PaymentMethod;
    let checkoutService: CheckoutService;
    let checkoutState: CheckoutSelectors;
    let defaultProps: PaymentMethodProps;
    let localeContext: LocaleContextType;
    let collapseElementMock: jest.Mock;

    let PaymentMethodTest: FunctionComponent<PaymentMethodProps>;
    let initializePayment: jest.SpyInstance<
        Promise<CheckoutSelectors>,
        [options: PaymentInitializeOptions]
    >;
    let onToggleMock: jest.Mock;
    let accordionContextValues: AccordionContextProps;
    let themeContextValueMock: {
        enhancedThemeV1: boolean;
    };
    let getAppearanceForStripeBCPElementMock: jest.Mock;

    beforeEach(() => {
        collapseElementMock = jest.fn();
        checkoutService = createCheckoutService();
        checkoutState = checkoutService.getState();
        localeContext = createLocaleContext(getStoreConfig());
        method = {
            ...getPaymentMethod(),
            id: methodId,
            gateway: gatewayId,
            initializationData: {
                isCustomChecklistItem: true,
            },
        };
        initializePayment = jest
            .spyOn(checkoutService, 'initializePayment')
            .mockResolvedValue(checkoutState);
        onToggleMock = jest.fn();
        accordionContextValues = {
            onToggle: onToggleMock,
            selectedItemId: methodSelectorPrefix,
        };
        themeContextValueMock = {
            enhancedThemeV1: false,
        };

        getAppearanceForStripeBCPElementMock = jest.fn(() => {
            return {
                variables: {
                    color: '#cccccc',
                },
            };
        });

        jest.spyOn(getStripeBCPStyles, 'getAppearanceForStripeBCPElement').mockImplementation(
            getAppearanceForStripeBCPElementMock,
        );
        jest.spyOn(getStripeBCPStyles, 'getFonts').mockImplementation(() => [
            { cssSrc: 'fontSrc' },
        ]);

        jest.spyOn(checkoutState.data, 'getConfig').mockReturnValue(getStoreConfig());

        jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue(getInstruments());

        jest.spyOn(checkoutService, 'deinitializePayment').mockResolvedValue(checkoutState);

        jest.spyOn(checkoutService, 'initializePayment').mockResolvedValue(checkoutState);

        jest.spyOn(checkoutState.data, 'getCheckout').mockReturnValue(getCheckout());

        jest.spyOn(checkoutState.data, 'isPaymentDataRequired').mockReturnValue(true);

        defaultProps = {
            method,
            checkoutService,
            checkoutState,
            paymentForm: getPaymentFormServiceMock(),
            language: createLanguageService(),
            onUnhandledError: jest.fn(),
        };

        PaymentMethodTest = (props) => (
            <CheckoutProvider checkoutService={checkoutService}>
                <LocaleContext.Provider value={localeContext}>
                    <AccordionContext.Provider value={accordionContextValues}>
                        <Formik initialValues={{}} onSubmit={noop}>
                            <ThemeContext.Provider value={themeContextValueMock}>
                                <StripeBCPPaymentMethod {...props} />
                            </ThemeContext.Provider>
                        </Formik>
                    </AccordionContext.Provider>
                </LocaleContext.Provider>
            </CheckoutProvider>
        );
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('initializes method with required config when no instruments', () => {
        jest.spyOn(checkoutState.data, 'getInstruments').mockReturnValue(undefined);

        render(<PaymentMethodTest {...defaultProps} method={method} />);

        expect(initializePayment).toHaveBeenCalledWith({
            gatewayId,
            methodId,
            integrations: [createStripeBCPCheckoutSessionPaymentStrategy],
            [gatewayId]: {
                containerId: expectedContainerId,
                currencySelectorContainerId: expectedCurrencySelectorContainerId,
                layout: defaultAccordionLayout,
                appearance: {
                    variables: { color: '#cccccc' },
                },
                fonts: [{ cssSrc: 'fontSrc' }],
                onError: expect.any(Function),
                render: expect.any(Function),
                paymentMethodSelect: expect.any(Function),
                handleClosePaymentMethod: expect.any(Function),
                togglePreloader: expect.any(Function),
            },
        });
    });

    it('initializes method with required config when customer is defined', () => {
        jest.spyOn(checkoutState.data, 'getCustomer').mockReturnValue({
            ...getCustomer(),
            isGuest: false,
        });
        jest.spyOn(checkoutState.data, 'getPaymentProviderCustomer').mockReturnValue({
            stripeLinkAuthenticationState: true,
        });

        render(<PaymentMethodTest {...defaultProps} method={method} />);

        expect(initializePayment).toHaveBeenCalledWith({
            gatewayId,
            methodId,
            integrations: [createStripeBCPCheckoutSessionPaymentStrategy],
            [gatewayId]: {
                containerId: expectedContainerId,
                currencySelectorContainerId: expectedCurrencySelectorContainerId,
                layout: defaultAccordionLayout,
                appearance: {
                    variables: { color: '#cccccc' },
                },
                fonts: [{ cssSrc: 'fontSrc' }],
                onError: expect.any(Function),
                render: expect.any(Function),
                paymentMethodSelect: expect.any(Function),
                handleClosePaymentMethod: expect.any(Function),
                togglePreloader: expect.any(Function),
            },
        });
    });

    it('initializes method with required config', () => {
        render(<PaymentMethodTest {...defaultProps} method={method} />);

        expect(checkoutService.initializePayment).toHaveBeenCalledWith(
            expect.objectContaining({
                methodId: method.id,
                gatewayId: method.gateway,
                [gatewayId]: {
                    containerId: expectedContainerId,
                    currencySelectorContainerId: expectedCurrencySelectorContainerId,
                    layout: defaultAccordionLayout,
                    appearance: {
                        variables: { color: '#cccccc' },
                    },
                    fonts: [{ cssSrc: 'fontSrc' }],
                    onError: expect.any(Function),
                    render: expect.any(Function),
                    paymentMethodSelect: expect.any(Function),
                    handleClosePaymentMethod: expect.any(Function),
                    togglePreloader: expect.any(Function),
                },
            }),
        );
    });

    it('initialize without error handler', () => {
        const props = {
            ...defaultProps,
            onUnhandledError: undefined,
        } as unknown as PaymentMethodProps;

        render(<PaymentMethodTest {...props} method={method} />);

        expect(checkoutService.initializePayment).toHaveBeenCalledWith(
            expect.objectContaining({
                methodId: method.id,
                gatewayId: method.gateway,
                [gatewayId]: {
                    containerId: expectedContainerId,
                    currencySelectorContainerId: expectedCurrencySelectorContainerId,
                    layout: defaultAccordionLayout,
                    appearance: {
                        variables: { color: '#cccccc' },
                    },
                    fonts: [{ cssSrc: 'fontSrc' }],
                    onError: expect.any(Function),
                    render: expect.any(Function),
                    paymentMethodSelect: expect.any(Function),
                    handleClosePaymentMethod: expect.any(Function),
                    togglePreloader: expect.any(Function),
                },
            }),
        );
    });

    it('should show submit button', () => {
        const hidePaymentSubmitButtonMock = jest.fn();
        const props = {
            ...defaultProps,
            paymentForm: {
                ...defaultProps.paymentForm,
                hidePaymentSubmitButton: hidePaymentSubmitButtonMock,
            },
        };

        jest.spyOn(checkoutService, 'initializePayment').mockImplementation(
            (options: WithStripeBCPPaymentInitializeOptions) => {
                options.sbcpayments?.render();

                return Promise.resolve(checkoutState);
            },
        );
        render(<PaymentMethodTest {...props} method={method} />);

        expect(hidePaymentSubmitButtonMock).toHaveBeenCalledWith(method, false);
    });

    it('should not initialize method if payment not required', () => {
        jest.spyOn(checkoutState.data, 'isPaymentDataRequired').mockReturnValue(false);

        render(<PaymentMethodTest {...defaultProps} method={method} />);

        expect(screen.queryByTestId('stripe-accordion-skeleton')).not.toBeInTheDocument();
        expect(checkoutService.initializePayment).not.toHaveBeenCalled();
    });

    describe('# Stripe BCP accordion layout', () => {
        it('should initialize with auto layout when isCustomChecklistItem is false', () => {
            method = {
                ...method,
                initializationData: {
                    isCustomChecklistItem: false,
                },
            };

            render(<PaymentMethodTest {...defaultProps} method={method} />);

            expect(checkoutService.initializePayment).toHaveBeenCalledWith(
                expect.objectContaining({
                    methodId: method.id,
                    gatewayId: method.gateway,
                    [gatewayId]: {
                        containerId: expectedContainerId,
                        currencySelectorContainerId: expectedCurrencySelectorContainerId,
                        layout: {
                            ...defaultAccordionLayout,
                            type: 'auto',
                        },
                        appearance: {
                            variables: { color: '#cccccc' },
                        },
                        fonts: [{ cssSrc: 'fontSrc' }],
                        onError: expect.any(Function),
                        render: expect.any(Function),
                        paymentMethodSelect: expect.any(Function),
                        handleClosePaymentMethod: expect.any(Function),
                        togglePreloader: expect.any(Function),
                    },
                }),
            );
        });

        it('should initialize with accordion layout when isCustomChecklistItem is true', () => {
            method = {
                ...method,
                initializationData: {
                    isCustomChecklistItem: true,
                },
            };

            render(<PaymentMethodTest {...defaultProps} method={method} />);

            expect(checkoutService.initializePayment).toHaveBeenCalledWith(
                expect.objectContaining({
                    methodId: method.id,
                    gatewayId: method.gateway,
                    [gatewayId]: {
                        containerId: expectedContainerId,
                        currencySelectorContainerId: expectedCurrencySelectorContainerId,
                        layout: {
                            ...defaultAccordionLayout,
                            type: 'accordion',
                        },
                        appearance: {
                            variables: { color: '#cccccc' },
                        },
                        fonts: [{ cssSrc: 'fontSrc' }],
                        onError: expect.any(Function),
                        render: expect.any(Function),
                        paymentMethodSelect: expect.any(Function),
                        handleClosePaymentMethod: expect.any(Function),
                        togglePreloader: expect.any(Function),
                    },
                }),
            );
            expect(getAppearanceForStripeBCPElementMock).toHaveBeenCalledWith(
                expectedContainerId,
                CheckoutTheme.DEFAULT,
            );
        });

        it('accordion collapsed when selected different payment method', () => {
            accordionContextValues.selectedItemId = 'nonStripeItem';

            render(<PaymentMethodTest {...defaultProps} method={method} />);

            expect(checkoutService.initializePayment).toHaveBeenCalledWith(
                expect.objectContaining({
                    methodId: method.id,
                    gatewayId: method.gateway,
                    [gatewayId]: {
                        containerId: expectedContainerId,
                        currencySelectorContainerId: expectedCurrencySelectorContainerId,
                        layout: {
                            ...defaultAccordionLayout,
                            defaultCollapsed: true,
                        },
                        appearance: {
                            variables: { color: '#cccccc' },
                        },
                        fonts: [{ cssSrc: 'fontSrc' }],
                        onError: expect.any(Function),
                        render: expect.any(Function),
                        paymentMethodSelect: expect.any(Function),
                        handleClosePaymentMethod: expect.any(Function),
                        togglePreloader: expect.any(Function),
                    },
                }),
            );
        });

        it('accordion open when selected Stripe BCP payment method', () => {
            render(<PaymentMethodTest {...defaultProps} method={method} />);

            expect(checkoutService.initializePayment).toHaveBeenCalledWith(
                expect.objectContaining({
                    methodId: method.id,
                    gatewayId: method.gateway,
                    [gatewayId]: {
                        containerId: expectedContainerId,
                        currencySelectorContainerId: expectedCurrencySelectorContainerId,
                        layout: defaultAccordionLayout,
                        appearance: {
                            variables: { color: '#cccccc' },
                        },
                        fonts: [{ cssSrc: 'fontSrc' }],
                        onError: expect.any(Function),
                        render: expect.any(Function),
                        paymentMethodSelect: expect.any(Function),
                        handleClosePaymentMethod: expect.any(Function),
                        togglePreloader: expect.any(Function),
                    },
                }),
            );
        });

        it('should initialize with accordion layout for enhancedThemeV1', () => {
            themeContextValueMock = {
                enhancedThemeV1: true,
            };

            render(<PaymentMethodTest {...defaultProps} method={method} />);

            expect(checkoutService.initializePayment).toHaveBeenCalledWith(
                expect.objectContaining({
                    methodId: method.id,
                    gatewayId: method.gateway,
                    [gatewayId]: {
                        containerId: expectedContainerId,
                        currencySelectorContainerId: expectedCurrencySelectorContainerId,
                        layout: {
                            ...defaultAccordionLayout,
                            type: 'accordion',
                            spacedAccordionItems: true,
                        },
                        appearance: {
                            variables: { color: '#cccccc' },
                        },
                        fonts: [{ cssSrc: 'fontSrc' }],
                        onError: expect.any(Function),
                        render: expect.any(Function),
                        paymentMethodSelect: expect.any(Function),
                        handleClosePaymentMethod: expect.any(Function),
                        togglePreloader: expect.any(Function),
                    },
                }),
            );
            expect(getAppearanceForStripeBCPElementMock).toHaveBeenCalledWith(
                expectedContainerId,
                CheckoutTheme.ENHANCED_THEME_V1,
            );
        });
    });

    describe('# Stripe BCP accordion actions', () => {
        it('toggle accordion preloader', () => {
            let toggleAction: ((show: boolean) => void) | undefined;

            jest.spyOn(checkoutService, 'initializePayment').mockImplementation(
                (options: WithStripeBCPPaymentInitializeOptions) => {
                    toggleAction = options.sbcpayments?.togglePreloader;

                    return Promise.resolve(checkoutState);
                },
            );

            const { rerender } = render(<PaymentMethodTest {...defaultProps} method={method} />);

            expect(screen.getByTestId('stripe-accordion-skeleton')).toBeInTheDocument();

            if (typeof toggleAction === 'function') {
                toggleAction(false);
            }

            rerender(<PaymentMethodTest {...defaultProps} method={method} />);

            expect(screen.queryByTestId('stripe-accordion-skeleton')).not.toBeInTheDocument();
        });

        it('should call collapse BC accordion when stripe accordion item is selected', () => {
            jest.spyOn(checkoutService, 'initializePayment').mockImplementation(
                (options: WithStripeBCPPaymentInitializeOptions) => {
                    options.sbcpayments?.paymentMethodSelect?.('methodId');

                    return Promise.resolve(checkoutState);
                },
            );
            render(<PaymentMethodTest {...defaultProps} method={method} />);

            expect(onToggleMock).toHaveBeenCalled();
        });

        it('should collapse stripe accordion when BC accordion item selected', () => {
            jest.spyOn(checkoutService, 'initializePayment').mockImplementation(
                (options: WithStripeBCPPaymentInitializeOptions) => {
                    options.sbcpayments?.handleClosePaymentMethod?.(collapseElementMock);

                    return Promise.resolve(checkoutState);
                },
            );

            const { rerender } = render(<PaymentMethodTest {...defaultProps} method={method} />);

            accordionContextValues.selectedItemId = 'nonStripeItem';

            rerender(<PaymentMethodTest {...defaultProps} method={method} />);

            expect(collapseElementMock).toHaveBeenCalled();
        });

        it('should not collapse stripe accordion when Stripe accordion item selected', () => {
            jest.spyOn(checkoutService, 'initializePayment').mockImplementation(
                (options: WithStripeBCPPaymentInitializeOptions) => {
                    options.sbcpayments?.handleClosePaymentMethod?.(collapseElementMock);

                    return Promise.resolve(checkoutState);
                },
            );

            const { rerender } = render(<PaymentMethodTest {...defaultProps} method={method} />);

            accordionContextValues.selectedItemId = 'sbcpayments-checkout_session';

            rerender(<PaymentMethodTest {...defaultProps} method={method} />);

            expect(collapseElementMock).not.toHaveBeenCalled();
        });

        it('forwards Stripe errors to onUnhandledError', () => {
            const onUnhandledErrorMock = jest.fn();
            const stripeError = new Error('Stripe initialization failed');

            jest.spyOn(checkoutService, 'initializePayment').mockImplementation(
                (options: WithStripeBCPPaymentInitializeOptions) => {
                    options.sbcpayments?.onError?.(stripeError);

                    return Promise.resolve(checkoutState);
                },
            );

            render(
                <PaymentMethodTest
                    {...defaultProps}
                    method={method}
                    onUnhandledError={onUnhandledErrorMock}
                />,
            );

            expect(onUnhandledErrorMock).toHaveBeenCalledWith(stripeError);
        });
    });

    describe('# Delayed BC accordion toggle', () => {
        beforeEach(() => {
            jest.useFakeTimers();
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        it('schedules a delayed onToggle when the Stripe-selected method differs from the BC selectedItemId', () => {
            accordionContextValues = {
                onToggle: onToggleMock,
                selectedItemId: 'nonStripeItem',
            };

            let paymentMethodSelectRef: ((id: string) => void) | undefined;

            jest.spyOn(checkoutService, 'initializePayment').mockImplementation(
                (options: WithStripeBCPPaymentInitializeOptions) => {
                    paymentMethodSelectRef = options.sbcpayments?.paymentMethodSelect;

                    return Promise.resolve(checkoutState);
                },
            );

            const { rerender } = render(<PaymentMethodTest {...defaultProps} method={method} />);

            act(() => {
                paymentMethodSelectRef?.('selectedStripeMethodId');
            });

            const newOnToggleMock = jest.fn();

            accordionContextValues = {
                onToggle: newOnToggleMock,
                selectedItemId: 'nonStripeItem',
            };
            rerender(<PaymentMethodTest {...defaultProps} method={method} />);

            act(() => {
                jest.advanceTimersByTime(100);
            });

            expect(newOnToggleMock).toHaveBeenCalledWith('selectedStripeMethodId');
        });

        it('cancels a pending delayed onToggle when onToggle changes again before it fires', () => {
            accordionContextValues = {
                onToggle: onToggleMock,
                selectedItemId: 'nonStripeItem',
            };

            let paymentMethodSelectRef: ((id: string) => void) | undefined;

            jest.spyOn(checkoutService, 'initializePayment').mockImplementation(
                (options: WithStripeBCPPaymentInitializeOptions) => {
                    paymentMethodSelectRef = options.sbcpayments?.paymentMethodSelect;

                    return Promise.resolve(checkoutState);
                },
            );

            const { rerender } = render(<PaymentMethodTest {...defaultProps} method={method} />);

            act(() => {
                paymentMethodSelectRef?.('selectedStripeMethodId');
            });

            const firstOnToggleMock = jest.fn();

            accordionContextValues = {
                onToggle: firstOnToggleMock,
                selectedItemId: 'nonStripeItem',
            };
            rerender(<PaymentMethodTest {...defaultProps} method={method} />);

            const secondOnToggleMock = jest.fn();

            accordionContextValues = {
                onToggle: secondOnToggleMock,
                selectedItemId: 'nonStripeItem',
            };
            rerender(<PaymentMethodTest {...defaultProps} method={method} />);

            act(() => {
                jest.advanceTimersByTime(100);
            });

            expect(firstOnToggleMock).not.toHaveBeenCalled();
            expect(secondOnToggleMock).toHaveBeenCalledWith('selectedStripeMethodId');
        });

        it('does not schedule onToggle when selected payment method already matches selectedItemId', () => {
            let paymentMethodSelectRef: ((id: string) => void) | undefined;

            jest.spyOn(checkoutService, 'initializePayment').mockImplementation(
                (options: WithStripeBCPPaymentInitializeOptions) => {
                    paymentMethodSelectRef = options.sbcpayments?.paymentMethodSelect;

                    return Promise.resolve(checkoutState);
                },
            );

            const { rerender } = render(<PaymentMethodTest {...defaultProps} method={method} />);

            act(() => {
                paymentMethodSelectRef?.(methodSelectorPrefix);
            });

            const newOnToggleMock = jest.fn();

            accordionContextValues = {
                onToggle: newOnToggleMock,
                selectedItemId: methodSelectorPrefix,
            };
            rerender(<PaymentMethodTest {...defaultProps} method={method} />);

            act(() => {
                jest.advanceTimersByTime(100);
            });

            expect(newOnToggleMock).not.toHaveBeenCalled();
        });
    });

    describe('# Currency selector', () => {
        beforeEach(() => {
            jest.spyOn(checkoutService, 'initializePayment').mockImplementation(
                (options: WithStripeBCPPaymentInitializeOptions) => {
                    options.sbcpayments?.togglePreloader?.(false);

                    return Promise.resolve(checkoutState);
                },
            );
        });

        it('should render currency selector styles for non-enhancedThemeV1', () => {
            themeContextValueMock = { enhancedThemeV1: false };

            render(<PaymentMethodTest {...defaultProps} method={method} />);

            expect(screen.queryByTestId('stripe-accordion-skeleton')).not.toBeInTheDocument();
            expect(checkoutService.initializePayment).toHaveBeenCalledWith(
                expect.objectContaining({
                    [gatewayId]: expect.objectContaining({
                        currencySelectorContainerId: expectedCurrencySelectorContainerId,
                    }),
                }),
            );
        });

        it('should render currency selector styles for enhancedThemeV1', () => {
            themeContextValueMock = { enhancedThemeV1: true };

            render(<PaymentMethodTest {...defaultProps} method={method} />);

            expect(screen.queryByTestId('stripe-accordion-skeleton')).not.toBeInTheDocument();
            expect(checkoutService.initializePayment).toHaveBeenCalledWith(
                expect.objectContaining({
                    [gatewayId]: expect.objectContaining({
                        currencySelectorContainerId: expectedCurrencySelectorContainerId,
                    }),
                }),
            );
        });
    });
});
