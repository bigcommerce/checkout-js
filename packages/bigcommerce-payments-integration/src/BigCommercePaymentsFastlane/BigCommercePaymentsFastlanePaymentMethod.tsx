import { type CardInstrument } from '@bigcommerce/checkout-sdk';
import { createBigCommercePaymentsFastlanePaymentStrategy } from '@bigcommerce/checkout-sdk/integrations/bigcommerce-payments';
import React, { type FunctionComponent, useEffect, useRef } from 'react';

import { useCheckout, useThemeContext } from '@bigcommerce/checkout/contexts';
import {
    type PaymentMethodProps,
    type PaymentMethodResolveId,
    toResolvableComponent,
} from '@bigcommerce/checkout/payment-integration-api';
import { FormContext, LoadingOverlay } from '@bigcommerce/checkout/ui';
import { isErrorWithTranslationKey } from '@bigcommerce/checkout/utility';

import getSelectedShopperCurrency from '../getSelectedShopperCurrency';

import BigCommercePaymentsFastlaneForm from './components/BigCommercePaymentsFastlaneForm';

import './BigCommercePaymentsFastlanePaymentMethod.scss';

export interface BigCommercePaymentsFastlaneCardComponentRef {
    renderPayPalCardComponent?: (container: string) => void;
    showPayPalCardSelector?: () => Promise<CardInstrument | undefined>;
}

const BigCommercePaymentsFastlane: FunctionComponent<PaymentMethodProps> = ({
    method,
    checkoutService,
    checkoutState,
    onUnhandledError,
    paymentForm,
    language,
}) => {
    const paypalCardComponentRef = useRef<BigCommercePaymentsFastlaneCardComponentRef>({});

    const { isLoadingPaymentMethod, isInitializingPayment } = checkoutState.statuses;
    const { errorLogger } = useCheckout(() => undefined);
    const { enhancedThemeV1 } = useThemeContext();

    const initializePaymentOrThrow = async () => {
        try {
            const bigcommercePaymentsFastlaneCallbacks = {
                onInit: (
                    renderPayPalCardComponent: BigCommercePaymentsFastlaneCardComponentRef['renderPayPalCardComponent'],
                ) => {
                    paypalCardComponentRef.current.renderPayPalCardComponent =
                        renderPayPalCardComponent;
                },
                onChange: (
                    showPayPalCardSelector: BigCommercePaymentsFastlaneCardComponentRef['showPayPalCardSelector'],
                ) => {
                    paypalCardComponentRef.current.showPayPalCardSelector = showPayPalCardSelector;
                },
                onError: (error: unknown) => {
                    let finalError: Error;

                    if (isErrorWithTranslationKey(error)) {
                        finalError = new Error(language.translate(error.translationKey));
                    } else if (error instanceof Error) {
                        finalError = error;
                    } else {
                        finalError = new Error(language.translate('payment.errors.general_error'));
                    }

                    return onUnhandledError(finalError);
                },
                onErrorLog: (error: unknown) => {
                    errorLogger?.log(error instanceof Error ? error : new Error(String(error)));
                },
            };

            const bigcommercePaymentsStyles = enhancedThemeV1
                ? {
                      styles: {
                          root: {
                              backgroundColorPrimary: '#f4f6ff',
                          },
                          input: {
                              borderRadius: '12px',
                          },
                      },
                  }
                : {};

            await checkoutService.initializePayment({
                methodId: method.id,
                integrations: [createBigCommercePaymentsFastlanePaymentStrategy],
                bigcommerce_payments_fastlane: {
                    ...bigcommercePaymentsFastlaneCallbacks,
                    ...bigcommercePaymentsStyles,
                },
            });
        } catch (error) {
            if (error instanceof Error) {
                onUnhandledError(error);
            }
        }
    };

    const deinitializePaymentOrThrow = async () => {
        try {
            await checkoutService.deinitializePayment({
                methodId: method.id,
            });
        } catch (error) {
            if (error instanceof Error) {
                onUnhandledError(error);
            }
        }
    };

    useEffect(() => {
        void initializePaymentOrThrow();

        return () => {
            void deinitializePaymentOrThrow();
        };
    }, []);

    const isLoading = isInitializingPayment() || isLoadingPaymentMethod(method.id);

    const formContextProps = {
        isSubmitted: paymentForm.isSubmitted(),
        setSubmitted: paymentForm.setSubmitted,
    };

    return (
        <FormContext.Provider value={formContextProps}>
            <LoadingOverlay hideContentWhenLoading isLoading={isLoading}>
                <BigCommercePaymentsFastlaneForm
                    renderPayPalCardComponent={
                        paypalCardComponentRef.current.renderPayPalCardComponent
                    }
                    showPayPalCardSelector={paypalCardComponentRef.current.showPayPalCardSelector}
                />
            </LoadingOverlay>
        </FormContext.Provider>
    );
};

// Fastlane is loaded in the currency the shopper pays in, and its card form can not change it,
// so a currency choice made after it rendered starts it over in that currency
const BigCommercePaymentsFastlanePaymentMethod: FunctionComponent<PaymentMethodProps> = (props) => (
    <BigCommercePaymentsFastlane
        key={getSelectedShopperCurrency(props.method, props.checkoutState) ?? 'cart-currency'}
        {...props}
    />
);

export default toResolvableComponent<PaymentMethodProps, PaymentMethodResolveId>(
    BigCommercePaymentsFastlanePaymentMethod,
    [{ id: 'bigcommerce_payments_fastlane' }],
);
