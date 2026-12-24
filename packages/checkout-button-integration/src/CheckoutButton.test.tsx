import { createCheckoutService, createLanguageService } from '@bigcommerce/checkout-sdk';
import React from 'react';

import { type CheckoutButtonProps } from '@bigcommerce/checkout/payment-integration-api';
import { render } from '@bigcommerce/checkout/test-utils';

import CheckoutButton from './CheckoutButton';

describe('CheckoutButton', () => {
    let defaultProps: CheckoutButtonProps;
    let checkoutService: ReturnType<typeof createCheckoutService>;

    beforeEach(() => {
        checkoutService = createCheckoutService();

        defaultProps = {
            checkoutService,
            checkoutState: checkoutService.getState(),
            containerId: 'button-container',
            language: createLanguageService(),
            methodId: 'foobar',
            onUnhandledError: jest.fn(),
        };
    });

    it('initializeCustomer is called when component is mounted', () => {
        jest.spyOn(checkoutService, 'initializeCustomer').mockResolvedValue(
            checkoutService.getState(),
        );

        render(<CheckoutButton {...defaultProps} />);

        expect(checkoutService.initializeCustomer).toHaveBeenCalledWith({
            methodId: 'foobar',
            foobar: {
                container: 'button-container',
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                onUnhandledError: expect.any(Function),
            },
        });
    });

    it('initializeCustomer is called with specific initialization options when component is mounted', () => {
        const additionalInitializationOptions = {
            onComplete: jest.fn(),
            onReady: jest.fn(),
            onEligibilityFailure: jest.fn(),
            buttonStyling: {
                color: 'black',
                shape: 'rectangular',
            },
        };

        jest.spyOn(checkoutService, 'initializeCustomer').mockResolvedValue(
            checkoutService.getState(),
        );

        render(
            <CheckoutButton
                additionalInitializationOptions={additionalInitializationOptions}
                {...defaultProps}
            />,
        );

        expect(checkoutService.initializeCustomer).toHaveBeenCalledWith({
            methodId: 'foobar',
            foobar: {
                container: 'button-container',
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                onComplete: expect.any(Function),
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                onReady: expect.any(Function),
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                onEligibilityFailure: expect.any(Function),
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                onUnhandledError: expect.any(Function),
                buttonStyling: {
                    color: 'black',
                    shape: 'rectangular',
                },
            },
        });
    });

    it('deinitializeCustomer is called when component is unmounted', () => {
        jest.spyOn(checkoutService, 'deinitializeCustomer').mockResolvedValue(
            checkoutService.getState(),
        );

        const { unmount } = render(<CheckoutButton {...defaultProps} />);

        unmount();

        expect(checkoutService.deinitializeCustomer).toHaveBeenCalledWith({
            methodId: 'foobar',
        });
    });

    it('does not report initialization error if component was unmounted while initializing', async () => {
        let rejectInitialize: (error: Error) => void = jest.fn();

        jest.spyOn(checkoutService, 'initializeCustomer').mockReturnValue(
            new Promise((_, reject) => {
                rejectInitialize = reject;
            }),
        );
        jest.spyOn(checkoutService, 'deinitializeCustomer').mockResolvedValue(
            checkoutService.getState(),
        );

        const { unmount } = render(<CheckoutButton {...defaultProps} />);

        unmount();
        rejectInitialize(new Error('Unable to create sign-in button without valid container ID.'));

        await new Promise((resolve) => process.nextTick(resolve));

        expect(defaultProps.onUnhandledError).not.toHaveBeenCalled();
    });

    it('reports initialization error if component is still mounted', async () => {
        const error = new Error('Something went wrong');

        jest.spyOn(checkoutService, 'initializeCustomer').mockRejectedValue(error);

        render(<CheckoutButton {...defaultProps} />);

        await new Promise((resolve) => process.nextTick(resolve));

        expect(defaultProps.onUnhandledError).toHaveBeenCalledWith(error);
    });

    describe('error callbacks passed to the strategy', () => {
        interface StrategyOptions {
            onError(error: Error): void;
            onUnhandledError(error: Error): void;
        }

        const getInitializationOptions = (): StrategyOptions => {
            const [[options]] = (checkoutService.initializeCustomer as jest.Mock).mock
                .calls as Array<[{ foobar: StrategyOptions }]>;

            return options.foobar;
        };

        beforeEach(() => {
            jest.spyOn(checkoutService, 'initializeCustomer').mockResolvedValue(
                checkoutService.getState(),
            );
            jest.spyOn(checkoutService, 'deinitializeCustomer').mockResolvedValue(
                checkoutService.getState(),
            );
        });

        it('forwards errors reported through onUnhandledError and onError while mounted', () => {
            const onError = jest.fn();
            const error = new Error('Something went wrong');

            render(
                <CheckoutButton {...defaultProps} additionalInitializationOptions={{ onError }} />,
            );

            getInitializationOptions().onUnhandledError(error);
            getInitializationOptions().onError(error);

            expect(defaultProps.onUnhandledError).toHaveBeenCalledWith(error);
            expect(onError).toHaveBeenCalledWith(error);
        });

        it('ignores errors reported through onUnhandledError and onError after unmount', () => {
            const onError = jest.fn();
            const error = new Error('Unable to create sign-in button without valid container ID');

            const { unmount } = render(
                <CheckoutButton {...defaultProps} additionalInitializationOptions={{ onError }} />,
            );

            const options = getInitializationOptions();

            unmount();

            options.onUnhandledError(error);
            options.onError(error);

            expect(defaultProps.onUnhandledError).not.toHaveBeenCalled();
            expect(onError).not.toHaveBeenCalled();
        });

        it('ignores errors reported through additional onUnhandledError after unmount', () => {
            const onUnhandledError = jest.fn();

            const { unmount } = render(
                <CheckoutButton
                    {...defaultProps}
                    additionalInitializationOptions={{ onUnhandledError }}
                />,
            );

            const options = getInitializationOptions();

            unmount();

            options.onUnhandledError(new Error('boom'));

            expect(onUnhandledError).not.toHaveBeenCalled();
        });
    });
});
