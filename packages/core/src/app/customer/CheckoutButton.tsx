import {
    type CustomerInitializeOptions,
    type CustomerRequestOptions,
} from '@bigcommerce/checkout-sdk';
import React, { type ReactElement, useEffect, useRef } from 'react';

const WALLET_BUTTON_HEIGHT = 40;

export interface CheckoutButtonProps {
    containerId: string;
    methodId: string;
    isShowingWalletButtonsOnTop?: boolean;
    deinitialize(options: CustomerRequestOptions): void;
    initialize(options: CustomerInitializeOptions): void;
    onError?(error: Error): void;
}

const CheckoutButton = ({
    containerId,
    methodId,
    isShowingWalletButtonsOnTop,
    deinitialize,
    initialize,
    onError,
}: CheckoutButtonProps): ReactElement => {
    const isUnmountedRef = useRef(false);

    useEffect(() => {
        isUnmountedRef.current = false;

        const heightOption =
            isShowingWalletButtonsOnTop &&
            (methodId === 'braintreepaypal' || methodId === 'braintreepaypalcredit')
                ? { buttonHeight: WALLET_BUTTON_HEIGHT }
                : {};

        // The container may be removed (e.g. the shopper switched from the guest form to the
        // sign-in form) while the strategy is still initializing. The button is gone then, so
        // errors caused by it should not be shown to the shopper.
        const handleError = (error: Error) => {
            if (!isUnmountedRef.current) {
                onError?.(error);
            }
        };

        const result: unknown = initialize({
            methodId,
            [methodId]: {
                ...heightOption,
                container: containerId,
                onError: handleError,
            },
        });

        if (result instanceof Promise) {
            result.catch((error: unknown) => {
                if (!isUnmountedRef.current) {
                    throw error;
                }
            });
        }

        return () => {
            isUnmountedRef.current = true;
            deinitialize({ methodId });
        };
    }, []);

    return <div data-test={containerId} id={containerId} />;
};

export default CheckoutButton;
