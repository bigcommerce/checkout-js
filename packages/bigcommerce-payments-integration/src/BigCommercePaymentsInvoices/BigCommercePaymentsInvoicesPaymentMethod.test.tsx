import { createCheckoutService, type PaymentInitializeOptions } from '@bigcommerce/checkout-sdk';
import { createBigCommercePaymentsInvoicesPaymentStrategy } from '@bigcommerce/checkout-sdk/integrations/bigcommerce-payments';
import { Formik, getIn } from 'formik';
import React from 'react';

import { getLanguageService } from '@bigcommerce/checkout/locale';
import { type PaymentMethodProps } from '@bigcommerce/checkout/payment-integration-api';
import { getPaymentFormServiceMock } from '@bigcommerce/checkout/test-mocks';
import { fireEvent, render, screen } from '@bigcommerce/checkout/test-utils';

import { getBigCommercePaymentsInvoicesMethod } from '../mocks/paymentMethods.mock';

import BigCommercePaymentsInvoicesPaymentMethod from './BigCommercePaymentsInvoicesPaymentMethod';

describe('BigCommercePaymentsInvoicesPaymentMethod', () => {
    let checkoutService: ReturnType<typeof createCheckoutService>;
    let paymentForm: ReturnType<typeof getPaymentFormServiceMock>;
    let defaultProps: PaymentMethodProps;

    const renderComponent = (props: PaymentMethodProps = defaultProps) =>
        render(
            <Formik initialValues={{ invoicesPoNumber: '' }} onSubmit={jest.fn()}>
                <BigCommercePaymentsInvoicesPaymentMethod {...props} />
            </Formik>,
        );

    const renderWithFormikValues = (props: PaymentMethodProps) =>
        render(
            <Formik initialValues={{ invoicesPoNumber: '' }} onSubmit={jest.fn()}>
                {({ values }) => (
                    <BigCommercePaymentsInvoicesPaymentMethod
                        {...props}
                        paymentForm={{
                            ...props.paymentForm,
                            getFieldValue: (key: string) => getIn(values, key),
                        }}
                    />
                )}
            </Formik>,
        );

    const getPoNumberEnabledProps = (): PaymentMethodProps => {
        const method = getBigCommercePaymentsInvoicesMethod();

        return {
            ...defaultProps,
            method: {
                ...method,
                initializationData: {
                    ...method.initializationData,
                    isPoNumberEnabled: true,
                },
            },
        };
    };

    const getInitializeOptions = (): PaymentInitializeOptions => {
        const [[options]] = jest.mocked(checkoutService.initializePayment).mock.calls;

        return options;
    };

    beforeEach(() => {
        checkoutService = createCheckoutService();
        paymentForm = getPaymentFormServiceMock();

        jest.spyOn(checkoutService.getState().data, 'isPaymentDataRequired').mockReturnValue(true);
        jest.spyOn(checkoutService, 'initializePayment').mockResolvedValue(
            checkoutService.getState(),
        );

        defaultProps = {
            method: getBigCommercePaymentsInvoicesMethod(),
            checkoutService,
            checkoutState: checkoutService.getState(),
            paymentForm,
            language: getLanguageService(),
            onUnhandledError: jest.fn(),
        };
    });

    it('initializes payment method when component mounts', () => {
        renderComponent();

        expect(checkoutService.initializePayment).toHaveBeenCalledWith({
            gatewayId: defaultProps.method.gateway,
            methodId: defaultProps.method.id,
            integrations: [createBigCommercePaymentsInvoicesPaymentStrategy],
        });
    });

    it('catches error during initialization', async () => {
        jest.spyOn(checkoutService, 'initializePayment').mockRejectedValue(new Error('test error'));

        renderComponent();

        await new Promise((resolve) => process.nextTick(resolve));

        expect(defaultProps.onUnhandledError).toHaveBeenCalled();
    });

    it('deinitializes payment method when component unmounts', () => {
        jest.spyOn(checkoutService, 'deinitializePayment').mockResolvedValue(
            checkoutService.getState(),
        );

        const { unmount } = renderComponent();

        unmount();

        expect(checkoutService.deinitializePayment).toHaveBeenCalledWith({
            gatewayId: defaultProps.method.gateway,
            methodId: defaultProps.method.id,
        });
    });

    it('catches error during deinitialization', async () => {
        jest.spyOn(checkoutService, 'deinitializePayment').mockRejectedValue(
            new Error('test error'),
        );

        const { unmount } = renderComponent();

        await new Promise((resolve) => process.nextTick(resolve));

        unmount();

        await new Promise((resolve) => process.nextTick(resolve));

        expect(defaultProps.onUnhandledError).toHaveBeenCalled();
    });

    it('does not initialize payment method when payment data is not required', () => {
        jest.spyOn(defaultProps.checkoutState.data, 'isPaymentDataRequired').mockReturnValue(false);

        renderComponent();

        expect(checkoutService.initializePayment).not.toHaveBeenCalled();
    });

    it('does not deinitialize payment method on unmount when payment data is not required', () => {
        jest.spyOn(defaultProps.checkoutState.data, 'isPaymentDataRequired').mockReturnValue(false);
        jest.spyOn(checkoutService, 'deinitializePayment').mockResolvedValue(
            checkoutService.getState(),
        );

        const { unmount } = renderComponent();

        unmount();

        expect(checkoutService.deinitializePayment).not.toHaveBeenCalled();
    });

    describe('purchase order number', () => {
        it('does not render PO number field when PO number is disabled', () => {
            renderComponent();

            expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
        });

        it('does not render PO number field when payment data is not required', () => {
            jest.spyOn(defaultProps.checkoutState.data, 'isPaymentDataRequired').mockReturnValue(
                false,
            );

            renderComponent(getPoNumberEnabledProps());

            expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
        });

        it('renders PO number field limited to 120 characters when PO number is enabled', () => {
            renderComponent(getPoNumberEnabledProps());

            expect(screen.getByRole('textbox')).toHaveAttribute('maxLength', '120');
        });

        it('renders PO number label from translations', () => {
            jest.spyOn(defaultProps.language, 'translate');

            renderComponent(getPoNumberEnabledProps());

            expect(defaultProps.language.translate).toHaveBeenCalledWith(
                'payment.invoice_po_number_label',
            );
            expect(screen.getByText('PO number')).toBeInTheDocument();
        });

        it('does not pass PO number options when PO number is disabled', () => {
            renderComponent();

            expect(getInitializeOptions().bigcommerce_payments_invoices).toBeUndefined();
        });

        it('passes PO number getter that returns empty string by default', () => {
            renderComponent(getPoNumberEnabledProps());

            expect(getInitializeOptions().bigcommerce_payments_invoices?.getPoNumber?.()).toBe('');
        });

        it('passes PO number getter that returns the entered value', () => {
            renderWithFormikValues(getPoNumberEnabledProps());

            fireEvent.change(screen.getByRole('textbox'), { target: { value: 'PO-123' } });

            expect(getInitializeOptions().bigcommerce_payments_invoices?.getPoNumber?.()).toBe(
                'PO-123',
            );
            expect(paymentForm.setFieldValue).toHaveBeenCalledWith('invoicesPoNumber', 'PO-123');
        });

        it('restores PO number from payment form when component remounts', () => {
            paymentForm.getFieldValue.mockReturnValue('PO-456');

            renderComponent(getPoNumberEnabledProps());

            expect(paymentForm.getFieldValue).toHaveBeenCalledWith('invoicesPoNumber');
            expect(getInitializeOptions().bigcommerce_payments_invoices?.getPoNumber?.()).toBe(
                'PO-456',
            );
        });
    });
});
