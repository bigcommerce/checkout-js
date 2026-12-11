import { type PaymentInitializeOptions } from '@bigcommerce/checkout-sdk';
import { createBraintreePaypalPaymentStrategy } from '@bigcommerce/checkout-sdk/integrations/braintree';
import {
    createBraintreePaypalCustomerStrategy,
    createBraintreePaypalPaymentStrategy,
} from '@bigcommerce/checkout-sdk/integrations/braintree';
import { some } from 'lodash';
import React, { type FunctionComponent, useCallback, useEffect, useRef } from 'react';

import { useCheckout } from '@bigcommerce/checkout/contexts';
import { reloadLocation } from '@bigcommerce/checkout/dom-utils';
import { InstrumentDeclinedError } from '@bigcommerce/checkout/error-handling-utils';
import { HostedPaymentComponent } from '@bigcommerce/checkout/hosted-payment-integration';
import { SignOutLink } from '@bigcommerce/checkout/instrument-utils';
import {
    type PaymentMethodProps,
    type PaymentMethodResolveId,
    toResolvableComponent,
} from '@bigcommerce/checkout/payment-integration-api';

interface ButtonActions {
    disable: () => void;
    enable: () => void;
}

const BraintreePaypalPaymentMethod: FunctionComponent<PaymentMethodProps> = ({
    checkoutService,
    ...rest
}) => {
    const buttonActionsRef = useRef<ButtonActions | null>(null);
    const {
        selectedState: { checkout },
    } = useCheckout(({ data }) => ({
        checkout: data.getCheckout(),
    }));

    // The shopper has already signed in with the PayPal wallet button (cart, customer or
    // payment step button) and the account is stored in the checkout session.
    const isSignedInWithPaypalWallet =
        rest.method.id === 'braintreepaypal' &&
        some(checkout?.payments, { providerId: rest.method.id });

    const handleSignOut = async () => {
        try {
            const signOutOptions = {
                methodId: rest.method.id,
                integrations: [createBraintreePaypalCustomerStrategy],
            };

            await checkoutService.signOutCustomer(signOutOptions);
            reloadLocation();
        } catch (error) {
            if (error instanceof Error) {
                rest.onUnhandledError?.(error);
            }
        }
    };
    const termsValue = rest.paymentForm.getFieldValue('terms');

    const validateForm = async () => {
        const validationErrors = await rest.paymentForm.validateForm();

        return Object.keys(validationErrors);
    };

    const validateButton = async () => {
        if (!buttonActionsRef.current) return;

        const keysValidation = await validateForm();

        if (keysValidation.length) {
            buttonActionsRef.current.disable();
        } else {
            buttonActionsRef.current.enable();
        }
    };

    useEffect(() => {
        void validateButton();
    }, [termsValue]);

    const initializeBraintreePaypalPaymentMethod = useCallback(
        (defaultOptions: PaymentInitializeOptions) => {
            const { onUnhandledError, method, paymentForm } = rest;

            return checkoutService.initializePayment({
                ...defaultOptions,
                integrations: [createBraintreePaypalPaymentStrategy],
                braintree: {
                    containerId: '#checkout-payment-continue',
                    submitForm: () => {
                        paymentForm.setSubmitted(true);
                        paymentForm.submitForm();
                    },
                    onError: (error: Error) => {
                        if (error.message === 'INSTRUMENT_DECLINED') {
                            onUnhandledError?.(new InstrumentDeclinedError());
                        } else {
                            onUnhandledError?.(error);
                        }
                    },
                    onValidate: async (resolve: () => void, reject: () => void): Promise<void> => {
                        const keysValidation = await validateForm();

                        if (keysValidation.length) {
                            paymentForm.setSubmitted(true);
                            keysValidation.forEach((key) => paymentForm.setFieldTouched(key));

                            return reject();
                        }

                        const isBillingAddressSaved =
                            await paymentForm.ensureBillingAddressSaved?.();

                        if (isBillingAddressSaved === false) {
                            paymentForm.setSubmitted(true);

                            return reject();
                        }

                        return resolve();
                    },
                    onInitButton: async (actions: ButtonActions) => {
                        buttonActionsRef.current = actions;
                        await validateButton();
                    },
                    onRenderButton: () => {
                        paymentForm.hidePaymentSubmitButton(method, true);
                    },
                },
            });
        },
        [rest, checkoutService],
    );

    return (
        <>
            <HostedPaymentComponent
                {...rest}
                checkoutService={checkoutService}
                deinitializePayment={checkoutService.deinitializePayment}
                initializePayment={initializeBraintreePaypalPaymentMethod}
            />

            {isSignedInWithPaypalWallet && (
                <SignOutLink method={rest.method} onSignOut={handleSignOut} />
            )}
        </>
    );
};

export default toResolvableComponent<PaymentMethodProps, PaymentMethodResolveId>(
    BraintreePaypalPaymentMethod,
    [{ id: 'braintreepaypal' }, { id: 'braintreepaypalcredit' }],
);
