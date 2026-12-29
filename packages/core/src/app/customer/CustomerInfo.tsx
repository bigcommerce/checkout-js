import {
    type CheckoutSelectors,
    type CustomerRequestOptions,
    type CustomError,
} from '@bigcommerce/checkout-sdk';
import { createBraintreePaypalCustomerStrategy } from '@bigcommerce/checkout-sdk/integrations/braintree';
import { noop } from 'lodash';
import React, { type FunctionComponent } from 'react';

import { type CheckoutContextProps } from '@bigcommerce/checkout/contexts';
import { assignLocation } from '@bigcommerce/checkout/dom-utils';
import { TranslatedString } from '@bigcommerce/checkout/locale';
import { Button, ButtonSize, ButtonVariant } from '@bigcommerce/checkout/ui';

import { withCheckout } from '../checkout';
import { isErrorWithType } from '../common/error';

import canSignOut, { isSupportedSignoutMethod } from './canSignOut';

export interface CustomerInfoProps {
    onSignOut?(event: CustomerSignOutEvent): void;
    onSignOutError?(error: CustomError): void;
}

export interface CustomerSignOutEvent {
    isCartEmpty: boolean;
}

interface WithCheckoutCustomerInfoProps {
    checkoutLink: string;
    email: string;
    methodId: string;
    isSignedIn: boolean;
    isSigningOut: boolean;
    logoutLink: string;
    shouldRedirectToStorefrontForAuth: boolean;
    signOut(options?: CustomerRequestOptions): Promise<CheckoutSelectors>;
}

const CustomerInfo: FunctionComponent<CustomerInfoProps & WithCheckoutCustomerInfoProps> = ({
    checkoutLink,
    email,
    methodId,
    isSignedIn,
    isSigningOut,
    logoutLink,
    shouldRedirectToStorefrontForAuth,
    onSignOut = noop,
    onSignOutError = noop,
    signOut,
}) => {
    const handleSignOut: () => Promise<void> = async () => {
        try {
            if (shouldRedirectToStorefrontForAuth) {
                assignLocation(`${logoutLink}?redirectTo=${checkoutLink}`);

                return;
            }

            if (isSupportedSignoutMethod(methodId)) {
                const signOutOptions = {
                    methodId,
                    integrations: [createBraintreePaypalCustomerStrategy],
                };

                await signOut(signOutOptions);
                onSignOut({ isCartEmpty: false });
                window.location.reload();
            } else {
                await signOut();
                onSignOut({ isCartEmpty: false });
            }
        } catch (error) {
            if (isErrorWithType(error) && error.type === 'checkout_not_available') {
                onSignOut({ isCartEmpty: true });
            } else {
                onSignOutError(error);
            }
        }
    };

    return (
        <div className="customerView" data-test="checkout-customer-info">
            <div className="customerView-body body-regular" data-test="customer-info">
                {email}
            </div>

            <div className="customerView-actions">
                {isSignedIn && (
                    <Button
                        className="body-regular"
                        isLoading={isSigningOut}
                        onClick={handleSignOut}
                        size={ButtonSize.Tiny}
                        testId="sign-out-link"
                        variant={ButtonVariant.Secondary}
                    >
                        <TranslatedString id="customer.sign_out_action" />
                    </Button>
                )}
            </div>
        </div>
    );
};

function mapToWithCheckoutCustomerInfoProps({
    checkoutService,
    checkoutState,
}: CheckoutContextProps): WithCheckoutCustomerInfoProps | null {
    const {
        data: { getBillingAddress, getCheckout, getCustomer, getConfig },
        statuses: { isSigningOut },
    } = checkoutState;

    const billingAddress = getBillingAddress();
    const checkout = getCheckout();
    const customer = getCustomer();
    const config = getConfig();

    if (!billingAddress || !checkout || !customer || !config) {
        return null;
    }

    const {
        checkoutSettings,
        links: { checkoutLink, logoutLink },
    } = config;

    const methodId =
        checkout.payments && checkout.payments.length === 1 ? checkout.payments[0].providerId : '';

    return {
        email: billingAddress.email || customer.email,
        methodId,
        isSignedIn: canSignOut(customer, checkout, methodId),
        isSigningOut: isSigningOut(),
        logoutLink,
        checkoutLink,
        shouldRedirectToStorefrontForAuth: checkoutSettings.shouldRedirectToStorefrontForAuth,
        signOut: checkoutService.signOutCustomer,
    };
}

export default withCheckout(mapToWithCheckoutCustomerInfoProps)(CustomerInfo);
