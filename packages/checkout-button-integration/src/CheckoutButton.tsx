import React, { type FunctionComponent, useEffect, useRef } from 'react';

import {
    type CheckoutButtonProps,
    type CheckoutButtonResolveId,
    toResolvableComponent,
} from '@bigcommerce/checkout/payment-integration-api';

type ErrorCallback = (error: Error) => void;

const isErrorCallback = (value: unknown): value is ErrorCallback => typeof value === 'function';

// The container may be removed (e.g. the shopper switched from the guest form to the
// sign-in form) while the strategy is still initializing. The button is gone then, so
// errors reported by the strategy through its callbacks must not reach the shopper either.
const ignoreAfterUnmount = (isUnmountedRef: { current: boolean }, callback: unknown): unknown => {
    if (!isErrorCallback(callback)) {
        return callback;
    }

    return (error: Error) => {
        if (!isUnmountedRef.current) {
            callback(error);
        }
    };
};

// Builds an option entry only when the caller provided that callback, so a missing callback
// is not turned into an (always defined) guarded one.
const getGuardedOption = (
    isUnmountedRef: { current: boolean },
    name: 'onError' | 'onUnhandledError',
    callback: unknown,
): Record<string, unknown> => {
    if (callback === undefined) {
        return {};
    }

    return { [name]: ignoreAfterUnmount(isUnmountedRef, callback) };
};

const CheckoutButton: FunctionComponent<CheckoutButtonProps> = ({
    checkoutService: { deinitializeCustomer, initializeCustomer },
    checkoutButtonContainerClass,
    containerId,
    methodId,
    onUnhandledError,
    additionalInitializationOptions,
    integrations,
}) => {
    const isUnmountedRef = useRef(false);

    const getInitializationOptions = () => {
        const {
            onError,
            onUnhandledError: additionalOnUnhandledError,
            ...otherOptions
        } = additionalInitializationOptions ?? {};

        return {
            container: containerId,
            onUnhandledError: ignoreAfterUnmount(isUnmountedRef, onUnhandledError),
            ...otherOptions,
            ...getGuardedOption(isUnmountedRef, 'onError', onError),
            ...getGuardedOption(isUnmountedRef, 'onUnhandledError', additionalOnUnhandledError),
        };
    };

    const initializeCustomerStrategyOrThrow = async () => {
        try {
            await initializeCustomer({
                methodId,
                integrations,
                [methodId]: getInitializationOptions(),
            });
        } catch (error) {
            // The container may have been removed (e.g. the shopper switched from the guest
            // form to the sign-in form) while the strategy was still initializing. The button
            // is gone, so there is nothing to recover and no reason to show an error.
            if (isUnmountedRef.current) {
                return;
            }

            if (typeof onUnhandledError === 'function' && error instanceof Error) {
                onUnhandledError(error);
            }
        }
    };

    const deinitializeCustomerStrategyOrThrow = async () => {
        try {
            await deinitializeCustomer({ methodId });
        } catch (error) {
            if (typeof onUnhandledError === 'function' && error instanceof Error) {
                onUnhandledError(error);
            }
        }
    };

    useEffect(() => {
        isUnmountedRef.current = false;
        void initializeCustomerStrategyOrThrow();

        return () => {
            isUnmountedRef.current = true;
            void deinitializeCustomerStrategyOrThrow();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className={checkoutButtonContainerClass} data-test={containerId} id={containerId} />
    );
};

export default toResolvableComponent<CheckoutButtonProps, CheckoutButtonResolveId>(
    CheckoutButton,
    [],
);
