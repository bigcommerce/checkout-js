import {
    type CheckoutSelectors,
    type CheckoutService,
    createCheckoutService,
    createLanguageService,
} from '@bigcommerce/checkout-sdk';
import { createStripeBCPLinkCustomerStrategy } from '@bigcommerce/checkout-sdk/integrations/stripe-bcp';
import React from 'react';

import { type CheckoutButtonProps } from '@bigcommerce/checkout/payment-integration-api';
import { act, render, screen, waitFor } from '@bigcommerce/checkout/test-utils';

import { StripeBCPLinkButton } from './StripeBCPLinkButton';

describe('StripeBCPLinkButton', () => {
    let defaultProps: CheckoutButtonProps;
    let checkoutService: CheckoutService;
    let checkoutState: CheckoutSelectors;

    beforeEach(() => {
        checkoutService = createCheckoutService();
        checkoutState = checkoutService.getState();

        jest.spyOn(checkoutService, 'initializeCustomer').mockResolvedValue(checkoutState);
        jest.spyOn(checkoutService, 'deinitializeCustomer').mockResolvedValue(checkoutState);

        defaultProps = {
            checkoutService,
            checkoutState,
            containerId: 'stripe-link',
            language: createLanguageService(),
            methodId: 'sbcpayments',
            onUnhandledError: jest.fn(),
        };
    });

    it('renders StripeBCPLinkButton with provided props', () => {
        render(<StripeBCPLinkButton {...defaultProps} />);

        expect(checkoutService.initializeCustomer).toHaveBeenCalledWith({
            methodId: defaultProps.methodId,
            integrations: [createStripeBCPLinkCustomerStrategy],
            sbcpayments: {
                loadingContainerId: 'checkout-app',
                container: 'stripe-link',
                methodId: 'checkout_session',
                gatewayId: 'sbcpayments',
                onComplete: expect.any(Function),
                onReady: expect.any(Function),
                fonts: [],
                onUnhandledError: expect.any(Function),
            },
        });
    });

    it('shows skeleton until Stripe Link button is ready', () => {
        render(<StripeBCPLinkButton {...defaultProps} />);

        expect(screen.getByTestId('stripe-bcp-link-button-skeleton')).toBeInTheDocument();

        const [[options]] = jest.mocked(checkoutService.initializeCustomer).mock.calls;
        const { onReady } = (options as { sbcpayments: { onReady: () => void } }).sbcpayments;

        act(() => {
            onReady();
        });

        expect(screen.queryByTestId('stripe-bcp-link-button-skeleton')).not.toBeInTheDocument();
    });

    it('hides skeleton and reports the error if initialization fails', async () => {
        const error = new Error('init failed');

        jest.spyOn(checkoutService, 'initializeCustomer').mockRejectedValue(error);

        render(<StripeBCPLinkButton {...defaultProps} />);

        await waitFor(() => expect(defaultProps.onUnhandledError).toHaveBeenCalledWith(error));
        expect(screen.queryByTestId('stripe-bcp-link-button-skeleton')).not.toBeInTheDocument();
    });
});
