import { type FormField } from '@bigcommerce/checkout-sdk';
import { createBigCommercePaymentsInvoicesPaymentStrategy } from '@bigcommerce/checkout-sdk/integrations/bigcommerce-payments';
import React, { type FunctionComponent, useCallback, useEffect, useRef } from 'react';

import {
    type PaymentMethodProps,
    type PaymentMethodResolveId,
    toResolvableComponent,
} from '@bigcommerce/checkout/payment-integration-api';
import { DynamicFormField, DynamicFormFieldType, FormContext } from '@bigcommerce/checkout/ui';

const PO_NUMBER_MAX_LENGTH = 120;
const PO_NUMBER_FIELD_ID = 'invoicesPoNumber';
// TODO: PAYPAL-7645 move the label to translations (packages/locale/src/translations/en.json)
const PO_NUMBER_LABEL = 'PO number';

const poNumberField: FormField = {
    name: PO_NUMBER_FIELD_ID,
    custom: false,
    id: PO_NUMBER_FIELD_ID,
    label: PO_NUMBER_LABEL,
    required: false,
    fieldType: DynamicFormFieldType.TEXT,
    maxLength: PO_NUMBER_MAX_LENGTH,
};

const BigCommercePaymentsInvoicesPaymentMethod: FunctionComponent<PaymentMethodProps> = ({
    method,
    checkoutService,
    checkoutState,
    onUnhandledError,
    paymentForm,
}) => {
    const isPaymentDataRequired = checkoutState.data.isPaymentDataRequired();
    const isPoNumberEnabled = method.initializationData?.isPoNumberEnabled === true;
    const formPoNumber = paymentForm.getFieldValue<string>(PO_NUMBER_FIELD_ID);
    const poNumber = useRef('');

    useEffect(() => {
        poNumber.current = typeof formPoNumber === 'string' ? formPoNumber : '';
    }, [formPoNumber]);

    useEffect(() => {
        if (!isPaymentDataRequired) {
            return;
        }

        const initializePayment = async () => {
            try {
                await checkoutService.initializePayment({
                    gatewayId: method.gateway,
                    methodId: method.id,
                    integrations: [createBigCommercePaymentsInvoicesPaymentStrategy],
                    ...(isPoNumberEnabled && {
                        bigcommerce_payments_invoices: {
                            getPoNumber: () => poNumber.current,
                        },
                    }),
                });
            } catch (error) {
                if (error instanceof Error) {
                    onUnhandledError(error);
                }
            }
        };

        void initializePayment();

        return () => {
            const deinitializePayment = async () => {
                try {
                    await checkoutService.deinitializePayment({
                        gatewayId: method.gateway,
                        methodId: method.id,
                    });
                } catch (error) {
                    if (error instanceof Error) {
                        onUnhandledError(error);
                    }
                }
            };

            void deinitializePayment();
        };
    }, [
        checkoutService,
        method.gateway,
        method.id,
        onUnhandledError,
        isPaymentDataRequired,
        isPoNumberEnabled,
    ]);

    const handleChange = useCallback(
        (value: string) => {
            paymentForm.setFieldValue(PO_NUMBER_FIELD_ID, value);
        },
        [paymentForm],
    );

    if (!isPaymentDataRequired || !isPoNumberEnabled) {
        return null;
    }

    return (
        <div style={{ marginBottom: '20px' }}>
            <FormContext.Provider
                value={{
                    isSubmitted: paymentForm.isSubmitted(),
                    setSubmitted: paymentForm.setSubmitted,
                }}
            >
                <DynamicFormField
                    extraClass={`dynamic-form-field--${PO_NUMBER_FIELD_ID}`}
                    field={poNumberField}
                    label={PO_NUMBER_LABEL}
                    onChange={handleChange}
                />
            </FormContext.Provider>
        </div>
    );
};

export default toResolvableComponent<PaymentMethodProps, PaymentMethodResolveId>(
    BigCommercePaymentsInvoicesPaymentMethod,
    [{ id: 'bigcommerce_payments_invoices' }],
);
