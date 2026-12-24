import { createStripeBCPLinkCustomerStrategy } from '@bigcommerce/checkout-sdk/integrations/stripe-bcp';
import React, { type FunctionComponent, useState } from 'react';

import { CheckoutButton } from '@bigcommerce/checkout/checkout-button-integration';
import {
    type CheckoutButtonProps,
    type CheckoutButtonResolveId,
    toResolvableComponent,
} from '@bigcommerce/checkout/payment-integration-api';
import { navigateToOrderConfirmation } from '@bigcommerce/checkout/utility';

import { getFonts } from './getStripeBCPStyles';

const StripeBCPLinkButtonComponent: FunctionComponent<CheckoutButtonProps> = (props) => {
    const { onUnhandledError } = props;
    const [isReady, setIsReady] = useState(false);

    const additionalInitializationOptions = {
        onComplete: navigateToOrderConfirmation,
        onReady: () => setIsReady(true),
        loadingContainerId: 'checkout-app',
        methodId: 'checkout_session',
        gatewayId: 'sbcpayments',
        fonts: getFonts(),
    };

    const handleUnhandledError = (error: Error) => {
        setIsReady(true);
        onUnhandledError(error);
    };

    return (
        <div className="stripe-bcp-link-button">
            {!isReady && (
                <div className="walletbuttons-skeleton" data-test="stripe-bcp-link-button-skeleton">
                    <div />
                </div>
            )}
            <CheckoutButton
                additionalInitializationOptions={additionalInitializationOptions}
                integrations={[createStripeBCPLinkCustomerStrategy]}
                {...props}
                onUnhandledError={handleUnhandledError}
            />
        </div>
    );
};

export const StripeBCPLinkButton = toResolvableComponent<
    CheckoutButtonProps,
    CheckoutButtonResolveId
>(StripeBCPLinkButtonComponent, [{ id: 'sbcpayments' }]);
